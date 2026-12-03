import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makeLesson(base, step) {
  return defineLesson({ ...base, steps: Array.isArray(step) ? step : [step] });
}

export const dsBigDataLessons = [
  // ======================== MODULE 15: DATA STRUCTURES FOR SCALE ========================
  makeLesson(
    {
      id: 'geohash', moduleIndex: 15, title: 'Geohash',
      subtitle: 'Encode 2D (latitude, longitude) coordinates into 1D base32 prefixes for fast proximity queries.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['geohash', 'spatial', 'uber', 'nearby'],
      learnGoals: ['Understand how interleaving lat/lng bits maps 2D grid cells into sortable 1D prefix strings', 'Query the current cell PLUS all 8 neighboring cells to avoid boundary edge bugs', 'Use Redis GEO (`GEORADIUS`) backed by Geohash sorted sets for nearby drivers/places'],
      exercise: 'Two coffee shops sit 50 meters apart on opposite sides of a Geohash cell border. Why must you query 9 cells (center + 8 neighbors)?',
      quiz: [{ question: 'Why must a Geohash proximity search query the target cell AND its 8 surrounding neighbor cells?', options: ['To make the query slower', 'Two physically adjacent points can lie on opposite sides of a grid boundary with completely different Geohash prefixes', 'Geohash only supports 8 users', 'Because latitudes are negative'], answer: 1, explain: 'Checking all 9 cells guarantees no nearby points are missed across cell borders.' }],
    },
    {
      short: '9-Cell Geohash', stage: 'SOLUTION', title: 'Encode (lat, lng) → Prefix lookup across 9 neighbor cells',
      body: 'Coordinates convert to a base32 string (e.g., `9q8yy`). Querying `9q8yy` plus its 8 neighbors in Redis GEO returns nearby drivers in < 2 ms without scanning the globe.',
      callout: { type: 'insight', title: 'FIXED GRID LIMIT', text: 'Geohash precision is fixed globally — for wildly uneven density (Manhattan vs desert), QuadTrees or H3 adapt better.' },
      changes: [{ kind: 'add', text: 'Geohash 1D Prefix + 8-Neighbor Redis GEO Lookup' }],
      metrics: [{ label: 'LOOKUP', value: '< 2 ms', level: 'good' }, { label: 'CELLS', value: '1 + 8 Neighbors', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Rider', sub: 'geohash: 9q8yy', role: 'Requests cars within 2 km.' },
        { id: 's', type: 'server', label: 'Geo Service', badge: '9 Cells', role: 'Computes center + 8 neighbors.' },
        { id: 'c', type: 'cache', label: 'Redis GEO', badge: 'Sorted Set', role: 'Returns nearby drivers fast.' },
      ]),
      edges: [{ from: 'u', to: 's', label: 'Nearby?' }, { from: 's', to: 'c', kind: 'health', active: true, label: 'GEORADIUS' }],
    }
  ),

  makeLesson(
    {
      id: 'quad-tree', moduleIndex: 15, title: 'Quad Trees',
      subtitle: 'Recursively split dense map regions into 4 quadrants so city centers and rural areas balance evenly.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['quadtree', 'spatial', 'yelp'],
      learnGoals: ['Subdivide any leaf node into 4 quadrants (NW, NE, SW, SE) once it exceeds max points (e.g., 100 places)', 'Achieve adaptive resolution: tiny cells in Manhattan, huge cells in rural areas', 'Use QuadTrees for read-heavy static POIs (Yelp, Google Maps places)'],
      exercise: 'Why is a QuadTree ideal for Yelp restaurants (rarely move) but harder to update for Uber drivers moving every 3 seconds?',
      quiz: [{ question: 'What advantage does a QuadTree have over a fixed-precision Geohash grid?', options: ['It needs no coordinates', 'Adaptive resolution: it subdivides dense urban areas deeply while keeping sparse regions as large cells, balancing leaf sizes', 'It never needs RAM', 'It eliminates 2D geometry'], answer: 1, explain: 'Each leaf stays bounded (e.g., ≤ 100 POIs), making radius searches predictable in both Tokyo and Alaska.' }],
    },
    {
      short: 'Adaptive 4-Split', stage: 'CONCEPT', title: 'Dynamic 4-way subdivision adapts to population density',
      body: 'Start with 1 root rectangle covering the world. Whenever a quadrant holds > 100 restaurants, split it into 4 children. Searches walk down O(log N) in RAM.',
      callout: { type: 'tip', title: 'MEMORY FOOTPRINT', text: '500 million POIs fit comfortably in ~15–20 GB of RAM across a small cluster of QuadTree servers.' },
      changes: [{ kind: 'add', text: 'In-Memory Adaptive QuadTree (Max 100 POIs/Leaf)' }],
      metrics: [{ label: 'SEARCH', value: 'O(log N)', level: 'good' }, { label: 'DENSITY', value: 'Adaptive', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'r', type: 'server', label: 'Root Quad', badge: 'World Box', role: 'Splits dense zones into 4.' },
        { id: 'q1', type: 'cache', label: 'NW (Rural)', badge: '12 POIs', role: 'Large leaf cell.' },
        { id: 'q2', type: 'cache', label: 'NE (City)', badge: 'Sub-Split x4', role: 'Deeply subdivided.' },
        { id: 'q3', type: 'cache', label: 'SW / SE', badge: '45 POIs', role: 'Balanced leaves.' },
      ]),
      edges: [{ from: 'r', to: 'q1' }, { from: 'r', to: 'q2', kind: 'health', active: true }, { from: 'r', to: 'q3' }],
    }
  ),

  makeLesson(
    {
      id: 'r-trees', moduleIndex: 15, title: 'R-Trees',
      subtitle: 'Bounding-box spatial trees powering PostGIS for polygons, geofences, and delivery zones.',
      duration: '7 min', difficulty: 'Advanced', tags: ['r-tree', 'postgis', 'geofencing'],
      learnGoals: ['Index not just points, but 2D polygons & rectangles using Minimum Bounding Rectangles (MBRs)', 'Power "is this driver inside this city/airport geofence?" queries in PostgreSQL PostGIS', 'Understand R-Tree balance similar to B-Trees on disk'],
      exercise: 'How does DoorDash check which restaurant delivery-zone polygons contain a customer’s address in milliseconds?',
      quiz: [{ question: 'What makes R-Trees uniquely suited for PostGIS geofencing compared to simple point hashes?', options: ['They only index 1D strings', 'R-Trees index arbitrary 2D bounding rectangles and polygons, answering containment and intersection queries fast', 'They skip disk storage', 'They work only on squares'], answer: 1, explain: 'R-Trees group nearby Minimum Bounding Rectangles hierarchically for fast polygon containment queries.' }],
    },
    {
      short: 'MBR Polygons', stage: 'CONCEPT', title: 'Hierarchical Minimum Bounding Rectangles for geofences',
      body: 'PostGIS builds a balanced R-Tree (GiST) over delivery-zone polygons. A point-in-polygon check prunes non-overlapping bounding boxes immediately and tests exact geometry on only 1–2 candidates.',
      callout: { type: 'insight', title: 'POSTGIS GIST', text: 'Adding `CREATE INDEX USING GIST (geom)` in PostgreSQL PostGIS gives you production-grade R-Tree spatial queries.' },
      changes: [{ kind: 'add', text: 'PostGIS R-Tree (GiST) Polygon Index' }],
      metrics: [{ label: 'SHAPES', value: 'Polygons + Pts', level: 'good' }, { label: 'QUERY', value: '3 ms', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Address Pt', sub: '(lat, lng)', role: 'Delivery coordinate.' },
        { id: 'r', type: 'db', label: 'PostGIS\nR-Tree', badge: 'GiST MBR', role: 'Prunes bounding boxes.' },
        { id: 'z', type: 'server', label: 'Matched Zone', badge: 'Downtown', role: 'Exact polygon containment.' },
      ]),
      edges: [{ from: 'u', to: 'r', label: 'ST_Contains' }, { from: 'r', to: 'z', kind: 'health', active: true }],
    }
  ),

  makeLesson(
    {
      id: 's2-h3', moduleIndex: 15, title: 'S2 and H3 Spatial Indexing',
      subtitle: 'Google S2 (spherical squares) and Uber H3 (hexagons) for surge pricing and global ride matching.',
      duration: '8 min', difficulty: 'Advanced', tags: ['h3', 's2', 'hexagons', 'uber'],
      learnGoals: ['Understand why Uber invented H3 Hexagons: all 6 neighbors sit at the EXACT same center-to-center distance (unlike squares with diagonal corners!)', 'Understand Google S2 Hilbert-curve spherical cells avoiding Earth pole distortion', 'Apply H3 resolutions (0–15) to real-time surge pricing and driver supply heatmaps'],
      exercise: 'Why do hexagons (Uber H3) eliminate the corner-distance distortion problem that square grids (Geohash/QuadTree) suffer from?',
      quiz: [{ question: 'Why does Uber H3 tile the Earth with HEXAGONS instead of squares?', options: ['Hexagons are easier to draw in CSS', 'Every hexagon has 6 equidistant neighbors with zero corner-only diagonal artifacts, making radius rings and surge heatmaps uniform', 'Squares cannot tile a plane', 'Hexagons need no latitude'], answer: 1, explain: 'Equal neighbor distances simplify k-ring smoothing, driver matching, and supply-demand surge pricing.' }],
    },
    {
      short: 'H3 Hex Grid', stage: 'SOLUTION', title: 'Uniform 6-neighbor hexagons power Uber matching & surge',
      body: 'Uber H3 maps every driver and rider to a 64-bit hexagon ID at resolution 9 (~0.1 km²). Querying a k-ring of equidistant hexagons computes live supply/demand surge and matches drivers cleanly.',
      callout: { type: 'tip', title: 'S2 VS H3', text: 'Pick Google S2 for exact hierarchical containment (child squares fit 100% inside parent). Pick Uber H3 for smooth proximity rings and heatmaps.' },
      changes: [{ kind: 'add', text: 'Uber H3 Hexagonal k-Ring Spatial Index' }],
      metrics: [{ label: 'NEIGHBORS', value: '6 Equidistant', level: 'good' }, { label: 'ID SIZE', value: '64-bit int', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Riders & Cars', sub: 'H3 Res 9', role: '64-bit hex cell IDs.' },
        { id: 'h', type: 'cache', label: 'H3 k-Ring\nIndex', badge: '6 Equidist.', role: 'Uniform neighbor rings.' },
        { id: 's', type: 'server', label: 'Dispatch &\nSurge Engine', badge: 'Live Match', role: 'Matches driver + surge price.' },
      ]),
      edges: [{ from: 'u', to: 'h', kind: 'health' }, { from: 'h', to: 's', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'bloom-filters', moduleIndex: 15, title: 'Bloom Filters',
      subtitle: 'Probabilistic bit arrays that prove "definitely NOT present" in < 1 ms using ~10 bits per key.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['bloom filter', 'probabilistic', 'lsm'],
      learnGoals: ['Trace k hash functions setting bits in an m-bit array', 'Guarantee 0% False Negatives with a small tunable False Positive rate (~1%)', 'Apply Bloom Filters to username checks, web crawlers (seen URLs), and LSM SSTable read acceleration'],
      exercise: 'How much RAM does a Bloom Filter need for 100 million URLs at ~1% false-positive rate (~10 bits/item)?',
      quiz: [{ question: 'Why can you NOT delete an element from a standard Bloom Filter?', options: ['Bits are read-only', 'Clearing a bit to 0 could accidentally erase bits shared by other keys, introducing forbidden False Negatives', 'Hash functions are irreversible', 'It deletes the whole array'], answer: 1, explain: 'Use a Counting Bloom Filter or Cuckoo Filter if you need deletions.' }],
    },
    {
      short: 'Bit Array Gate', stage: 'SOLUTION', title: 'Block 99% of empty lookups in RAM before hitting disk',
      body: 'Checking username availability or LSM SSTables hits an in-memory Bloom Filter first (< 1 ms). Any 0 bit proves 100% absence; only positives fall through to the DB for exact verification.',
      callout: { type: 'insight', title: '10 BITS PER KEY', text: '100 million keys take just ~120 MB in a 1% FP Bloom Filter vs ~6 GB in a HashSet!' },
      changes: [{ kind: 'add', text: 'In-Memory Bloom Filter Shielding DB Lookups' }],
      metrics: [{ label: 'FALSE NEG', value: '0%', level: 'good' }, { label: 'RAM / KEY', value: '~10 bits', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'API Server', badge: 'Exists?', role: 'Checks username/URL.' },
        { id: 'bf', type: 'cache', label: 'Bloom Filter', badge: 'Bit Array', role: 'Rejects absent keys in <1ms.' },
        { id: 'd', type: 'db', label: 'Database', badge: 'Verify Pos.', role: 'Confirms "maybe" hits only.' },
      ]),
      edges: [{ from: 's', to: 'bf', active: true, label: 'k hashes' }, { from: 'bf', to: 'd', kind: 'health', label: 'Maybe' }],
    }
  ),

  makeLesson(
    {
      id: 'cuckoo-filter', moduleIndex: 15, title: 'Cuckoo Filters',
      subtitle: 'Space-efficient membership filters that improve on Bloom Filters by supporting dynamic deletion.',
      duration: '7 min', difficulty: 'Advanced', tags: ['cuckoo filter', 'probabilistic', 'deletion'],
      learnGoals: ['Understand how Cuckoo Filters store short fingerprints in a 2-bucket cuckoo hash table', 'Support O(1) insert, lookup, AND deletion without rebuilding the entire filter', 'Know when Cuckoo beats Bloom: high deletion churn & target false-positive rates < 3%'],
      exercise: 'A revoked-token blocklist constantly adds AND expires tokens every minute. Why is a Cuckoo Filter better than a standard Bloom Filter here?',
      quiz: [{ question: 'What key capability does a Cuckoo Filter support that a standard Bloom Filter does NOT?', options: ['0% false positives', 'Safe dynamic deletion of existing items by removing their stored fingerprint from one of two candidate buckets', 'Range scans', 'Sorting'], answer: 1, explain: 'Storing compact fingerprints in 2 candidate buckets enables deletion while staying even smaller than Bloom Filters at < 3% FP.' }],
    },
    {
      short: 'Cuckoo Buckets', stage: 'SOLUTION', title: 'Fingerprint buckets enable O(1) lookup and deletion',
      body: 'Each key hashes to 2 candidate buckets and stores a tiny fingerprint. On collision, an existing fingerprint "kicks out" to its alternate bucket. Deleting simply removes the matching fingerprint.',
      callout: { type: 'tip', title: 'REDISBLOOM', text: 'Redis Stack ships both Bloom (`BF.*`) and Cuckoo (`CF.*`) filter modules out of the box.' },
      changes: [{ kind: 'add', text: 'Cuckoo Filter with O(1) Insert, Lookup & Delete' }],
      metrics: [{ label: 'DELETION', value: 'Supported', level: 'good' }, { label: 'LOOKUP', value: '2 Buckets', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Auth Gate', badge: 'Check/Expire', role: 'Adds & deletes tokens.' },
        { id: 'cf', type: 'cache', label: 'Cuckoo Filter', badge: '2-Bucket FP', role: 'Compact fingerprint table.' },
        { id: 'd', type: 'db', label: 'Token Store', badge: 'Fallback', role: 'Verified on match.' },
      ]),
      edges: [{ from: 's', to: 'cf', kind: 'health', active: true }, { from: 'cf', to: 'd', dim: true }],
    }
  ),

  makeLesson(
    {
      id: 'skip-lists', moduleIndex: 15, title: 'Skip Lists',
      subtitle: 'Probabilistic multi-level linked lists powering Redis Sorted Sets (leaderboards) and MemTables.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['skip list', 'redis zset', 'leaderboard'],
      learnGoals: ['Understand how stacked express lanes give O(log N) search, insert, and range queries', 'Appreciate why Redis ZSETs and LevelDB/RocksDB MemTables prefer Skip Lists over Red-Black Trees (simpler, lock-free concurrency friendly)', 'Build real-time gaming leaderboards with `ZADD` and `ZREVRANGE`'],
      exercise: 'How does a Redis Sorted Set (`ZSET`) support BOTH O(1) score lookup by `user_id` AND O(log N) top-100 rank queries?',
      quiz: [{ question: 'Why did Redis choose Skip Lists over Red-Black Trees for Sorted Sets (`ZSET`)?', options: ['Red-Black Trees are O(N)', 'Skip Lists offer O(log N) operations, super fast sequential range queries (`ZRANGE`), and much simpler lock-friendly implementation', 'Skip Lists use zero pointers', 'Red-Black Trees cannot store floats'], answer: 1, explain: 'Skip Lists combine a HashMap (member → score) with a Skip List (score → ordered members) for blazing leaderboards.' }],
    },
    {
      short: 'Express Lanes', stage: 'CONCEPT', title: 'Multi-level express lanes deliver O(log N) sorted ranges',
      body: 'Higher levels skip over half the nodes at each step like express train stations, dropping down to the base linked list for exact matches and O(K) sequential range scans.',
      callout: { type: 'insight', title: 'REDIS LEADERBOARDS', text: 'Redis ZSETs handle millions of players with instant `ZREVRANK` and `ZREVRANGE 0 99` powered by Skip Lists.' },
      changes: [{ kind: 'add', text: 'Redis ZSET (HashMap + Skip List) Leaderboard' }],
      metrics: [{ label: 'RANK / INSERT', value: 'O(log N)', level: 'good' }, { label: 'TOP-K SCAN', value: 'O(K)', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 's', type: 'server', label: 'Game API', badge: 'ZADD / TOP 10', role: 'Updates player scores.' },
        { id: 'sl', type: 'cache', label: 'Skip List\nExpress Lanes', badge: 'O(log N)', role: 'Multi-level sorted index.' },
        { id: 'l', type: 'monitor', label: 'Leaderboard', badge: 'Real-Time', role: 'Instant Top-100 & rank.' },
      ]),
      edges: [{ from: 's', to: 'sl', active: true }, { from: 'sl', to: 'l', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'count-min-sketch', moduleIndex: 15, title: 'Count-Min Sketch',
      subtitle: 'Estimate heavy-hitter frequencies (trending hashtags, DDoS IPs) in fixed kilobytes of RAM.',
      duration: '7 min', difficulty: 'Advanced', tags: ['count-min sketch', 'heavy hitters', 'streaming'],
      learnGoals: ['Hash every incoming item across d rows × w columns of counters and take `min()` across rows on query', 'Guarantee it NEVER underestimates frequency (overestimates slightly due to hash collisions)', 'Combine Count-Min Sketch + Min-Heap to track real-time Top-K trending topics'],
      exercise: 'You want the Top 100 trending hashtags across 100,000 tweets/second without storing a giant HashMap of every unique hashtag ever tweeted. How does Count-Min Sketch help?',
      quiz: [{ question: 'Why does Count-Min Sketch return the MINIMUM of its d hashed row counters on a frequency query?', options: ['To underestimate counts', 'Hash collisions can only inflate counters upward, so the minimum across independent hash rows is the tightest, least-noisy upper bound', 'To save 1 CPU cycle', 'To delete items'], answer: 1, explain: 'Taking `min()` filters out hash-collision noise while guaranteeing the estimate is always ≥ the true count.' }],
    },
    {
      short: 'Top-K Sketch', stage: 'SOLUTION', title: 'Fixed-memory d×w counter grid tracks real-time Top-K',
      body: 'Every tweet hashtag increments d hashed cells in a tiny 2D matrix. Taking `min()` across rows estimates frequency in O(1) space — feeding a tiny Top-100 Min-Heap.',
      callout: { type: 'insight', title: 'HEAVY HITTERS', text: 'Used in network routers for DDoS IP detection and social platforms for real-time Trending Topics.' },
      changes: [{ kind: 'add', text: 'Count-Min Sketch (Fixed KB) + Top-K Heap' }],
      metrics: [{ label: 'MEMORY', value: 'Fixed ~64 KB', level: 'good' }, { label: 'UNDERCOUNT', value: 'Never (0%)', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'st', type: 'stream', label: 'Event Stream', badge: '100k/s', role: 'Live hashtags / IPs.' },
        { id: 'cm', type: 'cache', label: 'Count-Min\nSketch', badge: 'd × w Grid', role: 'O(1) frequency estimate.' },
        { id: 'h', type: 'monitor', label: 'Top-K Heap', badge: 'Trending', role: 'Real-time Top 100.' },
      ]),
      edges: [{ from: 'st', to: 'cm', kind: 'heavy', active: true }, { from: 'cm', to: 'h', kind: 'health', label: 'min()' }],
    }
  ),

  makeLesson(
    {
      id: 'hyperloglog', moduleIndex: 15, title: 'HyperLogLog',
      subtitle: 'Count billions of unique visitors (`COUNT DISTINCT`) in just 12 KB of RAM with 0.81% error.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['hyperloglog', 'cardinality', 'redis pfadd'],
      learnGoals: ['Understand the intuition: observing a long run of leading zeros in hashed IDs estimates cardinality', 'Merge HyperLogLogs across hours/days/regions via element-wise `max()` (`PFMERGE`)', 'Count unique viewers on millions of YouTube videos in kilobytes instead of terabytes'],
      exercise: 'You have 10 million videos and want to show unique viewer counts per video. Compare RAM needed for HashSets vs Redis HyperLogLog (`PFADD`).',
      quiz: [{ question: 'How much memory does a single Redis HyperLogLog (`PFADD` / `PFCOUNT`) consume even when counting 1 billion unique users?', options: ['16 GB', '1 GB', 'At most 12 KB (fixed size, ~0.81% standard error)', '100 MB'], answer: 2, explain: 'HyperLogLog uses 16,384 tiny 6-bit registers (~12 KB total) regardless of whether you count 10,000 or 10 billion unique items!' }],
    },
    {
      short: '12 KB Unique', stage: 'SOLUTION', title: 'Estimate billions of distinct users in 12 KB RAM',
      body: 'Hash each `user_id` into one of 16,384 buckets and record only the max leading zeros seen. `PFCOUNT` estimates exact unique reach within 0.81%, and `PFMERGE` unions daily counters effortlessly.',
      callout: { type: 'tip', title: 'MERGEABLE ROLLUPS', text: 'Store one 12 KB HLL per hour; merge 24 hourly HLLs (`PFMERGE`) to get exact 24-hour unique visitors without double-counting!' },
      changes: [{ kind: 'add', text: 'Redis HyperLogLog (`PFADD` / `PFMERGE`) — 12 KB' }],
      metrics: [{ label: 'MEMORY', value: '12 KB Fixed', level: 'good' }, { label: 'STD ERROR', value: '~0.81%', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'st', type: 'stream', label: '1B Views', badge: 'user_id', role: 'Massive distinct stream.' },
        { id: 'hl', type: 'cache', label: 'HyperLogLog', badge: '12 KB RAM', role: '16,384 6-bit registers.' },
        { id: 'm', type: 'monitor', label: 'Unique Reach', badge: '±0.81%', role: 'Instant PFCOUNT & PFMERGE.' },
      ]),
      edges: [{ from: 'st', to: 'hl', kind: 'heavy', active: true }, { from: 'hl', to: 'm', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'merkle-trees', moduleIndex: 15, title: 'Merkle Trees',
      subtitle: 'Hash trees that pinpoint exact divergent keys between multi-terabyte replicas in O(log N) hops.',
      duration: '8 min', difficulty: 'Advanced', tags: ['merkle tree', 'anti-entropy', 'cassandra', 'git'],
      learnGoals: ['Build bottom-up hash trees where every parent hashes its children up to one Root Hash', 'Compare two 10 TB replicas by exchanging just the 32-byte Root Hash first, then descending only mismatched branches', 'See Merkle Trees in Cassandra Anti-Entropy Repair, DynamoDB, Git commits, and BitTorrent'],
      exercise: 'Replica A and Replica B each hold 10 million keys, and only 1 key differs. How does a Merkle Tree find that 1 key without transferring 10 million rows?',
      quiz: [{ question: 'How do Cassandra and Dynamo use Merkle Trees during Anti-Entropy replica repair?', options: ['To encrypt passwords', 'Two replicas compare Root Hashes; if they match, 0 data transfers. If they differ, they walk down only the mismatched subtree to sync just the differing keys', 'To sort SQL tables', 'To balance HTTP traffic'], answer: 1, explain: 'Merkle Trees slash cross-datacenter repair bandwidth from terabytes down to a few kilobytes.' }],
    },
    {
      short: 'Diff Subtrees', stage: 'SOLUTION', title: 'Compare 32-byte Root Hash → Sync only mismatched leaf',
      body: 'Replica A and B compare Root Hashes. Only the right branch differs, so they drill straight down O(log N) levels and repair the single stale key without scanning the rest of the database.',
      callout: { type: 'insight', title: 'ANTI-ENTROPY REPAIR', text: 'Merkle Trees also power Git’s object graph and tamper-proof blockchains.' },
      changes: [{ kind: 'add', text: 'Merkle Tree Anti-Entropy Diff (O(log N) Bandwidth)' }],
      metrics: [{ label: 'MATCH CHECK', value: '32 Bytes', level: 'good' }, { label: 'DIFF FIND', value: 'O(log N)', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'a', type: 'db', label: 'Replica A', badge: 'Root: 8f3a', role: 'Computes hash tree.' },
        { id: 'b', type: 'db', label: 'Replica B', badge: 'Root: 9c1b', status: 'warn', role: '1 key diverged.' },
        { id: 's', type: 'worker', label: 'Anti-Entropy\nRepair', badge: 'Sync 1 Key', role: 'Transfers only mismatched leaf.' },
      ]),
      edges: [{ from: 'a', to: 's', label: 'Tree Diff' }, { from: 'b', to: 's', kind: 'health', active: true, label: 'Repair Leaf' }],
    }
  ),

  makeLesson(
    {
      id: 'minhash', moduleIndex: 15, title: 'MinHash & Locality-Sensitive Hashing',
      subtitle: 'Detect near-duplicate web pages, documents, and images across billions of items in sub-linear time.',
      duration: '7 min', difficulty: 'Advanced', tags: ['minhash', 'lsh', 'deduplication'],
      learnGoals: ['Estimate Jaccard Similarity between two documents using compact MinHash signatures', 'Use Locality-Sensitive Hashing (LSH) bands to bucket similar items together instead of O(N²) pairwise comparison', 'Apply to web-crawler deduplication, plagiarism checks, and near-duplicate news clustering'],
      exercise: 'Comparing 10 million web pages pairwise takes 5 × 10¹³ comparisons. How does MinHash + LSH find near-duplicates in linear time?',
      quiz: [{ question: 'What is the key trick behind Locality-Sensitive Hashing (LSH)?', options: ['Scattering similar items as far apart as possible', 'Unlike cryptographic hashes, LSH is designed so SIMILAR items collide into the same bucket with high probability, avoiding O(N²) comparisons', 'Sorting alphabetically', 'Compressing PNGs'], answer: 1, explain: 'LSH hashes MinHash signature bands so only likely near-duplicate candidates ever get compared.' }],
    },
    {
      short: 'MinHash + LSH', stage: 'CONCEPT', title: 'Shingle → MinHash Signature → LSH Candidate Buckets',
      body: 'Break pages into word shingles, compress each to a 128-integer MinHash signature, and hash bands into LSH buckets. Near-duplicate pages collide in the same bucket for instant deduplication.',
      callout: { type: 'insight', title: 'CRAWLER DEDUP', text: 'Search engines use MinHash + LSH to skip indexing billions of near-duplicate mirror pages.' },
      changes: [{ kind: 'add', text: 'Shingling → MinHash → LSH Band Bucketing' }],
      metrics: [{ label: 'COMPLEXITY', value: 'O(N) vs O(N²)', level: 'good' }, { label: 'METRIC', value: 'Jaccard Sim.', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'd', type: 'storage', label: '10M Pages', badge: 'Shingles', role: 'Raw crawled documents.' },
        { id: 'm', type: 'server', label: 'MinHash +\nLSH Bands', badge: '128 Sigs', role: 'Buckets similar pages.' },
        { id: 'o', type: 'db', label: 'Clean Index', badge: 'Deduplicated', role: 'Drops near-duplicates.' },
      ]),
      edges: [{ from: 'd', to: 'm' }, { from: 'm', to: 'o', kind: 'health', active: true }],
    }
  ),

  // ======================== MODULE 16: BIG DATA PROCESSING ========================
  makeLesson(
    {
      id: 'batch-vs-stream-processing', moduleIndex: 16, title: 'Batch vs Stream Processing',
      subtitle: 'Bounded high-throughput scheduled jobs (billing, BI) vs unbounded sub-second event streams (fraud, alerts).',
      duration: '8 min', difficulty: 'Beginner', tags: ['batch', 'stream', 'analytics'],
      learnGoals: ['Contrast Batch (bounded datasets, high throughput, minutes–hours latency) vs Stream (unbounded events, ms–sec latency)', 'Handle Event Time vs Processing Time and Watermarks for late-arriving stream events', 'Match each workload: Fraud Detection → Stream; Monthly Invoices → Batch'],
      exercise: 'Why can a mobile app offline for 10 minutes deliver events out of order, and how do Watermarks handle late events in stream windows?',
      quiz: [{ question: 'Which workload is the BEST match for Stream Processing over Batch Processing?', options: ['End-of-quarter tax filings', 'Real-time credit card fraud detection requiring alerts in under 500 ms', 'Annual employee payroll summaries', 'Nightly cold backups'], answer: 1, explain: 'Stream processing reacts continuously to unbounded events in milliseconds; batch excels at scheduled bulk computation.' }],
    },
    {
      short: 'Batch vs Stream', stage: 'CONCEPT', title: 'Real-time Stream alerts + Scheduled Batch accuracy',
      body: 'Kafka feeds both paths: Flink processes unbounded events in < 1s for live fraud detection, while Spark runs nightly batch jobs over bounded S3 partitions for exact accounting.',
      callout: { type: 'insight', title: 'EVENT TIME > PROCESSING TIME', text: 'Always window stream aggregates by when the event ACTUALLY happened (Event Time), using Watermarks to tolerate late mobile packets.' },
      changes: [{ kind: 'add', text: 'Stream Path (<1s) + Batch Path (Nightly Exact)' }],
      metrics: [{ label: 'STREAM', value: '< 500 ms', level: 'good' }, { label: 'BATCH', value: 'High Throughput', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'k', type: 'stream', label: 'Kafka Events', badge: 'Unbounded', role: 'Live click/order stream.' },
        { id: 'r', type: 'lb', label: 'Ingest', badge: 'Dual Sink', role: 'Feeds real-time & lake.' },
        { id: 'st', type: 'worker', label: 'Flink Stream', badge: '< 500 ms', role: 'Live fraud & alerts.' },
        { id: 'ba', type: 'storage', label: 'Spark Batch', badge: 'Nightly', role: 'Exact billing rollups.' },
      ]),
      edges: [{ from: 'k', to: 'r' }, { from: 'r', to: 'st', kind: 'health', active: true }, { from: 'r', to: 'ba' }],
    }
  ),

  makeLesson(
    {
      id: 'change-data-capture-cdc', moduleIndex: 16, title: 'Change Data Capture (CDC)',
      subtitle: 'Stream every committed DB insert/update/delete from the WAL without slowing OLTP queries.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['cdc', 'debezium', 'wal', 'kafka'],
      learnGoals: ['Replace fragile polling (`WHERE updated_at > last`) with log-based CDC (Debezium)', 'Capture deletes and exact commit order directly from PostgreSQL WAL / MySQL Binlog', 'Feed Search Indexes, Caches, and Data Warehouses from one unified CDC stream'],
      exercise: 'Why does polling `WHERE updated_at > last_run` miss hard `DELETE` statements and miss rapid double-updates, while log-based CDC captures everything?',
      quiz: [{ question: 'How does log-based CDC (like Debezium) capture changes with near-zero impact on primary OLTP performance?', options: ['By locking every table every second', 'By tailing the database’s existing append-only transaction log (WAL/Binlog) asynchronously', 'By running full table diffs', 'By intercepting browser traffic'], answer: 1, explain: 'The DB already writes WAL/binlog for durability; CDC simply reads it sequentially.' }],
    },
    {
      short: 'WAL → Kafka', stage: 'SOLUTION', title: 'Debezium tails DB WAL into Search, Cache & Warehouse',
      body: 'Every committed transaction in Orders DB streams out of the WAL via Debezium into Kafka — automatically syncing Elasticsearch, invalidating Redis, and feeding Analytics with ~0 OLTP overhead.',
      callout: { type: 'tip', title: 'SINGLE SOURCE OF TRUTH', text: 'CDC turns your relational database into a reliable event stream without dual-write bugs in app code.' },
      changes: [{ kind: 'add', text: 'PostgreSQL WAL → Debezium CDC → Kafka' }],
      metrics: [{ label: 'OLTP IMPACT', value: '~0%', level: 'good' }, { label: 'CAPTURES', value: 'INS/UPD/DEL', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'd', type: 'db', label: 'Orders DB', badge: 'OLTP WAL', role: 'Commits customer writes.' },
        { id: 'c', type: 'stream', label: 'Debezium\nCDC', badge: 'Log Tail', role: 'Reads WAL sequentially.' },
        { id: 'k', type: 'queue', label: 'Kafka', badge: 'Topics', role: 'Distributes row events.' },
        { id: 's', type: 'storage', label: 'Search /\nWarehouse', badge: 'Synced', role: 'Always fresh downstream.' },
      ]),
      edges: [{ from: 'd', to: 'c', kind: 'health' }, { from: 'c', to: 'k', active: true }, { from: 'k', to: 's' }],
    }
  ),

  makeLesson(
    {
      id: 'mapreduce', moduleIndex: 16, title: 'MapReduce',
      subtitle: 'The classic divide-and-conquer batch model: Map in parallel → Shuffle by Key → Reduce.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['mapreduce', 'hadoop', 'spark', 'shuffle'],
      learnGoals: ['Trace Map (parallel key-value emission) → Shuffle & Sort (group by key across network) → Reduce (aggregate)', 'Understand Data Locality: move computation to the data nodes instead of shipping petabytes over the network', 'Know why Apache Spark superseded Hadoop MapReduce (in-memory DAGs vs writing every stage to disk)'],
      exercise: 'Why is the Shuffle phase almost always the slowest bottleneck in a MapReduce or Spark job?',
      quiz: [{ question: 'Why is Apache Spark dramatically faster than classic Hadoop MapReduce for iterative analytics?', options: ['Spark uses smaller files', 'Spark executes multi-stage DAGs in RAM instead of flushing intermediate results to HDFS disk after every Map and Reduce step', 'MapReduce cannot sort', 'Spark skips the Map phase'], answer: 1, explain: 'In-memory DAG execution avoids massive disk I/O between stages, yielding 10–100x speedups.' }],
    },
    {
      short: 'Map → Reduce', stage: 'CONCEPT', title: 'Parallel Map → Network Shuffle → Parallel Reduce',
      body: 'Input splits map in parallel on local nodes, shuffle across the network grouped by key (e.g., word or user_id), and reduce in parallel to emit final aggregated outputs to HDFS/S3.',
      callout: { type: 'insight', title: 'COMBINER OPTIMIZATION', text: 'Run a local Combiner (mini-Reduce) on each Mapper before shuffling to slash network transfer by 80%.' },
      changes: [{ kind: 'add', text: 'Map (Local) → Shuffle (By Key) → Reduce' }],
      metrics: [{ label: 'SCALE', value: 'Petabytes', level: 'good' }, { label: 'BOTTLENECK', value: 'Shuffle Net', level: 'warn' }],
      nodes: placeNodes('chain4', [
        { id: 'i', type: 'storage', label: 'HDFS Splits', badge: '100 TB', role: 'Partitioned input chunks.' },
        { id: 'm', type: 'worker', label: 'Mappers', badge: 'Parallel', role: 'Emit (key, val) locally.' },
        { id: 'sh', type: 'lb', label: 'Shuffle &\nSort', badge: 'Group Key', status: 'warn', role: 'Network-heavy phase.' },
        { id: 'r', type: 'worker', label: 'Reducers', badge: 'Aggregate', role: 'Write final results.' },
      ]),
      edges: [{ from: 'i', to: 'm' }, { from: 'm', to: 'sh', kind: 'heavy' }, { from: 'sh', to: 'r', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'etl-pipelines', moduleIndex: 16, title: 'ETL & ELT Pipelines',
      subtitle: 'Extract, Transform, Load — and why modern cloud warehouses flipped to ELT (dbt + Snowflake/BigQuery).',
      duration: '7 min', difficulty: 'Beginner', tags: ['etl', 'elt', 'dbt', 'airflow'],
      learnGoals: ['Contrast classic ETL (transform on separate cluster before loading) vs modern ELT (load raw into cheap cloud warehouse, transform via SQL/dbt)', 'Orchestrate DAG dependencies, retries, and backfills with Apache Airflow / Dagster', 'Design idempotent pipelines so re-running yesterday’s partition never duplicates rows'],
      exercise: 'If a daily ETL job crashes halfway through writing November 10th’s revenue table, how do you make re-running it idempotent?',
      quiz: [{ question: 'Why has ELT largely replaced traditional ETL in modern cloud analytics stacks?', options: ['SQL was deprecated', 'Cheap cloud object storage and elastic warehouses (BigQuery, Snowflake) let you load raw data first and iterate on SQL transformations anytime without losing raw history', 'ETL cannot read JSON', 'ELT needs no orchestration'], answer: 1, explain: 'Keeping raw immutable data in the warehouse lets analysts fix bugs or add new metrics retroactively via SQL/dbt.' }],
    },
    {
      short: 'Modern ELT', stage: 'SOLUTION', title: 'Load raw data first, transform idempotently in SQL (dbt)',
      body: 'Airflow extracts raw tables from OLTP/APIs straight into the Cloud Warehouse (Raw layer). dbt then runs version-controlled, tested SQL transformations into clean Bronze → Silver → Gold tables.',
      callout: { type: 'tip', title: 'IDEMPOTENT OVERWRITE', text: 'Write to a date-partitioned staging table and atomically swap/overwrite the target day partition so retries never create duplicates.' },
      changes: [{ kind: 'add', text: 'Extract & Load Raw → dbt SQL Transform (Bronze→Gold)' }],
      metrics: [{ label: 'RAW RETAINED', value: '100%', level: 'good' }, { label: 'IDEMPOTENT', value: 'Partition Swap', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 's', type: 'db', label: 'OLTP + APIs', badge: 'Sources', role: 'Operational data.' },
        { id: 'e', type: 'worker', label: 'Airflow /\nFivetran', badge: 'Extract+Load', role: 'Ingests raw immutable data.' },
        { id: 'w', type: 'storage', label: 'Cloud DW', badge: 'Raw→Gold', role: 'Snowflake / BigQuery.' },
        { id: 't', type: 'monitor', label: 'dbt Models', badge: 'SQL Tests', role: 'Clean BI & ML tables.' },
      ]),
      edges: [{ from: 's', to: 'e' }, { from: 'e', to: 'w', kind: 'health' }, { from: 'w', to: 't', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'data-lakes', moduleIndex: 16, title: 'Data Lakes',
      subtitle: 'Low-cost Object Storage (S3/GCS) holding raw structured, semi-structured, and unstructured data.',
      duration: '6 min', difficulty: 'Beginner', tags: ['data lake', 's3', 'parquet', 'schema-on-read'],
      learnGoals: ['Understand Schema-on-Read: store raw JSON, Parquet, logs, and images cheaply on S3', 'Use columnar Apache Parquet + Snappy compression to cut scan costs by 10x', 'Prevent a "Data Swamp" through cataloging, governance, and Medallion layers (Bronze/Silver/Gold)'],
      exercise: 'Why is storing analytics logs as Apache Parquet instead of raw JSON 10x cheaper and faster to query?',
      quiz: [{ question: 'What is a "Data Swamp", and how do teams prevent it?', options: ['A flooded datacenter', 'An ungoverned Data Lake full of undocumented, corrupted, schema-drifted files; prevented with catalogs, data quality tests, and Bronze/Silver/Gold tiers', 'A slow SQL index', 'A full Redis instance'], answer: 1, explain: 'Schema-on-read is flexible, so governance and validation pipelines are essential.' }],
    },
    {
      short: 'Medallion Lake', stage: 'CONCEPT', title: 'Object Storage Data Lake organized in Bronze → Silver → Gold',
      body: 'Raw events land in Bronze (immutable JSON/logs), clean deduplicated Parquet lives in Silver, and curated business aggregates sit in Gold for ML and BI engines.',
      callout: { type: 'insight', title: 'COLUMNAR PARQUET', text: 'Parquet stores data by column so `SELECT SUM(price)` reads ONLY the `price` column and skips 40 unused columns.' },
      changes: [{ kind: 'add', text: 'S3 Data Lake with Parquet + Medallion Layers' }],
      metrics: [{ label: 'COST', value: '$0.02/GB', level: 'good' }, { label: 'FORMAT', value: 'Parquet', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'b', type: 'storage', label: 'Bronze (Raw)', badge: 'JSON / Logs', role: 'Immutable raw archive.' },
        { id: 's', type: 'storage', label: 'Silver (Clean)', badge: 'Parquet', role: 'Validated, typed, deduped.' },
        { id: 'g', type: 'db', label: 'Gold (BI/ML)', badge: 'Aggregated', role: 'Ready for dashboards & AI.' },
      ]),
      edges: [{ from: 'b', to: 's' }, { from: 's', to: 'g', kind: 'health', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'data-warehousing', moduleIndex: 16, title: 'Data Warehousing (Columnar OLAP)',
      subtitle: 'Massively parallel columnar engines (Snowflake, BigQuery, Redshift) built for petabyte SQL analytics.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['data warehouse', 'olap', 'columnar', 'star schema'],
      learnGoals: ['Contrast Row-oriented OLTP (fast single-row checkout) vs Column-oriented OLAP (fast billion-row aggregations)', 'Design Star Schemas (Fact tables + Dimension tables) for clean BI queries', 'Separate compute from storage so BI teams scale query warehouses independently'],
      exercise: 'Why does a row-oriented Postgres DB struggle with `SELECT region, SUM(revenue) FROM sales` over 500M rows while BigQuery finishes in 2 seconds?',
      quiz: [{ question: 'Why are Data Warehouses stored in COLUMNAR format instead of row format?', options: ['Rows cannot store numbers', 'Analytical queries aggregate a few columns across millions of rows; columnar storage reads only those columns and achieves massive compression', 'Columnar storage is faster for single-row INSERTs', 'SQL forbids row storage'], answer: 1, explain: 'Reading 2 columns out of 50 skips 96% of disk I/O and lets SIMD vector execution fly.' }],
    },
    {
      short: 'Columnar OLAP', stage: 'CONCEPT', title: 'Decoupled elastic compute over columnar Star Schema',
      body: 'Modern warehouses (Snowflake, BigQuery) store compressed columnar micro-partitions in Object Storage and spin up elastic MPP compute clusters on demand for sub-second petabyte SQL.',
      callout: { type: 'tip', title: 'STAR SCHEMA', text: 'Put measurable events (`order_amount`, `qty`) in central Fact tables and descriptive attributes (`customer`, `product`, `date`) in Dimension tables.' },
      changes: [{ kind: 'add', text: 'Columnar OLAP Warehouse + Decoupled Compute' }],
      metrics: [{ label: 'SCAN I/O', value: '-95% Cols', level: 'good' }, { label: 'COMPUTE', value: 'Elastic MPP', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'st', type: 'storage', label: 'Columnar\nStorage', badge: 'Micro-Parts', role: 'Compressed fact & dim tables.' },
        { id: 'c', type: 'worker', label: 'MPP Compute\nCluster', badge: 'Elastic', role: 'Parallel vectorized SQL.' },
        { id: 'm', type: 'monitor', label: 'BI & SQL', badge: '2s / 500M', role: 'Executive dashboards.' },
      ]),
      edges: [{ from: 'st', to: 'c', kind: 'heavy' }, { from: 'c', to: 'm', kind: 'health', active: true }],
    }
  ),

  makeLesson(
    {
      id: 'data-lakehouse', moduleIndex: 16, title: 'Data Lakehouse',
      subtitle: 'Unite Data Lake low-cost open storage with Warehouse ACID transactions via Iceberg & Delta Lake.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['lakehouse', 'iceberg', 'delta lake'],
      learnGoals: ['Eliminate copying data between separate Data Lakes (ML) and Data Warehouses (BI)', 'Add ACID transactions, schema enforcement, and time-travel directly onto S3 Parquet via Apache Iceberg / Delta Lake', 'Let Spark, Trino, Flink, and Snowflake all query the exact same open Iceberg tables'],
      exercise: 'How does Apache Iceberg enable ACID updates and time-travel queries on top of immutable S3 Parquet files?',
      quiz: [{ question: 'What core innovation turns a plain S3 Data Lake into a Data Lakehouse?', options: ['Switching from S3 to HDDs', 'An open table metadata layer (Apache Iceberg / Delta Lake) adding ACID transactions, schema evolution, and time-travel directly over Parquet files', 'Deleting all unstructured data', 'Replacing SQL with CSV'], answer: 1, explain: 'Open table formats track immutable file snapshots atomically so BI and ML share one unified, vendor-neutral copy.' }],
    },
    {
      short: 'Iceberg Lakehouse', stage: 'SOLUTION', title: 'One open Iceberg table layer serving both BI and ML',
      body: 'Apache Iceberg / Delta Lake adds an atomic metadata catalog on top of S3 Parquet — giving Spark ML and Trino/Snowflake BI ACID transactions on a single copy of data.',
      callout: { type: 'insight', title: 'ZERO VENDOR LOCK-IN', text: 'Because data stays in open Parquet + Iceberg format in your own S3 bucket, any query engine can read it without expensive egress.' },
      changes: [{ kind: 'add', text: 'S3 + Apache Iceberg ACID Layer → BI & ML' }],
      metrics: [{ label: 'COPIES', value: '1 Unified', level: 'good' }, { label: 'ACID ON S3', value: 'Iceberg', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 's3', type: 'storage', label: 'S3 Parquet', badge: 'Open Files', role: 'Low-cost object storage.' },
        { id: 'ic', type: 'db', label: 'Iceberg /\nDelta Layer', badge: 'ACID + Snap', role: 'Schema, ACID, time-travel.' },
        { id: 'bi', type: 'monitor', label: 'Trino / BI', badge: 'SQL', role: 'Executive analytics.' },
        { id: 'ml', type: 'worker', label: 'Spark / AI', badge: 'ML Train', role: 'Reads same open tables.' },
      ]),
      edges: [{ from: 's3', to: 'ic' }, { from: 'ic', to: 'bi', kind: 'health' }, { from: 'ic', to: 'ml', kind: 'health' }],
    }
  ),

  makeLesson(
    {
      id: 'lambda-architecture', moduleIndex: 16, title: 'Lambda Architecture',
      subtitle: 'Run a Speed Layer (real-time) and Batch Layer (exact) in parallel, merging results at Serving.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['lambda architecture', 'batch', 'stream'],
      learnGoals: ['Trace the 3 layers: Batch Layer (immutable master dataset), Speed Layer (low-latency recent deltas), Serving Layer (merged view)', 'Appreciate fault tolerance: bugs in Speed Layer self-heal when Batch recomputes', 'Recognize the major drawback: maintaining identical business logic twice across two codebases'],
      exercise: 'Why did many engineering teams eventually find maintaining both a Spark Batch codebase and a Storm/Flink Speed codebase painful?',
      quiz: [{ question: 'What is the primary operational pain point of Lambda Architecture?', options: ['It cannot process real-time data', 'Duplicating and maintaining identical business logic across two separate frameworks (Batch + Stream) and reconciling discrepancies', 'It has no fault tolerance', 'It cannot store historical data'], answer: 1, explain: 'Maintaining two pipelines for the same metric leads to logic drift — which motivated Kappa Architecture.' }],
    },
    {
      short: 'Speed + Batch', stage: 'CONCEPT', title: 'Dual Speed & Batch layers merged at Serving',
      body: 'Events fork to both a Speed Layer (live approximate counts) and a Batch Layer (nightly exact recomputation). The Serving Layer merges both views for queries.',
      callout: { type: 'warn', title: 'DUAL-CODEBASE TAX', text: 'Prefer Kappa Architecture if a single streaming engine (like Flink) can handle both live and replay workloads.' },
      changes: [{ kind: 'add', text: 'Speed Layer + Batch Layer → Merged Serving View' }],
      metrics: [{ label: 'LATENCY', value: 'Low + Exact', level: 'good' }, { label: 'MAINTENANCE', value: '2 Codebases', level: 'warn' }],
      nodes: placeNodes('fan4', [
        { id: 'k', type: 'stream', label: 'Event Log', badge: 'Fork', role: 'Feeds both paths.' },
        { id: 'sp', type: 'worker', label: 'Speed Layer', badge: 'Real-Time', role: 'Recent deltas.' },
        { id: 'ba', type: 'storage', label: 'Batch Layer', badge: 'Exact Nightly', role: 'Full master recompute.' },
        { id: 'sv', type: 'db', label: 'Serving View', badge: 'Merged', role: 'Combines Speed + Batch.' },
      ]),
      edges: [{ from: 'k', to: 'sp', kind: 'health' }, { from: 'k', to: 'ba' }, { from: 'sp', to: 'sv' }, { from: 'ba', to: 'sv' }],
    }
  ),

  makeLesson(
    {
      id: 'kappa-architecture', moduleIndex: 16, title: 'Kappa Architecture',
      subtitle: 'Simplify Lambda by treating everything as a single replayable Stream — one codebase for live & backfill.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['kappa architecture', 'kafka', 'flink'],
      learnGoals: ['Replace dual Batch+Speed pipelines with ONE streaming codebase over a long-retention Kafka log', 'Handle bug fixes or schema changes by spinning up a v2 stream job from offset 0 (replay) and cutting over', 'Know when Batch still wins (ad-hoc exploratory ML over petabytes)'],
      exercise: 'You discover a bug in your revenue-aggregation logic from 2 weeks ago. How do you fix historical metrics in Kappa Architecture?',
      quiz: [{ question: 'How does Kappa Architecture eliminate the dual-codebase problem of Lambda Architecture?', options: ['By dropping real-time analytics', 'By treating all processing (live and historical reprocessing) as a single Stream Pipeline replaying from an immutable log like Kafka', 'By deleting historical data', 'By using manual spreadsheets'], answer: 1, explain: 'One streaming codebase runs live; to reprocess history, simply replay the immutable log into a new serving table.' }],
    },
    {
      short: 'Single Stream', stage: 'SOLUTION', title: 'One Stream codebase for both live data and historical replay',
      body: 'Kafka retains immutable events (or tiered S3 storage). One Flink job processes live traffic; if logic changes, launch Flink v2 from offset 0 to backfill a fresh Serving DB, then switch over.',
      callout: { type: 'tip', title: 'TIERED KAFKA STORAGE', text: 'Modern Kafka tiered storage offloads old log segments to cheap S3, making multi-year replay practical.' },
      changes: [{ kind: 'mod', text: '2 Pipelines (Lambda) → 1 Unified Stream (Kappa)' }],
      metrics: [{ label: 'CODEBASES', value: '1 Unified', level: 'good' }, { label: 'REPLAY', value: 'Offset 0', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'k', type: 'stream', label: 'Kafka Log\n(+ S3 Tier)', badge: 'Replayable', role: 'Immutable event history.' },
        { id: 'f', type: 'worker', label: 'Flink v1 / v2', badge: '1 Codebase', role: 'Live + historical backfill.' },
        { id: 'd', type: 'db', label: 'Serving DB', badge: 'Atomic Swap', role: 'Serves clean views.' },
      ]),
      edges: [{ from: 'k', to: 'f', kind: 'health', active: true, label: 'Stream/Replay' }, { from: 'f', to: 'd' }],
    }
  ),

  makeLesson(
    {
      id: 'streaming-engines', moduleIndex: 16, title: 'Streaming Engines (Flink, Spark, Kafka Streams)',
      subtitle: 'Stateful windowed aggregations, checkpointing, and exact-once stream processing at scale.',
      duration: '8 min', difficulty: 'Advanced', tags: ['flink', 'spark streaming', 'kafka streams', 'windows'],
      learnGoals: ['Compare Apache Flink (true event-by-event, ms latency), Spark Structured Streaming (micro-batch), and Kafka Streams (embedded JVM library)', 'Distinguish Tumbling, Sliding, and Session windows', 'Understand Chandy-Lamport Checkpointing (RocksDB state snapshots to S3) for crash recovery'],
      exercise: 'When would you embed Kafka Streams directly inside your Java microservice instead of operating a dedicated Apache Flink cluster?',
      quiz: [{ question: 'How does Apache Flink recover stateful windowed counts (e.g., 1-hour click totals) after a worker node crashes?', options: ['It resets all counts to zero', 'It restores local RocksDB state from periodic distributed Checkpoints stored in S3 and replays Kafka offsets from that checkpoint', 'It emails the operator', 'It pauses Kafka forever'], answer: 1, explain: 'Distributed checkpoints align Kafka offsets with RocksDB state snapshots for fast, exact recovery.' }],
    },
    {
      short: 'Stateful Flink', stage: 'CONCEPT', title: 'Windowed state in RocksDB with S3 Checkpoints',
      body: 'Flink consumes Kafka events, maintains rolling window aggregates in local RocksDB state, and snapshots checkpoints asynchronously to S3 so crashes recover seamlessly with zero double-counting.',
      callout: { type: 'insight', title: 'PICKING AN ENGINE', text: 'Ultra-low-latency complex stateful streams → Flink. Existing Spark batch team → Spark Streaming. Simple Kafka→Kafka transforms → Kafka Streams.' },
      changes: [{ kind: 'add', text: 'Flink Stateful Windows + RocksDB S3 Checkpoints' }],
      metrics: [{ label: 'LATENCY', value: '10–50 ms', level: 'good' }, { label: 'RECOVERY', value: 'Checkpointed', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'k', type: 'stream', label: 'Kafka', badge: 'Offsets', role: 'Ordered partitions.' },
        { id: 'f', type: 'worker', label: 'Flink Engine', badge: 'Windows', role: 'Tumbling/Sliding/Session.' },
        { id: 'st', type: 'storage', label: 'S3 Checkpoints', badge: 'RocksDB', role: 'Fault-tolerant state.' },
        { id: 'o', type: 'monitor', label: 'Live Sinks', badge: 'Alerts/DB', role: 'Emits exact results.' },
      ]),
      edges: [{ from: 'k', to: 'f', active: true }, { from: 'f', to: 'st', kind: 'health', label: 'Snapshot' }, { from: 'f', to: 'o' }],
    }
  ),
];
