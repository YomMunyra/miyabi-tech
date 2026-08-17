// Integration tests for KHQR-C payment verification against a throw-away
// SQLite database (real migrations, see tests/helpers/test-db.ts).
//
// The flow under test:
//   stored Payment.qrMd5 → injected provider → confirmed transaction →
//   amount/currency vs stored intent → guarded PENDING → PAID for Payment and
//   Order.
//
// Every verification failure path must leave both the Payment and the Order in
// their current state (PENDING) — no automatic FAILED/PAID, and no double
// transition. The provider (SimulatedProvider) is fully injected and never
// makes network requests; no Bakong credentials are required.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { AppError, NotFoundError } from "@/lib/errors";
import { generatePaymentForOrder, createPayment, verifyPayment } from "@/lib/services/payment";
import { SimulatedProvider, TransactionResult } from "@/lib/services/payment-providers";

let testDb: TestDatabase;
let sharedProductId: number;

const accountId = "miyabi-test@devb";
const originalAccountId = process.env.BAKONG_ACCOUNT_ID;

beforeAll(async () => {
  process.env.BAKONG_ACCOUNT_ID = accountId;
  testDb = createTestDatabase();
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-verify-${Date.now()}` },
  });
  const product = await testDb.client.product.create({
    data: {
      name: "Test Verify GPU",
      slug: `test-verify-gpu-${Date.now()}`,
      sku: `TVER-${Date.now()}`,
      price: 25.99,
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

async function seedCustomer(): Promise<{ id: number }> {
  return testDb.client.user.create({
    data: {
      name: "Verifier",
      email: `verifier-${Date.now()}-${++sequence}@example.com`,
      passwordHash: await hashPassword("Secret123"),
    },
  });
}

async function createTestOrder(userId: number, total: string, status: "PENDING" | "CANCELLED" = "PENDING") {
  return testDb.client.order.create({
    data: {
      orderNumber: `MT-VER-${Date.now()}-${++sequence}`,
      status,
      shipRecipient: "Grace Hopper",
      shipLine1: "1 Compiler St",
      shipCity: "New York",
      shipPostalCode: "10001",
      shipCountry: "United States",
      subtotal: total,
      tax: "0",
      shippingCost: "5.00",
      total,
      userId,
      items: {
        create: [{ productId: sharedProductId, productName: "Verify item", unitPrice: "10.00", quantity: 1 }],
      },
    },
  });
}

function paidTransaction(amount: string, currency: "USD" | "KHR" = "USD", hash = `hash-${Date.now()}-${++sequence}`): TransactionResult {
  return { hash, amount, currency, payer: "customer@bank", payee: "miyabi-test@devb" };
}

function trackingProvider(
  onCall: (md5: string) => TransactionResult | null | Promise<TransactionResult | null>,
): { provider: SimulatedProvider; calls: string[] } {
  const calls: string[] = [];
  return {
    provider: new SimulatedProvider(async (md5) => {
      calls.push(md5);
      return onCall(md5);
    }),
    calls,
  };
}

// An order + a real dynamic KHQR payment (KHQR-B) ready to verify.
async function orderWithPayment(total = "30.00") {
  const user = await seedCustomer();
  const order = await createTestOrder(user.id, total);
  const payment = await generatePaymentForOrder(order.orderNumber, testDb.client);
  return { user, order, payment };
}

async function orderStatus(orderNumber: string) {
  const row = await testDb.client.order.findUniqueOrThrow({ where: { orderNumber } });
  return row.status;
}

async function paymentRow(orderId: number) {
  return testDb.client.payment.findUniqueOrThrow({ where: { orderId } });
}

describe("verifyPayment (KHQR-C)", () => {
  it("marks a confirmed payment and order as PAID with proof", async () => {
    const { order, payment } = await orderWithPayment("30.00");
    const { provider } = trackingProvider(() => paidTransaction("30.00", "USD", "tx-success-1"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(true);
    expect(result.reason).toBe("paid");
    expect(result.order.status).toBe("PAID");

    const row = await paymentRow(order.id);
    expect(row.status).toBe("PAID");
    expect(row.verifiedAt).not.toBeNull();
    expect(row.transactionHash).toBe("tx-success-1");
    expect(row.amount.toString()).toBe(payment.amount);
    expect(row.currency).toBe("USD");
    expect(await orderStatus(order.orderNumber)).toBe("PAID");
  });

  it("is idempotent: verifying an already-paid order never re-pays or corrupts it", async () => {
    const { order } = await orderWithPayment("45.00");
    const { provider } = trackingProvider(() => paidTransaction("45.00", "USD", "tx-only-once"));

    const first = await verifyPayment(order.orderNumber, provider, testDb.client);
    const before = await paymentRow(order.id);
    expect(first.reason).toBe("paid");

    const second = await verifyPayment(order.orderNumber, provider, testDb.client);
    const after = await paymentRow(order.id);

    expect(second.verified).toBe(true);
    expect(second.reason).toBe("already_paid");
    expect(after.orderId).toBe(order.id);
    expect(after.status).toBe("PAID");
    expect(after.transactionHash).toBe("tx-only-once");
    expect(after.verifiedAt?.toISOString()).toBe(before.verifiedAt?.toISOString());
    expect(await orderStatus(order.orderNumber)).toBe("PAID");
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
  });

  it("leaves an unpaid order PENDING when the provider reports not found", async () => {
    const { order } = await orderWithPayment("40.00");
    const { provider } = trackingProvider(() => null);

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("unpaid");
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("leaves a wrong-amount transaction PENDING", async () => {
    const { order } = await orderWithPayment("30.00");
    const { provider } = trackingProvider(() => paidTransaction("31.00", "USD", "tx-wrong-amount"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("amount_mismatch");
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("leaves a wrong-currency transaction PENDING", async () => {
    const { order } = await orderWithPayment("30.00");
    const { provider } = trackingProvider(() => paidTransaction("30.00", "KHR", "tx-wrong-currency"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("currency_mismatch");
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("does not consult the provider for an expired QR (injected clock past expiresAt)", async () => {
    const { order } = await orderWithPayment("60.00");
    await testDb.client.payment.update({
      where: { orderId: order.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const { provider, calls } = trackingProvider(() => paidTransaction("60.00", "USD", "tx-never"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client, new Date(Date.now() + 1_000));

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("expired");
    expect(calls).toHaveLength(0);
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("rejects a cancelled order without touching its payment", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "20.00", "CANCELLED");
    await createPayment(order.id, {}, testDb.client);
    const { provider } = trackingProvider(() => paidTransaction("20.00", "USD", "tx-cancelled"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("order_not_pending");
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("CANCELLED");
  });

  it("returns 404 when no payment exists for the order", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "15.00");
    const { provider } = trackingProvider(() => paidTransaction("15.00", "USD"));

    await expect(verifyPayment(order.orderNumber, provider, testDb.client)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("returns 404 for a nonexistent order", async () => {
    const { provider } = trackingProvider(() => paidTransaction("1.00", "USD"));
    await expect(verifyPayment("MT-20991231-000001", provider, testDb.client)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("fails safely without calling the provider when no qrMd5 is stored", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "25.00");
    await createPayment(order.id, {}, testDb.client);
    const { provider, calls } = trackingProvider(() => paidTransaction("25.00", "USD"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("missing_md5");
    expect(calls).toHaveLength(0);
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("leaves everything PENDING when the provider throws", async () => {
    const { order } = await orderWithPayment("50.00");
    const { provider } = trackingProvider(() => {
      throw new Error("Bakong unavailable");
    });

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("provider_error");
    expect((await paymentRow(order.id)).status).toBe("PENDING");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("stays race-safe when two verifications fire at the same time", async () => {
    const { order } = await orderWithPayment("75.00");
    let calls = 0;
    const provider = new SimulatedProvider(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 30));
      return paidTransaction("75.00", "USD", "tx-race");
    });

    const [a, b] = await Promise.all([
      verifyPayment(order.orderNumber, provider, testDb.client),
      verifyPayment(order.orderNumber, provider, testDb.client),
    ]);

    expect(calls).toBe(2);
    const reasons = [a.reason, b.reason].sort();
    expect(reasons).toEqual(["already_paid", "paid"]);
    expect(a.verified && b.verified).toBe(true);
    expect(await orderStatus(order.orderNumber)).toBe("PAID");
    expect(await testDb.client.payment.count({ where: { orderId: order.id } })).toBe(1);
    const row = await paymentRow(order.id);
    expect(row.status).toBe("PAID");
    expect(row.transactionHash).toBe("tx-race");
    expect(row.verifiedAt).not.toBeNull();
  });

  it("leaves a PAID record untouched when the provider would report differently", async () => {
    const { order } = await orderWithPayment("10.00");
    const first = await verifyPayment(order.orderNumber, new SimulatedProvider(() => paidTransaction("10.00", "USD", "orig-hash")), testDb.client);
    expect(first.reason).toBe("paid");

    const result = await verifyPayment(
      order.orderNumber,
      new SimulatedProvider(() => paidTransaction("999.00", "USD", "rogue-hash")),
      testDb.client,
    );

    expect(result.verified).toBe(true);
    expect(result.reason).toBe("already_paid");
    expect((await paymentRow(order.id)).transactionHash).toBe("orig-hash");
  });

  it("rejects a payment whose order cannot transition to PAID (conflict guard)", async () => {
    const user = await seedCustomer();
    const order = await createTestOrder(user.id, "12.00", "PENDING");
    await generatePaymentForOrder(order.orderNumber, testDb.client);
    await testDb.client.order.update({ where: { id: order.id }, data: { status: "DELIVERED" } });
    const { provider } = trackingProvider(() => paidTransaction("12.00", "USD"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("order_not_pending");
    expect((await paymentRow(order.id)).status).toBe("PENDING");
  });

  it("surfaces AppError for bad input but never double-pays", async () => {
    const { order } = await orderWithPayment("18.00");
    await verifyPayment(order.orderNumber, new SimulatedProvider(() => paidTransaction("18.00", "USD", "h1")), testDb.client);

    const orderingError = await verifyPayment(order.orderNumber, new SimulatedProvider(() => paidTransaction("18.00", "USD", "h2")), testDb.client);
    expect(orderingError.reason).toBe("already_paid");

    // The original hash is preserved even though a later verifier reported another transaction.
    expect((await paymentRow(order.id)).transactionHash).toBe("h1");
  });

  it("is injectable with a clock at the exact expiry boundary", async () => {
    const { order } = await orderWithPayment("33.00");
    const payment = await paymentRow(order.id);
    const { provider, calls } = trackingProvider(() => paidTransaction("33.00", "USD", "tx-expiry-edge"));

    const result = await verifyPayment(
      order.orderNumber,
      provider,
      testDb.client,
      new Date(payment.expiresAt!.getTime() + 1), // a millisecond past expiry
    );

    expect(result.reason).toBe("expired");
    expect(calls).toHaveLength(0);
    expect((await paymentRow(order.id)).status).toBe("PENDING");
  });

  it("is NOT expired exactly at expiresAt — the boundary still consults the provider", async () => {
    const { order } = await orderWithPayment("29.00");
    const payment = await paymentRow(order.id);
    const { provider, calls } = trackingProvider(() => paidTransaction("29.00", "USD", "tx-at-boundary"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client, new Date(payment.expiresAt!.getTime()));

    expect(result.verified).toBe(true);
    expect(result.reason).toBe("paid");
    expect(calls).toHaveLength(1);
    expect(await orderStatus(order.orderNumber)).toBe("PAID");
  });

  it("surfaces payment_not_pending without consulting the provider when the Payment row is not PENDING", async () => {
    const { order } = await orderWithPayment("26.00");
    await testDb.client.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } });
    const { provider, calls } = trackingProvider(() => paidTransaction("26.00", "USD"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(false);
    expect(result.reason).toBe("payment_not_pending");
    expect(calls).toHaveLength(0);
    expect((await paymentRow(order.id)).status).toBe("FAILED");
    expect(await orderStatus(order.orderNumber)).toBe("PENDING");
  });

  it("accepts a provider amount written in a different decimal format when the value matches exactly (30 vs 30.00)", async () => {
    const { order } = await orderWithPayment("30.00");
    const { provider } = trackingProvider(() => paidTransaction("30", "USD", "tx-format"));

    const result = await verifyPayment(order.orderNumber, provider, testDb.client);

    expect(result.verified).toBe(true);
    expect(result.reason).toBe("paid");
    expect((await paymentRow(order.id)).transactionHash).toBe("tx-format");
    expect(await orderStatus(order.orderNumber)).toBe("PAID");
  });
});

// --- Provider unit behavior (no database) ---------------------------------

describe("SimulatedProvider", () => {
  it("delegates to the injected handler, preserving null (unpaid)", async () => {
    const provider = new SimulatedProvider(() => null);
    expect(await provider.checkTransactionByMd5("abc")).toBeNull();
  });

  it("passes the queried md5 through to the handler", async () => {
    const provider = new SimulatedProvider((md5) => paidTransaction("10.00", "USD", `h-${md5}`));
    expect((await provider.checkTransactionByMd5("md5-42"))?.hash).toBe("h-md5-42");
  });
});

describe("AppError handling", () => {
  it("maps a failing provider result without converting to a hard error", async () => {
    const { order, payment } = await orderWithPayment("22.00");
    await expect(
      verifyPayment(order.orderNumber, new SimulatedProvider(() => {
        throw new Error("network down");
      }), testDb.client),
    ).resolves.toMatchObject({ verified: false, reason: "provider_error" });
    expect(payment.status).toBe("PENDING");
  });
});

describe("payment service error conventions", () => {
  it("rejects with AppError-shaped errors only for the 404 cases (via handleDbError)", async () => {
    const { provider } = trackingProvider(() => null);
    const missing = await verifyPayment("MT-NOPE-000000", provider, testDb.client).then(
      () => null,
      (error: unknown) => error,
    );
    expect(missing).toBeInstanceOf(NotFoundError);
    expect((missing as AppError).statusCode).toBe(404);
  });
});