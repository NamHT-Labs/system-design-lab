export const COMPARISON_TABLES = [
  {
    title: 'Caching Strategies',
    cols: ['Strategy', 'How It Works', 'Pros', 'Trade-offs'],
    rows: [
      ['Cache-Aside (Lazy)', 'App reads Cache → on Miss reads DB → writes result back to Cache', 'Only caches data that is actually read; resilient to cache failures', 'Initial read is slower (cold miss); risk of stale data without invalidation'],
      ['Write-Through', 'App writes synchronously to both Cache and DB together', 'Cache is always fresh (strong consistency)', 'Higher write latency (two writes); caches data that may never be read'],
      ['Write-Back (Behind)', 'App writes to Cache and returns immediately; flushes to DB asynchronously', 'Very high write throughput; coalesces multiple writes', 'Risk of data loss if Cache crashes before flushing to DB'],
      ['Read-Through', 'Cache automatically loads missing keys from DB on behalf of the App', 'Cleaner application code; decouples read-loading logic', 'Requires cache provider support for loader plugins'],
    ],
  },
  {
    title: 'SQL vs NoSQL (Choosing a Database)',
    cols: ['Criterion', 'SQL (PostgreSQL, MySQL)', 'NoSQL (MongoDB, Cassandra, DynamoDB)'],
    rows: [
      ['Data Model', 'Relational tables, strict schema, powerful JOINs', 'Document, Key-Value, Wide-Column, Graph — flexible schema'],
      ['Transactions (ACID)', 'Full multi-table ACID transactions', 'Favors BASE / Eventual Consistency (some offer limited ACID)'],
      ['Scaling', 'Strong vertical scaling; horizontal sharding is harder', 'Built for horizontal scaling (automatic partitioning/sharding)'],
      ['Best Fit', 'Payments, orders, inventory, complex relationships', 'Social feeds, logs/metrics, product catalogs, sessions, IoT'],
    ],
  },
  {
    title: 'Load Balancing Algorithms',
    cols: ['Algorithm', 'Distribution Rule', 'Best Fit When'],
    rows: [
      ['Round Robin', 'Cycles evenly through Server A → B → C', 'Homogeneous servers with lightweight, uniform requests'],
      ['Least Connections', 'Picks the server with the fewest active connections', 'Mixed light/heavy workloads (report exports, WebSockets)'],
      ['Consistent Hashing', 'Hashes a key (User ID / URL) onto a hash ring', 'Stateful services and distributed caches needing high hit ratios'],
      ['Weighted Round Robin', 'Distributes traffic proportionally to hardware capacity', 'Heterogeneous server fleets with mixed CPU/RAM specs'],
    ],
  },
  {
    title: 'Latency Numbers Every Engineer Should Know',
    cols: ['Operation', 'Approx. Latency', 'Design Implication'],
    rows: [
      ['RAM / L1-L2 Cache Read', '1 ns – 100 ns', 'Fastest tier; foundation of Redis / Memcached'],
      ['Random SSD Read', '~100 µs (0.1 ms)', '~100x faster than spinning HDDs'],
      ['Same-Datacenter Round Trip', '~0.5 ms', 'Baseline cost of internal microservice RPC calls'],
      ['In-Memory Redis Read', '1 – 3 ms', '10–30x faster than complex database queries'],
      ['Indexed SQL Query', '5 – 30 ms', 'Missing an index (full table scan) can spike to seconds'],
      ['Cross-Continent Round Trip (US ↔ EU/Asia)', '100 – 200 ms', 'Why CDNs and multi-region replicas are essential'],
    ],
  },
];
