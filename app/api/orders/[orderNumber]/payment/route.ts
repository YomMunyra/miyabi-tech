// Payment API — POST /api/orders/[orderNumber]/payment (KHQR-D).
//
// Generates (or reuses) the dynamic KHQR for the signed-in user's own PENDING
// order and returns only what the customer payment panel needs. Guards:
//
//   - CSRF (enforced here AND at the proxy boundary for POST),
//   - requireUser() re-verifies the session server-side,
//   - ownership is enforced in the service (generatePaymentForUserOrder), so
//     another customer's order number returns the same 404 as a missing one,
//   - the amount/currency/status/md5/expiry are ALL derived from the persisted
//     order/payment — this handler never reads such fields from the client,
//   - no credentials or server configuration are ever returned.
//
// The response only carries the PaymentDetail (id, orderId, qrPayload,
// qrMd5, amount, currency, status, expiresAt, verifiedAt, createdAt/updatedAt)
// for the authenticated owner.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireUser } from "@/lib/auth";
import { generatePaymentForUserOrder } from "@/lib/services/payment";
import { paymentGenerateLimiter, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }

    const user = await requireUser();
    const { orderNumber } = await params;

    if (!paymentGenerateLimiter.consume(`user:${user.id}`)) {
      return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
    }

    const payment = await generatePaymentForUserOrder(user.id, orderNumber);
    return NextResponse.json({ payment });
  } catch (error) {
    const safe = toSafeError(error, "Could not generate the payment.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
