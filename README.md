# Code to Scale — Interactive System Design Studio

An interactive **System Design** learning platform by **[Code to Scale](https://www.youtube.com/channel/UCj5HIAuPvrH0UJg0TLys5_w)** featuring 20 comprehensive modules (159 visual lessons), 2.5D isometric architecture diagrams, embedded YouTube deep-dive episodes, 6 real-world FAANG case studies, a Back-of-the-Envelope Capacity Estimator, a 45-minute Mock Interview Simulator, Cheatsheets, and an interactive **3D System Design Lab**.

## Highlights

- **20 Modules · 159 Visual Lessons** with step-by-step 2.5D isometric diagrams, Deep Dive explanations, trade-offs, quizzes, and SEO-friendly static routes (`/learn/[slug]/`).
- **Curated Study Tracks**: `All (159)`, `7-Day Interview (25)`, `Backend Core`, and `Distributed & Scale`.
- **6 Real-World Production Case Studies**: Flash-Sale Inventory & Checkout Engine, Real-Time Fraud Detection Pipeline, Enterprise LLM API Gateway, Distributed Job Orchestrator, Multi-Tenant Real-Time Analytics Engine, and Real-Time Collaborative CRDT Sync Engine.
- **Interview Tools Hub**: Live Capacity Estimator (QPS, Peak QPS, Storage, Bandwidth, Cache RAM), 45-minute Mock Interview Simulator with 4-phase timer + whiteboard scratchpad + self-grading rubric, and Architecture Cheatsheets.
- **Context-Aware 3D System Design Lab**: Interactive simulation of Load Balancer failover, Redis cache hit/miss, Idempotency-Key retries, and Transactional Outbox.
- **Progress Backup & Restore**: Export/import learning progress as JSON directly from the sidebar.

## Architecture

```text
system-design-lab/
├── app/                         # Next.js App Router entrypoints
│   ├── layout.jsx               # Fonts, Open Graph metadata, favicons, theme hydration
│   ├── page.jsx                 # Academy home
│   ├── lab/page.jsx             # React System Design Lab
│   └── learn/[slug]/page.jsx    # 159 statically prerendered SEO lesson routes
├── src/
│   ├── styles/globals.css       # Carbon Tech (Dark) & Ice Blueprint (Light) design tokens
│   ├── lib/                     # Pure helpers (brand.js, storage.js, text.js)
│   ├── hooks/                   # useStudioState.js, useKeyboardNav.js
│   ├── data/                    # Curriculum, 20 modules, 159 lessons, deep dives, videos, tracks, case studies
│   └── components/              # Feature-oriented UI (layout, learn, cases, practice, tools, cheatsheets, lab)
├── public/
│   ├── logo.jpg                 # Code to Scale brand logo & favicons
│   └── lab/                     # 3D Lab simulation engine, challenge data & Ollama client
├── tests/                       # Node built-in unit & integrity tests
└── .github/workflows/ci.yml     # Automated CI (test + static build)
```

The Lab is available at `/lab/` and inside Studio. Legacy `/sandbox.html` links forward to `/lab/`, including query parameters.

## Architecture Playground

Open `/playground/` for a blank project. Create and name multiple diagrams, select items with Shift-click, and use the editor toolbar to align components, add notes or group items in frames. Alt-drag or middle-drag pans the canvas.

Projects are saved in the current browser. Export JSON to share an editable project, or export the active diagram as SVG, PNG or JPG. **Examples** opens the 20,000-connection chat test as a separate project. Simulation is optional, and local Ollama can review a diagram with or without simulation results.

## Development Commands

```bash
npm install      # Install dependencies
npm run dev      # Run Next.js dev server
npm test         # Run curriculum, case studies & 3D lab engine tests
npm run build    # Export static production site to out/
npm start        # Serve static build locally
```
