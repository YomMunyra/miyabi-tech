// GET / PATCH /api/admin/orders/[orderNumber] — admin order detail and status
// updates (admin only). Guards: CSRF (for PATCH) + server-side ADMIN role, Zod
// validation in the service. The order identity comes from the URL path; the
// target status is validated against the documented workflow inside a
// transaction (see lib/services/admin-orders.ts).

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrder, updateOrderStatus } from "@/lib/services/admin-orders";
import { toSafeError } from "@/lib/errors";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  try {
    await requireAdmin();
    const { orderNumber } = await params;
    const order = await getAdminOrder(orderNumber);
    return NextResponse.json({ order });
  } catch (error) {
    const safe = toSafeError(error, "Could not load the order.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ orderNumber: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const { orderNumber } = await params;
    const body = await request.json().catch(() => null);
    const result = await updateOrderStatus(orderNumber, body);
    return NextResponse.json({ order: result.order, allowed: result.allowed });
  } catch (error) {
    const safe = toSafeError(error, "Could not update the order status.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
