# Miyabi Tech

University-level full-stack e-commerce store for gaming and computer electronics.

Stack: **Next.js 16** (App Router, TypeScript, Turbopack) · **Prisma 7** · **SQLite** (libsql driver) · Tailwind CSS 4.

See `docs/PROJECT_ARCHITECTURE.md` for the full architecture, data model, security design, and phase roadmap.

## Prerequisites

- Node.js 20.9+ (verified with Node v24.18.0)
- npm

## Setup

```bash
npm install
npm run db:setup    # run Prisma migrations, then seed demo data + admin account
```

Environment variables live in `.env` (copy from `.env.example` — never commit `.env`):

| Variable          | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `DATABASE_URL`    | SQLite connection, e.g. `file:./dev.db`              |
| `ADMIN_EMAIL`     | Bootstrap admin email for the seed                   |
| `ADMIN_PASSWORD`  | Bootstrap admin password for the seed (min 8 chars)  |
| `ADMIN_NAME`      | Optional admin display name                          |
| `AUTH_SECRET`     | Session signing secret (used from Phase 3 onwards)   |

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

## Current status

Phase 2 (Database & Backend Foundation) — schema, migrations, seed, and Prisma client are in place. No storefront/auth/admin UI yet; those arrive in later phases.