# PollCall — Group Polls, Settled

Create a poll, share the link, and let your crew vote from their phones — no accounts, no backend, no database. Live results in the browser, voter suggestions the creator approves or declines, a winner reveal with a downloadable PNG share card, and a sudden-death tiebreaker when it is dead even.

## Features

- **Dashboard (`/`)** — Active (`My polls`) and `Closed` tabs with status badges, vote counts, closing countdowns, and a 6-template quick-start picker.
- **Poll Creator (`/new`)** — Question, 2–10 options (add, remove, reorder), closing presets (1 hour, tonight 7 PM, tomorrow 7 PM, custom, or no deadline), single/multi-choice, results visibility (`live`, `afterVote`, `afterClose`, `creator`), voter suggestions toggle, and 6 built-in templates.
- **Voting (`/poll/[id]`)** — Phone-first ballot with name + deterministic DiceBear avatar, vote editing without duplicate ballots, and live results.
- **Suggestions** — Voters suggest new options; creators approve (joins with 0 votes) or decline.
- **Winner Reveal & Sudden-Death (`/poll/[id]/reveal`)** — Winner card with backers, Canvas-generated PNG share card download, reopen control, and a 15-minute sudden-death runoff poll on ties.
- **Present Mode (`/poll/[id]?present=1`)** — Full-screen live results view with no voting controls.
- **Theme & Accessibility** — Light/dark paper theme persisted locally (`prefers-color-scheme` fallback), keyboard-operable controls, ARIA live regions, `prefers-reduced-motion` support, and axe-core verified at desktop (`1280x800`) and mobile (`360x800`).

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

No environment variables or secrets are required. See [`.env.example`](.env.example) for optional dev-only LAN origin configuration (`ALLOWED_DEV_ORIGINS`).

## Persistence & Cross-Tab Sync

- State is stored in browser `localStorage` under `pollcall:v1` (`StoreData` schema version `1`).
- First visit seeds one labeled sample poll (`"Pizza night: what are we ordering?"`) with sample votes and one pending suggestion.
- Multiple tabs in the same browser stay in sync via `storage` events.
- JSON backup export/import and `"Reset to sample"` are built into the dashboard footer.
- **Scope note:** There is no server sync in v1; poll links resolve within the browser/device holding the store (or any browser where a backup JSON was imported).

## Project Structure

```text
app/
  layout.tsx            # Root layout, Google Fonts (Bricolage Grotesque, Inter), ThemeScript
  page.tsx              # Dashboard (My polls / Closed, templates, backup export/import)
  new/page.tsx          # Poll creation page
  poll/[id]/page.tsx    # Voting, live results, suggestions, present mode
  poll/[id]/edit/       # Edit poll options and settings
  poll/[id]/reveal/     # Winner reveal, PNG share card, sudden-death tiebreaker
  error.tsx             # Route error boundary
  not-found.tsx         # 404 page
components/             # UI components (Header, PollCard, PollForm, PollPage, ShareCard, etc.)
lib/
  types.ts              # Core TypeScript types (Poll, Vote, Suggestion, StoreData)
  store.ts              # localStorage store, actions, cross-tab sync, backup import/export
  tally.ts              # Vote tallying, leader & tie detection
  templates.ts          # Built-in poll templates
  seed.ts               # Initial sample poll data
  time.ts               # Native Intl date/countdown formatting
  dicebear.ts           # Keyless DiceBear avatar URL builder
  __tests__/            # Vitest unit tests
e2e/
  smoke.spec.ts         # Playwright E2E + axe-core checks (1280px & 360px)
docs/
  ARCHITECTURE.md       # Data model, tally rules, and system design
```

## Deployment

### Node.js / Vercel

Deploy directly to Vercel or any Node.js 20+ host:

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

## Security & Quality

- `next.config.ts` disables `X-Powered-By` and sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy` headers on all routes.
- CI runs on every push and pull request to `main` via [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (`typecheck`, `lint`, `vitest`, `next build`, and `playwright` Chromium E2E).

## Contributing & License

- See [CONTRIBUTING.md](CONTRIBUTING.md) for development workflow and PR checks.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting.
- Licensed under the [MIT License](LICENSE).
