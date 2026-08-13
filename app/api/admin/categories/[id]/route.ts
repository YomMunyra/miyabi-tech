// PATCH / DELETE /api/admin/categories/[id] — update or delete a category
// (admin only). Guards: CSRF + server-side ADMIN role, Zod validation.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { deleteCategory, updateCategory } from "@/lib/services/categories";
import { toSafeError } from "@/lib/errors";

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const id = parseId((await params).id);
    if (id === null) {
      return NextResponse.json({ error: "Invalid category id." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const category = await updateCategory(id, body);
    return NextResponse.json({ category });
  } catch (error) {
    const safe = toSafeError(error, "Could not update the category.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const id = parseId((await params).id);
    if (id === null) {
      return NextResponse.json({ error: "Invalid category id." }, { status: 400 });
    }

    await deleteCategory(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const safe = toSafeError(error, "Could not delete the category.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
