# APIHub — presentation notes

A 15–20 minute walkthrough, the questions I expect, and three changes that are easy to make live.

> **Slides:** `docs/APIHub-Presentation.pptx` (7 slides, editable) with `docs/SPEAKER-NOTES.md` as the
> briefing — slide cues, live demo path, code walk, question bank and risks. The deck is a six-minute
> briefing; the demo and the code carry the session. The same deck is rendered to
> `docs/APIHub-Presentation.pdf` and `docs/APIHub-Presentation.html` as a viewer-independent fallback.
> This file is the original free-form script and still the reference for the three live changes
> (§"Three changes").

---

## Before the call (2 minutes)

```bash
docker compose up -d --wait postgres
npm run db:restore      # guarantees the original 21 APIs / 117 endpoints
npm run dev             # http://localhost:3000
```

Open, in this order:

1. the app at `/` (cards + category sidebar)
2. `README.md` (seed modes, summary vs detail responses, database recommendation, assumptions)
3. a terminal in the repo
4. `prisma/seed.ts` and `src/server/catalog.ts` in the editor
5. the GitHub Actions run for the repo (green)

Have `npm run db:studio` ready in a second terminal if someone asks to see the rows.

---

## The 18-minute script

### 0:00 – 1:30 — What it is

> "APIHub is a catalog for the 21 Datavane APIs in `apis.json`. Browse, search, sort, create, edit and
> delete APIs, and open one for its endpoint reference. Next.js App Router + TypeScript in front,
> Prisma + PostgreSQL behind a REST API, Zod for validation, Vitest + Playwright for tests, GitHub
> Actions for CI."

Repo link first, then the app. Do not read the README aloud.

### 1:30 – 6:00 — The five requirements, live

1. **List** — cards by default, one card per API, category sidebar with live counts, 21 APIs / 117
   endpoints / 6 categories all computed by the database.
2. **Open a card** — click anywhere on the card (not just the name): the whole card is one link. Then
   `Tab` to a card and press `Enter` to show the keyboard path and the focus ring.
3. **Search** — type `scheduler`: one card, URL becomes `?q=scheduler`. Note the 300 ms debounce and the
   "Updating results…" state. Then `/?q=/datasets` (matches an endpoint _path_) and `/?q=Stop%20sharing`
   (matches an endpoint _summary_).
4. **Sort** — "Most endpoints": Reports (10) first. The ordering happens in PostgreSQL (`ORDER BY` on a
   relation count), not in JavaScript.
5. **Filter** — the **sidebar** (`Data` → 4 APIs), the **method** filter (`DELETE` → 11 APIs), and
   **Visibility → Internal** (Audit Log, Configuration). Every filter is a URL parameter, so it is
   bookmarkable and works with JavaScript disabled.
6. **Pagination** — page 2 shows rows 11–20 of 21.
7. **Views** — flip `▦ Cards` → `≡ List` for the dense table; the choice is in the URL.
8. **Detail** — open Scheduler: breadcrumb, category link, public/internal, endpoint count, methods,
   **View JSON**, and every endpoint numbered in the order the API defines it (stored as `position`).

### 6:00 – 9:00 — Create, edit, delete

- `New API`: submit empty → client-side Zod errors, no request.
- Fill it in, add two endpoints, submit → detail page. The id is derived from the name; if that id is
  taken, the service retries with a short random suffix.
- Back to the catalog, search for it: the card shows the description, category, visibility and the
  endpoint count — no previews, no actions.
- **Open the card → Edit API** (Edit and Delete live on the detail page): rename, remove an endpoint,
  save, and note that the breadcrumb still returns to the _filtered_ catalog.
- **Delete API** → confirm in the dialog → back on the filtered catalog with "API deleted".
- Optional flourish: `curl` the same operations against `/api/apis` to prove the UI is just a REST
  client. Show `/api/apis?q=scheduler` (summary) next to `/api/apis/scheduler` (detail).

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

1. `src/lib/schemas/api.ts` — one Zod schema used by the form, the REST layer and the seed.
2. `src/lib/list-params.ts` + `src/lib/links.ts` — the URL contract (`q`, `category`, `internal`,
   `method`, `view`, `sort`, `page`) and the `from` return target, which is validated so it can only
   point inside the app.
3. `src/server/catalog.ts` — the only Prisma consumer. `SUMMARY_SELECT` (no endpoints, just `_count`)
   versus `DETAIL_SELECT` (ordered endpoints); `buildWhere` for search + method filter; the
   insert-then-retry id strategy.
4. `src/app/page.tsx`, `src/components/api-card.tsx`, `src/app/apis/[id]/page.tsx` — reads are Server
   Components (no HTTP hop, HTML first paint); writes are client components calling the REST API and
   then `router.refresh()`. The card is one `<Link>`; the detail page is the reference view.

### 15:00 – 16:30 — Data model, database choice, tests

- `prisma/schema.prisma`: two tables, an enum, a unique `(apiId, method, path)`, indexes, cascade and
  `position`.
- Database recommendation (README §2): PostgreSQL via Compose for realism; SQLite is a 3-line fallback
  if Docker is unavailable. Honest cost: Docker must run; the host port is 5434 on this machine.
- Tests: `npm test` (114 unit, no DB), `npm run test:integration` (29 against real Postgres, including
  the seed contract), `npm run test:e2e` (37 Playwright, including an axe WCAG scan of three pages in
  both themes). Then CI: three jobs, Postgres service containers, report upload on failure.

### 16:30 – 18:00 — Assumptions and what comes next

Pick three instead of reading the list:

1. Reads are server-rendered, writes go through REST (explain the trade-off, §5.1).
2. The URL is the state — shareable, refresh-safe, and `?from=` brings you back exactly.
3. `internal` is a flag, not access control; auth is the obvious next step.

Then: "The DTOs and the service would also back a read-only MCP adapter in a few hundred lines — no
business logic changes. It is documented, not built."

---

## Questions I expect

**Why is the whole card a link?**
One target, one tab stop, no nested interactive elements. The trade-off is that the accessible name is
the card's visible text, which is verbose — the alternative (`aria-label="Scheduler API details"`) fails
WCAG 2.5.3 because the visible text is not part of the name. Axe caught that.

**Why did the endpoint previews and the Edit/Delete buttons leave the cards?**
The card is a discovery surface: name, description, category, visibility, count. Previews cost payload
(~205 bytes/API of summary vs ~880 bytes/API of detail) and made the card a pile of links and buttons.
Edit and Delete moved to the detail page, next to the data they change.

**Why two response shapes instead of one?**
The list stays cheap and the detail stays complete. For the 21 fixture APIs the catalog payload is
4.3 KB; the sum of the 21 detail payloads is 18.5 KB. List latency scales with the number of cards,
detail latency with one API's endpoints.

**Why is search server-side?**
The brief allows either; server-side keeps one source of truth (the database), makes the URL the state,
and avoids shipping the whole catalog to the browser. Cost: a round-trip per keystroke, so it is
debounced by 300 ms.

**Why is `method` a filter instead of letting me type "delete" into the search box?**
Because methods appear in every endpoint, so a text match on `get` would return the whole catalog. A
dedicated `?method=` filter is precise, indexable and obvious in the UI.

**Does `db:seed` overwrite my changes?**
No. `db:seed` only creates missing fixture records; everything that exists is untouched. Restoring
original values is a separate, explicit command (`db:restore`), and `db:reset` recreates the schema
first. Both run in a single transaction.

**Where do the timestamps come from?**
The database. The fixture has no dates, so all seeded rows share their real import time; nothing is
synthesised to make "Recently updated" look busier. Edit an API and only that row moves to the top.

**Id collisions: what happens?**
The first insert uses the name's slug. If the id is taken — including by a concurrent request — the
unique constraint on `id` fires and the service retries with a random 8-character suffix, up to three
attempts. No pre-check, so there is no check-then-insert race, and constraint errors are inspected so a
_name_ conflict is reported as a name conflict.

**How does "back to the catalog" keep my filters?**
The card link carries the current catalog URL as `?from=`, and the breadcrumb uses it. It is validated
by `safeInternalPath()` (only internal, hash-free paths), so the parameter cannot be used to redirect
off-site. The same value is threaded through the edit page.

**Why not fetch the catalog in the browser (like the other prototype)?**
Extra round-trip, loading state and empty first paint; and the HTML would no longer carry the catalog.
The trade-off is two entry points into one service, which is controlled by keeping a single service
layer and one pair of DTO types.

**What about the empty endpoints state on a detail page?**
Defensive: validation requires at least one endpoint, so the REST API cannot produce an API with zero
endpoints. The state exists for data that predates that rule, and it is documented rather than tested
end-to-end (it is unreachable).

**Is it WCAG compliant?**
It is _oriented_ at WCAG 2.2 AA and verified by an axe scan (catalog, detail, editor — light and dark),
a token-contrast unit test, and keyboard/focus E2E. A screen-reader pass and a 400 % zoom check are the
missing pieces before claiming compliance.

**Accessibility details worth naming**
Skip link, landmarks, `aria-current` on the active category/view, `aria-live` for result counts, labels
on every input, `aria-invalid` + `role="alert"` on errors, native `<dialog>` with `aria-labelledby`,
visible focus rings, reduced-motion support, and input borders at ≥ 3:1 contrast.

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

### B. Show the last-updated date on each card (≈3 minutes, one component)

`ApiSummary` already carries `updatedAt`, and `formatDate()` exists for the detail page.

1. `src/components/api-card.tsx` — inside `.footer`, add
   `<span className={styles.updated}>{formatDate(api.updatedAt)}</span>` (and the import).
2. `src/components/api-card.module.scss` — add `.updated { color: var(--text-faint); font-size: 0.7rem; }`.
3. `npm run test:e2e` — the card scan and the axe scan both cover the new text.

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
