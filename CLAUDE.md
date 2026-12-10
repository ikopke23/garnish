# garnish

React + TypeScript + Vite frontend for the recipe app. The backend is `../larder` (Go).

## Running locally

- Package manager is **bun**: `bun install`, `bun run dev` (port 5173), `bun run lint`.
- Backend: `cd ../larder && FRONTEND_BASE_URL=http://localhost:5173 go run .` (port 8080, uses `larder/.env`).
- `VITE_SSO_ENABLED=false bun run dev` hides the SSO button for local testing.

## Before finishing any UI change

- `bun run lint` runs ESLint plus `scripts/check-css-vars.mjs`, which fails on
  undefined CSS variables and mistyped inline units. Keep it passing.
- `bunx tsc -b` should be clean.
- Follow the guardrails at the bottom of `docs/ui-bug-log.md`. Log any UI bug
  you fix there, with its root cause and the guard that now prevents it.
