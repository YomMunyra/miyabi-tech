// Orders API — GET /api/orders.
//
// Returns the signed-in user's order history (newest first). The user id comes
// from the session (requireUser), and the query is scoped to it, so one
// customer can never see another's orders (docs §13).

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listUserOrders } from "@/lib/services/checkout";
import { toSafeError } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const orders = await listUserOrders(user.id);
    return NextResponse.json({ orders });
  } catch (error) {
    const safe = toSafeError(error, "Could not load your orders.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
