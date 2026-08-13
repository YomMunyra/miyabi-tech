// POST /api/auth/logout — destroys the session cookie.
//
// Guards: CSRF token required. Logging out does not require a valid session —
// deleting an absent cookie is harmless — but it is still a state-changing
// request, so CSRF still applies.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { destroySession } from "@/lib/session";
import { verifyCsrf } from "@/lib/csrf";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }

    await destroySession();
    return NextResponse.json({ success: true });
  } catch (error) {
    const safe = toSafeError(error, "Logout failed.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
