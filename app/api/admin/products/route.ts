// POST /api/admin/products — create a product (admin only).
//
// Guards: CSRF token required (also enforced in proxy.ts), then the session is
// re-verified server-side and must belong to an ADMIN. Input validated with
// Zod in the service layer; price is coerced to a Decimal there.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { createProduct } from "@/lib/services/products";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const body = await request.json().catch(() => null);
    const product = await createProduct(body);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const safe = toSafeError(error, "Could not create the product.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
