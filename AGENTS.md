<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Miyabi Tech

Guidance for AI agents and contributors working on the **Miyabi Tech** e-commerce project.

## Project

University-level gaming/computer-electronics e-commerce store. See `docs/PROJECT_ARCHITECTURE.md` for the full architecture, data model, security design, and 12-phase roadmap.

## Stack (confirmed with the user)

- Next.js 16 (App Router, TypeScript, Turbopack) — full-stack
- Prisma ORM + SQLite (no DB server installed; Postgres can be swapped later)
- Tailwind CSS v4
- bcryptjs (password hashing), jose/iron-session cookies, Zod (validation), Vitest (tests)

## Verified environment

- Node v24.18.0, npm 11.16.0, git 2.55.0
- Next.js 16.3.0, React 19.2.8, Tailwind CSS 4, TypeScript 5
- No `psql`, `mysql`, or `docker` on PATH — do not assume a DB server exists.

## Guidelines

- Read `docs/PROJECT_ARCHITECTURE.md` before starting any phase.
- Phases must be implemented in order; do not skip ahead without an explicit request.
- No fake data or fake success states — UI actions must hit real endpoints and persist to SQLite.
- All user input validated with Zod; auth/role checks enforced at the proxy boundary **and** server-side.
- Money as `Decimal`, never floats. Never expose `passwordHash` or session payloads to the client.
- Secrets live only in `.env` (git-ignored); commit `.env.example` instead.
- Keep code understandable to a university student; prefer simple, maintainable solutions.

## Next.js 16 notes

- `next lint` was removed in v16; lint runs via `eslint` directly. `npm run lint` = `eslint .`
- The `middleware` convention was renamed to `proxy` in v16 (`proxy.ts`, export `function proxy`). Use `proxy` for auth/role gating, not `middleware`.
- `cookies`, `headers`, `params`, `searchParams` are async-only in v16 — always `await`.
- Turbopack is the default bundler for `dev` and `build`; no `--turbopack` flag needed.

## Prisma 7 notes

- Prisma 7 requires driver adapters and uses `prisma.config.ts` (not the `package.json` `prisma` key). The seed command lives in `prisma.config.ts` (`migrations.seed`).
- The `prisma-client` generator emits a TS client to `app/generated/prisma` (git-ignored). Import `PrismaClient`/`Prisma` from `@/app/generated/prisma/client`.
- SQLite uses `@prisma/adapter-libsql` + `@libsql/client` (better-sqlite3 requires MSVC build tools here). Money is `Prisma.Decimal` — never floats.
- `npm run db:setup` = migrate dev + seed; `npm run db:check` verifies the DB foundation.

## Commands

- Install: `npm install`
- Dev server: `npm run dev`
- Build: `npm run build` (Next.js 16 + Turbopack)
- Lint: `npm run lint` (`eslint`)
- Typecheck: `npm run typecheck` (`tsc --noEmit`)
- Tests: `npm run test` (Vitest)
- DB migrate: `npm run db:migrate` (`prisma migrate dev`)
- DB seed: `npm run db:seed` (`prisma db seed`)
- DB setup (migrate + seed): `npm run db:setup`
- DB check: `npm run db:check`
- Auth seed credentials via `ADMIN_EMAIL` / `ADMIN_PASSWORD` (see `.env.example`)