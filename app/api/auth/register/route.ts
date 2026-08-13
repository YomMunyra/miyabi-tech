// POST /api/auth/register — creates a CUSTOMER account and signs them in.
//
// Guards: CSRF token required (also enforced in proxy.ts), Zod validation,
// duplicate-email check. The role is always CUSTOMER — it cannot be chosen.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { registerUser } from "@/lib/services/auth";
import { createSessionCookie } from "@/lib/session";
import { verifyCsrf } from "@/lib/csrf";
import { clientIpFrom, registerLimiter, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import { toSafeError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }

    // Account-creation spam guard (Phase 10): one budget per client IP per
    // window. See lib/rate-limit.ts.
    if (!registerLimiter.consume(`register:${clientIpFrom(request)}`)) {
      return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const user = await registerUser(body);
    await createSessionCookie({ id: user.id, role: user.role });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const safe = toSafeError(error, "Registration failed.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
