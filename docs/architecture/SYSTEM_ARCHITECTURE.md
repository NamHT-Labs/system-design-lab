# System Architecture — Code to Scale

## Overview
Code to Scale (`system-design-studio`) is a statically exported Next.js App Router web application (`output: 'export'`, `171` prerendered HTML routes) delivering interactive System Design lessons, 2D/3D load-test challenges, a freeform architecture playground, and a 120-minute AI Voice & Video Call Interview.

```mermaid
flowchart LR
  User["Learner Browser"] -->|"HTTPS / Static HTML, JS, CSS"| Proxy["Shared Nginx Reverse Proxy"]
  Proxy -->|"Internal Network :8080"| Web["system_design_lab_web (Unprivileged Nginx + out/)"]
  User <-->|"sd-* keys (Theme, Progress, Lab/Playground Drafts)"| LS["Browser localStorage"]
  User -->|"Optional Loopback / Private Tunnel"| Ollama["Local Ollama (qwen4)"]
  User -->|"Optional Loopback Allowlisted URL"| TTS["Local Neural TTS (or Web Speech API)"]
```

## Key Architectural Decisions
- **Static-First Delivery:** Zero runtime Node.js server or database required; all 171 routes (`/` + 5 courses + 159 lessons + `/lab/` + `/playground/` + `/interview/`) are prerendered at build time via Yarn Modern.
- **Modular Feature Boundaries:** Presentation components (`src/components/*`), pure domain/simulation engines (`src/lib/lab/`, `src/components/playground/*.mjs`), unified AI transport (`src/lib/ollamaClient.js`, `src/lib/interviewAi.js`), and scoped stylesheets (`src/styles/{tokens,studio,academy,interview}.css`).
- **Future Backend Path:** If user accounts or server-side progress sync are required later, add `apps/api` (Fastify + PostgreSQL + Flyway + Kysely) behind `/api/v1` without breaking existing static routes.
