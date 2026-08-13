// Proxy (Next.js 16 renamed "middleware") — network boundary for auth/roles.
//
//   /admin/**  requires a valid session with role ADMIN
//   /account/** requires a valid session (login/register pages excepted)
//   /api/**    state-changing methods (POST/PUT/PATCH/DELETE) require a valid
//              CSRF token — enforced here AND re-checked inside route handlers
//
// The proxy only does optimistic checks from the signed session cookie; the
// real authorization is re-verified server-side by lib/auth.ts on every
// protected surface (defense in depth, docs/PROJECT_ARCHITECTURE.md §9).

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { verifyCsrf } from "@/lib/csrf";

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. CSRF boundary check for state-changing API requests.
  if (pathname.startsWith("/api/") && STATE_CHANGING.has(request.method)) {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
  }

  // 2. Read the session cookie (never a database call here).
  const session = await getSessionFromRequest(request);

  // 3. Admin area: must be signed in as ADMIN.
  if (pathname.startsWith("/admin")) {
    if (!session) {
      return NextResponse.redirect(new URL("/account/login?next=/admin", request.url));
    }
    if (session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/account", request.url));
    }
  }

  // 4. Cart area: must be signed in (cart is per-user in v1; §10/§17).
  if (pathname.startsWith("/cart") && !session) {
    return NextResponse.redirect(new URL(`/account/login?next=${encodeURIComponent(pathname)}`, request.url));
  }

  // 5. Checkout area: must be signed in (checkout operates on the user's cart).
  if (pathname.startsWith("/checkout") && !session) {
    return NextResponse.redirect(new URL(`/account/login?next=${encodeURIComponent(pathname)}`, request.url));
  }

  // 6. Account area: must be signed in (except the login/register pages,
  //    which are for signed-out users).
  if (pathname.startsWith("/account")) {
    const isAuthPage = pathname.startsWith("/account/login") || pathname.startsWith("/account/register");
    if (isAuthPage) {
      if (session) return NextResponse.redirect(new URL("/account", request.url));
    } else if (!session) {
      const next = pathname === "/account" ? "" : `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(new URL(`/account/login${next}`, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/api/:path*", "/cart/:path*", "/checkout/:path*"],
};
