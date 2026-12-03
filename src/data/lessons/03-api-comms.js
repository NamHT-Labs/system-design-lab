import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makePair(base, s1, s2) {
  return defineLesson({
    ...base,
    steps: [s1, ...(s2 ? [s2] : [])],
  });
}

export const apiCommsLessons = [
  // ======================== MODULE 05: API FUNDAMENTALS ========================
  makePair(
    {
      id: 'what-is-an-api', moduleIndex: 5, title: 'What is an API?',
      subtitle: 'Contracts, versioning, pagination, and clean boundaries between clients and services.',
      duration: '7 min', difficulty: 'Beginner', tags: ['api', 'contracts', 'pagination'],
      learnGoals: ['Define an API as a stable contract hiding internal implementation', 'Design backward-compatible versioning (/v1, headers)', 'Use cursor-based pagination instead of OFFSET for large datasets'],
      exercise: 'Why does `OFFSET 100000 LIMIT 20` slow down on large tables, and how does cursor pagination fix it?',
      quiz: [{ question: 'Why is cursor-based pagination preferred over offset-based pagination for infinite feeds?', options: ['It uses less JSON', 'It avoids scanning skipped rows and prevents duplicate/skipped items when new rows are inserted', 'It works without indexes', 'It removes the need for HTTPS'], answer: 1, explain: 'Cursor pagination jumps directly via an indexed key (WHERE id < cursor), staying O(log N) even at page 10,000.' }],
    },
    {
      short: 'API Contract', stage: 'CONCEPT', title: 'Stable contracts decouple clients from internals',
      body: 'An API defines endpoints, request/response schemas, status codes, and error formats. Clients depend only on the contract so backends can refactor databases or languages freely.',
      callout: { type: 'tip', title: 'CURSOR PAGINATION', text: 'Always paginate list endpoints with `cursor` + `limit` instead of unbounded arrays or deep `OFFSET` queries.' },
      changes: [{ kind: 'add', text: 'Versioned /v1 API Contract + Cursor Pagination' }],
      metrics: [{ label: 'CONTRACT', value: 'v1 Stable', level: 'good' }, { label: 'PAGINATION', value: 'Cursor', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Clients', sub: 'Web / iOS / Android', role: 'Consumes versioned API.' },
        { id: 'gw', type: 'gateway', label: 'API Contract\n/v1/*', badge: 'OpenAPI', role: 'Validates schema, auth, pagination.' },
        { id: 's', type: 'server', label: 'Backend', badge: 'Decoupled', role: 'Internal logic can evolve freely.' },
      ]),
      edges: [{ from: 'u', to: 'gw', label: 'GET ?cursor=' }, { from: 'gw', to: 's' }],
    }
  ),

  makePair(
    {
      id: 'api-styles', moduleIndex: 5, title: 'API Styles (REST vs GraphQL vs gRPC)',
      subtitle: 'Match the API paradigm to external web clients, mobile BFFs, or internal microservice RPC.',
      duration: '9 min', difficulty: 'Beginner', tags: ['rest', 'graphql', 'grpc'],
      learnGoals: ['Compare REST, GraphQL, gRPC, and WebSockets by payload, caching, and coupling', 'Pick REST for public APIs, GraphQL for flexible UI queries, gRPC for internal RPC', 'Understand HTTP caching advantages of REST GET requests'],
      exercise: 'A mobile app needs user profile, last 5 orders, and loyalty points in one round-trip over 3G. Which API style fits best?',
      quiz: [{ question: 'Which API style uses binary Protocol Buffers over HTTP/2 for high-throughput internal microservice calls?', options: ['REST', 'SOAP', 'gRPC', 'GraphQL'], answer: 2, explain: 'gRPC serializes compact binary Protobuf payloads over HTTP/2 with strongly typed code generation.' }],
    },
    {
      short: 'Style Matrix', stage: 'CONCEPT', title: 'Public REST/GraphQL at the edge, gRPC inside',
      body: 'Most modern architectures are hybrid: expose REST or GraphQL to external web/mobile clients for simplicity and flexibility, and use gRPC between internal microservices for speed and strict typing.',
      callout: { type: 'insight', title: 'HYBRID STANDARD', text: 'External boundary → REST/GraphQL (JSON). Internal service-to-service → gRPC (Protobuf).' },
      changes: [{ kind: 'add', text: 'External REST/GraphQL + Internal gRPC' }],
      metrics: [{ label: 'EXTERNAL', value: 'REST / GQL', level: 'good' }, { label: 'INTERNAL', value: 'gRPC HTTP/2', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Clients', sub: 'Web / Mobile', role: 'Public consumers.' },
        { id: 'gw', type: 'gateway', label: 'API Gateway', badge: 'REST / GQL', role: 'Translates external JSON.' },
        { id: 's1', type: 'server', label: 'Order Svc', badge: 'gRPC', role: 'Fast binary RPC.' },
        { id: 's2', type: 'server', label: 'Payment Svc', badge: 'gRPC', role: 'Typed Protobuf contract.' },
      ]),
      edges: [{ from: 'u', to: 'gw', label: 'JSON' }, { from: 'gw', to: 's1', label: 'gRPC' }, { from: 'gw', to: 's2', label: 'gRPC' }],
    }
  ),

  makePair(
    {
      id: 'idempotency', moduleIndex: 5, title: 'Idempotency & Safe Retries',
      subtitle: 'Ensure network timeouts and client retries never create duplicate orders or double charges.',
      duration: '10 min', difficulty: 'Intermediate', tags: ['idempotency', 'retries', 'payments'],
      learnGoals: ['Understand why POST is not idempotent by default', 'Persist Idempotency-Key atomically with the business record', 'Return cached original responses cleanly on duplicate retries'],
      exercise: 'Open the 3D Design Lab, run "POST · Timeout & Retry", and verify only 1 COMMIT occurs.',
      quiz: [{ question: 'Where must the Idempotency-Key be saved to prevent race conditions during concurrent retries?', options: ['Only in client localStorage', 'In the same database transaction (with a UNIQUE constraint) as the order record', 'In a browser cookie', 'In DNS TXT records'], answer: 1, explain: 'Atomic persistence with a UNIQUE constraint guarantees two concurrent retries can never both insert an order.' }],
    },
    {
      short: 'Double Charge', stage: 'PROBLEM', title: 'Timeout after DB commit triggers duplicate POST',
      body: 'Order API commits order #101, but the response drops in transit. Client retries POST — without an Idempotency-Key, the DB inserts a second order #102.',
      callout: { type: 'warn', title: 'WATCH OUT', text: 'A client timeout never tells you whether the server committed or failed.' },
      changes: [{ kind: 'mod', text: 'Retry without key → 2 duplicate orders' }],
      metrics: [{ label: 'COMMITS', value: '2 (Dup!)', level: 'bad' }, { label: 'RISK', value: 'Double Charge', level: 'bad' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Retry POST', role: 'Retries after timeout.' },
        { id: 's', type: 'server', label: 'Order API', badge: 'No Key', status: 'warn', role: 'Treats retry as new order.' },
        { id: 'd', type: 'db', label: 'Orders DB', alert: '2 ORDERS!', status: 'hot', role: 'Duplicate records created.' },
      ]),
      edges: [{ from: 'u', to: 's', kind: 'heavy', label: 'POST x2' }, { from: 's', to: 'd', kind: 'fail', label: 'INSERT x2' }],
    },
    {
      short: 'Idempotency-Key', stage: 'SOLUTION', title: 'Atomic Idempotency-Key guarantees single execution',
      body: 'Client sends `Idempotency-Key: uuid-42` on every attempt. Server commits the key + order together; the retry hits the UNIQUE key and safely returns order #101.',
      callout: { type: 'insight', title: 'STRIPE PATTERN', text: 'Store the key, status, and serialized response body so retries return the exact original 201 payload.' },
      changes: [{ kind: 'add', text: 'UNIQUE Idempotency-Key in same DB transaction' }],
      metrics: [{ label: 'COMMITS', value: '1 (Safe)', level: 'good' }, { label: 'RETRY REPLY', value: '200 · #101', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Key: uuid-42', role: 'Reuses same UUID on retry.' },
        { id: 's', type: 'server', label: 'Order API', badge: 'Key Check', tag: 'idempotent', role: 'Checks key before creating.' },
        { id: 'd', type: 'db', label: 'Orders DB', badge: 'UNIQUE Key', role: 'Returns existing order #101.' },
      ]),
      edges: [{ from: 'u', to: 's', label: 'uuid-42' }, { from: 's', to: 'd', kind: 'health', label: 'Hit #101' }],
    }
  ),

  makePair(
    {
      id: 'data-formats', moduleIndex: 5, title: 'Data Formats (JSON, Protobuf, Avro)',
      subtitle: 'Human-readable text formats vs compact schema-driven binary serialization.',
      duration: '7 min', difficulty: 'Beginner', tags: ['json', 'protobuf', 'avro', 'serialization'],
      learnGoals: ['Compare JSON (readable, verbose) vs Protobuf/Avro (compact binary, fast parsing)', 'Understand schema evolution (forward/backward compatibility with field tags)', 'Choose formats by boundary: JSON externally, Protobuf/Avro internally & in Kafka'],
      exercise: 'Why does Protobuf use numeric field tags (`string email = 2;`) instead of transmitting field names in every message?',
      quiz: [{ question: 'Why is Protocol Buffers (Protobuf) typically 3–10x faster and smaller than JSON?', options: ['It skips TCP', 'It encodes fields as compact binary using numeric field tags instead of repeating string keys', 'It removes all numbers', 'It only works in C++'], answer: 1, explain: 'Binary varint encoding + numeric field tags eliminate repeated JSON property names and string parsing overhead.' }],
    },
    {
      short: 'Text vs Binary', stage: 'CONCEPT', title: 'JSON at the edge, Protobuf/Avro on the wire',
      body: 'JSON is universal and easy to debug for browser/public APIs. Inside high-QPS microservices and Kafka streams, Protobuf and Avro cut payload size by 60–80% and enforce strict schemas.',
      callout: { type: 'tip', title: 'SCHEMA REGISTRY', text: 'Use a Schema Registry with Avro/Protobuf on Kafka topics so producers never silently break downstream consumers.' },
      changes: [{ kind: 'add', text: 'JSON (Edge) → Binary Protobuf/Avro (Internal)' }],
      metrics: [{ label: 'SIZE REDUCTION', value: '~70%', level: 'good' }, { label: 'PARSE SPEED', value: '5x Faster', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Browser', sub: 'JSON (420 B)', role: 'Human-readable REST payload.' },
        { id: 'gw', type: 'gateway', label: 'Gateway', badge: 'Transcode', role: 'Converts JSON ↔ Protobuf.' },
        { id: 's', type: 'server', label: 'Internal RPC', badge: 'Proto (95 B)', role: 'Fast binary deserialization.' },
      ]),
      edges: [{ from: 'u', to: 'gw', label: 'JSON' }, { from: 'gw', to: 's', kind: 'health', label: 'Protobuf' }],
    }
  ),

  makePair(
    {
      id: 'rest-api-design', moduleIndex: 5, title: 'REST API Fundamentals',
      subtitle: 'Resource-oriented URLs, proper HTTP verbs, status codes, caching headers, and statelessness.',
      duration: '8 min', difficulty: 'Beginner', tags: ['rest', 'http', 'etag'],
      learnGoals: ['Model APIs around plural resource nouns (/orders/{id}) and HTTP verbs', 'Return accurate status codes (201, 204, 400, 401, 403, 404, 409, 429)', 'Leverage ETag and Cache-Control headers for built-in HTTP caching'],
      exercise: 'Design REST endpoints for creating an order, listing a user’s orders, and canceling an order with proper HTTP verbs and status codes.',
      quiz: [{ question: 'Which HTTP status code best indicates a successful conditional GET when the resource has not changed (matching ETag)?', options: ['200 OK', '201 Created', '304 Not Modified', '409 Conflict'], answer: 2, explain: 'HTTP 304 Not Modified lets the client reuse its cached body, saving bandwidth and serialization CPU.' }],
    },
    {
      short: 'REST + ETag', stage: 'CONCEPT', title: 'Stateless resources with native HTTP caching',
      body: 'REST maps CRUD to standard verbs (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`). Because GET requests are URL-addressable, CDNs and browsers can cache them natively using `Cache-Control` and `ETag`.',
      callout: { type: 'insight', title: 'ETAG OPTIMISTIC LOCKING', text: 'ETags also double as optimistic concurrency tokens (`If-Match`) to prevent lost updates on concurrent PUT/PATCH calls.' },
      changes: [{ kind: 'add', text: 'RESTful Resource Routes + ETag / 304 Caching' }],
      metrics: [{ label: '304 SAVING', value: '95% BW', level: 'good' }, { label: 'STATELESS', value: 'Yes', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'If-None-Match', role: 'Sends cached ETag.' },
        { id: 'cdn', type: 'cdn', label: 'HTTP Cache', badge: '304 Match', role: 'Validates ETag at edge.' },
        { id: 's', type: 'server', label: 'REST API', badge: '/v1/orders', role: 'Resource-oriented endpoints.' },
      ]),
      edges: [{ from: 'u', to: 'cdn', label: 'GET + ETag' }, { from: 'cdn', to: 's', dim: true, label: 'Revalidate' }],
    }
  ),

  makePair(
    {
      id: 'graphql', moduleIndex: 5, title: 'GraphQL Fundamentals',
      subtitle: 'Client-driven queries that eliminate over-fetching — and how DataLoader solves the N+1 trap.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['graphql', 'dataloader', 'n+1'],
      learnGoals: ['Eliminate over-fetching and under-fetching across web and mobile clients', 'Spot and fix the GraphQL N+1 resolver query problem using DataLoader batching', 'Protect GraphQL endpoints with query depth limits and complexity budgets'],
      exercise: 'Why is HTTP CDN caching harder with GraphQL than with REST, and how do Persisted Queries help?',
      quiz: [{ question: 'How does DataLoader solve the N+1 database query problem in GraphQL resolvers?', options: ['By disabling nested fields', 'By batching individual ID lookups within a single event-loop tick into one `WHERE id IN (...)` query', 'By switching to UDP', 'By caching in DNS'], answer: 1, explain: 'DataLoader collects keys requested across sibling resolvers and executes a single batched query.' }],
    },
    {
      short: 'N+1 & DataLoader', stage: 'SOLUTION', title: 'Single query graph with DataLoader batching',
      body: 'Mobile clients fetch `user { name, orders { total } }` in one round-trip. On the server, DataLoader batches nested resolver lookups into a single DB query instead of firing N+1 separate queries.',
      callout: { type: 'warn', title: 'SECURITY GUARDRAILS', text: 'Always enforce maximum query depth and cost limits so malicious deeply nested queries cannot DoS your GraphQL server.' },
      changes: [{ kind: 'add', text: 'GraphQL Server + DataLoader Batching' }],
      metrics: [{ label: 'CLIENT RTT', value: '1 Call', level: 'good' }, { label: 'DB QUERIES', value: '2 (Batched)', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Mobile App', sub: '1 GraphQL Query', role: 'Requests exact fields needed.' },
        { id: 'g', type: 'gateway', label: 'GraphQL +\nDataLoader', badge: 'Batching', role: 'Resolves & batches nested keys.' },
        { id: 'd1', type: 'db', label: 'Users DB', badge: '1 Query', role: 'Fetched once.' },
        { id: 'd2', type: 'db', label: 'Orders DB', badge: 'IN (...)', role: 'Batched single query.' },
      ]),
      edges: [{ from: 'u', to: 'g', label: 'POST /graphql' }, { from: 'g', to: 'd1' }, { from: 'g', to: 'd2', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'grpc', moduleIndex: 5, title: 'gRPC Fundamentals',
      subtitle: 'High-performance RPC with Protocol Buffers, HTTP/2 multiplexing, and bidirectional streaming.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['grpc', 'protobuf', 'http2', 'streaming'],
      learnGoals: ['Understand .proto contracts and strongly-typed multi-language code generation', 'Use all 4 gRPC modes: Unary, Server Streaming, Client Streaming, Bidirectional', 'Understand why L4 LBs struggle with HTTP/2 gRPC connections (requiring L7 LB like Envoy)'],
      exercise: 'Why can a plain L4 Load Balancer unevenly balance gRPC traffic across newly scaled pods?',
      quiz: [{ question: 'Why does gRPC require an L7-aware Load Balancer (like Envoy) or client-side load balancing?', options: ['gRPC does not use TCP', 'gRPC multiplexes all calls over one long-lived HTTP/2 TCP connection, so an L4 LB pins all calls to one backend', 'L4 LBs block binary data', 'gRPC only supports IPv6'], answer: 1, explain: 'L4 balances per TCP connection, not per RPC; L7 proxies balance individual HTTP/2 streams across backends.' }],
    },
    {
      short: 'gRPC Mesh', stage: 'SOLUTION', title: 'HTTP/2 binary RPC with L7 stream load balancing',
      body: 'Services call generated typed stubs over HTTP/2. Envoy (L7) splits multiplexed RPC streams evenly across backend pods, achieving sub-millisecond serialization overhead.',
      callout: { type: 'insight', title: 'DEADLINES', text: 'Always propagate gRPC deadlines (timeouts) downstream so abandoned calls cancel cleanly across the entire call tree.' },
      changes: [{ kind: 'add', text: 'gRPC Protobuf + Envoy L7 Stream Balancing' }],
      metrics: [{ label: 'SERIALIZATION', value: '0.2 ms', level: 'good' }, { label: 'STREAMING', value: 'Bi-di H2', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 's1', type: 'server', label: 'Order Svc', badge: 'gRPC Stub', role: 'Calls typed .proto client.' },
        { id: 'lb', type: 'lb', label: 'Envoy L7 LB', badge: 'Per-RPC', role: 'Balances HTTP/2 streams.' },
        { id: 'p1', type: 'server', label: 'Pay Pod 1', badge: 'HTTP/2', role: 'Handles stream A.' },
        { id: 'p2', type: 'server', label: 'Pay Pod 2', badge: 'HTTP/2', role: 'Handles stream B.' },
      ]),
      edges: [{ from: 's1', to: 'lb', label: 'Protobuf' }, { from: 'lb', to: 'p1' }, { from: 'lb', to: 'p2' }],
    }
  ),

  defineLesson({
    id: 'rate-limiting', moduleIndex: 5, title: 'Rate Limiting Algorithms',
    subtitle: 'Token Bucket, Leaky Bucket, and Sliding Window counters backed by distributed Redis.',
    duration: '11 min', difficulty: 'Intermediate', tags: ['rate limiting', 'token bucket', 'redis', '429'],
    learnGoals: ['Compare Token Bucket, Leaky Bucket, Fixed Window, and Sliding Window Counter', 'Implement distributed rate limiting atomically with Redis Lua scripts', 'Return HTTP 429 Too Many Requests with Retry-After and X-RateLimit headers'],
    exercise: 'Explain the boundary burst flaw of Fixed Window counters and how Sliding Window Counter fixes it.',
    quiz: [
      { question: 'Why is Token Bucket the most popular API rate-limiting algorithm in production?', options: ['It needs no memory', 'It enforces a steady average rate while gracefully permitting short traffic bursts', 'It blocks all bursts completely', 'It only runs in the browser'], answer: 1, explain: 'Real users click in bursts; Token Bucket allows bursts up to bucket capacity while capping sustained throughput.' },
      { question: 'Which HTTP status code and header inform clients they have been rate-limited?', options: ['500 Internal Server Error', '429 Too Many Requests + Retry-After header', '204 No Content', '301 Moved Permanently'], answer: 1, explain: 'HTTP 429 with `Retry-After` tells well-behaved SDKs exactly when to back off.' },
    ],
    steps: [
      {
        short: 'Bot Flood', stage: 'PROBLEM', title: 'One noisy neighbor or scraper starves real users',
        body: 'A buggy retry loop or scraper blasts 50,000 req/s at your API. Without edge throttling, backend CPU hits 100% and legitimate shoppers time out.',
        callout: { type: 'warn', title: 'NOISY NEIGHBOR', text: 'One unthrottled client can accidentally DDoS your entire platform.' },
        changes: [{ kind: 'mod', text: '1 Client sends 50k req/s → Backend CPU 100%' }],
        metrics: [{ label: 'ABUSE LOAD', value: '50k req/s', level: 'bad' }, { label: 'GOOD USERS', value: 'Timeout', level: 'bad' }],
        nodes: placeNodes('chain3', [
          { id: 'u', type: 'users', label: 'Users + Bot', sub: '50k req/s', role: 'Mixed legitimate & abusive load.' },
          { id: 's', type: 'server', label: 'Backend API', badge: '100% CPU', alert: 'STARVED', status: 'hot', role: 'Exhausted by flood.' },
          { id: 'd', type: 'db', label: 'Database', badge: '98% CPU', status: 'hot', role: 'Overwhelmed.' },
        ]),
        edges: [{ from: 'u', to: 's', kind: 'heavy', active: true }, { from: 's', to: 'd', kind: 'fail' }],
      },
      {
        short: 'Token Bucket', stage: 'SOLUTION', title: 'Distributed Token Bucket at the API Gateway',
        body: 'API Gateway runs an atomic Redis Lua script per user/IP key. Available tokens pass through; empty buckets immediately return HTTP 429 before touching backend servers.',
        callout: { type: 'tip', title: 'ATOMIC LUA', text: 'Use a Redis Lua script so reading token count, refilling, and decrementing execute atomically without race conditions.' },
        changes: [{ kind: 'add', text: 'Gateway Token Bucket + Redis Lua Counters' }, { kind: 'mod', text: 'Backend CPU drops 100% → 32%' }],
        metrics: [{ label: 'EXCESS', value: 'HTTP 429', level: 'warn' }, { label: 'BACKEND CPU', value: '32%', level: 'good' }],
        nodes: placeNodes('fan4', [
          { id: 'u', type: 'users', label: 'Traffic + Bots', sub: 'Mixed Load', role: 'Includes bursty scrapers.' },
          { id: 'gw', type: 'gateway', label: 'API Gateway', badge: 'Token Bucket', tag: '429 limit', role: 'Enforces quota at edge.' },
          { id: 'c', type: 'cache', label: 'Redis Lua', badge: '< 1 ms', role: 'Atomic shared counters.' },
          { id: 's', type: 'server', label: 'Backend API', badge: '32% CPU', role: 'Only receives allowed calls.' },
        ]),
        edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 'c', kind: 'health', label: 'Atomic Check' }, { from: 'gw', to: 's', label: 'Allowed' }],
      },
      {
        short: 'Fail-Open Fallback', stage: 'RECAP', title: 'Resilient fail-open local fallback if Redis blips',
        body: 'If the central Redis rate-limiter hiccups, gateways fall back to a local in-memory per-pod cap (fail-open) so a cache blip never causes a total API outage.',
        callout: { type: 'insight', title: 'MULTI-KEY LIMITS', text: 'Combine User-ID limits (fairness), IP limits (unauthenticated login defense), and Global circuit limits (protect DB).' },
        changes: [{ kind: 'add', text: 'Local In-Memory Fallback + Retry-After Header' }],
        metrics: [{ label: 'REDIS DOWN', value: 'Fail-Open', level: 'good' }, { label: 'UPTIME', value: '99.99%', level: 'good' }],
        nodes: placeNodes('chain3', [
          { id: 'u', type: 'users', label: 'Clients', sub: 'Retry-After', role: 'Backs off politely.' },
          { id: 'gw', type: 'shield', label: 'Gateway +\nLocal Cap', badge: 'Resilient', role: 'Survives Redis hiccup.' },
          { id: 's', type: 'server', label: 'Backend API', badge: 'Healthy', role: 'Steady protected QPS.' },
        ]),
        edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 's', kind: 'health', active: true }],
      },
    ],
  }),

  makePair(
    {
      id: 'authentication-authorization', moduleIndex: 5, title: 'Authentication vs Authorization',
      subtitle: 'AuthN proves who you are; AuthZ decides what actions and records you are allowed to touch.',
      duration: '7 min', difficulty: 'Beginner', tags: ['authn', 'authz', 'security'],
      learnGoals: ['Clearly separate AuthN (401 Unauthorized) from AuthZ (403 Forbidden)', 'Enforce AuthN at the Gateway and fine-grained AuthZ close to domain data', 'Prevent Broken Object Level Authorization (IDOR) on every endpoint'],
      exercise: 'A logged-in user calls `DELETE /orders/999` owned by someone else. Should the API return 401 or 403?',
      quiz: [{ question: 'What is the correct HTTP status code when an authenticated user lacks permission to access a specific resource?', options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Only'], answer: 2, explain: '401 means unauthenticated (missing/invalid credentials); 403 means authenticated but forbidden from this action/resource.' }],
    },
    {
      short: 'AuthN → AuthZ', stage: 'CONCEPT', title: 'Two distinct security gates on every request',
      body: 'First, AuthN verifies identity (password, OAuth, JWT) — failing with 401. Second, AuthZ checks roles and resource ownership — failing with 403.',
      callout: { type: 'warn', title: 'COMMON BUG', text: 'Passing AuthN (valid login) does NOT mean a user can view or modify arbitrary IDs. Always check ownership in AuthZ.' },
      changes: [{ kind: 'add', text: 'Gate 1: AuthN (401) → Gate 2: AuthZ (403)' }],
      metrics: [{ label: 'GATE 1', value: 'AuthN (401)', level: 'good' }, { label: 'GATE 2', value: 'AuthZ (403)', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Credentials', role: 'Presents token/cookie.' },
        { id: 'g', type: 'shield', label: 'AuthN Gate', badge: 'Who are you?', role: 'Verifies identity (401 on fail).' },
        { id: 's', type: 'server', label: 'AuthZ Check', badge: 'Can you?', role: 'Checks role + owner (403 on fail).' },
      ]),
      edges: [{ from: 'u', to: 'g', label: 'Verify ID' }, { from: 'g', to: 's', kind: 'health', label: 'Check ACL' }],
    }
  ),

  makePair(
    {
      id: 'session-vs-token-auth', moduleIndex: 5, title: 'Session vs Token-Based Auth',
      subtitle: 'Stateful Redis session cookies (instant revocation) vs stateless signed tokens (zero lookups).',
      duration: '8 min', difficulty: 'Intermediate', tags: ['sessions', 'cookies', 'jwt', 'auth'],
      learnGoals: ['Compare Server-Side Sessions (opaque cookie + Redis) vs Stateless Tokens (JWT)', 'Weigh instant logout/revocation against zero-DB verification overhead', 'Secure browser cookies with HttpOnly, Secure, and SameSite flags'],
      exercise: 'A banking app requires instant "Log out all devices" when a phone is stolen. Why are Redis-backed sessions easier than pure long-lived JWTs?',
      quiz: [{ question: 'What is the main advantage of Redis-backed opaque session cookies over stateless JWTs?', options: ['They need zero server storage', 'Immediate server-side revocation (instant logout/ban) simply by deleting the session key in Redis', 'They do not need HTTPS', 'They are larger'], answer: 1, explain: 'Deleting one Redis key instantly invalidates a compromised session across all servers.' }],
    },
    {
      short: 'Session vs Token', stage: 'CONCEPT', title: 'Revocability vs Stateless Verification',
      body: 'Opaque session cookies look up state in Redis (~1 ms) and allow instant revocation. Signed tokens (JWT) verify locally via cryptography with zero Redis calls, but require short expirations + refresh tokens.',
      callout: { type: 'tip', title: 'COOKIE FLAGS', text: 'Always set `HttpOnly` (blocks XSS theft), `Secure` (HTTPS only), and `SameSite=Lax/Strict` (blocks CSRF).' },
      changes: [{ kind: 'add', text: 'Redis Session Store vs Stateless Signature Check' }],
      metrics: [{ label: 'SESSION', value: 'Instant Revoke', level: 'good' }, { label: 'TOKEN', value: '0 DB Lookups', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Cookie / Bearer', role: 'Sends credential.' },
        { id: 'gw', type: 'shield', label: 'Auth Layer', badge: 'Verify', role: 'Checks session or signature.' },
        { id: 'c', type: 'cache', label: 'Redis Session', badge: 'Revocable', role: '1 ms lookup; instant logout.' },
        { id: 's', type: 'server', label: 'Stateless JWT', badge: 'RS256 PubKey', role: 'Local crypto verify.' },
      ]),
      edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 'c', label: 'Session ID' }, { from: 'gw', to: 's', kind: 'health', label: 'Signed JWT' }],
    }
  ),

  makePair(
    {
      id: 'jwt', moduleIndex: 5, title: 'JSON Web Tokens (JWT)',
      subtitle: 'Header.Payload.Signature anatomy, asymmetric RS256 keys, and Refresh Token rotation.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['jwt', 'rs256', 'refresh token'],
      learnGoals: ['Inspect JWT structure: Base64URL Header + Payload + Cryptographic Signature', 'Remember that JWT payloads are SIGNED (tamper-proof), NOT encrypted', 'Pair 15-minute Access Tokens with revocable Refresh Token Rotation'],
      exercise: 'Why should you NEVER put a user’s password, credit card, or SSN inside a JWT payload?',
      quiz: [{ question: 'Can anyone who intercepts a standard JWT read the claims inside its payload?', options: ['No, JWT payloads are AES-encrypted by default', 'Yes — the payload is only Base64URL-encoded; the signature prevents tampering, not reading', 'Only with the private key', 'Only on HTTP/1.1'], answer: 1, explain: 'Standard JWS tokens are Base64URL encoded for integrity, not confidentiality. Never store secrets in claims.' }],
    },
    {
      short: 'JWT Lifecycle', stage: 'SOLUTION', title: 'Short-lived Access JWT + Refresh Token Rotation',
      body: 'Auth Server signs a 15-minute Access JWT with its private RS256 key. Services verify it using the cached public JWKS key. When expired, the client exchanges a revocable Refresh Token for a fresh pair.',
      callout: { type: 'insight', title: 'RS256 OVER HS256', text: 'Asymmetric RS256/EdDSA lets only the Auth Server sign tokens while every microservice safely verifies them with the public key.' },
      changes: [{ kind: 'add', text: '15m Access JWT (RS256) + DB Refresh Token' }],
      metrics: [{ label: 'ACCESS TTL', value: '15 min', level: 'good' }, { label: 'VERIFY', value: 'JWKS Public', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Access + Refresh', role: 'Refreshes every 15m.' },
        { id: 'a', type: 'shield', label: 'Auth Server', badge: 'Private Key', role: 'Signs JWTs & rotates refresh tokens.' },
        { id: 's', type: 'server', label: 'Microservices', badge: 'Public JWKS', role: 'Verifies tokens locally.' },
      ]),
      edges: [{ from: 'u', to: 'a', label: 'Login/Refresh' }, { from: 'u', to: 's', kind: 'health', label: 'Bearer JWT' }],
    }
  ),

  makePair(
    {
      id: 'oauth-oauth2', moduleIndex: 5, title: 'OAuth 2.0 Flows',
      subtitle: 'Delegated authorization via Authorization Code + PKCE without ever sharing passwords.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['oauth2', 'pkce', 'oidc'],
      learnGoals: ['Identify the 4 OAuth 2.0 roles: Resource Owner, Client, Authorization Server, Resource Server', 'Trace Authorization Code Flow + PKCE (the modern standard for Web & Mobile)', 'Distinguish OAuth 2.0 (Authorization) from OpenID Connect / OIDC (Authentication)'],
      exercise: 'Why does Authorization Code Flow exchange a short-lived code on the backend instead of returning the Access Token directly in the browser URL?',
      quiz: [{ question: 'What does PKCE (Proof Key for Code Exchange) protect against in OAuth 2.0?', options: ['SQL Injection', 'Authorization code interception attacks on public clients (SPAs & mobile apps)', 'DDoS floods', 'Expired TLS certificates'], answer: 1, explain: 'PKCE binds the authorization code to a cryptographic code_verifier held only by the initiating app.' }],
    },
    {
      short: 'Auth Code + PKCE', stage: 'SOLUTION', title: 'Secure OAuth 2.0 Authorization Code + PKCE flow',
      body: 'The user consents on the Authorization Server (e.g., Google), which redirects back with a one-time Code. The Client exchanges Code + PKCE verifier directly for an Access Token to call the Resource Server.',
      callout: { type: 'tip', title: 'OIDC ON TOP OF OAUTH', text: 'OAuth 2.0 grants API access (scopes). Add OpenID Connect (OIDC) to also receive a signed `id_token` proving user identity.' },
      changes: [{ kind: 'add', text: 'Authorization Code + PKCE Exchange' }],
      metrics: [{ label: 'FLOW', value: 'Auth Code+PKCE', level: 'good' }, { label: 'PASSWORD SHARED', value: 'Never', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'User / App', sub: 'PKCE Verifier', role: 'Grants consent.' },
        { id: 'c', type: 'server', label: 'Client App', badge: 'Exchanges Code', role: 'Swaps code for token.' },
        { id: 'as', type: 'shield', label: 'Auth Server', badge: 'Google / Okta', role: 'Issues code & tokens.' },
        { id: 'rs', type: 'db', label: 'Resource API', badge: 'Scoped Access', role: 'Serves authorized data.' },
      ]),
      edges: [{ from: 'u', to: 'as', label: '1. Consent' }, { from: 'c', to: 'as', kind: 'health', label: '2. Code→Token' }, { from: 'c', to: 'rs', label: '3. API Call' }],
    }
  ),

  makePair(
    {
      id: 'sso', moduleIndex: 5, title: 'Single Sign-On (SSO)',
      subtitle: 'Log in once at a central Identity Provider (IdP) and access every company app seamlessly.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['sso', 'idp', 'oidc', 'saml'],
      learnGoals: ['Understand how a central Identity Provider (Okta, Auth0, Google) brokers trust across apps', 'Trace how an existing IdP session skips password prompts on the second app', 'Weigh centralized MFA/offboarding benefits against the IdP as a critical dependency'],
      exercise: 'An employee leaves the company. How does SSO simplify revoking their access across 40 internal tools?',
      quiz: [{ question: 'What is the primary operational risk of Single Sign-On (SSO)?', options: ['Users must memorize 40 passwords', 'The Identity Provider becomes a high-value target and critical availability dependency', 'SSO cannot support MFA', 'SSO disables TLS'], answer: 1, explain: 'Centralizing authentication makes enforcing MFA and instant offboarding trivial, but an IdP outage blocks logins everywhere.' }],
    },
    {
      short: 'Central IdP', stage: 'CONCEPT', title: 'One Identity Provider trusted by every Service Provider',
      body: 'App A redirects to the IdP; the user logs in with MFA and gets an IdP session cookie. When the user visits App B, the IdP recognizes the active session and issues a token immediately without asking for credentials again.',
      callout: { type: 'insight', title: 'ONE-CLICK OFFBOARDING', text: 'Disabling one user in the IdP revokes access across every integrated SaaS and internal application.' },
      changes: [{ kind: 'add', text: 'Central IdP (OIDC/SAML) → App A & App B' }],
      metrics: [{ label: 'LOGINS', value: '1x + MFA', level: 'good' }, { label: 'TRUST', value: 'Federated', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Employee', sub: '1 IdP Session', role: 'Logs in once.' },
        { id: 'idp', type: 'shield', label: 'Identity\nProvider', badge: 'Okta / Auth0', role: 'Central auth & MFA.' },
        { id: 'a1', type: 'server', label: 'App A (Git)', badge: 'Trusted SP', role: 'Accepts IdP assertion.' },
        { id: 'a2', type: 'server', label: 'App B (Docs)', badge: 'Auto-Login', role: 'Reuses IdP session.' },
      ]),
      edges: [{ from: 'u', to: 'idp', label: '1. MFA Login' }, { from: 'idp', to: 'a1', kind: 'health' }, { from: 'idp', to: 'a2', kind: 'health' }],
    }
  ),

  // ======================== MODULE 06: COMMUNICATION PATTERNS ========================
  makePair(
    {
      id: 'long-polling', moduleIndex: 6, title: 'Short vs Long Polling',
      subtitle: 'Understanding classic HTTP polling trade-offs before reaching for SSE or WebSockets.',
      duration: '7 min', difficulty: 'Beginner', tags: ['polling', 'long polling', 'http'],
      learnGoals: ['Contrast Short Polling (constant empty requests) with Long Polling (server holds request until data arrives)', 'Recognize server connection-holding overhead at high concurrency', 'Know when Long Polling is still a pragmatic fallback behind strict corporate firewalls'],
      exercise: 'If 100,000 clients short-poll every 1 second, how many QPS hit your server even when zero new messages exist?',
      quiz: [{ question: 'How does Long Polling reduce wasted HTTP requests compared to Short Polling?', options: ['It uses UDP', 'The server holds the HTTP request open until new data arrives (or timeout), then the client immediately opens the next request', 'It caches responses forever', 'It disables TLS'], answer: 1, explain: 'Long Polling eliminates empty "nothing new" cycles while still working over standard HTTP.' }],
    },
    {
      short: 'Long Polling', stage: 'CONCEPT', title: 'Hold the request open until an event arrives',
      body: 'Short polling wastes bandwidth with empty responses every second. Long polling holds the HTTP request open on the server until new data is ready (or a 30s timeout), delivering near-real-time updates over plain HTTP.',
      callout: { type: 'warn', title: 'SCALING LIMIT', text: 'Long polling still creates a new HTTP request/header cycle after every message — prefer SSE or WebSockets for high-frequency streams.' },
      changes: [{ kind: 'mod', text: 'Empty polling QPS reduced by ~90%' }],
      metrics: [{ label: 'EMPTY REQS', value: 'Minimal', level: 'good' }, { label: 'OVERHEAD', value: 'Re-open HTTP', level: 'warn' }],
      nodes: placeNodes('chain3', [
        { id: 'u', type: 'users', label: 'Client', sub: 'Wait / Re-poll', role: 'Opens hanging GET request.' },
        { id: 's', type: 'server', label: 'API Server', badge: 'Holds 30s', role: 'Responds as soon as event fires.' },
        { id: 'q', type: 'queue', label: 'Event Source', badge: 'Trigger', role: 'Wakes waiting requests.' },
      ]),
      edges: [{ from: 'u', to: 's', label: 'Hanging GET' }, { from: 'q', to: 's', kind: 'health', label: 'New Data' }],
    }
  ),

  makePair(
    {
      id: 'server-sent-events', moduleIndex: 6, title: 'Server-Sent Events (SSE)',
      subtitle: 'Lightweight, auto-reconnecting one-way server push over standard HTTP.',
      duration: '7 min', difficulty: 'Beginner', tags: ['sse', 'streaming', 'real-time'],
      learnGoals: ['Use SSE (`text/event-stream`) for unidirectional Server → Client streaming', 'Leverage built-in browser `EventSource` auto-reconnect and `Last-Event-ID` resume', 'Choose SSE over WebSockets for AI token streaming, notifications, and live tickers'],
      exercise: 'Why do ChatGPT and AI assistants stream tokens over SSE instead of WebSockets?',
      quiz: [{ question: 'Which feature is built directly into the browser SSE (`EventSource`) standard?', options: ['Peer-to-peer video calls', 'Automatic reconnection with `Last-Event-ID` header over standard HTTP', 'Binary UDP framing', 'Client-to-server streaming on the same channel'], answer: 1, explain: 'SSE runs over HTTP/2, works seamlessly with proxies/load balancers, and auto-reconnects out of the box.' }],
    },
    {
      short: 'SSE Stream', stage: 'SOLUTION', title: 'One-way live push over HTTP/2 (`text/event-stream`)',
      body: 'The client opens one standard HTTP GET request with `Accept: text/event-stream`. The server keeps the stream open and flushes newline-delimited events (`data: ...`) instantly as they happen.',
      callout: { type: 'tip', title: 'HTTP/2 ADVANTAGE', text: 'Over HTTP/1.1, browsers cap SSE to 6 connections per domain. Over HTTP/2, that limit jumps to 100+ multiplexed streams.' },
      changes: [{ kind: 'add', text: 'Unidirectional HTTP/2 SSE Stream' }],
      metrics: [{ label: 'DIRECTION', value: 'Server → Client', level: 'good' }, { label: 'RECONNECT', value: 'Built-in', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'q', type: 'stream', label: 'LLM / Feed', badge: 'Tokens', role: 'Generates live events.' },
        { id: 's', type: 'server', label: 'SSE Server', badge: 'event-stream', role: 'Flushes chunks over HTTP.' },
        { id: 'u', type: 'users', label: 'Browser', sub: 'EventSource', role: 'Renders live updates.' },
      ]),
      edges: [{ from: 'q', to: 's', kind: 'health' }, { from: 's', to: 'u', active: true, label: 'data: chunk' }],
    }
  ),

  makePair(
    {
      id: 'websockets', moduleIndex: 6, title: 'WebSockets',
      subtitle: 'Persistent full-duplex bidirectional channels — and how to scale them horizontally.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['websockets', 'chat', 'real-time', 'pub/sub'],
      learnGoals: ['Trace the HTTP Upgrade handshake (`101 Switching Protocols`) into a persistent TCP socket', 'Scale stateful WebSocket servers across a fleet using Redis Pub/Sub or Kafka', 'Handle heartbeats (ping/pong) and thundering-herd reconnects with jitter'],
      exercise: 'User A is connected to WS Server 1 and User B is on WS Server 2. How does a chat message from A reach B?',
      quiz: [{ question: 'How do horizontally scaled WebSocket servers deliver a chat message between two users connected to different servers?', options: ['By polling the SQL database every 10 ms', 'By publishing the message through a shared Pub/Sub broker (like Redis Pub/Sub) so the target WS server pushes it to User B', 'By forcing all users onto one server', 'Via DNS TXT records'], answer: 1, explain: 'WS servers subscribe to user/room channels on Redis Pub/Sub (or NATS/Kafka) to bridge messages across nodes.' }],
    },
    {
      short: 'Scaled WS Fleet', stage: 'SOLUTION', title: 'Stateful WebSocket gateways bridged by Redis Pub/Sub',
      body: 'Clients upgrade HTTP to a full-duplex WebSocket. Because connections are pinned to specific WS gateways, Redis Pub/Sub fans messages between servers in under 2 ms.',
      callout: { type: 'warn', title: 'RECONNECT STORM', text: 'If a WS server restarts, 50,000 clients disconnect at once. Always use exponential backoff + random jitter on client reconnect!' },
      changes: [{ kind: 'add', text: 'WS Gateway Fleet + Redis Pub/Sub Bridge' }],
      metrics: [{ label: 'DIRECTION', value: 'Full-Duplex', level: 'good' }, { label: 'CROSS-NODE', value: '< 2 ms', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Chat Users', sub: 'WS 101', role: 'Bidirectional low-latency frames.' },
        { id: 'c', type: 'cache', label: 'Redis\nPub/Sub', badge: 'Bridge', role: 'Routes messages across WS nodes.' },
        { id: 'w1', type: 'gateway', label: 'WS Server 1', badge: '50k conns', role: 'Holds User A socket.' },
        { id: 'w2', type: 'gateway', label: 'WS Server 2', badge: '50k conns', role: 'Holds User B socket.' },
      ]),
      edges: [{ from: 'u', to: 'w1' }, { from: 'w1', to: 'c', kind: 'health', label: 'PUB' }, { from: 'c', to: 'w2', kind: 'health', label: 'SUB' }],
    }
  ),

  makePair(
    {
      id: 'webhooks', moduleIndex: 6, title: 'Webhooks',
      subtitle: 'Server-to-server HTTP callbacks with HMAC signatures, retries, and idempotency.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['webhooks', 'hmac', 'callbacks'],
      learnGoals: ['Replace wasteful third-party API polling with event-driven HTTP callbacks', 'Verify webhook authenticity using HMAC-SHA256 signatures + timestamp replay protection', 'Acknowledge webhooks fast (200 OK) and process asynchronously in a queue'],
      exercise: 'Why should your Stripe webhook handler immediately enqueue the payload and return 200 OK instead of running a 10-second PDF generator inline?',
      quiz: [{ question: 'How should your server verify that an incoming webhook actually came from Stripe or GitHub and not an attacker?', options: ['Trust the User-Agent header', 'Compute an HMAC-SHA256 signature of the raw body using the shared webhook secret and compare in constant time', 'Check that the JSON parses', 'Only accept GET requests'], answer: 1, explain: 'HMAC verification + timestamp tolerance guarantees both authenticity and replay-attack protection.' }],
    },
    {
      short: 'Webhook Pipeline', stage: 'SOLUTION', title: 'Verify HMAC → Return 200 fast → Process via Queue',
      body: 'When a payment clears, Stripe POSTs an event to your webhook endpoint. Verify the HMAC signature, push the event into your internal queue, and immediately return HTTP 200 so Stripe does not time out and retry.',
      callout: { type: 'tip', title: 'IDEMPOTENT RECEIVER', text: 'Webhook providers guarantee at-least-once delivery — always deduplicate by `event.id`.' },
      changes: [{ kind: 'add', text: 'HMAC Verify → Fast 200 → Async Queue' }],
      metrics: [{ label: 'ACK TIME', value: '< 50 ms', level: 'good' }, { label: 'SECURITY', value: 'HMAC-SHA256', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'p', type: 'server', label: 'Stripe /\nGitHub', badge: 'Event', role: 'POSTs signed webhook.' },
        { id: 'g', type: 'shield', label: 'Webhook\nEndpoint', badge: 'HMAC + 200', role: 'Verifies signature & ACKs fast.' },
        { id: 'q', type: 'queue', label: 'Internal\nQueue', badge: 'Buffered', role: 'Decouples heavy work.' },
        { id: 'w', type: 'worker', label: 'Worker', badge: 'Idempotent', role: 'Deduplicates by event_id.' },
      ]),
      edges: [{ from: 'p', to: 'g', label: 'Signed POST' }, { from: 'g', to: 'q', kind: 'health' }, { from: 'q', to: 'w' }],
    }
  ),

  makePair(
    {
      id: 'webrtc', moduleIndex: 6, title: 'WebRTC (P2P Media)',
      subtitle: 'Ultra-low-latency browser-to-browser audio/video using Signaling, STUN, and TURN servers.',
      duration: '8 min', difficulty: 'Advanced', tags: ['webrtc', 'stun', 'turn', 'p2p'],
      learnGoals: ['Understand why WebRTC still needs a Signaling server (SDP/ICE exchange) before going P2P', 'Distinguish STUN (discovers public NAT IP) from TURN (relays media when strict firewalls block P2P)', 'Know when to graduate from P2P Mesh to an SFU (Selective Forwarding Unit) for group calls'],
      exercise: 'Why does a 20-person video call fail with pure P2P mesh, and how does an SFU media server fix it?',
      quiz: [{ question: 'When is a TURN server required in a WebRTC call?', options: ['On every call to store recordings', 'When symmetric NATs or strict corporate firewalls prevent direct peer-to-peer UDP connectivity, requiring a relay', 'Only for text chat', 'To resolve DNS'], answer: 1, explain: 'STUN handles ~80% of calls directly P2P; TURN acts as the reliable relay fallback for the remaining ~20% behind strict NATs.' }],
    },
    {
      short: 'STUN / TURN', stage: 'CONCEPT', title: 'Signaling + STUN/TURN establish direct UDP media',
      body: 'Peers exchange SDP offers via a Signaling server, discover their public NAT addresses via STUN, and stream encrypted UDP audio/video directly (falling back to TURN relay when firewalls block direct links).',
      callout: { type: 'insight', title: 'GROUP CALLS → SFU', text: 'For 4+ participants, upload 1 stream to an SFU media server which selectively forwards streams without costly transcoding.' },
      changes: [{ kind: 'add', text: 'Signaling + STUN/TURN + Direct SRTP/UDP Media' }],
      metrics: [{ label: 'MEDIA LATENCY', value: '< 80 ms', level: 'good' }, { label: 'PROTOCOL', value: 'UDP / SRTP', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'a', type: 'users', label: 'Peer A', sub: 'Camera/Mic', role: 'Initiates WebRTC offer.' },
        { id: 'sig', type: 'gateway', label: 'Signaling +\nSTUN/TURN', badge: 'ICE', role: 'Brokers SDP & NAT traversal.' },
        { id: 'b', type: 'users', label: 'Peer B', sub: 'Direct UDP', role: 'Streams encrypted media P2P.' },
        { id: 'sfu', type: 'stream', label: 'SFU Relay', badge: 'Group Calls', role: 'Scales multi-party rooms.' },
      ]),
      edges: [{ from: 'a', to: 'sig', label: 'SDP/ICE' }, { from: 'a', to: 'b', kind: 'health', active: true, label: 'Direct UDP' }, { from: 'sig', to: 'sfu', dim: true }],
    }
  ),

  makePair(
    {
      id: 'message-queues', moduleIndex: 6, title: 'Message Queues',
      subtitle: 'Point-to-point asynchronous buffering, load leveling, and competing worker scaling.',
      duration: '9 min', difficulty: 'Beginner', tags: ['queue', 'sqs', 'async', 'workers'],
      learnGoals: ['Decouple fast HTTP responses from slow background jobs (emails, PDFs, encoding)', 'Absorb 10x traffic spikes via queue-based load leveling', 'Scale throughput horizontally by adding competing consumers'],
      exercise: 'Open the 3D Design Lab, turn off Email Worker, and place 2 orders. Observe how HTTP succeeds and the queue buffers work safely.',
      quiz: [{ question: 'In a point-to-point Message Queue with 5 competing workers, how many workers process a given message (normally)?', options: ['All 5 workers process it', 'Exactly 1 worker claims, processes, and ACKs it', '0 workers', 'Only the primary DB'], answer: 1, explain: 'Competing consumers share work from one queue: each message is claimed and acknowledged by a single worker.' }],
    },
    {
      short: 'Queue + Workers', stage: 'SOLUTION', title: 'Decouple API latency with competing workers',
      body: 'Order API pushes `OrderCreated` to the queue and returns HTTP 201 in 45 ms. Workers pull tasks at their own sustainable rate and ACK only after finishing.',
      callout: { type: 'tip', title: 'VISIBILITY TIMEOUT', text: 'If a worker crashes mid-job, the message becomes visible again after the Visibility Timeout so another healthy worker picks it up.' },
      changes: [{ kind: 'add', text: 'Message Queue + Competing Worker Pool' }, { kind: 'mod', text: 'API p95: 3.1 s → 45 ms' }],
      metrics: [{ label: 'API P95', value: '45 ms', level: 'good' }, { label: 'SPIKE BUFFER', value: 'Durable', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 's', type: 'server', label: 'Order API', badge: '45 ms', role: 'Publishes job and replies fast.' },
        { id: 'q', type: 'queue', label: 'SQS / Queue', badge: 'Durable', role: 'Buffers spikes reliably.' },
        { id: 'w1', type: 'worker', label: 'Worker 1', badge: 'ACK', role: 'Processes job #1.' },
        { id: 'w2', type: 'worker', label: 'Worker 2', badge: 'ACK', role: 'Processes job #2.' },
      ]),
      edges: [{ from: 's', to: 'q', label: 'Enqueue' }, { from: 'q', to: 'w1' }, { from: 'q', to: 'w2' }],
    }
  ),

  makePair(
    {
      id: 'pub-sub', moduleIndex: 6, title: 'Pub/Sub Messaging',
      subtitle: 'One-to-many event fan-out so new downstream services can subscribe without touching producers.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['pub/sub', 'sns', 'kafka', 'fan-out'],
      learnGoals: ['Contrast 1-to-1 Message Queues with 1-to-N Pub/Sub Topics', 'Add new consumers (Analytics, Fraud, Notifications) with zero changes to Order Service', 'Combine SNS Topic → multiple SQS Queues for reliable fan-out'],
      exercise: 'When an order is placed, Billing, Inventory, Analytics, and Email all need to react. Why is Pub/Sub cleaner than Order Service calling all 4 APIs?',
      quiz: [{ question: 'What is the main architectural benefit of Pub/Sub fan-out?', options: ['Zero network latency', 'Loose coupling: producers emit domain events once and any number of independent subscribers react without modifying the producer', 'Strong distributed ACID locks', 'No message serialization needed'], answer: 1, explain: 'Pub/Sub decouples producers from knowing who consumes their events, letting teams add features independently.' }],
    },
    {
      short: '1-to-N Fan-Out', stage: 'SOLUTION', title: 'Publish once, fan out to independent subscribers',
      body: 'Order Service publishes `OrderCreated` once to a Topic. Billing, Email, and Analytics each receive their own independent copy and scale at their own pace.',
      callout: { type: 'insight', title: 'SNS + SQS PATTERN', text: 'Fan out from a Pub/Sub topic into dedicated per-service queues so a slow Analytics service never delays Email notifications.' },
      changes: [{ kind: 'add', text: 'Pub/Sub Topic → 3 Independent Subscribers' }],
      metrics: [{ label: 'COUPLING', value: 'Loose (1→N)', level: 'good' }, { label: 'EXTENSIBLE', value: 'Zero Prod Edits', level: 'good' }],
      nodes: placeNodes('cluster5', [
        { id: 'p', type: 'server', label: 'Order Svc', badge: 'Publisher', role: 'Emits OrderCreated once.' },
        { id: 't', type: 'stream', label: 'Event Topic', badge: 'Pub/Sub', role: 'Fans out to all subscribers.' },
        { id: 's1', type: 'worker', label: 'Email Svc', badge: 'Sub 1', role: 'Sends receipt.' },
        { id: 's2', type: 'worker', label: 'Inventory', badge: 'Sub 2', role: 'Updates stock.' },
        { id: 's3', type: 'monitor', label: 'Analytics', badge: 'Sub 3', role: 'Updates dashboards.' },
      ]),
      edges: [{ from: 'p', to: 't', label: 'Publish' }, { from: 't', to: 's1' }, { from: 't', to: 's2' }, { from: 't', to: 's3' }],
    }
  ),

  makePair(
    {
      id: 'message-brokers', moduleIndex: 6, title: 'Message Brokers (Kafka vs RabbitMQ vs SQS)',
      subtitle: 'Log-based event streaming (Kafka) vs smart routing queues (RabbitMQ) vs managed cloud SQS.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['kafka', 'rabbitmq', 'sqs', 'brokers'],
      learnGoals: ['Contrast Append-Only Log brokers (Kafka: replayable, ordered per partition, millions/s) vs Smart Brokers (RabbitMQ: flexible routing, deletes on ACK)', 'Understand Kafka Partitions and Consumer Groups', 'Choose SQS for simple managed job queues and Kafka for high-volume event streaming & replay'],
      exercise: 'You need to replay the last 7 days of order events to rebuild a new ML feature store. Should you choose RabbitMQ or Kafka?',
      quiz: [{ question: 'Why can Apache Kafka replay historical events from 3 days ago while standard RabbitMQ queues cannot?', options: ['Kafka stores messages in browser cookies', 'Kafka persists messages in an immutable append-only log retained by time/size rather than deleting immediately on ACK', 'RabbitMQ has no disk support', 'Kafka only allows 1 consumer'], answer: 1, explain: 'Kafka consumers track their own offset in the partitioned log, allowing replay and multiple independent consumer groups.' }],
    },
    {
      short: 'Kafka Log', stage: 'CONCEPT', title: 'Partitioned append-only log with Consumer Groups',
      body: 'Kafka splits a topic into ordered Partitions (sharded by `order_id`). Multiple Consumer Groups read at independent offsets and can rewind to replay historical events anytime.',
      callout: { type: 'tip', title: 'PICKING A BROKER', text: 'Simple task queue → SQS. Complex routing / low-latency RPC queues → RabbitMQ. High-throughput event streaming, CDC & replay → Kafka.' },
      changes: [{ kind: 'add', text: 'Kafka Topic (3 Partitions) + Independent Consumer Groups' }],
      metrics: [{ label: 'THROUGHPUT', value: '1M+ msg/s', level: 'good' }, { label: 'REPLAYABLE', value: 'Yes (Log)', level: 'good' }],
      nodes: placeNodes('split4', [
        { id: 'p', type: 'server', label: 'Producers', badge: 'key=user_id', role: 'Routes same key to same partition.' },
        { id: 'k1', type: 'stream', label: 'Partition 0', badge: 'Offset 104', role: 'Strictly ordered log.' },
        { id: 'k2', type: 'stream', label: 'Partition 1', badge: 'Offset 89', role: 'Strictly ordered log.' },
        { id: 'k3', type: 'stream', label: 'Partition 2', badge: 'Offset 122', role: 'Strictly ordered log.' },
      ]),
      edges: [{ from: 'p', to: 'k1' }, { from: 'p', to: 'k2' }, { from: 'p', to: 'k3' }],
    }
  ),

  makePair(
    {
      id: 'delivery-semantics', moduleIndex: 6, title: 'Delivery Semantics (At-Least / Exactly-Once)',
      subtitle: 'At-Most-Once, At-Least-Once, and why "Effectively-Once" = At-Least-Once + Idempotent Consumers.',
      duration: '8 min', difficulty: 'Advanced', tags: ['delivery semantics', 'at-least-once', 'exactly-once'],
      learnGoals: ['Define At-Most-Once (fire & forget), At-Least-Once (retries → duplicates), and Exactly-Once', 'Explain why true network-level Exactly-Once is impossible across arbitrary external systems', 'Achieve Effectively-Once processing by combining At-Least-Once delivery with idempotent consumers'],
      exercise: 'A worker charges a credit card and crashes 1 millisecond before sending ACK to the queue. What happens next without idempotency?',
      quiz: [{ question: 'What is the most practical way to achieve "Effectively-Once" message processing in real-world distributed systems?', options: ['Disable all retries', 'Use At-Least-Once delivery paired with an Idempotent Consumer (deduplicating by message_id)', 'Switch to UDP', 'Run everything on one thread'], answer: 1, explain: 'At-Least-Once guarantees zero lost messages, and idempotent deduplication neutralizes any duplicate redeliveries.' }],
    },
    {
      short: 'Effectively-Once', stage: 'SOLUTION', title: 'At-Least-Once delivery + Idempotent deduplication',
      body: 'If a worker crashes before ACKing, the broker redelivers the message. By recording processed `event_id`s in a DB/Redis table inside the same transaction, duplicate deliveries safely become no-ops.',
      callout: { type: 'insight', title: 'GOLDEN FORMULA', text: 'At-Least-Once Delivery + Idempotent Consumer = Effectively-Once Processing.' },
      changes: [{ kind: 'add', text: 'Processed-Events Deduplication Check in Consumer' }],
      metrics: [{ label: 'MESSAGE LOSS', value: '0%', level: 'good' }, { label: 'DUPLICATES', value: 'Safe No-Op', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'q', type: 'queue', label: 'Broker', badge: 'At-Least-Once', role: 'Redelivers if ACK missed.' },
        { id: 'w', type: 'worker', label: 'Idempotent\nWorker', badge: 'Check ID', role: 'Skips already-seen event_id.' },
        { id: 'd', type: 'db', label: 'State + Seen\nEvents DB', badge: 'Atomic', role: 'Commits state + event_id together.' },
      ]),
      edges: [{ from: 'q', to: 'w', label: 'Deliver/Retry' }, { from: 'w', to: 'd', kind: 'health', label: 'Dedup + Commit' }],
    }
  ),

  makePair(
    {
      id: 'dead-letter-queues', moduleIndex: 6, title: 'Dead Letter Queues (DLQ)',
      subtitle: 'Quarantine poison-pill messages after max retries so one bad payload never blocks the pipeline.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['dlq', 'retries', 'poison pill'],
      learnGoals: ['Recognize how one malformed "poison pill" message causes infinite retry loops', 'Configure maxReceiveCount to route repeatedly failing messages to a DLQ', 'Alert on DLQ depth and support safe replay after deploying a bug fix'],
      exercise: 'A bug causes all messages with emoji characters to crash your worker. How does a DLQ save the rest of your users and let you recover those orders later?',
      quiz: [{ question: 'What should you ALWAYS attach to a Dead Letter Queue in production?', options: ['Auto-delete after 1 second', 'Monitoring alerts on DLQ message count + a runbook/tool to inspect and replay messages after fixing the root cause', 'Public read access', 'Infinite retries back into the main queue'], answer: 1, explain: 'An unmonitored DLQ is just a silent black hole for lost customer data. Always alert and support redrive.' }],
    },
    {
      short: 'DLQ Isolation', stage: 'SOLUTION', title: 'Isolate poison pills after 3 failed retries',
      body: 'When a corrupted payload fails 3 times, the broker moves it to the Dead Letter Queue and fires an alert. The main queue stays clear and healthy while engineers debug and redrive the DLQ later.',
      callout: { type: 'warn', title: 'MONITOR YOUR DLQ', text: 'Set an alarm whenever DLQ depth > 0 so failed orders never sit unnoticed.' },
      changes: [{ kind: 'add', text: 'Max Retries (3) → Dead Letter Queue + Alert' }],
      metrics: [{ label: 'MAIN QUEUE', value: 'Unblocked', level: 'good' }, { label: 'DLQ ALERT', value: '1 Poison Msg', level: 'warn' }],
      nodes: placeNodes('chain3', [
        { id: 'q', type: 'queue', label: 'Main Queue', badge: 'Healthy', role: 'Keeps draining valid orders.' },
        { id: 'w', type: 'worker', label: 'Worker', badge: 'Retry x3', status: 'warn', role: 'Fails 3x on bad payload.' },
        { id: 'dlq', type: 'queue', label: 'Dead Letter\nQueue', alert: '1 msg + Alert', status: 'hot', role: 'Quarantined for debug & replay.' },
      ]),
      edges: [{ from: 'q', to: 'w' }, { from: 'w', to: 'dlq', kind: 'fail', label: 'Max Retries' }],
    }
  ),
];
