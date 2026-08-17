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

Customers can also pay their pending orders with a **dynamic Bakong KHQR** (see the "KHQR payments"
section below). The payment flow ships with a safe simulated provider by default and supports the
real Bakong Open API behind environment flags — it never trusts client-side payment state.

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
| `PAYMENT_MODE`    | `"simulated"` (default, safe) or `"bakong"` (real)    |
| `BAKONG_ACCOUNT_ID` | Merchant Bakong wallet the payment QR pays into     |
| `BAKONG_API_TOKEN`  | Server-only Bakong developer token (never expose)   |
| `BAKONG_BASE_URL`   | Bakong API origin (SIT sandbox or production)       |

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

## KHQR payments

Orders are created in `PENDING`; a customer pays a pending order with a **dynamic Bakong
QR** (KHQR = Khmer QR, the national quick-response payment standard). How it works:

1. Checkout creates the order frozen at `Order.total` (status `PENDING`).
2. The customer opens `/account/orders/<orderNumber>`; the `PaymentPanel` posts to
   `POST /api/orders/<orderNumber>/payment` to get (or reuse) a QR.
3. The server generates the dynamic KHQR from the frozen order total with a ≤ 10-minute
   expiry, persists `qrPayload`/`qrMd5`, and returns it. Amount, currency, bill number
   and expiry are all server-owned.
4. The customer scans the QR and pays. The panel polls `.../payment/verify`.
5. Verification is **server-authoritative**: a `PaymentProvider` looks up the stored md5
   and the reported amount/currency must match the frozen intent exactly before the order
   is advanced `PENDING → PAID`. The client can never supply money or "mark paid".

### Modes

- **simulated** (default, `PAYMENT_MODE="simulated"`): the provider always reports
  "unpaid", so a local run never accidentally marks an order paid. It **does not
  fabricate successful payments** — a PAID order always came from a real verification.
- **Bakong/SIT**: `PAYMENT_MODE="bakong"` with the sandbox `BAKONG_BASE_URL`
  (`https://sit-api-bakong.nbc.org.kh`) and a developer token.
- **production Bakong**: `PAYMENT_MODE="bakong"` with `https://api-bakong.nbc.org.kh`.
  Missing token/URL fails safely (HTTP 500) and no QR is ever issued until the merchant
  `BAKONG_ACCOUNT_ID` is configured.

### Testing

The automated payment tests run against throw-away SQLite databases (real migrations) with an
injected simulated provider — no Bakong credentials or network required. They cover generation
(amount/currency/expiry/md5/reuse/regeneration), verification (unpaid, paid, wrong amount,
wrong currency, provider error, expiry, cancellation, idempotency, concurrency), ownership,
rate limits, and the read-only admin panel.

To exercise QR generation locally you don't need to change any seed product price: a pending
order's payment mirrors its frozen total, and the QR is generated from that. Keep seed prices
stable — they are the source of `Order.total` for tests, and changing them for payment testing
would pollute the catalog and other suites. With genuine Bakong/SIT credentials, the
`.../payment` endpoint returns a scannable QR you can pay in the Bakong app for a real
end-to-end check.

### What stays secret

- `.env` is never committed (`.env.example` is committed instead).
- The Bakong developer token is server-only and never sent to client code.
- Payments follow the security rules of the rest of the app: CSRF + session on every
  mutating endpoint, server-side verification, ownership checked per request, and
  amount/currency always read from persisted records — never from the client.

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
