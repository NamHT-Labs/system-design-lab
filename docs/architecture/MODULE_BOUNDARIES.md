# Module Boundaries

| Directory | Responsibility | Allowed Dependencies | Forbidden Dependencies |
| --- | --- | --- | --- |
| `app/` | Next.js App Router route entrypoints & static metadata (`generateStaticParams`) | `src/components/*`, `src/data/*`, `src/lib/*`, `src/styles/*` | `public/*` runtime imports |
| `src/components/` | Feature UI (home, courses, learn, cases, lab, playground, interview, tools) | `src/hooks/*`, `src/lib/*`, `src/data/*` | Direct `public/*` imports, raw `localStorage` |
| `src/hooks/` | Reusable client state & keyboard hooks (`useStudioState`, `useKeyboardNav`) | `src/lib/*`, `src/data/*` | Direct DOM/stage controllers |
| `src/lib/` | Pure helpers (`brand`, `text`, `storage`, `cvParser`, `ollamaClient`, `interviewAi`, `types.ts`) & `lab/` simulation engine | Browser/Web APIs (guarded for SSR) | React components (`src/components/*`) |
| `src/data/` | Static curriculum, 20 modules, 159 lessons, 6 case studies, 5 tracks, job catalog | Pure data modules only | Browser/DOM APIs, network calls |
| `src/styles/` | Scoped CSS (`tokens.css`, `studio.css`, `academy.css`, `interview.css`) imported via `globals.css` | CSS variables in `tokens.css` | — |

Boundary enforcement: `eslint.config.mjs` enforces `no-restricted-imports` against importing runtime modules from `public/`.
