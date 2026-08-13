// Authentication service layer.
//
// Route handlers stay thin and delegate to these functions, which contain all
// the auth business logic (validation, password hashing, duplicate-email
// checks). Keeping the logic here makes it directly testable against a throw-
// away SQLite database (see tests/auth-service.spec.ts).
//
// Registration always creates a CUSTOMER — the role is hard-coded and the
// Zod schema is `.strict()`, so a caller can never supply `role: "ADMIN"`.

import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { loginSchema, registerSchema } from "@/lib/validation/auth";
import { AppError } from "@/lib/errors";
import type { PublicUser } from "@/lib/auth";
import type { PrismaClient } from "@/app/generated/prisma/client";

function toPublicUser(user: { id: number; email: string; name: string; role: PublicUser["role"] }): PublicUser {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

// Creates a new CUSTOMER account. Throws AppError with a safe message on
// invalid input or a duplicate email.
export async function registerUser(input: unknown, db: PrismaClient = prisma): Promise<PublicUser> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid registration details.", 400);
  }
  const { name, email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409);
  }

  const passwordHash = await hashPassword(password);
  const user = await db.user.create({
    data: { name, email, passwordHash, role: "CUSTOMER" },
    select: { id: true, email: true, name: true, role: true },
  });
  return toPublicUser(user);
}

// Verifies credentials. Returns null for any failure (bad input, unknown
// email, wrong password) so the caller returns the same generic message —
// this avoids leaking which emails have accounts.
export async function authenticateUser(input: unknown, db: PrismaClient = prisma): Promise<PublicUser | null> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;

  const user = await db.user.findUnique({ where: { email } });
  if (!user) return null;

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;

  return toPublicUser({ id: user.id, email: user.email, name: user.name, role: user.role });
}
