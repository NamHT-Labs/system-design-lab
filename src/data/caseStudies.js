import { placeNodes } from './lessonBuilder.js';

export const CASE_STUDIES = [
  {
    id: 'url-shortener',
    title: 'Design a URL Shortener (TinyURL / Bitly)',
    company: 'Classic FAANG',
    difficulty: 'Beginner',
    duration: '35 min',
    scale: '100M writes/mo · 10B reads/mo (100:1 Read:Write)',
    requirements: {
      functional: [
        'Given a long URL, generate a unique short alias (e.g., `c2s.io/a8X9k2`)',
        'Redirect short URLs to the original URL with HTTP 301/302 in < 20 ms',
        'Support optional custom aliases and link expiration TTLs',
      ],
      nonFunctional: [
        'Read-heavy 100:1 ratio (~4,000 read QPS, ~40 write QPS)',
        'High availability (99.99%) — redirects must never fail',
        'Short codes must be unpredictable and collision-free',
      ],
    },
    estimates: [
      { label: 'WRITE QPS', value: '~40 / s' },
      { label: 'READ QPS', value: '~4,000 / s' },
      { label: '5-YR LINKS', value: '6 Billion' },
      { label: '5-YR STORAGE', value: '~3 TB' },
    ],
    steps: [
      {
        short: 'ID & Base62',
        title: 'Collision-free 7-char codes via Distributed ID + Base62',
        body: '62⁷ = 3.5 trillion unique codes. Instead of hashing and retrying collisions, use a Snowflake/Range ID generator (backed by ZooKeeper/etcd) and Base62-encode the unique 64-bit integer.',
        metrics: [{ label: 'COLLISIONS', value: '0%', level: 'good' }, { label: 'KEY SPACE', value: '3.5 Trillion', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: 'Client', sub: 'POST /shorten', role: 'Submits long URL.' },
          { id: 's', type: 'server', label: 'Write API', badge: 'Base62', role: 'Encodes unique ID.' },
          { id: 'id', type: 'cache', label: 'ID Range\nAllocator', badge: 'Zero Collide', role: 'Pre-allocates 1M ID blocks.' },
          { id: 'd', type: 'db', label: 'URL Store', badge: 'PK: short_id', role: 'Durable key-value table.' },
        ]),
        edges: [{ from: 'u', to: 's' }, { from: 's', to: 'id', kind: 'health', label: 'Next ID' }, { from: 's', to: 'd', label: 'INSERT' }],
      },
      {
        short: 'Fast Redirects',
        title: '95% Cache Hit Redirects with Redis + 301 vs 302',
        body: 'Hot links serve straight from Redis in 2 ms. Choose `301 Permanent` to offload browser/CDN repeats, or `302 Found` if you need accurate click analytics on every visit.',
        metrics: [{ label: 'REDIRECT P95', value: '12 ms', level: 'good' }, { label: 'CACHE HIT', value: '95%', level: 'good' }],
        nodes: placeNodes('fan4', [
          { id: 'u', type: 'users', label: 'Clickers', sub: 'GET /a8X9k2', role: '4,000 reads/sec.' },
          { id: 's', type: 'server', label: 'Redirect API', badge: '302 + Async', role: 'Returns Location header.' },
          { id: 'c', type: 'cache', label: 'Redis Cache', badge: '95% HIT', role: '2 ms lookup.' },
          { id: 'k', type: 'stream', label: 'Click Kafka', badge: 'Analytics', role: 'Counts clicks asynchronously.' },
        ]),
        edges: [{ from: 'u', to: 's' }, { from: 's', to: 'c', kind: 'health', active: true }, { from: 's', to: 'k', label: 'Async Log' }],
      },
    ],
    tradeoffs: [
      'HTTP 301 caches in browsers (saves server load) vs HTTP 302 hits your server every time (enables accurate click analytics).',
      'Pre-allocated ID Ranges avoid DB write locks and hash collisions, at the cost of non-sequential obfuscation (XOR scramble if needed).',
    ],
  },

  {
    id: 'chat-system',
    title: 'Design a Global Chat System (WhatsApp / Discord)',
    company: 'Meta / Discord',
    difficulty: 'Intermediate',
    duration: '45 min',
    scale: '50M DAU · 500k msg/s · Sub-100 ms delivery',
    requirements: {
      functional: [
        '1-on-1 and group messaging with delivery/read receipts',
        'Online/offline presence indicators and multi-device sync',
        'Persistent searchable chat history across reconnects',
      ],
      nonFunctional: [
        'Ultra-low latency (< 100 ms end-to-end delivery)',
        'Strictly ordered messages per conversation',
        'Zero lost messages even when recipients are offline',
      ],
    },
    estimates: [
      { label: 'CONCURRENT WS', value: '10M Sockets' },
      { label: 'MSG / SEC', value: '500k / s' },
      { label: 'DAILY DATA', value: '~50 TB / day' },
      { label: 'DELIVERY', value: '< 100 ms' },
    ],
    steps: [
      {
        short: 'WS + Pub/Sub',
        title: 'Stateful WebSocket Gateways bridged via Redis Pub/Sub',
        body: 'Each WS Gateway holds ~100k persistent sockets. When User A sends a message, Gateway 1 persists it with a Snowflake ID, looks up User B’s gateway in Session Registry, and routes via Pub/Sub.',
        metrics: [{ label: 'SOCKETS/NODE', value: '100k', level: 'good' }, { label: 'DELIVERY', value: '45 ms', level: 'good' }],
        nodes: placeNodes('cluster5', [
          { id: 'u', type: 'users', label: 'User A', sub: 'WebSocket', role: 'Sends encrypted message.' },
          { id: 'w1', type: 'gateway', label: 'WS Gateway 1', badge: '100k conns', role: 'Holds User A socket.' },
          { id: 'ps', type: 'cache', label: 'Redis Pub/Sub\n+ Presence', badge: 'Route', role: 'Locates User B gateway.' },
          { id: 'w2', type: 'gateway', label: 'WS Gateway 2', badge: 'Push B', role: 'Delivers live to User B.' },
          { id: 'd', type: 'storage', label: 'ScyllaDB /\nCassandra', badge: 'LSM Write', role: 'Partitioned by channel_id.' },
        ]),
        edges: [{ from: 'u', to: 'w1' }, { from: 'w1', to: 'd', label: 'Persist' }, { from: 'w1', to: 'ps', kind: 'health' }, { from: 'ps', to: 'w2', kind: 'health', active: true }],
      },
      {
        short: 'Offline Push',
        title: 'Offline Inbox + APNs/FCM Mobile Push Notifications',
        body: 'If User B is offline, the message stays durably in ScyllaDB (partitioned by `(channel_id, message_id)`) and triggers an async Push Notification worker via Kafka.',
        metrics: [{ label: 'OFFLINE SYNC', value: 'Guaranteed', level: 'good' }, { label: 'ORDERING', value: 'Snowflake ID', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'w', type: 'gateway', label: 'WS Gateway', badge: 'User Offline', role: 'Detects offline recipient.' },
          { id: 'd', type: 'storage', label: 'ScyllaDB', badge: 'Durable Log', role: 'Synced when B reconnects.' },
          { id: 'q', type: 'queue', label: 'Push Queue', badge: 'Async', role: 'Buffers mobile notifications.' },
          { id: 'p', type: 'worker', label: 'APNs / FCM', badge: 'Mobile Push', role: 'Wakes iOS/Android device.' },
        ]),
        edges: [{ from: 'w', to: 'd' }, { from: 'w', to: 'q', kind: 'health' }, { from: 'q', to: 'p', active: true }],
      },
    ],
    tradeoffs: [
      'Cassandra/ScyllaDB (LSM-Tree) partitioned by `(channel_id, bucket)` handles millions of append-only chat writes/sec far better than a single SQL Primary.',
      'Presence heartbeats every 30s with a 60s Redis TTL avoid flooding servers on brief cellular drops.',
    ],
  },

  {
    id: 'news-feed',
    title: 'Design a Social News Feed (Twitter / X)',
    company: 'Twitter / Meta',
    difficulty: 'Intermediate',
    duration: '45 min',
    scale: '200M DAU · Celebrity 50M followers · < 200 ms feed load',
    requirements: {
      functional: [
        'Users publish posts (text, images, video)',
        'Users view a ranked/chronological Home Timeline of accounts they follow',
        'Handle both regular users (200 followers) and celebrities (50M followers)',
      ],
      nonFunctional: [
        'Home timeline p95 latency < 200 ms',
        'Eventual consistency (2–5 second post propagation is acceptable)',
        'High availability (AP favored over strict CP)',
      ],
    },
    estimates: [
      { label: 'FEED READS', value: '300k QPS' },
      { label: 'POST WRITES', value: '5k QPS' },
      { label: 'FAN-OUT', value: 'Hybrid Model' },
      { label: 'FEED P95', value: '< 150 ms' },
    ],
    steps: [
      {
        short: 'Hybrid Fan-Out',
        title: 'Fan-Out on Write (Normal Users) + Fan-Out on Read (Celebrities)',
        body: 'Normal users (< 10k followers) push post IDs asynchronously into followers’ Redis Timeline caches on write. Celebrities (50M followers) skip fan-out-on-write and merge into feeds on read — avoiding 50M-write storms!',
        metrics: [{ label: 'NORMAL FEED', value: 'Redis 5 ms', level: 'good' }, { label: 'CELEBRITY', value: 'Merge on Read', level: 'good' }],
        nodes: placeNodes('cluster5', [
          { id: 'p', type: 'server', label: 'Post Service', badge: 'Publish', role: 'Saves post + emits event.' },
          { id: 'q', type: 'stream', label: 'Fan-Out\nQueue', badge: 'Kafka', role: 'Async fan-out pipeline.' },
          { id: 'c', type: 'cache', label: 'Redis\nTimelines', badge: 'Precomputed', role: 'Stores top 500 post IDs/user.' },
          { id: 'ce', type: 'cache', label: 'Celebrity\nPosts Cache', badge: 'Pull Merge', role: 'Merged on read for mega-accounts.' },
          { id: 'f', type: 'server', label: 'Feed API', badge: 'Rank + Hydrate', role: 'Merges timelines in < 120 ms.' },
        ]),
        edges: [{ from: 'p', to: 'q' }, { from: 'q', to: 'c', kind: 'health' }, { from: 'c', to: 'f' }, { from: 'ce', to: 'f', kind: 'health', active: true }],
      },
    ],
    tradeoffs: [
      'Pure Fan-Out-on-Write gives blazing reads but explodes when Taylor Swift tweets to 90M followers.',
      'Hybrid Fan-Out combines instant precomputed feeds for 99.9% of users with pull-merge for top 0.1% celebrities.',
    ],
  },

  {
    id: 'ride-hailing',
    title: 'Design a Ride-Hailing System (Uber / Grab)',
    company: 'Uber / Lyft',
    difficulty: 'Advanced',
    duration: '45 min',
    scale: '1M active drivers · 300k GPS updates/s · Real-time dispatch',
    requirements: {
      functional: [
        'Drivers stream live GPS location every 3–5 seconds',
        'Riders request rides, see ETA/fare, and match with nearest available driver',
        'Guarantee a driver is NEVER double-booked for two riders simultaneously',
      ],
      nonFunctional: [
        'High write ingestion (300k+ GPS updates/sec)',
        'Low-latency spatial matching (< 500 ms)',
        'Strong consistency on trip assignment (no double-dispatch)',
      ],
    },
    estimates: [
      { label: 'GPS INGEST', value: '300k / s' },
      { label: 'SPATIAL IDX', value: 'H3 Hexagons' },
      { label: 'MATCH LOCK', value: 'Atomic / Redis' },
      { label: 'ETA P95', value: '< 300 ms' },
    ],
    steps: [
      {
        short: 'H3 Matching',
        title: 'H3 Hexagonal Grid + Atomic Driver Reservation',
        body: 'Drivers stream GPS over WebSockets into an in-memory H3 Hexagonal index (6 equidistant neighbors). Dispatch queries the rider’s k-ring, scores ETA, and atomically locks one driver (`SET NX` / DB conditional update) before confirming.',
        metrics: [{ label: 'GPS WRITE', value: '300k / s', level: 'good' }, { label: 'DOUBLE BOOK', value: '0%', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'd', type: 'users', label: '1M Drivers', sub: 'GPS every 3s', role: 'Streams live coordinates.' },
          { id: 'h', type: 'cache', label: 'H3 Spatial\nIndex', badge: 'In-Memory', role: 'Maps hex cell → free drivers.' },
          { id: 'm', type: 'server', label: 'Dispatch &\nLock Svc', badge: 'Atomic Lock', role: 'Prevents double-booking.' },
          { id: 't', type: 'db', label: 'Trips DB', badge: 'ACID State', role: 'Durable trip state machine.' },
        ]),
        edges: [{ from: 'd', to: 'h', kind: 'heavy' }, { from: 'h', to: 'm', kind: 'health', active: true }, { from: 'm', to: 't' }],
      },
    ],
    tradeoffs: [
      'Driver GPS locations are ephemeral (overwrite in RAM/Redis, batch-archive to S3 for analytics) — never write 300k GPS pings/sec to PostgreSQL!',
      'Trip state transitions (`REQUESTED → MATCHED → IN_PROGRESS → COMPLETED`) use strict ACID / optimistic locking.',
    ],
  },

  {
    id: 'video-streaming',
    title: 'Design a Video Streaming Platform (YouTube)',
    company: 'Google / Netflix',
    difficulty: 'Intermediate',
    duration: '45 min',
    scale: '500 hrs uploaded/min · Billions of views/day · Global CDN',
    requirements: {
      functional: [
        'Resumable upload of multi-GB raw videos',
        'Async transcoding into multiple resolutions (360p, 720p, 1080p, 4K) & adaptive HLS/DASH chunks',
        'Smooth adaptive bitrate playback worldwide with minimal buffering',
      ],
      nonFunctional: [
        'Ultra-high egress bandwidth served from Edge CDNs',
        'Durable raw + transcoded storage (11 nines)',
        'Eventual consistency for view counts & comments',
      ],
    },
    estimates: [
      { label: 'UPLOAD FLOW', value: 'Pre-signed S3' },
      { label: 'TRANSCODE', value: 'DAG Workers' },
      { label: 'CDN OFFLOAD', value: '98% Edge' },
      { label: 'STREAMING', value: 'HLS / DASH' },
    ],
    steps: [
      {
        short: 'Upload → DAG',
        title: 'Multipart Pre-signed S3 Upload → Parallel Transcoding DAG',
        body: 'Creators upload chunked raw video directly to S3 via Pre-signed URLs. An S3 event triggers a Transcoding DAG that splits video into 5-second GOP segments, encodes 360p–4K in parallel, and pushes HLS playlists to CDN Edge.',
        metrics: [{ label: 'ENCODE SPEED', value: 'Parallel GOP', level: 'good' }, { label: 'PLAYBACK HIT', value: '98% CDN', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: 'Creator', sub: 'Multipart S3', role: 'Resumable direct upload.' },
          { id: 'st', type: 'storage', label: 'Raw S3\nBucket', badge: 'Trigger', role: 'Fires transcode pipeline.' },
          { id: 'w', type: 'worker', label: 'Transcode\nDAG Fleet', badge: '360p → 4K', role: 'Parallel HLS/DASH encoding.' },
          { id: 'cdn', type: 'cdn', label: 'Global CDN', badge: '98% HIT', role: 'Adaptive bitrate playback.' },
        ]),
        edges: [{ from: 'u', to: 'st', kind: 'heavy' }, { from: 'st', to: 'w', kind: 'health' }, { from: 'w', to: 'cdn', active: true, label: 'HLS Chunks' }],
      },
    ],
    tradeoffs: [
      'Chunking video into parallel 5-second GOP segments turns a 2-hour single-machine encode into a 3-minute parallel cloud job.',
      'Popular videos replicate aggressively to ISP-embedded CDN caches (like Netflix Open Connect); long-tail videos stay in S3.',
    ],
  },

  {
    id: 'payment-system',
    title: 'Design a Payment & Checkout System (Stripe)',
    company: 'Stripe / PayPal',
    difficulty: 'Advanced',
    duration: '45 min',
    scale: 'Zero lost money · Strict Idempotency · Double-Entry Ledger',
    requirements: {
      functional: [
        'Process customer checkouts via external PSPs (Visa/Mastercard/Stripe)',
        'Support refunds, partial captures, and merchant payouts',
        'Maintain an immutable auditable Double-Entry Ledger (Debits = Credits)',
      ],
      nonFunctional: [
        'Zero double-charges under retries or crashes (Strict Idempotency)',
        'CP consistency on balances & ledger entries',
        'End-of-day automated reconciliation with bank settlement files',
      ],
    },
    estimates: [
      { label: 'DOUBLE CHARGE', value: '0% (Idemp.)' },
      { label: 'LEDGER', value: 'Append-Only' },
      { label: 'EVENT SYNC', value: 'Outbox + CDC' },
      { label: 'AUDIT', value: 'Daily Recon' },
    ],
    steps: [
      {
        short: 'Idempotent Ledger',
        title: 'Idempotency-Key + Double-Entry Ledger + Outbox + Reconciliation',
        body: 'Checkout enforces `Idempotency-Key` atomically, records balanced Debit/Credit rows in an immutable SQL Ledger + Outbox table, calls the external PSP safely, and runs nightly Reconciliation jobs against bank settlement reports.',
        metrics: [{ label: 'CONSISTENCY', value: 'Strict ACID', level: 'good' }, { label: 'LEDGER SUM', value: 'Always 0', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: 'Checkout', sub: 'Idemp-Key', role: 'Safe against retries.' },
          { id: 's', type: 'shield', label: 'Payment\nOrchestrator', badge: 'SAGA + Key', role: 'Coordinates PSP & state.' },
          { id: 'd', type: 'db', label: 'Double-Entry\nLedger + Outbox', badge: 'ACID', role: 'Immutable Debit/Credit rows.' },
          { id: 'r', type: 'worker', label: 'Daily Recon', badge: 'Bank Diff', role: 'Catches any PSP mismatch.' },
        ]),
        edges: [{ from: 'u', to: 's', label: 'UUID Key' }, { from: 's', to: 'd', kind: 'health', active: true, label: 'Atomic' }, { from: 'd', to: 'r', label: 'Reconcile' }],
      },
    ],
    tradeoffs: [
      'Never store just a mutable `balance = 100` integer without an append-only Double-Entry Ledger — ledgers make auditing and dispute resolution airtight.',
      'External banks can silently diverge; automated nightly Reconciliation is mandatory in every real fintech system.',
    ],
  },
];
