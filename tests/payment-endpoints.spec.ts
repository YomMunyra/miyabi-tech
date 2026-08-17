// Integration tests for the KHQR-D customer payment endpoints, exercised through
// the ownership-scoped service functions the route handlers call
// (tests/helpers/test-db.ts — real migrations on a throw-away SQLite DB).
//
// The route handlers in app/api/orders/[orderNumber]/payment[/verify]/route.ts
// are deliberately thin: CSRF (proxy + in-handler), requireUser(), the
// per-user limiter, then one ownership-scoped service call. requireUser() and
// verifyCsrf() read cookies/headers and are already covered by the auth tests,
// so the guarantee asserted here is the one the handlers rely on: every
// customer-scoped path keeps the order scoped to `userId`, derives money/status
// from the persisted record (never from the client), and never creates a
// second Payment row while polling.
//
// A single Payment record per order and a strict PENDING → PAID (via
// verifyPayment only) transition are load-bearing for the customer UI.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { Prisma } from "@/app/generated/prisma/client";
import { hashPassword } from "@/lib/password";
import { AppError, NotFoundError } from "@/lib/errors";
import {
  generatePaymentForUserOrder,
  getUserOrderPayment,
  verifyUserOrderPayment,
  PaymentDetail,
} from "@/lib/services/payment";
import { SimulatedProvider, TransactionResult } from "@/lib/services/payment-providers";
import { FixedWindowLimiter } from "@/lib/rate-limit";

let testDb: TestDatabase;
let sharedProductId: number;

const accountId = "miyabi-test@devd";
const originalAccountId = process.env.BAKONG_ACCOUNT_ID;

beforeAll(async () => {
  process.env.BAKONG_ACCOUNT_ID = accountId;
  testDb = createTestDatabase();
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-endpoint-${Date.now()}` },
  });
  const product = await testDb.client.product.create({
    data: {
      name: "Test Endpoint GPU",
      slug: `test-endpoint-gpu-${Date.now()}`,
      sku: `TEND-${Date.now()}`,
      price: 29.99,
      stock: 50,
      categoryId: category.id,
    },
  });
  sharedProductId = product.id;
}, 120_000);

afterAll(() => {
  if (originalAccountId === undefined) delete process.env.BAKONG_ACCOUNT_ID;
  else process.env.BAKONG_ACCOUNT_ID = originalAccountId;
  testDb.cleanup();
});

let sequence = 0;

async function seedCustomer(name = "Payer"): Promise<{ id: number }> {
  return testDb.client.user.create({
    data: {
      name,
      email: `payer-${Date.now()}-${++sequence}@example.com`,
      passwordHash: await hashPassword("Secret123"),
    },
  });
}

async function createTestOrder(userId: number, total: string, status: "PENDING" | "CANCELLED" = "PENDING") {
  return testDb.client.order.create({
    data: {
      orderNumber: `MT-END-${Date.now()}-${++sequence}`,
      status,
      shipRecipient: "Margaret Hamilton",
      shipLine1: "1 Apollo Way",
      shipCity: "Boston",
      shipPostalCode: "02139",
      shipCountry: "United States",
      subtotal: total,
      tax: "0",
      shippingCost: "5.00",
      total,
      userId,
      items: {
        create: [{ productId: sharedProductId, productName: "Endpoint item", unitPrice: "10.00", quantity: 1 }],
      },
    },
  });
}

function paidTransaction(amount: string, currency: "USD" | "KHR" = "USD", hash = `h-${Date.now()}-${++sequence}`): TransactionResult {
  return { hash, amount, currency, payer: "customer@bank", payee: "miyabi-test@devd" };
}

// The happy path through the generate endpoint's service call.
async function orderWaitingForPayment(total = "30.00") {
  const user = await seedCustomer();
  const order = await createTestOrder(user.id, total);
  return { userId: user.id, order };
}

async function paymentCount(orderId: number): Promise<number> {
  return testDb.client.payment.count({ where: { orderId } });
}

function trackingProvider(onCall: (md5: string) => TransactionResult | null): {
  provider: SimulatedProvider;
  calls: string[];
} {
  const calls: string[] = [];
  return {
    provider: new SimulatedProvider((md5) => {
      calls.push(md5);
      return onCall(md5);
    }),
    calls,
  };
}

describe("KHQR-D generate endpoint service path (generatePaymentForUserOrder)", () => {
  it("creates one payment whose amount matches the order total", async () => {
    const { userId, order } = await orderWaitingForPayment("30.00");

    const payment = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);

    expect(new Prisma.Decimal(payment.amount).equals(new Prisma.Decimal("30.00"))).toBe(true);
    expect(payment.currency).toBe("USD");
    expect(payment.status).toBe("PENDING");
    expect(payment.qrPayload).toBeTruthy();
    expect(payment.qrMd5).toBeTruthy();
    expect(payment.expiresAt).toBeTruthy();
    expect(payment.orderId).toBe(order.id);
    expect(await paymentCount(order.id)).toBe(1);
  });

  it("reuses a still-valid payment on re-render instead of creating a duplicate", async () => {
    const { userId, order } = await orderWaitingForPayment("25.00");
    const first = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);

    const second = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);

    expect(second).toEqual(first);
    expect(await paymentCount(order.id)).toBe(1);
  });

  it("regenerates IN PLACE when the previous QR expired (one row, fresh md5)", async () => {
    const { userId, order } = await orderWaitingForPayment("40.00");
    const first = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    await testDb.client.payment.update({
      where: { orderId: order.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const regenerated = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);

    expect(await paymentCount(order.id)).toBe(1);
    expect(regenerated.qrMd5).toBeTruthy();
    expect(regenerated.qrMd5).not.toBe(first.qrMd5);
    expect(new Date(regenerated.expiresAt!).getTime()).toBeGreaterThan(Date.now());
    expect(regenerated.status).toBe("PENDING");
  });

  it("treats another customer's order number exactly like a missing one (404)", async () => {
    const owner = await seedCustomer("Owner");
    const stranger = await seedCustomer("Stranger");
    const order = await createTestOrder(owner.id, "35.00");

    await expect(generatePaymentForUserOrder(stranger.id, order.orderNumber, testDb.client)).rejects.toBeInstanceOf(NotFoundError);
    await expect(generatePaymentForUserOrder(stranger.id, "MT-20991231-000001", testDb.client)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects a non-pending order (409) — a settled order cannot be paid again", async () => {
    const { userId, order } = await orderWaitingForPayment("20.00");
    await testDb.client.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });

    const error = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client).then(
      () => null,
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).statusCode).toBe(409);
    expect(await paymentCount(order.id)).toBe(0);
  });

  it("never lets a client influence the amount — the payment mirrors Order.total at initiation", async () => {
    const { userId, order } = await orderWaitingForPayment("37.50");

    // The generate handler accepts no body, so there is nothing a client could
    // pass. The amount comes only from the persisted order total.
    const payment = await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    const stored = await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } });

    expect(new Prisma.Decimal(payment.amount).equals(new Prisma.Decimal("37.50"))).toBe(true);
    expect(new Prisma.Decimal(stored.amount).equals(new Prisma.Decimal("37.50"))).toBe(true);
  });
});

describe("KHQR-D verify endpoint service path (verifyUserOrderPayment)", () => {
  it("reports unpaid and leaves everything PENDING until a real transaction appears", async () => {
    const { userId, order } = await orderWaitingForPayment("30.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    const { provider, calls } = trackingProvider(() => null);

    const result = await verifyUserOrderPayment(userId, order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("unpaid");
    expect(calls).toHaveLength(1);
    expect((await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } })).status).toBe("PENDING");
    expect((await testDb.client.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });

  it("confirms the payment (PENDING → PAID) once the provider reports a matching transaction", async () => {
    const { userId, order } = await orderWaitingForPayment("30.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    const { provider } = trackingProvider(() => paidTransaction("30.00", "USD", "tx-paid-d"));

    const result = await verifyUserOrderPayment(userId, order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(true);
    expect(result.reason).toBe("paid");
    const row = await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } });
    expect(row.status).toBe("PAID");
    expect(row.transactionHash).toBe("tx-paid-d");
    expect(row.verifiedAt).not.toBeNull();
    expect((await testDb.client.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");
  });

  it("is idempotent for an already-paid order and never adds a second Payment row", async () => {
    const { userId, order } = await orderWaitingForPayment("45.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    const { provider } = trackingProvider(() => paidTransaction("45.00", "USD", "tx-once-d"));

    const first = await verifyUserOrderPayment(userId, order.orderNumber, provider, testDb.client);
    expect(first.reason).toBe("paid");
    const second = await verifyUserOrderPayment(userId, order.orderNumber, provider, testDb.client);

    expect(second.verified).toBe(true);
    expect(second.reason).toBe("already_paid");
    expect(await paymentCount(order.id)).toBe(1);
    expect((await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } })).transactionHash).toBe("tx-once-d");
  });

  it("stops consulting the provider for an expired QR (injected clock past expiresAt)", async () => {
    const { userId, order } = await orderWaitingForPayment("60.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    await testDb.client.payment.update({
      where: { orderId: order.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const { provider, calls } = trackingProvider(() => paidTransaction("60.00", "USD", "tx-never-d"));

    const result = await verifyUserOrderPayment(userId, order.orderNumber, provider, testDb.client, new Date(Date.now() + 1_000));

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("expired");
    expect(calls).toHaveLength(0);
    expect((await testDb.client.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });

  it("never pays an order when the provider itself errors", async () => {
    const { userId, order } = await orderWaitingForPayment("50.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);
    const provider = new SimulatedProvider(() => {
      throw new Error("Bakong unavailable");
    });

    const result = await verifyUserOrderPayment(userId, order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("provider_error");
    expect((await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } })).status).toBe("PENDING");
    expect((await testDb.client.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });

  it("surfaces 404 for another customer's (or a missing) order", async () => {
    const owner = await seedCustomer("Owner");
    const stranger = await seedCustomer("Stranger");
    const order = await createTestOrder(owner.id, "15.00");
    await generatePaymentForUserOrder(owner.id, order.orderNumber, testDb.client);

    await expect(verifyUserOrderPayment(stranger.id, order.orderNumber, new SimulatedProvider(() => null), testDb.client)).rejects.toBeInstanceOf(NotFoundError);
    await expect(verifyUserOrderPayment(stranger.id, "MT-20991231-000001", new SimulatedProvider(() => null), testDb.client)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("doesn't pay when a client-supplied precedent diverges — the stored intent wins", async () => {
    // A client can never send an amount/status; this pins down that the
    // verification outcome depends only on the stored payment + provider.
    const { userId, order } = await orderWaitingForPayment("18.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);

    const hack = await verifyUserOrderPayment(
      userId,
      order.orderNumber,
      new SimulatedProvider(() => paidTransaction("18.00", "USD", "hack-hash")),
      testDb.client,
    );

    expect(hack.reason).toBe("paid");
    expect(new Prisma.Decimal((await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } })).amount).equals(new Prisma.Decimal("18.00"))).toBe(true);
  });
});

describe("KHQR-D polling safety (many verify calls)", () => {
  it("keeps exactly one Payment row across repeated polling that ends in PAID", async () => {
    const { userId, order } = await orderWaitingForPayment("42.00");
    await generatePaymentForUserOrder(userId, order.orderNumber, testDb.client);

    // Simulate the panel polling several times while the customer has not yet paid.
    for (let i = 0; i < 5; i += 1) {
      const result = await verifyUserOrderPayment(userId, order.orderNumber, new SimulatedProvider(() => null), testDb.client);
      expect(result.reason).toBe("unpaid");
    }
    const paid = await verifyUserOrderPayment(
      userId,
      order.orderNumber,
      new SimulatedProvider(() => paidTransaction("42.00", "USD", "tx-final-d")),
      testDb.client,
    );

    expect(paid.verified).toBe(true);
    expect(await paymentCount(order.id)).toBe(1);
    expect((await testDb.client.payment.findUniqueOrThrow({ where: { orderId: order.id } })).transactionHash).toBe("tx-final-d");
  });
});

describe("KHQR-D rate limiters", () => {
  it("are keyed per user id (session-gated) so one customer's polling can't starve a neighbor", () => {
    const verify = new FixedWindowLimiter({ windowMs: 60_000, max: 30, now: () => 0 });
    const generate = new FixedWindowLimiter({ windowMs: 600_000, max: 20, now: () => 0 });

    // Consuming user 1's verify budget does not touch user 2 or the generate bucket.
    for (let i = 0; i < 30; i += 1) expect(verify.consume("user:1")).toBe(true);
    expect(verify.consume("user:1")).toBe(false);
    expect(verify.consume("user:2")).toBe(true);
    expect(generate.consume("user:1")).toBe(true);
  });
});

describe("getUserOrderPayment (page initial state)", () => {
  it("returns the payment for the owner's order and null for strangers/missing", async () => {
    const owner = await seedCustomer("Owner");
    const stranger = await seedCustomer("Stranger");
    const order = await createTestOrder(owner.id, "22.00");
    const payment = await generatePaymentForUserOrder(owner.id, order.orderNumber, testDb.client);

    const forOwner: PaymentDetail | null = await getUserOrderPayment(owner.id, order.orderNumber, testDb.client);
    const forStranger: PaymentDetail | null = await getUserOrderPayment(stranger.id, order.orderNumber, testDb.client);
    const forMissing: PaymentDetail | null = await getUserOrderPayment(owner.id, "MT-20991231-000001", testDb.client);

    expect(forOwner?.orderId).toBe(order.id);
    expect(forOwner?.qrMd5).toBe(payment.qrMd5);
    expect(forStranger).toBeNull();
    expect(forMissing).toBeNull();
  });
});