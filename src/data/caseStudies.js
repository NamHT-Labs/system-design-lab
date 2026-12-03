import { placeNodes } from './lessonBuilder.js';

export const CASE_STUDIES = [
  {
    id: 'flash-sale-engine',
    title: 'Flash-Sale Inventory & Checkout Engine',
    company: 'E-Commerce · High-Contention Concurrency',
    difficulty: 'Intermediate',
    scale: '2M concurrent users · 100k RPS spike on 1,000 SKUs',
    requirements: {
      functional: [
        'Reserve limited-edition SKU stock atomically during flash drops',
        'Process payment confirmation and persist final order asynchronously',
        'Auto-release reserved stock after 10 minutes if payment is abandoned',
      ],
      nonFunctional: [
        'Zero overselling: strictly sell at most N units under 100,000 concurrent buyers',
        'Sub-150ms checkout reservation p95 while shielding the primary SQL DB',
        'Fair queuing and bot throttling during peak flash traffic spikes',
      ],
    },
    estimates: [
      { label: 'Peak Traffic', value: '100k RPS' },
      { label: 'Hot SKU Contention', value: '1,000 units' },
      { label: 'Reserve SLA', value: '< 150 ms' },
      { label: 'Hold Timeout', value: '10 min TTL' },
    ],
    tradeoffs: [
      'Redis Lua atomic DECR vs DB row-level SELECT FOR UPDATE (avoids SQL lock collapse)',
      'Edge Virtual Waiting Room absorbs traffic burst before hitting API pods',
      'Async Kafka order persistence + delayed TTL reaper for unpaid reservations',
    ],
    steps: [
      {
        short: 'Atomic Reserve',
        title: 'Shield SQL with Waiting Room + Redis Lua Atomic Stock Lock',
        body: 'Directly updating Postgres at 100k RPS on a single SKU row causes lock contention and connection pool exhaustion. Instead, absorb traffic at an Edge Waiting Room, then run an atomic Redis Lua script that checks stock > 0, decrements inventory, and records a 10-minute reservation token in 1 ms.',
        metrics: [
          { label: 'OVERSELLS', value: '0', level: 'good' },
          { label: 'RESERVE P95', value: '18 ms', level: 'good' },
        ],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: '2M Buyers', role: 'Burst traffic hitting a limited flash drop.' },
          { id: 'w', type: 'lb', label: 'Waiting Room\n& Rate Limit', badge: 'Token Queue', role: 'Throttles bots and meters admitted buyers.' },
          { id: 'r', type: 'cache', label: 'Redis Cluster\nLua Script', badge: 'Atomic DECR', role: 'Executes atomic stock check + decrement in memory.' },
          { id: 'q', type: 'queue', label: 'Order Kafka', badge: 'Buffered', role: 'Streams confirmed reservations to order workers.' },
        ]),
        edges: [
          { from: 'u', to: 'w', label: '100k RPS' },
          { from: 'w', to: 'r', label: 'Lua DECR' },
          { from: 'r', to: 'q', label: 'Reserved', kind: 'health' },
        ],
      },
      {
        short: 'Confirm & Reclaim',
        title: 'Async Order Write + Delayed TTL Stock Reclamation',
        body: 'Order Workers consume reservations at a steady rate the SQL DB can handle safely. Simultaneously, a delayed queue / TTL expiration job checks whether payment succeeded after 10 minutes — if abandoned, it restores stock back to Redis and marks the reservation expired.',
        metrics: [
          { label: 'DB CPU', value: '34%', level: 'good' },
          { label: 'STOCK LEAK', value: '0%', level: 'good' },
        ],
        nodes: placeNodes('fan4', [
          { id: 'q', type: 'queue', label: 'Order Kafka', role: 'Decouples flash spikes from Postgres writes.' },
          { id: 'w', type: 'server', label: 'Order Worker', badge: 'Idempotent', role: 'Persists order & triggers payment intent.' },
          { id: 'db', type: 'db', label: 'Orders SQL', badge: 'Steady Write', role: 'Source of truth for paid orders.' },
          { id: 't', type: 'cache', label: 'TTL Reaper\n(10m Delay)', badge: 'Auto-Restock', role: 'Returns unpaid inventory back to Redis.' },
        ]),
        edges: [
          { from: 'q', to: 'w', label: 'Batch' },
          { from: 'w', to: 'db', label: 'Insert' },
          { from: 'w', to: 't', label: 'Unpaid -> +1', kind: 'health' },
        ],
      },
    ],
  },
  {
    id: 'realtime-fraud-detection',
    title: 'Real-Time Fraud Detection & Risk Pipeline',
    company: 'Fintech · Streaming ML & Sub-50ms SLA',
    difficulty: 'Advanced',
    scale: '15,000 tx/sec · < 50ms p99 risk decision',
    requirements: {
      functional: [
        'Return ALLOW, CHALLENGE (3DS), or BLOCK decision for every card/wallet transaction',
        'Compute sliding-window velocity features (e.g., 5 cards from 1 IP in 60s)',
        'Hot-reload risk rules and blocklists without redeploying the payment gateway',
      ],
      nonFunctional: [
        'Sub-50ms p99 risk decision latency before payment network timeout',
        'High throughput: sustain 15,000+ transactions per second with 99.99% availability',
        '100% immutable decision & feature audit trail for chargeback review and ML retraining',
      ],
    },
    estimates: [
      { label: 'Throughput', value: '15k tx/s' },
      { label: 'Decision p99', value: '< 50 ms' },
      { label: 'Feature Read', value: '< 5 ms' },
      { label: 'Rule Updates', value: '< 10 sec' },
    ],
    tradeoffs: [
      'Hybrid sync fast-path (Rules + LightGBM) + async deep graph analysis',
      'Online Feature Store (Redis/ScyllaDB) fed continuously by Apache Flink',
      'Fail-open vs fail-closed policy per risk tier (low-value vs high-value transfers)',
    ],
    steps: [
      {
        short: 'Sync Fast-Path',
        title: 'Sub-50ms Scoring via Online Feature Store + Model Server',
        body: 'When a payment arrives, the Risk API fetches pre-computed user/IP/device velocity features from a low-latency Feature Store in <5 ms, runs deterministic blocklists + a lightweight ML model, and returns ALLOW, CHALLENGE (3DS), or BLOCK before the card network times out.',
        metrics: [
          { label: 'DECISION P99', value: '38 ms', level: 'good' },
          { label: 'FALSE POS', value: '< 0.2%', level: 'good' },
        ],
        nodes: placeNodes('fan4', [
          { id: 'gw', type: 'lb', label: 'Payment\nGateway', role: 'Calls Risk API synchronously during checkout.' },
          { id: 'api', type: 'server', label: 'Risk Engine\n+ ML Server', badge: 'Rules + GBDT', role: 'Evaluates rules and scores fraud probability.' },
          { id: 'fs', type: 'cache', label: 'Online Feature\nStore', badge: '3 ms read', role: 'Holds sliding-window velocity & device signals.' },
          { id: 'k', type: 'queue', label: 'Tx Event\nKafka', badge: 'Audit Log', role: 'Streams every transaction for feature updates.' },
        ]),
        edges: [
          { from: 'gw', to: 'api', label: 'Score <50ms' },
          { from: 'api', to: 'fs', label: 'Get Features', kind: 'health' },
          { from: 'api', to: 'k', label: 'Emit Event' },
        ],
      },
      {
        short: 'Stream & Retrain',
        title: 'Flink Window Aggregations + Chargeback Feedback Loop',
        body: 'Apache Flink continuously consumes transaction events to compute 1m/1h/24h velocity counters and writes them back to the Online Feature Store. Chargebacks and analyst labels land in the Data Lake to retrain models without training-serving skew.',
        metrics: [
          { label: 'WINDOW LAG', value: '< 1 s', level: 'good' },
          { label: 'AUDIT TRAIL', value: '100%', level: 'good' },
        ],
        nodes: placeNodes('chain4', [
          { id: 'k', type: 'queue', label: 'Tx Event\nKafka', role: 'Durable stream of payments and chargebacks.' },
          { id: 'f', type: 'server', label: 'Apache Flink', badge: '1m/1h Windows', role: 'Computes real-time velocity & graph anomalies.' },
          { id: 'fs', type: 'cache', label: 'Online Feature\nStore', badge: 'Upsert', role: 'Serves fresh counters to the live Risk Engine.' },
          { id: 'dl', type: 'db', label: 'Offline Feature\nLake', badge: 'Parquet/Iceberg', role: 'Point-in-time training snapshots for ML.' },
        ]),
        edges: [
          { from: 'k', to: 'f', label: 'Stream' },
          { from: 'f', to: 'fs', label: 'Update', kind: 'health' },
          { from: 'f', to: 'dl', label: 'Archive' },
        ],
      },
    ],
  },
  {
    id: 'llm-api-gateway',
    title: 'Enterprise LLM API Gateway & Token Limiter',
    company: 'AI Infrastructure · Streaming & Multi-Tenant Quotas',
    difficulty: 'Advanced',
    scale: '50k concurrent SSE streams · 2B tokens/min',
    requirements: {
      functional: [
        'Enforce per-tenant quotas by both Requests/Min (RPM) and Tokens/Min (TPM)',
        'Stream Server-Sent Events (SSE) token chunks with zero response buffering',
        'Cache semantically identical prompts and track exact token billing per organization',
      ],
      nonFunctional: [
        'Under 15ms gateway Time-To-First-Token (TTFT) overhead across 50k concurrent SSE streams',
        'Automatic sub-second failover across GPU clusters/providers on 429 or 5xx errors',
        'Strict tenant isolation and PII redaction before prompts leave the enterprise boundary',
      ],
    },
    estimates: [
      { label: 'SSE Streams', value: '50k open' },
      { label: 'Throughput', value: '2B tok/min' },
      { label: 'Gateway Overhead', value: '< 15 ms' },
      { label: 'Cache Savings', value: '~28% GPU' },
    ],
    tradeoffs: [
      'Pre-estimate input tokens + reconcile actual output tokens after stream ends',
      'Semantic Vector Cache (cosine > 0.96) for FAQ/repetitive workloads, bypassed when temperature > 0',
      'Circuit breaker + hedged routing across primary & secondary GPU clusters',
    ],
    steps: [
      {
        short: 'Quota & Cache',
        title: 'Token-Aware Rate Limiting + Semantic Cache Lookup',
        body: 'Unlike REST APIs, one LLM request can consume 50 or 50,000 tokens. The Gateway estimates prompt tokens, reserves TPM quota in Redis, and checks a Vector Cache for near-identical deterministic prompts before touching expensive GPUs.',
        metrics: [
          { label: 'TTFT OVERHEAD', value: '12 ms', level: 'good' },
          { label: 'SEMANTIC HIT', value: '28%', level: 'good' },
        ],
        nodes: placeNodes('fan4', [
          { id: 'c', type: 'users', label: 'Tenant Apps', role: 'Clients opening streaming chat/completion calls.' },
          { id: 'gw', type: 'lb', label: 'LLM Gateway', badge: 'SSE Proxy', role: 'Auth, PII redaction, token counting & routing.' },
          { id: 'rl', type: 'cache', label: 'Redis TPM/RPM\nLimiter', badge: 'Token Bucket', role: 'Enforces per-org token & dollar budgets.' },
          { id: 'vc', type: 'db', label: 'Semantic\nVector Cache', badge: 'Cosine > 0.96', role: 'Returns cached completions in 20 ms.' },
        ]),
        edges: [
          { from: 'c', to: 'gw', label: 'POST /chat' },
          { from: 'gw', to: 'rl', label: 'Reserve TPM' },
          { from: 'gw', to: 'vc', label: 'Cache Lookup', kind: 'health' },
        ],
      },
      {
        short: 'Stream & Failover',
        title: 'Zero-Buffer SSE Streaming + Multi-Cluster GPU Failover',
        body: 'On cache miss, the Router picks the healthiest GPU pool by queue depth. Tokens stream chunk-by-chunk back to the client via SSE. When the stream closes, exact input+output token usage is emitted to Kafka for billing and quota reconciliation.',
        metrics: [
          { label: 'UPTIME', value: '99.98%', level: 'good' },
          { label: 'FAILOVER', value: '< 500 ms', level: 'good' },
        ],
        nodes: placeNodes('cluster5', [
          { id: 'gw', type: 'lb', label: 'LLM Gateway', role: 'Maintains persistent SSE connections.' },
          { id: 'rt', type: 'server', label: 'Adaptive\nRouter', badge: 'Circuit Breaker', role: 'Switches clusters on 429 or high TTFT.' },
          { id: 'g1', type: 'server', label: 'GPU Cluster A\n(Primary)', badge: 'vLLM', role: 'Primary inference pool.' },
          { id: 'g2', type: 'server', label: 'GPU Cluster B\n(Fallback)', badge: 'Standby', role: 'Failover provider / secondary region.' },
          { id: 'b', type: 'queue', label: 'Usage & Billing\nKafka', badge: 'Exact Tokens', role: 'Reconciles final token counts & costs.' },
        ]),
        edges: [
          { from: 'gw', to: 'rt', label: 'SSE Stream' },
          { from: 'rt', to: 'g1', label: 'Primary', kind: 'health' },
          { from: 'rt', to: 'g2', label: 'Fallback' },
          { from: 'gw', to: 'b', label: 'Usage Event' },
        ],
      },
    ],
  },
  {
    id: 'distributed-job-scheduler',
    title: 'Distributed Job & Workflow Orchestrator',
    company: 'Cloud Platform · Reliability & Exactly-Once Execution',
    difficulty: 'Intermediate',
    scale: '10M scheduled jobs/day · 99.99% on-time firing',
    requirements: {
      functional: [
        'Schedule one-off delayed jobs and recurring cron workflows via API',
        'Support exponential backoff retries and Dead-Letter Queues (DLQ) for poison jobs',
        'Expose execution history, worker heartbeats, and manual replay controls',
      ],
      nonFunctional: [
        'Trigger 10M jobs/day within ±1 second drift (99.99% on-time firing)',
        'At-least-once delivery with fencing tokens & idempotent deduplication (zero double billing)',
        'Automatic orphan recovery within 35 seconds if a worker crashes mid-execution',
      ],
    },
    estimates: [
      { label: 'Jobs / Day', value: '10 Million' },
      { label: 'Peak Firing', value: '15k jobs/s' },
      { label: 'Trigger Drift', value: '< 1 sec' },
      { label: 'Lease TTL', value: '30 sec' },
    ],
    tradeoffs: [
      'Time-bucketed DB partitions + SKIP LOCKED leasing avoids thundering-herd polling',
      'Fencing tokens prevent a zombie worker from committing stale state after lease expiry',
      'Separate Dispatch Queue from long-running Worker Pool for clean horizontal scaling',
    ],
    steps: [
      {
        short: 'Time Buckets',
        title: 'Partitioned Time-Bucket Polling with Lease Acquisition',
        body: 'Scanning a single giant jobs table by next_run_at fails at 10M jobs/day. Partition jobs by minute bucket + shard_id. Coordinator nodes acquire leases using `SELECT ... FOR UPDATE SKIP LOCKED` with a monotonic fencing token and push ready jobs to a Dispatch Queue.',
        metrics: [
          { label: 'TRIGGER DRIFT', value: '0.4 s', level: 'good' },
          { label: 'DUP FIRES', value: '0', level: 'good' },
        ],
        nodes: placeNodes('chain4', [
          { id: 'api', type: 'server', label: 'Schedule API', role: 'Accepts cron/delayed job definitions.' },
          { id: 'db', type: 'db', label: 'Sharded Job DB', badge: 'Bucket + Shard', role: 'Indexed by (bucket_minute, status).' },
          { id: 'pol', type: 'server', label: 'Lease Poller', badge: 'SKIP LOCKED', role: 'Claims due jobs with 30s lease & fencing token.' },
          { id: 'q', type: 'queue', label: 'Dispatch Queue', badge: 'Ready Jobs', role: 'Distributes work evenly to stateless workers.' },
        ]),
        edges: [
          { from: 'api', to: 'db', label: 'Schedule' },
          { from: 'db', to: 'pol', label: 'Claim Batch' },
          { from: 'pol', to: 'q', label: 'Enqueue', kind: 'health' },
        ],
      },
      {
        short: 'Execute & Heal',
        title: 'Worker Heartbeats, Backoff Retries & Dead-Letter Queue',
        body: 'Workers extend leases via heartbeats while executing long tasks. If a worker dies, its lease expires after 30s and another worker safely retries with exponential backoff. Jobs failing max attempts move to a DLQ with full stack traces for replay.',
        metrics: [
          { label: 'RECOVERY', value: '< 35 s', level: 'good' },
          { label: 'SUCCESS RATE', value: '99.99%', level: 'good' },
        ],
        nodes: placeNodes('fan4', [
          { id: 'q', type: 'queue', label: 'Dispatch Queue', role: 'Delivers ready jobs to worker fleet.' },
          { id: 'w', type: 'server', label: 'Worker Pool', badge: 'Heartbeat 10s', role: 'Runs business logic idempotently.' },
          { id: 'db', type: 'db', label: 'Execution Log', badge: 'Fencing Check', role: 'Rejects writes from expired zombie leases.' },
          { id: 'dlq', type: 'queue', label: 'Dead-Letter\nQueue (DLQ)', badge: 'Alert + Replay', role: 'Isolates poison jobs for engineering triage.' },
        ]),
        edges: [
          { from: 'q', to: 'w', label: 'Consume' },
          { from: 'w', to: 'db', label: 'Commit State', kind: 'health' },
          { from: 'w', to: 'dlq', label: 'Max Retries', kind: 'fail' },
        ],
      },
    ],
  },
  {
    id: 'realtime-analytics-engine',
    title: 'Multi-Tenant Real-Time Analytics Engine',
    company: 'Observability · Write-Heavy Ingestion & OLAP',
    difficulty: 'Advanced',
    scale: '5M events/sec · Sub-second dashboard queries',
    requirements: {
      functional: [
        'Ingest high-volume telemetry, logs, and product analytics events per tenant',
        'Query real-time time-series rollups, p95 latencies, and conversion funnels',
        'Enforce per-tenant retention policies across hot NVMe and cold S3 archive',
      ],
      nonFunctional: [
        'Sustain 5M events/sec ingestion with zero data loss during traffic bursts',
        'Sub-500ms p95 dashboard queries with noisy-neighbor concurrency isolation',
        '8–12x columnar compression to keep 2-year historical storage affordable',
      ],
    },
    estimates: [
      { label: 'Ingestion', value: '5M ev/sec' },
      { label: 'Query p95', value: '< 500 ms' },
      { label: 'Compression', value: '8–12x' },
      { label: 'Hot / Cold', value: '30d / 2yr' },
    ],
    tradeoffs: [
      'Columnar OLAP (ClickHouse/Druid) beats row-oriented SQL by 50–100x on aggregations',
      'Pre-aggregated Materialized Views serve 90% of dashboards without scanning raw rows',
      'Tenant-keyed sorting `(tenant_id, timestamp)` + per-tenant query concurrency quotas',
    ],
    steps: [
      {
        short: 'Batch Ingest',
        title: 'Edge Collector Batching → Kafka → Columnar MergeTree',
        body: 'Inserting 5M individual rows/sec destroys any database. Edge Collectors compress events into 10,000-row micro-batches, stream them through Kafka partitioned by tenant_id, and bulk-insert into ClickHouse columnar storage with 10x compression.',
        metrics: [
          { label: 'INGEST LAG', value: '< 2 s', level: 'good' },
          { label: 'COMPRESSION', value: '10.4x', level: 'good' },
        ],
        nodes: placeNodes('chain4', [
          { id: 'sdk', type: 'users', label: 'Client SDKs\n& Agents', role: 'Emit telemetry & product events.' },
          { id: 'col', type: 'lb', label: 'Edge Collector', badge: 'Batch + Zstd', role: 'Validates schema and buffers micro-batches.' },
          { id: 'k', type: 'queue', label: 'Ingest Kafka', badge: 'By tenant_id', role: 'Absorbs traffic spikes & enables replay.' },
          { id: 'ch', type: 'db', label: 'ClickHouse\nCluster', badge: 'Columnar', role: 'Stores sorted compressed data parts.' },
        ]),
        edges: [
          { from: 'sdk', to: 'col', label: '5M ev/s' },
          { from: 'col', to: 'k', label: 'Micro-batch' },
          { from: 'k', to: 'ch', label: 'Bulk Insert', kind: 'health' },
        ],
      },
      {
        short: 'Rollups & Tiers',
        title: 'Materialized Rollups + Hot NVMe / Cold S3 Tiering',
        body: 'Incoming writes automatically update 1-minute and 1-hour Materialized Views so dashboards read kilobytes instead of gigabytes. Parts older than 30 days automatically tier off NVMe to S3 Object Storage while remaining queryable.',
        metrics: [
          { label: 'DASHBOARD P95', value: '240 ms', level: 'good' },
          { label: 'STORAGE COST', value: '-72%', level: 'good' },
        ],
        nodes: placeNodes('fan4', [
          { id: 'ui', type: 'users', label: 'Tenant\nDashboards', role: 'Runs live time-series & funnel queries.' },
          { id: 'qapi', type: 'server', label: 'Query Router', badge: 'Quota Guard', role: 'Enforces per-tenant concurrency limits.' },
          { id: 'mv', type: 'cache', label: 'Materialized\nRollups (NVMe)', badge: '1m / 1h Views', role: 'Serves 90% of charts in < 250 ms.' },
          { id: 's3', type: 'db', label: 'Cold Archive\n(S3 Parquet)', badge: '2-Year Tier', role: 'Low-cost historical compliance storage.' },
        ]),
        edges: [
          { from: 'ui', to: 'qapi', label: 'SQL/JSON' },
          { from: 'qapi', to: 'mv', label: 'Hot Rollup', kind: 'health' },
          { from: 'qapi', to: 's3', label: 'Historical' },
        ],
      },
    ],
  },
  {
    id: 'collaborative-sync-engine',
    title: 'Real-Time Collaborative Sync Engine',
    company: 'SaaS Productivity · Local-First & CRDT Sync',
    difficulty: 'Intermediate',
    scale: '500k active rooms · < 80ms cursor & edit sync',
    requirements: {
      functional: [
        'Sync live document edits and multiplayer cursors across 50+ editors per room',
        'Support offline local-first edits that merge cleanly without conflicts on reconnect',
        'Maintain durable version history and periodic compacted snapshots',
      ],
      nonFunctional: [
        'Sub-80ms p95 edit & cursor broadcast latency across 500k active rooms',
        'Fast cold document load (< 150ms) without replaying millions of historical deltas',
        'Zero lost edits even during WebSocket node crashes or rolling deployments',
      ],
    },
    estimates: [
      { label: 'Active Rooms', value: '500k' },
      { label: 'Sync Latency', value: '< 80 ms' },
      { label: 'Delta Payload', value: '~200 B' },
      { label: 'Snapshot Cycle', value: 'Every 30s' },
    ],
    tradeoffs: [
      'CRDT (Yjs/Automerge) enables true offline-first merges vs OT requiring a central authority',
      'Consistent-hashing sticky rooms keep all editors of one doc on the same WebSocket node',
      'Ephemeral cursor presence lives purely in memory/Redis, never written to Postgres',
    ],
    steps: [
      {
        short: 'Sticky Rooms',
        title: 'Consistent-Hash Room Routing + CRDT Delta Broadcast',
        body: 'The Edge Router hashes `document_id` so all collaborators editing the same document land on the same stateful Sync Node. Each keystroke sends a tiny 200-byte CRDT delta that merges deterministically in memory and broadcasts to peers in < 50 ms.',
        metrics: [
          { label: 'SYNC P95', value: '45 ms', level: 'good' },
          { label: 'CONFLICTS', value: '0', level: 'good' },
        ],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: 'Multiplayer\nEditors', role: 'Local-first clients running CRDT engine.' },
          { id: 'lb', type: 'lb', label: 'Consistent-Hash\nEdge Router', badge: 'By doc_id', role: 'Routes same room to same Sync Node.' },
          { id: 'ws', type: 'server', label: 'Sync Room\nNode (WS)', badge: 'In-Mem CRDT', role: 'Merges deltas & broadcasts to room peers.' },
          { id: 'ps', type: 'cache', label: 'Redis Pub/Sub', badge: 'Cross-Node', role: 'Bridges rooms during rolling deploys.' },
        ]),
        edges: [
          { from: 'u', to: 'lb', label: 'WSS Delta' },
          { from: 'lb', to: 'ws', label: 'Sticky Room', kind: 'health' },
          { from: 'ws', to: 'ps', label: 'Presence/Sync' },
        ],
      },
      {
        short: 'Compact & Save',
        title: 'Append-Only Delta Log + Periodic Snapshot Compaction',
        body: 'Writing full documents on every edit thrashes storage. Instead, Sync Nodes flush compressed delta batches to an append-only log every few seconds. A background Compactor merges deltas into a single binary snapshot in S3 + Postgres metadata every 30s for instant cold loads.',
        metrics: [
          { label: 'COLD LOAD', value: '120 ms', level: 'good' },
          { label: 'DATA LOSS', value: '0%', level: 'good' },
        ],
        nodes: placeNodes('fan4', [
          { id: 'ws', type: 'server', label: 'Sync Room\nNode', role: 'Batches CRDT deltas every 2–5s.' },
          { id: 'wal', type: 'queue', label: 'Delta WAL\nStream', badge: 'Durable Log', role: 'Guarantees no edits lost on node crash.' },
          { id: 'db', type: 'db', label: 'Doc Metadata\n(Postgres)', badge: 'ACL + Version', role: 'Stores permissions & latest snapshot pointer.' },
          { id: 's3', type: 'db', label: 'Compacted\nSnapshots (S3)', badge: 'Binary Blob', role: 'Fast single-fetch state for joining clients.' },
        ]),
        edges: [
          { from: 'ws', to: 'wal', label: 'Flush Deltas' },
          { from: 'wal', to: 'db', label: 'Index Version' },
          { from: 'wal', to: 's3', label: 'Compact 30s', kind: 'health' },
        ],
      },
    ],
  },
];
