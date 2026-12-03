import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makePair(base, s1, s2) {
  return defineLesson({
    ...base,
    steps: [s1, ...(s2 ? [s2] : [])],
  });
}

export const cachingDbLessons = [
  // ======================== MODULE 07: CACHING ========================
  makePair(
    {
      id: 'what-is-caching', moduleIndex: 7, title: 'What is Caching?',
      subtitle: 'Trade tiny amounts of RAM to cut 90% of database load and slash latency from 30 ms to 2 ms.',
      duration: '7 min', difficulty: 'Beginner', tags: ['caching', 'locality', 'hit ratio'],
      learnGoals: ['Understand temporal & spatial locality (80/20 rule: 20% of keys get 80% of traffic)', 'Identify caching layers: Browser, CDN, Reverse Proxy, App Memory, Distributed Redis', 'Measure effectiveness with Cache Hit Ratio'],
      exercise: 'Why is caching a user’s private one-time checkout receipt far less effective than caching trending product pages?',
      quiz: [{ question: 'Which workload benefits MOST from adding a caching layer?', options: ['Write-heavy audit logs that are never read', 'Read-heavy workloads with skewed access (80/20 hot keys) and tolerable staleness', 'Random UUID generation', 'Bank balance transfers requiring serializable locks'], answer: 1, explain: 'Caches shine when the same keys are read repeatedly and reads vastly outnumber writes.' }],
    },
    {
      short: 'Multi-Layer Cache', stage: 'CONCEPT', title: 'Caching at every hop from Browser to Redis',
      body: 'Serving a cached item from RAM (~2 ms) is 15x faster than a SQL query (~30 ms). Layering Browser Cache → CDN → Redis absorbs 95%+ of read traffic before it ever touches disk.',
      callout: { type: 'insight', title: '80/20 POWER LAW', text: 'In most web apps, the top 10–20% hottest items account for 80%+ of all reads — ideal for RAM caching.' },
      changes: [{ kind: 'add', text: 'CDN Edge + Redis In-Memory Cache Tier' }],
      metrics: [{ label: 'CACHE HIT', value: '94%', level: 'good' }, { label: 'LATENCY', value: '2 ms', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'u', type: 'users', label: 'Browser', sub: 'Local Cache', role: '0 ms local hit.' },
        { id: 'cdn', type: 'cdn', label: 'CDN Edge', badge: 'Static 96%', role: 'Edge PoP cache.' },
        { id: 'c', type: 'cache', label: 'Redis Cache', badge: 'Hot Data 2ms', role: 'Shared RAM cache.' },
        { id: 'd', type: 'db', label: 'Database', badge: '5% Misses', role: 'Only handles misses & writes.' },
      ]),
      edges: [{ from: 'u', to: 'cdn' }, { from: 'cdn', to: 'c', kind: 'health' }, { from: 'c', to: 'd', dim: true }],
    }
  ),

  defineLesson({
    id: 'caching-strategies', moduleIndex: 7, title: 'Caching Strategies (Aside, Through, Back)',
    subtitle: 'Cache-Aside vs Read-Through vs Write-Through vs Write-Back — picking the right consistency trade-off.',
    duration: '12 min', difficulty: 'Intermediate', tags: ['cache-aside', 'write-through', 'write-back'],
    learnGoals: ['Trace Cache-Aside (Lazy Loading): Miss → DB → Fill → Hit', 'Compare Write-Through (strong freshness, slower write) vs Write-Back (blazing write, data-loss risk)', 'Combine Cache-Aside with Delete-on-Write + safety TTLs for resilient APIs'],
    exercise: 'Open the 3D Design Lab and run "GET · View Product" twice to watch Cache MISS → Fill → Cache HIT.',
    quiz: [
      { question: 'What is the main risk of the Write-Back (Write-Behind) caching strategy?', options: ['Reads are too slow', 'If the cache node crashes before flushing dirty writes to the database, recent writes are permanently lost', 'It cannot cache strings', 'It disables TTLs'], answer: 1, explain: 'Write-Back buffers writes in RAM for extreme throughput, trading off durability if the cache fails before async flush.' },
      { question: 'In Cache-Aside, what happens if Redis temporarily restarts or crashes?', options: ['All permanent data is lost', 'Requests temporarily miss cache and fall back to the Database (slower, but still functional)', 'The app refuses all writes forever', 'DNS stops resolving'], answer: 1, explain: 'Cache-Aside degrades gracefully on cache failures because the DB remains the durable source of truth.' },
    ],
    steps: [
      {
        short: 'Cache Miss', stage: 'CONCEPT', title: 'Cold read hits a Cache Miss and populates Redis',
        body: 'Order API checks Redis for `product:42` and misses. It queries PostgreSQL (28 ms), writes the result into Redis with a 30s TTL, and returns the payload to the client.',
        callout: { type: 'insight', title: 'LAZY LOADING', text: 'Cache-Aside only caches keys that users actually read — keeping RAM lean and free of cold data.' },
        changes: [{ kind: 'add', text: 'Redis Cache-Aside (Cold Miss → DB → Fill)' }],
        metrics: [{ label: 'STATUS', value: 'MISS', level: 'warn' }, { label: 'LATENCY', value: '48 ms', level: 'warn' }, { label: 'DB QUERIES', value: '1', level: 'warn' }],
        nodes: placeNodes('fan4', [
          { id: 'u', type: 'users', label: 'Client', sub: 'GET /p/42', role: 'First request for item #42.' },
          { id: 's', type: 'server', label: 'Order API', badge: 'Cache-Aside', role: 'Checks Redis, falls back to DB.' },
          { id: 'c', type: 'cache', label: 'Redis', badge: 'MISS → Fill', status: 'warn', role: 'Populated with 30s TTL.' },
          { id: 'd', type: 'db', label: 'Database', badge: '28 ms', role: 'Serves cold miss.' },
        ]),
        edges: [{ from: 'u', to: 's' }, { from: 's', to: 'c', kind: 'fail', label: 'MISS' }, { from: 's', to: 'd', active: true, label: 'SELECT 28ms' }],
      },
      {
        short: 'Cache Hit', stage: 'SOLUTION', title: 'Hot reads hit Redis in 2 ms, shielding the Database',
        body: 'For the next 30 seconds, thousands of reads hit Redis directly in 2 ms with zero database load — cutting DB CPU by 95%.',
        callout: { type: 'tip', title: 'DEFAULT CHOICE', text: 'Cache-Aside is the safest default for read-heavy APIs because it degrades gracefully if Redis goes down.' },
        changes: [{ kind: 'mod', text: 'Latency 48 ms → 14 ms · DB Read Load −95%' }],
        metrics: [{ label: 'CACHE HIT', value: '95%', level: 'good' }, { label: 'LATENCY', value: '14 ms', level: 'good' }, { label: 'DB LOAD', value: '5%', level: 'good' }],
        nodes: placeNodes('fan4', [
          { id: 'u', type: 'users', label: 'Users', sub: '10k req/s', role: 'High concurrent reads.' },
          { id: 's', type: 'server', label: 'Order API', badge: 'Fast Path', role: 'Returns cached JSON.' },
          { id: 'c', type: 'cache', label: 'Redis', badge: 'HIT · 2ms', role: 'Absorbs 95% of traffic.' },
          { id: 'd', type: 'db', label: 'Database', badge: 'Idle (5%)', role: 'Protected from read spikes.' },
        ]),
        edges: [{ from: 'u', to: 's' }, { from: 's', to: 'c', kind: 'health', active: true, label: 'HIT 2ms' }, { from: 's', to: 'd', dim: true, static: true }],
      },
      {
        short: 'Write Invalidate', stage: 'RECAP', title: 'Update DB first, then delete the stale cache key',
        body: 'On a price update, commit to Primary DB first and issue `DEL product:42` in Redis (plus a safety TTL). Next read refreshes fresh data cleanly without concurrent overwrite races.',
        callout: { type: 'warn', title: 'WRITE-THROUGH VS WRITE-BACK', text: 'Need instant freshness? Write-Through. Need extreme write throughput (view counters)? Write-Back.' },
        changes: [{ kind: 'add', text: 'Commit DB → DEL Cache Key + Safety TTL' }],
        metrics: [{ label: 'STALENESS', value: 'Bounded', level: 'good' }, { label: 'CONSISTENCY', value: 'Fresh', level: 'good' }],
        nodes: placeNodes('fan4', [
          { id: 'u', type: 'users', label: 'Admin', sub: 'PUT /p/42', role: 'Updates product price.' },
          { id: 's', type: 'server', label: 'Order API', badge: 'Invalidate', role: 'Writes DB then deletes cache.' },
          { id: 'c', type: 'cache', label: 'Redis', badge: 'DEL Key', status: 'warn', role: 'Evicted cleanly.' },
          { id: 'd', type: 'db', label: 'Database', badge: 'Committed', role: 'Authoritative update.' },
        ]),
        edges: [{ from: 'u', to: 's' }, { from: 's', to: 'd', active: true, label: '1. Commit' }, { from: 's', to: 'c', kind: 'fail', label: '2. DEL' }],
      },
    ],
  }),

  makePair(
    {
      id: 'cache-eviction-policies', moduleIndex: 7, title: 'Cache Eviction Policies (LRU, LFU, FIFO)',
      subtitle: 'Deciding which keys to drop when RAM fills up — recency vs frequency.',
      duration: '7 min', difficulty: 'Beginner', tags: ['lru', 'lfu', 'eviction'],
      learnGoals: ['Compare LRU (Least Recently Used), LFU (Least Frequently Used), and FIFO', 'Know how LRU is implemented in O(1) using a HashMap + Doubly Linked List', 'Recognize when a one-time scan pollutes LRU and why LFU / W-TinyLFU resists it'],
      exercise: 'A batch analytics job reads 1 million cold user profiles once. Why does pure LRU suffer, and how does LFU protect hot keys?',
      quiz: [{ question: 'Which data structures combine to implement an O(1) LRU Cache?', options: ['Binary Search Tree + Stack', 'Hash Map (O(1) key lookup) + Doubly Linked List (O(1) move-to-front & tail eviction)', 'Array + Queue', 'Bloom Filter + Heap'], answer: 1, explain: 'HashMap points directly to list nodes so get/put/evict all run in O(1) time.' }],
    },
    {
      short: 'LRU vs LFU', stage: 'CONCEPT', title: 'Keeping hot keys in limited RAM',
      body: 'RAM is expensive and bounded. LRU evicts the key untouched for the longest time (great for trending feeds); LFU evicts the least-frequently accessed key (great for stable popular catalogs).',
      callout: { type: 'insight', title: 'REDIS APPROXIMATE LRU', text: 'Redis uses sampled LRU (checking 5 random keys) to get near-exact LRU behavior while saving pointer memory.' },
      changes: [{ kind: 'add', text: 'maxmemory-policy allkeys-lru / allkeys-lfu' }],
      metrics: [{ label: 'COMPLEXITY', value: 'O(1)', level: 'good' }, { label: 'RAM CAP', value: 'Bounded', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'API Reads', badge: 'Hot + Cold', role: 'Mixed access pattern.' },
        { id: 'c', type: 'cache', label: 'LRU / LFU\nCache', badge: 'O(1) Evict', role: 'Retains hottest items.' },
        { id: 'e', type: 'storage', label: 'Evicted Cold\nKeys', badge: 'Dropped', status: 'down', role: 'Removed when RAM full.' },
      ]),
      edges: [{ from: 's', to: 'c', kind: 'health' }, { from: 'c', to: 'e', kind: 'fail', label: 'Evict Cold' }],
    }
  ),

  makePair(
    {
      id: 'cache-invalidation', moduleIndex: 7, title: 'Cache Invalidation & TTLs',
      subtitle: 'One of the two hardest problems in Computer Science — keeping cache and DB in sync.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['invalidation', 'ttl', 'stale data'],
      learnGoals: ['Compare TTL expiration vs Explicit Delete-on-Write vs CDC-driven invalidation', 'Explain why "Update DB → Delete Cache" is safer than "Update DB → Update Cache"', 'Accept bounded staleness as an explicit product trade-off'],
      exercise: 'Two concurrent requests update the same product price. Show how "Update DB → Update Cache" can leave the cache permanently stale, while "Delete Cache" avoids it.',
      quiz: [{ question: 'On a write to the database, why is deleting the cache key usually safer than overwriting it?', options: ['Deleting uses more network bandwidth', 'Concurrent writes can arrive out of order and overwrite the cache with stale data; deleting forces the next read to fetch fresh state', 'Redis does not support SET', 'Deleting disables TTLs'], answer: 1, explain: 'Delete-on-write (+ a safety TTL) eliminates most concurrent write-ordering races.' }],
    },
    {
      short: 'Write → Invalidate', stage: 'SOLUTION', title: 'Update DB first, then delete the cache key (+ safety TTL)',
      body: 'When a product price changes, commit to Primary DB first, then `DEL product:42` in Redis (or invalidate via CDC). Always keep a backup TTL so even a missed DEL eventually self-heals.',
      callout: { type: 'tip', title: 'CDC INVALIDATION', text: 'At scale, tailing the DB WAL (CDC) to emit cache `DEL` commands prevents stale caches even if the app crashes mid-request.' },
      changes: [{ kind: 'add', text: 'Commit DB → DEL Cache Key + Safety TTL' }],
      metrics: [{ label: 'STALENESS', value: 'Bounded', level: 'good' }, { label: 'RACE RISK', value: 'Low', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 's', type: 'server', label: 'Order API', badge: 'PUT /p/42', role: 'Handles update.' },
        { id: 'd', type: 'db', label: 'Primary DB', badge: '1. Commit', role: 'Source of truth updated.' },
        { id: 'c', type: 'cache', label: 'Redis', badge: '2. DEL Key', status: 'warn', role: 'Evicted so next read refreshes.' },
        { id: 'cdc', type: 'stream', label: 'CDC Backup', badge: 'Async DEL', role: 'Guarantees invalidation.' },
      ]),
      edges: [{ from: 's', to: 'd', label: '1. Update' }, { from: 's', to: 'c', kind: 'fail', label: '2. DEL' }, { from: 'd', to: 'cdc', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'content-delivery-network-cdn', moduleIndex: 7, title: 'Content Delivery Network (CDN)',
      subtitle: 'Serve images, video, and edge APIs from 300+ global PoPs to defeat the speed of light.',
      duration: '8 min', difficulty: 'Beginner', tags: ['cdn', 'edge', 'pull', 'push'],
      learnGoals: ['Understand why geographic distance creates unavoidable 150 ms+ latency without a CDN', 'Compare Pull CDN (caches on first miss) vs Push CDN (pre-uploaded)', 'Use content-hashed filenames (`app.a8f3c.js`) for immutable 1-year edge caching'],
      exercise: 'Why is embedding a content hash in asset URLs (`bundle.9f2a.js`) better than manually purging CDN caches on every deploy?',
      quiz: [{ question: 'How does a Pull CDN populate its edge cache?', options: ['Engineers manually SSH files to every city', 'On an edge cache miss, the PoP fetches the asset from the origin once, caches it per Cache-Control headers, and serves all subsequent local users from edge', 'It queries the SQL database directly', 'It only caches HTML'], answer: 1, explain: 'Pull CDNs automatically cache hot assets in regions where users actually request them.' }],
    },
    {
      short: 'Edge PoP', stage: 'SOLUTION', title: 'Pull CDN serves global users in ~15 ms',
      body: 'Users hit the nearest CDN Point of Presence (PoP). Cache hits return in ~15 ms; only the first miss fetches from Origin S3/ALB and caches the object with `Cache-Control: max-age=31536000, immutable`.',
      callout: { type: 'insight', title: 'ORIGIN SHIELD', text: 'Add a regional Origin Shield tier between 300 edge PoPs and S3 so cold misses collapse into 1 origin fetch instead of 300.' },
      changes: [{ kind: 'add', text: 'Global Pull CDN + Immutable Asset Hashing' }],
      metrics: [{ label: 'EDGE RTT', value: '15 ms', level: 'good' }, { label: 'ORIGIN OFF', value: '97%', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Global Users', sub: 'Tokyo / EU / US', role: 'Connects to nearest PoP.' },
        { id: 'cdn', type: 'cdn', label: 'CDN Edge PoP', badge: '97% HIT', role: 'Serves cached static & media.' },
        { id: 'st', type: 'storage', label: 'Origin S3', badge: '3% Miss', role: 'Fetched once per PoP.' },
      ]),
      edges: [{ from: 'u', to: 'cdn', kind: 'health', active: true, label: '15 ms' }, { from: 'cdn', to: 'st', dim: true, label: 'Pull on Miss' }],
    }
  ),

  makePair(
    {
      id: 'distributed-caching', moduleIndex: 7, title: 'Distributed Cache Architecture',
      subtitle: 'Sharding Redis across a cluster with Consistent Hashing, replicas, and hot-key mitigation.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['redis cluster', 'distributed cache', 'hot key'],
      learnGoals: ['Scale cache RAM and throughput beyond a single node via Redis Cluster (16,384 hash slots)', 'Add per-shard read replicas for high availability', 'Mitigate Hot Keys (celebrity profiles) using local in-process L1 cache or key salting'],
      exercise: 'One viral tweet key receives 200,000 reads/sec, overloading a single Redis shard while other shards sit at 5% CPU. How do you fix this?',
      quiz: [{ question: 'How does an L1 (in-process app memory) + L2 (Redis Cluster) two-level cache solve a Hot Key bottleneck?', options: ['It deletes the hot key', 'Each app server caches the ultra-hot key locally for a few seconds, absorbing 99% of reads before they hit the single Redis shard', 'It moves the key to SQL', 'It disables replication'], answer: 1, explain: 'A short-TTL local L1 cache shields the Redis shard holding a viral hot key.' }],
    },
    {
      short: 'Sharded Cache', stage: 'SOLUTION', title: 'Redis Cluster sharded across hash slots + L1 hot shield',
      body: 'Keys partition across Redis shards (16,384 hash slots), each backed by a standby replica. For extreme hot keys, a 5-second in-process L1 cache absorbs spikes right inside each API server.',
      callout: { type: 'tip', title: 'KEY SALTING', text: 'Alternative to L1 cache: replicate a hot key across `key#1..key#10` and let readers pick a random suffix.' },
      changes: [{ kind: 'add', text: 'Redis Cluster (Sharded) + L1 Hot-Key Cache' }],
      metrics: [{ label: 'SLOTS', value: '16,384', level: 'good' }, { label: 'THROUGHPUT', value: '500k+ ops/s', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 's', type: 'server', label: 'API + L1', badge: 'Hash Slot', role: 'CRC16(key) % 16384.' },
        { id: 'c1', type: 'cache', label: 'Redis Shard 1', badge: '0–5460', role: 'Primary + Replica.' },
        { id: 'c2', type: 'cache', label: 'Redis Shard 2', badge: '5461–10922', role: 'Primary + Replica.' },
        { id: 'c3', type: 'cache', label: 'Redis Shard 3', badge: '10923–16383', role: 'Primary + Replica.' },
      ]),
      edges: [{ from: 's', to: 'c1' }, { from: 's', to: 'c2' }, { from: 's', to: 'c3' }],
    }
  ),

  makePair(
    {
      id: 'cache-stampede', moduleIndex: 7, title: 'Cache Stampede (Thundering Herd)',
      subtitle: 'Preventing thousands of simultaneous cache misses from crashing your database at expiry.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['stampede', 'thundering herd', 'singleflight', 'jitter'],
      learnGoals: ['Recognize how synchronized TTL expiration triggers a Thundering Herd against the DB', 'Use Request Coalescing (Singleflight / Mutex Lock) so only 1 query rebuilds a missing key', 'Add randomized TTL Jitter and probabilistic early refresh'],
      exercise: '10,000 users request the homepage config at the exact second its cache key expires. Compare what hits the DB with vs without Singleflight.',
      quiz: [{ question: 'What does Request Coalescing (Singleflight) do during a Cache Stampede?', options: ['Returns 500 to all users', 'Allows only ONE in-flight request to query the DB and rebuild the cache while concurrent callers wait for that shared result', 'Doubles DB connections', 'Removes all TTLs'], answer: 1, explain: 'Singleflight collapses 10,000 concurrent DB queries for the same expired key into exactly 1 query.' }],
    },
    {
      short: 'Singleflight Lock', stage: 'SOLUTION', title: 'Collapse 5,000 simultaneous misses into 1 DB query',
      body: 'When a hot key expires, Singleflight / distributed lock lets exactly ONE request query the DB and refill Redis while peers share the result. Adding random TTL jitter stops mass expirations altogether.',
      callout: { type: 'warn', title: 'NEVER USE IDENTICAL TTLS', text: 'If you warm 10,000 keys at midnight with `TTL = 3600`, all 10,000 will expire simultaneously at 1 AM. Always add jitter!' },
      changes: [{ kind: 'add', text: 'Singleflight Coalescing + TTL Jitter' }],
      metrics: [{ label: 'CONCURRENT MISS', value: '5,000', level: 'warn' }, { label: 'DB QUERIES', value: '1 Only', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: '5,000 Users', sub: 'Same Hot Key', role: 'All miss at expiry.' },
        { id: 's', type: 'server', label: 'API +\nSingleflight', badge: '1 Lock', role: 'Coalesces duplicate misses.' },
        { id: 'd', type: 'db', label: 'Database', badge: '1 Query', role: 'Completely protected.' },
      ]),
      edges: [{ from: 'u', to: 's', kind: 'heavy' }, { from: 's', to: 'd', kind: 'health', label: '1 Rebuild' }],
    }
  ),

  makePair(
    {
      id: 'cache-warming', moduleIndex: 7, title: 'Cache Warming',
      subtitle: 'Pre-populating cold caches before flash sales, failovers, or new region launches.',
      duration: '6 min', difficulty: 'Beginner', tags: ['cache warming', 'cold start', 'flash sale'],
      learnGoals: ['Prevent cold-start database meltdowns after cache restarts or region failovers', 'Pre-load top-K hot keys via background warmer jobs before peak events', 'Avoid polluting caches by warming only high-hit-probability items'],
      exercise: 'Your Redis cluster restarts right before Black Friday. Without cache warming, what happens in the first 30 seconds?',
      quiz: [{ question: 'When is Cache Warming most valuable?', options: ['On write-only log tables', 'Before a major flash sale or immediately after provisioning a fresh cache cluster to prevent cold-start DB overload', 'For one-time password reset tokens', 'Never'], answer: 1, explain: 'A cold cache starts at 0% hit rate; pre-loading the top hot catalog items protects the DB at launch.' }],
    },
    {
      short: 'Pre-Warm Top-K', stage: 'SOLUTION', title: 'Background warmer pre-loads hot keys before launch',
      body: 'Before traffic switches to a new region or a flash sale opens, a controlled Warmer job reads the top 10,000 hot items from a Read Replica and pre-fills Redis so hit ratio starts at 95%+.',
      callout: { type: 'tip', title: 'THROTTLE THE WARMER', text: 'Run cache warmers against Read Replicas at a throttled rate so warming itself does not overload your Primary DB.' },
      changes: [{ kind: 'add', text: 'Pre-Launch Warmer Job → Redis starts at 95% HIT' }],
      metrics: [{ label: 'LAUNCH HIT', value: '95%', level: 'good' }, { label: 'COLD SHOCK', value: 'Avoided', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'd', type: 'db', label: 'Read Replica', badge: 'Top 10k', role: 'Supplies hot catalog items.' },
        { id: 'w', type: 'worker', label: 'Cache Warmer', badge: 'Throttled', role: 'Pre-populates before launch.' },
        { id: 'c', type: 'cache', label: 'Fresh Redis', badge: '95% Warm', role: 'Ready for flash-sale traffic.' },
      ]),
      edges: [{ from: 'd', to: 'w', label: 'Read Top-K' }, { from: 'w', to: 'c', kind: 'health', label: 'Pre-Fill' }],
    }
  ),

  // ======================== MODULE 08: DATABASES ========================
  makePair(
    {
      id: 'database-types', moduleIndex: 8, title: 'Common Database Types',
      subtitle: 'Polyglot persistence: choosing Relational, Document, KV, Wide-Column, Search, Time-Series, Graph, or Vector.',
      duration: '10 min', difficulty: 'Beginner', tags: ['databases', 'polyglot', 'nosql', 'sql'],
      learnGoals: ['Map access patterns to the 8 major database families', 'Avoid forcing every workload into one database when specialized engines shine', 'Start with PostgreSQL and add specialized stores only when scale demands it'],
      exercise: 'Match these 4 features to their ideal database: Financial ledger, Full-text search, IoT sensor readings, AI RAG embeddings.',
      quiz: [{ question: 'What is "Polyglot Persistence"?', options: ['Writing SQL in multiple human languages', 'Using different specialized database engines for different data workloads within the same system', 'Storing JSON inside every SQL column', 'Replicating one DB across continents'], answer: 1, explain: 'E.g., PostgreSQL for orders, Redis for sessions, Elasticsearch for search, and ClickHouse/Timescale for metrics.' }],
    },
    {
      short: 'Polyglot Map', stage: 'CONCEPT', title: 'Right database engine for each access pattern',
      body: 'Start simple with Relational SQL (Postgres). As specialized needs emerge, add Redis (KV), Elasticsearch (full-text), Cassandra (massive writes), or Vector DBs (AI similarity search).',
      callout: { type: 'insight', title: 'BORING TECH FIRST', text: 'PostgreSQL handles relational, JSONB, full-text, and even pgvector surprisingly far — add new DBs only when you hit real limits.' },
      changes: [{ kind: 'add', text: 'SQL + Search + Wide-Column Polyglot Architecture' }],
      metrics: [{ label: 'ORDERS', value: 'SQL (ACID)', level: 'good' }, { label: 'SEARCH', value: 'Inverted Idx', level: 'good' }, { label: 'LOGS', value: 'LSM-Tree', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 's', type: 'server', label: 'App Layer', badge: 'Polyglot', role: 'Routes by query pattern.' },
        { id: 'd1', type: 'db', label: 'PostgreSQL', badge: 'ACID SQL', role: 'Orders & billing.' },
        { id: 'd2', type: 'cache', label: 'Elasticsearch', badge: 'Full-Text', role: 'Product search.' },
        { id: 'd3', type: 'storage', label: 'Cassandra', badge: 'LSM Write', role: 'High-volume events.' },
      ]),
      edges: [{ from: 's', to: 'd1' }, { from: 's', to: 'd2' }, { from: 's', to: 'd3', kind: 'heavy' }],
    }
  ),

  makePair(
    {
      id: 'sql-vs-nosql', moduleIndex: 8, title: 'SQL vs NoSQL',
      subtitle: 'Schema-on-write, ACID & JOINs vs flexible schemas and horizontal sharding.',
      duration: '9 min', difficulty: 'Beginner', tags: ['sql', 'nosql', 'trade-offs'],
      learnGoals: ['Compare SQL (structured, normalized, ACID, strong JOINs) vs NoSQL (flexible, denormalized, horizontal scale)', 'Choose SQL when relationships and multi-row transactions dominate', 'Choose NoSQL when write scale, low-latency KV access, or evolving schemas dominate'],
      exercise: 'Why do social media feeds often use NoSQL/KV stores while e-commerce checkout uses SQL?',
      quiz: [{ question: 'When is a Relational (SQL) database usually the stronger default choice?', options: ['When you need complex ad-hoc JOINs and strict multi-table ACID transactions', 'When you only store unindexed 10 GB video blobs', 'When you never query by more than one key', 'SQL is obsolete'], answer: 0, explain: 'SQL excels at relational integrity, complex queries, and transactional safety.' }],
    },
    {
      short: 'SQL vs NoSQL', stage: 'CONCEPT', title: 'Consistency & JOINs (SQL) vs Horizontal Scale (NoSQL)',
      body: 'SQL enforces schema-on-write and full ACID across normalized tables. NoSQL embraces denormalization and partition keys so clusters shard horizontally out of the box.',
      callout: { type: 'tip', title: 'INTERVIEW ANSWER', text: 'Never say "NoSQL is faster than SQL." Say: "I choose SQL for ACID/relational queries and NoSQL for massive horizontal write scale or simple key-based access."' },
      changes: [{ kind: 'add', text: 'SQL (ACID + JOINs) vs NoSQL (Sharded + Flexible)' }],
      metrics: [{ label: 'SQL STRENGTH', value: 'ACID + JOIN', level: 'good' }, { label: 'NOSQL STRENGTH', value: 'Scale Out', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Workloads', sub: 'Access Patterns', role: 'Drives DB selection.' },
        { id: 's', type: 'server', label: 'Data Layer', badge: 'Decision', role: 'Matches schema & scale.' },
        { id: 'sq', type: 'db', label: 'SQL (Postgres)', badge: 'ACID / JOIN', role: 'Payments, orders, inventory.' },
        { id: 'no', type: 'storage', label: 'NoSQL (Dynamo)', badge: 'Auto-Shard', role: 'Feeds, sessions, IoT.' },
      ]),
      edges: [{ from: 'u', to: 's' }, { from: 's', to: 'sq', label: 'Transactional' }, { from: 's', to: 'no', kind: 'health', label: 'Massive Scale' }],
    }
  ),

  makePair(
    {
      id: 'acid-transactions', moduleIndex: 8, title: 'ACID Transactions & Isolation Levels',
      subtitle: 'Atomicity, Consistency, Isolation (Read Committed → Serializable), and WAL Durability.',
      duration: '10 min', difficulty: 'Intermediate', tags: ['acid', 'isolation', 'mvcc', 'wal'],
      learnGoals: ['Explain each letter of ACID and how Write-Ahead Logging (WAL) guarantees Durability', 'Contrast Isolation Levels: Read Committed, Repeatable Read, and Serializable', 'Understand MVCC (readers do not block writers) and Write Skew anomalies'],
      exercise: 'Two doctors check if at least 1 other doctor is on call, then both take leave at the same time. Which isolation anomaly is this?',
      quiz: [{ question: 'How does PostgreSQL guarantee Durability (the "D" in ACID) even if power fails 1 ms after COMMIT?', options: ['By keeping everything in RAM only', 'By flushing the transaction to an append-only Write-Ahead Log (WAL) on disk before confirming COMMIT', 'By emailing a backup', 'By locking all readers forever'], answer: 1, explain: 'WAL sequential disk fsync ensures committed transactions can always be replayed after a crash.' }],
    },
    {
      short: 'ACID + WAL', stage: 'CONCEPT', title: 'All-or-nothing commits backed by Write-Ahead Logging',
      body: 'Wrapping order creation + inventory deduction inside `BEGIN ... COMMIT` ensures both succeed or both roll back. Flushed WAL records guarantee durability across sudden power loss.',
      callout: { type: 'insight', title: 'MVCC', text: 'Multi-Version Concurrency Control lets readers see a consistent snapshot without blocking concurrent writers.' },
      changes: [{ kind: 'add', text: 'ACID Transaction + WAL fsync + MVCC' }],
      metrics: [{ label: 'ATOMICITY', value: 'All or None', level: 'good' }, { label: 'DURABILITY', value: 'WAL fsync', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Order API', badge: 'BEGIN / COMMIT', role: 'Groups related writes.' },
        { id: 'w', type: 'stream', label: 'WAL Log', badge: 'fsync()', role: 'Sequential durable log.' },
        { id: 'd', type: 'db', label: 'Tables + MVCC', badge: 'Isolated', role: 'Snapshots protect readers.' },
      ]),
      edges: [{ from: 's', to: 'w', active: true, label: '1. Append WAL' }, { from: 'w', to: 'd', kind: 'health', label: '2. Apply Pages' }],
    }
  ),

  makePair(
    {
      id: 'b-trees', moduleIndex: 8, title: 'B-Trees and B+ Trees',
      subtitle: 'Why relational databases store indexes in shallow, disk-friendly balanced B+ Trees.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['b-tree', 'b+ tree', 'indexing', 'storage'],
      learnGoals: ['Understand why high branching factor keeps a 1-billion-row B+ Tree only 3–4 levels deep', 'Explain why B+ Trees put all values in linked leaf pages (blazing range scans)', 'Recognize random write amplification when updating pages in place'],
      exercise: 'Why does a B+ Tree with branching factor 500 beat a binary tree (branching factor 2) on SSD/HDD storage?',
      quiz: [{ question: 'Why do databases prefer B+ Trees over standard B-Trees for indexes?', options: ['B+ Trees store data only in leaf nodes linked sequentially, maximizing branching factor and enabling fast range scans', 'B+ Trees cannot be stored on SSDs', 'B+ Trees do not support equality lookups', 'B+ Trees are unsorted'], answer: 0, explain: 'Higher fan-out means fewer disk I/O hops (3–4), and linked leaves make `BETWEEN` range queries sequential.' }],
    },
    {
      short: 'B+ Tree Pages', stage: 'CONCEPT', title: '3–4 disk hops to find any key among billions',
      body: 'Internal nodes hold only keys + pointers so hundreds fit in one 8 KB page. Leaf pages hold actual rows/pointers and link to neighbors — making both point lookups and range scans ultra-fast.',
      callout: { type: 'insight', title: 'READ-HEAVY KING', text: 'PostgreSQL, MySQL InnoDB, and SQLite all rely on B+ Trees for predictable O(log N) read performance.' },
      changes: [{ kind: 'add', text: 'Shallow 3-level B+ Tree + Linked Leaf Pages' }],
      metrics: [{ label: 'TREE DEPTH', value: '3–4 Hops', level: 'good' }, { label: 'RANGE SCAN', value: 'Sequential', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'r', type: 'db', label: 'Root Page', badge: 'In RAM', role: 'Routes key ranges.' },
        { id: 'l1', type: 'storage', label: 'Leaf [1..100]', badge: '8 KB Page', role: 'Linked to next leaf.' },
        { id: 'l2', type: 'storage', label: 'Leaf [101..200]', badge: '8 KB Page', role: 'Fast range scan.' },
        { id: 'l3', type: 'storage', label: 'Leaf [201..300]', badge: '8 KB Page', role: 'Fast range scan.' },
      ]),
      edges: [{ from: 'r', to: 'l1' }, { from: 'r', to: 'l2' }, { from: 'r', to: 'l3' }],
    }
  ),

  makePair(
    {
      id: 'lsm-trees', moduleIndex: 8, title: 'LSM Trees & SSTables',
      subtitle: 'Turning random writes into blazing sequential disk appends for Cassandra, RocksDB, and ScyllaDB.',
      duration: '9 min', difficulty: 'Advanced', tags: ['lsm', 'sstable', 'memtable', 'compaction'],
      learnGoals: ['Trace the LSM write path: WAL → In-Memory MemTable → Immutable SSTables on disk', 'Understand background Compaction merging sorted SSTables and reclaiming tombstones', 'See why Bloom Filters are critical to keep LSM reads fast'],
      exercise: 'If an LSM-Tree appends every update instead of overwriting in place, how does it handle a DELETE operation?',
      quiz: [{ question: 'Why do LSM-Trees deliver dramatically higher write throughput than B+ Trees?', options: ['They skip durability', 'Writes only append to a sequential WAL and in-memory MemTable instead of doing random in-place disk page updates', 'They store everything in DNS', 'They compress data to 0 bytes'], answer: 1, explain: 'Sequential writes avoid random disk I/O; background compaction later merges sorted SSTables.' }],
    },
    {
      short: 'LSM Write Path', stage: 'SOLUTION', title: 'MemTable + Immutable SSTables + Compaction',
      body: 'Writes hit the WAL and an in-memory sorted MemTable instantly. When full, MemTable flushes sequentially as an immutable SSTable. Compaction merges SSTables in the background while Bloom Filters accelerate reads.',
      callout: { type: 'warn', title: 'COMPACTION OVERHEAD', text: 'Heavy background compaction can temporarily spike disk I/O and p99 read latency — the classic LSM trade-off.' },
      changes: [{ kind: 'add', text: 'WAL + MemTable → Immutable SSTables + Bloom Filter' }],
      metrics: [{ label: 'WRITE SPEED', value: 'Ultra High', level: 'good' }, { label: 'READ ASSIST', value: 'Bloom Filter', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'w', type: 'server', label: 'Heavy Writes', badge: '200k/s', role: 'Append-only ingestion.' },
        { id: 'm', type: 'cache', label: 'MemTable\n+ WAL', badge: 'In RAM', role: 'Sorted buffer + durable log.' },
        { id: 's', type: 'storage', label: 'L0–L3\nSSTables', badge: 'Immutable', role: 'Flushed sequentially to disk.' },
        { id: 'c', type: 'worker', label: 'Compaction', badge: 'Merge', role: 'Deduplicates & drops tombstones.' },
      ]),
      edges: [{ from: 'w', to: 'm', kind: 'heavy', active: true }, { from: 'm', to: 's', kind: 'health', label: 'Flush' }, { from: 's', to: 'c', label: 'Compact' }],
    }
  ),

  makePair(
    {
      id: 'relational-databases', moduleIndex: 8, title: 'Relational Databases (RDBMS)',
      subtitle: 'Normalization (1NF–3NF), foreign keys, joins, and why PostgreSQL is the ultimate workhorse.',
      duration: '8 min', difficulty: 'Beginner', tags: ['rdbms', 'postgresql', 'mysql', 'normalization'],
      learnGoals: ['Model normalized schemas with Primary Keys, Foreign Keys, and Constraints', 'Understand when normalization prevents update anomalies vs when controlled denormalization helps', 'Recognize PostgreSQL strengths: ACID, JSONB, CTEs, extensions'],
      exercise: 'Why does storing a customer’s shipping address string inside 500 separate order rows cause update anomalies—and when IS copying it intentional (snapshot at purchase time)?',
      quiz: [{ question: 'What is the primary goal of database normalization (e.g., 3NF)?', options: ['Making queries slower', 'Eliminating redundant data and preventing insert/update/delete anomalies', 'Removing primary keys', 'Converting tables to key-value pairs'], answer: 1, explain: 'Normalization keeps a single source of truth per entity while constraints protect referential integrity.' }],
    },
    {
      short: 'Normalized RDBMS', stage: 'CONCEPT', title: 'Strict schemas, foreign keys, and rich SQL queries',
      body: 'Relational databases organize data into tables linked by foreign keys. The query optimizer plans efficient index scans and JOINs while constraints prevent invalid or orphaned records.',
      callout: { type: 'tip', title: 'DEFAULT STARTING POINT', text: 'Unless you have a proven reason to go NoSQL, start with PostgreSQL — it scales cleanly to millions of users with indexing and replicas.' },
      changes: [{ kind: 'add', text: 'Normalized Tables + Foreign Key Constraints' }],
      metrics: [{ label: 'INTEGRITY', value: 'Enforced', level: 'good' }, { label: 'QUERIES', value: 'Full SQL', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'App API', badge: 'SQL Query', role: 'Executes parameterized SQL.' },
        { id: 'o', type: 'db', label: 'Query Planner', badge: 'Cost-Based', role: 'Chooses optimal index & join.' },
        { id: 't', type: 'storage', label: 'Normalized\nTables', badge: 'FK + ACID', role: 'Users, Orders, Items.' },
      ]),
      edges: [{ from: 's', to: 'o' }, { from: 'o', to: 't', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'document-databases', moduleIndex: 8, title: 'Document Databases (MongoDB)',
      subtitle: 'Nested JSON/BSON documents for product catalogs, CMS, and rapidly evolving schemas.',
      duration: '7 min', difficulty: 'Beginner', tags: ['mongodb', 'document db', 'bson'],
      learnGoals: ['Store hierarchical aggregates (e.g., product + specs + reviews) in one self-contained document', 'Decide when to Embed sub-documents vs Reference separate collections', 'Recognize trade-offs: weaker cross-document JOINs and document size limits (16 MB)'],
      exercise: 'In an e-commerce catalog, a laptop has CPU/RAM fields while a shirt has size/fabric fields. Why is a Document DB natural here?',
      quiz: [{ question: 'When should you EMBED related data inside a single document rather than referencing another collection?', options: ['When the embedded array grows unboundedly to millions of items', 'When the child data is bounded, owned by the parent, and always read together with the parent', 'When you need many-to-many joins across 10 collections', 'Never'], answer: 1, explain: 'Embedding bounded 1-to-few data lets you fetch the entire aggregate in a single disk read.' }],
    },
    {
      short: 'BSON Aggregates', stage: 'CONCEPT', title: 'Fetch whole nested aggregates in one read',
      body: 'Document stores like MongoDB store self-describing BSON trees. Reading a product with heterogeneous attributes takes 1 lookup with zero multi-table JOINs.',
      callout: { type: 'warn', title: 'UNBOUNDED ARRAYS', text: 'Never embed unbounded arrays (like all comments on a viral post) inside one document — they will breach the 16 MB limit.' },
      changes: [{ kind: 'add', text: 'MongoDB Collection storing flexible BSON documents' }],
      metrics: [{ label: 'SCHEMA', value: 'Flexible', level: 'good' }, { label: 'READS', value: '1 Doc Fetch', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Catalog API', badge: 'GET /sku/9', role: 'Reads full product tree.' },
        { id: 'd', type: 'db', label: 'MongoDB', badge: 'BSON Index', role: 'Stores nested specs & variants.' },
        { id: 'r', type: 'storage', label: 'Replica Set', badge: 'Auto-Shard', role: 'Scales collections horizontally.' },
      ]),
      edges: [{ from: 's', to: 'd', active: true }, { from: 'd', to: 'r', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'key-value-stores', moduleIndex: 8, title: 'Key-Value Stores (Redis, DynamoDB)',
      subtitle: 'O(1) single-key lookups at sub-millisecond latency for sessions, carts, and feature flags.',
      duration: '7 min', difficulty: 'Beginner', tags: ['key-value', 'redis', 'dynamodb'],
      learnGoals: ['Leverage O(1) hash lookups for extreme throughput and predictable single-digit-ms latency', 'Compare in-memory KV (Redis) vs durable SSD-backed KV (DynamoDB)', 'Understand the trade-off: no ad-hoc filtering by non-key attributes without secondary indexes'],
      exercise: 'Why is DynamoDB or Redis ideal for shopping carts and user sessions, yet awkward for "find all users who signed up last Tuesday and live in Austin"?',
      quiz: [{ question: 'What is the primary access pattern optimized by Key-Value stores?', options: ['Complex multi-table analytical JOINs', 'Ultra-fast O(1) get/put/delete operations by a known Primary Key', 'Full-text fuzzy search', 'Graph shortest-path traversal'], answer: 1, explain: 'KV stores trade away complex querying for blazing, horizontally scalable key lookups.' }],
    },
    {
      short: 'O(1) KV Lookup', stage: 'CONCEPT', title: 'Predictable single-digit millisecond access by Key',
      body: 'Pass a key (`cart:user_42`) and get the value in O(1) time. Redis keeps data in RAM for sub-ms speed; DynamoDB partitions keys across SSD nodes for single-digit ms durability at any scale.',
      callout: { type: 'insight', title: 'ACCESS-PATTERN FIRST', text: 'In DynamoDB, design your Partition Key and Sort Key strictly around your known query patterns upfront.' },
      changes: [{ kind: 'add', text: 'Partitioned O(1) Key-Value Store' }],
      metrics: [{ label: 'LATENCY', value: '1–5 ms', level: 'good' }, { label: 'LOOKUP', value: 'O(1)', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Cart Service', badge: 'GET cart:42', role: 'Knows exact key.' },
        { id: 'k', type: 'cache', label: 'Redis /\nDynamoDB', badge: 'O(1) Hash', role: 'Direct partition lookup.' },
        { id: 'r', type: 'storage', label: 'Replicas', badge: 'Durable', role: 'AOF / Multi-AZ replication.' },
      ]),
      edges: [{ from: 's', to: 'k', active: true, label: '1–3 ms' }, { from: 'k', to: 'r', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'full-text-search-engines', moduleIndex: 8, title: 'Full-Text Search Engines (Inverted Index)',
      subtitle: 'How Elasticsearch powers typo-tolerant search, ranking (BM25), and faceted filters in milliseconds.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['elasticsearch', 'inverted index', 'bm25'],
      learnGoals: ['Understand how an Inverted Index maps every token/word → list of matching document IDs', 'Trace text analysis: tokenization, lowercasing, stemming, and stop-word removal', 'Sync search indexes asynchronously from your primary DB via CDC / Kafka'],
      exercise: 'Why does `LIKE "%wireless mouse%"` cripple a 50-million-row SQL table while Elasticsearch returns ranked results in 15 ms?',
      quiz: [{ question: 'What core data structure enables Elasticsearch and Lucene to search millions of text documents in milliseconds?', options: ['Linked List', 'Inverted Index (mapping terms to posting lists of document IDs)', 'FIFO Queue', 'B-Tree on primary ID only'], answer: 1, explain: 'Like the index at the back of a textbook, an Inverted Index jumps straight from search terms to matching documents.' }],
    },
    {
      short: 'Inverted Index', stage: 'SOLUTION', title: 'Tokenize → Inverted Index → BM25 Ranking',
      body: 'Primary DB changes flow via CDC into Elasticsearch, which tokenizes text into an Inverted Index. Queries intersect posting lists and rank matches by BM25 relevance in ~15 ms.',
      callout: { type: 'warn', title: 'NOT A PRIMARY DB', text: 'Treat Elasticsearch as a derived search index — always keep PostgreSQL/DynamoDB as the durable source of truth so you can reindex anytime.' },
      changes: [{ kind: 'add', text: 'CDC → Elasticsearch Inverted Index' }],
      metrics: [{ label: 'SEARCH P95', value: '15 ms', level: 'good' }, { label: 'RANKING', value: 'BM25 + Fuzzy', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'd', type: 'db', label: 'Primary DB', badge: 'Source', role: 'Durable product catalog.' },
        { id: 'c', type: 'stream', label: 'CDC Sync', badge: 'Async', role: 'Streams catalog updates.' },
        { id: 'e', type: 'cache', label: 'Elasticsearch', badge: 'Inverted Idx', role: 'Full-text, fuzzy, facets.' },
      ]),
      edges: [{ from: 'd', to: 'c', kind: 'health' }, { from: 'c', to: 'e', active: true, label: 'Index Docs' }],
    }
  ),

  makePair(
    {
      id: 'wide-column-databases', moduleIndex: 8, title: 'Wide-Column Databases (Cassandra)',
      subtitle: 'Masterless peer-to-peer rings built for massive write scale and zero single points of failure.',
      duration: '8 min', difficulty: 'Advanced', tags: ['cassandra', 'wide-column', 'quorum'],
      learnGoals: ['Understand Partition Key + Clustering Columns for sorted wide rows (e.g., chat history per channel)', 'Trace masterless ring architecture with Tunable Consistency (W + R > N)', 'Know why Discord migrated trillions of messages onto Cassandra / ScyllaDB'],
      exercise: 'In a Cassandra cluster with Replication Factor N=3, what consistency levels for W and R guarantee Strong Consistency?',
      quiz: [{ question: 'In Cassandra with Replication Factor N = 3, which Write (W) and Read (R) quorum satisfies strong consistency (W + R > N)?', options: ['W = 1, R = 1', 'W = 2 (QUORUM), R = 2 (QUORUM)', 'W = 0, R = 1', 'W = 1, R = 0'], answer: 1, explain: 'With W=2 and R=2 (2 + 2 > 3), every read quorum overlaps with at least one node holding the latest write.' }],
    },
    {
      short: 'Masterless Ring', stage: 'CONCEPT', title: 'Peer-to-peer ring with Tunable Quorum (W + R > N)',
      body: 'Every node in a Cassandra ring is equal (no single leader). Writes hit any coordinator, replicate to N=3 nodes via Consistent Hashing, and flush at LSM-Tree speed.',
      callout: { type: 'insight', title: 'TUNABLE CAP', text: 'Set W=QUORUM, R=QUORUM for strong reads, or W=ONE, R=ONE for ultra-low-latency AP availability.' },
      changes: [{ kind: 'add', text: 'Masterless Ring (N=3, W=2, R=2)' }],
      metrics: [{ label: 'LEADER', value: 'None (P2P)', level: 'good' }, { label: 'QUORUM', value: 'W+R > N', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'n1', type: 'db', label: 'Node 1\n(Coord)', badge: 'RF = 3', role: 'Accepts write & forwards.' },
        { id: 'n2', type: 'db', label: 'Node 2', badge: 'ACK (2/3)', role: 'Stores replica via LSM.' },
        { id: 'n3', type: 'db', label: 'Node 3', badge: 'Async', role: 'Hinted handoff if down.' },
      ]),
      edges: [{ from: 'n1', to: 'n2', kind: 'health', active: true }, { from: 'n1', to: 'n3', kind: 'health' }, { from: 'n2', to: 'n3', static: true, dim: true }],
    }
  ),

  makePair(
    {
      id: 'time-series-databases', moduleIndex: 8, title: 'Time-Series Databases',
      subtitle: 'High-rate append-only storage with delta compression and automatic downsampling for metrics & IoT.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['time-series', 'prometheus', 'timescaledb', 'iot'],
      learnGoals: ['Optimize append-only timestamped metrics using Gorilla/delta-of-delta compression', 'Partition data into time chunks so old data drops in O(1) via retention policies', 'Use continuous rollups/downsampling (1s → 1m → 1h) for fast long-range charts'],
      exercise: 'Why is dropping a 30-day-old time partition instant in TimescaleDB/InfluxDB compared to running `DELETE FROM metrics WHERE ts < ...` in vanilla SQL?',
      quiz: [{ question: 'How do Time-Series Databases keep storage costs tiny for millions of telemetry points per second?', options: ['They drop 90% of writes randomly', 'Delta-of-delta timestamp compression, columnar encoding, downsampling rollups, and chunk-level TTL drops', 'They store CSV files', 'They disable timestamps'], answer: 1, explain: 'Regularly spaced timestamps and slowly changing floats compress by 10–20x with delta encoding.' }],
    },
    {
      short: 'Time Chunks', stage: 'CONCEPT', title: 'Time-partitioned chunks + automatic rollups',
      body: 'Metrics stream in chronologically into hot time-chunk partitions, compress via delta encoding, roll up into 1-hour aggregates for dashboards, and expire cleanly by dropping old chunk files.',
      callout: { type: 'tip', title: 'EXAMPLES', text: 'Prometheus, InfluxDB, TimescaleDB (Postgres extension), and ClickHouse dominate telemetry and IoT.' },
      changes: [{ kind: 'add', text: 'Time-Chunk Partitioning + Downsampling Rollups' }],
      metrics: [{ label: 'COMPRESSION', value: '~12x', level: 'good' }, { label: 'RETENTION', value: 'O(1) Drop', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'i', type: 'stream', label: 'IoT / Metrics', badge: '100k pts/s', role: 'Chronological telemetry.' },
        { id: 'ts', type: 'db', label: 'Time-Series DB', badge: 'Delta Enc', role: 'Time-chunked hot storage.' },
        { id: 'm', type: 'monitor', label: 'Dashboards', badge: 'Rollups', role: 'Queries 1m/1h aggregates.' },
      ]),
      edges: [{ from: 'i', to: 'ts', kind: 'heavy', active: true }, { from: 'ts', to: 'm', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'graph-databases', moduleIndex: 8, title: 'Graph Databases (Neo4j)',
      subtitle: 'Index-free adjacency for multi-hop friend networks, fraud rings, and knowledge graphs.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['graph db', 'neo4j', 'social graph'],
      learnGoals: ['See why 4-hop SQL self-JOINs explode exponentially while Graph DBs traverse pointers in O(edges)', 'Model entities as Nodes and typed relationships as first-class Edges', 'Apply Graph DBs to social networks, fraud detection rings, and recommendation paths'],
      exercise: 'Write conceptually why finding "friends of friends of friends" (3 hops) is effortless in Neo4j compared to a SQL `friendships` join table.',
      quiz: [{ question: 'What property allows Graph Databases like Neo4j to traverse multi-hop relationships without slowing down as total DB size grows?', options: ['Global table locks', 'Index-free adjacency: every node holds direct physical pointers to its adjacent edges', 'Full table scans', 'Key-value hashing only'], answer: 1, explain: 'Traversal cost depends only on the local neighborhood visited, not on the total size of the graph.' }],
    },
    {
      short: 'Multi-Hop Graph', stage: 'CONCEPT', title: 'Direct pointer hops beat exponential SQL JOINs',
      body: 'Nodes store direct pointers to connected edges (index-free adjacency). Finding 4-hop fraud rings or LinkedIn 3rd-degree connections stays milliseconds fast regardless of total user count.',
      callout: { type: 'insight', title: 'USE CASES', text: 'Social graphs, fraud-ring detection (shared device/card/IP), supply-chain dependencies, and knowledge graphs.' },
      changes: [{ kind: 'add', text: 'Graph DB with Index-Free Adjacency' }],
      metrics: [{ label: '4-HOP QUERY', value: '6 ms', level: 'good' }, { label: 'TRAVERSAL', value: 'O(local edges)', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'users', label: 'User A', sub: 'Node', role: 'Starting vertex.' },
        { id: 'b', type: 'server', label: 'Shared Device', badge: 'Edge', role: 'Linked directly by pointer.' },
        { id: 'c', type: 'shield', label: 'Fraud Ring', badge: '3-Hop Hit', status: 'warn', role: 'Detected in milliseconds.' },
      ]),
      edges: [{ from: 'a', to: 'b', label: 'USED_DEVICE' }, { from: 'b', to: 'c', kind: 'fail', label: 'SHARED_BY' }],
    }
  ),

  makePair(
    {
      id: 'vector-databases', moduleIndex: 8, title: 'Vector Databases (HNSW & Embeddings)',
      subtitle: 'Approximate Nearest Neighbor (ANN) semantic search powering AI RAG, image, and recommendation engines.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['vector db', 'hnsw', 'rag', 'embeddings'],
      learnGoals: ['Understand how ML models encode text/images into high-dimensional embeddings (e.g., 1536 floats)', 'Contrast exact brute-force cosine scan O(N) with HNSW graph ANN search O(log N)', 'Combine Vector similarity with metadata filtering for production RAG pipelines'],
      exercise: 'Why can keyword search (Elasticsearch BM25) miss a document titled "Automobile Repair" when the user searches "fix my car", while a Vector DB finds it instantly?',
      quiz: [{ question: 'Why do Vector Databases use Approximate Nearest Neighbor (ANN) indexes like HNSW instead of exact brute-force scan?', options: ['Exact scan is illegal', 'Computing cosine distance against millions of 1536-dim vectors is too slow; HNSW trades ~1–2% recall for 100x faster O(log N) search', 'HNSW removes the need for embeddings', 'Vectors cannot be compared exactly'], answer: 1, explain: 'HNSW (Hierarchical Navigable Small World) layered proximity graphs achieve >98% recall in a few milliseconds.' }],
    },
    {
      short: 'RAG + HNSW', stage: 'SOLUTION', title: 'Embed query → HNSW ANN lookup → Grounded LLM answer',
      body: 'User questions are converted into vector embeddings and matched against an HNSW index (Pinecone, Qdrant, pgvector) to retrieve the top-K semantically closest chunks in ~10 ms.',
      callout: { type: 'tip', title: 'HYBRID SEARCH', text: 'Best production search combines BM25 keyword search (exact product SKUs/names) + Vector search (semantic intent) merged via Reciprocal Rank Fusion.' },
      changes: [{ kind: 'add', text: 'Embedding Model → Vector DB (HNSW) → Top-K Context' }],
      metrics: [{ label: 'ANN LATENCY', value: '10 ms', level: 'good' }, { label: 'RECALL@10', value: '98.5%', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'u', type: 'users', label: 'Query', sub: '"fix my car"', role: 'Semantic user intent.' },
        { id: 'e', type: 'server', label: 'Embedder', badge: '1536-dim', role: 'Encodes text to vector.' },
        { id: 'v', type: 'db', label: 'Vector DB', badge: 'HNSW ANN', role: 'Finds top-K nearest chunks.' },
        { id: 'l', type: 'worker', label: 'LLM / Ranker', badge: 'RAG', role: 'Generates grounded answer.' },
      ]),
      edges: [{ from: 'u', to: 'e' }, { from: 'e', to: 'v', kind: 'health', active: true, label: 'Cosine ANN' }, { from: 'v', to: 'l', label: 'Top-K' }],
    }
  ),
];
