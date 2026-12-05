# APIHub — presentation notes

A 15–20 minute walkthrough, the questions I expect, and three changes that are easy to make live.

---

## Before the call (2 minutes)

```bash
docker compose up -d --wait postgres
npm run db:reset        # guarantees 21 APIs / 117 endpoints
npm run dev             # http://localhost:3000
```

Open, in this order:

1. the app at `/`
2. `README.md` (assumptions + database recommendation)
3. a terminal in the repo
4. `src/server/catalog.ts` and `src/lib/schemas/api.ts` in the editor
5. GitHub Actions run for the repo (green)

Have `npm run db:studio` ready in a second terminal if someone asks to see the rows.

---

## The 18-minute script

### 0:00 – 1:30 — What it is

> "APIHub is a catalog for the 21 Datavane APIs in `apis.json`. You can browse, search, sort,
> create, edit and delete APIs, and open one to see its endpoints. Next.js App Router + TypeScript on
> the front, Prisma + PostgreSQL behind a REST API, Zod for validation, Vitest + Playwright for tests,
> GitHub Actions for CI."

Repo link first, then the app. Do not read the README aloud.

### 1:30 – 6:00 — The five requirements, live

1. **List** — 21 APIs, 117 endpoints, 6 categories are computed by the database, not hard-coded.
2. **Search** — type `scheduler`: one row. Point at the URL: `?q=scheduler`. Note the 300 ms debounce
   and the "Updating results…" state. Then search `profiles` to show it also matches an _endpoint
   path_, not just the API name.
3. **Sort** — choose "Most endpoints": Reports (10) first. Point out that endpoint counts are sorted
   by PostgreSQL (`ORDER BY` on a relation count), not in JavaScript.
4. **Filter** — click the `Data` chip (4 APIs), then `Internal` (Audit Log, Configuration). Every
   filter is a URL parameter, so it is bookmarkable and works with JavaScript disabled (links are
   ordinary `<a>`).
5. **Pagination** — page 2 shows rows 11–20 of 21.
6. **Detail** — open Scheduler: category, visibility, methods used, 8 endpoints with placeholders
   highlighted, and a footnote that the same record is available as JSON at `/api/apis/scheduler`.

### 6:00 – 9:00 — Create, edit, delete

- `New API`: leave the form empty and submit → client-side Zod errors, no request.
- Fill it in, add two endpoints (show `+ Add endpoint`), submit → detail page. The id is derived from
  the name ("Payments" → `/apis/payments`).
- Show it in the list via search, then **Edit**: rename it, remove an endpoint, save.
- **Delete**: native `<dialog>` confirmation → back to the catalog with "API deleted".
- Optional flourish: `curl` the same operations against `/api/apis` to prove the UI is just a REST client.

### 9:00 – 13:00 — Code walk (four files, in this order)

1. `src/lib/schemas/api.ts` — one Zod schema used by the form, the REST layer and the seed. Show the
   duplicate-endpoint refinement and explain why "validate twice" is not paranoia.
2. `src/lib/list-params.ts` — the URL contract. Show `.catch(...)`: an invalid `?sort=` falls back
   instead of returning 422, because a stale bookmark should never break the page.
3. `src/server/catalog.ts` — the only Prisma consumer. Point at `buildWhere` (search across name,
   description, category, endpoint path and endpoint summary in one query), the `_count` ordering, and
   `createApi`'s slug + `P2002` → `409` mapping.
4. `src/app/page.tsx` + `src/components/catalog-toolbar.tsx` — reads are Server Components (no HTTP
   hop, HTML first paint); mutations are client components calling the REST API and then
   `router.refresh()`. Say the trade-off out loud: "one data layer, two entry points".

If time allows, open `src/app/globals.scss` for the token block and mention that dark mode is a
`prefers-color-scheme` block over the same variables.

### 13:00 – 16:00 — Data model, database choice, tests

- `prisma/schema.prisma`: two tables, an enum, a unique `(apiId, method, path)`, indexes on `name` and
  `category`, `onDelete: Cascade`. Explain why endpoints are rows, not a JSON column.
- Database recommendation (README §2): PostgreSQL via Compose is chosen for realism; SQLite is a
  3-line fallback if Docker is unavailable; JSON/in-memory is rejected because CRUD plus server-side
  search would become hand-rolled. Mention the honest cost: Docker must be running; host port is 5434
  on this machine.
- Tests: `npm test` (49 unit, no DB), `npm run test:integration` (20 against real Postgres), E2E
  (16 Playwright). Then CI: three jobs, Postgres service containers, report upload on failure.

### 16:00 – 18:00 — Assumptions and what I would do next

Pick the three strongest assumptions instead of reading the list:

1. Reads are server-rendered, writes go through REST (explain the trade-off).
2. The URL is the state — shareable, refresh-safe, no client cache to invalidate.
3. `internal` is a flag, not access control; auth is the obvious next step.

Then: "Next would be OpenAPI import, per-endpoint CRUD, auth with roles, and an audit log."

---

## Questions I expect

**Why Next.js for a "simple" app?**
It gives server rendering and routing with one toolchain, and the REST handlers live beside the pages.
The alternative — CRA + Express — would need two servers, a proxy and a CORS story for a 20-row catalog.

**Why Prisma rather than raw SQL / knex?**
The schema is the documentation: types, a migration per change, and `prisma migrate deploy` in CI.
The generated client also gives me `_count` ordering and `P2002` error codes for free. Cost: less control
over exotic queries and one more build step (`prisma generate`).

**Why is search server-side?**
The brief allows either; server-side keeps one source of truth (the database), makes the URL the state,
and avoids shipping the whole catalog to the browser. Cost: a round-trip per keystroke, so it is
debounced by 300 ms. For a few thousand rows I would consider client-side filtering with the list
already in memory.

**Is `contains` fast enough?**
For 21 rows, trivially. In production I would add a `pg_trgm` GIN index for `ILIKE '%term%'`, or move
to full-text search (`tsvector`). The query shape is unchanged.

**What happens if two people edit the same API?**
Last write wins. The fix is an `If-Match`/ETag check or a `version` column; the PATCH handler is the
single place that would change. I chose to keep PATCH simple and say so in the README.

**Why is `id` a slug instead of a UUID?**
The fixture provides slugs, detail URLs become readable, and there is no extra lookup. Renames keep
the id, so shared links do not break. New APIs get `slugify(name)` with a numeric suffix on collision.

**Why no authentication?**
Out of scope in the brief, and every hour spent on auth is an hour not spent on the catalog. The
`internal` flag models the concept; the real deployment needs sessions/roles plus an audit trail.

**CSRF?**
The REST endpoints accept JSON only; there is no cookie-based auth, so there is nothing for a
cross-site form post to hijack. Adding auth would mean adding CSRF protection at the same time.

**Why not react-query / Redux?**
The server is the cache: `router.refresh()` after a mutation. State that matters lives in the URL.
Adding a client cache would mean inventing invalidation rules for a list that changes rarely.

**How did you decide what to test?**
The cheap-to-break, expensive-to-notice paths: the URL contract, validation rules, the sort → SQL
mapping, the error envelope, and the REST status codes against a real database. The UI is covered by
E2E because a reviewer's behaviour is what matters there.

**Accessibility?**
Labels on every input, `aria-invalid` and `role="alert"` on errors, `aria-current` on the active chip,
`aria-live` status text, a skip link, visible focus rings, semantic tables with captions, and reduced
motion support in `globals.scss`.

**What would break first under load?**
`OFFSET` pagination and `ILIKE` scans. Keyset pagination plus a trigram index fixes both. Also the
`generateUniqueId` loop does a `findUnique` per candidate — fine at this size, replaceable with a
retry-on-conflict loop.

---

## Three changes to make live

### A. Add a "Recently created" sort (≈2 minutes, touches lib + server)

1. `src/lib/sort.ts` — add to `SORT_KEYS` and `SORT_DESCRIPTORS`:
   ```ts
   'created-desc': { field: 'createdAt', direction: 'desc' },
   'created-asc': { field: 'createdAt', direction: 'asc' },
   ```
   `SortField` gains `'createdAt'`, and one option goes into `SORT_OPTIONS`.
2. `src/server/order-by.ts` — extend the `primary` ternary with `{ createdAt: direction }`.
3. `tests/unit/order-by.test.ts` — the "every key the UI offers" test already fails if you forget a
   case; run `npm test`.

The `<select>` picks the new option up from `SORT_OPTIONS`, and `listQuerySchema` accepts it because
it validates against `SORT_KEYS`.

### B. Filter by HTTP method (≈4 minutes, end-to-end)

1. `src/lib/list-params.ts` — add `method: z.enum(['all', ...HTTP_METHODS]).catch('all')`.
2. `src/server/catalog.ts` — inside `buildWhere`: `if (params.method !== 'all') where.endpoints = { some: { method: params.method } };`
3. `src/components/catalog-toolbar.tsx` — add a `<select>` next to Sort that calls `navigate({ method })`.
4. Add a case to `tests/integration/catalog-api.test.ts`: `?method=DELETE` returns only APIs with a
   DELETE endpoint.

### C. Show endpoint counts on a chip / add a table column (≈2 minutes)

`src/app/page.tsx` already has `result.meta`; the simplest visible change is a column in
`src/components/api-table.tsx` plus its class in `api-table.module.scss`. Good warm-up if a reviewer
asks for "something cosmetic".

---

## Risks and mitigations

| Risk                                   | Mitigation                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Docker not running on the demo machine | `npm run db:up` is one command; SQLite fallback is documented in README §2.1; screenshots in `docs/`      |
| Data was edited during rehearsal       | `npm run db:reset` before the call                                                                        |
| Port 5434 already taken                | change the mapping in `docker-compose.yml` and `DATABASE_URL`                                             |
| E2E browser not installed              | `npx playwright install chromium` (CI installs it too)                                                    |
| Live change goes wrong                 | work on the README's documented paths (A/B/C), run `npm test` first, revert with `git checkout -- <file>` |
