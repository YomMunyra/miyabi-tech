// Payment verification API — POST /api/orders/[orderNumber]/payment/verify
// (KHQR-D).
//
// Polling-friendly status check for the signed-in user's own order. It ONLY
// calls the existing verifyPayment() service (via the ownership-scoped
// verifyUserOrderPayment) — no verification logic lives here, and the client
// can never supply an amount, status or "mark paid" instruction.
//
// Returns 200 with a structured result suitable for polling, e.g.:
//   { verified: false, reason: "unpaid", order, payment }   → still pending
//   { verified: true,  reason: "paid",                      → confirmed
//   { verified: true,  reason: "already_paid",              → idempotent
//   { verified: false, reason: "expired",                   → QR expired
//   { verified: false, reason: "provider_error",            → Bakong unavailable
//
// A provider error leaves the payment/order PENDING and is returned as a safe
// reason here — raw provider errors, tokens and credentials are never exposed.
// Guards mirror the generate endpoint: CSRF, requireUser, ownership, plus a
// per-user rate limit so runaway polling loops are capped.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireUser } from "@/lib/auth";
import { verifyUserOrderPayment } from "@/lib/services/payment";
import { paymentVerifyLimiter, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }

    const user = await requireUser();
    const { orderNumber } = await params;

    if (!paymentVerifyLimiter.consume(`user:${user.id}`)) {
      return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
    }

    const result = await verifyUserOrderPayment(user.id, orderNumber);
    return NextResponse.json({ result });
  } catch (error) {
    const safe = toSafeError(error, "Could not verify the payment.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}