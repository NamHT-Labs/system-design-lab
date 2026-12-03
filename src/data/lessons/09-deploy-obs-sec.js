import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makeLesson(base, step) {
  return defineLesson({ ...base, steps: Array.isArray(step) ? step : [step] });
}

export const deployObsSecLessons = [
  // ======================== MODULE 17: DEPLOYMENT PATTERNS ========================
  makeLesson(
    {
      id: 'deployment-strategies-overview', moduleIndex: 17, title: 'Deployment Strategies Overview',
      subtitle: 'Trade-offs across Recreate, Rolling, Blue-Green, Canary, and Shadow releases.',
      duration: '7 min', difficulty: 'Beginner', tags: ['deployments', 'zero-downtime', 'release'],
      learnGoals: ['Match deployment strategy to risk tolerance, budget, and database compatibility', 'Contrast Rolling (zero extra infra), Blue-Green (instant cutover, 2x infra), and Canary (minimal blast radius)', 'Require automated health checks and backward-compatible contracts for every zero-downtime release'],
      exercise: 'Compare the infrastructure cost and rollback speed of Rolling vs Blue-Green vs Canary deployments.',
      quiz: [{ question: 'Which deployment strategy offers the SMALLEST blast radius for catching subtle production bugs on live user traffic?', options: ['Recreate (stop all, start new)', 'Canary Release (routing 1–5% of live traffic first)', 'Manual FTP overwrite', 'Big-bang database drop'], answer: 1, explain: 'Canary limits exposure to a tiny traffic percentage while comparing live SLO metrics against Stable.' }],
    },
    {
      short: 'Release Matrix', stage: 'CONCEPT', title: 'Balancing blast radius, rollback speed, and compute cost',
      body: 'Rolling updates save compute; Blue-Green flips 100% instantly with 1-click rollback; Canary tests 5% of real traffic against automated SLO gates before promoting.',
      callout: { type: 'tip', title: 'GRACEFUL SHUTDOWN', text: 'Always handle `SIGTERM` by stopping new traffic, finishing in-flight requests, and closing DB connections cleanly.' },
      changes: [{ kind: 'add', text: 'Zero-Downtime Release Spectrum: Rolling · Blue-Green · Canary' }],
      metrics: [{ label: 'DOWNTIME', value: '0 s', level: 'good' }, { label: 'ROLLBACK', value: 'Automated', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'r', type: 'lb', label: 'Traffic\nRouter', badge: 'Zero-Down', role: 'Controls traffic shift.' },
        { id: 's1', type: 'server', label: 'Rolling', badge: '1x Cost', role: 'Replaces pods gradually.' },
        { id: 's2', type: 'server', label: 'Blue-Green', badge: 'Instant Flip', role: '2 parallel stacks.' },
        { id: 's3', type: 'server', label: 'Canary', badge: '5% Blast', role: 'Metric-gated rollout.' },
      ]),
      edges: [{ from: 'r', to: 's1' }, { from: 'r', to: 's2' }, { from: 'r', to: 's3', kind: 'health', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'ci-cd-pipelines', moduleIndex: 17, title: 'CI/CD Pipelines',
      subtitle: 'Automated build, test, security scan, immutable artifact signing, and progressive delivery.',
      duration: '7 min', difficulty: 'Beginner', tags: ['ci/cd', 'automation', 'artifacts'],
      learnGoals: ['Build once, deploy everywhere: promote the exact same immutable Docker image digest from Staging → Prod', 'Gate every merge with fast unit tests, linters, SAST security scans, and integration tests', 'Eliminate snowflake manual SSH deploys via GitOps / declarative pipelines'],
      exercise: 'Why should you NEVER rebuild a Docker image separately for Production after testing a different build in Staging?',
      quiz: [{ question: 'What does "Build Once, Promote Everywhere" mean in CI/CD?', options: ['Compile code directly on production servers', 'Build one immutable versioned artifact (image digest), test it in staging, and promote that exact artifact to production', 'Skip staging entirely', 'Rebuild with `npm install` on every pod boot'], answer: 1, explain: 'Promoting the identical immutable image eliminates dependency drift between staging and production.' }],
    },
    {
      short: 'CI/CD Flow', stage: 'SOLUTION', title: 'Commit → Test & Scan → Immutable Image → Progressive Deploy',
      body: 'Every pull request runs automated tests and vulnerability scans, builds one signed container digest, verifies in Staging, and rolls out progressively to Production.',
      callout: { type: 'insight', title: 'SMALL BATCHES', text: 'Deploying 10 tiny PRs per day is far safer and easier to roll back than 1 massive monthly release.' },
      changes: [{ kind: 'add', text: 'Automated CI/CD with Signed Immutable Artifacts' }],
      metrics: [{ label: 'BUILD', value: 'Immutable', level: 'good' }, { label: 'LEAD TIME', value: '< 15 min', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'g', type: 'users', label: 'Git Commit', sub: 'PR Merge', role: 'Triggers pipeline.' },
        { id: 't', type: 'shield', label: 'Test + SAST', badge: 'CI Gate', role: 'Unit, lint, CVE scan.' },
        { id: 'a', type: 'storage', label: 'Registry', badge: 'sha256 Img', role: 'Immutable artifact.' },
        { id: 'p', type: 'server', label: 'Stage → Prod', badge: 'GitOps CD', role: 'Automated rollout.' },
      ]),
      edges: [{ from: 'g', to: 't' }, { from: 't', to: 'a', kind: 'health' }, { from: 'a', to: 'p', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'rolling-deployments', moduleIndex: 17, title: 'Rolling Deployments',
      subtitle: 'Replace instances wave by wave with zero extra infrastructure — and respect mixed-version compatibility.',
      duration: '7 min', difficulty: 'Beginner', tags: ['rolling', 'kubernetes', 'maxSurge'],
      learnGoals: ['Configure `maxSurge` and `maxUnavailable` so capacity never drops below SLO during updates', 'Ensure v1 and v2 can coexist safely (backward-compatible APIs, sessions, and DB schemas)', 'Use Readiness Probes so traffic only enters a new pod once warmed up'],
      exercise: 'During a Rolling Update, 50% of pods run v1 and 50% run v2. What happens if v2 writes a new Redis session format that v1 crashes trying to parse?',
      quiz: [{ question: 'What is the most important invariant required during a Rolling Deployment?', options: ['Shutting down all v1 servers first', 'v1 and v2 run side-by-side simultaneously, so APIs, caches, and DB schemas must remain mutually compatible', 'Doubling cluster size permanently', 'Disabling readiness probes'], answer: 1, explain: 'Mixed-version coexistence is unavoidable in rolling updates — breaking wire or cache formats crashes v1 pods.' }],
    },
    {
      short: 'Rolling Wave', stage: 'CONCEPT', title: 'Gradually replace v1 pods with v2 behind Readiness Probes',
      body: 'Kubernetes brings up a new v2 pod, waits for its Readiness Probe to pass, drains one v1 pod gracefully, and repeats across the fleet with zero downtime.',
      callout: { type: 'warn', title: 'SLOWER ROLLBACK', text: 'Rolling back a rolling update requires another rolling wave — slower than Blue-Green’s instant switch.' },
      changes: [{ kind: 'mod', text: 'Pod 1 updated v1 → v2 · Pods 2–3 draining next' }],
      metrics: [{ label: 'EXTRA INFRA', value: '+1 Pod', level: 'good' }, { label: 'COEXIST', value: 'v1 + v2', level: 'warn' }],
      nodes: placeNodes('split4', [
        { id: 'lb', type: 'lb', label: 'K8s Service', badge: 'Readiness', role: 'Routes only to ready pods.' },
        { id: 'p1', type: 'server', label: 'Pod 1 (v2)', badge: 'Ready ✓', role: 'New version live.' },
        { id: 'p2', type: 'server', label: 'Pod 2 (v1)', badge: 'Draining', status: 'warn', role: 'Finishing active requests.' },
        { id: 'p3', type: 'server', label: 'Pod 3 (v1)', badge: 'Queued', role: 'Next to roll.' },
      ]),
      edges: [{ from: 'lb', to: 'p1', kind: 'health', active: true }, { from: 'lb', to: 'p2', dim: true }, { from: 'lb', to: 'p3' }],
    }
  ),

  makeLesson(
    {
      id: 'blue-green-deployments', moduleIndex: 17, title: 'Blue-Green Deployments',
      subtitle: 'Run two identical environments and flip 100% of traffic atomically for sub-second rollback.',
      duration: '7 min', difficulty: 'Beginner', tags: ['blue-green', 'instant rollback'],
      learnGoals: ['Provision an identical idle Green environment, run smoke tests on Green, then flip the Load Balancer atomically from Blue → Green', 'Keep Blue warm for 30–60 minutes so rollback is a single instant LB flip', 'Avoid mixed-version v1+v2 coexistence bugs while budgeting for temporary 2x compute'],
      exercise: 'Why is Blue-Green effortless for stateless App Servers, yet much trickier for stateful Databases?',
      quiz: [{ question: 'What is the biggest operational benefit of Blue-Green Deployment?', options: ['Zero compute cost', 'Instant atomic cutover and sub-second rollback back to the still-warm Blue environment with no mixed v1/v2 state', 'It eliminates automated testing', 'It automatically migrates databases backward'], answer: 1, explain: 'Flipping the LB back to warm Blue recovers from a bad release in seconds.' }],
    },
    {
      short: 'Atomic Flip', stage: 'SOLUTION', title: 'Smoke-test Green, then flip LB atomically from Blue → Green',
      body: 'Green (v2) boots alongside live Blue (v1). After smoke tests pass on Green, the Load Balancer flips 100% of traffic to Green while keeping Blue warm for instant rollback.',
      callout: { type: 'tip', title: 'TEAR DOWN BLUE LATER', text: 'Once Green runs cleanly for an hour, scale Blue down to 0 so you only pay 2x compute during the brief deploy window.' },
      changes: [{ kind: 'mod', text: 'LB Target Group flipped: Blue (v1) → Green (v2)' }],
      metrics: [{ label: 'CUTOVER', value: 'Atomic 100%', level: 'good' }, { label: 'ROLLBACK', value: '< 2 s', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Users', sub: '100% Traffic', role: 'Zero downtime cutover.' },
        { id: 'lb', type: 'lb', label: 'Load\nBalancer', badge: 'Switch', role: 'Flips target group instantly.' },
        { id: 'g', type: 'server', label: 'Green (v2)', badge: 'LIVE 100%', role: 'Verified new release.' },
        { id: 'b', type: 'server', label: 'Blue (v1)', badge: 'Warm Standby', status: 'down', role: 'Instant rollback safety net.' },
      ]),
      edges: [{ from: 'u', to: 'lb' }, { from: 'lb', to: 'g', kind: 'health', active: true, label: '100%' }, { from: 'lb', to: 'b', dim: true, label: 'Standby' }],
    }
  ),

  makeLesson(
    {
      id: 'canary-releases', moduleIndex: 17, title: 'Canary Releases',
      subtitle: 'Expose 5% of real traffic to v2, compare live error rates & p95 against Stable, and auto-rollback on regressions.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['canary', 'progressive delivery', 'argo rollouts'],
      learnGoals: ['Shift traffic progressively (1% → 5% → 25% → 100%) gated by automated SLO comparisons', 'Compare Canary vs Stable under identical real-world traffic conditions', 'Trigger automatic rollback if 5xx error rate or p95 latency breaches thresholds'],
      exercise: 'If your Canary receives 5% of traffic and its 5xx error rate jumps from 0.02% to 1.5%, what should Argo Rollouts / Flagger do automatically?',
      quiz: [{ question: 'Why should Canary metrics always be compared against the live Stable baseline rather than static numbers?', options: ['Static numbers are illegal', 'External traffic spikes or downstream hiccups affect both Stable and Canary equally; comparing Canary vs Stable isolates regressions caused strictly by the new release', 'Canary has no metrics', 'Stable runs offline'], answer: 1, explain: 'Baseline comparison prevents false rollbacks during normal daily traffic surges.' }],
    },
    {
      short: 'Canary 5%', stage: 'SOLUTION', title: 'Route 5% traffic to Canary & gate on live SLO metrics',
      body: 'Traffic Router sends 95% to Stable v1 and 5% to Canary v2. The Metrics Gate compares 5xx and p95 in real time — auto-promoting to 100% or rolling back in < 5 seconds.',
      callout: { type: 'warn', title: 'BACKWARD-COMPATIBLE DB', text: 'Canary rollback only succeeds cleanly if DB schema changes remain compatible with Stable v1!' },
      changes: [{ kind: 'add', text: 'Canary v2 (5%) + Automated Metrics Gate' }],
      metrics: [{ label: 'STABLE v1', value: '95%', level: 'good' }, { label: 'CANARY v2', value: '5%', level: 'warn' }, { label: 'ROLLBACK', value: '< 5 s', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'r', type: 'lb', label: 'Traffic\nRouter', tag: '95% / 5%', role: 'Weighted L7 split.' },
        { id: 'm', type: 'monitor', label: 'Metrics\nGate', badge: 'Auto Check', role: 'Compares v1 vs v2 SLOs.' },
        { id: 'v1', type: 'server', label: 'Stable v1', badge: '0.02% err', role: 'Control baseline.' },
        { id: 'v2', type: 'server', label: 'Canary v2', badge: 'Testing 5%', status: 'warn', role: 'New build under test.' },
      ]),
      edges: [{ from: 'r', to: 'v1', label: '95%' }, { from: 'r', to: 'v2', kind: 'heavy', label: '5%' }, { from: 'v1', to: 'm', kind: 'health' }, { from: 'v2', to: 'm', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'feature-flags', moduleIndex: 17, title: 'Feature Flags',
      subtitle: 'Decouple code deployment from feature release — enabling instant kill switches and targeted rollouts.',
      duration: '7 min', difficulty: 'Beginner', tags: ['feature flags', 'kill switch', 'dark launch'],
      learnGoals: ['Ship dark code safely to production behind a flag turned OFF, then enable for internal staff → 10% → 100%', 'Use Kill Switches to disable a misbehaving feature in 1 second without redeploying', 'Prevent "flag debt" by setting expiration dates and deleting old flags after 100% launch'],
      exercise: 'A new AI checkout assistant causes DB CPU to spike right after launch. How does a Feature Flag recover the site faster than a CI/CD rollback?',
      quiz: [{ question: 'What is the main architectural superpower of Feature Flags?', options: ['They replace version control', 'They decouple deploying code from releasing features, giving you instant kill switches and user-targeted rollouts without redeploys', 'They eliminate unit tests', 'They speed up SQL queries'], answer: 1, explain: 'Flipping a flag updates in-memory SDK rules in < 1 second versus 5–15 minutes for a full CI/CD rollback.' }],
    },
    {
      short: 'Kill Switch', stage: 'SOLUTION', title: 'Evaluate flags in memory (< 0.1 ms) with instant kill switch',
      body: 'App servers cache flag rules locally via LaunchDarkly/Unleash streaming updates. Flipping a flag disables a broken feature globally in < 1 second with zero redeploy.',
      callout: { type: 'warn', title: 'CLEAN UP OLD FLAGS', text: 'Stale `if (flag)` branches accumulate technical debt quickly — schedule a cleanup ticket the moment a flag hits 100%.' },
      changes: [{ kind: 'add', text: 'In-Memory Flag SDK + Instant Kill Switch' }],
      metrics: [{ label: 'EVAL TIME', value: '< 0.1 ms', level: 'good' }, { label: 'KILL SWITCH', value: '< 1 s', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'c', type: 'monitor', label: 'Flag Control\nPlane', badge: 'Rules Push', role: 'Targets internal/10%/100%.' },
        { id: 's', type: 'server', label: 'App + Local\nFlag SDK', badge: 'In-Memory', role: 'Zero network call per eval.' },
        { id: 'u', type: 'users', label: 'Users', sub: 'Cohort Rollout', role: 'Beta vs Stable experience.' },
      ]),
      edges: [{ from: 'c', to: 's', kind: 'health', label: 'Stream Rule' }, { from: 's', to: 'u', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'ab-testing-infrastructure', moduleIndex: 17, title: 'A/B Testing Infrastructure',
      subtitle: 'Deterministic user bucketing (`hash(user_id + exp_id)`) and telemetry pipelines for data-driven experiments.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['ab testing', 'experimentation', 'bucketing'],
      learnGoals: ['Bucket users deterministically via `hash(user_id + experiment_id) % 100` so a user NEVER flips between A and B on refresh', 'Log Exposure Events ONLY when a user actually reaches the experiment code path', 'Guard against Sample Ratio Mismatch (SRM) and multiple-testing pitfalls'],
      exercise: 'Why must you hash `user_id + experiment_id` together instead of hashing `user_id` alone across all experiments?',
      quiz: [{ question: 'Why should A/B assignment hash `user_id + experiment_id` instead of just `user_id`?', options: ['To use more CPU', 'So user assignments are statistically independent across different experiments rather than always putting the exact same users in every treatment group', 'Because user_id is not a string', 'To make users switch groups on reload'], answer: 1, explain: 'Including `experiment_id` as a salt decorrelates experiments while keeping each user’s bucket sticky within an experiment.' }],
    },
    {
      short: 'Sticky Bucketing', stage: 'CONCEPT', title: 'Deterministic hashing + Exposure logging → Metrics analysis',
      body: 'The Experiment SDK hashes `(user_id, exp_id)` to assign Control (50%) or Variant (50%) deterministically, emits an Exposure event to Kafka, and joins with Conversion events in the Warehouse.',
      callout: { type: 'insight', title: 'LOG EXPOSURES LATE', text: 'Emit the exposure event only when the user actually sees the changed button — otherwise untouched users dilute your statistical significance.' },
      changes: [{ kind: 'add', text: 'Deterministic Hash Bucketing + Exposure Event Pipeline' }],
      metrics: [{ label: 'STICKINESS', value: '100% Deterministic', level: 'good' }, { label: 'SPLIT', value: '50% A / 50% B', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'u', type: 'users', label: 'Users', sub: 'user_id', role: 'Consistent experience.' },
        { id: 'b', type: 'server', label: 'Bucket SDK', badge: 'hash(u+exp)', role: 'Assigns A or B deterministically.' },
        { id: 'k', type: 'stream', label: 'Exposure Log', badge: 'Kafka', role: 'Records who saw variant.' },
        { id: 'm', type: 'monitor', label: 'Stats Engine', badge: 'p-value', role: 'Computes lift & SRM.' },
      ]),
      edges: [{ from: 'u', to: 'b' }, { from: 'b', to: 'k', kind: 'health' }, { from: 'k', to: 'm', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'schema-migrations', moduleIndex: 17, title: 'Zero-Downtime Schema Migrations',
      subtitle: 'Expand-and-Contract pattern: rename or split live database columns without locking tables or breaking v1.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['schema migration', 'expand contract', 'zero downtime'],
      learnGoals: ['Follow Expand-and-Contract: (1) Add new column, (2) Dual-write + Backfill, (3) Switch reads, (4) Drop old column in a later deploy', 'Avoid `ALTER TABLE ... LOCK` outages by using `CREATE INDEX CONCURRENTLY` and non-blocking defaults', 'Guarantee safe code rollbacks at every step'],
      exercise: 'Walk through the 4 safe deploys required to rename `users.full_name` to `users.display_name` on a 100M-row table with zero downtime.',
      quiz: [{ question: 'Why does running `ALTER TABLE orders RENAME COLUMN price TO unit_price` directly in production cause immediate downtime?', options: ['SQL forbids renaming columns', 'Running v1 app pods still execute `SELECT price`, throwing immediate SQL errors the moment the rename commits', 'It deletes all rows', 'It disables TLS'], answer: 1, explain: 'Expand-and-Contract keeps both columns alive with dual-writes during the transition so v1 and v2 both work seamlessly.' }],
    },
    {
      short: 'Expand & Contract', stage: 'SOLUTION', title: 'Add column → Dual-write & Backfill → Switch reads → Drop old',
      body: 'Phase 1 (Expand): add nullable `unit_price`. Phase 2: app dual-writes both columns & background worker backfills old rows. Phase 3: switch reads to `unit_price`. Phase 4 (Contract): drop `price` after v1 is gone.',
      callout: { type: 'tip', title: 'CONCURRENT INDEXES', text: 'In PostgreSQL, ALWAYS use `CREATE INDEX CONCURRENTLY` so building an index never takes a write lock on the table.' },
      changes: [{ kind: 'add', text: '4-Phase Expand-and-Contract Zero-Downtime Migration' }],
      metrics: [{ label: 'TABLE LOCK', value: '0 ms', level: 'good' }, { label: 'ROLLBACK SAFE', value: 'Every Phase', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'e1', type: 'db', label: '1. Expand', badge: 'Add Col', role: 'Add nullable new column.' },
        { id: 'e2', type: 'worker', label: '2. Dual-Write', badge: '+ Backfill', role: 'Populate old & new rows.' },
        { id: 'e3', type: 'server', label: '3. Cut Reads', badge: 'Use New', role: 'All pods read new column.' },
        { id: 'e4', type: 'db', label: '4. Contract', badge: 'Drop Old', role: 'Clean up safely later.' },
      ]),
      edges: [{ from: 'e1', to: 'e2' }, { from: 'e2', to: 'e3', kind: 'health' }, { from: 'e3', to: 'e4', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'rollbacks-and-immutable-infrastructure', moduleIndex: 17, title: 'Rollbacks & Immutable Infrastructure',
      subtitle: 'Treat servers like cattle, not pets — replace immutable container images instead of mutating live hosts.',
      duration: '7 min', difficulty: 'Beginner', tags: ['immutable infra', 'rollback', 'terraform', 'containers'],
      learnGoals: ['Eliminate configuration drift ("works on Server A, broken on Server B") by never SSH-patching live servers', 'Bake everything into immutable Docker images / AMIs managed via Infrastructure as Code (Terraform)', 'Roll back cleanly by redeploying the previous known-good image digest'],
      exercise: 'Why is rolling back to an immutable image digest `app@sha256:abc123` far more reliable than running an "undo script" over SSH?',
      quiz: [{ question: 'What is the core principle of Immutable Infrastructure?', options: ['Servers can never be upgraded', 'Once deployed, a server/container is never modified in place; updates and rollbacks replace it with a freshly built immutable image', 'Databases are read-only forever', 'No configuration files exist'], answer: 1, explain: 'Replacing images instead of mutating hosts guarantees reproducible environments and instant, clean rollbacks.' }],
    },
    {
      short: 'Replace Not Patch', stage: 'SOLUTION', title: 'Swap immutable image digests for instant, drift-free rollback',
      body: 'If v2.4 misbehaves, never SSH in to patch it. Simply point the orchestrator back to the immutable v2.3 container digest — replacing every pod cleanly with zero configuration drift.',
      callout: { type: 'insight', title: 'CATTLE NOT PETS', text: 'When any instance can be destroyed and recreated identically in 30 seconds from IaC + Docker, recovery becomes boring and reliable.' },
      changes: [{ kind: 'mod', text: 'Rollback: Replace v2.4 Pods → Immutable v2.3 Digest' }],
      metrics: [{ label: 'CONFIG DRIFT', value: '0%', level: 'good' }, { label: 'ROLLBACK', value: 'Exact Digest', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'r', type: 'storage', label: 'Image Registry', badge: 'v2.3 Digest', role: 'Immutable known-good build.' },
        { id: 'o', type: 'lb', label: 'Orchestrator\n(K8s / ECS)', badge: 'Replace Pods', role: 'Replaces v2.4 with v2.3.' },
        { id: 'p', type: 'server', label: 'Clean Fleet', badge: 'v2.3 Live', role: 'Zero drift, instant recovery.' },
      ]),
      edges: [{ from: 'r', to: 'o', kind: 'health' }, { from: 'o', to: 'p', active: true }],
    }
  ),

  // ======================== MODULE 18: OBSERVABILITY ========================
  makeLesson(
    {
      id: 'three-pillars-observability', moduleIndex: 18, title: 'Three Pillars of Observability',
      subtitle: 'Correlating Metrics (what broke), Traces (which hop is slow), and Logs (exact root cause).',
      duration: '9 min', difficulty: 'Beginner', tags: ['observability', 'metrics', 'logs', 'tracing', 'otel'],
      learnGoals: ['Distinguish Monitoring (known failure alerts) from Observability (debugging unknown unknowns)', 'Use Metrics → Traces → Logs together as one connected incident workflow', 'Standardize instrumentation with vendor-neutral OpenTelemetry (OTel)'],
      exercise: 'p95 latency spikes after a deploy. Describe the exact role of Metrics, Distributed Traces, and Logs in narrowing down the bug in 2 minutes.',
      quiz: [{ question: 'In the 3 Pillars workflow, which pillar tells you THAT something is degraded across the fleet, and which tells you WHICH microservice hop is slow?', options: ['Logs alert, Metrics trace', 'Metrics alert on fleet-wide degradation (p95/5xx); Distributed Traces pinpoint the exact slow service/DB span', 'Traces replace all metrics', 'Only logs are needed'], answer: 1, explain: 'Metrics detect scope, Traces localize the slow hop, and Logs (filtered by Trace ID) expose the exact error/SQL.' }],
    },
    {
      short: 'M · L · T', stage: 'SOLUTION', title: 'Metrics alert → Trace pinpoints DB span → Logs show SQL',
      body: 'Metrics alert on a 810 ms p95 spike. A slow Distributed Trace exposes a 780 ms Database span, and filtering structured Logs by its Trace ID reveals the missing index immediately.',
      callout: { type: 'tip', title: 'OPENTELEMETRY', text: 'Instrument once with OpenTelemetry SDKs so you can export to Prometheus, Jaeger, Datadog, or Grafana without vendor lock-in.' },
      changes: [{ kind: 'add', text: 'OpenTelemetry Collector → Metrics, Traces & Logs' }],
      metrics: [{ label: 'P95 ALERT', value: '810 ms', level: 'bad' }, { label: 'ROOT CAUSE', value: 'DB Span 780ms', level: 'warn' }],
      nodes: placeNodes('fan4', [
        { id: 'gw', type: 'gateway', label: 'Gateway', badge: 'Span 8ms', role: 'Injects Trace-ID.' },
        { id: 's', type: 'server', label: 'Order API', badge: 'Span 12ms', role: 'Emits OTel telemetry.' },
        { id: 'd', type: 'db', label: 'Database', badge: 'Span 780ms', alert: 'SLOW QUERY', status: 'hot', role: 'Pinpointed bottleneck.' },
        { id: 'm', type: 'monitor', label: 'OTel Stack', badge: 'M · L · T', role: 'Prometheus + Jaeger + Loki.' },
      ]),
      edges: [{ from: 'gw', to: 's', label: 'trace-id' }, { from: 's', to: 'd', kind: 'heavy', active: true, label: '780 ms' }, { from: 's', to: 'm', kind: 'health', label: 'OTel' }],
    }
  ),

  makeLesson(
    {
      id: 'logging', moduleIndex: 18, title: 'Structured Logging Best Practices',
      subtitle: 'JSON structured logs, Trace ID correlation, log levels, and strict PII redaction.',
      duration: '7 min', difficulty: 'Beginner', tags: ['logging', 'json', 'pii', 'correlation id'],
      learnGoals: ['Emit machine-parseable JSON logs (`{ts, level, trace_id, order_id, ms}`) instead of unstructured `printf` strings', 'Include `trace_id` on every log line to jump directly from a Trace Span to its logs', 'Scrub PII/secrets (passwords, tokens, credit cards) automatically before logs leave the process'],
      exercise: 'Why is logging `INFO: Failed for user 42` far worse than `{"level":"error","trace_id":"a9f","user_id":42,"err":"db_timeout","ms":2001}`?',
      quiz: [{ question: 'What critical security mistake must you ALWAYS prevent in application logging?', options: ['Using JSON format', 'Accidentally logging sensitive PII, passwords, JWTs, or credit card numbers in plaintext log streams', 'Including Trace IDs', 'Using ISO-8601 timestamps'], answer: 1, explain: 'Logs are shipped to centralized indexes accessible by many engineers — redact secrets and PII at the logger layer.' }],
    },
    {
      short: 'Structured JSON', stage: 'SOLUTION', title: 'JSON logs + Trace ID + Automatic PII redaction',
      body: 'Structured loggers emit consistent JSON fields to stdout, automatically masking passwords/tokens and stamping every line with the active `trace_id` for instant filtering.',
      callout: { type: 'warn', title: 'LOG VOLUME COSTS', text: 'Avoid DEBUG logging in high-QPS hot loops in production — verbose logs can easily cost more than the compute servers themselves!' },
      changes: [{ kind: 'add', text: 'Structured JSON Logger + PII Scrubber + Trace ID' }],
      metrics: [{ label: 'FORMAT', value: 'JSON + TraceID', level: 'good' }, { label: 'PII LEAKS', value: 'Redacted', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'App Logger', badge: 'JSON stdout', role: 'Stamps trace_id & latency.' },
        { id: 'p', type: 'shield', label: 'PII Scrubber', badge: 'Redact', role: 'Masks tokens & cards.' },
        { id: 'l', type: 'monitor', label: 'Log Index', badge: 'Queryable', role: 'Instant filter by trace_id.' },
      ]),
      edges: [{ from: 's', to: 'p' }, { from: 'p', to: 'l', kind: 'health', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'log-aggregation', moduleIndex: 18, title: 'Log Aggregation Pipelines',
      subtitle: 'Shipping ephemeral container logs via FluentBit → Kafka → Elasticsearch / Loki without losing lines.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['elk', 'loki', 'fluentbit', 'log aggregation'],
      learnGoals: ['Ship logs off ephemeral containers before pods terminate and local disk vanishes', 'Buffer log spikes through Kafka so an incident error storm does not crash Elasticsearch', 'Compare ELK/OpenSearch (full-text indexed, higher cost) vs Grafana Loki (label-indexed over cheap S3)'],
      exercise: 'Why do large clusters put Kafka between FluentBit log shippers and Elasticsearch?',
      quiz: [{ question: 'Why should containerized apps write logs to `stdout` for a sidecar/DaemonSet agent to ship rather than logging only to local files?', options: ['Containers cannot create files', 'Containers are ephemeral: when a pod crashes or scales down, local disk disappears — centralized aggregation preserves incident logs across the whole fleet', 'Local files are slower to read', 'stdout encrypts logs'], answer: 1, explain: 'Centralized log aggregation lets you search across 500 pods simultaneously even after crashed pods are replaced.' }],
    },
    {
      short: 'Log Pipeline', stage: 'SOLUTION', title: 'DaemonSet Agent → Kafka Buffer → Searchable Log Store',
      body: 'Apps log JSON to stdout. FluentBit DaemonSets ship logs to Kafka (absorbing incident log storms), which feeds Elasticsearch or Grafana Loki backed by cheap S3 retention.',
      callout: { type: 'tip', title: 'TIERED RETENTION', text: 'Keep 7–14 days hot in Elasticsearch/Loki for instant debugging, then archive compressed logs to S3 Glacier for compliance.' },
      changes: [{ kind: 'add', text: 'FluentBit → Kafka Buffer → Loki / OpenSearch + S3' }],
      metrics: [{ label: 'SPIKE SAFE', value: 'Kafka Buffer', level: 'good' }, { label: 'RETENTION', value: 'Hot + S3 Cold', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'p', type: 'server', label: '500 Pods', badge: 'stdout JSON', role: 'Ephemeral containers.' },
        { id: 'f', type: 'worker', label: 'FluentBit', badge: 'DaemonSet', role: 'Collects & ships logs.' },
        { id: 'k', type: 'queue', label: 'Kafka Buffer', badge: 'Shock Absorb', role: 'Survives error storms.' },
        { id: 'l', type: 'monitor', label: 'Loki / ELK', badge: '+ S3 Archive', role: 'Centralized log search.' },
      ]),
      edges: [{ from: 'p', to: 'f' }, { from: 'f', to: 'k', kind: 'heavy' }, { from: 'k', to: 'l', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'metrics-instrumentation', moduleIndex: 18, title: 'Metrics & Four Golden Signals',
      subtitle: 'Counters, Gauges, Histograms (p95/p99), and avoiding the High-Cardinality label explosion trap.',
      duration: '8 min', difficulty: 'Beginner', tags: ['metrics', 'prometheus', 'golden signals', 'cardinality'],
      learnGoals: ['Instrument the Four Golden Signals: Latency, Traffic, Errors, Saturation (and RED/USE methods)', 'Pick the right metric type: Counter (monotonic total), Gauge (current CPU/queue), Histogram (p95/p99 latency)', 'NEVER put unbounded high-cardinality values (`user_id`, `order_id`) into Prometheus metric labels!'],
      exercise: 'An engineer adds `user_id` as a label on `http_requests_total` for 10 million users. What happens to Prometheus RAM?',
      quiz: [{ question: 'Why should you NEVER put `user_id` or `request_id` as a Prometheus metric label?', options: ['Prometheus forbids integers', 'Every unique label combination creates a separate time series — millions of user IDs trigger a Cardinality Explosion that OOM-crashes Prometheus', 'Labels are invisible', 'It slows down DNS'], answer: 1, explain: 'Keep metric labels low-cardinality (`service`, `route`, `status_code`); put high-cardinality IDs in Logs and Traces!' }],
    },
    {
      short: 'Golden Signals', stage: 'CONCEPT', title: 'Low-cardinality Counters, Gauges & Histograms in Prometheus',
      body: 'Services expose `/metrics` with RED/Golden Signals (Latency histograms, Traffic counters, Error counters, Saturation gauges). Prometheus scrapes every 15s into time-series storage.',
      callout: { type: 'warn', title: 'CARDINALITY RULE', text: 'Metrics = low cardinality (`status=500`, `route=/orders`). Logs & Traces = high cardinality (`user_id=98234`).' },
      changes: [{ kind: 'add', text: 'Four Golden Signals + Histogram p95/p99 Metrics' }],
      metrics: [{ label: 'SIGNALS', value: 'L · T · E · S', level: 'good' }, { label: 'CARDINALITY', value: 'Bounded', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Services', badge: '/metrics', role: 'Counters, Gauges, Histograms.' },
        { id: 'p', type: 'db', label: 'Prometheus', badge: 'Scrape 15s', role: 'Time-series TSDB.' },
        { id: 'g', type: 'monitor', label: 'Grafana', badge: 'p95 / 5xx', role: 'Golden Signal dashboards.' },
      ]),
      edges: [{ from: 'p', to: 's', kind: 'health', label: 'Scrape' }, { from: 'p', to: 'g', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'distributed-tracing', moduleIndex: 18, title: 'Distributed Tracing (Spans & Context)',
      subtitle: 'Follow a single request across 15 microservices with W3C `traceparent` headers and smart sampling.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['tracing', 'spans', 'jaeger', 'tail sampling'],
      learnGoals: ['Understand Trace (entire journey) vs Span (one timed operation with parent_span_id)', 'Propagate W3C `traceparent` headers across HTTP, gRPC, and Kafka messages', 'Control tracing costs with Head Sampling (1–5% random) vs Tail-Based Sampling (keep 100% of errors & slow traces!)'],
      exercise: 'Why is 1% random Head Sampling likely to miss a rare 0.1% checkout error, and how does Tail-Based Sampling catch it?',
      quiz: [{ question: 'What makes Tail-Based Sampling superior to random Head Sampling for debugging production incidents?', options: ['It uses zero collector RAM', 'It waits until a trace completes and retains 100% of error traces and high-latency outliers while sampling down normal fast 200 OK traces', 'It samples before the request starts', 'It drops all error spans'], answer: 1, explain: 'Tail sampling ensures you never miss the exact failing or slow trace you need during an incident.' }],
    },
    {
      short: 'Trace Waterfall', stage: 'SOLUTION', title: 'Propagate `traceparent` + Tail-Sample 100% of slow/error traces',
      body: 'Gateway stamps a W3C `traceparent` header. Every microservice and Kafka consumer records child Spans. The OTel Collector tail-samples 100% of errors and p99 outliers into Jaeger/Tempo.',
      callout: { type: 'insight', title: 'ASYNC TRACE CONTEXT', text: 'Inject `traceparent` into Kafka/SQS message headers too so your trace waterfall spans seamlessly from HTTP into background workers.' },
      changes: [{ kind: 'add', text: 'W3C Context Propagation + Tail-Based Sampling' }],
      metrics: [{ label: 'ERRORS KEPT', value: '100%', level: 'good' }, { label: 'NORMAL SAMPLE', value: '2%', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'gw', type: 'gateway', label: 'Gateway', badge: 'Trace #9f', role: 'Starts root span.' },
        { id: 's', type: 'server', label: 'Order → Pay', badge: 'Child Spans', role: 'Propagates traceparent.' },
        { id: 'c', type: 'worker', label: 'OTel Collector', badge: 'Tail Sample', role: 'Keeps 100% slow/errors.' },
        { id: 'j', type: 'monitor', label: 'Jaeger / Tempo', badge: 'Waterfall', role: 'Visualizes exact hop times.' },
      ]),
      edges: [{ from: 'gw', to: 's', label: 'traceparent' }, { from: 's', to: 'c', kind: 'health' }, { from: 'c', to: 'j', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'alert-monitoring', moduleIndex: 18, title: 'Alerting & SLO Error Budgets',
      subtitle: 'Page humans on user-facing symptom burn rates — never on noisy low-level CPU blips.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['alerting', 'slo', 'error budget', 'burn rate'],
      learnGoals: ['Alert on Symptoms (checkout 5xx rate, p99 latency), not Causes (one pod hit 82% CPU)', 'Use SLO Error Budgets (99.9% SLO = 0.1% monthly error budget) to balance feature velocity vs reliability work', 'Eliminate on-call Alert Fatigue with multi-window Burn Rate alerts'],
      exercise: 'Why is paging an on-call engineer at 3 AM because "CPU > 80% on 1 of 20 pods" an anti-pattern?',
      quiz: [{ question: 'What is the Google SRE principle for deciding whether an alert should wake up an on-call engineer?', options: ['Page on every single warning log', 'Page only on urgent, actionable, user-facing symptoms (like burning SLO error budget fast); send non-urgent causes to tickets/dashboards', 'Never page anyone', 'Page only on disk temperature'], answer: 1, explain: 'Noisy cause-based pages cause Alert Fatigue and make engineers miss real outages.' }],
    },
    {
      short: 'Burn Rate Alert', stage: 'SOLUTION', title: 'SLO Burn-Rate alerts eliminate 3 AM alert fatigue',
      body: 'Instead of noisy CPU thresholds, Alertmanager watches your 99.9% SLO Error Budget. Fast burn rate pages PagerDuty with a linked runbook; slow drift opens a daytime ticket.',
      callout: { type: 'tip', title: 'ERROR BUDGET POLICY', text: 'If you still have Error Budget left, ship features fast. If Error Budget hits 0%, pause risky launches and invest in reliability.' },
      changes: [{ kind: 'add', text: 'SLO Burn-Rate Alerting → PagerDuty + Runbook' }],
      metrics: [{ label: 'SLO TARGET', value: '99.9%', level: 'good' }, { label: 'NOISE PAGES', value: '-85%', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'p', type: 'monitor', label: 'SLO Engine', badge: 'Error Budget', role: 'Tracks 99.9% burn rate.' },
        { id: 'a', type: 'shield', label: 'Alertmanager', badge: 'Dedup + Route', role: 'Routes by severity.' },
        { id: 'pd', type: 'server', label: 'PagerDuty', badge: 'Fast Burn', status: 'hot', role: 'Pages on-call w/ runbook.' },
        { id: 'tk', type: 'worker', label: 'Slack / Jira', badge: 'Slow Burn', role: 'Handled during work hours.' },
      ]),
      edges: [{ from: 'p', to: 'a' }, { from: 'a', to: 'pd', kind: 'fail', label: 'Urgent' }, { from: 'a', to: 'tk', kind: 'health', label: 'Low Sev' }],
    }
  ),

  makeLesson(
    {
      id: 'dashboards-runbooks', moduleIndex: 18, title: 'Dashboards & Incident Runbooks',
      subtitle: 'Hierarchical dashboards and actionable runbooks that slash MTTR during high-stress outages.',
      duration: '6 min', difficulty: 'Beginner', tags: ['dashboards', 'runbooks', 'postmortem', 'mttr'],
      learnGoals: ['Structure dashboards top-down: Executive SLO overview → Service RED panels → Infra/DB deep-dive', 'Link every PagerDuty alert directly to a tested Runbook with exact diagnostic commands and rollback steps', 'Run Blameless Postmortems after incidents to fix systemic root causes'],
      exercise: 'What 3 pieces of information should be at the very top of a Runbook linked to a "High DB Latency" page?',
      quiz: [{ question: 'Why do high-performing SRE teams conduct BLAMELESS Postmortems after production outages?', options: ['To ignore mistakes', 'To encourage psychological safety and honest root-cause discovery so teams fix systemic guardrails instead of punishing individuals', 'To skip writing documentation', 'To blame external vendors'], answer: 1, explain: 'Humans will always make mistakes; blameless postmortems harden systems with automated tests, canaries, and safeguards.' }],
    },
    {
      short: 'Alert → Runbook', stage: 'SOLUTION', title: 'Actionable Runbooks + Blameless Postmortems slash MTTR',
      body: 'Every critical alert embeds a direct link to its Grafana dashboard and Runbook (triage queries, kill switches, rollback steps), followed by a blameless postmortem turning lessons into permanent guardrails.',
      callout: { type: 'insight', title: 'TEST YOUR RUNBOOKS', text: 'An untested runbook breaks at 3 AM. Validate rollback and failover steps during Game Days.' },
      changes: [{ kind: 'add', text: 'Alert → Dashboard + Runbook → Blameless Postmortem' }],
      metrics: [{ label: 'MTTR', value: '-60% Faster', level: 'good' }, { label: 'POSTMORTEM', value: 'Blameless', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'a', type: 'monitor', label: 'Alert + Link', badge: 'Grafana', role: 'Immediate context.' },
        { id: 'r', type: 'server', label: 'Runbook', badge: 'Mitigate', role: 'Rollback / kill switch steps.' },
        { id: 'p', type: 'shield', label: 'Postmortem', badge: 'Guardrails', role: 'Prevents recurrence.' },
      ]),
      edges: [{ from: 'a', to: 'r', active: true }, { from: 'r', to: 'p', kind: 'health' }],
    }
  ),

  // ======================== MODULE 19: ADVANCED SECURITY ========================
  makeLesson(
    {
      id: 'ssl-tls', moduleIndex: 19, title: 'SSL/TLS Handshake & Certificates',
      subtitle: 'Asymmetric handshake → symmetric session key encryption, CA trust chains, and mTLS.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['tls', 'https', 'certificates', 'mtls'],
      learnGoals: ['Understand why TLS uses Asymmetric crypto (ECDSA/RSA) ONLY during the handshake, then switches to fast Symmetric crypto (AES-GCM) for data', 'Verify server identity via Certificate Authority (CA) trust chains and automated ACME / Let’s Encrypt renewal', 'Use Mutual TLS (mTLS) so BOTH client and server prove cryptographic identity inside zero-trust networks'],
      exercise: 'Why doesn’t HTTPS encrypt the entire video stream using RSA asymmetric cryptography?',
      quiz: [{ question: 'Why does TLS combine Asymmetric cryptography with Symmetric cryptography?', options: ['Symmetric crypto is insecure', 'Asymmetric crypto securely exchanges keys and proves identity during the handshake, then fast Symmetric AES-GCM encrypts bulk traffic at line speed', 'Browsers do not support AES', 'To double latency'], answer: 1, explain: 'Asymmetric crypto is 100–1,000x slower than AES-GCM; hybrid TLS gives you both secure key exchange and blazing throughput.' }],
    },
    {
      short: 'TLS 1.3 (1-RTT)', stage: 'CONCEPT', title: '1-RTT asymmetric key exchange → AES-256-GCM encrypted tunnel',
      body: 'In TLS 1.3, the client and server agree on an ephemeral Diffie-Hellman key in 1 RTT (Forward Secrecy), verify the CA-signed certificate, and encrypt all HTTP traffic with fast AES-256-GCM.',
      callout: { type: 'insight', title: 'PERFECT FORWARD SECRECY', text: 'Ephemeral session keys mean even if a server’s private certificate key leaks years later, previously recorded traffic cannot be decrypted.' },
      changes: [{ kind: 'add', text: 'TLS 1.3 (1-RTT ECDHE + AES-256-GCM + HSTS)' }],
      metrics: [{ label: 'HANDSHAKE', value: '1 RTT', level: 'good' }, { label: 'CIPHER', value: 'AES-256-GCM', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Verify CA Cert', role: 'Checks certificate chain.' },
        { id: 'g', type: 'shield', label: 'TLS 1.3 Edge', badge: 'ECDHE + AES', role: '1-RTT key exchange & HSTS.' },
        { id: 's', type: 'server', label: 'Backend', badge: 'mTLS Inside', role: 'Zero-trust internal comms.' },
      ]),
      edges: [{ from: 'u', to: 'g', kind: 'health', active: true, label: 'TLS 1.3' }, { from: 'g', to: 's', kind: 'health', label: 'mTLS' }],
    }
  ),

  makeLesson(
    {
      id: 'encryption-at-rest', moduleIndex: 19, title: 'Encryption at Rest & Envelope KMS',
      subtitle: 'Protect disks, S3 buckets, and backups with AES-256 and KMS Envelope Encryption.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['encryption at rest', 'kms', 'envelope encryption', 'aes-256'],
      learnGoals: ['Encrypt databases, EBS volumes, S3 objects, and backups at rest with AES-256', 'Understand Envelope Encryption: fast local Data Encryption Key (DEK) encrypts data; KMS Master Key (KEK) encrypts only the tiny DEK', 'Enable automated annual key rotation without re-encrypting petabytes at once'],
      exercise: 'Why do AWS S3 and Google Cloud KMS use Envelope Encryption instead of sending every 5 GB file directly to the KMS HSM hardware?',
      quiz: [{ question: 'How does Envelope Encryption work with a Cloud KMS?', options: ['It sends the entire database to KMS on every read', 'A unique Data Encryption Key (DEK) encrypts the data locally, and KMS encrypts only the tiny 32-byte DEK using the Master Key (KEK)', 'It stores plaintext keys in Git', 'It skips AES'], answer: 1, explain: 'Envelope encryption keeps HSM/KMS calls tiny and fast while ensuring the master key never leaves the hardware security module.' }],
    },
    {
      short: 'Envelope KMS', stage: 'SOLUTION', title: 'DEK encrypts data locally; KMS Master Key wraps only the DEK',
      body: 'The app generates a fresh 256-bit DEK to encrypt data locally, then asks KMS to wrap the DEK with the hardware-backed Master Key (KEK). Both ciphertext and encrypted DEK are stored together.',
      callout: { type: 'tip', title: 'FIELD-LEVEL ENCRYPTION', text: 'For ultra-sensitive fields (SSNs, bank tokens), apply application-layer envelope encryption BEFORE writing to the DB so even DB admins cannot read plaintext.' },
      changes: [{ kind: 'add', text: 'AES-256 Envelope Encryption + Hardware KMS' }],
      metrics: [{ label: 'CIPHER', value: 'AES-256', level: 'good' }, { label: 'MASTER KEY', value: 'HSM Protected', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 's', type: 'server', label: 'App / Storage', badge: 'Local DEK', role: 'Encrypts payload with DEK.' },
        { id: 'k', type: 'shield', label: 'Cloud KMS\n(HSM)', badge: 'Master KEK', role: 'Wraps/unwraps 32B DEKs.' },
        { id: 'd', type: 'db', label: 'Encrypted DB', badge: 'AES-256', role: 'Disk + backups encrypted.' },
        { id: 'st', type: 'storage', label: 'Encrypted S3', badge: 'SSE-KMS', role: 'Objects encrypted at rest.' },
      ]),
      edges: [{ from: 's', to: 'k', kind: 'health', label: 'Wrap DEK' }, { from: 's', to: 'd' }, { from: 's', to: 'st' }],
    }
  ),

  makeLesson(
    {
      id: 'secrets-management', moduleIndex: 19, title: 'Secrets Management (Vault & Rotation)',
      subtitle: 'Zero hardcoded API keys in Git — dynamic short-lived credentials via Vault & Cloud Secrets Manager.',
      duration: '7 min', difficulty: 'Beginner', tags: ['secrets', 'vault', 'rotation', 'iam'],
      learnGoals: ['Never commit DB passwords, API keys, or private keys to Git or bake them into Docker images', 'Inject secrets at runtime via IAM Roles / Workload Identity + HashiCorp Vault or AWS Secrets Manager', 'Prefer Dynamic Short-Lived Secrets (auto-expiring DB credentials) over static forever-passwords'],
      exercise: 'A developer accidentally commits an AWS key to a public GitHub repo. Why is simply deleting the commit NOT enough?',
      quiz: [{ question: 'What makes HashiCorp Vault’s "Dynamic Secrets" far safer than a static shared database password?', options: ['They are written in plaintext', 'Vault generates unique, short-lived DB credentials on the fly per service instance and automatically revokes them when the lease expires', 'They never expire', 'They remove authentication'], answer: 1, explain: 'Short-lived per-instance credentials drastically shrink blast radius and provide exact audit attribution.' }],
    },
    {
      short: 'Dynamic Vault', stage: 'SOLUTION', title: 'Workload Identity → Vault issues short-lived dynamic DB creds',
      body: 'Pods authenticate to Vault using Kubernetes Workload Identity (zero static bootstrap secrets). Vault mints a temporary 1-hour DB username/password and revokes it automatically on pod exit.',
      callout: { type: 'warn', title: 'SECRET SCANNING', text: 'Enable pre-commit hooks and GitHub Secret Scanning to block accidental key commits before they ever reach remote branches.' },
      changes: [{ kind: 'add', text: 'HashiCorp Vault Dynamic Short-Lived Secrets' }],
      metrics: [{ label: 'STATIC KEYS', value: '0 in Git', level: 'good' }, { label: 'CRED TTL', value: '1 Hour Auto', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'p', type: 'server', label: 'App Pod', badge: 'OIDC Identity', role: 'Proves workload identity.' },
        { id: 'v', type: 'shield', label: 'Vault /\nSecrets Mgr', badge: 'Dynamic 1h', role: 'Mints & rotates temp creds.' },
        { id: 'd', type: 'db', label: 'Database', badge: 'Scoped Lease', role: 'Auto-revokes expired role.' },
      ]),
      edges: [{ from: 'p', to: 'v', kind: 'health', label: 'Auth + Lease' }, { from: 'p', to: 'd', active: true, label: 'Temp Creds' }],
    }
  ),

  makeLesson(
    {
      id: 'password-management', moduleIndex: 19, title: 'Password Hashing (Argon2 & Salt)',
      subtitle: 'Defeat rainbow tables and GPU brute-force with memory-hard Argon2id + unique per-user salts.',
      duration: '7 min', difficulty: 'Beginner', tags: ['passwords', 'argon2', 'bcrypt', 'salt'],
      learnGoals: ['Never store plaintext or fast-hashed (MD5/SHA-256) passwords — GPUs crack billions of SHA-256 hashes/sec', 'Use memory-hard Argon2id (or bcrypt) with a unique 16-byte cryptographic random salt per user', 'Add MFA (TOTP/Passkeys) and rate limiting on login endpoints to stop credential stuffing'],
      exercise: 'Why do two users who happen to pick the exact same password end up with completely different hashes in the database?',
      quiz: [{ question: 'Why is SHA-256 a BAD choice for hashing user passwords even though it is cryptographically secure?', options: ['SHA-256 is reversible', 'SHA-256 is designed to be ultra-fast, letting attackers with GPUs test billions of password guesses per second; password hashing requires deliberately slow, memory-hard algorithms like Argon2id', 'SHA-256 cannot hash strings', 'SHA-256 outputs plaintext'], answer: 1, explain: 'Argon2id consumes tuned CPU + RAM per hash (~100 ms), making offline GPU brute-force economically infeasible.' }],
    },
    {
      short: 'Argon2id + Salt', stage: 'SOLUTION', title: 'Unique 16B Salt + Memory-Hard Argon2id resists GPU cracking',
      body: 'On signup, generate a unique random salt per user and hash `Argon2id(password, salt)` taking ~100 ms + 64 MB RAM. Even if the DB leaks, rainbow tables fail and GPU cracking stalls.',
      callout: { type: 'tip', title: 'PASSKEYS / WEBAUTHN', text: 'Where possible, offer Passkeys (FIDO2/WebAuthn) for phishing-resistant, passwordless authentication.' },
      changes: [{ kind: 'add', text: 'Unique Per-User Salt + Argon2id + Login Rate Limit' }],
      metrics: [{ label: 'ALGORITHM', value: 'Argon2id', level: 'good' }, { label: 'RAINBOW TBL', value: 'Defeated', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Login', sub: 'HTTPS + MFA', role: 'Submits password over TLS.' },
        { id: 'a', type: 'shield', label: 'Argon2id +\nUnique Salt', badge: 'Memory-Hard', role: 'Slows brute-force 10⁶x.' },
        { id: 'd', type: 'db', label: 'Users DB', badge: 'Salt + Hash', role: 'Zero plaintext stored.' },
      ]),
      edges: [{ from: 'u', to: 'a' }, { from: 'a', to: 'd', kind: 'health', label: 'Constant-Time Verify' }],
    }
  ),

  makeLesson(
    {
      id: 'rbac', moduleIndex: 19, title: 'RBAC & ABAC Access Control',
      subtitle: 'Least-privilege Roles, fine-grained Attribute policies, and object-level ownership checks.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['rbac', 'abac', 'least privilege', 'idor'],
      learnGoals: ['Model RBAC cleanly: Users → Roles (`admin`, `editor`, `viewer`) → Permissions (`orders:refund`)', 'Graduate to ABAC / ReBAC (Google Zanzibar / SpiceDB) when rules depend on attributes or resource ownership ("only owner in same org during business hours")', 'Enforce Principle of Least Privilege and object-level checks on every API handler'],
      exercise: 'Google Docs allows sharing a single document with specific viewers, editors, and org groups. Why is pure RBAC insufficient and why did Google build Zanzibar (ReBAC)?',
      quiz: [{ question: 'What is the Principle of Least Privilege in access control?', options: ['Give every developer admin access for speed', 'Grant every user and service only the minimum permissions strictly required to perform its job — nothing more', 'Disable roles completely', 'Share one root account'], answer: 1, explain: 'Least privilege minimizes blast radius whenever any user account or service credential is compromised.' }],
    },
    {
      short: 'RBAC + Owner', stage: 'SOLUTION', title: 'Enforce Role permissions + Object-Level Ownership (anti-IDOR)',
      body: 'Every request checks: (1) Does the user’s Role grant `orders:read`? AND (2) Does `order.owner_id === user.id` (or org admin)? This blocks both privilege escalation and IDOR attacks.',
      callout: { type: 'warn', title: 'NEVER CHECK ROLES ONLY IN UI', text: 'Hiding a Delete button in React is NOT security — always enforce RBAC + ownership checks on the backend API.' },
      changes: [{ kind: 'add', text: 'RBAC Policy Engine + Object-Level Ownership Check' }],
      metrics: [{ label: 'AUTHZ MODEL', value: 'RBAC + ACL', level: 'good' }, { label: 'IDOR RISK', value: 'Blocked', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'User #42', sub: 'Role: Editor', role: 'Requests order #1024.' },
        { id: 'p', type: 'shield', label: 'Policy Engine\n(OPA / ACL)', badge: 'Role + Owner', role: 'Verifies permission & owner.' },
        { id: 'd', type: 'db', label: 'Resource DB', badge: 'Authorized', role: 'Returns only owned rows.' },
      ]),
      edges: [{ from: 'u', to: 'p' }, { from: 'p', to: 'd', kind: 'health', active: true, label: 'Allow' }],
    }
  ),

  makeLesson(
    {
      id: 'saml', moduleIndex: 19, title: 'SAML & Enterprise Federation',
      subtitle: 'XML-signed assertions powering enterprise B2B Single Sign-On with Okta, Azure AD, and Ping.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['saml', 'sso', 'enterprise', 'xml'],
      learnGoals: ['Trace SP-Initiated SAML 2.0 flow: App (SP) redirects to Corporate IdP → IdP posts signed XML Assertion to ACS URL', 'Compare SAML 2.0 (XML, enterprise B2B workforce SSO) vs OIDC/OAuth 2.0 (JSON/JWT, modern web & mobile apps)', 'Enforce XML signature verification and assertion expiry/audience checks'],
      exercise: 'Your B2B SaaS startup lands a Fortune 500 enterprise customer who mandates Okta/Azure AD SSO. Why will they likely ask for SAML 2.0 (or OIDC)?',
      quiz: [{ question: 'How does SAML 2.0 primarily differ from OpenID Connect (OIDC)?', options: ['SAML cannot do SSO', 'SAML uses XML-signed assertions mainly for enterprise browser SSO, while OIDC uses lightweight JSON/JWT over OAuth 2.0 suited for web, mobile, and APIs', 'OIDC does not support MFA', 'SAML only runs over UDP'], answer: 1, explain: 'Both provide federated SSO; OIDC is modern and mobile-friendly, while SAML remains ubiquitous in enterprise IT.' }],
    },
    {
      short: 'SAML 2.0 Flow', stage: 'CONCEPT', title: 'SP Redirect → Corporate IdP → Signed XML Assertion',
      body: 'User visits your B2B SaaS (Service Provider). You redirect to their corporate Okta/Azure AD (IdP); after corporate MFA, the IdP POSTs a digitally signed XML SAML Assertion back to your ACS endpoint.',
      callout: { type: 'tip', title: 'SCIM PROVISIONING', text: 'Pair SAML SSO with SCIM (System for Cross-domain Identity Management) so new hires and departing employees sync automatically from corporate HR/IdP.' },
      changes: [{ kind: 'add', text: 'SAML 2.0 Enterprise Federation (SP ↔ Corporate IdP)' }],
      metrics: [{ label: 'FORMAT', value: 'Signed XML', level: 'good' }, { label: 'FIT', value: 'B2B Enterprise', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'u', type: 'users', label: 'Enterprise\nEmployee', sub: 'Browser', role: 'Accesses B2B SaaS.' },
        { id: 'sp', type: 'server', label: 'Your SaaS\n(SP)', badge: 'Verify XML', role: 'Accepts signed SAML Assertion.' },
        { id: 'idp', type: 'shield', label: 'Okta / Azure\nAD (IdP)', badge: 'Signs SAML', role: 'Authenticates & signs assertion.' },
      ]),
      edges: [{ from: 'u', to: 'sp', label: '1. Visit App' }, { from: 'sp', to: 'idp', label: '2. Redirect' }, { from: 'idp', to: 'sp', kind: 'health', active: true, label: '3. Signed XML' }],
    }
  ),
];
