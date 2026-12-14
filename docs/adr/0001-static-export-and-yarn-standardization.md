# ADR 0001: Yarn Modern Standardization & Static-Export Architecture Scope

- **Status:** Accepted
- **Date:** 2026-12-14

## Context
Code to Scale (`system-design-studio`) is a Next.js App Router interactive learning platform (`171` prerendered static pages) with browser-side persistence (`localStorage`) and optional local Ollama integration. Prior to standardization, the repository relied on an external symlinked `node_modules` directory, had no committed lockfile, ran mutable `npm install` in CI, imported runtime JS from `public/lab/`, and lacked ESLint/TypeScript gates.

## Decision
1. **Adopt Yarn Modern (`yarn@4.9.1`)** pinned via `packageManager` with `.yarnrc.yml` (`nodeLinker: node-modules`), committed `yarn.lock`, and `yarn install --immutable` in CI and Docker.
2. **Retain Next.js static export (`output: 'export'`)** as an accepted deviation from the full-stack Fastify + PostgreSQL + Flyway + Kysely profile because the product currently has no server-side persistence, user accounts, or multi-tenant data store.
3. **Enforce clean source boundaries** by moving `public/lab/*.mjs` to `src/lib/lab/`, consolidating Ollama calls in `src/lib/ollamaClient.js`, and enforcing `no-restricted-imports` via ESLint.
4. **Add incremental strict TypeScript** (`tsconfig.json` with `strict: true`) alongside ESLint and Prettier.

## Alternatives Considered
- Standing up Fastify + PostgreSQL + Flyway immediately: rejected per engineering standards ("do not add a database or backend to a product that does not require one").
- Staying on `npm` without a lockfile: rejected due to non-reproducible builds and machine-specific symlink coupling.

## Consequences
- Reproducible installs and builds across local dev, CI, and Docker.
- Clear migration path to add `apps/api` (Fastify + PostgreSQL + Flyway + Kysely) if user accounts or cloud progress sync are introduced in the future.
