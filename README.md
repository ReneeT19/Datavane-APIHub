# APIHub

A browsable catalog of the 21 Datavane APIs shipped in `apis.json`. It lists, searches, sorts,
creates, edits and deletes APIs, and opens any API to show its endpoints and details.

Built with **Next.js 16 (App Router, Turbopack) + React 19 + TypeScript 6**, **SCSS Modules + CSS
custom properties**, **PostgreSQL 19 + Prisma 7**, **Zod 4**, **Vitest 5 + Playwright** and
**GitHub Actions**.

---

## 1. Quick start

```bash
npm install              # also runs `prisma generate` (no .env or database needed)
npm run setup            # .env + docker compose Postgres + migrate + import apis.json + test database
npm run dev -- -p 3001   # http://localhost:3001
```

Node 22.12+ is pinned in `.nvmrc` and `engines`.

The port is a flag, not configuration — this machine uses **3001** because another app owns Next's
default 3000; use `npm run dev` alone wherever 3000 is free.

`npm run setup` is idempotent and prints every command it runs, so it is easy to narrate live. To do the
same by hand:

```bash
cp .env.example .env
docker compose up -d --wait postgres
npx prisma migrate deploy
npm run db:seed
npm run dev -- -p 3001
```

Requirements: Node 22.12+ (Vitest 5 and Prisma 7 need it), Docker (or any reachable PostgreSQL 16+).

---

## 2. Database recommendation

**Use PostgreSQL 19, run by Docker Compose, exactly as implemented.** It is in the requested stack,
and for this app it is the option with the best ratio of realism to risk:

| Option                             | Demo risk                                                                                              | What it demonstrates                                                                                                                                                          | Verdict                                                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL 19 (Docker Compose)** | Low — one `docker compose up -d --wait`; the container is disposable and the healthcheck gates the app | Migrations, enum + FK cascade, `ILIKE` search, filtering on a relation (`endpoints.some`), `ORDER BY` on a relation count, `GROUP BY` categories, a real CI service container | **Chosen.** Nothing here is hand-waved; a panel can run the same SQL.                                                             |
| SQLite (`file:./dev.db`)           | Lowest — no Docker, no ports, DB file is a single artefact                                             | Same Prisma API; portable                                                                                                                                                     | Good fallback if Docker is unavailable on the presentation machine: one adapter swap plus the provider (§2.1).                    |
| In-memory / `apis.json` on disk    | Lowest, but wipes on restart                                                                           | Nothing about persistence or SQL                                                                                                                                              | Useful only for a throwaway prototype; would weaken a full-stack interview.                                                       |
| MongoDB / document store           | Medium — second engine to justify                                                                      | Flexible endpoint arrays                                                                                                                                                      | No advantage: the data is relational (API → endpoints) and the requirements are search/sort/filter/paginate, which SQL does well. |

Why not "just read the JSON file"? Because the brief asks for create/edit/delete plus server-side
search and sorting. A file-backed store forces hand-rolled filtering, locking and atomic writes —
more code, more assumptions, and nothing a reviewer wants to defend. Postgres gives the same
behaviour in ~250 lines of service code, and Prisma keeps the schema explicit.

**Cost of this choice:** Docker must be running for the demo, and the host port is `5434` (not 5432)
because macOS already had a native PostgreSQL bound to 5432. Both are documented, and both are
reversible in one line.

### 2.1 Switching to SQLite (fallback, no Docker)

```bash
# prisma/schema.prisma → datasource db { provider = "sqlite" }
# .env                → DATABASE_URL="file:./dev.db"
# src/server/prisma-client.ts → swap @prisma/adapter-pg for @prisma/adapter-better-sqlite3
# src/server/catalog.ts → drop `mode: 'insensitive'` (SQLite LIKE is case-insensitive for ASCII)
rm -rf prisma/migrations && npx prisma migrate dev --name init && npm run db:seed
```

Everything else (REST layer, Zod, UI, unit and E2E tests) is unchanged. That is the main argument
for Prisma here: the database choice stays a configuration detail until real scale demands otherwise.
Since Prisma 7 the engine is reached through a driver adapter, so the fallback is one adapter swap in
`src/server/prisma-client.ts` — the single place that constructs the client.

---

## 3. Seed data: `db:seed` imports, `db:restore` resets

The fixture is **never** allowed to overwrite work by accident, and a restore is always explicit.

| Command              | Behaviour                                                                                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:seed`    | **Import.** Creates fixture records that are missing. Existing records are left exactly as they are, so local edits and demo additions survive a re-seed. Records whose _name_ is already used by another API are skipped and reported. |
| `npm run db:restore` | **Restore.** Returns the catalog to the original demonstration state: every fixture record is reset to its `apis.json` values (including endpoint order) and APIs that are not part of the fixture are removed.                         |
| `npm run db:reset`   | Recreates the schema (`prisma migrate reset`) and then runs the restore.                                                                                                                                                                |

Both modes run in a **single Prisma transaction** (`prisma/seed.ts`), so a failure part-way through
rolls back completely instead of leaving a half-imported catalog. The import is also idempotent: run
it ten times and the catalog is unchanged after the first.

Demonstrable in the interview:

```bash
npm run db:seed            # "Imported 0 new API(s); 21 fixture API(s) already existed…"
# edit the Job Execution description in the UI
npm run db:seed            # the edit survives
npm run db:restore         # "Restored 21 fixture APIs…"; the edit is gone again
```

**Timestamps are real.** `apis.json` contains no dates, and none are invented: seeded rows carry the
database's actual import time. `updatedAt` only differs when an API is really edited, which is what
makes the "Recently updated" sort meaningful — no synthetic "this one changed last Tuesday" values.

**Endpoint order is explicit.** Each endpoint stores a `position` taken from the fixture order, so
`GET /jobs` is listed before `GET /jobs/{jobId}` rather than being re-sorted alphabetically.

---

## 4. How the brief maps to the code

| Requirement            | Where it lives                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. List the APIs       | `src/app/page.tsx` (server component) → `listApis()`; **cards by default**, table via `?view=list`                                                                                   |
| 2. Add / edit / delete | `POST&#124;PATCH&#124;DELETE /api/apis[/:id]` → `src/server/catalog.ts`; **Edit/Delete live on the detail page**, forms in `api-form.tsx`, confirm dialog in `delete-api-button.tsx` |
| 3. Sort the list       | Server-side: `?sort=` → `src/lib/sort.ts` → `toPrismaOrderBy()` (relation-count sorting included)                                                                                    |
| 4. Search the list     | Server-side: `?q=` across name, description, category, endpoint path and endpoint summary; plus an explicit `?method=` filter                                                        |
| 5. Open an API         | `src/app/apis/[id]/page.tsx` — breadcrumb, details, numbered endpoints in author order, raw JSON via **View JSON**                                                                   |
| Frontend: React + TS   | App Router pages, `strict` TypeScript, `noUncheckedIndexedAccess`                                                                                                                    |
| Backend: Node REST API | Route handlers under `src/app/api/**`; the browser calls them for every mutation                                                                                                     |
| Data from `apis.json`  | `prisma/seed.ts` reads and Zod-validates the fixture, then imports it (transactionally)                                                                                              |
| Tests                  | 115 unit, 29 integration (real Postgres, incl. the seed contract), 38 Playwright E2E (incl. an axe WCAG scan)                                                                        |
| Assumptions            | **§13**: the stack comparisons (13.1), the 28 assumptions with their costs (13.2), and the MCP adapter left unbuilt (13.3)                                                           |
| GitHub Actions         | `.github/workflows/ci.yml` — lint/format/typecheck/unit, integration, E2E                                                                                                            |

---

## 5. Architecture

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

### 5.1 One service layer, two entry points

Reads are served by Server Components calling `src/server/catalog.ts` directly: no internal HTTP hop,
one query per concern, and the catalog is rendered as HTML with the filters living in the URL
(`/?q=job&category=Compute&method=GET&sort=name-asc&view=cards&page=2`). Mutations go through the REST
API from client components and then `router.refresh()` re-renders the server tree, so the UI can never
drift from the database.

| Path                                   | Latency                         | Validation                                  | Reusable by other clients               | Complexity                                             |
| -------------------------------------- | ------------------------------- | ------------------------------------------- | --------------------------------------- | ------------------------------------------------------ |
| **Server Component → service** (reads) | One DB query, no network hop    | Same Zod schemas where they matter (writes) | No — it is server-side code             | Lowest; no fetch/loading/error plumbing in the browser |
| **Browser → REST → service** (writes)  | One HTTP request + one DB query | Zod at the trust boundary                   | Yes — any consumer can `POST /api/apis` | Slightly higher; the client owns submit/error states   |

Choosing one for everything was possible, but worse:

- reading the catalog in the browser adds a round-trip, a loading state and an empty first paint, and
  hides the content from crawlers and from users without JS;
- writing through a Server Action would hide the REST contract the brief asks for, and would couple
  the editor to React's serialization instead of an HTTP payload.

The trade-off is explicit: **two entry points to one service**. The risk is drift, so the read models
(`ApiSummary` / `ApiDetail`) are defined once in `src/lib/types.ts`, and every read path — page or REST
handler — goes through the same `listApis()` / `getApiById()` functions. There is deliberately **no
internal HTTP call from a Server Component to our own API**: that would pay for serialization, a
socket and an extra hop to reach the same function in the same process.

### 5.2 Summary responses vs detail responses

`listApis()` selects only discovery fields (`id`, `name`, `category`, `description`, `internal`,
`endpointCount`, `updatedAt`); `getApiById()` adds the complete, ordered endpoint list. This is a
deliberate contract, not an accident of the query:

|                                    | Catalog (`GET /api/apis`)                                        | Detail (`GET /api/apis/:id`)             |
| ---------------------------------- | ---------------------------------------------------------------- | ---------------------------------------- |
| Payload for all 21 APIs (measured) | **4.3 KB**                                                       | **18.5 KB** (sum of 21 detail responses) |
| Fields per API                     | 7 (no endpoint data)                                             | the same 7 + every endpoint              |
| Used by                            | The card grid, the sidebar counts, search/filter/sort/pagination | One API reference page                   |
| Scales with                        | The number of APIs on the page (`pageSize`)                      | The endpoints of a single API            |

_Usability:_ cards only need a name, a description and a count, so the list stays fast and simple, and
the heavy detail is fetched only when someone opens an API. _Scalability:_ list latency grows with the
number of rows, detail latency with one API's endpoints, so a 500-API catalog still sends ~200 bytes
per card, and an API with 200 endpoints does not slow down the catalog. It also keeps the REST surface
honest for future consumers (an MCP adapter, a docs generator, an SDK): list cheaply, then fetch
exactly what is needed.

### 5.3 Returning to the catalog

Filters live in the URL, so "back" has to carry them. The link to a detail page includes the current
catalog URL as `?from=…`; the detail page's breadcrumb and post-delete redirect use it. The value is
validated by `safeInternalPath()` (`src/lib/links.ts`), which rejects absolute/protocol-relative URLs,
hashes and over-long values — the parameter can only ever point inside this application. The same
target is threaded through the edit page so an edit round-trip returns to the filtered catalog too.
The detail page also offers an explicit **← Back to catalog** button above the breadcrumb, pointing at
the same validated target: leaving a page should not require the browser's back arrow.

### 5.4 Post-mutation feedback

Create, edit and delete confirmations ride in the URL (`/?notice=deleted`) so the server can render
them without any client state, but the flag is treated as a **one-shot event, not page state**:
`NoticeBanner` shows the message, then removes the flag from the URL with `history.replaceState` (no
server round-trip, no extra history entry), and the banner is dismissible and retires itself after
8 seconds. A refresh, a bookmark or a shared link therefore never replays a message about an action
someone else took — which is what a plain `?notice=…` parameter used to do forever.

---

## 6. Data model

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
  id       String     @id @default(cuid())
  apiId    String
  method   HttpMethod
  path     String
  summary  String
  position Int        @default(0)   // author-defined order, not alphabetical
  api      Api        @relation(fields: [apiId], references: [id], onDelete: Cascade)
  @@unique([apiId, method, path])
  @@index([apiId])
}
```

- **Endpoints are rows, not JSON.** Search can match an endpoint path or summary in SQL, counts are
  computed by the database (`_count`), the method filter is a `some` relation query, and the schema
  rejects a duplicate method+path pair.
- **The slug is the primary key.** The fixture already provides slugs, and it makes detail URLs
  readable without a secondary lookup. New APIs derive their id from the name; collisions get a random
  suffix (§8).
- **`onDelete: Cascade`** makes `DELETE` a single statement; a test asserts endpoints are removed.
- **`name` is unique** so the catalog cannot contain two "Scheduler" entries; conflicts return `409`.

---

## 7. REST API

Base path `/api`. Every response is `{ data: … }` or `{ error: { code, message, details? } }`.

| Method   | Path              | Notes                                                                                                       |
| -------- | ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/apis`       | `?q=&category=&internal=all\|true\|false&method=all\|GET\|…&sort=&page=&pageSize=` → **summary items only** |
| `POST`   | `/api/apis`       | body: `{ name, category, description, internal?, endpoints[] }` → `201`                                     |
| `GET`    | `/api/apis/:id`   | `200` or `404`; includes every endpoint in `position` order                                                 |
| `PATCH`  | `/api/apis/:id`   | partial; sending `endpoints` replaces the whole list (in submitted order)                                   |
| `DELETE` | `/api/apis/:id`   | `204` (cascades to endpoints)                                                                               |
| `GET`    | `/api/categories` | `[{ category, count }]`, alphabetical                                                                       |
| `GET`    | `/api/health`     | `{ status, database, timestamp }`; `503` when Postgres is down                                              |

`?method=DELETE` returns only the APIs that expose a DELETE route (11 in the provided data). It is a
dedicated filter rather than text search on purpose: a text query for `get` would match nearly every
API, because methods appear in every endpoint.

Sort keys: `name-asc`, `name-desc`, `category-asc`, `category-desc`, `endpoints-desc`,
`endpoints-asc`, `updated-desc`, `updated-asc`. Unknown values fall back to `name-asc` — a stale
bookmark should never 400. `?view=cards|list` and `?from=` are UI parameters, not REST parameters.

Status codes: `200` ok, `201` created, `204` deleted, `400` malformed JSON, `404` unknown id,
`409` duplicate name, `422` validation (with `details[].field`), `500` unexpected.

```bash
# Summary response: no endpoint payloads
curl 'http://localhost:3001/api/apis?q=scheduler'
# {"data":{"items":[{"id":"scheduler","name":"Scheduler","category":"Compute","description":"…",
#   "internal":false,"endpointCount":8,"updatedAt":"…"}],"meta":{…}}}

# Detail response: the full, ordered endpoint list
curl 'http://localhost:3001/api/apis/scheduler'
# {"data":{"id":"scheduler","…","endpointCount":8,"endpoints":[{"id":"…","method":"GET",
#   "path":"/schedules","summary":"List schedules"}, …]}}

curl -X POST http://localhost:3001/api/apis -H 'content-type: application/json' -d '{
  "name": "Payments", "category": "Commerce",
  "description": "Create, capture and refund payments.",
  "endpoints": [{ "method": "POST", "path": "/payments", "summary": "Create a payment" }]
}'
curl -X PATCH http://localhost:3001/api/apis/payments -H 'content-type: application/json' \
  -d '{ "internal": true }'
curl -i -X DELETE http://localhost:3001/api/apis/payments
```

---

## 8. Validation and id generation

`src/lib/schemas/api.ts` is the single source of truth, used by the browser form, the REST layer and
the seed script. Rules: name 2–80, category 2–40, description 10–280, path must start with `/` and
contain no spaces (placeholders and `/users/@me` allowed), 1–50 endpoints, no duplicate
`METHOD path` pairs, `internal` defaults to `false`, PATCH rejects an empty body.

The form validates before submitting _and_ the server validates again — not because the client is
wrong, but because the REST API is public to any consumer. A `422` returns
`details: [{ field: 'endpoints.2.path', message }]`, and the form maps those field paths straight onto
the matching inputs, so client- and server-side errors look identical. The same schema validates
`apis.json` at seed time: a hand-edited fixture fails loudly instead of writing half-valid rows. (It
caught a real issue: `/users/@me` was initially rejected by the path pattern.)

Inline messages are **derived from the current values on every render**, gated by whether the user has
attempted a save. Nothing is stored per submit, so a field stops being marked invalid on the keystroke
that fixes it (and the top-level "Please fix the highlighted fields" banner disappears with it) instead
of waiting for the next "Save changes" click. A previous server response (409/422) is discarded as soon
as the payload it described is edited.

**Ids are collision-safe without a race.** `createApi` inserts with the name's slug. If that id is
already taken — including by a concurrent request that won the race — the unique constraint fires on
`id`, and the service retries with a short random suffix (`payments-api-3f9a2b1c`), up to three
attempts. There is deliberately no "is this id free?" pre-check: between the check and the insert
another request can take it. Constraint errors are read through `src/server/prisma-errors.ts`, so a
conflict on `name` is reported as a name conflict and a conflict on `id` is retried — never the other
way round.

---

## 9. Interface

The look is a restrained enterprise developer portal, using the
[SAS Developer Portal REST API catalog](https://developer.sas.com/rest-apis) as a reference point for
information architecture — a calm category-led directory, one strong line per item, monospace only
where it carries meaning (identifiers, counts, methods) — while keeping Datavane's own identity: its
name, its catalog, and this project's blue design tokens rather than anyone else's palette.

- **Compact header** instead of a hero: one line of context, live totals, the primary action.
- **Category sidebar** with live counts; the active category is a URL parameter, so it is shareable and
  works without JavaScript.
- **Cards are the default discovery view** and each card is **one semantic link** — the whole surface is
  clickable, there is a single tab stop per API, and the "View API →" hint is drawn in CSS so it never
  pollutes the accessible name. A card shows the API name, category, public/internal badge, the full
  description and the endpoint total. Endpoint previews, method badges and Edit/Delete actions are
  deliberately **not** on the card: discovery stays calm, and destructive actions live next to the data
  they change.
- **Detail page**: an explicit **← Back to catalog** button and a breadcrumb (`Catalog / Category / API`)
  that both return to the filtered catalog, the full name and description, category, visibility,
  endpoint count, methods, last-updated date, and a table of **every endpoint in author order** with
  position, method, path and summary. Each path has a one-click **Copy** button (clipboard API with a
  fallback for insecure contexts) so a path can be pasted into curl or code without manual selection.
  Actions are Edit, Delete (native `<dialog>` confirmation) and a visible **View JSON** link to
  `GET /api/apis/:id`.
- **Post-mutation banner**: a dismissible confirmation above the results ("API deleted — it no longer
  appears in the catalog") that cleans its own URL flag away, so it confirms an action once instead of
  becoming part of the page (§5.4).
- **The REST contract is shown where it is true, not claimed where it is not.** The editor states the
  call it is about to make next to Save (`POST /api/apis`, `PATCH /api/apis/:id`), the delete dialog
  shows `DELETE /api/apis/:id`, a detail page opens `GET /api/apis/:id` as JSON, and the footer links the
  collection and the health probe in a new tab. Nothing in the UI says the pages are _served by_ the REST
  layer, because they are not: reads are server-rendered in-process (§5.1). An earlier sidebar note and
  footer line claimed exactly that and were wrong, which is precisely the kind of drift that confuses a
  reviewer.
- **Optional list view** (`▦ Cards` / `≡ List`) keeps a dense table for comparison; the choice is in
  the URL (`?view=list`).
- **Toolbar**: debounced search, HTTP-method filter, sort, visibility filter and a "Clear filters" link
  that only appears when a filter is active.
- **Responsive endpoint table**: below 640 px the table becomes stacked blocks with `data-label` column
  captions, so method/path/summary stay readable without horizontal scrolling.
- **Design tokens**: every colour, radius and shadow is a CSS custom property in
  `src/app/globals.scss`, with a `prefers-color-scheme` block for dark mode; components are SCSS modules
  that only reference `var(--token)`.

---

## 10. Testing

| Layer                             | Command                    | Count | What it protects                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------- | -------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit (`tests/unit`)               | `npm test`                 | 115   | URL contract (incl. `method`/`view` and the `from` return target), link safety, Zod rules, sort→`orderBy` mapping, unique-constraint parsing, HTTP envelope, `requestJson`, slug/format helpers, and **WCAG AA token contrast in both themes**. No database, ~1 s.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Integration (`tests/integration`) | `npm run test:integration` | 29    | The real REST handlers against real PostgreSQL: 201/409/422/404/204 paths, search across four fields, category/visibility/method filters, pagination, relation-count sorting, **summary payloads without endpoint data**, endpoint ordering, id-collision retry, FK cascade — plus the **seed contract** (import preserves edits, `--restore` resets, atomic, no synthetic timestamps).                                                                                                                                                                                                                                                                                                                                                                |
| E2E (`tests/e2e`)                 | `npm run test:e2e`         | 38    | Catalog cards and totals, card-only discovery content, **full-card click** and **keyboard activation**, accessible names, search (name/path/summary), method filter, sidebar, sort, visibility, pagination, cards↔list toggle, detail completeness and endpoint order, breadcrumb and back-button **return-state restoration**, **copy an endpoint path to the clipboard**, 404 status, mobile endpoint layout, a create → card → edit → delete round trip with persistence checks, **live inline error clearing while typing**, a **one-shot dismissible delete notice**, the **REST call shown by the editor, the delete dialog and the footer**, and an **axe WCAG 2.2 A/AA scan** of the catalog, detail page and editor in light and dark themes. |

Trade-off: the UI is covered by E2E rather than component tests. A component test for a server-rendered
card would mostly re-assert markup, and the same behaviour is already covered end-to-end in a browser.
The layers that _can_ break silently — the URL contract, validation, the SQL translation and the seed
semantics — are unit/integration-tested instead.

Integration tests use a separate database (`apihub_test`) so they can truncate without touching the
development data; `global-setup.ts` applies migrations and `setup-env.ts` repoints `DATABASE_URL` before
any route module loads.

---

## 11. Accessibility

Targeted at WCAG 2.2 AA rather than claimed as certified:

- **Automated:** `tests/e2e/accessibility.spec.ts` runs axe-core (`wcag2a`, `wcag2aa`, `wcag21a`,
  `wcag21aa`, `wcag22aa`) against the catalog, an API detail page and the editor in **light and dark**
  themes. It must stay at zero violations — it already caught a real 2.5.3 "Label in Name" failure
  caused by an `aria-label` on the cards and on the brand link.
- **Token contrast:** `tests/unit/contrast.test.ts` reads the design tokens out of `globals.scss` and
  asserts ≥ 4.5:1 for all text colours (including method badges on their own tint) and ≥ 3:1 for input
  boundaries and status dots, in both themes.
- **Keyboard and focus:** one tab stop per card with a visible focus ring (asserted by the keyboard E2E
  test), a skip link, semantic `<nav>`/`<main>` landmarks, `aria-current` on the active category and
  view, `aria-live` result counts, labelled inputs with `aria-invalid` and `role="alert"` errors, and a
  native `<dialog>` with `aria-labelledby` and an autofocused Cancel button for deletion.
- **Copy buttons:** the accessible name starts with the visible label ("Copy path /schedules" /
  "Copied path /schedules", WCAG 2.5.3), the outcome is announced through a polite live region rather
  than colour alone, and the button keeps a ≥ 24 px target (WCAG 2.5.8).
- **Confirmation banner:** `role="status"` announces the message, the dismiss button is a real button
  with an accessible name, and the banner never traps the user in a state they cannot clear.
- **Not verified here:** no screen-reader pass (VoiceOver/NVDA), no 400 % zoom/reflow check, no user
  testing of the copy. Those are the next steps before anyone calls it "WCAG compliant".

---

## 12. CI

`.github/workflows/ci.yml`, three parallel jobs on every push and pull request:

1. **quality** — `npm ci`, `prisma generate`, Prettier check, ESLint (`--max-warnings 0`),
   `tsc --noEmit`, unit tests.
2. **integration** — Postgres 19 service container, creates `apihub_test`, runs the integration suite.
3. **e2e** — Postgres 19 service container, `migrate deploy` + `db:seed`, installs Chromium, builds and
   starts Next.js on the E2E port, runs Playwright (including the axe scan) and uploads the report on
   failure.

`npm` lockfile caching comes from `actions/setup-node`, and `concurrency` cancels superseded runs.

---

## 13. Assumptions and trade-offs

The brief asks for reasonable assumptions where the requirements are unclear, **each listed with its
trade-off**. This section is that answer, in three parts:

- **13.1** every stack choice, with the alternatives that were rejected and why
- **13.2** the assumptions the brief left silent, each with the cost it buys (the list a reviewer probes)
- **13.3** the read-only MCP adapter, documented and deliberately not built
- **13.4** what was borrowed from a parallel prototype, and how AI tooling was used

### 13.1 Stack decisions: what was compared

Each row names the alternative, what it would have bought, and why it lost **for this application**. The
reasons are specific to a single-user catalogue of ~21 APIs; a different scale changes several verdicts.

**Frontend framework**

| Option                               | What it buys                                                                                           | Why not here                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js 16 App Router (chosen)**   | Server-rendered reads and Node route handlers in one app; RSC means no browser fetch for the catalogue | —                                                                                                                                   |
| Next.js Pages Router                 | Simpler mental model, more examples                                                                    | No Server Components, so reads would need an API round trip or `getServerSideProps`; the App Router is the current default          |
| Vite + React SPA                     | Fastest dev loop, smallest runtime                                                                     | Empty first paint, a loading state per view, no HTML for crawlers, and a separate server for the REST API                           |
| Spring Boot (Thymeleaf or React SPA) | One JVM language, mature enterprise auth/ecosystem                                                     | Two runtimes or a second front end; the brief specifies a React + Node stack, and JSON plumbing is far heavier than a route handler |
| Remix / React Router 7               | Excellent data loading and progressive enhancement                                                     | Same class of solution as the App Router with a smaller ecosystem here; no reason to deviate from the requested stack               |

**Styling**

| Option                                            | What it buys                                                                           | Why not here                                                                                                                                                          |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SCSS Modules + CSS custom properties (chosen)** | Scoped class names, one token block for both themes, no runtime cost, plain CSS output | —                                                                                                                                                                     |
| Plain global CSS                                  | Zero tooling                                                                           | No scoping; collisions across 16 components, and no `@use` sharing for the shared mixins                                                                              |
| Tailwind                                          | Fast composition, enforced scale                                                       | Utility strings in 16 components make the endpoint table and the dark-mode block harder to read; the design is a handful of reused surfaces, not bespoke combinations |
| MUI / Bootstrap / Chakra                          | Accessible components out of the box, fast CRUD screens                                | Ships a look and a JS bundle to override; the brief is a restrained portal, and every override fights the library's theme                                             |
| CSS-in-JS (styled-components/emotion)             | Colocated styles, dynamic theming                                                      | Runtime style injection on a server-rendered page, extra bundle, and theme state to hydrate — the opposite of "one token block, no state"                             |

**Data access**

| Option                                 | What it buys                                                                                                    | Why not here                                                                                                        |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Prisma 7 + driver adapter (chosen)** | Typed queries from one schema file, migrations as files, `_count` and relation filters without hand-written SQL | —                                                                                                                   |
| Drizzle                                | SQL-shaped API, smaller runtime, easy `EXPLAIN`-friendly queries                                                | More SQL-shaped ergonomics than this CRUD needs, and migrations/generate are less turnkey                           |
| TypeORM                                | Familiar repository/entity style, wide adoption                                                                 | Decorator-heavy models, weaker type inference on relations, and a history of migration edge cases                   |
| Knex + `pg` / raw SQL                  | Total control, smallest abstraction                                                                             | Loses the schema-as-contract: duplicate `(apiId, method, path)` and cascade would have to be re-implemented by hand |
| `apis.json` on disk                    | No database at all                                                                                              | Hand-rolled filtering, locking and atomic writes — more code, more assumptions, no SQL                              |

**Database**

| Option                                | What it buys                                                                                        | Why not here                                                                                                                                                  |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL 19 via Docker (chosen)** | SQL search, relation counting, `GROUP BY` categories, a real CI service container, disposable state | —                                                                                                                                                             |
| SQLite                                | Zero infrastructure, one file                                                                       | Case-insensitive `LIKE` differs from `ILIKE`, no `enum` type, and concurrent writes are a different model; kept as the documented fallback (one adapter swap) |
| MongoDB / document store              | Flexible endpoint arrays                                                                            | The data is relational (API → endpoints) and the requirements are search/sort/filter/paginate; no advantage worth a second engine                             |
| In-memory store                       | Simplest possible demo                                                                              | Wipes on restart, demonstrates nothing about persistence                                                                                                      |

**Validation**

| Option                            | What it buys                                                                                         | Why not here                                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Zod 4 (chosen)**                | One schema for the form, the REST layer and the seed; `safeParse` + `z.infer`; excellent error paths | —                                                                                                 |
| Yup                               | Mature, form-library friendly                                                                        | Weaker TypeScript inference, and no shared story for parsing the seed fixture                     |
| Joi                               | Rich rule set, battle-tested on Node                                                                 | Runtime-first API with heavier types; awkward to share with a form                                |
| Valibot                           | Very small bundle via tree-shaking                                                                   | Bundle size is irrelevant on the server, and the ecosystem is thinner                             |
| class-validator                   | Natural fit with class-based DTOs                                                                    | Requires decorators and classes for data that is already plain objects                            |
| Types only, no runtime validation | No dependency                                                                                        | Types vanish at runtime; the REST API is public to any consumer, so the boundary must be enforced |

**API surface**

| Option                                        | What it buys                                                            | Why not here                                                                                                                              |
| --------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **REST route handlers under `/api` (chosen)** | Plain HTTP any client can call; the contract is inspectable with `curl` | —                                                                                                                                         |
| tRPC                                          | End-to-end types with no schema file                                    | Couples every client to this TypeScript server; no third-party or agent consumer could use it                                             |
| GraphQL                                       | One flexible endpoint, field selection                                  | A schema layer and resolver plumbing for a catalogue with seven routes                                                                    |
| Server Actions only                           | Least code for the editor                                               | Hides the REST contract the brief asks for, and couples the form to React serialisation                                                   |
| OpenAPI-first codegen                         | Spec as the source of truth, generated clients                          | More ceremony than a fixture import needs today; the Zod schemas are the natural source to generate the spec **from** (see §13.3 and §16) |

**Tests**

| Option                             | What it buys                                                                                        | Why not here                                                                                                                                             |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vitest + Playwright (chosen)**   | No transform config, native ESM/TS, ~0.3 s for 115 unit tests; Playwright for real browsers and axe | —                                                                                                                                                        |
| Jest                               | The default in most React estates (and the JD names it)                                             | Needs a transform/ESM configuration for the same result; if the team's estate is Jest, following it is the right call — the tests are framework-agnostic |
| `node:test`                        | Zero dependencies                                                                                   | No watch-mode ergonomics, no DOM environment, no assertion helpers worth the savings                                                                     |
| Cypress                            | Strong DX for E2E                                                                                   | Slower on CI, weaker multi-tab/network control, and axe integration is less direct than Playwright's                                                     |
| Unit tests only, mock the database | Fast and hermetic                                                                                   | Would never have caught the seed contract or the FK cascade; the bugs that matter here are in SQL and in the seed                                        |

**CI/CD and delivery**

| Option                                                             | What it buys                                                                               | Why not here                                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| **GitHub Actions (chosen)**                                        | Three parallel jobs, service containers, native to the chosen host, free for a public repo | —                                                                                                                        |
| GitLab CI / Jenkins / Azure DevOps / CircleCI                      | Equivalent capability                                                                      | All of them need a hosted runner and a second account; nothing in this pipeline needs their extra features               |
| No CI, pre-commit only                                             | Fastest to set up                                                                          | The integration and E2E suites need a database and a browser — that is CI's job, not a hook's                            |
| **Docker Compose for the database (chosen)**                       | Reproducible engine version, disposable state, healthcheck gates startup, same image in CI | —                                                                                                                        |
| Local PostgreSQL install                                           | No container overhead                                                                      | Version drift between machines and CI; this machine already had a native PostgreSQL squatting on 5432 (hence port 5434)  |
| Azure App Service / Container Apps + Azure Database for PostgreSQL | Where this would actually run at SAS                                                       | Correct for production, overkill for a local demo; the app is already container-friendly and has a health endpoint (§16) |
| Vercel                                                             | Zero-config Next.js hosting                                                                | No Postgres in the same platform; the demo would still need a database                                                   |

**Authentication and authorisation**

| Option                                                                                           | What it buys                                              | Why not here                                                                                                                       |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **None, with `internal` as a visibility flag (chosen for scope)**                                | Keeps the demo honest and the brief in scope              | Anyone who can reach the app can mutate the catalogue — stated as the first next step, not as a feature                            |
| Auth.js / NextAuth                                                                               | Sessions and OAuth providers quickly                      | Real value only with a user model, which the brief does not define                                                                 |
| OAuth 2.0 + OIDC + RBAC (authorization code + PKCE, cookie session, policy in the service layer) | The correct production answer, and what the role asks for | Needs an identity provider and a user/role model; documented in §16 with the exact first rule (`internal` → per-role write policy) |

**Data flow, search, paging, ids** (smaller decisions in the same spirit)

| Decision        | Chosen                                                                    | Alternative and why not                                                                                          |
| --------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Reads           | Server Components call the service in-process                             | Browser fetch: a round trip, an empty first paint, no HTML without JS (§5.1)                                     |
| Writes          | Client components → REST → service                                        | Server Actions: hides the REST contract (§5.1)                                                                   |
| Response shapes | `SUMMARY_SELECT` / `DETAIL_SELECT`                                        | One fat payload: 18.5 KB instead of 4.3 KB for the same 21 APIs (§5.2)                                           |
| Search          | `ILIKE '%q%'` across four fields + endpoint relation                      | `tsvector`/`pg_trgm`: the right answer at thousands of rows, a migration away; relevance ranking is out of scope |
| Paging          | Offset (`?page=`, capped 50)                                              | Keyset: stable at depth, but loses `?page=7` as a shareable URL                                                  |
| Ids             | Slug primary key, retry with a random suffix on collision                 | UUID/cuid: unreadable URLs, and the fixture already ships slugs                                                  |
| Seed            | `db:seed` imports missing rows, `db:restore` resets, one transaction each | `prisma db push` or SQL fixtures: neither can express "import what is missing without touching edits"            |
| Client fetch    | 60-line `requestJson` returning a discriminated union                     | TanStack Query/SWR: caching and retries we do not need when the server renders the data                          |
| Client state    | The URL                                                                   | Zustand/Redux/context: a second source of truth for state that must be shareable anyway                          |
| Accessibility   | axe in CI + token-contrast unit test + keyboard E2E                       | Manual-only review: regressions arrive silently; paid auditing tools: unnecessary at this size                   |
| Language        | TypeScript 6 `strict` + `noUncheckedIndexedAccess`                        | JavaScript with JSDoc: no contract at the boundary; TS 7 (native) is not supported by Next 16's peer range yet   |
| Repo layout     | Single app                                                                | Monorepo/turborepo: one deployable, no shared packages to justify the tooling                                    |
| i18n            | None                                                                      | `next-intl`: the brief is a single-language internal catalogue (§13.2 item 24)                                   |

### 13.2 Assumptions where the brief was silent

Each item is an assumption the brief did not settle, and the trade-off it buys. These are the ones a
reviewer probes.

1. **`apis.json` is a seed, not a live data source.** The database is the runtime source of truth.
   Trade-off: editing the JSON does not change the running app until `npm run db:seed` (which imports
   only what is missing, so it is safe to run at any time).
2. **`db:seed` never overwrites; `db:restore` is explicit.** Trade-off: someone who _wants_ fixture
   values back must run the restore command (or `db:reset`). Destructive behaviour is never implicit.
3. **"About 20 APIs" is 21 records / 117 endpoints / 6 categories.** The brief says the full list is in
   the file, so the file wins; the UI shows live totals rather than a hard-coded number.
4. **The whole card is one link, including its visible text as the accessible name.** Trade-off: that
   name is the full card content (verbose when tabbing through ten cards) — the alternative, an
   `aria-label` such as "Scheduler API details", _fails_ WCAG 2.5.3 because the visible text is not in
   the name. Verbosity was the smaller accessibility cost.
5. **Cards show no endpoint previews and no actions.** Trade-off: less information at a glance; in
   exchange the list response stays ~205 bytes per API, the card is a single link with no nested
   targets, and Edit/Delete sit where the data is (the detail page).
6. **Summary vs detail responses are deliberately different shapes.** Trade-off: clients make two calls
   when they need everything (list, then detail) instead of one oversized payload; in exchange the
   catalog page transfers 4.3 KB instead of 18.5 KB for the same 21 APIs, and the gap grows with
   endpoint count.
7. **Reads are Server Components; writes go through the REST API.** Trade-off: two entry points into one
   service and no browser-side read cache; in exchange there is no internal HTTP hop, the HTML arrives
   ready, and the REST contract stays honest for other consumers (§5.1).
8. **Return navigation uses a validated `from` parameter.** Trade-off: detail URLs carry a query
   parameter; in exchange the filtered/sorted/paginated catalog is restored exactly, even after a
   reload or when the link is shared, without relying on `history.back()` or `document.referrer`.
9. **`Api.id` is a slug and is not editable.** Readable URLs, no lookup table. Trade-off: renaming an API
   leaves its URL unchanged — deliberate, because otherwise every rename breaks a shared link.
   Collisions get a random suffix; names are unique, so rename collisions return `409`.
10. **Endpoint order is stored (`position`)** instead of sorting by path. Trade-off: one extra column
    and a re-write on PATCH; in exchange the reference page mirrors the fixture, which is the order a
    developer expects (`/jobs` before `/jobs/{jobId}`).
11. **Endpoints live in their own table.** Trade-off: two models and a cascade instead of a JSON column;
    in exchange, search, counting and method filtering happen in SQL and duplicates are rejected by the
    database.
12. **Search and sorting are server-side; the URL is the state.** Shareable, bookmarkable, refresh-safe,
    and the sidebar/pagination work without JavaScript. Trade-off: typing costs a round-trip (mitigated
    with a 300 ms debounce) and there is no fuzzy/relevance ranking — it is a plain case-insensitive
    `contains`.
13. **HTTP method is a filter, not a free-text search.** Trade-off: you pick from a list instead of
    typing "delete"; in exchange `q=get` does not match every API in the catalog.
14. **`internal` is a visibility flag, not access control.** There is no authentication in scope.
    Trade-off: anyone who can reach the app can mutate the catalog. A real deployment needs auth,
    per-role authorization and an audit trail.
15. **PATCH with `endpoints` replaces the whole list.** This matches the editor, which always submits
    every row in display order. Trade-off: no per-endpoint concurrency control — last write wins.
16. **No optimistic UI.** After a mutation the component calls `router.refresh()` and waits for the
    server render. Trade-off: tens of milliseconds of extra latency in exchange for never showing a
    state the database does not have.
17. **A post-mutation notice is the one URL parameter that is deliberately _not_ state.** `?notice=…`
    exists only so the server can render the confirmation on the first paint; the client removes it
    immediately (§5.4). Trade-off: the message is not part of a shared link — which is the point, since
    it describes an action the sharer took, not something the recipient can act on.
18. **Categories are free text** rather than a lookup table or an autocomplete list. Trade-off:
    "Compute" and "compute" become two categories; the filter is case-insensitive to soften that, and a
    category lookup with an admin screen is listed in §16.
19. **Pagination defaults to 10 rows, capped at 50.** `pageSize` is part of the URL contract so a
    reviewer can ask for `?pageSize=50` live.
20. **No endpoint pagination on the detail page.** The largest API has 10 endpoints; a second paginator
    would add noise without protecting anything.
21. **Docker publishes PostgreSQL on host port `5434`, not `5432`.** This machine already runs a native
    PostgreSQL on 5432, and Docker's port mapping is shadowed by it.
22. **`prisma.config.ts` registers the seed and the datasource URL.** Prisma 7 dropped the
    `package.json#prisma.seed` field, no longer reads `DATABASE_URL` from the schema at CLI time, and
    no longer loads `.env` by itself — hence the explicit `dotenv/config` there and in `prisma/seed.ts`.
    Prisma 7 is also ESM-only and generates the client into `src/generated/prisma` instead of
    `node_modules`, so generation is wired into `setup` and `postinstall`.
23. **Theme follows the OS** (`prefers-color-scheme`) with no manual toggle. Trade-off: no in-app
    switch, but zero theme state to hydrate and both palettes are one token block.
24. **No i18n, no analytics, no feature flags.** Out of scope for a 20-minute demo.
25. **Dates are real UTC ISO strings, rendered in UTC.** The fixture has no dates, so seeded rows share
    the import time; editing an API is the only thing that moves `updatedAt`.
26. **The API returns one error envelope, not RFC 7807** (`application/problem+json`). One predictable
    shape is easier for the form to consume.
27. **No root `loading.tsx` skeleton.** It would flush the shell before the page resolves, which turns a
    real `404` into a `200` with a not-found body. Correct status codes win over a skeleton.
28. **The detail page's empty endpoints state is defensive.** Validation requires at least one endpoint,
    so it is unreachable through the REST API; it exists for data that predates that rule.

### 13.3 A read-only MCP adapter (future, not implemented)

The structured REST responses and the shared service look like they were built for tooling, because
they were: `ApiSummary` and `ApiDetail` are plain, stable DTOs, and `listApis()` / `getApiById()` are the
only data access paths. A future **read-only MCP server** would not need new business logic:

| MCP tool          | Backed by                                                 | Input schema                                              |
| ----------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| `list_apis`       | `listApis({ q, category, method, sort, page, pageSize })` | the same Zod schema as the REST query (`parseListParams`) |
| `get_api`         | `getApiById(id)`                                          | `{ id: string }` — the slug returned by `list_apis`       |
| `list_categories` | `listCategories()`                                        | none                                                      |

The adapter would be a thin transport (stdio or HTTP) over the service, returning the same JSON the REST
layer returns, so the catalog UI, the REST API and an assistant would never disagree about an API. It is
**not implemented**: there is no MCP server, no OAuth flow and no cloud deployment in this project —
only the data contracts that would make one small to write.

### 13.4 Borrowed decisions and AI assistance

This project was built next to a second prototype of the same brief (`sas-APIHub-codex`, Next.js 16 +
Prisma 7, client-side data fetching). Four things were deliberately borrowed from it: the
**non-destructive seed plus explicit reset**, the **random-suffix id fallback**, **explicit endpoint
`position`**, and the **card + category-sidebar layout** (re-styled on this project's blue tokens). This
refinement deliberately diverged again: cards no longer carry endpoint previews or actions, and reads
stay on the server rather than in the browser — the trade-offs are recorded above.

#### About AI assistance

AI tooling was used to scaffold this project. The code is small and commented sparingly — a one-line
note per module where the intent is not obvious, plus a handful of inline notes on the parts that bite
(the id retry, the `?notice=` cleanup). The reasoning behind the design lives in this README (§5, §13)
rather than in the source: `src/server/catalog.ts`, `src/lib/schemas/api.ts`, `src/lib/list-params.ts`,
`src/lib/links.ts` and `prisma/seed.ts` are still the files to read closely, and
`tests/integration/seed.test.ts` proves the seed behaviour.

---

## 14. Scripts

| Script                                        | What it does                                                                                   |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run setup`                               | env file → Postgres → migrate → import → test database                                         |
| `npm run dev` / `build` / `start`             | Next.js dev / production build / serve                                                         |
| `npm run lint` / `typecheck` / `format:check` | ESLint flat config (`--max-warnings 0`), `tsc --noEmit`, Prettier                              |
| `npm test`                                    | Unit tests (no database)                                                                       |
| `npm run test:integration`                    | REST + Prisma + seed contract against `apihub_test`                                            |
| `npm run test:e2e`                            | Playwright on port 3001, reusing the running app (incl. axe); `CI=1` builds and serves on 3100 |
| `npm run db:up` / `db:down`                   | Start / stop the Postgres container                                                            |
| `npm run db:seed`                             | Import missing fixture records (never overwrites)                                              |
| `npm run db:restore`                          | Restore the original demonstration state                                                       |
| `npm run db:reset`                            | Recreate the schema and restore                                                                |
| `npm run db:migrate` / `db:deploy`            | Prisma migrate (dev) / deploy                                                                  |
| `npm run db:generate`                         | Regenerate the Prisma client into `src/generated/prisma`                                       |
| `npm run db:studio`                           | Prisma Studio                                                                                  |
| `npm run format` / `test:watch`               | Prettier write / Vitest in watch mode                                                          |
| `postinstall`                                 | `prisma generate` — runs on `npm install`, no database required                                |

---

## 15. Troubleshooting

| Symptom                                         | Fix                                                                                                                                                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Can't reach database server`                   | `npm run db:up`; check `DATABASE_URL` port matches the compose mapping (`5434`).                                                                                                                                                     |
| Port 5434 already allocated                     | Change the host port in `docker-compose.yml` and `.env`.                                                                                                                                                                             |
| `P1010: denied access`                          | Something else is bound to the port (often a native PostgreSQL on 5432) — align the ports.                                                                                                                                           |
| `Another next dev server is already running`    | Next 16 locks the dev directory to one `next dev`. Playwright reuses an app already on 3001; to start its own, stop that one first (`lsof -ti tcp:3001 \| xargs kill`) or run `CI=1 npm run test:e2e` (production build, reuse off). |
| E2E cannot start the server                     | `E2E_PORT=3100` if 3001 is held by another app; `CI=1` already does that and serves a production build.                                                                                                                              |
| Demo data was edited                            | `npm run db:restore` (keeps the schema) or `npm run db:reset` (recreates it).                                                                                                                                                        |
| A detail page shows an unexpected "back" target | The `?from=` value came from the link that opened it; the catalog root is the fallback.                                                                                                                                              |

---

## 16. Next steps

Authentication and per-role authorization (the `internal` flag is the natural first rule), per-endpoint
CRUD (`PUT /apis/:id/endpoints`), drag-to-reorder endpoints that rewrites `position`, OpenAPI import so
the catalog is generated rather than entered, a category lookup table with an admin screen,
`If-Match`/ETag for concurrent edits, an audit log for mutations, keyset pagination once the catalog
outgrows `OFFSET`, response caching/`revalidateTag` for the list page if the data stops changing every
minute, and the read-only MCP adapter described in §13.3.

---
