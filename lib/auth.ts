// Server-side authorization helpers (the "Data Access Layer" for auth).
//
// These are the only place that turns a session cookie into a current user.
// - `getCurrentUser` reads + verifies the session cookie, then loads the user
//   row from the database so role changes / deletions take effect immediately.
// - `requireUser` / `requireAdmin` throw typed errors for use in API route
//   handlers (and pages, which catch and redirect).
//
// The proxy gates /account and /admin for UX, but every protected surface
// re-verifies here — middleware alone is never trusted
// (docs/PROJECT_ARCHITECTURE.md §9).

import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import type { Role } from "@/app/generated/prisma/enums";

// Safe user shape — never contains passwordHash or session data.
export type PublicUser = {
  id: number;
  email: string;
  name: string;
  role: Role;
};

function toPublicUser(user: PublicUser): PublicUser {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: Number(session.sub) },
    select: { id: true, email: true, name: true, role: true },
  });
  return user ? toPublicUser(user) : null;
});

// Pure authorization checks. Kept separate from the I/O (cookie + database)
// so they can be unit-tested directly; the `require*` wrappers wire them to
// `getCurrentUser`.
export function assertAuthenticated(user: PublicUser | null): PublicUser {
  if (!user) throw new UnauthorizedError();
  return user;
}

export function assertAdmin(user: PublicUser): PublicUser {
  if (user.role !== "ADMIN") throw new ForbiddenError();
  return user;
}

export async function requireUser(): Promise<PublicUser> {
  return assertAuthenticated(await getCurrentUser());
}

export async function requireAdmin(): Promise<PublicUser> {
  return assertAdmin(await requireUser());
}
