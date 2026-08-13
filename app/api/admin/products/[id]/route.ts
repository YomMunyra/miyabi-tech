// PATCH / DELETE /api/admin/products/[id] — update or delete a product
// (admin only). Guards: CSRF + server-side ADMIN role, Zod validation.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteProduct, updateProduct } from "@/lib/services/products";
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
    const admin = await requireAdmin();

    const id = parseId((await params).id);
    if (id === null) {
      return NextResponse.json({ error: "Invalid product id." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const product = await updateProduct(id, body, prisma, admin.id);
    return NextResponse.json({ product });
  } catch (error) {
    const safe = toSafeError(error, "Could not update the product.");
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
      return NextResponse.json({ error: "Invalid product id." }, { status: 400 });
    }

    await deleteProduct(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const safe = toSafeError(error, "Could not delete the product.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
