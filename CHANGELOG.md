# Changelog

## Unreleased — Enterprise Architecture Standardization
- Migrated package management to Yarn Modern (`yarn@4.9.1`, `.yarnrc.yml`, committed `yarn.lock`, immutable installs).
- Added strict TypeScript (`tsconfig.json`, `src/lib/types.ts`), ESLint (`eslint.config.mjs` with `no-restricted-imports` from `public/`), Prettier, and `Makefile`.
- Fixed broken course YouTube CTA (`BRAND.youtubeChannelUrl`), added Ollama/TTS `AbortController` timeouts, and added loopback allowlist `validateLocalTtsUrl()`.
- Moved `public/lab/*.mjs` to `src/lib/lab/`, consolidated Ollama client into `src/lib/ollamaClient.js`, and routed `labController.mjs` storage through `src/lib/storage.js`.
- Decomposed `AiInterviewApp.jsx` into `SetupStage`, `CallRoomStage`, and `ReportStage`; split monolithic `globals.css` into `tokens.css`, `studio.css`, `academy.css`, and `interview.css`.
- Added multi-project Linux VPS Docker/Compose/Nginx templates, hardened GitHub Actions (`ci.yml`, `security-scan.yml`), ADR 0001, and operational documentation.
