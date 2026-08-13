// Cart API — GET (read the signed-in user's cart) and POST (add an item).
//
// Guards: POST requires a CSRF token (also enforced in proxy.ts) and the
// session is re-verified server-side with requireUser(). The user id is always
// taken from the authenticated session — never from the request body. Product
// existence, availability and stock are validated in the cart service.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireUser } from "@/lib/auth";
import { getCart, addToCart } from "@/lib/services/cart";
import { toSafeError } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const cart = await getCart(user.id);
    return NextResponse.json({ cart });
  } catch (error) {
    const safe = toSafeError(error, "Could not load the cart.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    const user = await requireUser();

    const body = await request.json().catch(() => null);
    const cart = await addToCart(user.id, body);
    return NextResponse.json({ cart }, { status: 200 });
  } catch (error) {
    const safe = toSafeError(error, "Could not add the item to the cart.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
