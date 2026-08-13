// Cart item API — PATCH (update quantity) and DELETE (remove line) for a
// single product in the signed-in user's cart.
//
// Guards: CSRF token required (also enforced in proxy.ts), session re-verified
// server-side with requireUser(). The product id comes from the URL, the user
// id from the session. The service only ever operates on the caller's own cart
// (queries filter by cart.userId), so one user cannot touch another's items.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireUser } from "@/lib/auth";
import { updateCartItem, removeCartItem } from "@/lib/services/cart";
import { AppError, toSafeError } from "@/lib/errors";

function parseProductId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError("Invalid product id.", 400);
  }
  return id;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    const user = await requireUser();
    const { productId } = await params;

    const body = await request.json().catch(() => null);
    const cart = await updateCartItem(user.id, parseProductId(productId), body);
    return NextResponse.json({ cart });
  } catch (error) {
    const safe = toSafeError(error, "Could not update the cart item.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    const user = await requireUser();
    const { productId } = await params;

    const cart = await removeCartItem(user.id, parseProductId(productId));
    return NextResponse.json({ cart });
  } catch (error) {
    const safe = toSafeError(error, "Could not remove the cart item.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
