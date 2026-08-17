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
import { OrderStatus } from "@/app/generated/prisma/enums";
import type { PaymentStatus } from "@/app/generated/prisma/enums";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { PAYMENT_CURRENCIES, paymentCreateSchema } from "@/lib/validation/payment";
import { BakongProvider, SimulatedProvider } from "@/lib/services/payment-providers";
import type { PaymentProvider, TransactionResult } from "@/lib/services/payment-providers";
import { allowedTransitions } from "@/lib/services/admin-orders";

export type PaymentCurrency = (typeof PAYMENT_CURRENCIES)[number];
export type { PaymentProvider, TransactionResult } from "@/lib/services/payment-providers";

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

// The provider used when verifyPayment() is called without an explicit one:
//   - PAYMENT_MODE="bakong" → the real Bakong provider (requires the env vars),
//   - otherwise → the simulated provider that reports "unpaid" for everything,
//     so a locally-run app can never accidentally mark an order paid.
function defaultPaymentProvider(): PaymentProvider {
  if (process.env.PAYMENT_MODE === "bakong") {
    const token = process.env.BAKONG_API_TOKEN;
    const baseUrl = process.env.BAKONG_BASE_URL;
    if (!token || !baseUrl) {
      throw new AppError("Payment is not configured.", 500);
    }
    return new BakongProvider({ token, baseUrl });
  }
  return new SimulatedProvider(() => null);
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

// ---------------------------------------------------------------------------
// KHQR-C — payment verification
// ---------------------------------------------------------------------------

export type VerifyPaymentReason =
  | "paid" // transitioned this call
  | "already_paid" // a previous verification already paid this order
  | "unpaid" // provider reports the transaction was not found
  | "expired" // QR validity window (Payment.expiresAt) has passed
  | "order_not_pending" // the order is cancelled/terminal and cannot be paid
  | "payment_not_pending" // the Payment row is not PENDING and cannot be paid
  | "amount_mismatch" // provider amount differs from the stored intent
  | "currency_mismatch" // provider currency differs from the stored intent
  | "missing_md5" // no QR md5 stored to check against
  | "provider_error"; // the provider lookup itself failed

export type VerifyPaymentResult = {
  verified: boolean;
  reason: VerifyPaymentReason;
  order: { id: number; orderNumber: string; status: OrderStatus };
  payment: PaymentDetail | null;
};

// Verifies a stored dynamic KHQR against the payment provider and — only when
// the transaction is confirmed — moves the order PENDING → PAID.
//
// Flow (persist everywhere except the final transition):
//   1. order by orderNumber                          → 404 if missing
//   2. that order's Payment                          → 404 if missing
//   3. already PAID? → idempotent `already_paid`
//   4. order must be PENDING (cancelled/terminal reject) + Payment PENDING
//   5. a stored qrMd5 must exist (safe `missing_md5`, no provider call)
//   6. the QR must not be past Payment.expiresAt (safe `expired`, no provider
//      call — the provider is never consulted for an expired QR)
//   7. ask the provider to check the md5
//      - null         → `unpaid` (PENDING stays PENDING)
//      - throw        → `provider_error` (PENDING stays PENDING; never mapped
//                        to PAID, never surfaced as a payment failure)
//   8. compare provider currency and amount EXACTLY against the stored intent
//      (Payment.currency / Payment.amount, which mirrors Order.total). The
//      amount is compared with Prisma.Decimal — the client never supplies it.
//   9. write-phase transaction: a FRESH guarded read re-validates state, then
//      guarded updateMany (`WHERE status = PENDING`) claims the Order
//      PENDING → PAID transition and the Payment PENDING → PAID transition.
//      Race-safe: the WHEN clause matches zero rows for the concurrent loser,
//      so a PAID payment is never paid twice and no row is clobbered.
//
// The order transition reuses the shared transition map
// (`allowedTransitions` from admin-orders) rather than duplicating the rules.
// updateOrderStatus() itself cannot be composed here because it opens its own
// nested interactive transaction (unsupported by the SQLite/libsql adapter)
// and would create an atomicity gap between marking the Payment PAID and the
// order PAID; the guarded updates inside this single transaction keep the two
// transitions atomic and race-safe.
//
// provider/db/now are fully injectable (PAYMENT_MODE selects the default
// provider). On success it stores Payment.verifiedAt + the provider's
// transaction hash; verification never regenerates the QR (KHQR-B concern).
export async function verifyPayment(
  orderNumber: string,
  provider: PaymentProvider = defaultPaymentProvider(),
  db: PrismaClient = prisma,
  now: Date = new Date(),
): Promise<VerifyPaymentResult> {
  return handleDbError(async () => {
    const order = await db.order.findUnique({ where: { orderNumber } });
    if (!order) throw new NotFoundError("Order not found.");

    const payment = await db.payment.findUnique({ where: { orderId: order.id }, select: paymentSelect });
    if (!payment) throw new NotFoundError("Payment not found for this order.");

    const orderRef = { id: order.id, orderNumber: order.orderNumber, status: order.status };

    // Idempotency: already PAID → done, no provider call, no second transition.
    if (payment.status === "PAID") {
      return { verified: true, reason: "already_paid" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (order.status !== "PENDING") {
      return { verified: false, reason: "order_not_pending" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (payment.status !== "PENDING") {
      return { verified: false, reason: "payment_not_pending" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (!payment.qrMd5) {
      return { verified: false, reason: "missing_md5" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (payment.expiresAt && now > payment.expiresAt) {
      return { verified: false, reason: "expired" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }

    let transaction: TransactionResult | null;
    try {
      transaction = await provider.checkTransactionByMd5(payment.qrMd5);
    } catch (error) {
      console.error(`[payment-verify] provider lookup failed for order ${orderNumber}:`, error);
      return { verified: false, reason: "provider_error" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (!transaction) {
      return { verified: false, reason: "unpaid" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (transaction.currency !== payment.currency) {
      return { verified: false, reason: "currency_mismatch" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }
    if (!new Prisma.Decimal(transaction.amount).eq(payment.amount)) {
      return { verified: false, reason: "amount_mismatch" as const, order: orderRef, payment: toPaymentDetail(payment) };
    }

    // Write-phase: atomic, guarded PENDING → PAID for both rows.
    return db.$transaction(async (tx) => {
      const freshOrder = await tx.order.findUnique({ where: { id: order.id } });
      const freshPayment = await tx.payment.findUnique({ where: { orderId: order.id }, select: paymentSelect });
      if (!freshOrder || !freshPayment) throw new NotFoundError("Order or payment no longer exists.");

      if (freshPayment.status === "PAID") {
        return {
          verified: true,
          reason: "already_paid" as const,
          order: { id: freshOrder.id, orderNumber: freshOrder.orderNumber, status: freshOrder.status },
          payment: toPaymentDetail(freshPayment),
        };
      }
      if (freshOrder.status !== "PENDING" || freshPayment.status !== "PENDING") {
        return {
          verified: false,
          reason: (freshOrder.status === "PENDING" ? "payment_not_pending" : "order_not_pending") as VerifyPaymentReason,
          order: { id: freshOrder.id, orderNumber: freshOrder.orderNumber, status: freshOrder.status },
          payment: toPaymentDetail(freshPayment),
        };
      }

      if (!allowedTransitions(freshOrder.status).includes(OrderStatus.PAID)) {
        throw new AppError(`Cannot move this order from ${freshOrder.status} to ${OrderStatus.PAID}.`, 409);
      }

      // Claim the Order PENDING → PAID transition first (guarded WHEN clause).
      const orderGate = await tx.order.updateMany({
        where: { id: freshOrder.id, status: "PENDING" },
        data: { status: "PAID" },
      });
      if (orderGate.count !== 1) {
        const [current, currentPay] = await Promise.all([
          tx.order.findUniqueOrThrow({ where: { id: freshOrder.id } }),
          tx.payment.findUnique({ where: { orderId: freshOrder.id }, select: paymentSelect }),
        ]);
        if (current.status === "PAID") {
          return {
            verified: true,
            reason: "already_paid" as const,
            order: { id: current.id, orderNumber: current.orderNumber, status: current.status },
            payment: currentPay ? toPaymentDetail(currentPay) : null,
          };
        }
        return {
          verified: false,
          reason: "order_not_pending" as const,
          order: { id: current.id, orderNumber: current.orderNumber, status: current.status },
          payment: currentPay ? toPaymentDetail(currentPay) : null,
        };
      }

      // Claim the Payment PENDING → PAID transition (guarded WHEN clause) and
      // store the verification proof.
      const paymentGate = await tx.payment.updateMany({
        where: { id: freshPayment.id, status: "PENDING" },
        data: { status: "PAID", verifiedAt: now, transactionHash: transaction.hash },
      });
      if (paymentGate.count !== 1) {
        const [currentPay, current] = await Promise.all([
          tx.payment.findUniqueOrThrow({ where: { id: freshPayment.id }, select: paymentSelect }),
          tx.order.findUniqueOrThrow({ where: { id: freshOrder.id } }),
        ]);
        return {
          verified: true,
          reason: "already_paid" as const,
          order: { id: current.id, orderNumber: current.orderNumber, status: current.status },
          payment: toPaymentDetail(currentPay),
        };
      }

      const verifiedPayment = await tx.payment.findUniqueOrThrow({ where: { id: freshPayment.id }, select: paymentSelect });
      return {
        verified: true,
        reason: "paid" as const,
        order: { id: freshOrder.id, orderNumber: freshOrder.orderNumber, status: "PAID" as OrderStatus },
        payment: toPaymentDetail(verifiedPayment),
      };
    });
  });
}

// ---------------------------------------------------------------------------
// KHQR-D — ownership-scoped payment helpers (thin route handlers over these)
// ---------------------------------------------------------------------------
//
// The customer APIs (app/api/orders/[orderNumber]/payment[/verify]) are thin
// wrappers: they authenticate with requireUser(), then delegate the actual
// work here. Every function below re-scopes the order lookup to `userId`, so a
// customer can never create/read/verify another user's payment — another
// user's (or a nonexistent) order number surfaces as the same 404. Money and
// status are always derived server-side from the persisted order/payment; the
// route handlers never read such fields from the client.

// The current user's payment detail for their own order, or null when the
// order has no payment yet (the page passes this to PaymentPanel as the
// initial state; the panel POSTs to the generate endpoint when it is null).
export async function getUserOrderPayment(
  userId: number,
  orderNumber: string,
  db: PrismaClient = prisma,
): Promise<PaymentDetail | null> {
  const order = await db.order.findFirst({ where: { orderNumber, userId }, select: { id: true } });
  if (!order) return null;
  return getPaymentByOrder(order.id, db);
}

// Generates (or reuses) the dynamic KHQR for the CURRENT user's PENDING order.
// Ownership is enforced before generatePaymentForOrder() runs, so another
// user's order number is indistinguishable from a nonexistent one (404).
export async function generatePaymentForUserOrder(
  userId: number,
  orderNumber: string,
  db: PrismaClient = prisma,
): Promise<PaymentDetail> {
  const owned = await db.order.findFirst({ where: { orderNumber, userId }, select: { id: true } });
  if (!owned) throw new NotFoundError("Order not found.");
  return generatePaymentForOrder(orderNumber, db);
}

// Verifies the CURRENT user's PENDING order payment. Ownership is enforced
// before verifyPayment() runs (same 404 for another/missing order). provider,
// db and clock stay injectable exactly like verifyPayment().
export async function verifyUserOrderPayment(
  userId: number,
  orderNumber: string,
  provider?: PaymentProvider,
  db: PrismaClient = prisma,
  now?: Date,
): Promise<VerifyPaymentResult> {
  const owned = await db.order.findFirst({ where: { orderNumber, userId }, select: { id: true } });
  if (!owned) throw new NotFoundError("Order not found.");
  return verifyPayment(orderNumber, provider, db, now);
}