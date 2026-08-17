// Payment service foundation (KHQR-A) — inert until the KHQR-B/C passes.
//
// KHQR-A deliberately establishes boundaries only:
//
//   - declares the `PaymentProvider` shape that a later verification pass
//     (KHQR-C) will contract against (`SimulatedProvider`, `BakongProvider`),
//   - exposes the persistence primitives the later passes need — creating a
//     Payment record for an order and reading it back — WITHOUT generating QR
//     codes, calling Bakong, or changing any order status.
//
// This service never marks an order PAID. The only mechanism that may move an
// order out of PENDING remains the existing transactional
// `updateOrderStatus()` in lib/services/admin-orders.ts. Nothing in the
// application calls this service yet, so the app behaves exactly as before.
//
// Money follows the repository convention: `Prisma.Decimal` at rest,
// serialized as strings over the wire. `createPayment` captures the payment
// amount from the order's frozen `total`, so `Payment.amount` always mirrors
// `Order.total` at initiation — a later verification pass cross-checks the
// provider-reported amount against this stored intent.

import { prisma } from "@/lib/prisma";
import { BakongKHQR, IndividualInfo, khqrData } from "bakong-khqr";
import { Prisma, PrismaClient } from "@/app/generated/prisma/client";
import type { PaymentStatus } from "@/app/generated/prisma/enums";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { PAYMENT_CURRENCIES, paymentCreateSchema } from "@/lib/validation/payment";

export type PaymentCurrency = (typeof PAYMENT_CURRENCIES)[number];

// KHQR-B — dynamic QR generation policy.
//
//   - Merchant identity: the Bakong wallet the QR pays to, from the server-only
//     BAKONG_ACCOUNT_ID env var (name@domain format the SDK requires). The
//     merchant display name/city are branded constants.
//   - Validity window: dynamic KHQR must expire within 10 minutes (NBC rule).
//   - Amount: fixed to 2 decimals from Order.total (never floats, and Bakong
//     rejects more than 2 decimals; the SDK refuses KHR amounts with cents).
export const PAYMENT_QR_TTL_MS = 10 * 60 * 1000;
const MERCHANT_NAME = "Miyabi Tech";
const MERCHANT_CITY = "Phnom Penh";

// Placeholder for the future verification-provider boundary. KHQR-C will
// define the real contract (e.g. a `checkTransaction(qrMd5)` method) and the
// `SimulatedProvider` / `BakongProvider` implementations. KHQR-A intentionally
// declares no methods and never instantiates or calls any provider.
export interface PaymentProvider {
  readonly name: string;
}

export type PaymentDetail = {
  id: number;
  orderId: number;
  qrPayload: string | null;
  qrMd5: string | null;
  amount: string;
  currency: string;
  status: PaymentStatus;
  expiresAt: string | null;
  verifiedAt: string | null;
  transactionHash: string | null;
  createdAt: string;
  updatedAt: string;
};

const paymentSelect = {
  id: true,
  orderId: true,
  qrPayload: true,
  qrMd5: true,
  amount: true,
  currency: true,
  status: true,
  expiresAt: true,
  verifiedAt: true,
  transactionHash: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PaymentSelect;

type PaymentRow = {
  id: number;
  orderId: number;
  qrPayload: string | null;
  qrMd5: string | null;
  amount: Prisma.Decimal;
  currency: string;
  status: PaymentStatus;
  expiresAt: Date | null;
  verifiedAt: Date | null;
  transactionHash: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toPaymentDetail(payment: PaymentRow): PaymentDetail {
  return {
    id: payment.id,
    orderId: payment.orderId,
    qrPayload: payment.qrPayload,
    qrMd5: payment.qrMd5,
    amount: payment.amount.toString(),
    currency: payment.currency,
    status: payment.status,
    expiresAt: payment.expiresAt ? payment.expiresAt.toISOString() : null,
    verifiedAt: payment.verifiedAt ? payment.verifiedAt.toISOString() : null,
    transactionHash: payment.transactionHash,
    createdAt: payment.createdAt.toISOString(),
    updatedAt: payment.updatedAt.toISOString(),
  };
}

// Creates the one Payment record for an existing order (orderId is unique).
// The intended amount is captured from the order's `total` in the same
// transaction; the currency is validated ("USD" now, "KHR" reserved). A
// missing order is a 404; a second payment for the same order is a 409. The
// order's status is never touched.
export async function createPayment(orderId: number, input: unknown, db: PrismaClient = prisma): Promise<PaymentDetail> {
  const parsed = paymentCreateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid payment details.", 400);
  }

  return handleDbError(async () => {
    return db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundError("Order not found.");
      return toPaymentDetail(
        await tx.payment.create({
          data: {
            orderId,
            amount: order.total,
            currency: parsed.data.currency,
          },
          select: paymentSelect,
        }),
      );
    });
  });
}

// The payment record for an order, or null if none has been initiated.
export async function getPaymentByOrder(orderId: number, db: PrismaClient = prisma): Promise<PaymentDetail | null> {
  const payment = await db.payment.findUnique({
    where: { orderId },
    select: paymentSelect,
  });
  return payment ? toPaymentDetail(payment) : null;
}

// Generates (or reuses) the dynamic KHQR for a PENDING order (KHQR-B).
//
// The QR is the official SDK's individual dynamic KHQR. Every field is
// server-owned: the amount is Order.total fixed to 2 decimals, the currency is
// USD (numeric ISO 840 — the current checkout currency), the bill number is the
// order number (unique per QR, so a paid QR cannot be reused for another order),
// and the expiration is now + PAYMENT_QR_TTL_MS (10 minutes). The stored md5 is
// the digest of the QR payload — the value a later verification pass submits to
// the Bakong check_transaction_by_md5 API.
//
// Invariants:
//   - Only PENDING orders get a QR. PAID/CANCELLED/etc orders are rejected
//     (409) — a settled order must not be paid again.
//   - A still-valid PENDING payment (unexpired, with a QR) is returned as-is —
//     no re-encoding, no expiry extension. Re-rendering the page keeps the QR.
//   - An expired / stale / FAILED / EXPIRED payment for a PENDING order is
//     regenerated IN PLACE by updating the single Payment row (orderId is
//     unique — a second row would be a duplicate) and its status is reset to
//     PENDING, since it now carries a fresh valid QR.
//   - A PAID or CANCELLED payment record is never overwritten (409).
//   - The order status is never modified here; only updateOrderStatus() moves
//     an order out of PENDING.
//   - No Bakong network call is made — that is the verification pass (KHQR-C).
export async function generatePaymentForOrder(orderNumber: string, db: PrismaClient = prisma): Promise<PaymentDetail> {
  const accountId = process.env.BAKONG_ACCOUNT_ID?.trim();
  if (!accountId) {
    throw new AppError("Payment is not configured. Set BAKONG_ACCOUNT_ID.", 500);
  }

  return handleDbError(async () => {
    return db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { orderNumber } });
      if (!order) throw new NotFoundError("Order not found.");

      const now = new Date();
      if (order.status !== "PENDING") {
        throw new AppError("Only pending orders can be paid.", 409);
      }

      const existing = await tx.payment.findUnique({ where: { orderId: order.id } });

      // Reuse a still-valid PENDING payment without touching it.
      if (
        existing &&
        existing.status === "PENDING" &&
        existing.qrPayload &&
        existing.qrMd5 &&
        existing.expiresAt &&
        existing.expiresAt > now
      ) {
        return toPaymentDetail(existing);
      }

      // Never overwrite a settled or manually cancelled payment.
      if (existing && (existing.status === "PAID" || existing.status === "CANCELLED")) {
        throw new AppError("This payment can no longer be reissued.", 409);
      }

      const expiresAt = new Date(now.getTime() + PAYMENT_QR_TTL_MS);
      const info = new IndividualInfo(accountId, MERCHANT_NAME, MERCHANT_CITY, {
        amount: order.total.toFixed(2),
        currency: khqrData.currency.usd,
        billNumber: order.orderNumber,
        expirationTimestamp: String(expiresAt.getTime()),
      });
      const response = new BakongKHQR().generateIndividual(info);
      if (
        response.status.code !== 0 ||
        response.data === null ||
        typeof response.data.qr !== "string" ||
        typeof response.data.md5 !== "string"
      ) {
        throw new AppError("Payment QR generation failed.", 500);
      }

      const data = {
        qrPayload: response.data.qr,
        qrMd5: response.data.md5,
        amount: order.total,
        currency: "USD",
        status: "PENDING" as const,
        expiresAt,
      };

      if (existing) {
        return toPaymentDetail(
          await tx.payment.update({
            where: { orderId: order.id },
            data,
            select: paymentSelect,
          }),
        );
      }
      return toPaymentDetail(
        await tx.payment.create({
          data: { orderId: order.id, ...data },
          select: paymentSelect,
        }),
      );
    });
  });
}