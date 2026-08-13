// Test database helper.
//
// Creates a throw-away SQLite database in a temporary directory, applies the
// real migrations to it (via `prisma migrate deploy`), and hands back a
// PrismaClient bound to it. Services accept a `db` parameter, so tests can
// inject this client without touching the development `dev.db`.

import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

export type TestDatabase = {
  client: PrismaClient;
  cleanup: () => void;
};

export function createTestDatabase(): TestDatabase {
  const dir = mkdtempSync(join(tmpdir(), "miyabi-test-"));
  const url = "file:" + join(dir, "test.db");

  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url },
    cwd: process.cwd(),
    stdio: "pipe",
  });

  const client = new PrismaClient({
    adapter: new PrismaLibSql({ url }),
  });

  return {
    client,
    cleanup: () => {
      client.$disconnect();
      // Give the SQLite driver a moment to release its file handle, then
      // clean up; a leftover temp file is acceptable if the OS refuses.
      setTimeout(() => {
        try {
          rmSync(dir, { recursive: true, force: true });
        } catch {
          /* ignore */
        }
      }, 50);
    },
  };
}
