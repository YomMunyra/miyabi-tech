// POST /api/auth/login — verifies credentials and creates a session cookie.
//
// Guards: CSRF token required (also enforced in proxy.ts), Zod validation.
// Invalid credentials always produce the same generic 401 message so the
// response does not reveal which emails have accounts.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/services/auth";
import { createSessionCookie } from "@/lib/session";
import { verifyCsrf } from "@/lib/csrf";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const user = await authenticateUser(body);
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await createSessionCookie({ id: user.id, role: user.role });
    return NextResponse.json({ user });
  } catch (error) {
    const safe = toSafeError(error, "Login failed.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
