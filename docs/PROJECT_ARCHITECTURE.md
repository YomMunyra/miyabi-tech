# Miyabi Tech — Project Architecture

University-level full-stack e-commerce project for a gaming / computer-electronics store.

Status: **All 12 phases complete** — including the Phase 10 validation/security/testing audit, Phase 11 UI/UX polish, and the Phase 12 final audit & deployment preparation (see §16j, §16k, §16l and §18j–§18l).

---

## 1. Current Repository Status

- **Phase 9 complete:** admin dashboard — real dashboard statistics (revenue excluding cancelled orders, order count + counts-by-status, average order value, units sold, top products, recent orders; all `Prisma.Decimal` server-side), admin order management (list at `/admin/orders`, detail with shipping/customer/items, and a status workflow `PENDING → PAID → PROCESSING → SHIPPED → DELIVERED` / `CANCELLED` validated in a transaction — invalid/redundant moves are 409), a customer directory at `/admin/customers` (order count + total spent, `passwordHash` never selected), and product image uploads to `public/uploads/products` (magic-byte + size + MIME validation, server-generated UUID file names, `ProductImage` rows with primary/sort-order invariants, per-image make-primary/remove). New admin APIs: `GET /api/admin/orders`, `GET|PATCH /api/admin/orders/[orderNumber]`, `GET /api/admin/customers`, `POST /api/admin/uploads`, `PATCH|DELETE /api/admin/images/[imageId]` — all CSRF + server-side `requireAdmin`. The product manager now has a per-product image manager.
- **Phase 8 complete:** inventory management — admin-only `/admin/inventory` page with safe, audited stock adjustments (signed delta + required reason), per-product audit history at `/admin/inventory/[productId]`, a "Needs restocking" low-stock indicator on the admin dashboard and inventory page (driven by the same `LOW_STOCK_THRESHOLD` the storefront badges use), and stock-guard improvements: `adjustStock` runs in one transaction and can never push stock below zero (or above the ceiling), product-edit stock changes now record an `InventoryEvent` audit record too, and `POST /api/admin/inventory/[productId]` is gated by CSRF + server-side `requireAdmin`.
- **Phase 7 complete:** checkout & orders — customer checkout page with address entry + live order summary, transactional order creation (single Prisma transaction: re-validate products/stock server-side → Order + OrderItem snapshots at DB prices → guarded stock decrement → InventoryEvent audit → address book → clear cart), order confirmation banner, order history + detail pages under `/account/orders`, `POST /api/checkout` + `GET /api/orders(/:orderNumber)` APIs, `/checkout` proxy gating. Money is `Prisma.Decimal` end-to-end; every total is computed server-side from the database.
- **Phase 6 complete:** cart system — cart service + API (add/update/remove/clear, computed Decimal totals), `/cart` page with quantity stepper, add-to-cart on product detail, header badge, `/cart` proxy gating.
- **Phase 5 complete:** customer storefront — home page (hero, "shop by category", new arrivals) replacing the scaffold template; polished storefront shell (sticky header with nav + header search + account/admin links, category browse strip, footer); search UX via header and listing pages; product cards with in/low/out-of-stock badges; empty/loading/error/not-found states (EmptyState, loading.tsx skeletons, error.tsx boundary, store not-found page); responsive layout; stock-status presentation helper with unit tests.
- **Phase 4 complete:** product & category system — catalog services with filters (category, price range, in-stock), search, sort (price asc/desc, newest, name) and pagination; storefront listing, search/filter bar, product detail and category pages; admin CRUD for categories and products (API + UI) gated by `requireAdmin` + CSRF; Zod validation and service-level error mapping; unit + integration tests.
- **Phase 3 complete:** registration/login/logout with bcryptjs + Zod, signed JWT sessions (`jose` HS256, HttpOnly cookie), `proxy.ts` route gating for `/account` and `/admin`, double-submit-cookie CSRF protection on all `/api` mutations, server-side `requireUser`/`requireAdmin` helpers, functional login/register pages, auth for the seeded admin, and unit/integration tests for the auth primitives.
- **Phase 2 foundation still in place:** Next.js 16.3.0 scaffold, Prisma 7 + SQLite (libsql), schema/migrations, seed (10 categories, 20 products, 1 admin), Prisma client singleton, error-handling foundation, DB verification script.
- Git repository initialized; commits created for Phases 3–8 (Phase 9 is not yet committed).

## 2. Current Technology Stack

The stack is **not yet installed** — it is planned. The choice was driven by the verified host environment:

| Tool | Version (verified) | Role |
|---|---|---|
| Node.js | v24.18.0 | Runtime |
| npm | 11.16.0 | Package manager |
| git | 2.55.0 | Version control |
| Python | 3.11.9 | Present but not used |
| .NET SDK | 10.0.103 | Present but not used |
| MySQL / PostgreSQL / Docker | **not installed** | n/a — excluded |

Because no database server or Docker is present, the database must be file-/process-embedded. **SQLite** is the only zero-friction relational option and maps to a realistic production path via Prisma (swap the datasource URL to Postgres later without rewriting queries).

### Selected stack

- **Next.js (App Router, latest, TypeScript)** — full-stack React framework. One codebase serves the customer storefront (React Server Components), API routes, and the admin area.
- **Prisma ORM** — type-safe database access, migrations, schema as the single source of truth. Installed: **Prisma 7.9.1** (new `prisma-client` generator + `prisma.config.ts`; driver adapters required).
- **SQLite (driver: libsql)** — dev/production database via `@prisma/adapter-libsql` (see §16b for why libsql over better-sqlite3).
- **Tailwind CSS** — utility-first styling for a clean, modern storefront without heavy component frameworks. Installed: **Tailwind CSS 4**.
- **bcryptjs** — password hashing.
- **Jose or iron-session-style signed/encrypted HttpOnly cookies** — lightweight, explainable sessions (see §9).
- **Zod** — input validation shared between API handlers and forms.
- **Vitest** — unit tests. Optional Playwright for one or two end-to-end flows.

Verified versions installed during Phase 2: Next.js 16.3.0, React 19.2.8, TypeScript 5.9.3, Tailwind CSS 4, Prisma 7.9.1, bcryptjs 3.0.3, tsx 4.23.12, Vitest 4.1.10.
Additional dependencies added in Phase 3: **jose 6.2.8** (signed JWT sessions), **zod 4.4.3** (direct dependency; validation schemas).

Rationale: Node was the only full web runtime verified on this machine alongside .NET. Next.js is well-documented, popular in industry, easy to explain to a lecturer, and supports relational DBs, auth, and file uploads out of the box. The whole feature list (cart, checkout, orders, admin) is comfortably within its scope without pulling in a separate API server.

## 3. Available Skills Discovered

Skills available through the environment (`.agents/skills` and `.claude/skills`):

| Skill | Relevant? | Use |
|---|---|---|
| `web-design-guidelines` | **Yes — loaded** | Frontend UI review/audit against web interface guidelines; used in storefront & admin UI phases and final polish. |
| `find-skills` | No | General skill discovery; not needed for a predetermined roadmap. |
| `customize-opencode` | No | Only relevant when editing opencode's own configuration; not required yet. |
| Game-design skills (`rpg`, `game-ui-design`, `design-game`, `game-design-document`, `level-design`, `pixel-art-sprites`, `roguelike`, `procedural-gen`, `design-action-combat`, `art-bible`, `game-design-theory`) | No | Targeted at game development; an e-commerce web app is out of scope. |

No skill covered general web/backend/database development, so the architecture below follows standard, documented industry practice for Next.js + Prisma + SQLite.

## 4. Relevant Skills Loaded

- **`web-design-guidelines`** — loaded during this phase to be applied later when the storefront and admin UI exist.

## 5. Existing Instruction Files

- **None inside the project.** The only project guidance is this document plus a minimal `AGENTS.md` (created alongside) recording verified commands and conventions for future phases.
- Global `opencode.jsonc` at `C:\Users\TUF\.config\opencode\opencode.jsonc` is a bare `{}` scaffold — contains no rules affecting this project.

## 6. Recommended Project Architecture

Layered, single-app Next.js architecture:

```
mode: HTML                                        mode: HTML
Customer browser  ----------------------->   Next.js App Router
  (storefront UI)          +----------------+   Server Components /
                          | Server Actions/API  Route Handlers
Admin browser  ---------->+-------+--------+
                                   |
                                   | Prisma (typed query layer)
                                   |
                              +----v-----+
                              |  SQLite DB |
                              +-----------+
```

Key decisions:

- **One Next.js codebase with two route groups** — a public/`(store)` group (browse, cart, checkout, login) and a protected/`(admin)` group. Role separation is enforced at the **middleware** boundary and again inside protected functions (defense in depth), not only in the UI.
- **Server Components by default** for product browsing, category pages, and order history (fast, no client round-trips). **Client Components only where interactivity is required** (cart quantity controls, add-to-cart buttons, admin forms).
- **API Route Handlers** under `app/api/**` for state-changing operations (cart, checkout, auth, admin CRUD) so the backend behavior is explicit and independently testable. Server Actions are available as a convenience layer for forms but should delegate to the same service functions.
- **Service layer** (`lib/services/*`) holds business logic (cart math, checkout orchestration, inventory transactions). Route handlers and components stay thin. This is the layer unit tests target.
- **Validation via Zod** at every public entry point (API handlers and forms), never trusting client input.
- **No fake buttons or fake success states.** Every UI action hits a real endpoint and persists to SQLite before showing success.

### 6.1 Proposed folder structure

```
app/
  (store)/                    # public storefront route group
    page.tsx                  # home (featured products/categories)
    products/
      page.tsx                # listing: search/filter/sort/paginate
      [slug]/page.tsx         # product detail
    categories/[slug]/page.tsx
    cart/page.tsx             # cart review
    checkout/
      page.tsx
      success/route.tsx
    account/
      login/page.tsx
      register/page.tsx
      profile/page.tsx
      orders/page.tsx
      orders/[id]/page.tsx
  (admin)/admin/              # admin group, middleware-protected
    layout.tsx                # admin shell/sidebar
    page.tsx                  # dashboard (sales stats, recent orders)
    products/
      page.tsx                # list + create/edit form
    categories/page.tsx
    orders/page.tsx           # list + status update
    customers/page.tsx
  api/
    auth/register/route.ts
    auth/login/route.ts
    auth/logout/route.ts
    cart/route.ts               # GET cart, POST add, PATCH qty, DELETE item
    checkout/route.ts           # POST create order (transactional)
    admin/products/route.ts     # CRUD (admin only)
    admin/inventory/route.ts    # stock adjustments (admin only)
    admin/orders/[id]/route.ts  # status update (admin only)
    uploads/route.ts            # product image upload (admin only)
  layout.tsx / globals.css      # root layout, header/footer/nav
components/
  store/                        # ProductCard, CategoryNav, SearchBar, CartDrawer,
                                # QuantityStepper, Pagination, EmptyState, Price, Banner
  admin/                        # DataTable, StatusBadge, ProductForm, ImageUploader
  ui/                           # Button, Dialog, Toast/Alert, FormField, Spinner
lib/
  prisma.ts                     # singleton PrismaClient
  session.ts                    # create/read/destroy session cookie
  password.ts                   # bcrypt hash/verify
  csrf.ts                       # CSRF token issue/verify
  validation/                   # Zod schemas per domain (auth, product, order, cart)
  services/
    cart.ts                     # cart get/add/update/clear + totals
    checkout.ts                 # order creation, order items, inventory tx
    products.ts                 # listing/filter/sort/search queries
    admin.ts                    # product/category/inventory/order admin ops
    stats.ts                    # dashboard aggregates
  image.ts                      # upload validation + storage (UUID names, MIME/size)
prisma/
  schema.prisma
  migrations/
  seed.ts                       # demo categories + products (marked as seed data)
middleware.ts                   # auth gate + role gate for /admin and /account
.env                            # DATABASE_URL, AUTH_SECRET, UPLOAD_DIR (never committed)
.env.example
public/uploads/products/        # stored product images (git-ignored content)
tests/
  unit/                         # security.spec, cart.spec, checkout.spec, validation, password
  e2e/                          # optional Playwright: browse->checkout, admin flow
docs/
  PROJECT_ARCHITECTURE.md       # this document
```

## 7. Database Design

Database: **SQLite 3** managed by **Prisma**. Money stored as `Decimal`; all quantity/price fields are integers/decimals, never floats.

Entities (names are Prisma models):

```
User(id, email©, passwordHash, name, role ENUM[CUSTOMER,ADMIN],
     createdAt, updatedAt)
Category(id, name, slug©, description?, createdAt, updatedAt)
Product(id, name, slug©, sku©, description?, price Decimal, stock Int,
        isActive Bool, categoryId FK->Category, createdAt, updatedAt)
ProductImage(id, url, alt?, sortOrder, isPrimary Bool,
             productId FK->Product)
Cart(id, userId FK->User ©, createdAt, updatedAt)
CartItem(id, cartId FK->Cart, productId FK->Product,
         quantity Int (>0), ©(cartId,productId))
UserAddress(id, userId FK->User, label, recipient, line1, line2?, city,
            postalCode, country, phone?, createdAt, updatedAt)
Order(id, orderNumber©, userId FK->User, status ENUM[
        PENDING,PAID,PROCESSING,SHIPPED,DELIVERED,CANCELLED],
      shippingTo UserAddress snapshot fields,           // frozen at purchase
      subtotal Decimal, tax Decimal, shippingCost Decimal, total Decimal,
      createdAt, updatedAt)
OrderItem(id, orderId FK->Order, productId FK->Product, productName,
          unitPrice Decimal, quantity Int)              // denormalized snapshot
InventoryEvent(id, productId FK->Product, delta Int, reason,
               adminId FK->User?, createdAt)            // stock change audit
```

### 7.1 Entity relationships (crow's foot / cardinality)

- `Category` **1 ─ N** `Product`
- `Product` **1 ─ N** `ProductImage`; one image flagged `isPrimary` for cards/listing
- `User` **1 ─ 1** `Cart`; `Cart` **1 ─ N** `CartItem`; `CartItem` **N ─ 1** `Product`; unique `(cartId, productId)` → a product appears once per cart
- `User` **1 ─ N** `UserAddress` (address book for checkout)
- `User` **1 ─ N** `Order`
- `Order` **1 ─ N** `OrderItem`; `OrderItem` **N ─ 1** `Product` (FK kept for analytics; display uses the snapshot)
- `Product` **1 ─ N** `InventoryEvent` (audit log; optional in Phase 8)

### 7.2 Design reasoning

- **Remove repeated product data from carts/orders.** Carts reference products; changing a product price never mutates history. Cart exposes a computed total at all times; nothing is committed until checkout.
- **Snapshot `OrderItem` (productName, unitPrice) and shipping address on the order** so a customer's order history stays accurate even if the catalog/product/address later changes. This is standard in real e-commerce.
- **`Order.orderNumber`** is a human-readable unique reference (e.g. `MT-20260813-000123`) used in confirmation and admin UI, decoupled from the integer PK.
- **Inventory integrity:** stock lives on `Product.stock`. Checkout decrements stock **inside the same transaction** that creates the order, after re-checking stock levels — no overselling. `InventoryEvent` records every adjustment (sale, restock, manual edit) for auditability and to support the admin statistics view.
- **Indexes:** unique on `email`, `slug` (category/product), `sku`, `orderNumber`; foreign-key indexes on `Product.categoryId`, `CartItem.(cartId, productId)`, `Order.userId`, `OrderItem.orderId`, `ProductImage.productId`, `InventoryEvent.productId`, `UserAddress.userId`.
- **Nullability:** optional description/image alt/invoice fields nullable; price, quantity, stock and totals **never** null (not-null with defaults/checks).
- **Timestamps** on all mutable entities (`createdAt`/`updatedAt`, auto-maintained by Prisma).

## 8. E-Commerce Workflow Support

The model fully supports the required flow. Checkout is the orchestration point:

```
Browse → Product detail (stock + price) → Add to cart (CartItem upsert)
→ Review cart (quantity, line/order totals) → Checkout form (contact + address,
   validated with Zod) → POST /api/checkout →
   transaction: re-verify stock → create Order + OrderItems + address snapshot
   → decrement stock (+InventoryEvent) → clear cart → confirmation with orderNumber
→ Admin: view order → update status → customer sees status in order history.
```

No step is stubbed. Every step persists to SQLite before any success state is shown.

## 9. Authentication / Authorization Design

- **Registration:** validate with Zod (email format, password strength, unique email); hash with `bcryptjs` (salt rounds 10+); default role `CUSTOMER`.
- **Sessions:** server-issued **HttpOnly, Secure, SameSite=Lax** cookie containing a signed/encrypted payload (user id, role, session jti) created with `jose` HS256 or an `iron-session`-style envelope; expires in a fixed TTL. Chosen over a session table to keep the design small, fully explainable, and revocation-by-rotation-friendly for a demo. (Alternative documented: NextAuth/Auth.js credentials provider — same session model, more boilerplate hidden.)
- **Authorization:**
  - `middleware.ts` gates **route groups**: `/admin/**` requires role `ADMIN`; `/account/**` requires any authenticated user; unauthenticated users are redirected to login.
  - **Defense in depth:** every admin API handler and service re-verifies the session role server-side — middleware alone is never trusted (a direct API call cannot bypass).
- **CSRF:** milestone-appropriate protection — custom `csrf.ts` issues a per-session token embedded in state-changing POST/PATCH/DELETE requests; verified server-side on `/api/**` mutations. Cookie-based auth would otherwise expose state-changing endpoints to CSRF.
- **Admin bootstrap:** a documented seed step creates the first admin (from `ADMIN_EMAIL` / `ADMIN_PASSWORD` envs in dev/seed only). The role is never assignable via self-service registration.

## 10. Customer Workflow (target)

Register → login → logout → browse (categories, search, filter: category/price-in-stock/first-search; sort: price/manual-newest/popularity) → product detail → add to cart (login required for cart persistence; unauthenticated visitors can browse; cart requires login to avoid session-cart complexity in v1) → review cart (update qty, remove, totals) → checkout (contact + address) → place order (transactional, see §8) → order confirmation → view order history → order detail → manage account profile + address book.

## 11. Admin Workflow (target)

Secure login (roles enforced server-side) → dashboard (revenue, order counts, low-stock list, recent orders) → manage categories (CRUD) → manage products (CRUD, fields validated) → manage product images (upload via validated file handler) → manage inventory (adjust stock, recorded as `InventoryEvent`) → view customers → view orders → update order status → view sales statistics.

## 12. Cart / Order Workflow

See §8. Guarantees: one cart per user; uniqueness constraint prevents duplicate lines; cart is read/computed, never persisted as totals; checkout runs in a single Prisma transaction (`$transaction`); order items are immutable historical snapshots; cart is cleared only after the order commits successfully.

## 13. Security Considerations

- Passwords hashed with bcrypt (never plaintext, never logged).
- Sessions: HttpOnly + Secure + SameSite cookies; signed/encrypted payloads.
- Role separation enforced in middleware **and** server-side per request.
- All inputs validated with Zod at the API boundary (injection, type confusion, overflow).
- Output escaping: React escapes text by default; never `dangerouslySetInnerHTML` with user data.
- SQL injection: eliminated by Prisma's parameterized query layer (no raw SQL in application code).
- CSRF tokens on all state-changing requests.
- File uploads (admin only): UUID-based filenames, MIME + magic-byte + size validation, storage outside the web root or under a controlled static path, never executable extensions; links served by the app, not user paths.
- Sensitive data: `passwordHash` and session payloads never returned to the client; `DATABASE_URL`/secrets only in `.env` (git-ignored, `.env.example` committed).
- Safe errors: generic messages to users (e.g. "invalid credentials"); detailed errors logged server-side.
- Integrity: transactional checkout prevents overselling; unique constraints prevent duplicate carts/orders; inventory audit via `InventoryEvent`.

## 14. Testing Strategy

- **Unit (Vitest):** password hashing/verify, session encode/decode + expiry, Zod validation schemas, cart math (quantities/removals/totals), checkout service (stock guard, snapshot creation, transactional rollback on failure — tested against a temp SQLite DB).
- **Route-handler integration:** auth (register/login/logout incl. invalid creds, duplicate email), cart endpoints, checkout, admin role-guard denial tests (403 for CUSTOMER on admin routes).
- **E2E (Playwright, optional but recommended):** one happy path — register → browse → add to cart → checkout → confirmation → order visible in account; one admin path — login as admin → create product → place seeded order → update status. Run locally against a dev SQLite DB.
- Test commands will be defined in package.json scripts as the project scaffolds (see §17).

## 15. Development Phases (Roadmap)

Phase order chosen so each phase lands on a working app:

1. **Phase 1 — Initialization & Architecture** *(complete)*
   : architecture doc, git init, stack confirmed with user, skills audit.
2. **Phase 2 — Database & backend foundation** *(this phase, being finalized)*
   : Next.js 16 scaffold, Prisma 7 + SQLite (libsql) wired, schema/migrations, seed (categories/products/admin bootstrap), Prisma client singleton, error-handling foundation, npm scripts, DB verification script, unit smoke tests.
3. **Phase 3 — Auth & roles** *(complete)*
   : register/login/logout, sessions, middleware route gating, admin bootstrap, CSRF plumbing.
4. **Phase 4 — Product & category system** *(complete)*
   : product/category listing, filters/sort/search, product detail, admin CRUD for categories + products.
5. **Phase 5 — Customer storefront** *(complete)*
   : home, nav/category browse, product cards, search, pagination, empty/loading/error states, responsive layout.
6. **Phase 6 — Cart system** *(complete)*
   : cart service + API, add/update/remove, totals, cart UI with quantity controls.
7. **Phase 7 — Checkout & orders** *(complete)*
   : checkout form, address entry/book, transactional order creation, confirmation, order history/detail.
8. **Phase 8 — Inventory management** *(complete)*
   : admin stock adjustments, `InventoryEvent` audit, low-stock indicator, stock guard improvements.
9. **Phase 9 — Admin dashboard** *(complete)*
   : dashboard stats, admin order management + status workflow, customer directory, product image uploads, product manager image UI.
10. **Phase 10 — Validation, security, testing, error handling**
    : full test pass (unit/integration, optional Playwright), input/output hardening audit, generic error messages, rate-limit review.
11. **Phase 11 — UI/UX polish**
    : apply `web-design-guidelines` review to storefront + admin; consistency pass; responsiveness/accessibility pass.
12. **Phase 12 — Final audit & deployment preparation**
    : dependency audit, secret/env audit, seed reset, README with run instructions, deployment notes (Vercel/SQLite-to-Postgres swap guidance), final architecture-vs-implementation check.

## 16. Commands Used for Verification

Commands run during this phase (all verified on this machine):

- `Get-Location`, `Test-Path`, `Get-ChildItem -Force` — confirmed empty project dir and absence of instruction files.
- `glob` of project tree — no files in the repository.
- `node --version` → v24.18.0; `npm --version` → 11.16.0; `git --version` → 2.55.0.windows.3
- `python --version` → 3.11.9; `dotnet --version` → 10.0.103
- Command lookups (`Get-Command`) — confirmed **no** `psql`, `mysql`, or `docker`.

### Phase 2 verification (all passed)

| Command | Result |
|---|---|
| `npm install` | 0 vulnerabilities, deps installed |
| `npx prisma validate` | schema valid |
| `npx prisma migrate dev --name init` | migration created + applied |
| `npx prisma generate` | client generated to `app/generated/prisma` |
| `npx prisma migrate status` | database in sync |
| `npm run db:seed` / `npm run db:setup` | 10 categories, 20 products, 1 admin persisted |
| `npm run db:check` | connect + relations verified |
| `npm run typecheck` (`tsc --noEmit`) | pass |
| `npm run lint` (`eslint`) | pass |
| `npm run test` (Vitest) | 1 file / 4 tests pass |
| `npm run build` (Next.js 16 + Turbopack) | compiled, 2 static routes |

## 16b. Database / Setup Guide (Phase 2 as-built)

- **DB location:** SQLite file `dev.db` at the project root (the `DATABASE_URL="file:./dev.db"` value is resolved relative to the working directory by both the Prisma 7 CLI and the libsql driver).
- **Prisma config:** `prisma.config.ts` holds schema path, migration path, and the seed command (`tsx prisma/seed.ts`). Do **not** use a `seed` key in `package.json` — Prisma 7 reads it from `prisma.config.ts`.
- **Driver adapter:** Prisma 7 requires a driver adapter. `@prisma/adapter-libsql` + `@libsql/client` are used because `better-sqlite3`'s prebuilt binaries ship from GitHub (unreachable in this environment) and compiling needs MSVC build tools (absent). libsql ships prebuilt binaries via npm.
- **Client generation:** `prisma generate` emits a TypeScript client to `app/generated/prisma` (git-ignored). Import `PrismaClient` from `@/app/generated/prisma/client`; `Prisma.Decimal` for money.
- **Migration process:** `npm run db:migrate` (`prisma migrate dev`). Never hand-edit generated migration SQL.
- **Seed process:** `npm run db:seed` (`prisma db seed`). Idempotent upserts. Requires `ADMIN_EMAIL` + `ADMIN_PASSWORD` (min 8 chars) in `.env`; admin is created only if absent (existing admin password is never reset).
- **Required environment variables:** see `.env.example` — `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (optional), `AUTH_SECRET` (Phase 3+).
- **Reset local DB during development:** `prisma migrate reset` is gated; the safe flow is to delete `dev.db`, then `npm run db:setup` (recreates schema from migrations and reseeds). On CI/unattended runs this needs explicit consent.

## 16c. Phase 3 verification (all passed)

| Command | Result |
|---|---|
| `npm run lint` | pass |
| `npm run typecheck` | pass |
| `npm run test` (Vitest) | 7 files / 46 tests pass (password, session, CSRF, validation, auth-service integration on temp SQLite, roles) |
| `npm run build` | compiled; `/account`, `/account/login`, `/admin` pages + 5 API routes + proxy built |
| Live E2E smoke test (dev server) | register→CUSTOMER 201, duplicate email 409, `role: "ADMIN"` injection rejected 400, admin login 200, customer `/admin` → 307 to `/account`, state-changing POST without CSRF → 403, logout clears session (me → 401), anonymous `/account` → 307 to `/account/login` |
| `npm run db:check` | still passes (Phase 2 foundation intact) |

### Phase 3 as-built notes

- **Session cookie** `session` = signed JWT (`jose` HS256), payload `{ sub, role, jti }`, 7-day TTL, `HttpOnly`, `SameSite=Lax`, `Secure` in production (off for local HTTP dev). Secret from `AUTH_SECRET` (`.env`, ≥32 chars; real random value set during this phase).
- **CSRF** = double-submit cookie. `GET /api/csrf` sets a `csrf_token` cookie and returns the value; client echoes it in the `X-CSRF-Token` header on POST/PUT/PATCH/DELETE. Enforced in `proxy.ts` at the boundary and re-checked in each route handler (defense in depth).
- **Auth flow** = `registerSchema`/`loginSchema` (Zod, `.strict()`) → service functions in `lib/services/auth.ts` (bcryptjs hash, duplicate-email check, generic "invalid credentials") → `createSessionCookie` in `lib/session.ts` → client forms redirect to `/account`.
- **Route gating** uses the Next.js 16 `proxy.ts` convention (middleware was renamed; proxy runs on the Node.js runtime). It does optimistic checks from the cookie only; `lib/auth.ts` re-verifies the session + DB role server-side on every protected surface.

## 16d. Phase 4 verification (all passed)

| Command | Result |
|---|---|
| `npm run lint` | pass |
| `npm run typecheck` | pass |
| `npm run test` (Vitest) | 10 files / 94 tests pass (added: catalog validation, categories service, products service; existing auth/session/CSRF tests intact) |
| `npm run build` | compiled; `/products`, `/products/[slug]`, `/categories`, `/categories/[slug]`, `/admin/products`, `/admin/categories` + 4 admin API routes built |
| Live E2E smoke test (dev server) | 32/32 checks pass — storefront pages/filters/search/sort/detail/404s; admin API CSRF 403 + unauthenticated 401; CUSTOMER role 403 + `/admin` redirect; admin CRUD create/update/delete for categories + products; duplicate slug 409; negative price 400; delete non-empty category 409; created data visible in store then gone after delete |
| `npm run db:check` | still passes (10 categories / 20 products / 1 admin after E2E cleanup) |

### Phase 4 as-built notes

- **Catalog services** (`lib/services/categories.ts`, `lib/services/products.ts`): `listCategories`, `create/update/deleteCategory`; `listProducts` (filters: category slug, search `q` over name+description, min/max price, in-stock; sorts: `price-asc`, `price-desc`, `newest`, `name`; pagination), `getProductBySlug`, `create/update/deleteProduct`, `listAdminProducts`. All mutating DB calls run through `handleDbError` so Prisma errors become safe `AppError`s (P2002→409, P2003→409, P2025→404).
- **Validation** (`lib/validation/catalog.ts`): Zod `.strict()` schemas for category create/update, product create/update, and the listing `productQuerySchema`. Slugs are validated (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) or auto-generated from the name via `slugify`.
- **Storefront pages**: `/products` (search/filter/sort bar + grid + link pagination), `/products/[slug]` (detail), `/categories`, `/categories/[slug]`. Listing pages are Server Components reading `searchParams` and rendering `ProductCard`/`Pagination`. Product images render a styled placeholder until the seed image files exist (Phase 9 uploads), via `lib/image.ts` `isPublicAsset`.
- **Admin CRUD**: pages `/admin/products` and `/admin/categories` are Server Components calling `requireAdmin()` (re-verifying the DB role), rendering the client managers `ProductManager`/`CategoryManager` which talk to the admin APIs with the CSRF token. Deleting a category with products (409) or a product in a cart/order (409) is rejected with a friendly message.
- **Admin APIs**: `app/api/admin/categories|products` (POST) and `...[id]` (PATCH/DELETE) — each verifies CSRF and `requireAdmin` server-side.

## 16e. Phase 5 verification (all passed)

| Command | Result |
|---|---|
| `npm run lint` | pass |
| `npm run typecheck` | pass (after clearing stale `.next` types referencing the removed scaffold `app/page.tsx`) |
| `npm run test` (Vitest) | 11 files / 97 tests pass (added: storefront presentation helpers; existing 94 intact) |
| `npm run build` | compiled; `/` is now the dynamic storefront home (ƒ) alongside all Phase 4/3 routes + Proxy |
| Live E2E smoke test (production `next start`) | 45/45 checks pass — home hero/sections/cards, header search + category strip, search results + empty state, product detail breadcrumb, 404 classification + store not-found page, listing filter/pagination, categories, login, admin gating, CSRF 403 / no-session 401, admin login → dashboard/products, admin category create + delete, negative-price product 400 |
| `npm run db:check` | still passes (10 categories / 20 products / 1 admin after E2E cleanup) |

### Phase 5 as-built notes

- **Home page** (`app/(store)/page.tsx`) replaces the create-next-app template: dark hero with CTAs, "Shop by category" tile grid, "New arrivals" grid (newest 8 via `listProducts`). The old `app/page.tsx` was deleted; the home page now lives in the `(store)` group so it shares the storefront shell.
- **Storefront shell** (`app/(store)/layout.tsx` → `components/store/StoreHeader.tsx` / `StoreFooter.tsx`): sticky header with brand, Products/Categories nav, header `SearchBar` (plain GET form → `/products?q=`), account/Admin/sign-in links, and a horizontally scrollable category browse strip. The layout wrapper is a `<div>` (not `<main>`) so account pages that render their own `<main>` stay valid HTML.
- **Search UX**: header search on every page; listing page reuses the existing filter/search/sort bar; empty search results show the `EmptyState` with a "Clear filters" action.
- **Stock presentation** (`lib/storefront.ts` + `tests/storefront.spec.ts`): `LOW_STOCK_THRESHOLD = 5`, `stockStatus()` returns `in`/`low`/`out`. `ProductCard` and the product detail page show "Only X left" (amber) below the threshold, "In stock" (green), or "Out of stock" (red) with the card dimmed + badge.
- **States**: `EmptyState` component (products list, category detail, categories index, home sections); `loading.tsx` skeletons at the `(store)` group and the products/categories segments; `error.tsx` client boundary using Next.js 16's `retry` prop; store `not-found.tsx` (custom 404 UI).
- **Note on 404 status codes**: with a `loading.tsx` Suspense boundary, Next.js 16 streams the shell with HTTP 200 and applies the `notFound()` fallback client-side (`NEXT_HTTP_ERROR_FALLBACK;404`). The 404 UI renders correctly; the status is 200 for the initial HTML stream. This is App Router streaming behavior, not a Phase 5 bug.
- **Root metadata** (`app/layout.tsx`) updated from the scaffold defaults to the real store title/description.

## 16f. Phase 6 verification (all passed)

| Command | Result |
|---|---|
| `npm run lint` | pass (1 rule fixed: derived-state sync in `QuantityStepper` moved from `useEffect` to the render-adjust pattern) |
| `npm run typecheck` | pass |
| `npm run test` (Vitest) | 12 files / 115 tests pass (added: 18 cart service integration tests on temp SQLite; existing 97 intact) |
| `npm run build` | compiled; `/cart` + `GET/POST /api/cart` + `PATCH/DELETE /api/cart/[productId]` registered (19 routes + Proxy) |
| Live E2E (dev server, curl harness) | 14/14 checks pass — signed-out `/api/cart` 401, signed-out `/cart` 307 → `/account/login`, CSRF login, empty cart, add 2 → re-add +1 (increments to 3), PATCH → 1, over-stock 409, DELETE without CSRF 403, DELETE empties cart, `/cart` 200 + empty state, forged `role`/`userId` payload 400, nonexistent product 404; product detail SSR includes AddToCart, header shows Cart link |
| `npm run db:check` | still passes (10 categories / 20 products / 1 admin; E2E test users cleaned up) |

### Phase 6 as-built notes

- **Service** (`lib/services/cart.ts`): `getCart` returns computed lines/subtotal/itemCount/lineCount with money as `Prisma.Decimal` serialized to strings; `addToCart` creates the cart row on first add (unique-constraint race handled by falling back to the existing row); duplicate lines are impossible via `@@unique([cartId, productId])` — re-adding increments quantity. Every mutation re-validates product existence, `isActive` and stock server-side.
- **Validation** (`lib/validation/cart.ts`): `.strict()` schemas — unknown keys such as a forged `role`/`userId` are rejected with 400, so the caller can never steer the cart toward another user or escalate privileges.
- **API** (`app/api/cart/route.ts`, `app/api/cart/[productId]/route.ts`): CSRF + server-side `requireUser` on every mutating route; the user id is always read from the session, the product id from the URL, and queries are scoped to `cart.userId` — users cannot read or mutate each other's carts.
- **Storefront**: `/cart` page with empty state + order summary; `CartManager` renders lines with a `QuantityStepper` (clamped `1..stock`), line totals and remove; every mutation `router.refresh()`s so server components re-render fresh totals and the header badge. `AddToCartButton` on the product detail page POSTs `/api/cart` with a fetched CSRF token and shows a sign-in prompt on 401.
- **Header badge** (`StoreHeader`): `app/(store)/layout.tsx` fetches `getCartItemCount` for signed-in users and shows a count pill on the Cart link; refreshed on every page navigation/refresh.
- **Gating** (`proxy.ts`): `/cart/*` requires a session, redirecting to `/account/login?next=/cart...` for signed-out users; the matcher now includes `/cart/:path*`.

## 17. Unknowns / Assumptions

- **Cart for guests:** v1 requires login before adding to cart (registration is quick; avoids a second anonymous-cart system). If guest carts are required later, they can be added via an anonymous session cart keyed to a cookie.
- **Payments:** a future payment integration can reuse the order lifecycle that exists today —
  orders are created in `PENDING`, and `updateOrderStatus()` (admin console) is the only path
  that moves an order to `PAID`. An earlier KHQR/Bakong payment prototype (passes KHQR-A–F: a
  `Payment` model, dynamic QR generation, provider-backed verification and payment UI panels)
  was fully removed — the `Payment` table, `PaymentStatus` enum, `lib/services/payment*`,
  payment endpoints/controllers, SDK deps and documentation were deleted. No payment method is
  currently integrated; `PENDING` orders are confirmed manually by an admin.
- **Deployment target** unconfirmed (Vercel vs university VM). Architecture is agnostic; migration SQLite→Postgres is a Prisma datasource swap.
- **First admin account** bootstrap method (seed env) assumed acceptable for a university demo.
- **Email sending** (order confirmations to real inboxes) assumed out of scope; confirmations are shown in-app and in order history.
- **Shipping cost & tax:** fixed `SHIPPING_COST = 5.00`, `TAX_RATE = 0` (v1 simplifications; both are single constants in `lib/services/checkout.ts` if a real rule engine is needed later).
- **Duplicate order submission:** mitigated transactionally — the cart-clear at the end of `createOrder` makes a second submit of the same cart fail with 400 (no duplicate order). The checkout button itself does not have a disabled-while-pending guard; the transaction is the real protection.
- Assumes the eventual group works in the same language/dialect as this repo (English code/docs).

## 18. Recommended Next Phase (Phase 3 handoff)

Phase 1 completeness checklist:

- [x] Repository + environment inspected (empty, Node/npm/git verified; no DB server → SQLite chosen)
- [x] Skills discovered; relevant skill (`web-design-guidelines`) loaded
- [x] Instruction files checked (none present; this doc + AGENTS.md created)
- [x] Stack chosen with user confirmation (Next.js + Prisma + SQLite)
- [x] Architecture, folder structure, DB model, auth design, workflows, security, testing documented
- [x] Roadmap and verification commands documented
- [x] No application code written at Phase 1 end

## 18b. Phase 2 handoff

Phase 2 completeness checklist:

- [x] `git init` + `.gitignore` (env, SQLite db, generated client, uploads ignored; `.env.example` committed)
- [x] Next.js 16.3.0 scaffold (App Router, TS, Tailwind 4, eslint flat config)
- [x] Prisma 7.9.1 + SQLite via `@prisma/adapter-libsql` installed and configured in `prisma.config.ts`
- [x] `prisma/schema.prisma` — all 10 models + Role/OrderStatus enums per architecture
- [x] First migration created and applied (`2026..._init`)
- [x] `lib/prisma.ts` development-safe singleton (globalThis cache, libsql adapter)
- [x] `prisma/seed.ts` — 10 categories, 20 realistic products + primary images, admin bootstrap from env
- [x] `.env` (ignored) + `.env.example` (committed) with all required vars
- [x] db access conventions + `lib/errors.ts` error-handling foundation
- [x] npm scripts: dev, build, start, lint, typecheck, test, db:migrate, db:generate, db:seed, db:setup, db:check
- [x] DB foundation verified (`scripts/verify-db.ts`; Vitest smoke tests)
- [x] Docs updated (§16b database/setup guide)

**Next phase: Phase 3 — Authentication & Roles** (register/login/logout, sessions, proxy route gating, CSRF plumbing). Per the working rule of this phase, do not begin Phase 3 automatically — start it only when instructed.

## 18c. Phase 3 handoff

Phase 3 completeness checklist:

- [x] bcryptjs password hashing + verification (`lib/password.ts`, 10 salt rounds)
- [x] Zod validation for registration/login (`lib/validation/auth.ts`); `.strict()` rejects a `role` field outright
- [x] Customer registration always creates `CUSTOMER` (`lib/services/auth.ts` — role is hard-coded)
- [x] Login/logout + session creation/destruction (`app/api/auth/register|login|logout`, `lib/session.ts`)
- [x] Signed JWT session cookie (jose HS256, `HttpOnly`, `SameSite=Lax`, `Secure` in prod, 7-day TTL)
- [x] Reusable server-side helpers `getCurrentUser`, `requireUser`, `requireAdmin` (`lib/auth.ts`)
- [x] `proxy.ts` (Next.js 16) gates `/account/*` (any user) and `/admin/*` (ADMIN only); signed-in users are bounced off login/register
- [x] Server-side CUSTOMER vs ADMIN authorization (proxy boundary + page-level `requireAdmin` + pure `assertAdmin`/`assertAuthenticated` unit tests)
- [x] CSRF protection: double-submit cookie (`lib/csrf.ts`), enforced in `proxy.ts` and re-checked in every route handler; `GET /api/csrf` issues tokens
- [x] Functional login (`/account/login`) and registration (`/account/register`) pages + sign-out button
- [x] Authentication for the seeded admin verified (admin login → `/admin` 200; customer → 307 to `/account`)
- [x] Meaningful tests: password, session (tamper/expiry/role/secret), CSRF, Zod schemas, service integration on a temp SQLite DB (real migrations), role checks — 46 tests across 7 files
- [x] Docs updated (§16c, §18c)

**Next phase: Phase 5 — Customer storefront.** Do not begin automatically — start it only when instructed.

## 18d. Phase 4 handoff

Phase 4 completeness checklist:

- [x] Catalog validation schemas (`lib/validation/catalog.ts`, Zod `.strict()`, slug format, price/stock coercion)
- [x] Category service: list/create/update/delete with auto-slug, duplicate-slug 409, delete-with-products 409 (`lib/services/categories.ts`)
- [x] Product service: listing with category/search/price/in-stock filters, 4 sorts, pagination, active-only storefront, admin list, get by slug, CRUD, duplicate SKU/slug 409, unknown category 400, delete-in-cart/order 409 (`lib/services/products.ts`)
- [x] Admin API CRUD for categories and products (POST `route.ts`, PATCH/DELETE `[id]/route.ts`) — CSRF + server-side `requireAdmin` on every route
- [x] Storefront listing page `/products` with search/filter/sort bar and link-based pagination
- [x] Product detail page `/products/[slug]` (breadcrumb, price, stock, SKU, category) with `generateMetadata` and 404 for unknown slugs
- [x] Category index `/categories` and category detail `/categories/[slug]`
- [x] Admin UI: `/admin/products` and `/admin/categories` with create form, inline edit, two-step delete confirm (client managers talk to the APIs)
- [x] Error handling: P2003 FK mapping added to `lib/errors.ts`; all catalog mutations wrapped with `handleDbError`
- [x] Tests: catalog validation (unit) + category/product service integration on temp SQLite — 94 tests across 10 files
- [x] Live E2E (32 checks) + `npm run lint`/`typecheck`/`test`/`build`/`db:check` all pass
- [x] Docs updated (§16d, §18d)

**Next phase: Phase 10 — Validation, security, testing, error handling.** Do not begin automatically — start it only when instructed.

## 18e. Phase 5 handoff

Phase 5 completeness checklist:

- [x] Home page replacing the scaffold template: hero, "Shop by category" tiles, "New arrivals" (`app/(store)/page.tsx`; `app/page.tsx` removed)
- [x] Nav/category browse: sticky store header with brand, Products/Categories, header search, account/Admin links and a category browse strip (`components/store/StoreHeader.tsx`)
- [x] Footer with shop/account links (`components/store/StoreFooter.tsx`)
- [x] Search UX: header search form (`components/store/SearchBar.tsx`) → `/products?q=`; listing search/filter/sort bar retained
- [x] Product cards polished: in/low/out-of-stock badges via `lib/storefront.ts` stockStatus; out-of-stock cards dimmed with badge (`components/store/ProductCard.tsx`)
- [x] Empty states: reusable `EmptyState` used on products/categories/home
- [x] Loading states: `loading.tsx` skeletons at the store group + products/categories/detail segments (`ProductGridSkeleton`)
- [x] Error state: storefront `error.tsx` client boundary (Next.js 16 `retry` prop)
- [x] 404: store `not-found.tsx` custom page (product/category detail `notFound()` paths verified)
- [x] Responsive layout: flex-wrap header with mobile search, scrollable category strip, responsive grids, 4-col card grids
- [x] Root layout metadata updated from scaffold defaults
- [x] Tests: `stockStatus`/`LOW_STOCK_THRESHOLD` unit tests — 97 tests across 11 files
- [x] Live E2E (45 checks, production build) + `npm run lint`/`typecheck`/`test`/`build`/`db:check` all pass
- [x] Phase 1–4 functionality re-verified (auth gating, CSRF, admin CRUD, listing/filter/detail)
- [x] Docs updated (§16e, §18e)

**Next phase: Phase 10 — Validation, security, testing, error handling** (full test pass, input/output hardening audit, generic error messages, rate-limit review). Do not begin automatically — start it only when instructed.

## 18f. Phase 6 handoff

Phase 6 completeness checklist:

- [x] Cart validation schemas (`lib/validation/cart.ts`, Zod `.strict()` — a forged `role`/`userId` is rejected outright; quantity coerced, `1..99`)
- [x] Cart service (`lib/services/cart.ts`): get (computed totals, never persisted), add (creates the cart row on first add via unique-constraint-safe upsert), update quantity, remove, clear, item count; one cart per user, `@@unique([cartId, productId])` prevents duplicate lines
- [x] Money correctness: totals computed as `Prisma.Decimal` (price × quantity, summed), serialized as strings; display formatting stays in `lib/format.ts`
- [x] Server-side stock/availability guard on every mutation: inactive product → 400, quantity over stock → 409, line over 99 units → 400
- [x] Cart API: `GET`/`POST /api/cart`, `PATCH`/`DELETE /api/cart/[productId]` — CSRF token + server-side `requireUser` on every mutating route; product id from URL, user id from session, queries scoped to `cart.userId` so users cannot touch others' carts
- [x] `proxy.ts` gates `/cart/*` (signed-in only) with `?next=` redirect to login; matcher extended to `/cart/:path*`
- [x] Cart UI: `/cart` page (empty state + `CartManager`), quantity stepper (`QuantityStepper`, clamps to `1..stock`), remove line, order summary (subtotal), `CartManager` talks to the APIs with the CSRF token and `router.refresh()`s after each mutation
- [x] Add-to-cart on product detail (`AddToCartButton`): CSRF token on mount, POSTs `/api/cart`, 401 → sign-in prompt, header badge refreshes via `router.refresh()`
- [x] Header cart link with live item-count badge (`StoreHeader` + `getCartItemCount` in `app/(store)/layout.tsx`)
- [x] Tests: cart service integration on temp SQLite (add/update/remove/clear/totals/stock guards/404s/strict-schema rejections, per-test isolated contexts) — 115 tests across 12 files
- [x] `npm run lint`/`typecheck`/`test`/`build` (19 routes incl. `/cart` + 2 cart API routes)/`db:check` all pass
- [x] Docs updated (§16f, §18f)

**Next phase: Phase 10 — Validation, security, testing, error handling** (full test pass, input/output hardening audit, generic error messages, rate-limit review). Do not begin automatically — start it only when instructed.

## 16g. Phase 7 verification (all passed)

| Check | Command / method | Result |
|---|---|---|
| Lint | `npm run lint` | passed |
| Typecheck | `npm run typecheck` | passed |
| Tests | `npm run test` | 134 passed (13 files, incl. 19 checkout-service integration tests) |
| Production build | `npm run build` | 25 routes incl. `/checkout`, `/account/orders`, `/account/orders/[orderNumber]`, `POST /api/checkout`, `GET /api/orders`, `GET /api/orders/[orderNumber]` |
| DB foundation | `npm run db:check` | categories=10 products=20 users=1 (admin) |
| Live E2E (dev server, port 3127, curl + cookie jars) | 28 checks | all passed: register; unauthenticated checkout → 401; signed-out `/checkout` → 307 to login; empty cart → 400; add 2 units; forged money/user fields → 400; invalid address → 400; checkout 201; order number `MT-YYYYMMDD-######`; status PENDING; subtotal/shipping/total server-computed Decimals (2 × 1999.99 + 5.00 = 4004.98); item snapshot; cart cleared; stock decremented; history/detail APIs + pages; confirmation banner; user B cannot read A's order (API 404 + page 404, no data leak); insufficient stock → 409 with full rollback (no order, no inventory event, no address, cart intact) |

### 16g.1 Checkout & order service as-built

- `createOrder(db, { userId, items, address })` runs a single `prisma.$transaction`: re-reads each product fresh, verifies active + `stock >= qty` (guarded decrement via `updateMany({ where: { id, stock: { gte: qty } } })` → count 0 ⇒ 409), writes Order + OrderItem snapshots (name/unitPrice at DB prices), writes an `InventoryEvent` (delta `-qty`, reason `order <orderNumber>`), saves the address book row, clears the cart — any failure rolls back everything.
- The transaction is **idempotent by construction** against double-submits: the empty-cart delete at the end makes a second submit (same cart) fail with 400 instead of creating a duplicate order. `orderNumber` uses a `@@unique` constraint with `MT-YYYYMMDD-######` (sequence per day), giving a DB-level guarantee against duplicates.
- Money is `Prisma.Decimal` everywhere; totals are computed server-side from the database price at checkout time — the client never sends price/quantity totals (Zod `.strict()` rejects forged `total`, `price`, `items`, `userId`, `role` fields). Shipping is a fixed `SHIPPING_COST = 5.00`; `TAX_RATE = 0` (assumption).
- Reads are per-user: `getUserOrder`/`listUserOrders` scope to `userId` from session, so another user's order number yields `null` → API/page 404 (order numbers are effectively unguessable and foreign orders look like they don't exist).
- UI: `/checkout` (address + live server-computed summary, posts with CSRF token, redirects to the new order with `?confirmed=1`), `/account/orders` (history with `StatusBadge`), `/account/orders/[orderNumber]` (detail + confirmation banner, `generateMetadata`). `/checkout` and `/account/orders/*` are gated in `proxy.ts`.

## 18g. Phase 7 handoff

Phase 7 completeness checklist:

- [x] Checkout validation (`lib/validation/order.ts`, Zod `.strict()`): address fields required + bounded, optional lines preprocessed, quantity `1..99`, forged `total`/`price`/`items`/`userId`/`role` rejected outright
- [x] Checkout service (`lib/services/checkout.ts`): transactional `createOrder` (single `$transaction`: fresh re-read, guarded stock decrement, Order + OrderItem snapshots at DB prices, `InventoryEvent` audit, address book, cart clear), `SHIPPING_COST = 5.00`/`TAX_RATE = 0`, `listUserOrders`/`getUserOrder`/`requireUserOrder`, `MT-YYYYMMDD-######` order numbers (unique per day)
- [x] APIs: `POST /api/checkout` (201, CSRF + `requireUser`), `GET /api/orders`, `GET /api/orders/[orderNumber]` — user id from session, reads scoped per user, foreign/nonexistent → 404, empty cart → 400, insufficient stock → 409 with full rollback
- [x] Checkout page (`app/(store)/checkout/`): address form + server-computed order summary + itemized cart, CSRF-token POST, confirmation redirect
- [x] Order confirmation + history + detail (`app/(store)/account/orders/`): confirmed banner, `StatusBadge`, per-user history/detail with 404 for foreign orders
- [x] `proxy.ts` gates `/checkout/:path*` (signed-in, `?next=` redirect); cart "Proceed to checkout" link + footer/account "Your orders" links wired up
- [x] Tests: checkout service integration on temp SQLite (19 tests) — happy path snapshots/totals/event/address/cart-clear/stock, empty cart 400, insufficient-stock 409, multi-line partial-stock rollback, inactive product rollback, forged payload 400, current-price re-read, duplicate-submit prevention, orderNumber uniqueness, per-user read isolation
- [x] Live E2E (28 checks, dev server) + `npm run lint`/`typecheck`/`test`/`build`/`db:check` all pass; E2E users/orders cleaned from the dev DB afterwards
- [x] Docs updated (§16g, §18g)

**Next phase: Phase 10 — Validation, security, testing, error handling** (full test pass, input/output hardening audit, generic error messages, rate-limit review). Do not begin automatically — start it only when instructed.

## 16h. Phase 8 verification (all passed)

| Check | Command / method | Result |
|---|---|---|
| Lint | `npm run lint` | passed |
| Typecheck | `npm run typecheck` | passed |
| Tests | `npm run test` | 156 passed (14 files, incl. 22 inventory-service integration tests) |
| Production build | `npm run build` | 26 routes incl. `/admin/inventory`, `/admin/inventory/[productId]`, `POST /api/admin/inventory/[productId]` |
| DB foundation | `npm run db:check` | categories=10 products=20 users=1 (admin) |
| Live E2E — inventory (dev server, port 3127, curl + cookie jars) | 25 checks | all passed: admin login; dedicated E2E product created; customer adjustment → 403; customer `/admin/inventory` → 307 to `/account`; anonymous adjustment → 401; no-CSRF → 403; +5 → stock 15; −3 → stock 12; decrement below zero → 409 with stock + audit rollback; zero delta → 400; too-short reason → 400; forged `productId`/`adminId`/`userId`/`role`/`stock` → 400; nonexistent product → 404; storefront reflects adjusted stock; history page shows reasons + admin name; product-edit stock change audited; "Needs restocking" indicator on dashboard + inventory page; storefront "Only 3 left" matches low-stock; checkout decrement recorded as `order <number>` event |
| Live E2E — checkout regression (Phase 7 harness) | 28 checks | all passed — Phase 1–7 functionality intact |
| E2E cleanup | `cleanup-inventory.ts` + Phase 7 cleanup | E2E products/users/orders/events removed; DB back to 10/20/1, product 1 stock 14 |

### 16h.1 Inventory service as-built

- **`adjustStock(adminId, productId, input, db)`** (`lib/services/inventory.ts`) runs in ONE `prisma.$transaction`:
  - re-reads the product fresh (nonexistent → 404),
  - applies the change with a **guarded `updateMany`** — `WHERE stock >= -delta` for decrements (never below zero) and `WHERE stock <= MAX_STOCK - delta` for increments (never above the 1,000,000 ceiling) — so a concurrent checkout/adjustment that moves stock first makes the guarded update match 0 rows and the whole adjustment rolls back with a 409,
  - writes the `InventoryEvent` (`delta`, `reason`, `adminId`) in the same transaction, so a stock change can never exist without its audit record; the admin id always comes from the session.
- **Validation** (`lib/validation/inventory.ts`): Zod `.strict()` — `delta` is a nonzero integer bounded to ±1,000,000; `reason` is required (3–500 chars); forged `productId`/`adminId`/`userId`/`role`/`stock` fields are rejected outright.
- **API** (`app/api/admin/inventory/[productId]/route.ts`): `POST`, product id from URL, CSRF + server-side `requireAdmin`, admin id from session.
- **Product-edit audit** (`lib/services/products.ts` `updateProduct`): when an admin changes `stock` via the product edit form, the update and a `"stock set to N via product edit"` event commit in one transaction (`adminId` passed from the route handler). Calls without `adminId` keep the old behaviour (no event) — backward compatible.
- **Low-stock indicator**: `listLowStockProducts` (stock ≤ `LOW_STOCK_THRESHOLD`, ascending) drives the amber "Needs restocking" panel on `/admin` and `/admin/inventory`; the storefront badges read the same threshold via `stockStatus`, so the indicator and the storefront always agree.
- **Audit history**: `/admin/inventory/[productId]` renders the full per-product trail (delta, reason, admin name or "System", timestamp) newest-first; checkout's `order <number>` events appear in the same history.

## 18h. Phase 8 handoff

Phase 8 completeness checklist:

- [x] Inventory validation (`lib/validation/inventory.ts`, Zod `.strict()`): signed `delta` (nonzero int, bounded), required `reason`, forged identity/stock fields rejected
- [x] Inventory service (`lib/services/inventory.ts`): transactional `adjustStock` (fresh re-read, guarded ± updates — never below zero / never above ceiling, `InventoryEvent` with `adminId` in the same transaction), `listLowStockProducts` (threshold-driven), `listInventoryHistory` (per-product, newest first, admin info)
- [x] API: `POST /api/admin/inventory/[productId]` — CSRF + server-side `requireAdmin`; product id from URL, admin id from session
- [x] Product-edit stock changes audited: `updateProduct` accepts `adminId` and records a "via product edit" event in the same transaction; admin product route passes the session admin id (backward compatible)
- [x] Admin UI: `/admin/inventory` (per-product adjust form with delta + reason, stock/status badges, "Needs restocking" panel), `/admin/inventory/[productId]` (audit history), Inventory link in the admin nav, low-stock indicator on the admin dashboard
- [x] Storefront consistency: adjustments immediately reflected on product pages and badges (single `stockStatus`/`LOW_STOCK_THRESHOLD` source)
- [x] Tests: inventory service integration on temp SQLite (22 tests) — adjust +/−, to-zero, below-zero 409 with rollback, concurrent decrements never go negative, 404, forged payload 400, validation unit tests, audit event creation (admin + reason), checkout events in the same history, product-edit audit (with/without adminId, no-op when unchanged), low-stock listing, history ordering — 156 tests across 14 files
- [x] Live E2E (25 inventory checks + 28 checkout regression checks, dev server) + `npm run lint`/`typecheck`/`test`/`build`/`db:check` all pass; E2E data cleaned afterwards
- [x] Docs updated (§16h, §18h)

**Next phase: Phase 10 — Validation, security, testing, error handling** (full test pass, input/output hardening audit, generic error messages, rate-limit review). Do not begin automatically — start it only when instructed.

## 16i. Phase 9 verification (all passed)

| Check | Command / method | Result |
|---|---|---|
| Lint | `npm run lint` | passed |
| Typecheck | `npm run typecheck` | passed |
| Tests | `npm run test` | 196 passed (18 files, incl. 40 new Phase 9 integration tests: 17 admin-orders, 4 dashboard-stats, 3 customers-service, 16 image-upload) |
| Production build | `npm run build` | 31 routes incl. `/admin/orders`, `/admin/orders/[orderNumber]`, `/admin/customers`, `GET /api/admin/orders`, `GET\|PATCH /api/admin/orders/[orderNumber]`, `GET /api/admin/customers`, `POST /api/admin/uploads`, `PATCH\|DELETE /api/admin/images/[imageId]` |
| DB foundation | `npm run db:check` | categories=10 products=20 users=1 (admin), product 1 stock 14 |
| Live E2E — admin dashboard (dev server, port 3127, curl + cookie jars) | 38 checks | all passed: admin login; customer registers + places 2 orders; customer `GET /api/admin/orders` → 403; customer PATCH order status → 403; customer `/admin/orders` → 307 to `/account`; anonymous upload → 401; admin upload without CSRF → 403; orders API lists both orders with no `passwordHash`; orders page lists orders + customer; order detail shows customer/shipping/items/totals; `PENDING → PAID` → 200 with next transitions `PROCESSING,CANCELLED`; detail page shows Paid badge; invalid `PENDING → SHIPPED` → 409; redundant same-status → 409; nonexistent order → 404; forged payload → 400; customer account history reflects the admin-updated status; dashboard revenue = 2019.99 (two orders, cancelled excluded), recent order link + top products; customers page + API list the customer without `passwordHash`, total spent correct; PNG upload → 200 with UUID url (non-primary since the seed image is primary); uploaded file exists on disk; make-primary → storefront renders the uploaded image; second upload sorted after; delete removes the row + file; fake-PNG upload → 400; >5 MB upload → 400; upload to nonexistent product → 404 |
| Live E2E — checkout regression (Phase 7 harness) | 28 checks | all passed — Phase 1–9 functionality intact |
| E2E cleanup | `cleanup-admin.ts` + Phase 7 cleanup | E2E users/orders/events/products/uploads removed; DB back to 10/20/1, product 1 stock 14, `public/uploads/products` empty |

### 16i.1 Admin order management as-built

- **Workflow** (`lib/services/admin-orders.ts`): `PENDING → PAID → PROCESSING → SHIPPED → DELIVERED`, with `CANCELLED` reachable from `PENDING`/`PAID`/`PROCESSING` (`allowedTransitions`). `updateOrderStatus` re-reads the order inside ONE transaction, validates the transition, and updates — a concurrent move cannot double-win; invalid or redundant moves throw 409 with the allowed list; the order identity comes from the URL path.
- **Validation** (`lib/validation/admin.ts`): Zod `.strict()` — `status` must be a known `OrderStatus`; forged `orderNumber`/`userId`/`adminId`/`role`/`total` fields are rejected outright.
- **APIs**: `GET /api/admin/orders` (list, newest first, capped), `GET \| PATCH /api/admin/orders/[orderNumber]` (detail / status). All CSRF + server-side `requireAdmin`.
- **Pages**: `/admin/orders` (table with customer, items, total, `StatusBadge`), `/admin/orders/[orderNumber]` (customer + shipping + line items + totals, and an `OrderStatusManager` client component whose buttons come from the server-computed allowed transitions).
- **Customers** (`lib/services/admin-customers.ts`): `listCustomers` selects only safe fields (`passwordHash` is never read) and computes order count + total spent (excluding CANCELLED) from the order snapshots.

### 16i.2 Dashboard statistics as-built

- **`getDashboardStats`** (`lib/services/stats.ts`): total revenue = Σ order `total` where status ≠ CANCELLED; order count + counts-by-status (groupBy); average order value = revenue / non-cancelled order count; units sold = Σ order item quantities in non-cancelled orders; top 5 products by quantity sold; 6 most recent orders. All money is `Prisma.Decimal` computed from the frozen order totals — never current product prices, never floats.

### 16i.3 Image uploads as-built

- **Validation** (`lib/image.ts`): `detectImageType` sniffs the leading bytes (PNG/JPEG/GIF/WebP; WebP requires the `RIFF`+`WEBP` signature); `validateImageUpload` enforces a non-empty body, a 5 MB ceiling and a known signature — the client file name and MIME type are never trusted, so a renamed `.exe` is rejected.
- **Storage** (`lib/services/uploads.ts`): files land in `public/uploads/products` (git-ignored) under a server-generated `randomUUID().ext` name — no user-controlled path; each upload creates a `ProductImage` row (first image of a product becomes primary, later uploads sort after it); `setPrimaryImage`/`deleteImage` preserve the invariant (deleting the primary promotes the next image and removes the file). The directory is injectable so tests use a temp folder.
- **APIs**: `POST /api/admin/uploads` (multipart `file` + `productId`, CSRF + `requireAdmin`, product existence re-checked) returns `{ image, images }`; `PATCH \| DELETE /api/admin/images/[imageId]` manage the primary image / remove.
- **UI**: `components/admin/ImageManager.tsx` renders thumbnails with make-primary/remove and an upload form, refreshed from the server response; integrated into each product row of `ProductManager` (listAdminProducts now returns the full image list).

## 18i. Phase 9 handoff

Phase 9 completeness checklist:

- [x] Order status validation (`lib/validation/admin.ts`, Zod `.strict()`): known `OrderStatus` only; forged identity/money fields rejected
- [x] Admin order service (`lib/services/admin-orders.ts`): `listAllOrders` (newest first, item counts, customer), `getAdminOrder` (full snapshot + items), `updateOrderStatus` (documented workflow validated inside ONE transaction; 409 for invalid/redundant moves; 404 missing; 400 bad payload), `allowedTransitions` for the UI
- [x] APIs: `GET /api/admin/orders`, `GET|PATCH /api/admin/orders/[orderNumber]` — CSRF + server-side `requireAdmin`; order identity from URL path, never the body
- [x] Admin UI: `/admin/orders` list + `/admin/orders/[orderNumber]` detail with `OrderStatusManager` (server-derived transitions, CSRF, status badge), Orders link in the admin nav
- [x] Customer directory: `listCustomers` (`lib/services/admin-customers.ts`) never selects `passwordHash`; `/admin/customers` page + `GET /api/admin/customers` show name/email/role/joined/orders/total-spent (cancelled orders excluded)
- [x] Dashboard stats: `getDashboardStats` (`lib/services/stats.ts`) — revenue (excl. cancelled), order counts by status, average order value, units sold, top products, recent orders; all `Prisma.Decimal` from order snapshots; `/admin` rewritten as the dashboard with stat cards, recent orders, top products, low-stock panel
- [x] Image uploads: magic-byte + size validation (`lib/image.ts`), UUID file names, `public/uploads/products` (git-ignored), `ProductImage` primary/sort-order invariants, `POST /api/admin/uploads` + `PATCH|DELETE /api/admin/images/[imageId]`, per-product `ImageManager` in `ProductManager`
- [x] Tests: 40 new integration tests across 4 files (admin-orders 17, dashboard-stats 4, customers-service 3, image-upload 16) — 196 tests across 18 files
- [x] Live E2E (38 admin-dashboard checks + 28 checkout regression checks, dev server) + `npm run lint`/`typecheck`/`test`/`build`/`db:check` all pass; E2E users/orders/events/products/uploads cleaned, DB back to 10/20/1
- [x] Docs updated (§16i, §18i)

## 16j. Phase 10 verification (all passed)

Phase 10 — "Validation, security, testing, error handling" (hardening). Scoped from the §15 roadmap: input/output hardening audit, generic error messages, rate-limit review.

| Check | Command / method | Result |
|---|---|---|
| Lint | `npm run lint` | passed |
| Typecheck | `npm run typecheck` | passed |
| Tests | `npm run test` | 211 passed (19 files, incl. 15 new Phase 10 tests: 10 rate-limit, 5 image-upload/asset hardening) |
| Production build | `npm run build` | passed — 31 routes + proxy, `next.config.ts` (security headers) compiles |
| DB foundation | `npm run db:check` | categories=10 products=20 users=2 (admins=1), product 1 stock 14 |
| Live security-header check (prod server, port 3128) | `curl -s -D - http://localhost:3128/` | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, no `X-Powered-By` |
| Live rate-limit check (prod server, port 3128) | 12× `POST /api/auth/login` (wrong password, real CSRF token + cookie jar) | 10× `401` then 2× `429` — the fixed-window IP budget blocks after 10 attempts |

### 16j.1 Rate limiting as-built

- **`lib/rate-limit.ts`** (new): `FixedWindowLimiter` — an in-process fixed-window counter keyed by client IP; `windowMs` + `max` + injectable `now` (clock) and `store` (default `MapRateLimitStore`), so it is deterministic and directly unit-testable. `clientIpFrom` reads the first `x-forwarded-for` entry, falls back to `x-real-ip`, then a shared `unknown` bucket.
- **Enforced at** `POST /api/auth/login` (10 attempts / 15 min) and `POST /api/auth/register` (20 attempts / 15 min), counted BEFORE credentials are checked so a bad login costs the same as a good one; a blocked request returns a generic `429` (`RATE_LIMIT_MESSAGE`). CSRF + auth semantics are unchanged.
- **Documented limitation:** this is an IN-PROCESS limiter — counters live in a plain Map on the running process, reset on restart, and are per-instance. That is the deliberate, documented choice for the current single-process dev/deployment model (docs §17); no Redis or other external store is introduced.

### 16j.2 Input/output hardening as-built

- **Upload size pre-check** (`lib/image.ts` `assertUploadSize` + `app/api/admin/uploads/route.ts`): an oversized upload is rejected from its declared `file.size` BEFORE the bytes are buffered into memory (`arrayBuffer()`), so a huge file cannot force a large buffer. The magic-byte check still re-validates the bytes after read; the size rule + message live in one shared function.
- **`isPublicAsset` traversal guard** (`lib/image.ts` `isSafePublicAssetUrl`): only plain absolute paths inside `public` are probed — `..` segments, backslashes and non-absolute URLs are rejected before any filesystem call. Valid seed (`/images/...`) and upload (`/uploads/products/<uuid>.<ext>`) paths are unaffected.
- **Admin 404 handling** (`app/(admin)/admin/orders/[orderNumber]/page.tsx` + new `app/(admin)/error.tsx`): an unknown order reference now renders the standard `notFound()` 404 (matching the customer order page) instead of falling through to the default error page; genuine unexpected errors (e.g. a DB outage) are caught by the new `(admin)/error.tsx` boundary, which mirrors the storefront boundary and offers a retry.
- **Security headers** (`next.config.ts`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `poweredByHeader: false` (removes `X-Powered-By`). A CSP is deliberately NOT set — Next.js injects inline scripts/styles, so a strict CSP would break the app and a permissive one adds little; this is deferred until the app is verified against one.

## 18j. Phase 10 handoff

Phase 10 completeness checklist:

- [x] Rate limiting: `lib/rate-limit.ts` `FixedWindowLimiter` (in-process fixed window, injectable clock/store, deterministic unit tests), applied to `/api/auth/login` (10/15 min) and `/api/auth/register` (20/15 min) keyed by client IP, generic 429 message, no auth-semantics change, in-process limitation documented
- [x] Upload hardening: `assertUploadSize` shared rule; route rejects `file.size > MAX_UPLOAD_BYTES` before `arrayBuffer()`
- [x] Asset path hardening: `isSafePublicAssetUrl` guard on `isPublicAsset` (no `..`/backslash/non-absolute), seed + upload paths preserved
- [x] Admin error handling: unknown order number → `notFound()`; new `app/(admin)/error.tsx` boundary for genuine errors
- [x] Production config: security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) + `poweredByHeader: false`; no CSP (documented)
- [x] Tests: +15 (10 rate-limit, 5 image-upload) — 211 across 19 files; all prior tests untouched and passing
- [x] Verification: `npm run lint` / `typecheck` / `test` / `db:check` / `build` all pass + live header & 429 checks on a production server

**Next phase: Phase 11 — UI/UX polish** (apply `web-design-guidelines` review to storefront + admin; consistency, responsiveness and accessibility pass). Do not begin automatically — start it only when instructed.

## 16k. Phase 11 verification (all passed)

Phase 11 — "UI/UX polish". Scoped from the §15 roadmap: apply the `web-design-guidelines` review to the storefront + admin; consistency, responsiveness and accessibility pass. Implemented as four audited item groups (font + focus visibility, skip link + async announcements, admin nav responsiveness, reduced motion + placeholder polish) with no behavior, schema, dependency, or security changes.

| Check | Command / method | Result |
|---|---|---|
| Lint | `npm run lint` | passed |
| Typecheck | `npm run typecheck` | passed |
| Tests | `npm run test` | 211 passed (19 files) — no tests modified |
| Production build | `npm run build` | passed — 31 routes + proxy |
| DB foundation | `npm run db:check` | categories=10 products=20 users=2 (admins=1), product 1 stock 14 |
| Live checks (prod server, port 3128) | homepage + login/register/products + authenticated `/admin` HTML; compiled CSS + JS bundles | skip link → `#main-content` target on storefront and admin layouts; `focus-visible:` outline classes on all interactive controls (all 12 `focus:outline-none` usages removed); admin nav `overflow-x-auto` + `whitespace-nowrap` + `aria-label="Admin navigation"`; compiled CSS contains `@font-face` Geist + `--font-geist-sans` mapping + `@media (prefers-reduced-motion: reduce)` block; `role="status"` (2×) and `role="alert"` (11×) present in client JS bundles (rendered only on client-side states) |

### 16k.1 Phase 11 as-built

- **Font fix:** `app/globals.css` `body` now uses `var(--font-geist-sans), Arial, ...` so the Geist font variables defined in `app/layout.tsx` actually load (previously hardcoded `Arial` overrode them).
- **Focus visibility:** `focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-500` (+ dark variant) added to every interactive control (admin manager constants, store inputs/buttons/links, auth + checkout + products forms). `focus:border-zinc-500` retained as the pointer indicator; no control redesign.
- **Skip link:** `<a href="#main-content">Skip to content</a>` in `app/layout.tsx` (`sr-only` → visible on focus); `#main-content` added as `<div>` in `app/(store)/layout.tsx` and as `<main id="main-content">` in `app/(admin)/admin/layout.tsx` (no nested/duplicate `<main>` ids).
- **Async announcements:** `role="status"` on AddToCartButton added/sign-in prompts; `role="alert"` on all form and admin error regions. Phase 10 generic error messages unchanged (no per-field leaks, no enumeration).
- **Admin nav responsiveness:** `overflow-x-auto` + `gap-6` + `whitespace-nowrap` links with `aria-label="Admin navigation"`, mirroring the storefront category-strip pattern.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` rule (conservative: near-zero animation/transition durations, auto scroll-behavior) in `globals.css`.
- **Placeholder polish:** ellipsis added to category/inventory example placeholders.

## 18k. Phase 11 handoff

Phase 11 completeness checklist:

- [x] Font fix: Geist variable font actually applied on `body` (verified in compiled CSS)
- [x] Focus visibility: `focus-visible:` outlines on all interactive controls; zero `focus:outline-none` usages remain
- [x] Skip link: "Skip to content" → `#main-content` on storefront and admin layouts
- [x] Async regions: `role="status"` / `role="alert"` on dynamic status + error messages (Phase 10 generic-error semantics preserved)
- [x] Admin nav: horizontal overflow + `whitespace-nowrap` + `aria-label` (responsive, matches storefront pattern)
- [x] Reduced motion: `prefers-reduced-motion` rule added
- [x] Placeholder polish: example placeholders end with ellipsis
- [x] Verification: `npm run lint` / `typecheck` / `test` (211) / `db:check` / `build` all pass + live production HTML/CSS/bundle checks (skip link, `#main-content`, focus-visible classes, admin nav, async roles)
- [x] 21 files changed (+92/−50), committed as `4358122`; no schema/dependency/security/behavior changes
- [x] Docs updated (§16k, §18k)

**Next phase: Phase 12 — Final audit & deployment preparation** (dependency audit, secret/env audit, seed reset, README with run instructions, deployment notes, final architecture-vs-implementation check). Do not begin automatically — start it only when instructed.

## 16l. Phase 12 verification (all passed)

Phase 12 — "Final audit & deployment preparation". Scoped from the §15 roadmap: dependency audit, secret/env audit, seed reset, README with run instructions, deployment notes (Vercel/SQLite-to-Postgres swap guidance), final architecture-vs-implementation check. Documentation + verification only — no feature, schema, or security changes; the project remains on SQLite.

| Check | Command / method | Result |
|---|---|---|
| Lint | `npm run lint` | passed |
| Typecheck | `npm run typecheck` | passed |
| Tests | `npm run test` | 211 passed (19 files) |
| Production build | `npm run build` | passed — 31 routes + proxy |
| DB foundation | `npm run db:check` | categories=10 products=20 users=2 (admins=1), product 1 stock 14 |
| Dependency audit | `npm audit` (prod + full) | 0 vulnerabilities; `npm outdated` — only dev-tool majors behind (typescript/eslint/@types/node), all on `Wanted`, none security-relevant |
| Secret/env audit | tracked-files + env-key scan | `.env*` ignored (`.env.example` committed only); every env key used in code is documented in `.env.example`; no secrets in tracked files or commit history |
| Seed reset drill | delete `dev.db` → `npm run db:setup` → `npm run db:check` | migrations applied, seed re-ran, DB restored to categories=10 products=20 users=1 (admin) |
| Production smoke test (prod server, port 3128) | live `next start` | key public routes 200; signed-out `/account`/`/admin` redirect to login; admin login → `/admin` 200; security headers present (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, no `X-Powered-By`) |

### 16l.1 Phase 12 as-built (deliverables)

- **`README.md`** updated: real current status (all 12 phases), accurate setup/run instructions, seed + reset procedure, full command table, pointer to `docs/DEPLOYMENT.md`. Existing useful docs (stack, prerequisites, env table) preserved.
- **`docs/DEPLOYMENT.md`** (new): production requirements, environment-variable mapping, Vercel considerations, SQLite serverless limitations, SQLite→PostgreSQL migration guidance (provider/datasource + driver adapter + migration steps, guidance only — no migration performed), production build/start expectations, production secrets guidance.
- **`docs/PROJECT_ARCHITECTURE.md`** updated: status header now reflects all 12 phases complete; Phase 11 verification/handoff sections added (§16k, §18k); this Phase 12 record added; all earlier phase history preserved.
- **Final architecture-vs-implementation check:** app structure (§6.1), schema (§7), security design (§9/§13), and roadmap phases all match the implementation; no gaps found.

## 18l. Phase 12 handoff

Phase 12 completeness checklist:

- [x] Dependency audit: `npm audit` → 0 vulnerabilities; outdated dev-tool majors documented, none blocking
- [x] Secret/env audit: `.env` ignored + `.env.example` committed; all runtime env keys documented; no secrets in history
- [x] Seed reset: documented procedure exercised successfully (delete `dev.db` → `db:setup` → `db:check`)
- [x] README: current status, accurate setup/run instructions, seed/reset procedure, commands, deployment pointer
- [x] Deployment notes: `docs/DEPLOYMENT.md` (Vercel, SQLite limitations, SQLite→Postgres guidance, secrets)
- [x] Final architecture-vs-implementation check: docs match implementation
- [x] Verification: `npm run lint` / `typecheck` / `test` (211) / `db:check` / `build` / `npm audit` all pass + live production smoke test (routes, auth/admin routing, security headers)
- [x] No feature, schema, or security changes; project remains on SQLite with no new dependencies
- [x] Docs updated (§16l, §18l)