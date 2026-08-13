// Integration tests for the admin customer listing (Phase 9).
//
// Verifies listCustomers returns only safe, non-sensitive fields (passwordHash
// is never selected) and computes order counts / total spent correctly, with
// CANCELLED orders excluded from the spent total.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { listCustomers } from "@/lib/services/admin-customers";

let testDb: TestDatabase;
let sequence = 0;

beforeAll(() => {
  testDb = createTestDatabase();
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

async function seedCustomer(name: string, role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
  return testDb.client.user.create({
    data: {
      name,
      email: `${name.toLowerCase()}-${Date.now()}-${++sequence}@example.com`,
      passwordHash: await hashPassword("Secret123"),
      role,
    },
  });
}

async function createOrder(userId: number, status: string, total: string) {
  return testDb.client.order.create({
    data: {
      orderNumber: `MT-CUST-${Date.now()}-${++sequence}`,
      status: status as never,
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
    },
  });
}

describe("listCustomers", () => {
  it("returns every user with order count and total spent, excluding cancelled orders", async () => {
    const customer = await seedCustomer("Payer");
    await createOrder(customer.id, "PENDING", "40.00");
    await createOrder(customer.id, "DELIVERED", "60.00");
    await createOrder(customer.id, "CANCELLED", "500.00"); // excluded from spent

    const customers = await listCustomers(testDb.client);
    const ours = customers.find((row) => row.email === customer.email);
    expect(ours).toBeDefined();
    expect(ours!.orderCount).toBe(3);
    expect(ours!.totalSpent).toBe("100");
    expect(ours!.role).toBe("CUSTOMER");
  });

  it("never exposes passwordHash (or any hash column)", async () => {
    const customer = await seedCustomer("Safe");
    await createOrder(customer.id, "PAID", "25.00");

    const customers = await listCustomers(testDb.client);
    const ours = customers.find((row) => row.email === customer.email)!;
    const keys = Object.keys(ours).sort();
    expect(keys).toEqual(["createdAt", "email", "id", "name", "orderCount", "role", "totalSpent"]);
    expect(JSON.stringify(ours)).not.toContain("password");
  });

  it("includes admin accounts with their role label", async () => {
    const admin = await seedCustomer("Boss", "ADMIN");
    const customers = await listCustomers(testDb.client);
    const ours = customers.find((row) => row.email === admin.email);
    expect(ours?.role).toBe("ADMIN");
    expect(ours?.orderCount).toBe(0);
    expect(ours?.totalSpent).toBe("0");
  });
});
