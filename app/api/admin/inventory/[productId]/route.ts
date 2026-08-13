// POST /api/admin/inventory/[productId] — apply a signed stock adjustment
// (admin only). Guards: CSRF + server-side ADMIN role, Zod validation in the
// service. The admin id always comes from the session — never from the body.
// The transaction never lets stock go negative (or exceed the ceiling) and
// always writes an InventoryEvent audit record.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { adjustStock } from "@/lib/services/inventory";
import { toSafeError } from "@/lib/errors";

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    const admin = await requireAdmin();

    const productId = parseId((await params).productId);
    if (productId === null) {
      return NextResponse.json({ error: "Invalid product id." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const result = await adjustStock(admin.id, productId, body);
    return NextResponse.json({ product: result.product, event: result.event });
  } catch (error) {
    const safe = toSafeError(error, "Could not adjust the stock.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
