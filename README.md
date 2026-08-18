# Miyabi Tech

University-level full-stack e-commerce store for gaming and computer electronics.

Stack: **Next.js 16** (App Router, TypeScript, Turbopack) · **Prisma 7** · **SQLite** (libsql driver) · Tailwind CSS 4.

See `docs/PROJECT_ARCHITECTURE.md` for the full architecture, data model, security design, and phase roadmap.
See `docs/DEPLOYMENT.md` for deployment guidance (Vercel, SQLite-to-Postgres swap, production secrets).

## Current status

All 12 roadmap phases are complete: database foundation, auth & roles, product/category system,
customer storefront, cart, checkout & orders, inventory management, admin dashboard, security
hardening (rate limiting, headers, generic errors), UI/UX & accessibility polish, and the final
audit / release-readiness pass.

The application is a working end-to-end store: customers can register, browse, search and filter
the catalog, add items to a cart, check out (transactional order creation with stock guards), and
track orders; admins get a dashboard with live statistics, product/category/image management,
inventory adjustments with audit history, order-status workflow, and a customer directory.

Orders are placed in `PENDING` and move through the fulfillment workflow
(`PENDING → PAID → PROCESSING → SHIPPED → DELIVERED`, cancellable from the early stages) entirely
from the admin console.

## Prerequisites

- Node.js 20.9+ (verified with Node v24.18.0)
- npm

## Setup

```bash
npm install
npm run db:setup    # run Prisma migrations, then seed demo data + admin account
```

`db:setup` runs the existing migrations and then seeds:
- 10 categories and 20 realistic products (with primary images).
- A bootstrap admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME`
  (created only if it does not already exist — an existing admin password is never reset).

Environment variables live in `.env` (copy from `.env.example` — never commit `.env`):

| Variable          | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `DATABASE_URL`    | SQLite connection, e.g. `file:./dev.db`              |
| `ADMIN_EMAIL`     | Bootstrap admin email for the seed                   |
| `ADMIN_PASSWORD`  | Bootstrap admin password for the seed (min 8 chars)  |
| `ADMIN_NAME`      | Optional admin display name                          |
| `AUTH_SECRET`     | Session signing secret (used from Phase 3 onwards)   |

## Running the application

Development server (with Turbopack, hot reload):

```bash
npm run dev
```

Open http://localhost:3000. Sign in at `/account/login`; the seeded admin account
(see `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`) gets an `Admin` link in the header.

Production build and start:

```bash
npm run build
npm run start
```

## Resetting the local database

To wipe the development database back to a clean seeded state:

```bash
# 1. Stop any running dev/prod server first.
# 2. Delete the SQLite file (and any journal files) at the project root.
del dev.db          # Windows
rm dev.db           # macOS / Linux

# 3. Recreate the schema from migrations and re-seed.
npm run db:setup
```

This loses all local data (orders, accounts, uploads) and restores the 10 categories /
20 products / bootstrap admin. For deployment or any environment with real data, never delete
the database blindly — see `docs/DEPLOYMENT.md`.

## Commands

| Command             | Description                                      |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start the Next.js dev server                     |
| `npm run build`     | Production build (Turbopack)                     |
| `npm run start`     | Serve the production build                       |
| `npm run lint`      | ESLint (`eslint`)                                |
| `npm run typecheck` | `tsc --noEmit`                                   |
| `npm run test`      | Vitest unit tests                                |
| `npm run db:migrate`| `prisma migrate dev`                             |
| `npm run db:seed`   | `prisma db seed` (demo data + admin bootstrap)   |
| `npm run db:setup`  | migrate + seed                                   |
| `npm run db:check`  | verify the database foundation (connect/relations) |
| `npm run db:generate`| `prisma generate` (regenerate the Prisma client) |

## Deployment

See **`docs/DEPLOYMENT.md`** — production requirements, environment variables, Vercel
considerations, SQLite limitations, and the SQLite-to-PostgreSQL migration guide.
