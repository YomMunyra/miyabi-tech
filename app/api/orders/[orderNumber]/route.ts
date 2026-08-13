// Order detail API — GET /api/orders/[orderNumber].
//
// Returns a single order owned by the signed-in user. Ownership is enforced in
// the service (query is scoped to the session user id), so another customer's
// order number returns the same 404 as a nonexistent one — order references of
// other users are not guessable (docs §13).

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getUserOrder } from "@/lib/services/checkout";
import { NotFoundError, toSafeError } from "@/lib/errors";

export async function GET(_request: Request, { params }: { params: Promise<{ orderNumber: string }> }) {
  try {
    const user = await requireUser();
    const { orderNumber } = await params;

    const order = await getUserOrder(user.id, orderNumber);
    if (!order) throw new NotFoundError("Order not found.");
    return NextResponse.json({ order });
  } catch (error) {
    const safe = toSafeError(error, "Could not load the order.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
