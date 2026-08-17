// Integration tests for the KHQR-A payment foundation against a throw-away
// SQLite database (real migrations applied, see tests/helpers/test-db.ts).
//
// These verify the additive Payment scaffold only:
//   - a Payment can be created against an existing order (amount captured from
//     the order's frozen total, currency validated, status PENDING),
//   - orderId uniqueness is enforced (a second Payment for an order is a 409),
//   - money is stored as Prisma.Decimal and serialized as strings,
//   - the Payment ↔ Order relation resolves from both sides,
//   - required nullable/optional fields start in their default state,
//   - the service never touches the order status or inventory.
//
// No QR generation, no Bakong call, no provider behavior — everything here is
// the inert data foundation for the KHQR-B/C passes.

import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { Prisma } from "@/app/generated/prisma/client";
import type { OrderStatus } from "@/app/generated/prisma/enums";
import { AppError, NotFoundError } from "@/lib/errors";
import { createPayment, generatePaymentForOrder, getPaymentByOrder, PAYMENT_QR_TTL_MS } from "@/lib/services/payment";
import { paymentCreateSchema } from "@/lib/validation/payment";
import { BakongKHQR } from "bakong-khqr";

const md5Hex = (value: string) => createHash("md5").update(value).digest("hex");

let testDb: TestDatabase;
let sharedProductId: number;

beforeAll(async () => {
  testDb = createTestDatabase();
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-${Date.now()}` },
  });
  const product = await testDb.client.product.create({
    data: {
      name: "Test Payment GPU",
      slug: `test-payment-gpu-${Date.now()}`,
      sku: `TPAY-${Date.now()}`,
      price: 25.99,
      stock: 50,
      categoryId: category.id,
    },
  });
  sharedProductId = product.id;
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

let sequence = 0;

async function seedCustomer(name = "Payer") {
  return testDb.client.user.create({
    data: {
      name,
      email: `${name.toLowerCase()}-${Date.now()}-${++sequence}@example.com`,
      passwordHash: await hashPassword("Secret123"),
    },
  });
}

async function createTestOrder(userId: number, total: string, status: OrderStatus = "PENDING") {
  const orderNumber = `MT-PAY-${Date.now()}-${++sequence}`;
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
        create: [{ productId: sharedProductId, productName: "Test item", unitPrice: "10.00", quantity: 1 }],
      },
    },
  });
}

describe("paymentCreateSchema", () => {
  it("accepts an empty object (currency defaults to USD on the model)", () => {
    expect(paymentCreateSchema.safeParse({}).success).toBe(true);
  });

  it("accepts USD and KHR", () => {
    expect(paymentCreateSchema.safeParse({ currency: "USD" }).success).toBe(true);
    expect(paymentCreateSchema.safeParse({ currency: "KHR" }).success).toBe(true);
  });

  it("rejects an unsupported currency", () => {
    expect(paymentCreateSchema.safeParse({ currency: "EUR" }).success).toBe(false);
  });

  it("rejects forged fields (amount, orderId, status, verifiedAt, role) with a strict schema", () => {
    const forged = {
      currency: "USD",
      amount: "0.01",
      orderId: 7,
      status: "PAID",
      verifiedAt: new Date().toISOString(),
      role: "ADMIN",
    };
    expect(paymentCreateSchema.safeParse(forged).success).toBe(false);
  });
});

describe("createPayment", () => {
  it("creates a PENDING payment for an existing order with the order's total", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "30.00");

    const payment = await createPayment(order.id, { currency: "USD" }, testDb.client);

    expect(payment.orderId).toBe(order.id);
    expect(payment.amount).toBe(order.total.toString());
    expect(payment.currency).toBe("USD");
    expect(payment.status).toBe("PENDING");
    expect(payment.qrPayload).toBeNull();
    expect(payment.qrMd5).toBeNull();
    expect(payment.expiresAt).toBeNull();
    expect(payment.verifiedAt).toBeNull();
    expect(payment.transactionHash).toBeNull();
    expect(typeof payment.createdAt).toBe("string");
    expect(typeof payment.updatedAt).toBe("string");
  });

  it("stores the amount as a Prisma.Decimal matching the order total exactly", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "1234.56");

    await createPayment(order.id, {}, testDb.client);

    const row = await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } });
    expect(row.amount).toBeInstanceOf(Prisma.Decimal);
    expect(row.amount.toString()).toBe("1234.56");
  });

  it("accepts KHR currency", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "50.00");

    const payment = await createPayment(order.id, { currency: "KHR" }, testDb.client);

    expect(payment.currency).toBe("KHR");
  });

  it("enforces one Payment per order (orderId unique → 409)", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "10.00");

    await createPayment(order.id, {}, testDb.client);
    await expect(createPayment(order.id, {}, testDb.client)).rejects.toBeInstanceOf(AppError);
    await expect(createPayment(order.id, {}, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects a payment for a nonexistent order with 404", async () => {
    await expect(createPayment(999_999, {}, testDb.client)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects invalid input with 400 (AppError)", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "10.00");

    await expect(createPayment(order.id, { currency: "EUR" }, testDb.client)).rejects.toBeInstanceOf(AppError);
    await expect(createPayment(order.id, { currency: "EUR" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("does not modify the order status or create inventory events", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "10.00", "PENDING");

    await createPayment(order.id, {}, testDb.client);

    const after = await testDb.client.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(after.status).toBe("PENDING");
    const events = await testDb.client.inventoryEvent.count({ where: { productId: sharedProductId } });
    expect(events).toBe(0);
  });
});

describe("getPaymentByOrder", () => {
  it("returns the payment detail for an order that has one", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "88.00");
    await createPayment(order.id, {}, testDb.client);

    const payment = await getPaymentByOrder(order.id, testDb.client);

    expect(payment).not.toBeNull();
    expect(payment!.orderId).toBe(order.id);
    expect(payment!.amount).toBe(order.total.toString());
    expect(payment!.status).toBe("PENDING");
  });

  it("returns null for an order without a payment", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "5.00");

    expect(await getPaymentByOrder(order.id, testDb.client)).toBeNull();
  });
});

describe("generatePaymentForOrder (KHQR-B)", () => {
  const accountId = "miyabi-test@devb";
  const originalAccountId = process.env.BAKONG_ACCOUNT_ID;

  beforeAll(() => {
    process.env.BAKONG_ACCOUNT_ID = accountId;
  });

  afterAll(() => {
    if (originalAccountId === undefined) delete process.env.BAKONG_ACCOUNT_ID;
    else process.env.BAKONG_ACCOUNT_ID = originalAccountId;
  });

  it("generates a PENDING payment with a dynamic KHQR for a PENDING order", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "30.00");

    const payment = await generatePaymentForOrder(order.orderNumber, testDb.client);

    expect(payment.orderId).toBe(order.id);
    expect(payment.amount).toBe(order.total.toString());
    expect(payment.currency).toBe("USD");
    expect(payment.status).toBe("PENDING");
    expect(payment.qrPayload).toBeTruthy();
    expect(payment.qrMd5).toBeTruthy();
    expect(payment.expiresAt).toBeTruthy();
    expect(payment.qrMd5).toBe(md5Hex(payment.qrPayload!));
    expect(new Date(payment.expiresAt!).getTime() - new Date(payment.createdAt).getTime()).toBeLessThanOrEqual(PAYMENT_QR_TTL_MS + 5_000);
    expect(new Date(payment.expiresAt!)).toBeInstanceOf(Date);
    expect(new Date(payment.expiresAt!).getTime()).toBeGreaterThan(Date.now());
    expect(payment.verifiedAt).toBeNull();
    expect(payment.transactionHash).toBeNull();
  });

  it("encodes a valid dynamic KHQR with server-owned fields", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "1234.56");
    const payment = await generatePaymentForOrder(order.orderNumber, testDb.client);

    const decoded = BakongKHQR.decode(payment.qrPayload!) as {
      status: { code: number };
      data: Record<string, unknown> | null;
    };
    expect(decoded.status.code).toBe(0);
    expect(decoded.data).not.toBeNull();
    expect(decoded.data!.pointofInitiationMethod).toBe("12");
    expect(decoded.data!.transactionCurrency).toBe("840");
    expect(decoded.data!.transactionAmount).toBe(order.total.toFixed(2));
    expect(decoded.data!.billNumber).toBe(order.orderNumber);
    expect(decoded.data!.merchantName).toBe("Miyabi Tech");
    expect(decoded.data!.merchantCity).toBe("Phnom Penh");
    expect(decoded.data!.countryCode).toBe("KH");
    expect(decoded.data!.bakongAccountID).toBe(accountId);
    expect(BakongKHQR.verify(payment.qrPayload!).isValid).toBe(true);

    const created = Number(decoded.data!.creationTimestamp);
    const expires = Number(decoded.data!.expirationTimestamp);
    expect(Number.isFinite(created)).toBe(true);
    expect(Number.isFinite(expires)).toBe(true);
    expect(expires - created).toBeLessThanOrEqual(PAYMENT_QR_TTL_MS + 5_000);
    expect(expires).toBeGreaterThan(Date.now());
  });

  it("reuses the same unexpired PENDING payment (idempotent)", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "45.50");

    const first = await generatePaymentForOrder(order.orderNumber, testDb.client);
    const second = await generatePaymentForOrder(order.orderNumber, testDb.client);

    expect(second.id).toBe(first.id);
    expect(second.qrPayload).toBe(first.qrPayload);
    expect(second.qrMd5).toBe(first.qrMd5);
    expect(second.expiresAt).toBe(first.expiresAt);
    expect(second.status).toBe("PENDING");
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
    expect((await testDb.client.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });

  it("regenerates an expired payment in place (single row, fresh QR, same order)", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "75.00");
    const first = await generatePaymentForOrder(order.orderNumber, testDb.client);

    await testDb.client.payment.update({
      where: { orderId: order.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const second = await generatePaymentForOrder(order.orderNumber, testDb.client);

    expect(second.id).toBe(first.id);
    expect(second.qrPayload).not.toBe(first.qrPayload);
    expect(second.status).toBe("PENDING");
    expect(new Date(second.expiresAt!).getTime()).toBeGreaterThan(Date.now());
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
  });

  it("regenerates a FAILED-status payment in place, resetting it to PENDING", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "80.00");
    const first = await generatePaymentForOrder(order.orderNumber, testDb.client);
    await testDb.client.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } });

    const second = await generatePaymentForOrder(order.orderNumber, testDb.client);

    expect(second.id).toBe(first.id);
    expect(second.status).toBe("PENDING");
    expect(second.qrMd5).toBeTruthy();
    expect(second.qrMd5).not.toBe(first.qrMd5);
    expect(new Date(second.expiresAt!).getTime()).toBeGreaterThan(Date.now());
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
  });

  it("regenerates an EXPIRED-status payment in place, resetting it to PENDING", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "85.00");
    const first = await generatePaymentForOrder(order.orderNumber, testDb.client);
    await testDb.client.payment.update({ where: { orderId: order.id }, data: { status: "EXPIRED" } });

    const second = await generatePaymentForOrder(order.orderNumber, testDb.client);

    expect(second.id).toBe(first.id);
    expect(second.status).toBe("PENDING");
    expect(second.qrMd5).not.toBe(first.qrMd5);
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
  });

  it("regenerates a stale payment that has no QR data yet, in place", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "90.00");
    await createPayment(order.id, {}, testDb.client);

    const payment = await generatePaymentForOrder(order.orderNumber, testDb.client);

    expect(payment.status).toBe("PENDING");
    expect(payment.qrPayload).toBeTruthy();
    expect(payment.qrMd5).toBeTruthy();
    expect(payment.expiresAt).toBeTruthy();
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
  });

  it("rejects orders that are not PENDING with 409", async () => {
    for (const status of ["PROCESSING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"] as const) {
      const user = await seedCustomer();
      const order = await createTestOrder(user.id, "20.00", status);

      await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toBeInstanceOf(AppError);
      await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
    }
  });

  it("refuses to overwrite a PAID payment record with 409", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "60.00");
    await createPayment(order.id, {}, testDb.client);
    await testDb.client.payment.update({ where: { orderId: order.id }, data: { status: "PAID" } });

    await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toBeInstanceOf(AppError);
    await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("refuses to overwrite a CANCELLED payment record with 409", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "60.00");
    await createPayment(order.id, {}, testDb.client);
    await testDb.client.payment.update({ where: { orderId: order.id }, data: { status: "CANCELLED" } });

    await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("returns 404 for a nonexistent order", async () => {
    await expect(generatePaymentForOrder("MT-20991231-000001", testDb.client)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("fails with a configuration error when BAKONG_ACCOUNT_ID is unset", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "10.00");
    const saved = process.env.BAKONG_ACCOUNT_ID;
    delete process.env.BAKONG_ACCOUNT_ID;

    try {
      await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toBeInstanceOf(AppError);
      await expect(generatePaymentForOrder(order.orderNumber, testDb.client)).rejects.toMatchObject({ statusCode: 500 });
    } finally {
      process.env.BAKONG_ACCOUNT_ID = saved;
    }
  });
});

describe("Payment ↔ Order relation", () => {
  it("resolves from the Payment side", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "40.00");
    await createPayment(order.id, {}, testDb.client);

    const row = await testDb.client.payment.findUniqueOrThrow({
      where: { orderId: order.id },
      include: { order: true },
    });
    expect(row.order.id).toBe(order.id);
    expect(row.order.orderNumber).toBe(order.orderNumber);
  });

  it("resolves from the Order side", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "60.00");
    await createPayment(order.id, {}, testDb.client);

    const row = await testDb.client.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payment: true },
    });
    expect(row.payment?.orderId).toBe(order.id);
    expect(row.payment?.amount.toString()).toBe(order.total.toString());
  });
});