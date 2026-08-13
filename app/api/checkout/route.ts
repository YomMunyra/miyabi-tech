// Checkout API — POST /api/checkout.
//
// Creates an order from the signed-in user's cart. Guards: CSRF token required
// (also enforced in proxy.ts) and the session is re-verified server-side with
// requireUser(). The user id is always read from the session — never from the
// body. All product/stock/pricing logic lives in the checkout service, which
// runs the whole order in a single transaction (docs §8/§12).

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireUser } from "@/lib/auth";
import { createOrder } from "@/lib/services/checkout";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    const user = await requireUser();

    const body = await request.json().catch(() => null);
    const order = await createOrder(user.id, body);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    const safe = toSafeError(error, "Could not place your order.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
