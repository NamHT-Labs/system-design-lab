# Code to Scale — Enterprise Monorepo (Next.js + Fastify + PostgreSQL + Flyway + Kysely)

An interactive **System Design & Production Engineering** platform by **[Code to Scale](https://www.youtube.com/channel/UCj5HIAuPvrH0UJg0TLys5_w)** architected as a **Yarn Modern Workspaces Modular Monolith**:

- **Frontend (`@codetoscale/web`):** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Zod, React Hook Form, TanStack Query, Edison Light/Dark UI (`171` prerendered routes + dynamic API hydration).
- **Backend (`@codetoscale/api`):** Independent Fastify 5 + TypeScript REST API (`/api/v1/*`), Zod validation, RFC 9457 Problem Details, OpenAPI/Swagger (`/docs`), Pino structured logging, Helmet, CORS, Rate Limiting, `/health/live`, and `/health/ready`.
- **Database (`@codetoscale/database` + `database/`):** PostgreSQL 16, **Flyway** versioned SQL migrations (`V1`–`V3`), **Kysely** SQL-first repositories + `pg` bounded pool + `kysely-codegen`, and idempotent PostgreSQL seed (`database/seeds/seed.ts`).
- **Shared Contracts (`@codetoscale/contracts`):** Browser-safe Zod schemas & TypeScript DTOs shared between `@codetoscale/api` and `@codetoscale/web`.

## Monorepo Structure

```text
system-design-lab/
├── apps/
│   ├── web/                     # @codetoscale/web (Next.js App Router, Tailwind CSS, 159 lessons, Lab, Playground, AI Interview)
│   └── api/                     # @codetoscale/api (Fastify, Pino, OpenAPI, curriculum/labs/interviews/progress modules, Vitest)
├── packages/
│   ├── contracts/               # @codetoscale/contracts (shared Zod API schemas & DTOs)
│   └── database/                # @codetoscale/database (Kysely + pg pool + generated DB types)
├── database/
│   ├── migrations/              # Flyway SQL: V1__initial_curriculum_schema.sql, V2__labs_and_interviews_schema.sql, V3__learner_progress_and_projects.sql
│   └── seeds/seed.ts            # Idempotent PostgreSQL seeder (5 courses, 20 modules, 159 lessons, 6 case studies, 20 labs, jobs)
├── infrastructure/
│   ├── docker/{web,api,migration}/Dockerfile
│   ├── compose/{compose.yaml,compose.local.yaml,compose.prod.yaml}
│   └── nginx/codetoscale.conf.example
├── environments/{local,production}/.env.example
├── docs/                        # ADRs, architecture, module boundaries, security, VPS deployment, runbooks, REFACTORING_REPORT.md
└── .github/workflows/{ci.yml,security-scan.yml}
```

## Development Commands (Yarn Modern Exclusively)

Requires **Node.js 22+ LTS** with **Corepack** (`yarn@4.9.1` pinned in `package.json`).

```bash
corepack enable
yarn install --immutable   # Install all workspace dependencies
yarn build                 # Build contracts -> database -> api -> web (171 pages)
yarn typecheck             # Strict TypeScript check across all 4 workspaces
yarn lint                  # ESLint + boundary rules (no public/ or DB imports in web)
yarn test                  # Run Fastify API Vitest + Inject tests & Web 58-test suite
yarn dev:api               # Start Fastify API (default http://127.0.0.1:4000, Swagger /docs)
yarn dev:web               # Start Next.js frontend
yarn db:migrate            # Run Flyway SQL migrations via Docker Compose
yarn db:seed               # Seed PostgreSQL with all courses, lessons, labs & jobs
yarn db:codegen            # Regenerate Kysely types from migrated PostgreSQL
```

## GitHub Actions

| Check | Coverage |
| --- | --- |
| CI | Immutable Yarn install, lint, build, TypeScript checks, and API/Web tests. |
| Container Integration | Local and production Compose validation, API/Web/Flyway image builds, migrations on a fresh PostgreSQL database, and HTTP smoke tests. |
| Security Scan | High and critical dependency audit for production workspaces on PRs, pushes to `main`, and a weekly schedule. |

| Publish Docker Images | Manual main-branch promotion to GHCR after Container Integration passes for the commit. |
| Deploy VPS | Manual, digest-based deployment through the protected production environment. |

Dependabot checks workspace dependencies and GitHub Actions weekly. Container checks use a disposable database on the GitHub runner.
