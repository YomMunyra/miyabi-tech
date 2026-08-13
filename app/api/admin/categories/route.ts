// POST /api/admin/categories — create a category (admin only).
//
// Guards: CSRF token required (also enforced in proxy.ts), then the session is
// re-verified server-side and must belong to an ADMIN. Input validated with
// Zod in the service layer.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { createCategory } from "@/lib/services/categories";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const body = await request.json().catch(() => null);
    const category = await createCategory(body);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    const safe = toSafeError(error, "Could not create the category.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
