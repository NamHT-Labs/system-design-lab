import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makePair(base, s1, s2) {
  return defineLesson({ ...base, steps: [s1, ...(s2 ? [s2] : [])] });
}

export const dbScaleStorageLessons = [
  // ======================== MODULE 09: DATABASE SCALING ========================
  makePair(
    {
      id: 'indexing', moduleIndex: 9, title: 'Database Indexing (Clustered & Composite)',
      subtitle: 'Turn 3-second full table scans into 4 ms index seeks — while respecting write overhead.',
      duration: '9 min', difficulty: 'Beginner', tags: ['indexing', 'composite index', 'covering index'],
      learnGoals: ['Distinguish Clustered vs Secondary indexes and Covering Indexes (Index-Only Scan)', 'Apply the Leftmost Prefix Rule on composite indexes `(user_id, created_at)`', 'Understand the read-vs-write trade-off: every extra index slows INSERT/UPDATE'],
      exercise: 'You have a composite index on `(user_id, status, created_at)`. Which queries can use it: `WHERE status = "paid"` or `WHERE user_id = 5 AND status = "paid"`?',
      quiz: [{ question: 'What is a Covering Index (Index-Only Scan)?', options: ['An index that encrypts the whole table', 'An index containing all columns needed by a query so the DB answers directly from the index without fetching heap table rows', 'An index with no primary key', 'A full table scan'], answer: 1, explain: 'Skipping random heap lookups cuts disk I/O dramatically on hot read queries.' }],
    },
    {
      short: 'Index Seek', stage: 'SOLUTION', title: 'B+ Tree composite index eliminates full table scans',
      body: 'Adding a composite index on `(user_id, created_at DESC)` replaces a 10M-row sequential scan (2.8 s) with a 3-hop B+ Tree seek (4 ms).',
      callout: { type: 'warn', title: 'DONT OVER-INDEX', text: 'Every index must be updated on every INSERT/UPDATE/DELETE and consumes RAM. Index only proven query patterns.' },
      changes: [{ kind: 'add', text: 'CREATE INDEX idx_orders_user_date (user_id, created_at)' }, { kind: 'mod', text: 'Query Time: 2.8 s → 4 ms' }],
      metrics: [{ label: 'QUERY TIME', value: '4 ms', level: 'good' }, { label: 'SCAN TYPE', value: 'Index Only', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'API Query', badge: 'WHERE user=5', role: 'Filtered ordered lookup.' },
        { id: 'i', type: 'cache', label: 'Composite\nIndex', badge: '3-Hop Seek', role: 'B+ Tree in RAM.' },
        { id: 'd', type: 'db', label: 'Heap Table', badge: 'Bypassed', role: 'Skipped on covering scan.' },
      ]),
      edges: [{ from: 's', to: 'i', kind: 'health', active: true, label: '4 ms' }, { from: 'i', to: 'd', dim: true }],
    }
  ),

  makePair(
    {
      id: 'database-partitioning', moduleIndex: 9, title: 'Vertical & Horizontal Partitioning',
      subtitle: 'Split giant tables on one database node into smaller range/list/hash partitions for fast pruning.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['partitioning', 'range partition', 'pruning'],
      learnGoals: ['Contrast Vertical Partitioning (splitting wide columns) vs Horizontal Partitioning (splitting rows by date/range)', 'Benefit from Partition Pruning: queries scan only the relevant month partition', 'Drop expired historical partitions in milliseconds via `DROP TABLE` instead of slow `DELETE`'],
      exercise: 'An `audit_logs` table has 2 billion rows and keeps 90 days of history. How does monthly Range Partitioning speed up both queries and retention cleanup?',
      quiz: [{ question: 'What is "Partition Pruning" in PostgreSQL/MySQL?', options: ['Deleting random rows', 'The query planner skips scanning partitions whose range cannot match the WHERE clause', 'Compressing JSON columns', 'Sharding across continents'], answer: 1, explain: 'Querying `WHERE created_at >= "2026-11-01"` touches only the November partition instead of 36 months of data.' }],
    },
    {
      short: 'Range Pruning', stage: 'SOLUTION', title: 'Query planner prunes irrelevant monthly partitions',
      body: 'Partitioning `events` by month keeps each partition’s B+ Tree index small enough to stay hot in RAM. Queries for November prune Jan–Oct instantly, and dropping last year’s partition takes < 10 ms.',
      callout: { type: 'insight', title: 'PARTITIONING VS SHARDING', text: 'Partitioning splits tables inside ONE database instance; Sharding splits data across MULTIPLE independent servers.' },
      changes: [{ kind: 'add', text: 'Monthly Range Partitions + Planner Pruning' }],
      metrics: [{ label: 'INDEX FIT', value: 'Hot in RAM', level: 'good' }, { label: 'RETENTION', value: 'Instant Drop', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'q', type: 'server', label: 'Query\nNov 2026', badge: 'Pruned', role: 'Planner targets Nov only.' },
        { id: 'p1', type: 'storage', label: 'Part: Sep', badge: 'Skipped', status: 'down', role: 'Pruned by planner.' },
        { id: 'p2', type: 'storage', label: 'Part: Oct', badge: 'Skipped', status: 'down', role: 'Pruned by planner.' },
        { id: 'p3', type: 'db', label: 'Part: Nov', badge: 'Active Hit', role: 'Small hot index in RAM.' },
      ]),
      edges: [{ from: 'q', to: 'p1', dim: true, static: true }, { from: 'q', to: 'p2', dim: true, static: true }, { from: 'q', to: 'p3', kind: 'health', active: true }],
    }
  ),

  makePair(
    {
      id: 'database-replication', moduleIndex: 9, title: 'Replication (Leader-Follower & Multi-Leader)',
      subtitle: 'Scale reads, survive zone outages, and handle replication lag cleanly.',
      duration: '10 min', difficulty: 'Intermediate', tags: ['replication', 'read replica', 'replication lag'],
      learnGoals: ['Scale read-heavy apps with Leader-Follower (Primary + Read Replicas)', 'Compare Synchronous vs Asynchronous replication (durability vs write latency)', 'Solve Read-after-Write lag by routing fresh-writer reads to Primary'],
      exercise: 'A user edits their profile on Primary DB and refreshes immediately, hitting a Read Replica 150 ms behind. How do you guarantee they see their own update?',
      quiz: [{ question: 'Why do most high-throughput databases use Asynchronous (or Semi-Synchronous) replication rather than full Synchronous replication to all replicas?', options: ['Sync replication does not copy data', 'Full synchronous replication stalls every write whenever any single replica is slow or down', 'Async replication has zero lag', 'Sync replication only works on NoSQL'], answer: 1, explain: 'Semi-sync (1 sync standby + async read replicas) balances zero data loss with fast writes.' }],
    },
    {
      short: 'Read Replicas', stage: 'SOLUTION', title: 'Primary absorbs writes; Replicas scale 90% read load',
      body: 'Writes commit on Primary DB and stream via WAL/binlog to Read Replicas. App API splits SELECTs to replicas while routing critical Read-after-Write flows to Primary.',
      callout: { type: 'warn', title: 'MULTI-LEADER CONFLICTS', text: 'Multi-leader replication across regions lowers local write latency, but introduces concurrent write conflicts (requiring LWW or CRDT resolution).' },
      changes: [{ kind: 'add', text: 'Primary DB → 2 Read Replicas (R/W Split)' }],
      metrics: [{ label: 'READ QPS', value: '18,000', level: 'good' }, { label: 'REPLICA LAG', value: '80 ms', level: 'warn' }],
      nodes: placeNodes('fan4', [
        { id: 's', type: 'server', label: 'App API', badge: 'R/W Split', role: 'Routes writes vs reads.' },
        { id: 'p', type: 'db', label: 'Primary DB', badge: 'Writes', role: 'Single leader writer.' },
        { id: 'r1', type: 'db', label: 'Replica 1', badge: 'Reads', role: 'Serves SELECT traffic.' },
        { id: 'r2', type: 'db', label: 'Replica 2', badge: 'Reads', role: 'Serves SELECT traffic.' },
      ]),
      edges: [{ from: 's', to: 'p', label: 'WRITE' }, { from: 's', to: 'r2', label: 'READ' }, { from: 'p', to: 'r1', kind: 'health', label: 'WAL' }, { from: 'p', to: 'r2', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'sharding', moduleIndex: 9, title: 'Sharding & Shard Key Design',
      subtitle: 'Horizontally distribute massive datasets and write load across independent database servers.',
      duration: '11 min', difficulty: 'Advanced', tags: ['sharding', 'shard key', 'hot shard'],
      learnGoals: ['Choose a high-cardinality Shard Key that spreads load evenly and keeps common queries single-shard', 'Diagnose and mitigate Celebrity / Hot Shards', 'Understand Sharding trade-offs: cross-shard JOINs, distributed transactions, and resharding'],
      exercise: 'You are sharding a social media `posts` table. Compare sharding by `post_id` vs `user_id` when rendering a user’s profile page.',
      quiz: [{ question: 'What is the biggest danger of choosing a low-cardinality or sequential Shard Key (like `country` or `created_at`)?', options: ['Queries become too fast', 'Traffic concentrates disproportionately on 1–2 Hot Shards while other shards sit idle', 'SQL syntax breaks', 'Backups disappear'], answer: 1, explain: 'A great shard key maximizes uniform distribution while keeping frequent queries co-located on a single shard.' }],
    },
    {
      short: 'Horizontal Shards', stage: 'SOLUTION', title: 'Consistent Hash Router splits writes across 3 independent shards',
      body: 'When write QPS or storage outgrows one Primary, route rows via `hash(user_id)` across independent DB shards. Each shard owns its own CPU, RAM, and disk.',
      callout: { type: 'warn', title: 'SHARD LAST', text: 'Exhaust indexing, query optimization, caching, read replicas, and vertical scaling before taking on sharding complexity.' },
      changes: [{ kind: 'add', text: 'Shard Router + 3 Independent DB Shards' }],
      metrics: [{ label: 'WRITE QPS', value: '30,000', level: 'good' }, { label: 'SHARD KEY', value: 'user_id', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'r', type: 'lb', label: 'Shard\nRouter', tag: 'hash(user_id)', role: 'Routes to owning shard.' },
        { id: 'd1', type: 'db', label: 'Shard 0', badge: 'Users A–H', role: 'Independent primary+replica.' },
        { id: 'd2', type: 'db', label: 'Shard 1', badge: 'Users I–P', role: 'Independent primary+replica.' },
        { id: 'd3', type: 'db', label: 'Shard 2', badge: 'Users Q–Z', role: 'Independent primary+replica.' },
      ]),
      edges: [{ from: 'r', to: 'd1' }, { from: 'r', to: 'd2' }, { from: 'r', to: 'd3' }],
    }
  ),

  makePair(
    {
      id: 'query-optimization', moduleIndex: 9, title: 'Query Optimization & Execution Plans',
      subtitle: 'Read `EXPLAIN ANALYZE`, kill N+1 queries, and avoid `SELECT *` and non-sargable predicates.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['explain', 'query optimization', 'n+1'],
      learnGoals: ['Inspect `EXPLAIN ANALYZE` to spot Seq Scans, high-cost sorts, and nested loops', 'Avoid functions on indexed columns (`WHERE YEAR(created_at) = 2026` disables indexes!)', 'Eliminate N+1 ORM queries with JOINs or batched `IN` queries'],
      exercise: 'Rewrite `WHERE LOWER(email) = "a@b.com"` so PostgreSQL can use an index instead of scanning every row.',
      quiz: [{ question: 'Why does `WHERE YEAR(created_at) = 2026` fail to use a standard B+ Tree index on `created_at`?', options: ['SQL forbids functions in WHERE', 'Wrapping the indexed column in a function forces the DB to compute it on every row (non-sargable); use a range `>= "2026-01-01" AND < "2027-01-01"` instead', 'Indexes do not store years', 'PostgreSQL ignores WHERE clauses'], answer: 1, explain: 'Range predicates stay sargable so the planner can jump straight into the B+ Tree.' }],
    },
    {
      short: 'EXPLAIN Fix', stage: 'SOLUTION', title: 'Sargable range query + batched fetches cut latency 50x',
      body: 'Profiling with `EXPLAIN ANALYZE` uncovers a full Seq Scan caused by a wrapped column + 200 N+1 ORM queries. Rewriting to a sargable range + single batched JOIN drops latency from 900 ms to 12 ms.',
      callout: { type: 'tip', title: 'ENABLE SLOW QUERY LOG', text: 'Log any query exceeding 100 ms in production (`pg_stat_statements`) to catch regressions before users notice.' },
      changes: [{ kind: 'mod', text: 'Seq Scan + N+1 (900 ms) → Index Range + JOIN (12 ms)' }],
      metrics: [{ label: 'BEFORE', value: '900 ms', level: 'bad' }, { label: 'AFTER', value: '12 ms', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'ORM / API', badge: 'Batched SQL', role: 'Eliminates N+1 loops.' },
        { id: 'p', type: 'monitor', label: 'EXPLAIN\nPlanner', badge: 'Index Scan', role: 'Verifies sargable plan.' },
        { id: 'd', type: 'db', label: 'Database', badge: '12 ms', role: 'Minimal buffer reads.' },
      ]),
      edges: [{ from: 's', to: 'p' }, { from: 'p', to: 'd', kind: 'health', active: true }],
    }
  ),

  makePair(
    {
      id: 'denormalization', moduleIndex: 9, title: 'Denormalization',
      subtitle: 'Intentionally duplicate read-heavy fields (like like_count or author_name) to avoid costly JOINs.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['denormalization', 'read scaling'],
      learnGoals: ['Trade extra storage and write synchronization for blazing read performance', 'Know prime candidates: counters (`comment_count`), immutable snapshots (order item price), feed cards', 'Keep duplicated columns consistent via transactions, triggers, or async events'],
      exercise: 'Rendering a feed of 50 posts requires counting likes and joining author avatars. How does denormalizing `like_count` onto `posts` help?',
      quiz: [{ question: 'What is the primary trade-off when you denormalize a relational schema?', options: ['Reads become slower', 'Faster reads with fewer JOINs, at the cost of extra disk space and more complex writes to keep duplicated data in sync', 'Loss of primary keys', 'Inability to add indexes'], answer: 1, explain: 'Denormalize selectively only after profiling proves JOINs or aggregations are a real read bottleneck.' }],
    },
    {
      short: 'Pre-Joined Row', stage: 'SOLUTION', title: 'Store `like_count` directly on `posts` to skip `COUNT(*)`',
      body: 'Instead of scanning 100,000 rows in `post_likes` on every feed render, maintain a denormalized `like_count` column on `posts` updated atomically (or batched via Redis/Queue).',
      callout: { type: 'insight', title: 'NORMALIZE FIRST', text: 'Normalize until it hurts; denormalize selectively where read traffic demands it.' },
      changes: [{ kind: 'add', text: 'Denormalized `like_count` column on `posts`' }],
      metrics: [{ label: 'FEED READ', value: '6 ms', level: 'good' }, { label: 'JOINS', value: '0', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Feed API', badge: '1 SELECT', role: 'No COUNT(*) or JOIN.' },
        { id: 'd', type: 'db', label: 'Posts Table', badge: 'like_count', role: 'Pre-aggregated counter.' },
        { id: 'w', type: 'worker', label: 'Async Sync', badge: 'Keep Fresh', role: 'Reconciles counters.' },
      ]),
      edges: [{ from: 's', to: 'd', kind: 'health', active: true }, { from: 'w', to: 'd', label: 'Update' }],
    }
  ),

  makePair(
    {
      id: 'materialized-views', moduleIndex: 9, title: 'Materialized Views',
      subtitle: 'Precompute expensive multi-table aggregations on disk and refresh incrementally or on schedule.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['materialized views', 'analytics', 'olap'],
      learnGoals: ['Contrast virtual SQL Views (re-run query every time) with Materialized Views (cached result table on disk)', 'Use `REFRESH MATERIALIZED VIEW CONCURRENTLY` to avoid blocking dashboard readers', 'Apply materialized views to leaderboards, revenue summaries, and search projections'],
      exercise: 'A daily sales dashboard aggregates 50 million order rows taking 14 seconds per load. How does a Materialized View cut load time to 5 ms?',
      quiz: [{ question: 'How does a Materialized View differ from a standard SQL View?', options: ['A standard View is faster', 'A Materialized View physically persists the precomputed query result on disk and can be indexed', 'Materialized Views cannot be refreshed', 'Standard Views do not support JOINs'], answer: 1, explain: 'Persisting the precomputed rollup trades slight staleness (refresh interval) for instant dashboard reads.' }],
    },
    {
      short: 'Precomputed View', stage: 'SOLUTION', title: 'Serve 50M-row dashboard rollups in 5 ms',
      body: 'A background job refreshes `mv_daily_sales` every 5 minutes concurrently. Thousands of dashboard viewers query the indexed materialized view in 5 ms instead of triggering 14-second full aggregations.',
      callout: { type: 'tip', title: 'CONCURRENT REFRESH', text: 'Add a UNIQUE index to your Materialized View so `REFRESH CONCURRENTLY` updates rows without locking readers.' },
      changes: [{ kind: 'add', text: 'Indexed Materialized View refreshed every 5m' }],
      metrics: [{ label: 'DASHBOARD', value: '5 ms', level: 'good' }, { label: 'FRESHNESS', value: '5 min lag', level: 'warn' }],
      nodes: placeNodes('chain3', [
        { id: 'd', type: 'db', label: '50M Orders', badge: 'Base Table', role: 'Raw transactional rows.' },
        { id: 'mv', type: 'cache', label: 'Materialized\nView', badge: 'Refresh 5m', role: 'Precomputed & indexed.' },
        { id: 'm', type: 'monitor', label: 'BI Dashboard', badge: '5 ms Read', role: 'Zero heavy scan impact.' },
      ]),
      edges: [{ from: 'd', to: 'mv', kind: 'health', label: 'Refresh' }, { from: 'mv', to: 'm', active: true }],
    }
  ),

  makePair(
    {
      id: 'connection-pooling', moduleIndex: 9, title: 'Connection Pooling (PgBouncer)',
      subtitle: 'Multiplex thousands of stateless app/serverless connections onto a lean pool of DB connections.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['connection pooling', 'pgbouncer', 'serverless'],
      learnGoals: ['Understand why each Postgres connection costs ~5–10 MB RAM + OS process/context-switch overhead', 'Prevent "too many connections" outages when auto-scaling 200 pods or Lambda functions', 'Use Transaction-mode pooling (PgBouncer / RDS Proxy) to multiplex 5,000 clients onto 100 DB connections'],
      exercise: 'You deploy 200 microservices pods, each with a local pool of 20 DB connections, against a Postgres instance capped at `max_connections = 500`. What happens at peak?',
      quiz: [{ question: 'How does PgBouncer in Transaction Pooling mode protect PostgreSQL under serverless or high-pod-count traffic?', options: ['It caches all SQL results forever', 'It multiplexes thousands of short-lived client connections onto a small fixed pool of actual DB connections, releasing each connection immediately after COMMIT', 'It removes ACID guarantees', 'It shards the database automatically'], answer: 1, explain: 'Most app connections sit idle 95% of the time; transaction pooling keeps DB CPU/RAM lean and eliminates connection storms.' }],
    },
    {
      short: 'PgBouncer Proxy', stage: 'SOLUTION', title: 'Multiplex 5,000 app connections onto 100 DB slots',
      body: 'Place PgBouncer or RDS Proxy in front of PostgreSQL. Thousands of Lambda/Kubernetes clients connect to the pooler, which reuses 100 warm DB connections in Transaction mode.',
      callout: { type: 'warn', title: 'POOL SIZING', text: 'More DB connections ≠ faster! Too many active connections cause CPU thrashing and lock contention.' },
      changes: [{ kind: 'add', text: 'PgBouncer Transaction Pooler (5,000 → 100 conns)' }],
      metrics: [{ label: 'APP CONNS', value: '5,000', level: 'good' }, { label: 'DB CONNS', value: '100 (Lean)', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: '200 API Pods\n/ Lambdas', badge: '5,000 conns', role: 'High concurrency clients.' },
        { id: 'p', type: 'lb', label: 'PgBouncer /\nRDS Proxy', badge: 'Tx Pooling', role: 'Multiplexes idle sockets.' },
        { id: 'd', type: 'db', label: 'PostgreSQL', badge: '100 conns', role: 'Optimal RAM & CPU.' },
      ]),
      edges: [{ from: 's', to: 'p', kind: 'heavy' }, { from: 'p', to: 'd', kind: 'health', active: true, label: '100 warm' }],
    }
  ),

  // ======================== MODULE 10: STORAGE SYSTEMS ========================
  makePair(
    {
      id: 'block-storage', moduleIndex: 10, title: 'Block Storage (SAN / EBS)',
      subtitle: 'Raw fixed-size disk blocks attached over high-speed networks for databases and OS volumes.',
      duration: '7 min', difficulty: 'Beginner', tags: ['block storage', 'ebs', 'iops'],
      learnGoals: ['Understand how Block Storage splits data into fixed blocks (4 KB) editable in place with ultra-low latency', 'Size volumes by IOPS (random ops/sec) and Throughput (MB/s) for databases', 'Distinguish Block Storage (1 VM mount, DBs) from Object Storage (global HTTP, blobs)'],
      exercise: 'Why do PostgreSQL and MySQL run on Block Storage (AWS EBS) rather than directly on Object Storage (S3)?',
      quiz: [{ question: 'Why is Block Storage (like AWS EBS) required for relational databases instead of Object Storage (S3)?', options: ['S3 cannot store files larger than 1 MB', 'Databases require low-latency, in-place random reads/writes to 8 KB disk pages, which Block Storage supports while Object Storage is immutable whole-object HTTP', 'Block Storage is infinitely cheaper', 'Block Storage has a built-in CDN'], answer: 1, explain: 'Block devices expose raw POSIX random-access blocks with sub-millisecond IOPS.' }],
    },
    {
      short: 'EBS Volumes', stage: 'CONCEPT', title: 'Sub-millisecond random block I/O for databases',
      body: 'Block Storage (AWS EBS, GCP Persistent Disk) attaches like a virtual NVMe drive to a server, delivering tens of thousands of random IOPS and snapshot backups for relational DBs.',
      callout: { type: 'insight', title: 'PROVISIONED IOPS', text: 'Monitor disk queue depth and IOPS throttling — hitting your EBS IOPS cap is a classic hidden cause of sudden DB latency spikes.' },
      changes: [{ kind: 'add', text: 'NVMe Block Volume (16,000 IOPS) + Snapshots' }],
      metrics: [{ label: 'ACCESS', value: 'In-Place 4KB', level: 'good' }, { label: 'LATENCY', value: '< 1 ms', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'd', type: 'db', label: 'PostgreSQL', badge: '8KB Pages', role: 'Random in-place I/O.' },
        { id: 'b', type: 'storage', label: 'Block Volume\n(EBS NVMe)', badge: '16k IOPS', role: 'Low-latency network block store.' },
        { id: 's', type: 'cdn', label: 'Snapshots', badge: 'To S3', role: 'Incremental point-in-time backups.' },
      ]),
      edges: [{ from: 'd', to: 'b', active: true, label: 'Random R/W' }, { from: 'b', to: 's', kind: 'health', label: 'Snapshot' }],
    }
  ),

  makePair(
    {
      id: 'distributed-file-systems', moduleIndex: 10, title: 'Distributed File Systems (HDFS / GFS)',
      subtitle: 'Storing petabyte-scale files across thousands of commodity machines using large chunks and a NameNode.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['hdfs', 'gfs', 'distributed fs'],
      learnGoals: ['Understand how GFS/HDFS splits giant files into 128 MB chunks replicated 3x across racks', 'Separate Control Plane (NameNode metadata) from Data Plane (DataNodes streaming bytes)', 'Achieve rack-aware placement to survive both machine and full-rack failures'],
      exercise: 'Why does HDFS use huge 128 MB block sizes instead of 4 KB blocks like a Linux filesystem?',
      quiz: [{ question: 'In HDFS/GFS, why do clients talk directly to DataNodes after asking the NameNode for chunk locations?', options: ['NameNode does not have a network card', 'Streaming petabytes through the single NameNode would instantly bottleneck it; keeping metadata separate lets DataNodes scale bandwidth linearly', 'DataNodes cannot talk to the NameNode', 'To disable replication'], answer: 1, explain: 'Separating the small metadata control plane from the massive data plane is a core distributed-systems pattern.' }],
    },
    {
      short: 'NameNode + Chunks', stage: 'CONCEPT', title: 'Control Plane (NameNode) + Parallel DataNodes',
      body: 'Files split into 128 MB blocks replicated across racks. Clients ask the NameNode for block locations (tiny RPC), then stream data directly from DataNodes in parallel.',
      callout: { type: 'insight', title: 'LARGE BLOCKS = TINY METADATA', text: '128 MB blocks keep total block count small enough for the NameNode to hold the entire filesystem index in RAM.' },
      changes: [{ kind: 'add', text: 'NameNode Metadata + 3x Rack-Aware DataNodes' }],
      metrics: [{ label: 'BLOCK SIZE', value: '128 MB', level: 'good' }, { label: 'REPLICATION', value: '3x Rack-Aware', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'c', type: 'server', label: 'Spark / Client', badge: 'Parallel', role: 'Reads chunks directly.' },
        { id: 'n', type: 'db', label: 'NameNode', badge: 'Metadata RAM', role: 'Maps file → block locations.' },
        { id: 'd1', type: 'storage', label: 'DataNode 1', badge: 'Rack A', role: 'Streams 128 MB chunks.' },
        { id: 'd2', type: 'storage', label: 'DataNode 2', badge: 'Rack B', role: 'Rack-redundant replica.' },
      ]),
      edges: [{ from: 'c', to: 'n', label: '1. Lookup' }, { from: 'c', to: 'd1', kind: 'heavy', active: true, label: '2. Stream' }, { from: 'd1', to: 'd2', kind: 'health', label: 'Replicate' }],
    }
  ),

  makePair(
    {
      id: 'object-storage', moduleIndex: 10, title: 'Object Storage (S3 & Pre-signed URLs)',
      subtitle: 'Infinitely scalable HTTP blob storage with metadata separation and direct client transfers.',
      duration: '8 min', difficulty: 'Beginner', tags: ['s3', 'object storage', 'presigned url'],
      learnGoals: ['Store immutable media, backups, and data lakes in flat key-based Object Storage', 'Offload uploads/downloads via short-lived Pre-signed URLs so API servers never proxy large files', 'Use lifecycle tiers (Standard → Infrequent → Glacier) to slash storage bills by 80%'],
      exercise: 'Design the upload flow for a 2 GB video file using Multipart Upload + Pre-signed URLs.',
      quiz: [{ question: 'Why should clients upload large videos to S3 using Pre-signed URLs instead of POSTing through your Node/Go API server?', options: ['API servers cannot read binary files', 'Direct-to-S3 transfers avoid tying up API memory, threads, and bandwidth while still enforcing server-side auth checks before signing', 'S3 does not support HTTPS', 'Pre-signed URLs never expire'], answer: 1, explain: 'Your API stays lean (handling only tiny auth + metadata JSON) while S3 absorbs massive parallel uploads.' }],
    },
    {
      short: 'Pre-signed URL', stage: 'SOLUTION', title: 'Separate Metadata DB from Direct S3 Transfers',
      body: 'API checks permissions in Metadata DB and signs a 5-minute Pre-signed URL. The client uploads or downloads directly with S3/CDN at full line speed.',
      callout: { type: 'tip', title: 'MULTIPART UPLOAD', text: 'For files > 100 MB, split into 10 MB chunks uploaded in parallel so a dropped Wi-Fi connection resumes instead of restarting.' },
      changes: [{ kind: 'add', text: 'Metadata DB + S3 Pre-signed URL Direct Transfer' }],
      metrics: [{ label: 'DURABILITY', value: '99.999999999%', level: 'good' }, { label: 'API LOAD', value: 'Minimal', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Upload / GET', role: 'Transfers directly to S3.' },
        { id: 's', type: 'server', label: 'App API', badge: 'Auth + Sign', role: 'Verifies ACL & signs URL.' },
        { id: 'd', type: 'db', label: 'Metadata DB', badge: 'object_key', role: 'Stores owner & permissions.' },
        { id: 'st', type: 'storage', label: 'S3 Object\nStorage', badge: '11 Nines', role: 'Durable flat blob store.' },
      ]),
      edges: [{ from: 'u', to: 's', label: '1. Sign URL' }, { from: 's', to: 'd', label: '2. Metadata' }, { from: 'u', to: 'st', kind: 'heavy', active: true, label: '3. Direct S3' }],
    }
  ),

  makePair(
    {
      id: 'erasure-coding', moduleIndex: 10, title: 'Erasure Coding',
      subtitle: 'Achieve 11 nines of durability at 1.4x storage overhead instead of costly 3x full replication.',
      duration: '7 min', difficulty: 'Advanced', tags: ['erasure coding', 'reed-solomon', 'durability'],
      learnGoals: ['Compare 3x Replication (200% overhead, survives 2 failures) vs Reed-Solomon (10+4: 40% overhead, survives 4 failures)', 'Understand the trade-off: lower disk cost vs higher CPU/network cost during reconstruction', 'Know where Erasure Coding shines: warm/cold Object Storage (S3, Backblaze, Ceph)'],
      exercise: 'You store 100 PB of video archives. How many petabytes of raw disk do you save switching from 3x replication to 10+4 Erasure Coding?',
      quiz: [{ question: 'In a (10 + 4) Reed-Solomon Erasure Coding scheme, how many simultaneous drive failures can an object survive without data loss?', options: ['1 failure', '2 failures', 'Up to 4 simultaneous failures (any 10 of the 14 shards reconstruct the object)', '10 failures'], answer: 2, explain: 'Any k (10) out of k+m (14) chunks suffice to mathematically reconstruct the original data, surviving up to m (4) failures at just 1.4x storage.' }],
    },
    {
      short: '10+4 Shards', stage: 'SOLUTION', title: 'Reed-Solomon (10 data + 4 parity) cuts storage cost in half',
      body: 'An object splits into 10 data chunks plus 4 parity chunks spread across drives/racks. Even if 4 drives fail simultaneously, the remaining 10 chunks reconstruct the original file mathematically.',
      callout: { type: 'insight', title: 'COST VS CPU', text: '3x replication = 300% raw disk, fast reads. 10+4 Erasure Coding = 140% raw disk, higher durability, slightly more CPU on rebuild.' },
      changes: [{ kind: 'mod', text: 'Storage Overhead: 300% (3x) → 140% (10+4 EC)' }],
      metrics: [{ label: 'OVERHEAD', value: '1.4x (vs 3x)', level: 'good' }, { label: 'FAULT TOL.', value: '4 Drives', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'e', type: 'server', label: 'EC Encoder', badge: 'RS (10+4)', role: 'Generates 10 data + 4 parity.' },
        { id: 's1', type: 'storage', label: 'Data 1–5', badge: 'Healthy', role: '5 data chunks.' },
        { id: 's2', type: 'storage', label: 'Data 6–10', badge: '2 Failed', status: 'warn', role: 'Survives up to 4 losses.' },
        { id: 'p', type: 'storage', label: 'Parity 1–4', badge: 'Reconstruct', role: 'Recovers lost data chunks.' },
      ]),
      edges: [{ from: 'e', to: 's1' }, { from: 'e', to: 's2' }, { from: 'e', to: 'p', kind: 'health' }],
    }
  ),
];
