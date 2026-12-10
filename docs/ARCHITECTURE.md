# Architecture

PollCall is a Next.js 16 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS 4 application.

## Server Store & API Routes

- `lib/server-store.ts`:
  - Maintains `polls`, `codes` (6-char base62 without `0O1lI`), `votes`, `suggestions`, sliding-window rate limits (10 req / 10s per IP per poll), and SSE stream subscribers.
  - Hydrates/persists atomically to `os.tmpdir()/pollcall-server-store.json` when writable.
- `app/api/polls/`:
  - `POST /api/polls` — Create poll, allocate unique 6-char code.
  - `GET / PATCH /api/polls/[code]` — Fetch or update poll bundle by code or UUID.
  - `POST /api/polls/[code]/votes` — Rate-limited ballot upsert (one ballot per `voterId` per poll).
  - `POST /api/polls/[code]/suggestions` & `.../approve` / `.../decline` — Rate-limited suggestion submission and creator moderation.
  - `POST /api/polls/[code]/close`, `.../reopen`, `.../tiebreak` — Lifecycle transitions and 15-minute sudden-death runoffs.
  - `GET /api/polls/[code]/stream` — Server-Sent Events stream pushing updates on every write.

## Client Store (`lib/store.ts`)

All local state is stored under `localStorage` key `pollcall:v1` (`StoreData` v1):

- Holds voter `identity` (`id`, `name`, `avatarSeed`), `ownerId`, and cached server polls/ballots/suggestions.
- Subscribes via `useSyncExternalStore` and cross-tab `storage` events.
- Silently migrates pre-existing local non-sample polls to `/api/polls` on dashboard load; failed uploads remain visible with `syncPending: true` and a retry action.

## Tallying & Export (`lib/tally.ts`)

- **Single / Multi-choice:** Counts unique option selections per ballot.
- **Ranked choice (`choiceType: "ranked"`):** `computeInstantRunoff` runs round-by-round instant-runoff elimination until a candidate exceeds 50% of active ballots or a tie remains.
- **CSV export:** `buildResultsCsv` formats `Voter,Options,Time` rows without exposing `voterId`.

## Routing (`app/`)

- `/` — Dashboard (`My polls` / `Closed`, Join with code, templates, JSON backup/restore).
- `/new` — Poll creation (`PollForm`).
- `/p/[code]`, `/p/[code]/edit`, `/p/[code]/reveal` — Canonical short-link poll, edit, and reveal pages (supporting `?present=1` and `?embed=1`).
- `/poll/[id]` — Resolves server UUIDs and redirects to `/p/[code]`; renders local sample/offline polls directly.
- `/not-found` & `/error` — Branded 404 and route error boundary views.
