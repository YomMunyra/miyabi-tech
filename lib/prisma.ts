// Development-safe PrismaClient singleton for Prisma 7 + SQLite (libsql driver).
//
// Prisma 7 generates an .ts client into app/generated/prisma and requires a
// driver adapter. The adapter is created once and the client is cached on
// globalThis so dev hot-reload (which re-imports modules) reuses the same
// database connection instead of exhausting the pool.
//
// Kept intentionally small and student-readable.

import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

function createPrismaClient() {
  const adapter = new PrismaLibSql({
    url: process.env["DATABASE_URL"] ?? "file:./dev.db",
  });

  return new PrismaClient({ adapter });
}

// On Windows ESLint may complain about the intentional global leak; the
// pragma is a reminder that this cast is deliberate.
const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createPrismaClient> };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env["NODE_ENV"] !== "production") {
  globalForPrisma.prisma = prisma;
}