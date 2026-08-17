// KHQR-E — admin payment visibility data coverage, against a throw-away SQLite
// DB (real migrations, see tests/helpers/test-db.ts).
//
// The admin order detail page reads the Payment through the existing
// getPaymentByOrder(order.id) service (no new helper, no API endpoint). These
// tests pin the exact shapes the PaymentInfoPanel consumes: an order with no
// Payment yields null (the page renders "No payment record." without crashing),
// a PENDING payment exposes status/amount/currency/expiry correctly, a PAID
// payment carries verifiedAt + transactionHash, and an EXPIRED payment stays
// readable as history. No Payment row is ever created to fetch one — only the
// rows these tests create explicitly are read back.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { Prisma } from "@/app/generated/prisma/client";
import { getPaymentByOrder } from "@/lib/services/payment";

let testDb: TestDatabase;
let sharedProductId: number;

beforeAll(async () => {
  testDb = createTestDatabase();
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-payinfo-${Date.now()}` },
  });
  const product = await testDb.client.product.create({
    data: {
      name: "Payinfo GPU",
      slug: `payinfo-gpu-${Date.now()}`,
      sku: `PAYI-${Date.now()}`,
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

async function seedOrder(total = "50.00") {
  const user = await testDb.client.user.create({
    data: {
      name: "Payment Buyer",
      email: `payinfo-${Date.now()}-${++sequence}@example.com`,
      passwordHash: await hashPassword("Secret123"),
    },
  });
  return testDb.client.order.create({
    data: {
      orderNumber: `MT-PAY-${Date.now()}-${++sequence}`,
      status: "PENDING",
      shipRecipient: "Grace Hopper",
      shipLine1: "1 Compiler St",
      shipCity: "New York",
      shipPostalCode: "10001",
      shipCountry: "United States",
      subtotal: total,
      tax: "0",
      shippingCost: "5.00",
      total,
      userId: user.id,
      items: {
        create: [{ productId: sharedProductId, productName: "Payinfo item", unitPrice: "10.00", quantity: 1 }],
      },
    },
  });
}

const qrPayload = "00020101021129370011662659714281".repeat(6);
const qrMd5 = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
const transactionHash = "tx-khqr-e-" + "1a2b3c4d5e6f7890".repeat(2);

describe("getPaymentByOrder (admin payment panel data)", () => {
  it("returns null for an order with no Payment — the page shows the empty state", async () => {
    const order = await seedOrder();
    expect(await getPaymentByOrder(order.id, testDb.client)).toBeNull();
  });

  it("exposes a PENDING payment with amount, currency, expiry and md5", async () => {
    const order = await seedOrder("75.25");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await testDb.client.payment.create({
      data: { orderId: order.id, qrPayload, qrMd5, amount: "75.25", currency: "USD", status: "PENDING", expiresAt },
    });

    const payment = await getPaymentByOrder(order.id, testDb.client);

    expect(payment).not.toBeNull();
    expect(payment!.status).toBe("PENDING");
    expect(new Prisma.Decimal(payment!.amount).equals(new Prisma.Decimal(order.total))).toBe(true);
    expect(payment!.currency).toBe("USD");
    expect(payment!.expiresAt).toBe(expiresAt.toISOString());
    expect(payment!.qrMd5).toBe(qrMd5);
    expect(payment!.verifiedAt).toBeNull();
    expect(payment!.transactionHash).toBeNull();
    expect(payment!.createdAt).toBeTruthy();
  });

  it("exposes verifiedAt and transactionHash on a PAID payment", async () => {
    const order = await seedOrder("90.00");
    const verifiedAt = new Date(Date.now() - 60 * 60 * 1000);
    await testDb.client.payment.create({
      data: {
        orderId: order.id,
        qrPayload,
        qrMd5,
        amount: "90.00",
        currency: "USD",
        status: "PAID",
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        verifiedAt,
        transactionHash,
      },
    });

    const payment = await getPaymentByOrder(order.id, testDb.client);

    expect(payment!.status).toBe("PAID");
    expect(payment!.verifiedAt).toBe(verifiedAt.toISOString());
    expect(payment!.transactionHash).toBe(transactionHash);
  });

  it("keeps an EXPIRED payment readable as history", async () => {
    const order = await seedOrder("40.00");
    await testDb.client.payment.create({
      data: {
        orderId: order.id,
        qrPayload,
        qrMd5,
        amount: "40.00",
        currency: "USD",
        status: "EXPIRED",
        expiresAt: new Date(Date.now() - 60 * 1000),
      },
    });

    const payment = await getPaymentByOrder(order.id, testDb.client);

    expect(payment!.status).toBe("EXPIRED");
    expect(payment!.expiresAt).toBeTruthy();
    expect(payment!.qrMd5).toBe(qrMd5);
    expect(payment!.verifiedAt).toBeNull();
  });

  it("carries long md5/hash values through untouched (the panel wraps, never truncates)", async () => {
    const order = await seedOrder("33.33");
    const longMd5 = "c".repeat(64);
    const longHash = "tx-".concat("a".repeat(120));
    await testDb.client.payment.create({
      data: {
        orderId: order.id,
        qrPayload,
        qrMd5: longMd5,
        amount: "33.33",
        currency: "USD",
        status: "PAID",
        expiresAt: new Date(Date.now() + 60 * 1000),
        verifiedAt: new Date(Date.now() - 60 * 1000),
        transactionHash: longHash,
      },
    });

    const payment = await getPaymentByOrder(order.id, testDb.client);

    expect(payment!.qrMd5).toBe(longMd5);
    expect(payment!.transactionHash).toBe(longHash);
  });
});