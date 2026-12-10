# Contributing to PollCall

Thanks for contributing!

## Local Setup

1. Use Node.js 20+ (`.nvmrc` targets `22`).
2. Install dependencies:
   ```bash
   npm ci
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```

## Required Checks Before Opening a PR

```bash
npx next typegen
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

## Guidelines

- Keep changes focused and minimal.
- Preserve accessibility budgets: keyboard-operable controls, visible focus states, `prefers-reduced-motion`, and clean `axe-core` runs at both `1280x800` and `360x800`.
- Update tests in `lib/__tests__/` or `e2e/smoke.spec.ts` when changing behavior.
