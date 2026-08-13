# Miyabi Tech — Deployment Guide

How to run the Miyabi Tech e-commerce store outside local development, including production
requirements, environment configuration, Vercel considerations, and the path from SQLite to
PostgreSQL for larger deployments.

This guide is documentation only. It does **not** perform any migration, and the project itself
remains on SQLite (Prisma 7 + libsql driver).

---

## 1. Production requirements

- **Node.js 20.9+** (the project is developed and verified on Node v24.18.0).
- A writable location for the SQLite database file (see `DATABASE_URL`). The default value
  `file:./dev.db` resolves relative to the working directory of the server process, so the
  process must have write access to that directory and file.
- A persistent `AUTH_SECRET` (32+ random bytes, hex-encoded). Changing it invalidates all
  signed sessions — users are signed out.
- Environment variables supplied at runtime (see §2). **Never** commit `.env`; commit
  `.env.example` only.
- A production build created with `npm run build` and served with `npm run start`
  (i.e. `next start`). Do not run `next dev` in production.

### Node.js compatibility note

The app is built and verified with Node v24.18.0 and the versions pinned in `package.json`.
Match the runtime major version with the platform you deploy to (see §4 for Vercel). A mismatch
in the Node major can surface Prisma engine / Turbopack build differences.

---

## 2. Environment variables

The authoritative list lives in `.env.example`. Copy it to `.env` and fill in real values for
any environment.

| Variable          | Required | Purpose                                                                  |
| ----------------- | -------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`    | yes      | SQLite connection, e.g. `file:./dev.db` (resolved from the working dir). |
| `ADMIN_EMAIL`     | seed     | Bootstrap admin email, read by `prisma db seed`.                         |
| `ADMIN_PASSWORD`  | seed     | Bootstrap admin password (min 8 chars), read by `prisma db seed`.        |
| `ADMIN_NAME`      | no       | Optional admin display name for the seed.                                |
| `AUTH_SECRET`     | yes      | Session signing secret (jose HS256). Must be stable across restarts.     |

Notes:

- `ADMIN_*` are used only by the seed; they are not read at runtime by the app.
- `NODE_ENV=production` is set by `next start` automatically. It controls two security-relevant
  cookie flags: the `session` cookie and the `csrf_token` cookie are sent `Secure` only in
  production (see `lib/session.ts` and `lib/csrf.ts`). Over plain HTTP in production those
  cookies would be dropped by browsers, so always terminate HTTPS in front of the app.
- The rate limiter (`lib/rate-limit.ts`) is in-process: counters reset on restart and are
  per-instance. Fine for a single serverless-ish instance; see §5 for scaling caveats.

---

## 3. Production build & start expectations

1. `npm install` (installs exactly the versions in `package-lock.json`).
2. `npm run build` — Turbopack production build (Next.js 16). This runs the Prisma client
   generation required by the app (client is emitted to `app/generated/prisma`, git-ignored).
   The build must succeed before serving.
3. `npm run start` — serves the build with the security headers configured in
   `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
   `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Powered-By` removed).
4. Verify with the smoke checks in §7 of the project docs:
   - `GET /` → 200
   - `/account/login` and `/account/register` → 200
   - Signed-out `/admin` and `/account` redirect to login (`307`)
   - Security headers present on every response
   - Admin sign-in reaches `/admin` (dashboard) → 200

Expected build output: all storefront/admin routes plus the `proxy` matcher. A successful
build reports the route list ending with `✓ Compiled successfully` (or equivalent).

---

## 4. Vercel considerations

The app is a standard Next.js App Router project and is Vercel-compatible, but SQLite changes
the hosting model:

- **`next build` / `next start`**: works on a Vercel **Standard or Pro** plan or any host with
  a long-running Node process. Server Components and Route Handlers run on the Node.js runtime.
- **Serverless deployment on Vercel (default Function runtime)**: the filesystem is read-only
  except `/tmp`, which is **ephemeral and per-function-instance**. A file-backed SQLite
  database (`file:./dev.db`) will not persist there. Options:
  1. Keep a single persistent process (see the swap path in §6), or
  2. Move the database to PostgreSQL (§6) or a hosted SQLite service such as
     Turso (`@libsql/client` is already the driver, so a Turso URL is a near-drop-in change).
- Set the Node version on Vercel to match development (see §1).
- Supply all environment variables from §2 in the Vercel project settings; treat
  `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` as production secrets.

---

## 5. SQLite limitations in serverless/deployed environments

SQLite is a single-writer, single-file, process-embedded database. Before deploying at scale,
be aware of:

- **No cross-instance shared state.** Each serverless instance has its own copy/lock of the
  file; concurrent writers from different instances can conflict or lose data.
- **Ephemeral / read-only filesystems.** Vercel Functions and many container sandboxes do not
  provide a persistent writable filesystem at the app's working directory.
- **Single-writer semantics.** SQLite allows one writer at a time; heavy concurrent writes
  (checkouts, admin edits) can cause `SQLITE_BUSY`.
- **In-process rate limiting** compounds this: per-instance counters mean the login/register
  budgets are not global across instances (a deliberate, documented trade-off — see
  `docs/PROJECT_ARCHITECTURE.md` §16j.1).

These are fine for a university demo or low-traffic single-host deployment. For multi-instance
or high-traffic production, move the database to PostgreSQL (§6).

---

## 6. SQLite → PostgreSQL migration guide

This project is designed so the swap is a Prisma datasource change, not a rewrite. The query
layer, services, `Prisma.Decimal` money handling, and migrations are database-agnostic. This is
**guidance only** — the repository stays on SQLite.

### 6.1 Provider & datasource changes

`prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
}
```

`prisma.config.ts` — the datasource URL already comes from `process.env.DATABASE_URL`, so only
the **value** changes:

```env
# before
DATABASE_URL="file:./dev.db"

# after
DATABASE_URL="postgresql://user:password@host:5432/dbname?schema=public"
```

### 6.2 Driver adapter change

Prisma 7 requires a driver adapter. SQLite uses `@prisma/adapter-libsql` + `@libsql/client`.
For PostgreSQL, swap the adapter in `lib/prisma.ts` (and the seed/test helpers that construct
`PrismaClient`) to `@prisma/adapter-pg` (requires `pg` as a dependency). Example shape:

```ts
import { PrismaPg } from "@prisma/adapter-pg";
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
```

The `PrismaClient` import path (`@/app/generated/prisma/client`) and every `prisma.*` call are
unchanged.

### 6.3 Migrations

- Delete the SQLite `dev.db` (it is not portable to Postgres).
- Re-run the migration history against the new provider: `prisma migrate dev` will generate a
  baseline against `postgresql`. Because the schema SQL differs per provider, create a fresh
  migration (or `prisma migrate reset` on an empty database) rather than replaying SQLite SQL.
- Decimal → Postgres `numeric`, `Int` → `integer`, booleans and `DateTime` map cleanly; the
  Prisma schema itself needs no model changes.

### 6.4 Behavior to re-verify after the swap

- Money correctness end-to-end (subtotal/tax/shipping/total, dashboard stats) — confirm
  `Prisma.Decimal` precision is preserved by Postgres `numeric`.
- The checkout transaction (single `$transaction`: stock guard, order + snapshots, inventory
  audit, cart clear) still rolls back atomically.
- The order-number uniqueness constraint and inventory low/high-stock guards.
- Any SQLite-specific locking assumptions (remove if a hosted Postgres is in play).

---

## 7. Production security notes

- **Secrets:** `AUTH_SECRET` must be a fresh, random 32-byte hex value per environment
  (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Keep
  `ADMIN_PASSWORD` strong; the seeded admin exists only because the seed created it.
- **Never commit `.env`.** The repository ignores `.env*` except `.env.example`. Rotate any
  value that ever leaked into history.
- **HTTPS:** terminate TLS at the edge (Vercel/load balancer). The session and CSRF cookies
  are `Secure` only in `NODE_ENV=production`, so HTTPS is required for them to be sent.
- **Rate limiting** is per-process; if you deploy more than one instance, consider moving the
  limiter to a shared store or a managed proxy layer.
- **Uploads:** admin-uploaded product images are stored under `public/uploads/products`
  (git-ignored). On an ephemeral filesystem they are lost on redeploy — persist them to a
  storage service in a real deployment, or keep a persistent volume.
- **CSP:** deliberately not set (Next.js injects inline scripts/styles). Revisit with a
  verified strict policy before any public launch (see `next.config.ts`).
