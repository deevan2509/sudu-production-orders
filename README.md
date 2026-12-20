# SuDu ERP · Production Order Dashboard

A production-order module for an ERP/MES platform. Manufacturing managers can **list, create and progress production orders**, which are ranked by an explainable **priority score**.

**Live demo:** https://sudu-production-orders.deevanesh2509.workers.dev
**Demo login:** `manager` / `sudu-demo`

| Layer | Choice |
|---|---|
| Frontend | Vue 3 (Composition API, `<script setup>`), Pinia, TypeScript, Vite |
| Backend | Node.js, Hono (Express-style router), TypeScript, zod validation, JWT auth |
| Database | SQLite: `node:sqlite` locally, Cloudflare D1 (managed SQLite) in production |
| Tests | Vitest + Hono's in-process request API (backend), Vitest + Vue Test Utils (frontend) |
| Hosting | One Cloudflare Worker serving the API and the built dashboard, with D1 behind it |

---

## Contents

1. [Running it locally](#running-it-locally)
2. [Features](#features)
3. [API](#api)
4. [Architecture](#architecture)
5. [Technical choices](#technical-choices)
6. [Testing strategy](#testing-strategy)
7. [Scalability](#scalability)
8. [Path to microservices](#path-to-microservices)
9. [Assumptions](#assumptions)
10. [Deployment](#deployment)
11. [For non-technical stakeholders](#for-non-technical-stakeholders)
12. [AI Usage Log](#ai-usage-log)

---

## Running it locally

**Requirements:** Node.js **22.13 or newer**, which includes the built-in `node:sqlite` module, so there are no native add-ons to compile. Tested on Node 24.

```bash
git clone https://github.com/deevan2509/sudu-production-orders.git
cd sudu-production-orders
npm install
npm run dev
```

- Dashboard: http://localhost:5173 (Vite proxies `/api` to the API)
- API: http://localhost:8787
- Sign in with `manager` / `sudu-demo`.

On first start the API creates `server/data/orders.db`, applies the migrations in `server/migrations/` and seeds **60 demo orders** spread around today's date. Delete that file to reset.

| Command (repo root) | What it does |
|---|---|
| `npm run dev` | API (watch mode) and dashboard together |
| `npm test` | All backend and frontend tests |
| `npm run typecheck` | `tsc` / `vue-tsc` across the shared, server and client packages |
| `npm run build` | Production build of the dashboard into `client/dist` |
| `npm run deploy` | Build, then deploy to Cloudflare (see [Deployment](#deployment)) |

Optional environment variables for the local API: `PORT` (8787), `DB_FILE`, `JWT_SECRET` (a dev-only default is used if unset), `DEMO_USERNAME`, `DEMO_PASSWORD`, `CORS_ORIGIN`.

---

## Features

**Required**

- **Order list** with Order ID, Product Name, Quantity, Status and Due Date. Sorted by due date, with "Load more" cursor paging.
- **Create order** form: product name, numeric quantity and a date picker. It uses the *same* validation rules as the API, so the user sees errors before a round trip, and server-side errors are mapped back onto the right field.
- **Status updates:** *Start* (Pending → In Progress), *Pause* (In Progress → Pending) and *Complete* (In Progress → Completed). The buttons come from the shared lifecycle, so the UI never offers a move the API would refuse. Updates are **optimistic**: the badge changes at once and rolls back with an error toast if the server rejects the change.
- **Pinia** stores for orders, auth and notifications.
- **Responsive:** two columns on wide screens; the form moves above the table below 1200px; each row becomes a card below 760px.
- **Accessible:**
  - a real `<table>` with a caption, `scope`d headers and `aria-sort`
  - labelled inputs, errors linked through `aria-describedby` / `aria-invalid`, and focus moved to the first invalid field
  - `aria-pressed` filter chips, polite/assertive live regions for toasts, and a skip link
  - visible focus rings, labels on every status badge (colour is never the only signal), `prefers-reduced-motion` respected, and AA contrast
  - everything works by keyboard

**Optional extras (all three done)**

- **JWT authentication** (HS256, 8-hour token) on every `/api/orders` route.
- **AI-style priority score** (0–100 plus a High / Medium / Low level) from due date and quantity. See [the scoring model](#priority-score).
- **Deployed** to Cloudflare Workers + D1.

**Extras**

- **"Open" default view** (Pending + In Progress): managers see what needs action, not last month's completed work.
- Status filter chips and a client-side priority sort over the loaded rows.
- **Compare-and-set status updates:** two managers can't accidentally push one order through an invalid sequence.

---

## API

All responses are JSON. Errors always look like this:

```json
{ "error": { "code": "validation_error", "message": "Request validation failed",
             "details": { "quantity": "Quantity must be greater than 0" } } }
```

| Method & path | Auth | Purpose | Success | Errors |
|---|---|---|---|---|
| `POST /api/auth/login` | – | `{ username, password }` → `{ token, expiresAt, user }` | 200 | 400, 401 |
| `GET /api/orders` | Bearer | List orders. Query: `status` (one or comma-separated: `pending,in_progress`), `limit` (1–100, default 20), `cursor` | 200 `{ data, nextCursor }` | 400, 401 |
| `POST /api/orders` | Bearer | `{ productName, quantity, dueDate }` | **201** + `Location` header | 400, 401, 413, 415 |
| `PATCH /api/orders/:id` | Bearer | `{ status }` | 200 | 400, 401, **404**, **409** |
| `GET /api/health` | – | Liveness probe | 200 | – |

**Validation rules** (`shared/src/schemas.ts`, used by both the API and the form):

- `productName` is trimmed, 1–120 characters.
- `quantity` is a JSON **number**, a positive integer of at most 1,000,000. The string `"10"` is rejected: no silent type coercion.
- `dueDate` is a real calendar date in `YYYY-MM-DD` form (`2027-02-30` is rejected) and not in the past.
- Every invalid field is reported at once, not just the first one.

**Status lifecycle** (`shared/src/status.ts`):

```
Pending  ⇄  In Progress  →  Completed (final)
```

An invalid move (for example Pending → Completed, or reopening a Completed order) returns **409 `invalid_status_transition`**. If another user changed the order between your read and your write, the API returns **409 `concurrent_update`** rather than overwriting their change.

### Priority score

`server/src/domain/priority.ts` is a pure function, so it is easy to test and to replace with a trained model later.

```
urgency = 1                               if due today or overdue
        = max(0, 1 − daysLeft / 30)       otherwise
volume  = min(1, log10(quantity) / log10(10 000))
score   = round(100 × (0.65 × urgency + 0.35 × volume))      completed orders → 0
level   = High ≥ 70 · Medium ≥ 40 · Low
```

- **Urgency outweighs volume,** because a late order costs more than a large one.
- **Volume uses a log scale,** so 10 → 100 units matters as much as 1,000 → 10,000.
- **Computed at read time** rather than stored, because it changes every day as due dates approach. See [Scalability](#scalability) for how this changes at volume.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Vue 3 components] --> Store[Pinia stores]
    Store --> Http[api/http.ts<br/>fetch + JWT + ApiError]
  end

  Http -- "HTTPS /api/*" --> Router

  subgraph "API (same code on Node and on Workers)"
    Router[Hono routes<br/>parse + validate] --> MW[auth middleware<br/>error handler]
    MW --> Service[OrderService<br/>lifecycle, priority, paging]
    Service --> Repo[OrderRepository<br/>SQL only]
    Repo --> Port[(SqlDatabase port)]
  end

  Port --> NodeSQL[node:sqlite<br/>local + tests]
  Port --> D1[Cloudflare D1<br/>production]

  Shared[[shared package<br/>zod schemas · status rules · types]] -.-> UI
  Shared -.-> Router
```

```
shared/   @sudu/shared: zod schemas, status lifecycle, DTO types (used by both sides)
server/
  migrations/         SQL migrations (same files for local SQLite and D1)
  src/app.ts          createApp(deps): HTTP wiring, error handling, security headers
  src/routes/         HTTP layer only: parse → call service → shape response
  src/services/       business rules (no HTTP, no SQL)
  src/repositories/   SQL only (no business rules)
  src/domain/         pure logic: priority score, pagination cursor
  src/db/             SqlDatabase port + node:sqlite and D1 adapters, migrations, seed
  src/node.ts         local entry point     src/worker.ts   Cloudflare entry point
  test/               API, auth and domain tests
client/
  src/api/            typed HTTP client
  src/stores/         Pinia: orders, auth, toasts
  src/components/     OrderForm, OrderTable, StatusActions, StatusBadge, PriorityPill, …
```

**How the layers depend on each other:**

- Dependencies point inward: routes → service → repository → `SqlDatabase` interface.
- `createApp` receives its dependencies instead of importing them, so tests, the Node server and the Worker build the same app with a different database.
- The runtime entry points are about 30 lines each.

---

## Technical choices

| Decision | Why | Trade-off |
|---|---|---|
| **TypeScript everywhere + a `shared` package** | One definition of "valid order" and of the status lifecycle, used by API and UI. A change to the contract breaks the build on both sides instead of failing at runtime. | A small amount of monorepo setup (npm workspaces). |
| **Vue 3 + Pinia** (not Vue 2 / Vuex) | Vue 2 is end-of-life. Pinia is the official store, typed without boilerplate. Setup-style stores read like composables. | – |
| **Hono instead of Express** | The brief recommends Express. I chose Hono, which has an Express-style router, because the API must run on **both** Node and Cloudflare Workers: Express depends on Node's `http` module. Hono runs on Web-standard `Request`/`Response`, so the same `app` runs on Node, Workers, Deno or Bun, and tests call `app.request()` in-process without opening a port. | Smaller ecosystem than Express. The middleware we need (CORS, body limit, secure headers, JWT) is built in. |
| **zod** for validation | Declarative schemas that also produce the TypeScript types, and they run in the browser. | Adds about 15 KB gzipped to the client bundle. |
| **SQLite** (`node:sqlite` locally, **D1** in production) | As the brief recommends. No database server to install, and D1 is managed SQLite, so **the same SQL and migration files** run in both places. `node:sqlite` is built into Node, so there are no native add-ons to compile. | Single-writer database. Fine for one plant's order volume; the swap to PostgreSQL is described below. |
| **Repository behind a `SqlDatabase` port** | Business logic never sees a driver. Moving to PostgreSQL means one new adapter plus SQL dialect tweaks in one file. | One extra layer of indirection. |
| **Keyset (cursor) pagination** | Page 1,000 costs the same as page 1, and inserts while paging don't shift or duplicate rows. Offset paging degrades on both counts. | No "jump to page N". For an operations list sorted by due date, that isn't needed. |
| **JWT (HS256) + sessionStorage** | Stateless, so any API instance can verify a token without a session store. sessionStorage ends the login with the browser tab, which suits shared shop-floor PCs. | Tokens can't be revoked before expiry (8 hours); the production fix is short-lived tokens plus refresh, or SSO. |
| **One Worker for UI + API** | Same origin: no CORS and one deploy. Static files are served from Cloudflare's edge cache and never touch the API code. | UI and API deploy together. They could be split later if needed. |

---

## Testing strategy

**40 automated tests (34 backend + 6 frontend), all passing.** Run them with `npm test`.

**Pyramid, weighted towards the API contract.** The API is the system's real boundary (the UI, integrations and future services all depend on it), so most tests are in-process HTTP tests. They go through routing, auth, validation, service, repository and a real SQLite database (in-memory, fresh per test), with no mocks of our own code. They are fast (under 1 second) and catch wiring bugs that mocked unit tests miss.

| Suite | What it proves |
|---|---|
| `server/test/orders.api.test.ts` | **Creation** (201, trimming, persistence, `Location`). **Validation** (9 bad-input cases, all errors reported at once, malformed JSON, wrong content type). **Listing** (due-date order, id tie-break, cursor paging to the last page, single and multi-status filters, bad query parameters). **Status updates** (full lifecycle, 409 on an illegal move, 404, 400). |
| `server/test/auth.test.ts` | 401 without a token, a **tampered token** is rejected, wrong credentials give a generic message, a valid token works. |
| `server/test/domain.test.ts` | Pure unit tests: priority (urgency vs volume ordering, overdue cap, completed = 0, level thresholds), the lifecycle table, and cursor round-trip and tamper rejection. |
| `client/.../OrderTable.spec.ts` | Renders every required column. **Only lifecycle-valid buttons appear** and they emit the right status. Buttons are disabled while an update is in flight. Priority sort and `aria-sort`. |
| `client/.../OrderForm.spec.ts` | Invalid input shows field errors, sets `aria-invalid` / `aria-describedby` and **never calls the API**. Valid input is submitted through the store. |

**Deliberately not covered yet (next steps):**

- End-to-end browser tests (Playwright) of login → create → status change against the built Worker (`wrangler dev`).
- Contract tests for the D1 adapter specifically. Today it is covered by a scripted smoke test against the live deployment: health, 401 without a token, login, filtered list, validation errors, create (201 + `Location`), a status change, and SPA deep links.
- Load tests (k6) on the list endpoint.

The local run was also checked by hand in a browser at desktop and mobile widths:

- validation errors, creating an order, Start → Complete, priority sort and the card layout
- no console errors

---

## Scalability

**What already scales:**

- **Indexed keyset pagination.** `(due_date, id)` and `(status, due_date, id)` indexes mean every list query is an index range scan with a fixed `LIMIT`. It stays fast at hundreds of thousands of rows, and the API never returns an unbounded list (`limit` is capped at 100).
- **Stateless API.** JWT auth, no in-memory session and no sticky state, so it scales horizontally. On Workers this is automatic: the code runs in every Cloudflare location and scales per request. On Node you would run N instances behind a load balancer.
- **Bounded inputs.** 16 KB body limit, string length caps and quantity caps.
- **Race-safe writes.** Status updates are compare-and-set (`UPDATE … WHERE id = ? AND status = ?`), so correctness doesn't depend on there being a single server.
- **Static assets at the edge.** The dashboard is cached on Cloudflare's CDN and costs the API nothing.

**What I'd do next, in order, as load grows:**

1. **Move to PostgreSQL** (or D1 with read replication) once write concurrency or cross-plant reporting outgrows single-writer SQLite. This means a new `SqlDatabase` adapter, `$1` placeholders and `RETURNING` (which Postgres already supports). Then add read replicas for the list endpoint.
2. **Materialise the priority score.** Today it is computed per row at read time, which is cheap but can't be indexed, so priority sort is client-side over loaded rows. At scale, store `priority_score` in an indexed column and refresh it nightly with a Cron Trigger and on each write. Then `?sort=priority` becomes a keyset-paginated server sort.
3. **Caching.** Add short-TTL caching (Workers Cache API or Redis) on hot list queries, invalidated by order events, with `ETag`/`If-None-Match` for clients. Add a counts endpoint backed by a summary table rather than `COUNT(*)`.
4. **Protection:**
   - rate limiting on `/api/auth/login` and per user
   - idempotency keys on `POST /api/orders`, so a retried request never creates a duplicate order
   - optimistic-concurrency `version` / `If-Match` on updates
5. **Observability:** structured logs with request IDs (Workers observability is already enabled), latency and error-rate SLOs, and alerting.
6. **Real-time updates** for many simultaneous managers: push changes over WebSockets or SSE (Durable Objects on Cloudflare) instead of refetching.

---

## Path to microservices

The code is already split along the seams a service split would use. `OrderService` knows nothing about HTTP or SQL, and the UI talks only to `/api/orders`.

```mermaid
flowchart LR
  UI[Dashboard] --> GW[API gateway<br/>auth · rate limits · routing]
  GW --> OS[Order service<br/>owns orders DB]
  GW --> ID[Identity / SSO]
  OS -- OrderCreated / OrderStatusChanged --> BUS[(Event bus<br/>Queues / Kafka)]
  BUS --> MES[MES / shop-floor scheduling]
  BUS --> INV[Inventory & materials<br/>reserve stock on create]
  BUS --> AI[Priority / forecasting service<br/>ML model]
  BUS --> NOTIF[Notifications]
  AI -- PriorityUpdated --> OS
```

1. **Order service:** today's `server/` almost unchanged. It owns its database (no shared tables), and its API contract is the `shared` package, published as a versioned package or an OpenAPI spec.
2. **Events, not synchronous calls,** for cross-service work. Use a **transactional outbox** (write the order and an `outbox` row in the same transaction, and a relay publishes it) so no event is lost. Inventory reserves materials on `OrderCreated`; MES schedules work on `OrderStatusChanged`.
3. **An API gateway** handles authentication (validating company SSO/OIDC tokens), rate limiting and routing, so services only check claims.
4. **The priority service** replaces `computePriority` with a model trained on real lead times, machine capacity and customer SLAs. It publishes `PriorityUpdated`, and the order service stores the materialised score.
5. **Multi-tenancy:** a `tenant_id` on every row and in the token, which allows a database per tenant for large customers.

The split is deliberately **not** done now: one deployable unit with clean internal boundaries ("modular monolith") is cheaper to run and change until team size or load forces the split.

---

## Assumptions

- **Users and roles:** a single role, *manager*, who can view, create and update orders. The demo uses one seeded account; production would use the company's identity provider (SSO), with roles such as viewer, manager and admin.
- **Order ID** is an auto-increment integer, shown as `PO-00042`.
- **Status** values on the wire are `pending`, `in_progress` and `completed`; the UI shows "Pending", "In Progress" and "Completed".
- **"Update the status"** means following the lifecycle: Pending ⇄ In Progress, then In Progress → Completed. Completed is final, because reopening finished work is a separate process (a rework order). Editing other fields and deleting orders were out of scope.
- **Due dates** are calendar dates with no time zone (plants plan by day). "Not in the past" is checked against UTC with one day of tolerance, so a manager anywhere can always pick their own local "today".
- **Quantity** is whole units, from 1 to 1,000,000.
- **Concurrency:** if two people change the same order, the second gets a clear 409 rather than a silent overwrite.
- The seed data is demo data generated relative to the day it is loaded.

---

## Deployment

The live demo runs as **one Cloudflare Worker**:

- static assets: the built Vue app, served with SPA fallback
- `/api/*`: the Hono app
- a **D1** database bound as `DB`

To deploy your own copy:

```bash
npx wrangler login
npx wrangler d1 create sudu-orders            # copy the database_id into server/wrangler.jsonc
npm run db:migrate:remote -w server           # apply migrations/*.sql to D1
npm run db:seed:remote -w server              # optional: load 60 demo orders
npx wrangler secret put JWT_SECRET -c server/wrangler.jsonc   # any random string ≥ 32 chars
npm run deploy
```

To change the demo credentials in production, set `DEMO_USERNAME` / `DEMO_PASSWORD` as Worker secrets.

---

## For non-technical stakeholders

Every day, production managers spend time on work a system should do for them: chasing which orders are late, deciding what the floor should build next and updating spreadsheets when jobs start or finish. This dashboard is the first building block for taking that work away:

- **One shared list.** Every production order is in one place that everyone sees the same way.
- **Safe updates.** A job is moved from *Pending* to *In Progress* to *Completed* with one click, and the system won't allow mistakes such as closing a job that never started.
- **A ready-made work order.** The system scores every order by how urgent and how large it is, so the manager starts the day with a prioritised list instead of building one by hand.

Each of these replaces a routine decision or manual update with an automatic one, which is exactly how SuDu AI reaches its goal of automating 80% of routine operations. The next steps build on the same foundation:

- the priority score learns from real delivery history
- new orders automatically reserve materials and schedule machines
- managers spend their time only on the exceptions the system flags

---

## AI Usage Log

**Tool:** Claude Code (Anthropic, model Claude Opus 5.5), used as a coding agent with access to my terminal, files and a browser preview.

### How I worked with it

I ran this task the way a tech lead runs work with an engineer on the team:

- **I set the direction and owned the decisions.** I gave it the brief and asked for a plan before any code. I chose the stack, the platform and how it would be delivered.
- **The AI did the implementation:** it wrote the code, tests and documentation, ran the type checker and tests, checked the running app in a browser, deployed it and pushed it.
- **I reviewed its reasoning before accepting changes it proposed,** for example replacing Express with Hono. It explained each trade-off, and I accepted, adjusted or rejected them.
- **I kept control of anything sensitive.** The AI never handled passwords: I signed in to Cloudflare and GitHub myself. It asked before acting on my accounts, such as switching which Cloudflare account Wrangler used.

Being explicit about the split: **the code in this repository was written by the AI. The requirements, platform choices, approvals and final review are mine.**

### Interaction 1: planning

**Prompt (exact):**

> *[The full SuDu AI "Production Order Dashboard" pre-task brief, pasted verbatim. Omitted here because it is the task statement itself.]*
>
> give me the plan first

**Response (relevant output, condensed):**

> A plan with:
> - a monorepo of `server/` (Express + SQLite + tests) and `client/` (Vue 3 + Pinia)
> - TypeScript, with zod schemas shared by API and UI
> - a layered backend (routes → services → repositories) with one central error format
> - status changes as a state machine: Pending ↔ In Progress → Completed, invalid moves → 409
> - indexes and pagination for scale, a pure priority-score function, JWT with a demo manager account
> - accessible Vue components with optimistic updates
> - about 10–12 tests and a full README
>
> It ended with four questions for me: folder location, TypeScript or JavaScript, deployment target, and GitHub push.

**What I did with it:** I reviewed the plan against the brief's evaluation criteria and accepted the architecture. I answered the four questions. Those answers changed the design, as described below.

### Interaction 2: my decisions, then the build

**Prompt (exact, email redacted):**

> 1.Okay
> 2.Typescript
> 3.deploy on cloudfare. use [my-email] account
> 4.just commit and push to github when ready

**My decisions and why:**

| Decision | Reason |
|---|---|
| **TypeScript** over JavaScript | Type safety across API and UI, and it shows the code quality expected at senior level. |
| **Cloudflare** for hosting | A free tier that hosts the frontend, API and database together, with one deploy and a global edge network. |
| **Public GitHub repo, pushed by the agent** | As the brief requires. |

**What the AI built and reported back:**

- Because I chose Cloudflare, it proposed **Hono instead of Express** (Express can't run on Workers) and **Cloudflare D1 instead of a SQLite file**. It kept one codebase that runs locally on Node and in production on Cloudflare. I reviewed the reasoning and approved it. The trade-offs are in [Technical choices](#technical-choices).
- It checked its own work in a browser and fixed two issues:
  1. The list opened on old completed orders. It added an **"Open"** default filter.
  2. The layout was cramped at laptop widths. It made the form stack above the table.
- It found that Wrangler was signed in to a **different Cloudflare account** than the one I named, and asked before switching. I approved and did the Cloudflare sign-in myself.

**Output:** this repository and the live deployment. 40 automated tests pass, and a smoke test against the live site passed.

### Follow-up prompts

After delivery, I asked the agent:

- to explain its approach, its choices and what it would do with more time (summarised in this README)
- to restructure this log so it states clearly what I did and what the AI did

### What I'd keep doing with AI on a real team

- **Treat AI output as a pull request.** Read it, run the tests and the app, and be able to explain every part before merging.
- **Have the AI write down its decisions and trade-offs** (as in this README), so reviewers can challenge the reasoning, not just the code.
- **Keep humans in charge of accounts, secrets and production access.** Never paste secrets or customer data into prompts.
- **Be transparent about what the AI produced.** It is part of being able to trust the codebase.
