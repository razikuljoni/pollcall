# PollCall — Group Polls, Settled

Create a poll, share a 6-character short link or QR code, and let your crew vote from their phones — no accounts, no setup. Live SSE results, voter suggestions the creator approves or declines, ranked-choice instant-runoff voting, option image thumbnails, a winner reveal with PNG/CSV export, and a sudden-death tiebreaker when it is dead even.

## Features

- **Dashboard (`/`)** — Active (`My polls`) and `Closed` tabs, a **Join with code** field, 6 quick-start templates, and JSON backup export/import.
- **Poll Creator (`/new`)** — Question, 2–10 options (add, remove, reorder, optional `https://` image URLs), closing presets (1 hour, tonight 7 PM, tomorrow 7 PM, custom, or no deadline), **Single**, **Multi-choice**, or **Ranked choice** (instant-runoff), results visibility (`live`, `afterVote`, `afterClose`, `creator`), and voter suggestions toggle.
- **Short Share Links & Redirects (`/p/[code]`)** — Polls get a unique 6-character base62 code (without lookalikes `0O1lI`). Legacy `/poll/[id]` UUID links redirect server-side to `/p/[code]`.
- **Live Results (SSE + Fallback)** — `/api/polls/[code]/stream` pushes updates over Server-Sent Events as votes and suggestions arrive, with automatic refetch on reconnect and a 5-second polling fallback.
- **QR, Join Code & Embed** — Client-side QR code popover (`qrcode`), copyable `<iframe>` embed snippet (`?embed=1`), and QR + join code header in **Present mode** (`/p/[code]?present=1`).
- **Winner Reveal, IRV & CSV Export (`/p/[code]/reveal`)** — Winner card with backers, Canvas-generated PNG share card, round-by-round instant-runoff elimination breakdown for ranked polls, creator-only CSV export (`Voter,Options,Time`, no voter IDs), reopen control, and a 15-minute sudden-death tiebreaker.
- **Theme & Accessibility** — Light/dark paper theme (`prefers-color-scheme` fallback), keyboard-operable controls, ARIA live regions, `prefers-reduced-motion` support, and `axe-core` verified at desktop (`1280x800`) and mobile (`360x800`).

## Quick Start

Requires **Node.js 20+** (tested on Node 22 / 24) and **npm**.

```bash
npm install
npm run dev        # http://localhost:3000
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server (Turbopack) |
| `npm run build` | Build production bundle |
| `npm run start` | Serve production build on port 3000 |
| `npm run typecheck` | Run TypeScript strict type check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`eslint-config-next`) |
| `npm test` | Run Vitest unit tests (`TZ=UTC vitest run`) |
| `npm run test:e2e` | Run Playwright E2E + axe-core accessibility tests |
| `npm run check` | Run `typecheck`, `lint`, and `test` sequentially |

No external database, environment variables, or secrets are required. See [`.env.example`](.env.example) for optional dev-only LAN origin configuration (`ALLOWED_DEV_ORIGINS`).

## Architecture & Persistence

- **Server Store (`lib/server-store.ts`)** — Stores polls, short codes, ballots, and suggestions in-memory with atomic temp-file hydration (`os.tmpdir()/pollcall-server-store.json`) and sliding-window rate limiting (10 writes / 10s per IP per poll, returning `429` with `Retry-After`).
- **API Routes (`app/api/polls/**`)** — REST endpoints for creating polls, fetching/patching by code or UUID, casting/updating ballots, moderating suggestions, closing/reopening, creating tiebreakers, and streaming live updates (`GET /api/polls/[code]/stream`).
- **Client Cache (`lib/store.ts`)** — Stores voter identity (`pollcall:v1` in `localStorage`) and caches synced polls/ballots for instant UI rendering and cross-tab `storage` sync. The seeded `"Pizza night: what are we ordering?"` demo poll stays local-only and labeled `"Sample data"`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full data model and routing details.

## Deployment

### Node.js / Vercel

```bash
npm ci
npm run build
npm run start
```

### Docker

```bash
docker build -t pollcall .
docker run -p 3000:3000 pollcall
```

## Contributing & License

- See [CONTRIBUTING.md](CONTRIBUTING.md) for development workflow and PR checks.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting.
- Licensed under the [MIT License](LICENSE).
