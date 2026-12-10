# Architecture

PollCall is a client-persisted Next.js 16 (App Router) application using React 19, TypeScript (strict), and Tailwind CSS 4.

## Data Model (`lib/types.ts`)

All state is stored under `localStorage` key `pollcall:v1` as `StoreData`:

- `version`: Schema version (`1`).
- `ownerId`: Local creator identifier generated per browser store.
- `identity`: Current voter identity (`id`, `name`, `avatarSeed`), or `null` if unset.
- `polls`: Array of `Poll` objects (`open`, `closed`, `reveal`, `tiebreak`).
- `votes`: Array of `Vote` records keyed logically by `(pollId, voterId)`. Changing a vote replaces `optionIds` on the existing record rather than appending duplicates.
- `suggestions`: Array of `Suggestion` records (`pending`, `approved`, `declined`).
- `seeded`: Boolean preventing re-seeding after user edits or resets.

## Core Modules

- `lib/store.ts` — Manages `localStorage` reads/writes, `useSyncExternalStore` subscription, cross-tab `storage` event synchronization, JSON backup export/import, and sample reset.
- `lib/tally.ts` — Pure functions for computing per-option vote counts, percentages, leading option(s), and tie detection.
- `lib/time.ts` — Native `Intl` date/time formatting and deadline presets (`1h`, `tonight 7 PM`, `tomorrow 7 PM`, custom, none).
- `lib/dicebear.ts` — Generates deterministic DiceBear `adventurer` SVG avatar URLs (`https://api.dicebear.com/9.x/adventurer/svg?seed=...`).

## Routing (`app/`)

- `/` — Dashboard (`My polls` / `Closed`, template launcher, JSON backup/restore).
- `/new` — Poll creation form (`PollForm`).
- `/poll/[id]` — Voting interface, live results, suggestion submission/moderation, and `?present=1` presentation mode.
- `/poll/[id]/edit` — Creator editing for poll question, options, and closing rules.
- `/poll/[id]/reveal` — Winner reveal, backer list, Canvas PNG share card export, reopen action, and sudden-death tiebreaker creation (`15m` runoff with tied options only).
- `/not-found` & `/error` — Branded 404 and route error boundary views.

## Security Headers (`next.config.ts`)

All routes emit:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `poweredByHeader: false`
