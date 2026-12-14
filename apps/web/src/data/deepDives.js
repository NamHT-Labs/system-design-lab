/**
 * Rich Deep Dive notes, real-world case studies, interview Q&A, and YouTube episode slots
 * for the highest-impact System Design lessons.
 *
 * To embed a Code to Scale YouTube episode, set `youtubeId: 'dQw4w9WgXcQ'` on any lesson key.
 */
export const DEEP_DIVES = {
  'scalability': {
    youtubeId: null,
    overview: 'Scalability is a system’s ability to handle growing load (QPS, data volume, concurrent users) without degrading p95 latency or availability. Every scaling journey starts vertically for simplicity, then shifts horizontally once hardware ceilings or fault-tolerance requirements demand it.',
    mechanics: [
      'Vertical Scaling (Scale Up): Upgrade CPU, RAM, or NVMe on one host. Zero architectural changes, zero network serialization overhead, but hard physical ceiling and Single Point of Failure.',
      'Horizontal Scaling (Scale Out): Run N stateless instances behind a Load Balancer. Unlock elastic auto-scaling and multi-AZ survival, requiring externalized sessions (Redis) and shared storage.',
      'Bottleneck Progression: App CPU scales horizontally first; next bottleneck is usually DB connections/reads (solved via pooling, caching, read replicas), then DB writes (solved via sharding or async queues).',
    ],
    pros: [
      'Horizontal scaling delivers near-linear throughput growth and zero-downtime rolling updates',
      'Vertical scaling keeps early-stage codebases radically simple and avoids distributed bugs',
      'Auto-scaling on CPU/queue-depth metrics cuts off-peak cloud spend by 40–60%',
    ],
    cons: [
      'Horizontal scaling introduces Load Balancers, distributed tracing, and session externalization',
      'Stateful tiers (databases, WebSockets) do not scale horizontally as trivially as stateless APIs',
      'Aggressive auto-scaling without DB connection pooling (PgBouncer) can DDoS your own database',
    ],
    realWorld: [
      { company: 'Stack Overflow', how: 'Famously scaled to hundreds of millions of monthly views on a handful of heavily vertically-scaled bare-metal SQL servers before needing wide sharding.' },
      { company: 'Netflix', how: 'Runs tens of thousands of stateless AWS EC2/container instances horizontally across multiple regions with predictive auto-scaling ahead of evening peaks.' },
    ],
    interviewQA: [
      { q: 'When would you intentionally choose Vertical Scaling over Horizontal Scaling?', a: 'Early-stage startups, single-node analytical workloads, or OLTP databases under ~20k QPS where avoiding distributed transactions and cross-shard JOINs saves months of engineering.' },
      { q: 'What breaks first if you auto-scale stateless API pods from 10 to 500 during a flash sale?', a: 'Usually Database `max_connections` (fixed with PgBouncer/RDS Proxy) or downstream third-party rate limits (fixed with queues & circuit breakers).' },
    ],
  },

  'consistent-hashing': {
    youtubeId: null,
    overview: 'When partitioning a distributed cache or database across N servers, naive `hash(key) % N` remaps nearly 100% of keys whenever N changes — causing catastrophic cache-miss storms. Consistent Hashing maps both nodes and keys onto a circular ring (0 to 2³²−1) so resizing moves only ~K/N keys.',
    mechanics: [
      'Place each server at one or more positions on the ring by hashing its node ID.',
      'To locate a key, hash it onto the ring and walk clockwise to the first server encountered (binary search in O(log N)).',
      'Assign 100–200 Virtual Nodes (vnodes) per physical host to eliminate uneven arc gaps and weight stronger hardware proportionally.',
    ],
    pros: [
      'Adding or removing 1 node only remaps ~K/N keys instead of ~90%+',
      'Virtual nodes balance load smoothly and spread a crashed node’s traffic across ALL surviving peers instead of overloading 1 neighbor',
      'Zero central coordination needed once all routers share the ring membership list',
    ],
    cons: [
      'Hot keys (e.g. a single viral celebrity profile) still hit the single owning shard regardless of vnodes',
      'Requires gossip or a coordinator (etcd/ZooKeeper) to keep ring membership consistent across clients',
      'Slightly higher client memory to store the sorted ring array of vnodes',
    ],
    realWorld: [
      { company: 'Amazon Dynamo', how: 'Pioneered consistent hashing + virtual nodes to partition key-value storage across thousands of commodity nodes.' },
      { company: 'Discord', how: 'Uses consistent hashing to route guild WebSocket traffic to the exact Elixir/Rust node holding that server’s live state.' },
    ],
    interviewQA: [
      { q: 'Why do we need Virtual Nodes on a Consistent Hash Ring?', a: 'With 1 point per server, random placement creates skewed arcs (one server might own 50% of the ring) and a single failure dumps 100% of its load onto one neighbor. 150 vnodes/server smooths both.' },
      { q: 'Does Consistent Hashing solve a Hot Key problem?', a: 'No! A single hot key still hashes to one point. Solve hot keys with local L1 caching or key salting (`key#0..#9`).' },
    ],
  },

  'cap-theorem': {
    youtubeId: null,
    overview: 'Eric Brewer’s CAP theorem proves that a distributed data store can provide at most two of Consistency (Linearizability), Availability, and Partition Tolerance. Because real networks always drop packets eventually (P is non-negotiable), every distributed store must choose CP or AP during a partition.',
    mechanics: [
      'CP (Consistency + Partition Tolerance): During a network split, minority nodes refuse writes/reads (returning errors) rather than risking stale or conflicting data.',
      'AP (Availability + Partition Tolerance): Every non-failing node continues answering reads/writes during a split, converging asynchronously via conflict resolution once healed.',
      'PACELC Extension: Even when there is NO partition (Else), you still trade off Latency (async replication) vs Consistency (sync quorum replication).',
    ],
    pros: [
      'CP guarantees strict financial accuracy, unique seat booking, and zero double-spending',
      'AP guarantees always-on UX for shopping carts, DNS, social feeds, and telemetry ingestion',
      'Tunable stores (Cassandra, DynamoDB) let you pick CP or AP per query via quorum levels',
    ],
    cons: [
      'CP reduces availability during cross-datacenter fiber cuts and adds coordination latency',
      'AP requires careful conflict resolution (CRDTs, Vector Clocks, or business merge rules)',
      'Engineers frequently misapply CAP by forgetting PACELC’s normal-operation latency trade-off',
    ],
    realWorld: [
      { company: 'Google Spanner', how: 'Chooses CP globally using Paxos groups + TrueTime atomic clocks to deliver external consistency across continents.' },
      { company: 'Amazon Cart', how: 'Historically chose AP (Dynamo) so customers can ALWAYS add items to cart; conflicts merge via set union.' },
    ],
    interviewQA: [
      { q: 'Why do distributed engineers say "CA systems do not exist in distributed computing"?', a: 'Network partitions are physical reality (cut cables, switch failures, GC pauses). You cannot opt out of P — you only choose how to behave when P happens (CP vs AP).' },
    ],
  },

  'load-balancing': {
    youtubeId: null,
    overview: 'Load Balancers sit at the front door of your server fleet, decoupling clients from backend IPs, distributing load according to workload-aware algorithms, terminating TLS, and ejecting failed nodes via active health checks.',
    mechanics: [
      'Layer 4 (Transport / NLB): Routes raw TCP/UDP packets by IP + Port at millions of connections/sec without decrypting HTTP.',
      'Layer 7 (Application / ALB / Envoy): Terminates TLS, inspects HTTP paths (`/orders` vs `/search`), headers, and cookies for smart routing.',
      'Algorithms: Round Robin for uniform calls; Least Connections for mixed heavy/light work; Consistent Hash for cache-affinity sticky routing.',
    ],
    pros: [
      'Enables zero-downtime deployments, auto-scaling, and instant failure isolation',
      'Offloads expensive TLS handshakes and gzip/brotli compression from app servers',
      'Protects private backend subnets from direct internet exposure',
    ],
    cons: [
      'A single Load Balancer is a SPOF — always deploy Active-Standby pairs or multi-AZ Active-Active behind DNS/Anycast',
      'L4 LBs struggle to balance long-lived HTTP/2 gRPC connections across newly scaled pods (use L7 Envoy instead)',
      'Sticky sessions break even load distribution and complicate rolling restarts',
    ],
    realWorld: [
      { company: 'Cloudflare', how: 'Combines BGP Anycast at the edge with L4 (Maglev/Unimog) and L7 (Pingora) load balancers to handle 50M+ HTTP req/s.' },
      { company: 'GitHub', how: 'Uses GLB (L4 consistent-hashing directors) in front of HAProxy L7 tiers for zero-downtime maintenance.' },
    ],
    interviewQA: [
      { q: 'Round Robin vs Least Connections — when does the difference show up dramatically?', a: 'Whenever request durations vary widely (e.g., 5 ms JSON fetch mixed with 5 s PDF export or WebSocket connections). Round Robin blindly piles work onto busy nodes.' },
      { q: 'How do you make the Load Balancer itself highly available?', a: 'Run Active-Passive pairs sharing a Floating IP (keepalived/VRRP) inside a datacenter, and Active-Active across regions via GeoDNS or BGP Anycast.' },
    ],
  },

  'idempotency': {
    youtubeId: null,
    overview: 'In distributed networks, clients MUST retry timed-out requests — but retrying a non-idempotent `POST /payments` can double-charge customers. Idempotency guarantees that executing the same request 1 time or 10 times produces the exact same business outcome.',
    mechanics: [
      'Client generates a unique UUID (`Idempotency-Key`) when the user clicks Pay, keeping the same key across all retries.',
      'Server checks the key inside the SAME ACID database transaction (with a `UNIQUE` index) as the payment/order insert.',
      'If the key already exists, return the stored original response (`200/201`) without re-executing side effects. Reject mismatched payloads reusing the same key with `422`.',
    ],
    pros: [
      'Makes network retries completely safe for payments, orders, and ledger transfers',
      'Eliminates duplicate orders caused by impatient double-clicks or flaky mobile networks',
      'Works cleanly across both synchronous HTTP APIs and async Kafka/SQS consumers',
    ],
    cons: [
      'Requires extra database storage and a TTL cleanup job (e.g., retain keys for 24–72 hours)',
      'In-flight concurrent retries with the same key need row-level locking or a `409 Conflict / Retry-After` guard',
    ],
    realWorld: [
      { company: 'Stripe', how: 'Made `Idempotency-Key` an industry standard — storing serialized API responses for 24 hours so retries replay byte-for-byte.' },
      { company: 'Uber', how: 'Uses client-generated request UUIDs on trip creation so flaky cellular retries never dispatch two drivers.' },
    ],
    interviewQA: [
      { q: 'What happens if two identical retries with the same Idempotency-Key arrive at the EXACT same millisecond?', a: 'The database `UNIQUE` constraint (or an atomic `INSERT ... ON CONFLICT`) ensures only one transaction wins; the second either waits or returns `409 Conflict` telling the client to retry briefly.' },
    ],
  },

  'rate-limiting': {
    youtubeId: null,
    overview: 'Rate Limiting caps how many requests a user, IP, or API key can make in a time window — defending your platform from DDoS floods, credential stuffing, buggy infinite client loops, and noisy neighbors.',
    mechanics: [
      'Token Bucket: Tokens refill at rate R up to capacity B. Allows short bursts while capping long-term average rate (most popular).',
      'Sliding Window Counter: Blends current and previous fixed-window counts to eliminate boundary burst spikes in O(1) memory.',
      'Distributed Enforcement: Run atomic Redis Lua scripts at the API Gateway so multiple gateway pods share one consistent counter with zero race conditions.',
    ],
    pros: [
      'Protects downstream databases and paid third-party APIs from runaway costs and outages',
      'Enforces tiered SaaS monetization quotas (Free: 60/min, Pro: 1,000/min)',
      'Returns clear `HTTP 429 Too Many Requests` + `Retry-After` headers for polite client backoff',
    ],
    cons: [
      'Central Redis adds ~1 ms latency per request (fail-open vs fail-closed decision needed if Redis goes down)',
      'IP-based throttling can unfairly block thousands of users sharing a corporate/mobile carrier NAT IP',
    ],
    realWorld: [
      { company: 'Stripe', how: 'Runs Redis-backed Token Bucket rate limiters at the edge with separate concurrency limiters for heavy endpoints.' },
      { company: 'Cloudflare', how: 'Uses distributed Sliding Window counters across 300+ edge PoPs to mitigate Layer 7 DDoS floods.' },
    ],
    interviewQA: [
      { q: 'If your Redis rate-limiter cluster goes down, should the API Gateway fail OPEN or fail CLOSED?', a: 'Usually fail OPEN for customer-facing APIs (with a local in-memory fallback limit per gateway pod) so a Redis hiccup does not cause a total site outage — except on ultra-sensitive login/payment endpoints where you may fail closed.' },
    ],
  },

  'caching-strategies': {
    youtubeId: null,
    overview: 'Caching stores frequently accessed data in fast RAM (1–3 ms) instead of disk-backed databases (15–50 ms). Choosing the right read/write pattern determines your latency, write throughput, and staleness window.',
    mechanics: [
      'Cache-Aside (Lazy): App checks Cache → on Miss queries DB → writes to Cache with TTL. Safest default.',
      'Write-Through: App writes synchronously to Cache + DB together. Always fresh, but adds write latency and caches cold keys.',
      'Write-Back (Behind): App writes to Cache and returns immediately; background worker flushes batched writes to DB asynchronously (blazing writes, crash data-loss risk).',
    ],
    pros: [
      'Slashes read latency by 10–30x and absorbs 85–95% of database read load',
      'Cache-Aside degrades gracefully if Redis restarts (falls back to DB)',
      'Write-Back coalesces 1,000 counter increments into 1 DB update',
    ],
    cons: [
      'Introduces cache invalidation complexity and bounded staleness',
      'Vulnerable to Cache Penetration (querying non-existent keys — fix with Bloom Filter or caching null) and Cache Stampede',
    ],
    realWorld: [
      { company: 'Meta (TAO)', how: 'Serves billions of social-graph reads/sec via a multi-tier distributed write-through/read-through cache in front of MySQL.' },
      { company: 'Twitter / X', how: 'Pre-computes home timelines into Redis lists (fan-out-on-write) for sub-50 ms feed loads.' },
    ],
    interviewQA: [
      { q: 'How do you stop an attacker from bypassing your cache by requesting millions of random non-existent product IDs (Cache Penetration)?', a: 'Put a Bloom Filter in front of the cache to reject absent IDs in < 1 ms, AND cache negative `NULL` results with a short 60s TTL.' },
    ],
  },

  'cache-stampede': {
    youtubeId: null,
    overview: 'A Cache Stampede (Thundering Herd) happens when a heavily requested hot key expires and thousands of concurrent requests miss simultaneously — slamming the database with identical queries and knocking it offline.',
    mechanics: [
      'Request Coalescing (Singleflight): Only 1 in-flight request queries the DB for a missing key; all concurrent callers await that single shared promise.',
      'TTL Jitter: Add random variance (`baseTTL + random(0..20%)`) so bulk-loaded keys never expire in lockstep.',
      'Probabilistic Early Refresh / Background Warmer: Refresh hot keys asynchronously shortly BEFORE their TTL reaches zero.',
    ],
    pros: [
      'Collapses 10,000 simultaneous DB queries down to exactly 1 query',
      'TTL jitter takes 1 line of code and eliminates periodic synchronized load spikes',
    ],
    cons: [
      'Singleflight works per app server — across 100 pods, 100 queries may still fire unless paired with a distributed Redis lock',
      'Distributed mutex locks require careful short TTLs to avoid stalling readers if the lock holder crashes',
    ],
    realWorld: [
      { company: 'Meta Memcache', how: 'Uses Memcache "Leases" — issuing a 64-bit lease token to the first miss while telling concurrent callers to wait 10 ms and retry.' },
    ],
    interviewQA: [
      { q: 'What is the difference between Cache Stampede, Cache Penetration, and Cache Avalanche?', a: 'Stampede = 1 hot key expires under heavy load. Penetration = requests for keys that do not exist in cache OR DB. Avalanche = thousands of keys expire at the exact same second (or Redis crashes).' },
    ],
  },

  'sql-vs-nosql': {
    youtubeId: null,
    overview: 'Choosing between SQL (PostgreSQL, MySQL) and NoSQL (DynamoDB, MongoDB, Cassandra) is one of the highest-signal decisions in System Design. Never pick by hype — pick by data relationships, consistency requirements, and write/read scale.',
    mechanics: [
      'Relational (SQL): Rigid schema, normalized tables, rich ad-hoc JOINs, full multi-table ACID transactions. Scales vertically easily and scales reads with Read Replicas.',
      'NoSQL (KV, Document, Wide-Column): Schema flexibility, denormalized aggregates, partition-key-first access patterns, built-in horizontal sharding across commodity nodes.',
    ],
    pros: [
      'SQL gives rock-solid data integrity, foreign keys, and effortless ad-hoc reporting',
      'NoSQL scales writes horizontally to millions of ops/sec with predictable single-digit-ms key lookups',
    ],
    cons: [
      'Sharding SQL horizontally across servers is operationally painful',
      'NoSQL forces you to know your query patterns upfront — ad-hoc cross-entity JOINs are slow or impossible',
    ],
    realWorld: [
      { company: 'Stripe', how: 'Runs core payment ledgers on sharded Relational/MongoDB with strict transactional invariants.' },
      { company: 'Discord', how: 'Migrated trillions of chat messages from MongoDB → Cassandra → ScyllaDB (Wide-Column NoSQL) for predictable p99 write/read latency.' },
    ],
    interviewQA: [
      { q: 'How should you justify choosing SQL vs NoSQL in an interview?', a: 'State your data access patterns first: "Orders and balances need multi-row ACID + relational queries → PostgreSQL. Chat messages are append-only, queried strictly by `(channel_id, timestamp)` at massive write scale → Cassandra/DynamoDB."' },
    ],
  },

  'b-trees': {
    youtubeId: null,
    overview: 'B+ Trees are the storage backbone of PostgreSQL, MySQL InnoDB, and SQLite. By packing hundreds of sorted keys into each disk page (high branching factor), a B+ Tree indexes billions of rows in just 3–4 disk hops.',
    mechanics: [
      'Internal pages hold ONLY routing keys and child page pointers — maximizing fan-out (~500 children per 8 KB page).',
      'Leaf pages hold actual rows (clustered index) or primary-key pointers (secondary index) and are doubly linked for blazing `BETWEEN` range scans.',
      'Writes modify pages in place (after logging to WAL) and split full pages when needed.',
    ],
    pros: [
      'Predictable O(log N) reads (typically 3–4 hops even for 100M+ rows) with top levels cached in RAM',
      'Sequential linked leaf pages make range queries (`ORDER BY`, `BETWEEN`) super fast',
    ],
    cons: [
      'Random writes cause in-place page rewrites and page splits (write amplification) — slower than LSM-Trees under extreme write ingestion',
      'Random UUIDv4 primary keys fragment B+ Tree pages; prefer monotonic UUIDv7 / ULID / Snowflake IDs!',
    ],
    realWorld: [
      { company: 'MySQL InnoDB', how: 'Stores the entire table inside the Primary Key B+ Tree (Clustered Index) so PK lookups take zero extra heap hops.' },
    ],
    interviewQA: [
      { q: 'Why do random UUIDv4 primary keys hurt B+ Tree write performance compared to UUIDv7 or Snowflake IDs?', a: 'Random UUIDv4 inserts scatter across random leaf pages, causing constant cache misses and page splits. Time-ordered UUIDv7 appends cleanly to the rightmost leaf page.' },
    ],
  },

  'lsm-trees': {
    youtubeId: null,
    overview: 'Log-Structured Merge (LSM) Trees power write-heavy engines like Cassandra, RocksDB, ScyllaDB, and LevelDB. Instead of random in-place disk updates, LSM-Trees convert every write into a fast sequential append.',
    mechanics: [
      'Writes append to a sequential WAL (durability) and insert into a sorted in-memory MemTable (Skip List / Red-Black Tree).',
      'When MemTable fills, it flushes sequentially to disk as an immutable sorted SSTable (Sorted String Table).',
      'Background Compaction merges overlapping SSTables, drops overwritten versions and delete tombstones, while Bloom Filters skip irrelevant SSTables on read.',
    ],
    pros: [
      'Massive write throughput — turns random writes into sequential disk I/O',
      'High storage compression because SSTables are immutable and compacted tightly',
    ],
    cons: [
      'Reads may check MemTable + multiple SSTable levels (mitigated by Bloom Filters and block caches)',
      'Heavy background compaction can cause temporary p99 tail latency spikes',
    ],
    realWorld: [
      { company: 'Meta RocksDB', how: 'Embedded LSM engine powering MyRocks, Kafka Streams state stores, Flink checkpoints, and CockroachDB/TiKV.' },
    ],
    interviewQA: [
      { q: 'How does an LSM-Tree delete a key if SSTables on disk are immutable?', a: 'It writes a special "Tombstone" marker to the MemTable. Readers stop when they see the tombstone, and background Compaction later reclaims the space.' },
    ],
  },

  'database-replication': {
    youtubeId: null,
    overview: 'Database Replication copies data across multiple machines for high availability, disaster recovery, and read scaling. Understanding the trade-offs between Sync vs Async replication and Replication Lag is essential.',
    mechanics: [
      'Leader-Follower: Single Primary accepts all writes and streams WAL/binlog to Read Replicas. Best default for 90% of apps.',
      'Semi-Synchronous: Wait for 1 standby replica ACK before confirming COMMIT (zero data loss on primary crash) while remaining read replicas replicate asynchronously.',
      'Multi-Leader: Multiple regions accept local writes for low write latency, requiring conflict resolution (LWW / CRDTs).',
    ],
    pros: [
      'Scales read throughput linearly by adding Read Replicas',
      'Survives single-node and single-AZ outages with automatic Standby promotion',
    ],
    cons: [
      'Asynchronous Replication Lag (50–500 ms) causes stale reads if a user immediately reads their own edit from a replica',
      'Failover promotion risks Split Brain if the old leader is not properly fenced',
    ],
    realWorld: [
      { company: 'AWS Aurora', how: 'Decouples storage from compute, replicating 6 storage copies across 3 AZs with sub-10 ms replica lag.' },
    ],
    interviewQA: [
      { q: 'How do you guarantee Read-Your-Own-Writes consistency when using Read Replicas?', a: 'Route reads for the user’s own profile/recent writes to Primary for ~5 seconds after a write, or pass the committed WAL LSN (Log Sequence Number) so replicas wait until they catch up to that LSN.' },
    ],
  },

  'sharding': {
    youtubeId: null,
    overview: 'Horizontal Sharding splits a massive database across independent servers so write throughput and storage scale linearly beyond any single machine’s limits. Choosing the Shard Key is the single most critical decision.',
    mechanics: [
      'Hash Sharding (`hash(user_id)`): Uniformly spreads writes and prevents sequential hot shards, but loses range-scan locality.',
      'Range Sharding (e.g., A–H, I–P): Great for range queries, but vulnerable to hot shards if recent ranges get all traffic.',
      'Directory / Lookup Table: Flexible mapping of tenant → shard, at the cost of a highly available lookup service.',
    ],
    pros: [
      'Scales both write QPS and total dataset size to petabytes',
      'Limits blast radius: 1 shard outage affects only 1/N of users',
    ],
    cons: [
      'Cross-shard JOINs and distributed ACID transactions become slow and complex',
      'Resharding live data without downtime requires dual-writes and careful migration',
      'Celebrity / Hot Shards require sub-sharding or dedicated isolation',
    ],
    realWorld: [
      { company: 'YouTube (Vitess)', how: 'Built Vitess to shard MySQL horizontally across thousands of nodes seamlessly — now used by Slack, GitHub, and PlanetScale.' },
      { company: 'Instagram', how: 'Sharded PostgreSQL into thousands of logical shards mapped across physical hosts using custom 64-bit IDs embedding the shard ID.' },
    ],
    interviewQA: [
      { q: 'Why do engineers create thousands of LOGICAL shards (e.g., 4,096) mapped onto only 8 physical servers at first?', a: 'Because moving a logical shard from Server 1 to a brand-new Server 9 is a clean copy + pointer flip, avoiding painful full-table re-hashing as you grow.' },
    ],
  },

  'message-brokers': {
    youtubeId: null,
    overview: 'Message Brokers decouple producers from consumers, absorb traffic spikes, and power event-driven architectures. Knowing when to pick Apache Kafka vs RabbitMQ vs AWS SQS is a staple senior-level skill.',
    mechanics: [
      'Apache Kafka: Distributed, replicated append-only commit log partitioned by key. Consumers track offsets, enabling replay, multi-consumer fan-out, and 1M+ msg/s throughput.',
      'RabbitMQ: Smart broker with Exchanges (Direct, Topic, Fanout) and per-message ACK/deletion. Great for complex routing and low-latency task queues.',
      'AWS SQS: Fully managed, infinitely scalable cloud queue with zero ops overhead and built-in DLQs.',
    ],
    pros: [
      'Kafka retains immutable event history for replay, CDC, and multiple independent consumer groups',
      'SQS requires zero cluster management and scales automatically for background jobs',
    ],
    cons: [
      'Kafka guarantees ordering ONLY within a single partition — not globally across a topic',
      'Operating self-hosted Kafka clusters requires careful partition planning and consumer-lag monitoring',
    ],
    realWorld: [
      { company: 'LinkedIn', how: 'Created Apache Kafka to handle trillions of daily activity events, metrics, and CDC pipelines.' },
    ],
    interviewQA: [
      { q: 'In Kafka, if a topic has 6 partitions and a Consumer Group has 10 consumers, how many consumers sit completely idle?', a: '4 consumers sit idle! Within a single Consumer Group, each partition is assigned to at most ONE consumer to preserve ordering.' },
    ],
  },

  'websockets': {
    youtubeId: null,
    overview: 'WebSockets upgrade a standard HTTP connection into a persistent, full-duplex TCP channel allowing sub-50 ms bidirectional messaging for chat, collaborative whiteboards, live sports, and trading terminals.',
    mechanics: [
      'Client sends `HTTP GET` with `Upgrade: websocket`; server replies `101 Switching Protocols` and keeps the TCP socket open.',
      'Because connections are stateful, horizontally scaled WS Gateways connect to a Redis Pub/Sub (or NATS/Kafka) backbone to route messages between users on different servers.',
      'Use periodic Ping/Pong heartbeats to prune ghost half-open connections and jittered backoff on client reconnect.',
    ],
    pros: [
      'True bidirectional low-latency push with tiny 2–6 byte framing overhead',
      'Eliminates wasteful HTTP polling loops',
    ],
    cons: [
      'Stateful connections complicate rolling deployments (must drain connections gradually with jitter)',
      'Overkill if you only need one-way Server → Client updates (use lighter SSE instead!)',
    ],
    realWorld: [
      { company: 'Slack', how: 'Maintains millions of persistent WebSocket connections at edge gateways fanned out via internal channel servers.' },
    ],
    interviewQA: [
      { q: 'What happens if a WebSocket gateway holding 100,000 connections crashes and all 100,000 clients reconnect immediately?', a: 'A thundering-herd reconnect storm knocks over your Auth & Gateway servers! Always implement exponential backoff + random jitter on client reconnect.' },
    ],
  },

  'circuit-breaker-pattern': {
    youtubeId: null,
    overview: 'In microservices, a slow downstream service is deadlier than a crashed one because it ties up caller threads until cascading failure brings down the entire platform. Circuit Breakers detect unhealthy dependencies and fail fast in 1 ms.',
    mechanics: [
      'Closed: Normal traffic flows; breaker tracks sliding-window error/timeout rate.',
      'Open: Once errors breach threshold (e.g., > 50% over 20 calls), breaker trips OPEN and immediately returns a fallback/error without calling the dependency.',
      'Half-Open: After a cooldown (e.g., 30s), allows a few probe requests through — success closes the breaker; failure re-opens it.',
    ],
    pros: [
      'Stops cascading outages across microservice call graphs',
      'Gives struggling downstream services breathing room to recover instead of hammering them with retries',
    ],
    cons: [
      'Requires thoughtful fallback design (stale cache, queued async retry, or graceful UI degradation)',
      'Too-sensitive thresholds can trip prematurely on minor transient blips',
    ],
    realWorld: [
      { company: 'Netflix', how: 'Popularized Circuit Breakers with Hystrix (now superseded by Resilience4j and Envoy outlier detection) to serve fallback recommendations when personalized engines degrade.' },
    ],
    interviewQA: [
      { q: 'How do Timeouts, Retries, Bulkheads, and Circuit Breakers work together?', a: 'Timeouts bound how long a call waits; Bulkheads isolate thread pools per dependency; Retries (+ jitter) heal transient blips; Circuit Breakers stop calling altogether once a dependency is systematically failing.' },
    ],
  },

  'raft-algorithm': {
    youtubeId: null,
    overview: 'Raft is a consensus algorithm designed to be understandable while offering the exact same safety guarantees as Paxos. It powers etcd (Kubernetes), CockroachDB, TiKV, and Consul.',
    mechanics: [
      'Leader Election: Followers wait for Leader heartbeats; if a randomized election timeout (150–300 ms) expires, a Follower increments Term, becomes Candidate, and requests majority votes.',
      'Log Replication: All client writes hit the Leader, which sends `AppendEntries` to Followers and commits once a majority (⌊N/2⌋ + 1) acknowledges.',
      'Safety: Only candidates with the most up-to-date log can win an election, guaranteeing committed entries are never lost.',
    ],
    pros: [
      'Strong Linearizable consistency with automatic leader failover',
      'Clean separation of Leader Election, Log Replication, and Safety makes it far easier to implement than Paxos',
    ],
    cons: [
      'Every write requires a majority Quorum round-trip — cross-continent Raft clusters have higher write latency',
      'Not suited for hundreds of nodes (best for 3, 5, or 7 consensus nodes)',
    ],
    realWorld: [
      { company: 'Kubernetes (etcd)', how: 'Stores all cluster scheduling state, secrets, and service endpoints in a 3- or 5-node Raft etcd cluster.' },
    ],
    interviewQA: [
      { q: 'Why does Raft need an odd number of nodes (3 or 5) instead of 4?', a: 'A 4-node cluster needs Quorum = 3, tolerating only 1 failure — identical fault tolerance to 3 nodes, but higher cost and 2–2 split-vote risk.' },
    ],
  },

  'saga-pattern': {
    youtubeId: null,
    overview: 'When a business transaction spans multiple microservices (Order → Inventory → Payment), distributed 2PC locks hurt availability. SAGA chains local ACID transactions and executes idempotent Compensating Transactions if any step fails.',
    mechanics: [
      'Choreography: Services listen to domain events and react independently (great for 2–3 steps, messy beyond 5).',
      'Orchestration: A central workflow engine (Temporal, AWS Step Functions) drives each step, handles retries, and invokes compensations in reverse order on failure.',
      'Pivot Transaction: The point of no return (e.g., Payment Captured) — steps before it are compensatable; steps after it must be retried until they succeed.',
    ],
    pros: [
      'Zero long-lived distributed database locks across services',
      'High availability and natural fit for long-running workflows (e.g., shipping, approvals)',
    ],
    cons: [
      'No Isolation ("I" in ACID): intermediate `PENDING` states are visible to concurrent readers',
      'Every forward step AND every compensating action must be carefully engineered to be idempotent',
    ],
    realWorld: [
      { company: 'Uber (Cadence/Temporal)', how: 'Built Cadence (now Temporal) to orchestrate millions of durable SAGA workflows for rides, eats, and billing.' },
    ],
    interviewQA: [
      { q: 'What if a Compensating Transaction itself fails due to a temporary network blip?', a: 'Compensating transactions MUST be retried indefinitely (with exponential backoff and alerts/DLQ) until they succeed — which is why they must be idempotent!' },
    ],
  },

  'outbox-pattern': {
    youtubeId: null,
    overview: 'The Dual-Write problem occurs whenever a service updates its Database AND publishes an event to Kafka/SQS: if the process crashes between the two calls, state and events diverge permanently. Transactional Outbox eliminates this completely.',
    mechanics: [
      'Inside the SAME local SQL transaction, insert the business record (`orders`) AND an event row into an `outbox` table.',
      'An asynchronous Relay (either a polling worker or Debezium CDC tailing the WAL) reads uncommitted/new outbox rows and publishes them to Kafka/SQS.',
      'Mark published rows complete (or delete) and rely on idempotent consumers downstream for Effectively-Once processing.',
    ],
    pros: [
      '100% eliminates lost events and phantom events from dual-write crashes',
      'Works with any standard ACID relational database without needing distributed 2PC',
    ],
    cons: [
      'Adds a tiny async publishing delay (milliseconds with CDC)',
      'Consumers must deduplicate by `event_id` because the relay guarantees At-Least-Once delivery',
    ],
    realWorld: [
      { company: 'Shopify & Debezium', how: 'Use WAL-based CDC on outbox tables to reliably stream order & inventory events into Kafka at massive scale.' },
    ],
    interviewQA: [
      { q: 'Why is WAL-based CDC (Debezium) preferred over polling `SELECT * FROM outbox` every 100 ms?', a: 'Polling adds constant read load and locks on the primary DB, whereas CDC tails the sequential WAL asynchronously with near-zero OLTP overhead and sub-50 ms latency.' },
    ],
  },

  'bloom-filters': {
    youtubeId: null,
    overview: 'A Bloom Filter is a space-efficient probabilistic bit array that tests set membership in O(k) time using ~10 bits per key. It guarantees 0% False Negatives (if it says absent, it is 100% absent) while allowing a tiny tunable False Positive rate.',
    mechanics: [
      'Insert: Pass key through k independent hash functions and set those k bit positions to 1.',
      'Query: Check all k bit positions. Any 0 bit proves 100% absence; all 1s means "probably present" (verify in DB/disk).',
      'Sizing rule of thumb: ~10 bits per element yields ~1% false-positive rate (k ≈ 7 hashes).',
    ],
    pros: [
      '10–50x smaller RAM footprint than a HashSet (100M keys in ~120 MB)',
      'Eliminates 99% of wasted disk I/O in LSM-Trees (RocksDB/Cassandra) and cache penetration attacks',
    ],
    cons: [
      'Standard Bloom Filters do not support deletion (use Counting Bloom or Cuckoo Filters instead)',
      'Cannot retrieve the original keys or resize easily without rebuilding',
    ],
    realWorld: [
      { company: 'Google Chrome', how: 'Uses Bloom Filters locally to check visited URLs against malicious Safe Browsing lists without sending every URL to Google.' },
      { company: 'Cassandra & RocksDB', how: 'Attach an in-memory Bloom Filter to every SSTable so point lookups skip non-matching disk files completely.' },
    ],
    interviewQA: [
      { q: 'Can a Bloom Filter ever say "NOT PRESENT" for an item that was actually inserted?', a: 'NEVER (0% False Negatives) — assuming you never delete bits from a standard Bloom Filter.' },
    ],
  },

  's2-h3': {
    youtubeId: null,
    overview: 'Spatial indexes partition the 3D Earth into discrete cell IDs for O(log N) proximity search. Google S2 uses spherical squares on a Hilbert curve, while Uber H3 tiles the globe with uniform hexagons.',
    mechanics: [
      'Uber H3 (Hexagons): Every hexagon has 6 neighbors at the EXACT same center-to-center distance — eliminating diagonal corner distortion in radius rings and surge heatmaps.',
      'Google S2 (Spherical Squares): Strict parent-child containment (every child cell fits 100% inside its parent), ideal for exact hierarchical area queries.',
      'Each cell fits in a single 64-bit integer indexable in Redis, Postgres, or DynamoDB.',
    ],
    pros: [
      'H3 makes k-ring neighbor smoothing, driver dispatch, and surge-pricing zones mathematically uniform',
      'Compact 64-bit integer IDs replace slow trigonometric Haversine scans',
    ],
    cons: [
      'H3 hexagons do not subdivide cleanly inside parent hexagons (approximate aperture-7 containment)',
      'Requires choosing the right resolution level (e.g., H3 Res 8–9 for ride-hailing)',
    ],
    realWorld: [
      { company: 'Uber', how: 'Open-sourced H3 to power real-time driver matching, ETA prediction, and dynamic surge pricing worldwide.' },
      { company: 'Google Maps', how: 'Uses S2 spherical geometry across Maps, Foursquare, and Pokémon GO.' },
    ],
    interviewQA: [
      { q: 'Why did Uber choose Hexagons (H3) over Squares (Geohash/QuadTree) for ride matching?', a: 'Squares have 4 edge neighbors at distance 1 and 4 corner neighbors at distance √2; hexagons have 6 equidistant neighbors, making radius queries and spatial smoothing far cleaner.' },
    ],
  },

  'change-data-capture-cdc': {
    youtubeId: null,
    overview: 'Change Data Capture (CDC) streams every committed insert, update, and delete directly out of a database’s transaction log (WAL/Binlog) into Kafka — powering Search sync, Cache invalidation, Outbox relays, and Real-Time Analytics.',
    mechanics: [
      'Log-based CDC (Debezium) attaches as a logical replication consumer to PostgreSQL WAL or MySQL Binlog.',
      'Captures exact commit order, before/after row images, and hard DELETEs without running `SELECT` polling queries against OLTP tables.',
      'Downstream consumers subscribe independently from Kafka (Elasticsearch, Redis, Snowflake/Iceberg).',
    ],
    pros: [
      'Near-zero impact on live OLTP checkout queries',
      'Eliminates Dual-Write bugs between your database and Elasticsearch/Analytics',
    ],
    cons: [
      'Schema migrations on source tables can break downstream consumers without a Schema Registry',
      'Requires monitoring replication slot lag so unconsumed WAL files do not fill primary disk!',
    ],
    realWorld: [
      { company: 'Airbnb & Netflix', how: 'Use Debezium/DBLog CDC pipelines to keep search indexes, caches, and data lakes synced in sub-second real time.' },
    ],
    interviewQA: [
      { q: 'What dangerous production outage can happen if a PostgreSQL CDC consumer (Debezium) crashes and stays offline for 3 days?', a: 'The PostgreSQL Logical Replication Slot retains unconsumed WAL segments on the primary disk until the disk hits 100% full and crashes the DB! Always monitor replication slot lag and set `max_slot_wal_keep_size`.' },
    ],
  },

  'canary-releases': {
    youtubeId: null,
    overview: 'Canary Releases gradually shift real production traffic (1% → 5% → 25% → 100%) to a new build while automated SLO gates compare error rates and p95 latency against Stable — catching subtle bugs before 95% of users ever see them.',
    mechanics: [
      'L7 Router (Envoy/ALB/Argo Rollouts) splits weighted traffic between Stable v1 and Canary v2.',
      'Metrics Gate queries Prometheus every minute comparing Canary vs Stable 5xx rate and p95 latency.',
      'If metrics stay green, traffic promotes automatically; any regression triggers instant rollback to 100% v1.',
    ],
    pros: [
      'Limits production blast radius to 1–5% of users',
      'Validates real production traffic patterns that staging environments can never fully replicate',
    ],
    cons: [
      'Requires mature observability (golden signals + automated analysis) to work smoothly',
      'Low-traffic services may not get enough statistical samples at 5% to detect subtle bugs quickly',
    ],
    realWorld: [
      { company: 'Google & Netflix', how: 'Use automated canary analysis (Kayenta) scoring dozens of CPU, latency, and error metrics before promoting any release.' },
    ],
    interviewQA: [
      { q: 'Why must database schema migrations stay backward-compatible during a Canary Release?', a: 'Because Stable v1 (95%) and Canary v2 (5%) run against the same database simultaneously — and if Canary rolls back, v1 must keep working cleanly.' },
    ],
  },

  'three-pillars-observability': {
    youtubeId: null,
    overview: 'Observability lets you ask arbitrary questions about your production system without shipping new code. Metrics, Distributed Traces, and Structured Logs work together as one connected debugging pipeline.',
    mechanics: [
      'Metrics (Prometheus): Cheap aggregated numbers (Four Golden Signals: Latency, Traffic, Errors, Saturation) for dashboards and SLO alerting.',
      'Traces (OpenTelemetry/Jaeger): End-to-end request waterfall across services via `traceparent` headers showing which exact hop is slow.',
      'Logs (Loki/ELK): Structured JSON events correlated by `trace_id` exposing exact stack traces and parameters.',
    ],
    pros: [
      'Cuts Mean Time To Recovery (MTTR) from hours down to minutes',
      'OpenTelemetry provides a single vendor-neutral instrumentation standard',
    ],
    cons: [
      'Unbounded metric label cardinality (`user_id` in Prometheus) crashes TSDBs',
      'Full 100% tracing and verbose DEBUG logging can explode observability bills without smart sampling',
    ],
    realWorld: [
      { company: 'Honeycomb & Uber', how: 'Use wide structured events and tail-based distributed tracing to isolate p99 anomalies across hundreds of microservices.' },
    ],
    interviewQA: [
      { q: 'Walk through how you debug a sudden p95 latency spike using the 3 Pillars.', a: '1) Metrics alert confirms scope (which route & region). 2) Distributed Trace on a slow request pinpoints the exact slow span (e.g., Inventory DB). 3) Filter Structured Logs by that Trace ID to inspect the exact failing SQL/payload.' },
    ],
  },

  'ssl-tls': {
    youtubeId: null,
    overview: 'TLS 1.3 secures data in transit across untrusted networks using hybrid cryptography: fast asymmetric key exchange during the 1-RTT handshake, followed by hardware-accelerated symmetric AES-256-GCM encryption.',
    mechanics: [
      'Server presents its CA-signed X.509 certificate proving domain ownership.',
      'Client and server run Ephemeral Diffie-Hellman (ECDHE) in 1 RTT to derive a shared session key (Perfect Forward Secrecy).',
      'All application data flows encrypted with AES-256-GCM / ChaCha20-Poly1305. Mutual TLS (mTLS) adds client certificates for zero-trust service-to-service auth.',
    ],
    pros: [
      'Prevents eavesdropping, man-in-the-middle tampering, and domain impersonation',
      'TLS 1.3 cuts handshake overhead to 1 RTT and enforces Forward Secrecy by default',
    ],
    cons: [
      'Expired certificates remain one of the most common preventable outages — always automate renewal (ACME / Cert-Manager)',
      'Terminating TLS on every hop adds minor CPU overhead (handled efficiently by Envoy/Nginx)',
    ],
    realWorld: [
      { company: 'Let’s Encrypt', how: 'Automated ACME certificate issuance across 300M+ websites, making ubiquitous HTTPS and 90-day rotation the internet default.' },
    ],
    interviewQA: [
      { q: 'What is Perfect Forward Secrecy (PFS) and why does TLS 1.3 mandate it?', a: 'Each TLS session negotiates a unique ephemeral key (ECDHE) that is discarded after the session ends — so even if an attacker steals the server’s long-term private key later, they cannot decrypt past captured traffic.' },
    ],
  },
};
