# Contributing to Code to Scale

## Prerequisites
- Node.js 22+ LTS
- Corepack enabled (`corepack enable`) — Yarn `4.9.1` is pinned in `package.json`.

## Local Workflow
```bash
yarn install --immutable
yarn dev
```

## Required Checks Before Opening a Pull Request
```bash
yarn lint
yarn typecheck
yarn build
yarn test
```

## Conventions
- Use Yarn exclusively (no `npm` or `pnpm` lockfiles).
- Never import runtime modules from `public/`.
- Keep changes scoped, preserve `localStorage` backward compatibility, and update tests & docs when adding features or fixing bugs.
