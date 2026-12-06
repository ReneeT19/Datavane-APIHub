# APIHub — presentation notes

A 15–20 minute walkthrough, the questions I expect, and three changes that are easy to make live.

---

## Before the call (2 minutes)

```bash
docker compose up -d --wait postgres
npm run db:restore      # guarantees the original 21 APIs / 117 endpoints
npm run dev             # http://localhost:3000
```

Open, in this order:

1. the app at `/` (cards + category sidebar)
2. `README.md` (seed modes, database recommendation, assumptions)
3. a terminal in the repo
4. `prisma/seed.ts` and `src/server/catalog.ts` in the editor
5. the GitHub Actions run for the repo (green)

Have `npm run db:studio` ready in a second terminal if someone asks to see the rows. If anyone asks
"what changed since the first draft?", the answer is in the README's _Decisions borrowed from the
parallel prototype_ section.

---

## The 18-minute script

### 0:00 – 1:30 — What it is

> "APIHub is a catalog for the 21 Datavane APIs in `apis.json`. Browse, search, sort, create, edit and
> delete APIs, and open one for its endpoint reference. Next.js App Router + TypeScript in front,
> Prisma + PostgreSQL behind a REST API, Zod for validation, Vitest + Playwright for tests, GitHub
> Actions for CI."

Repo link first, then the app. Do not read the README aloud.

### 1:30 – 6:00 — The five requirements, live

1. **List** — cards by default, category sidebar with live counts, 21 APIs / 117 endpoints / 6
   categories, all computed by the database.
2. **Search** — type `scheduler`: one card, URL becomes `?q=scheduler`. Note the 300 ms debounce and
   the "Updating results…" state. Then `/?q=/datasets` to show it also matches an **endpoint path**,
   not just names.
3. **Sort** — "Most endpoints": Reports (10) first. Point out that the count ordering happens in
   PostgreSQL (`ORDER BY` on a relation count), not in JavaScript.
4. **Filter** — the **sidebar** (`Data` → 4 APIs), the **method** filter (`DELETE` → 11 APIs that
   expose a DELETE route), and **Visibility → Internal** (Audit Log, Configuration). Every filter is a
   URL parameter, so it is bookmarkable and works with JavaScript disabled (the sidebar and pagination
   are plain links).
5. **Pagination** — page 2 shows rows 11–20 of 21.
6. **Views** — flip `▦ Cards` → `≡ List` to show the same data in a dense table; the choice is in the
   URL (`?view=list`), not in component state.
7. **Detail** — open Scheduler: category link back to the filter, methods used, and endpoints
   **numbered in the order the API defines them** (stored as an explicit `position`), with placeholders
   highlighted. Footnote: the same record is available as JSON at `/api/apis/scheduler`.

### 6:00 – 9:00 — Create, edit, delete

- `New API`: submit empty → client-side Zod errors, no request.
- Fill it in, add two endpoints (`+ Add endpoint`), submit → detail page. The id is derived from the
  name; if that id is already taken, the service retries with a short random suffix.
- Back to the catalog, search for it → the card shows the description and its endpoint preview.
- **Edit from the card** (`Edit` on the card, not on a detail page): rename, remove an endpoint, save.
- **Delete from the card**: native `<dialog>` confirmation → returns to the _same filtered catalog_
  with "API deleted".
- Optional flourish: `curl` the same operations against `/api/apis` to prove the UI is just a REST
  client.

### 9:00 – 12:00 — Seed semantics (the part reviewers poke at)

```bash
npm run db:seed      # "Imported 0 new API(s); 21 fixture API(s) already existed…"
# edit the Job Execution description in the UI
npm run db:seed      # the edit survived — import mode never overwrites
npm run db:restore   # "Restored 21 fixture APIs…"; original values, extra APIs removed
```

Talking points: both modes run in **one transaction**, so a failure cannot leave a half-imported
catalog; fixture records keep their **real** import timestamps (nothing is invented); endpoint order
comes from the fixture via `position`.

### 12:00 – 15:00 — Code walk (four files, in this order)

1. `src/lib/schemas/api.ts` — one Zod schema used by the form, the REST layer and the seed. Show the
   duplicate-endpoint refinement and why "validate twice" is not paranoia.
2. `src/lib/list-params.ts` — the URL contract (`q`, `category`, `internal`, `method`, `view`, `sort`,
   `page`). Show `.catch(...)`: an invalid `?sort=` falls back instead of returning 422, because a
   stale bookmark should never break the page.
3. `src/server/catalog.ts` — the only Prisma consumer. Point at `buildWhere` (search across four
   fields + method filter in one query), the `_count` ordering, the endpoint `position` ordering, and
   `createApi`'s insert-then-retry-with-random-suffix id strategy (no check-then-insert race).
4. `src/app/page.tsx` + `src/components/catalog-toolbar.tsx` — reads are Server Components (no HTTP
   hop, HTML first paint); mutations are client components calling the REST API and then
   `router.refresh()`. Say the trade-off out loud: "one data layer, two entry points."

If time allows, open `src/app/globals.scss` for the token block and mention that dark mode is one
`prefers-color-scheme` block over the same variables, and `src/components/api-card.tsx` for the
"quiet actions" decision.

### 15:00 – 16:30 — Data model, database choice, tests

- `prisma/schema.prisma`: two tables, an enum, a unique `(apiId, method, path)`, indexes, cascade, and
  `position` for author-defined endpoint order.
- Database recommendation (README §2): PostgreSQL via Compose for realism; SQLite is a 3-line fallback
  if Docker is unavailable; JSON/in-memory rejected because CRUD plus server-side search becomes
  hand-rolled. Honest cost: Docker must run; the host port is 5434 on this machine.
- Tests: `npm test` (59 unit, no DB), `npm run test:integration` (28 against real Postgres, including
  the seed contract), E2E (21 Playwright). Then CI: three jobs, Postgres service containers, report
  upload on failure.

### 16:30 – 18:00 — Assumptions and what comes next

Pick three instead of reading the list:

1. Reads are server-rendered, writes go through REST (explain the trade-off).
2. The URL is the state — shareable, refresh-safe, no client cache to invalidate.
3. `internal` is a flag, not access control; auth is the obvious next step.

Then: "Next would be OpenAPI import, per-endpoint CRUD, drag-to-reorder endpoints, auth with roles, and
an audit log."

---

## Questions I expect

**Why cards by default instead of the table?**
The catalog is for developers looking for the right API: description and a real endpoint preview are
what they need, not five columns of metadata. The table is still one click away (`?view=list`) for
people who scan densely. Both render server-side; the choice sits in the URL.

**Why is search server-side?**
The brief allows either; server-side keeps one source of truth (the database), makes the URL the state,
and avoids shipping the whole catalog to the browser. Cost: a round-trip per keystroke, so it is
debounced by 300 ms.

**Why is `method` a filter instead of letting me type "delete" into the search box?**
Because methods appear in every endpoint, so a text match on `get` would return the whole catalog. A
dedicated `?method=` filter is precise, indexable and obvious in the UI. (The parallel prototype folded
methods into the text search; this is the trade-off made the other way.)

**Isn't the category sidebar just a second set of filter chips?**
It replaced the chips: one place to browse by category, with live counts, that also works as plain links
(no JavaScript, no client state). On narrow screens it collapses into a wrapping pill row.

**Does `db:seed` overwrite my changes?**
No. `db:seed` only creates missing fixture records; everything that exists is untouched. Restoring
original values is a separate, explicit command (`db:restore`), and `db:reset` recreates the schema
first. Both run in a single transaction.

**Why not read `apis.json` at runtime, like the other prototype?**
The brief requires create/edit/delete. A file-backed store means hand-rolled filtering, locking and
atomic writes. The database is the source of truth at runtime; the JSON is a seed. Trade-off: editing
the fixture needs an import step, which is safe because the import is non-destructive.

**Where do the timestamps come from?**
The database. The fixture has no dates, so all seeded rows share their real import time; nothing is
synthesised to make "Recently updated" look busier. Edit an API and only that row moves to the top — the
honest demo of that sort.

**Id collisions: what happens?**
The first insert uses the name's slug. If the id is taken — including by a concurrent request — the
unique constraint on `id` fires and the service retries with a random 8-character suffix
(`payments-api-3f9a2b1c`), up to three attempts. No pre-check, so there is no check-then-insert race,
and constraint errors are inspected so a _name_ conflict is reported as a name conflict.

**Why is Prisma better than raw SQL here?**
The schema is the documentation: types, a migration per change, `prisma migrate deploy` in CI, and
generated types plus `_count` ordering and error codes for free. Cost: less control over exotic queries
and one more build step (`prisma generate`).

**Is `ILIKE '%term%'` fast enough?**
For 21 rows, trivially. In production I would add a `pg_trgm` GIN index for `LIKE '%term%'`, or move to
full-text search. The query shape would not change.

**What about `PATCH` endpoints semantics under concurrency?**
Last write wins; the list is replaced wholesale because the editor always submits every row. The fix is
`If-Match`/ETag or a `version` column — a change confined to `updateApi`.

**Why no react-query / Redux?**
The server is the cache: `router.refresh()` after a mutation. State that matters lives in the URL.
Adding a client cache means inventing invalidation rules for a list that changes rarely.

**Accessibility?**
Labels on every input, `aria-invalid` and `role="alert"` on errors, `aria-current` on the active
category and view, `aria-live` status text, a skip link, visible focus rings, semantic tables with
captions, native `<dialog>` for confirmation, and reduced-motion support in `globals.scss`.

**What would break first under load?**
`OFFSET` pagination and `ILIKE` scans. Keyset pagination plus a trigram index fixes both.

---

## Three changes to make live

### A. Add a "Recently created" sort (≈2 minutes, lib + server)

1. `src/lib/sort.ts` — add to `SORT_KEYS`, `SORT_DESCRIPTORS` and `SORT_OPTIONS`:
   ```ts
   'created-desc': { field: 'createdAt', direction: 'desc' },
   ```
   `SortField` gains `'createdAt'`.
2. `src/server/order-by.ts` — extend the `primary` ternary with `{ createdAt: direction }`.
3. `npm test` — the "every key the UI offers" unit test fails if a case is missing.

The `<select>` picks the new option up from `SORT_OPTIONS`, and `listQuerySchema` accepts it because it
validates against `SORT_KEYS`.

### B. Show endpoint summaries on the cards (≈3 minutes, service + type + component)

1. `src/server/catalog.ts` — `SUMMARY_SELECT.endpoints.select` gains `summary: true`.
2. `src/lib/types.ts` — `previewEndpoints: { method: HttpMethod; path: string; summary: string }[]`.
3. `src/components/api-card.tsx` — render `endpoint.summary` after the path (a `<span>` with
   `styles.summary`).
4. `npm test && npm run test:e2e` — the card E2E test already asserts endpoint text.

### C. Add a page-size selector (≈2 minutes, one component)

`pageSize` is already in the URL contract (`?pageSize=`, capped at 50). In
`src/components/catalog-toolbar.tsx`, add one more `<label>`/`<select>` next to Sort that calls
`navigate({ pageSize: Number(value) })`; `buildQueryString` already omits the default.

---

## Risks and mitigations

| Risk                                   | Mitigation                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| Data was edited during rehearsal       | `npm run db:restore` (or `db:reset`) right before the call                         |
| Docker not running on the demo machine | `npm run db:up`; SQLite fallback documented in README §2.1; screenshots in `docs/` |
| Port 5434 already taken                | change the mapping in `docker-compose.yml` and `DATABASE_URL`                      |
| Port 3000 busy (another app)           | `npm run dev -- -p 3001`                                                           |
| E2E browser not installed              | `npx playwright install chromium` (CI installs it too)                             |
| Live change goes wrong                 | work on A/B/C, run `npm test` first, revert with `git checkout -- <file>`          |
