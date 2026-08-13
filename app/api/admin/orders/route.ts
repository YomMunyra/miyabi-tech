// GET /api/admin/orders — admin order list (admin only). The ADMIN role is
// re-checked here (the proxy already gates /api/admin, but middleware alone is
// never trusted). Listings are computed server-side from the database.

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listAllOrders } from "@/lib/services/admin-orders";
import { toSafeError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin();
    const orders = await listAllOrders();
    return NextResponse.json({ orders });
  } catch (error) {
    const safe = toSafeError(error, "Could not load the orders.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
