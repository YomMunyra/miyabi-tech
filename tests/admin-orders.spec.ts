// Integration tests for the admin order service (Phase 9) against a throw-away
// SQLite database (real migrations applied, see tests/helpers/test-db.ts).
//
// These verify the admin order management guarantees:
//   - list/detail expose customer + item counts (and never sensitive fields),
//   - status updates follow the documented workflow (PENDING → PAID →
//     PROCESSING → SHIPPED → DELIVERED, CANCELLED from PENDING/PAID/PROCESSING)
//     and reject invalid, redundant or unknown transitions,
//   - order identity comes from the URL path / schema, never the body,
//   - customer-facing queries stay isolated (listUserOrders/getUserOrder).

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { OrderStatus } from "@/app/generated/prisma/enums";
import {
  allowedTransitions,
  getAdminOrder,
  listAllOrders,
  updateOrderStatus,
} from "@/lib/services/admin-orders";
import { getUserOrder, listUserOrders } from "@/lib/services/checkout";
import { orderStatusUpdateSchema } from "@/lib/validation/admin";

let testDb: TestDatabase;
let sharedProductId: number;

beforeAll(async () => {
  testDb = createTestDatabase();
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-${Date.now()}` },
  });
  const product = await testDb.client.product.create({
    data: {
      name: "Test GPU",
      slug: `test-gpu-${Date.now()}`,
      sku: `TGPU-${Date.now()}`,
      price: 10,
      stock: 100,
      categoryId: category.id,
    },
  });
  sharedProductId = product.id;
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

let sequence = 0;

async function seedCustomer(name = "Buyer") {
  return testDb.client.user.create({
    data: {
      name,
      email: `${name.toLowerCase()}-${Date.now()}-${++sequence}@example.com`,
      passwordHash: await hashPassword("Secret123"),
    },
  });
}

async function createTestOrder(
  userId: number,
  status: OrderStatus,
  total: string,
  quantities: number[] = [1],
) {
  const orderNumber = `MT-TEST-${Date.now()}-${++sequence}`;
  return testDb.client.order.create({
    data: {
      orderNumber,
      status,
      shipRecipient: "Ada Lovelace",
      shipLine1: "1 Analytical Engine Way",
      shipCity: "London",
      shipPostalCode: "SW1A 1AA",
      shipCountry: "United Kingdom",
      subtotal: total,
      tax: "0",
      shippingCost: "5.00",
      total,
      userId,
      items: {
        create: quantities.map((quantity, index) => ({
          productId: sharedProductId,
          productName: `Test item ${index}`,
          unitPrice: "10.00",
          quantity,
        })),
      },
    },
  });
}

describe("orderStatusUpdateSchema", () => {
  it("accepts any documented order status", () => {
    for (const status of Object.values(OrderStatus)) {
      expect(orderStatusUpdateSchema.safeParse({ status }).success).toBe(true);
    }
  });

  it("rejects an unknown status", () => {
    expect(orderStatusUpdateSchema.safeParse({ status: "FULFILLED" }).success).toBe(false);
  });

  it("rejects forged fields (orderNumber, userId, adminId, role, total) with a strict schema", () => {
    const forged = { status: "PAID", orderNumber: "MT-FAKE-1", userId: 3, adminId: 2, role: "ADMIN", total: "0.01" };
    expect(orderStatusUpdateSchema.safeParse(forged).success).toBe(false);
  });
});

describe("allowedTransitions", () => {
  it("exposes the documented workflow", () => {
    expect(allowedTransitions("PENDING")).toEqual(["PAID", "CANCELLED"]);
    expect(allowedTransitions("PAID")).toEqual(["PROCESSING", "CANCELLED"]);
    expect(allowedTransitions("PROCESSING")).toEqual(["SHIPPED", "CANCELLED"]);
    expect(allowedTransitions("SHIPPED")).toEqual(["DELIVERED"]);
    expect(allowedTransitions("DELIVERED")).toEqual([]);
    expect(allowedTransitions("CANCELLED")).toEqual([]);
  });
});

describe("listAllOrders", () => {
  it("returns orders newest first with customer info and item counts", async () => {
    const customer = await seedCustomer();
    await createTestOrder(customer.id, "PENDING", "100.00", [2, 1]);

    const orders = await listAllOrders(testDb.client);
    const ours = orders.filter((order) => order.customer.email === customer.email);
    expect(ours).toHaveLength(1);
    expect(ours[0].customer.name).toBe(customer.name);
    expect(ours[0].itemCount).toBe(3);
    expect(ours[0].total).toBe("100");

    const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    expect(orders.map((order) => order.orderNumber)).toEqual(sorted.map((order) => order.orderNumber));
  });

  it("never exposes passwordHash on customers", async () => {
    const customer = await seedCustomer();
    await createTestOrder(customer.id, "PENDING", "50.00");

    const orders = await listAllOrders(testDb.client);
    const ours = orders.find((order) => order.customer.email === customer.email);
    expect(ours).toBeDefined();
    expect(Object.keys(ours!.customer).sort()).toEqual(["email", "id", "name"]);
  });
});

describe("getAdminOrder", () => {
  it("returns a full order with shipping snapshot, customer and items", async () => {
    const customer = await seedCustomer();
    const order = await createTestOrder(customer.id, "PAID", "125.00", [3]);

    const detail = await getAdminOrder(order.orderNumber, testDb.client);
    expect(detail.customer.email).toBe(customer.email);
    expect(detail.shipCity).toBe("London");
    expect(detail.items).toHaveLength(1);
    expect(detail.items[0].quantity).toBe(3);
    expect(detail.items[0].lineTotal).toBe("30");
    expect(detail.status).toBe("PAID");
  });

  it("throws 404 for a nonexistent order", async () => {
    await expect(getAdminOrder("MT-NOPE-999999", testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("updateOrderStatus", () => {
  it("walks the full happy-path workflow PENDING → PAID → PROCESSING → SHIPPED → DELIVERED", async () => {
    const customer = await seedCustomer();
    const order = await createTestOrder(customer.id, "PENDING", "90.00");

    const steps: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];
    let current: OrderStatus = "PENDING";
    for (const step of steps) {
      const result = await updateOrderStatus(order.orderNumber, { status: step }, testDb.client);
      expect(result.order.status).toBe(step);
      expect(result.allowed).toEqual(allowedTransitions(step));
      current = step;
    }
    expect(current).toBe("DELIVERED");

    const stored = await testDb.client.order.findUnique({ where: { orderNumber: order.orderNumber } });
    expect(stored?.status).toBe("DELIVERED");
  });

  it("allows CANCELLED from PENDING, PAID and PROCESSING", async () => {
    const customer = await seedCustomer();
    for (const from of ["PENDING", "PAID", "PROCESSING"] as const) {
      const order = await createTestOrder(customer.id, from, "40.00");
      const result = await updateOrderStatus(order.orderNumber, { status: "CANCELLED" }, testDb.client);
      expect(result.order.status).toBe("CANCELLED");
    }
  });

  it("rejects an invalid jump with 409 and lists the allowed transitions", async () => {
    const customer = await seedCustomer();
    const order = await createTestOrder(customer.id, "PENDING", "60.00");

    await expect(updateOrderStatus(order.orderNumber, { status: "SHIPPED" }, testDb.client)).rejects.toMatchObject({
      statusCode: 409,
      message: /Allowed: PAID, CANCELLED/,
    });
    expect((await testDb.client.order.findUnique({ where: { orderNumber: order.orderNumber } }))?.status).toBe("PENDING");
  });

  it("rejects a redundant same-status update with 409", async () => {
    const customer = await seedCustomer();
    const order = await createTestOrder(customer.id, "PAID", "30.00");
    await expect(updateOrderStatus(order.orderNumber, { status: "PAID" }, testDb.client)).rejects.toMatchObject({
      statusCode: 409,
      message: /already PAID/,
    });
  });

  it("does not allow DELIVERED or CANCELLED to move further", async () => {
    const customer = await seedCustomer();
    const delivered = await createTestOrder(customer.id, "DELIVERED", "20.00");
    await expect(updateOrderStatus(delivered.orderNumber, { status: "CANCELLED" }, testDb.client)).rejects.toMatchObject({ statusCode: 409 });

    const cancelled = await createTestOrder(customer.id, "CANCELLED", "20.00");
    await expect(updateOrderStatus(cancelled.orderNumber, { status: "PENDING" }, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects an invalid payload with 400", async () => {
    const customer = await seedCustomer();
    const order = await createTestOrder(customer.id, "PENDING", "70.00");
    await expect(updateOrderStatus(order.orderNumber, { status: "FULFILLED" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    await expect(updateOrderStatus(order.orderNumber, { status: "PAID", role: "ADMIN" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("throws 404 for a nonexistent order", async () => {
    await expect(updateOrderStatus("MT-NOPE-999999", { status: "PAID" }, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("customer isolation is preserved", () => {
  it("customer order history stays scoped to the owner while admins see everything", async () => {
    const alice = await seedCustomer("Alice");
    const bob = await seedCustomer("Bob");
    const aliceOrder = await createTestOrder(alice.id, "PENDING", "80.00");

    const aliceHistory = await listUserOrders(alice.id, testDb.client);
    expect(aliceHistory.map((order) => order.orderNumber)).toContain(aliceOrder.orderNumber);

    // Bob cannot read Alice's order (same 404 path as a missing order).
    expect(await getUserOrder(bob.id, aliceOrder.orderNumber, testDb.client)).toBeNull();

    // The admin list includes it.
    const all = await listAllOrders(testDb.client);
    expect(all.map((order) => order.orderNumber)).toContain(aliceOrder.orderNumber);
  });

  it("a customer status update from the account UI reflects the admin workflow result", async () => {
    const customer = await seedCustomer();
    const order = await createTestOrder(customer.id, "PENDING", "45.00");
    await updateOrderStatus(order.orderNumber, { status: "PAID" }, testDb.client);
    await updateOrderStatus(order.orderNumber, { status: "PROCESSING" }, testDb.client);

    const detail = await getUserOrder(customer.id, order.orderNumber, testDb.client);
    expect(detail?.status).toBe("PROCESSING");
  });
});
