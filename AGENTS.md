<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Code to Scale — AI Coding Agent Rules

## Core Engineering Rules
- Read existing code, `git status`, `README.md`, and `docs/adr/` before modifying files.
- Preserve existing business flows (159 lessons, 5 Academy tracks, 20 Design Lab incidents, Architecture Playground, 120-min AI Voice/Video Call Interview) and `localStorage` keys (`sd-theme`, `sd-progress`, `sd-lab-v1-*`, `sd-lab-solved-v1`, `playground-layout-v1`).
- Use **Yarn Modern (`yarn@4.9.1`) exclusively** (`corepack yarn ...`). Never introduce `npm` or `pnpm` lockfiles.
- Keep runtime source under `src/` and `app/`; never import runtime modules from `public/` (enforced by ESLint `no-restricted-imports`).
- Route all local Ollama HTTP calls through `src/lib/ollamaClient.js` with `AbortController` timeouts, and validate custom TTS URLs via `validateLocalTtsUrl()` (loopback HTTP/S allowlist).
- Route browser persistence through `src/lib/storage.js` (SSR-safe).
- Keep Edison design system tokens (`src/styles/tokens.css`) and cross-page `sd-theme` Light/Dark parity consistent across all routes.

## Safety & Verification
- Never commit secrets, disable/remove failing tests, suppress TypeScript errors without justification, or execute destructive Git (`git reset --hard`, force-push) or VPS/deployment operations without explicit authorization.
- Preserve uncommitted user changes in the working tree.
- Before claiming completion, run and report actual results for: `yarn lint`, `yarn typecheck`, `yarn build`, and `yarn test`.
- Do not add Fastify, PostgreSQL, Flyway, Kysely, or Redis unless backend persistence or user accounts are explicitly requested. If added in the future, follow `docs/adr/0001-static-export-and-yarn-standardization.md`.
