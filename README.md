# APIHub

A browsable catalog of the 21 Datavane APIs shipped in `apis.json`. It lists, searches, sorts,
creates, edits and deletes APIs, and opens any API to show its endpoints and details.

Built with **Next.js (App Router) + React + TypeScript**, **SCSS Modules + CSS custom properties**,
**PostgreSQL + Prisma**, **Zod**, **Vitest + Playwright** and **GitHub Actions**.

![APIHub catalog](docs/catalog.png)

Screenshots of the API detail page and the editor are in `docs/` (`catalog-dark.png` shows the
`prefers-color-scheme` theme).

---

## 1. Quick start

```bash
npm install
npm run setup      # .env + docker compose Postgres + migrate + seed + test database
npm run dev        # http://localhost:3000
```

`npm run setup` is idempotent and prints every command it runs, so it is easy to narrate live.
If you prefer to do it by hand:

```bash
cp .env.example .env
docker compose up -d --wait postgres
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Requirements: Node 20.9+, Docker (or any reachable PostgreSQL 14+).

---

## 2. Database recommendation

**Use PostgreSQL 16, run by Docker Compose, exactly as implemented.** It is in the requested stack,
and for this app it is the option with the best ratio of realism to risk:

| Option                             | Demo risk                                                                                              | What it demonstrates                                                                                                              | Verdict                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL 16 (Docker Compose)** | Low — one `docker compose up -d --wait`; the container is disposable and the healthcheck gates the app | Migrations, enum + FK cascade, `ILIKE` search, `ORDER BY` on a relation count, `GROUP BY` categories, a real CI service container | **Chosen.** Nothing here is hand-waved; a panel can run the same SQL.                                                      |
| SQLite (`file:./dev.db`)           | Lowest — no Docker, no ports, DB file is a single artefact                                             | Same Prisma API; portable                                                                                                         | Good fallback if Docker is unavailable on the presentation machine. Switch is a 3-line change (§2.1).                      |
| In-memory / `apis.json` on disk    | Lowest, but wipes on restart                                                                           | Nothing about persistence or SQL                                                                                                  | Useful only for a throwaway prototype; would weaken a full-stack interview.                                                |
| MongoDB / document store           | Medium — second engine to justify                                                                      | Flexible endpoint arrays                                                                                                          | No advantage: the data is relational (API → endpoints) and the requirements are search/sort/paginate, which SQL does well. |

Why not "just read the JSON file"? Because the brief asks for create/edit/delete plus server-side
search and sorting. A file-backed store forces hand-rolled filtering, locking and atomic writes —
more code, more assumptions, and nothing a reviewer wants to see defended. Postgres gives the same
behaviour in ~120 lines of service code, and Prisma keeps the schema explicit.

**Cost of this choice:** Docker must be running for the demo, and the host port is `5434` (not 5432)
because macOS already had a native PostgreSQL bound to 5432. Both are documented, and both are
reversible in one line.

### 2.1 Switching to SQLite (fallback, no Docker)

```bash
# prisma/schema.prisma → datasource db { provider = "sqlite" } and DATABASE_URL="file:./dev.db"
# src/server/catalog.ts → drop `mode: 'insensitive'` (SQLite LIKE is case-insensitive for ASCII)
rm -rf prisma/migrations && npx prisma migrate dev --name init && npx prisma db seed
```

Everything else (REST layer, Zod, UI, unit and E2E tests) is unchanged. That is the main argument
for Prisma here: the database choice stays a configuration detail until real scale demands otherwise.

---

## 3. How the brief maps to the code

| Requirement            | Where it lives                                                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. List the APIs       | `src/app/page.tsx` (server component) → `listApis()` in `src/server/catalog.ts`                                                                      |
| 2. Add / edit / delete | `POST&#124;PATCH&#124;DELETE /api/apis[/:id]` → `src/server/catalog.ts`; UI in `src/components/api-form.tsx`, `src/components/delete-api-button.tsx` |
| 3. Sort the list       | Server-side: `?sort=` → `src/lib/sort.ts` → `toPrismaOrderBy()` (relation-count sorting included)                                                    |
| 4. Search the list     | Server-side: `?q=` → Prisma `OR` across name, description, category, endpoint path and endpoint summary                                              |
| 5. Open an API         | `src/app/apis/[id]/page.tsx` — details, methods, endpoint table, raw JSON at `/api/apis/:id`                                                         |
| Frontend: React + TS   | App Router pages, `strict` TypeScript, `noUncheckedIndexedAccess`                                                                                    |
| Backend: Node REST API | Route handlers under `src/app/api/**`; the browser calls them for every mutation                                                                     |
| Data from `apis.json`  | `prisma/seed.ts` reads and Zod-validates the fixture, then upserts it                                                                                |
| Tests                  | 49 unit, 20 integration (real Postgres), 16 Playwright E2E                                                                                           |
| GitHub Actions         | `.github/workflows/ci.yml` — lint/typecheck/unit, integration, E2E                                                                                   |

---

## 4. Architecture

```
Browser
  │
  ├─ GET  /                       → Server Component ─┐
  ├─ GET  /apis/:id               → Server Component ─┤   src/server/catalog.ts
  ├─ GET  /apis/new | :id/edit    → Server Component ─┤   (the only Prisma consumer)
  │                                                   │
  └─ fetch POST/PATCH/DELETE      → /api/apis[/:id] ──┘
        (client components)          Zod → service → Prisma → PostgreSQL
```

**One service layer, two entry points.** Reads are served by Server Components calling
`src/server/catalog.ts` directly: no internal HTTP hop, one query per concern, and the list is
rendered as HTML with the filters living in the URL (`/?q=job&category=Compute&sort=name-asc&page=2`).
Mutations go through the REST API from client components and then `router.refresh()` re-renders the
server tree, so the UI can never drift from the database.

Why both? Because the brief asks for a REST API the frontend calls, and because a catalog UI that
renders server-side is faster and shareable — but a form that never touches a REST endpoint would be
a weaker demonstration. Reads use the same functions the REST `GET` handlers use, so there is no
duplicated logic to keep in sync.

Directory map:

```
apis.json                     provided fixture (single source of seed data)
prisma/schema.prisma          Api + Endpoint models, HttpMethod enum, indexes, cascade
prisma/seed.ts                Zod-validated, idempotent seed
src/lib/                      framework-free: schemas, list params, sort, slug, types, format
src/server/                   db client, catalog service, error types, HTTP envelope, orderBy
src/app/api/                  REST handlers (apis, apis/:id, categories, health)
src/app/                      pages: catalog, detail, create, edit, error/404/loading
src/components/               UI + SCSS modules (table, toolbar, chips, form, dialogs…)
src/styles/_mixins.scss       focus ring, card, sr-only, clamp
src/app/globals.scss          design tokens as CSS custom properties + light/dark themes
tests/{unit,integration,e2e}  three layers, no overlap by accident
```

---

## 5. Data model

```prisma
model Api {
  id          String     @id        // slug, e.g. "job-execution" → /apis/job-execution
  name        String     @unique
  category    String
  description String
  internal    Boolean    @default(false)
  endpoints   Endpoint[]
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
  @@index([category]) @@index([name])
}

model Endpoint {
  id      String     @id @default(cuid())
  apiId   String
  method  HttpMethod
  path    String
  summary String
  api     Api        @relation(fields: [apiId], references: [id], onDelete: Cascade)
  @@unique([apiId, method, path])
  @@index([apiId])
}
```

- **Endpoints are rows, not JSON.** Search can match an endpoint path in SQL, endpoint counts are
  computed by the database (`_count`), and the schema can reject a duplicate method+path pair.
- **The slug is the primary key.** The fixture already provides slugs, and it makes detail URLs
  readable without a secondary lookup. New APIs derive their id from the name (`slugify`), with a
  numeric suffix on collision.
- **`onDelete: Cascade`** makes `DELETE` a single statement; a test asserts endpoints are removed.
- **`name` is unique** so the catalog cannot contain two "Scheduler" entries; conflicts return `409`.

---

## 6. REST API

Base path `/api`. Every response is `{ data: … }` or `{ error: { code, message, details? } }`.

| Method   | Path              | Notes                                                                   |
| -------- | ----------------- | ----------------------------------------------------------------------- |
| `GET`    | `/api/apis`       | `?q=&category=&internal=all\|true\|false&sort=&page=&pageSize=`         |
| `POST`   | `/api/apis`       | body: `{ name, category, description, internal?, endpoints[] }` → `201` |
| `GET`    | `/api/apis/:id`   | `200` or `404`                                                          |
| `PATCH`  | `/api/apis/:id`   | partial; sending `endpoints` replaces the whole list                    |
| `DELETE` | `/api/apis/:id`   | `204` (cascades to endpoints)                                           |
| `GET`    | `/api/categories` | `[{ category, count }]`, alphabetical                                   |
| `GET`    | `/api/health`     | `{ status, database, timestamp }`; `503` when Postgres is down          |

Sort keys: `name-asc`, `name-desc`, `category-asc`, `category-desc`, `endpoints-desc`,
`endpoints-asc`, `updated-desc`, `updated-asc`. Unknown values fall back to `name-asc` — a stale
bookmark should never 400.

Status codes: `200` ok, `201` created, `204` deleted, `400` malformed JSON, `404` unknown id,
`409` duplicate name, `422` validation (with `details[].field`), `500` unexpected.

```bash
curl 'http://localhost:3000/api/apis?q=job&sort=endpoints-desc&pageSize=5'
curl -X POST http://localhost:3000/api/apis -H 'content-type: application/json' -d '{
  "name": "Payments", "category": "Commerce",
  "description": "Create, capture and refund payments.",
  "endpoints": [{ "method": "POST", "path": "/payments", "summary": "Create a payment" }]
}'
curl -X PATCH http://localhost:3000/api/apis/payments -H 'content-type: application/json' \
  -d '{ "internal": true }'
curl -i -X DELETE http://localhost:3000/api/apis/payments
```

---

## 7. Validation

`src/lib/schemas/api.ts` is the single source of truth, used by the browser form, the REST layer and
the seed script. Rules: name 2–80, category 2–40, description 10–280, path must start with `/` and
contain no spaces (placeholders and `/users/@me` allowed), 1–50 endpoints, no duplicate
`METHOD path` pairs, `internal` defaults to `false`, PATCH rejects an empty body.

The form validates before submitting _and_ the server validates again — not because the client is
wrong, but because the REST API is public to any consumer. A `422` returns
`details: [{ field: 'endpoints.2.path', message }]`, and the form maps those field paths straight
onto the matching inputs, so client- and server-side errors look identical.

The same schema validates `apis.json` at seed time: if someone hand-edits the fixture into an
invalid shape, seeding fails loudly instead of writing half-valid rows. (It caught a real issue:
`/users/@me` was initially rejected by the path pattern.)

---

## 8. Testing

| Layer                             | Command                    | Count | What it protects                                                                                                                                                                                     |
| --------------------------------- | -------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (`tests/unit`)               | `npm test`                 | 49    | URL contract (`?q=&sort=&page=`), Zod rules, sort→`orderBy` mapping, HTTP error envelope, `requestJson`, slug/format helpers. No database, ~0.4 s.                                                   |
| Integration (`tests/integration`) | `npm run test:integration` | 20    | The real REST handlers against real PostgreSQL: 201/409/422/404/204 paths, search across four fields, filters, pagination, relation-count sorting, endpoint replacement, FK cascade, malformed JSON. |
| E2E (`tests/e2e`)                 | `npm run test:e2e`         | 16    | A reviewer's script: list totals, debounced search, sort, chips, visibility filter, pagination, detail view, 404 page, and a full create → edit → delete round trip (cleaned up afterwards).         |

Trade-off: the UI is covered by E2E rather than component tests. A component test for a
server-rendered table would mostly re-assert markup, and the same behaviour is already covered
end-to-end in a browser. The layers that _can_ break silently — the URL contract, validation and the
SQL translation — are unit-tested instead.

Integration tests use a separate database (`apihub_test`) so they can truncate without touching the
development data; `global-setup.ts` applies migrations and `setup-env.ts` repoints `DATABASE_URL`
before any route module loads.

---

## 9. CI

`.github/workflows/ci.yml`, three parallel jobs on every push and pull request:

1. **quality** — `npm ci`, `prisma generate`, ESLint (`--max-warnings 0`), `tsc --noEmit`, unit tests.
2. **integration** — Postgres 16 service container, creates `apihub_test`, runs the integration suite.
3. **e2e** — Postgres 16 service container, `migrate deploy` + seed, installs Chromium, builds and
   starts Next.js on port 3100, runs Playwright (report uploaded on failure).

`npm` lockfile caching comes from `actions/setup-node`, and `concurrency` cancels superseded runs.

---

## 10. Assumptions and trade-offs

1. **`apis.json` is a seed, not a live data source.** The database is the runtime source of truth, so
   the fixture is imported once. Trade-off: editing the JSON does not change the running app until
   `npm run db:reset`. Alternative (read the file on every request) would have made create/edit/delete
   impossible to implement honestly.
2. **"About 20 APIs" is 21 records / 117 endpoints / 6 categories.** The brief says the full list is in
   the file, so the file wins; the UI shows live totals rather than a hard-coded number.
3. **`Api.id` is a slug and is not editable.** Readable URLs, no lookup table. Trade-off: renaming an
   API leaves its URL unchanged — deliberate, because otherwise every rename breaks a shared link.
   Names are unique, so rename collisions return `409`.
4. **Endpoints live in their own table.** Trade-off: two models and a cascade instead of a JSON column;
   in exchange, search and counting happen in SQL and duplicates are rejected by the database.
5. **Search and sorting are server-side.** The URL is the state: shareable, bookmarkable, refresh-safe,
   and the chips/pagination work without JavaScript. Trade-off: typing costs a round-trip (mitigated
   with a 300 ms debounce and a visible "Updating results…" state) and there is no fuzzy/relevance
   ranking — it is a plain case-insensitive `contains`.
6. **`internal` is a visibility flag, not access control.** There is no authentication in scope.
   Trade-off: anyone who can reach the app can mutate the catalog. In a real deployment this needs
   auth, per-role authorization and an audit trail; the "Health"-style internal APIs suggest the
   platform already has those primitives.
7. **PATCH with `endpoints` replaces the whole list.** This matches the editor, which always submits
   every row. Trade-off: no per-endpoint concurrency control — last write wins. A real API would add
   `PUT /apis/:id/endpoints` or an ETag/`If-Match`.
8. **No optimistic UI.** After a mutation the component calls `router.refresh()` and waits for the
   server render. Trade-off: tens of milliseconds of extra latency in exchange for never showing a
   state the database does not have.
9. **Categories are free text with suggestions** (a `<datalist>` seeded from existing values) rather
   than a lookup table. Trade-off: "Compute" and "compute" would be two categories; the filter is
   case-insensitive to soften that. A lookup table plus an admin screen is the next step if the
   catalog grows.
10. **Pagination defaults to 10 rows, capped at 50.** `pageSize` is part of the URL contract so a
    reviewer can ask for `?pageSize=50` live; the UI exposes only 10 for a calm demo.
11. **No endpoint pagination on the detail page.** The largest API has 10 endpoints; a second
    paginator there would add noise without protecting anything.
12. **Docker publishes PostgreSQL on host port `5434`, not `5432`.** This machine already runs a
    native PostgreSQL on 5432, and Docker's port mapping is shadowed by it. Change the port in
    `docker-compose.yml` + `.env` to taste; CI uses 5432 inside its own runner.
13. **`package.json#prisma.seed` is used to register the seed command.** It is deprecated in Prisma 7
    in favour of `prisma.config.ts`. Acceptable on Prisma 6; noted as a follow-up.
14. **Theme follows the OS** (`prefers-color-scheme`) with no manual toggle. Trade-off: no in-app
    switch, but zero theme state to hydrate and both palettes are one token block.
15. **No i18n, no analytics, no feature flags.** Out of scope for a 20-minute demo; all three would
    change the file layout more than the behaviour.
16. **Dates are sent as UTC ISO strings and rendered in UTC.** Trade-off: a user in another timezone
    sees server time — acceptable for "last updated", and it removes a class of hydration mismatch.
17. **The API returns one error envelope, not RFC 7807** (`application/problem+json`). One predictable
    shape is easier for the form to consume; the field names are close enough to switch later.
18. **The seed staggers `updatedAt` deterministically** (one hour per fixture record), because
    `apis.json` has no timestamps. Trade-off: timestamps are synthetic, but the "Recently updated"
    sort is meaningful and every re-seed is reproducible instead of "everything changed now".
19. **No root `loading.tsx` skeleton.** It would flush the shell before the page resolves, which
    turns a real `404` into a `200` with a not-found body. Correct status codes win over a skeleton;
    the list still renders on the server in one round-trip.

### About AI assistance

AI tooling was used to scaffold this project. Everything is deliberately small and commented in the
same voice: `src/lib/schemas/api.ts`, `src/lib/list-params.ts`, `src/server/catalog.ts` and
`tests/integration/catalog-api.test.ts` are the files to read closely — they contain every decision
I would be asked to defend, and the tests prove the behaviour those comments describe.

---

## 11. Scripts

| Script                                         | What it does                                           |
| ---------------------------------------------- | ------------------------------------------------------ |
| `npm run setup`                                | env file → Postgres → migrate → seed → test database   |
| `npm run dev` / `build` / `start`              | Next.js dev / production build / serve                 |
| `npm run lint` / `typecheck` / `format:check`  | ESLint (`--max-warnings 0`), `tsc --noEmit`, Prettier  |
| `npm test`                                     | Unit tests (no database)                               |
| `npm run test:integration`                     | REST + Prisma against `apihub_test`                    |
| `npm run test:e2e`                             | Playwright against a self-started Next.js on port 3100 |
| `npm run db:up` / `db:down`                    | Start / stop the Postgres container                    |
| `npm run db:migrate` / `db:deploy` / `db:seed` | Prisma migrate (dev) / deploy / seed                   |
| `npm run db:reset`                             | Drop, migrate and re-seed the catalog                  |
| `npm run db:studio`                            | Prisma Studio                                          |

---

## 12. Troubleshooting

| Symptom                       | Fix                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| `Can't reach database server` | `npm run db:up`; check `DATABASE_URL` port matches the compose mapping (`5434`).           |
| Port 5434 already allocated   | Change the host port in `docker-compose.yml` and `.env`.                                   |
| `P1010: denied access`        | Something else is bound to the port (often a native PostgreSQL on 5432) — align the ports. |
| E2E cannot start the server   | `npm run dev` is probably already running on 3100; Playwright reuses it locally.           |
| Data looks stale              | `npm run db:reset` to reload `apis.json`.                                                  |

---

## 13. Next steps

Authentication and per-role authorization (the `internal` flag is the natural first rule), per-endpoint
CRUD (`PUT /apis/:id/endpoints`), OpenAPI import so the catalog is generated rather than entered, a
category lookup table with an admin screen, `If-Match`/ETag for concurrent edits, an audit log for
mutations, keyset pagination once the catalog outgrows `OFFSET`, and response caching/`revalidateTag`
for the list page if the data stops changing every minute.

---

## 14. Demo notes

`docs/PRESENTATION.md` contains a 15–20 minute walkthrough script, the questions I expect from the
panel with answers, and three small changes that are easy to make live.
