import { defineLesson, placeNodes } from '../lessonBuilder.js';

function makePair(base, s1, s2) {
  return defineLesson({ ...base, steps: [s1, ...(s2 ? [s2] : [])] });
}

export const archMicroLessons = [
  // ======================== MODULE 11: ARCHITECTURAL PATTERNS ========================
  makePair(
    {
      id: 'client-server-architecture', moduleIndex: 11, title: 'Client-Server Architecture',
      subtitle: 'The foundational request-response split separating UI presentation from centralized state & logic.',
      duration: '6 min', difficulty: 'Beginner', tags: ['client-server', 'n-tier'],
      learnGoals: ['Understand thin clients vs thick clients (SPAs/mobile)', 'Separate Presentation, Application Logic, and Data Tiers cleanly', 'Recognize why centralizing business rules & validation on the server is mandatory for security'],
      exercise: 'Why must price calculation and discount validation ALWAYS run on the server even if the React frontend already displays the total?',
      quiz: [{ question: 'Why should critical business rules never be enforced exclusively on the client?', options: ['Browsers cannot add numbers', 'Clients are untrusted environments where users can inspect and tamper with any request', 'Servers have no CPU', 'HTTP forbids client logic'], answer: 1, explain: 'Client validation is for UX; Server validation is for security and data integrity.' }],
    },
    {
      short: '3-Tier Split', stage: 'CONCEPT', title: 'Presentation, Application, and Data Tiers',
      body: 'Clients render UI and send HTTP/RPC requests. Stateless App Servers enforce auth & business rules, and the Data Tier persists authoritative state.',
      callout: { type: 'insight', title: 'NEVER TRUST THE CLIENT', text: 'Treat every incoming request as untrusted — validate auth, schema, and business invariants on the server.' },
      changes: [{ kind: 'add', text: '3-Tier Client → App → Data Separation' }],
      metrics: [{ label: 'TIERS', value: '3 Layers', level: 'good' }, { label: 'TRUST', value: 'Server-Side', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'c', type: 'users', label: 'Clients', sub: 'Web / Mobile', role: 'Presentation tier.' },
        { id: 's', type: 'server', label: 'App Tier', badge: 'Auth + Rules', role: 'Authoritative business logic.' },
        { id: 'd', type: 'db', label: 'Data Tier', badge: 'Durable', role: 'Persistent storage.' },
      ]),
      edges: [{ from: 'c', to: 's', label: 'HTTPS' }, { from: 's', to: 'd', label: 'SQL' }],
    }
  ),

  makePair(
    {
      id: 'monolithic-architecture', moduleIndex: 11, title: 'Monolithic & Modular Monolith',
      subtitle: 'Why starting with a well-structured Modular Monolith beats premature Microservices.',
      duration: '8 min', difficulty: 'Beginner', tags: ['monolith', 'modular monolith'],
      learnGoals: ['Appreciate Monolith superpowers: zero inter-service network latency, simple ACID transactions, easy local debugging', 'Structure a Modular Monolith with clean internal module boundaries so future extraction is painless', 'Know when a monolith genuinely hurts (hundreds of engineers stepping on deploys, radically divergent scaling needs)'],
      exercise: 'Shopify handles millions of QPS on a Modular Monolith. List 3 reasons why a 10-engineer team ships faster on a Modular Monolith than 15 Microservices.',
      quiz: [{ question: 'What is the biggest advantage of a Modular Monolith for a growing startup?', options: ['It cannot scale horizontally', 'Fast local development, in-process function calls, single-DB ACID transactions, and clean internal boundaries ready for future extraction', 'It requires Kubernetes and Istio', 'It eliminates automated tests'], answer: 1, explain: 'You can horizontally scale a stateless monolith behind a Load Balancer while avoiding distributed-system tax.' }],
    },
    {
      short: 'Modular Monolith', stage: 'SOLUTION', title: 'Single deployable binary with strict internal module boundaries',
      body: 'Orders, Payments, and Inventory live as cleanly separated modules inside one codebase and deployable unit. You still scale horizontally behind a Load Balancer with zero RPC overhead.',
      callout: { type: 'tip', title: 'MONOLITH FIRST', text: 'Almost every successful microservices architecture (Amazon, Uber, Netflix) began as a successful monolith.' },
      changes: [{ kind: 'add', text: 'Horizontally Scaled Modular Monolith' }],
      metrics: [{ label: 'RPC OVERHEAD', value: '0 ms', level: 'good' }, { label: 'TRANSACTIONS', value: 'Local ACID', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'lb', type: 'lb', label: 'Load\nBalancer', badge: 'Scale Out', role: 'Runs N copies of monolith.' },
        { id: 'm', type: 'server', label: 'Modular\nMonolith', badge: 'Orders|Pay|Inv', role: 'In-process module calls.' },
        { id: 'd', type: 'db', label: 'Primary DB', badge: 'ACID', role: 'Simple joins & transactions.' },
      ]),
      edges: [{ from: 'lb', to: 'm' }, { from: 'm', to: 'd', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'microservices-architecture', moduleIndex: 11, title: 'Microservices Architecture',
      subtitle: 'Independent teams, deployments, and scaling — balanced against distributed complexity.',
      duration: '9 min', difficulty: 'Intermediate', tags: ['microservices', 'bounded context'],
      learnGoals: ['Align service boundaries with Domain-Driven Design Bounded Contexts and team ownership', 'Enforce Database-per-Service so teams deploy without cross-service schema coupling', 'Budget for the real costs: distributed tracing, partial failures, network hops, and eventual consistency'],
      exercise: 'Why is sharing one giant database across 12 microservices ("Distributed Monolith") the worst of both worlds?',
      quiz: [{ question: 'Why is "Database-per-Service" a core rule of Microservices Architecture?', options: ['To waste disk space', 'So one team’s schema migration or heavy query cannot break or tightly couple other services', 'Because SQL forbids multiple tables', 'To disable caching'], answer: 1, explain: 'Shared databases create invisible tight coupling and prevent truly independent deployments.' }],
    },
    {
      short: 'Bounded Services', stage: 'CONCEPT', title: 'Autonomous services with Database-per-Service',
      body: 'Order, Payment, and Search each own their codebase, runtime, and database. Teams deploy independently and scale Search 10x without over-provisioning Payments.',
      callout: { type: 'warn', title: 'ORG SCALE FIRST', text: 'Microservices solve an organizational scaling problem (many teams) as much as a technical one.' },
      changes: [{ kind: 'add', text: 'API Gateway → Autonomous Services + Own DBs' }],
      metrics: [{ label: 'DEPLOYS', value: 'Independent', level: 'good' }, { label: 'OPS COST', value: 'Higher', level: 'warn' }],
      nodes: placeNodes('split4', [
        { id: 'gw', type: 'gateway', label: 'API Gateway', badge: 'Ingress', role: 'Routes to domain services.' },
        { id: 's1', type: 'server', label: 'Order Svc', badge: 'Order DB', role: 'Owns checkout.' },
        { id: 's2', type: 'server', label: 'Payment Svc', badge: 'Ledger DB', role: 'PCI-isolated billing.' },
        { id: 's3', type: 'server', label: 'Search Svc', badge: 'Elastic', role: 'Scales independently.' },
      ]),
      edges: [{ from: 'gw', to: 's1' }, { from: 'gw', to: 's2' }, { from: 'gw', to: 's3' }],
    }
  ),

  makePair(
    {
      id: 'serverless-architecture', moduleIndex: 11, title: 'Serverless & FaaS',
      subtitle: 'Event-driven auto-scaling to zero — balancing pay-per-use agility against cold starts.',
      duration: '8 min', difficulty: 'Beginner', tags: ['serverless', 'lambda', 'faas', 'cold start'],
      learnGoals: ['Understand FaaS (AWS Lambda): pay only per invocation, automatic 0 → 10,000 concurrency scaling', 'Diagnose Cold Starts (container init latency) and mitigate with Provisioned Concurrency or lightweight runtimes', 'Avoid database exhaustion by pairing Serverless with Connection Poolers (RDS Proxy)'],
      exercise: 'Compare running an image-thumbnail generator on AWS Lambda (triggered by S3 uploads) vs a 24/7 fleet of EC2 servers.',
      quiz: [{ question: 'What is a "Cold Start" in Serverless (FaaS)?', options: ['A server running in a cold datacenter', 'Extra latency on the first invocation when the cloud provider must spin up a fresh sandbox and initialize your runtime', 'A failed DNS lookup', 'An expired JWT'], answer: 1, explain: 'Warm containers handle subsequent calls in milliseconds, while cold starts add 100 ms–2 s depending on runtime.' }],
    },
    {
      short: 'Event → Lambda', stage: 'SOLUTION', title: 'Event-triggered functions scaling from 0 to 1,000 instantly',
      body: 'An S3 image upload automatically fires a Serverless function to generate thumbnails and write metadata via RDS Proxy. Zero idle cost when nobody uploads.',
      callout: { type: 'warn', title: 'WHEN NOT TO USE FAAS', text: 'For steady 24/7 high-QPS traffic or long-running WebSockets, containers (ECS/K8s) are cheaper and avoid cold starts.' },
      changes: [{ kind: 'add', text: 'S3 Event → Serverless Function → RDS Proxy' }],
      metrics: [{ label: 'IDLE COST', value: '$0', level: 'good' }, { label: 'COLD START', value: '~200 ms', level: 'warn' }],
      nodes: placeNodes('chain4', [
        { id: 'st', type: 'storage', label: 'S3 Upload', badge: 'Trigger', role: 'Emits ObjectCreated event.' },
        { id: 'fn', type: 'worker', label: 'Lambda FaaS', badge: '0 → 1000x', role: 'Resizes image on demand.' },
        { id: 'p', type: 'lb', label: 'RDS Proxy', badge: 'Pooler', role: 'Prevents DB conn storm.' },
        { id: 'd', type: 'db', label: 'Metadata DB', badge: 'Saved', role: 'Stores thumbnail URL.' },
      ]),
      edges: [{ from: 'st', to: 'fn', active: true, label: 'Event' }, { from: 'fn', to: 'p' }, { from: 'p', to: 'd', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'event-driven-architecture', moduleIndex: 11, title: 'Event-Driven Architecture',
      subtitle: 'Build loosely coupled, resilient workflows where services react to immutable domain events.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['eda', 'events', 'kafka', 'decoupling'],
      learnGoals: ['Shift from synchronous request-reply chains to immutable domain events (`OrderPlaced`)', 'Eliminate cascading outages when downstream consumers slow down', 'Manage observability with Correlation / Trace IDs embedded in every event envelope'],
      exercise: 'In a synchronous chain A → B → C → D, if D goes down, A fails. How does Event-Driven Architecture prevent that?',
      quiz: [{ question: 'What is the biggest operational challenge of Event-Driven Architecture?', options: ['High synchronous coupling', 'Debugging and tracing distributed async flows across many consumers without a shared Trace ID and schema governance', 'Inability to scale consumers', 'Zero fault tolerance'], answer: 1, explain: 'Event-driven systems are wonderfully decoupled, but require OpenTelemetry tracing and schema registries to stay understandable.' }],
    },
    {
      short: 'Event Backbone', stage: 'SOLUTION', title: 'Immutable domain events decouple producers & consumers',
      body: 'Producers emit facts (`PaymentCaptured`) onto Kafka. Inventory, Shipping, and Notifications react independently; if Shipping is down for maintenance, events wait safely in Kafka.',
      callout: { type: 'insight', title: 'COMMANDS VS EVENTS', text: 'A Command says "ChargeCard" (targeted intent). An Event says "CardCharged" (immutable past fact anyone can observe).' },
      changes: [{ kind: 'add', text: 'Kafka Event Backbone decoupling 3 consumers' }],
      metrics: [{ label: 'COUPLING', value: 'Decoupled', level: 'good' }, { label: 'RESILIENCE', value: 'High', level: 'good' }],
      nodes: placeNodes('cluster5', [
        { id: 'p', type: 'server', label: 'Checkout', badge: 'Producer', role: 'Emits OrderPlaced.' },
        { id: 'k', type: 'stream', label: 'Kafka Bus', badge: 'Durable Log', role: 'Retains immutable events.' },
        { id: 'c1', type: 'worker', label: 'Inventory', badge: 'Reacts', role: 'Reserves stock.' },
        { id: 'c2', type: 'worker', label: 'Shipping', badge: 'Reacts', role: 'Creates label.' },
        { id: 'c3', type: 'worker', label: 'Notify', badge: 'Reacts', role: 'Sends email/push.' },
      ]),
      edges: [{ from: 'p', to: 'k', active: true }, { from: 'k', to: 'c1' }, { from: 'k', to: 'c2' }, { from: 'k', to: 'c3' }],
    }
  ),

  makePair(
    {
      id: 'peer-to-peer-p2p-architecture', moduleIndex: 11, title: 'Peer-to-Peer (P2P) Architecture',
      subtitle: 'Every participant acts as both client and server — powering BitTorrent, IPFS, and Cassandra.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['p2p', 'bittorrent', 'dht'],
      learnGoals: ['Understand how P2P bandwidth scales UP as more peers join (unlike centralized servers)', 'Use Distributed Hash Tables (DHT / Kademlia) to locate peers without a central tracker', 'Apply P2P gossip & rings in backend systems (Cassandra, Uber Kraken container distribution)'],
      exercise: 'Uber needs to deploy a 2 GB Docker image to 20,000 servers simultaneously. Why does a P2P BitTorrent-style distribution beat pulling from one registry?',
      quiz: [{ question: 'Why does P2P file distribution get FASTER rather than slower when 10,000 nodes download the same release image?', options: ['Network cables widen automatically', 'Every downloading peer simultaneously uploads chunks it already has to other peers, multiplying aggregate upload bandwidth', 'It skips checksums', 'It compresses files to zero'], answer: 1, explain: 'Each new peer contributes upload capacity instead of only draining a central server.' }],
    },
    {
      short: 'P2P Swarm', stage: 'CONCEPT', title: 'Peers share chunks directly, multiplying total bandwidth',
      body: 'Instead of 10,000 hosts hammering one origin server, peers discover neighbors via a DHT and exchange verified file chunks directly in parallel.',
      callout: { type: 'tip', title: 'REAL INFRASTRUCTURE USE', text: 'Uber (Kraken) and Dragonfly use P2P swarms to distribute multi-gigabyte container images across huge data centers in seconds.' },
      changes: [{ kind: 'add', text: 'Decentralized P2P Mesh + Chunk Verification' }],
      metrics: [{ label: 'BANDWIDTH', value: 'Scales w/ Peers', level: 'good' }, { label: 'CENTRAL SPOF', value: 'None', level: 'good' }],
      nodes: placeNodes('triangle3', [
        { id: 'p1', type: 'server', label: 'Peer 1', badge: 'Seed + Leech', role: 'Shares chunks 1–3.' },
        { id: 'p2', type: 'server', label: 'Peer 2', badge: 'Seed + Leech', role: 'Shares chunks 4–6.' },
        { id: 'p3', type: 'server', label: 'Peer 3', badge: 'Seed + Leech', role: 'Shares chunks 7–9.' },
      ]),
      edges: [{ from: 'p1', to: 'p2', kind: 'health' }, { from: 'p2', to: 'p3', kind: 'health' }, { from: 'p3', to: 'p1', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'hexagonal-architecture', moduleIndex: 11, title: 'Hexagonal (Ports & Adapters)',
      subtitle: 'Keep pure domain business logic isolated from HTTP frameworks, databases, and third-party SDKs.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['hexagonal', 'clean architecture', 'ports and adapters'],
      learnGoals: ['Place core business rules at the center with zero framework or DB imports', 'Define Ports (interfaces) and pluggable Adapters (Postgres, Stripe, REST, Kafka, In-Memory Test Mocks)', 'Swap databases or test complex domain rules in milliseconds without spinning up Docker'],
      exercise: 'How does Hexagonal Architecture let you switch payment providers from Stripe to Adyen without touching your core Checkout domain logic?',
      quiz: [{ question: 'In Hexagonal Architecture, which way do source-code dependencies point?', options: ['Domain logic imports Postgres and Express directly', 'Inward: outer Adapters (HTTP, DB, Stripe) depend on inner Domain Ports (interfaces), never the reverse', 'Circularly in both directions', 'Only toward CSS'], answer: 1, explain: 'Dependency Inversion keeps the core domain pure, portable, and trivially unit-testable.' }],
    },
    {
      short: 'Ports & Adapters', stage: 'CONCEPT', title: 'Pure Domain Core surrounded by swappable Adapters',
      body: 'Driving adapters (REST/gRPC/CLI) call inbound Ports; the pure Domain calls outbound Ports implemented by swappable Driven Adapters (Postgres, Stripe, or fast in-memory test fakes).',
      callout: { type: 'insight', title: 'TESTABILITY WIN', text: 'Running 500 domain unit tests with in-memory adapters takes < 200 ms with zero flaky database dependencies.' },
      changes: [{ kind: 'add', text: 'Inbound Adapters → Pure Domain Core → Outbound Adapters' }],
      metrics: [{ label: 'COUPLING', value: 'Inverted', level: 'good' }, { label: 'UNIT TESTS', value: 'Instant', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'in', type: 'gateway', label: 'HTTP / gRPC\nAdapter', badge: 'Driving', role: 'Translates transport to domain.' },
        { id: 'c', type: 'server', label: 'Domain Core\n(Ports)', badge: 'Pure Logic', role: 'Zero framework/DB coupling.' },
        { id: 'db', type: 'db', label: 'Postgres\nAdapter', badge: 'Driven', role: 'Implements Repository Port.' },
        { id: 'ex', type: 'shield', label: 'Stripe\nAdapter', badge: 'Driven', role: 'Swappable payment gateway.' },
      ]),
      edges: [{ from: 'in', to: 'c' }, { from: 'c', to: 'db', kind: 'health' }, { from: 'c', to: 'ex', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'cqrs', moduleIndex: 11, title: 'CQRS (Command Query Segregation)',
      subtitle: 'Separate Write models (Commands) from Read models (Queries) to optimize each side independently.',
      duration: '8 min', difficulty: 'Advanced', tags: ['cqrs', 'read model', 'eventual consistency'],
      learnGoals: ['Split write-optimized normalized stores from read-optimized denormalized projections', 'Scale Read APIs independently when read:write ratio is 100:1', 'Handle eventual consistency between Write DB and Read Views cleanly in the UI'],
      exercise: 'Give an example of a screen where CQRS read-view lag of 100 ms is totally fine vs one where it is not.',
      quiz: [{ question: 'When is CQRS worth its extra architectural complexity?', options: ['On every simple CRUD admin panel', 'When read and write workloads have dramatically different scale, latency, or schema shapes (e.g., complex analytics/search reads vs ACID writes)', 'When you have zero reads', 'To replace HTTPS'], answer: 1, explain: 'CQRS shines for high-scale asymmetric workloads, but is overkill for simple CRUD apps.' }],
    },
    {
      short: 'Command vs Query', stage: 'SOLUTION', title: 'Normalized Write DB projects asynchronously to fast Read View',
      body: 'Commands write to PostgreSQL (ACID). Events stream via Kafka to build denormalized Read Views in Redis/Elasticsearch so Query APIs serve complex screens in 8 ms with zero JOINs.',
      callout: { type: 'warn', title: 'EVENTUAL CONSISTENCY', text: 'Read Views lag by tens of milliseconds — design UIs optimistically or return the created resource directly from the Command response.' },
      changes: [{ kind: 'add', text: 'Command API → Write DB → Event Bus → Read View ← Query API' }],
      metrics: [{ label: 'READ P95', value: '8 ms', level: 'good' }, { label: 'SYNC', value: 'Eventual', level: 'warn' }],
      nodes: placeNodes('cluster5', [
        { id: 'w', type: 'server', label: 'Command API', badge: 'Writes', role: 'Handles mutations.' },
        { id: 'wdb', type: 'db', label: 'Write DB', badge: 'SQL ACID', role: 'Normalized truth.' },
        { id: 'q', type: 'stream', label: 'Event Bus', badge: 'Kafka', role: 'Streams changes.' },
        { id: 'rdb', type: 'cache', label: 'Read View', badge: 'Denormalized', role: 'Zero-JOIN projection.' },
        { id: 'r', type: 'server', label: 'Query API', badge: '8 ms Reads', role: 'Scales reads 10x.' },
      ]),
      edges: [{ from: 'w', to: 'wdb' }, { from: 'wdb', to: 'q', kind: 'health' }, { from: 'q', to: 'rdb', kind: 'health' }, { from: 'r', to: 'rdb' }],
    }
  ),

  makePair(
    {
      id: 'event-sourcing', moduleIndex: 11, title: 'Event Sourcing',
      subtitle: 'Store every state change as an immutable append-only event log — enabling full audit trails & time travel.',
      duration: '9 min', difficulty: 'Advanced', tags: ['event sourcing', 'audit log', 'snapshots'],
      learnGoals: ['Derive current state by replaying an append-only stream of domain events (`Deposited`, `Withdrawn`)', 'Use periodic Snapshots so replaying 10 million events stays fast', 'Apply Event Sourcing where auditability is mandatory (banking ledgers, inventory, Git)'],
      exercise: 'A bank account has 50,000 historical transactions. How do Snapshots prevent loading the account from replaying all 50,000 events?',
      quiz: [{ question: 'In Event Sourcing, how is the current balance of a bank account determined?', options: ['By overwriting a single mutable `balance` row and discarding history', 'By replaying (or folding) the immutable sequence of deposit/withdrawal events — accelerated with periodic snapshots', 'By asking DNS', 'By guessing'], answer: 1, explain: 'The event log IS the source of truth; snapshots cache state every N events so replay only reads recent deltas.' }],
    },
    {
      short: 'Event Store', stage: 'CONCEPT', title: 'Immutable Event Log + Snapshots + Projections',
      body: 'Every change appends an immutable event to the Event Store. Snapshots speed up rehydration, while Projections materialize read-friendly views for queries and audits.',
      callout: { type: 'insight', title: 'TIME TRAVEL & AUDIT', text: 'You can reconstruct exact system state at any timestamp in history or build brand-new read views retroactively from old events.' },
      changes: [{ kind: 'add', text: 'Append-Only Event Store + Snapshots + Projections' }],
      metrics: [{ label: 'AUDIT TRAIL', value: '100% Exact', level: 'good' }, { label: 'REHYDRATE', value: 'Snapshot + Δ', level: 'good' }],
      nodes: placeNodes('chain4', [
        { id: 'c', type: 'server', label: 'Command', badge: 'Validate', role: 'Emits immutable event.' },
        { id: 'es', type: 'stream', label: 'Event Store', badge: 'Append-Only', role: 'Permanent log of facts.' },
        { id: 'sn', type: 'storage', label: 'Snapshots', badge: 'Every 1k', role: 'Fast state recovery.' },
        { id: 'pr', type: 'db', label: 'Read Views', badge: 'Projected', role: 'Optimized query tables.' },
      ]),
      edges: [{ from: 'c', to: 'es', active: true }, { from: 'es', to: 'sn', kind: 'health' }, { from: 'es', to: 'pr', kind: 'health' }],
    }
  ),

  // ======================== MODULE 12: MICROSERVICES PATTERNS ========================
  makePair(
    {
      id: 'service-discovery', moduleIndex: 12, title: 'Service Discovery (Client vs Server-Side)',
      subtitle: 'Dynamically locate ephemeral container IPs as pods auto-scale, crash, and restart.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['service discovery', 'consul', 'coredns', 'kubernetes'],
      learnGoals: ['Understand why hardcoded IP addresses break in auto-scaling container environments', 'Compare Client-Side Discovery (Eureka) vs Server-Side Discovery (Kubernetes CoreDNS / ALB)', 'Use heartbeats / health probes so the Service Registry evicts dead pods immediately'],
      exercise: 'In Kubernetes, how does calling `http://payment-service` automatically reach healthy pods without you tracking pod IPs?',
      quiz: [{ question: 'What role does a Service Registry (Consul, etcd, Kubernetes Services) play in microservices?', options: ['Stores user passwords', 'Maintains an up-to-date directory of healthy service instance IP:Port endpoints as containers scale up and down', 'Compiles JavaScript', 'Replaces databases'], answer: 1, explain: 'Dynamic registries track ephemeral container IPs and remove unhealthy instances automatically.' }],
    },
    {
      short: 'Dynamic Registry', stage: 'SOLUTION', title: 'Services self-register; callers resolve healthy IPs dynamically',
      body: 'As Payment pods scale from 2 to 10, they register with the Service Registry (Consul / K8s DNS). Order Service discovers only healthy endpoints with zero hardcoded IPs.',
      callout: { type: 'tip', title: 'KUBERNETES BUILT-IN', text: 'In Kubernetes, CoreDNS + kube-proxy provide server-side service discovery automatically via ClusterIP Services.' },
      changes: [{ kind: 'add', text: 'Service Registry + Automatic Health Deregistration' }],
      metrics: [{ label: 'STATIC IPs', value: '0', level: 'good' }, { label: 'DISCOVERY', value: 'Dynamic DNS', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 's', type: 'server', label: 'Order Svc', badge: 'Lookup', role: 'Resolves `payment-svc`.' },
        { id: 'r', type: 'dns', label: 'Service\nRegistry', badge: 'Consul / K8s', role: 'Tracks live healthy pods.' },
        { id: 'p1', type: 'server', label: 'Pay Pod 1', badge: '10.0.1.4', role: 'Registered & healthy.' },
        { id: 'p2', type: 'server', label: 'Pay Pod 2', badge: '10.0.1.9', role: 'Registered & healthy.' },
      ]),
      edges: [{ from: 's', to: 'r', label: 'Resolve' }, { from: 'r', to: 'p1', kind: 'health' }, { from: 'r', to: 'p2', kind: 'health' }],
    }
  ),

  makePair(
    {
      id: 'api-gateway-pattern', moduleIndex: 12, title: 'API Gateway Pattern',
      subtitle: 'Centralize auth, rate limiting, TLS, logging, and routing at one hardened edge door.',
      duration: '8 min', difficulty: 'Beginner', tags: ['api gateway', 'kong', 'envoy'],
      learnGoals: ['Consolidate cross-cutting concerns (JWT Auth, Rate Limiting, CORS, TLS, Metrics) in one place', 'Shield internal microservices from direct public internet exposure', 'Avoid turning the Gateway into a bloated monolith packed with business logic'],
      exercise: 'Why is putting complex checkout discount math inside your API Gateway an anti-pattern?',
      quiz: [{ question: 'Which responsibility belongs INSIDE an API Gateway?', options: ['Complex billing business rules', 'TLS termination, JWT authentication, rate limiting, request routing, and observability headers', 'Direct SQL table migrations', 'Machine learning model training'], answer: 1, explain: 'Gateways handle cross-cutting edge concerns cleanly; business logic belongs in domain services.' }],
    },
    {
      short: 'Unified Edge', stage: 'SOLUTION', title: 'One hardened entry point for cross-cutting concerns',
      body: 'Instead of duplicating auth, rate limiting, and TLS code across 30 microservices, the API Gateway enforces them uniformly at the edge and forwards clean internal traffic.',
      callout: { type: 'warn', title: 'HA GATEWAY', text: 'Always run multiple stateless API Gateway replicas behind a Load Balancer so the gateway itself is never a SPOF.' },
      changes: [{ kind: 'add', text: 'API Gateway (Auth + Rate Limit + Routing)' }],
      metrics: [{ label: 'CROSS-CUTTING', value: 'Centralized', level: 'good' }, { label: 'INTERNAL', value: 'Shielded', level: 'good' }],
      nodes: placeNodes('cluster5', [
        { id: 'u', type: 'users', label: 'Clients', sub: 'HTTPS', role: 'Single domain.' },
        { id: 'gw', type: 'gateway', label: 'API Gateway', badge: 'Auth + Limit', role: 'Kong / Envoy / AWS APIGW.' },
        { id: 's1', type: 'server', label: 'Users Svc', badge: 'Internal', role: 'Clean business logic.' },
        { id: 's2', type: 'server', label: 'Orders Svc', badge: 'Internal', role: 'Clean business logic.' },
        { id: 's3', type: 'server', label: 'Search Svc', badge: 'Internal', role: 'Clean business logic.' },
      ]),
      edges: [{ from: 'u', to: 'gw' }, { from: 'gw', to: 's1' }, { from: 'gw', to: 's2' }, { from: 'gw', to: 's3' }],
    }
  ),

  makePair(
    {
      id: 'backend-for-frontend', moduleIndex: 12, title: 'Backend for Frontend (BFF)',
      subtitle: 'Dedicated lightweight aggregation layers tailored separately for Web, iOS/Android, and TV.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['bff', 'mobile', 'aggregation'],
      learnGoals: ['Tailor payloads per client: compact battery-friendly JSON for mobile vs rich views for web', 'Aggregate 5 internal microservice calls into 1 fast client round-trip', 'Let Web and Mobile teams evolve their BFF independently without breaking each other'],
      exercise: 'Netflix serves Smart TVs, iOS phones, and Desktop Browsers. Why does a single generic API Gateway fail to optimize all three?',
      quiz: [{ question: 'What problem does the Backend for Frontend (BFF) pattern solve?', options: ['Replacing databases', 'Preventing one bloated general-purpose gateway from making conflicting compromises between Web, Mobile, and TV payload needs', 'Removing HTTPS', 'Running SQL in the browser'], answer: 1, explain: 'Each client platform gets a thin, tailored BFF owned by that frontend team.' }],
    },
    {
      short: 'Web & Mobile BFF', stage: 'SOLUTION', title: 'Tailored BFF per client platform aggregating downstream calls',
      body: 'Mobile BFF strips heavy fields and merges 4 internal calls into 1 compact response over cellular networks; Web BFF serves richer dashboard data — both sharing the same core services.',
      callout: { type: 'tip', title: 'KEEP BFFS THIN', text: 'BFFs should aggregate, filter, and format — keep core business rules inside shared domain microservices.' },
      changes: [{ kind: 'add', text: 'Web BFF + Mobile BFF over shared Core Services' }],
      metrics: [{ label: 'MOBILE PAYLOAD', value: '-65% Size', level: 'good' }, { label: 'ROUND TRIPS', value: '1 Call', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'm', type: 'users', label: 'Mobile & Web', sub: 'Different UX', role: 'Distinct payload needs.' },
        { id: 'b1', type: 'gateway', label: 'Mobile BFF', badge: 'Compact', role: 'Aggregates for iOS/Android.' },
        { id: 'b2', type: 'gateway', label: 'Web BFF', badge: 'Rich JSON', role: 'Aggregates for desktop.' },
        { id: 'c', type: 'server', label: 'Core Services', badge: 'Shared', role: 'Orders, Catalog, Profile.' },
      ]),
      edges: [{ from: 'm', to: 'b1', label: 'Mobile' }, { from: 'm', to: 'b2', label: 'Web' }, { from: 'b1', to: 'c' }, { from: 'b2', to: 'c' }],
    }
  ),

  makePair(
    {
      id: 'sidecar-pattern', moduleIndex: 12, title: 'Sidecar Pattern',
      subtitle: 'Attach a co-located helper container (Envoy, log shipper) next to every app container.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['sidecar', 'envoy', 'kubernetes'],
      learnGoals: ['Offload mTLS, retries, circuit breaking, and log shipping to a co-located localhost sidecar', 'Keep infrastructure concerns language-agnostic across Go, Java, Python, and Node services', 'Recognize the trade-off: extra RAM/CPU per pod across large clusters'],
      exercise: 'Your company runs services in Go, Python, and Java. Why is shipping mTLS & tracing in an Envoy Sidecar easier than maintaining 3 separate SDK libraries?',
      quiz: [{ question: 'Why does a Sidecar container communicate with its main application container with near-zero latency?', options: ['They use satellites', 'They share the same Pod/host network namespace and communicate over `localhost` loopback', 'They skip TCP completely', 'They share one database'], answer: 1, explain: 'Co-location inside the same Kubernetes Pod gives sub-millisecond localhost communication and shared lifecycle.' }],
    },
    {
      short: 'Pod Sidecar', stage: 'CONCEPT', title: 'Language-agnostic helper co-located inside every Pod',
      body: 'The app container writes plain HTTP/logs to localhost. Its Envoy/FluentBit Sidecar handles mTLS encryption, retries, telemetry export, and log forwarding transparently.',
      callout: { type: 'insight', title: 'FOUNDATION OF SERVICE MESH', text: 'The Sidecar pattern is the building block that makes Service Meshes like Istio and Linkerd possible.' },
      changes: [{ kind: 'add', text: 'App Container + Co-located Envoy Sidecar in Pod' }],
      metrics: [{ label: 'LOCAL HOP', value: '< 0.2 ms', level: 'good' }, { label: 'LANGUAGES', value: 'Any (Polyglot)', level: 'good' }],
      nodes: placeNodes('chain3', [
        { id: 'a', type: 'server', label: 'App Container', badge: 'Go / Python', role: 'Pure business code.' },
        { id: 'sc', type: 'shield', label: 'Envoy Sidecar', badge: 'localhost', role: 'mTLS, retries, tracing.' },
        { id: 'm', type: 'monitor', label: 'Peers & OTel', badge: 'Encrypted', role: 'Secure mesh traffic.' },
      ]),
      edges: [{ from: 'a', to: 'sc', label: 'localhost' }, { from: 'sc', to: 'm', kind: 'health', label: 'mTLS' }],
    }
  ),

  defineLesson({
    id: 'circuit-breaker-pattern', moduleIndex: 12, title: 'Circuit Breaker Pattern',
    subtitle: 'Trip OPEN and fail fast when a downstream dependency hangs, preventing cascading outages.',
    duration: '11 min', difficulty: 'Advanced', tags: ['circuit breaker', 'fail-fast', 'resilience'],
    learnGoals: ['Trace Closed → Open (Fail-Fast) → Half-Open (Recovery Probe) state transitions', 'Prevent slow dependencies from exhausting caller thread pools', 'Provide graceful fallbacks (cached data, queued retry) while the breaker is open'],
    exercise: 'Payment Service starts timing out on 80% of calls. Describe exact thresholds to trip OPEN, wait duration, and Half-Open probe count to close again.',
    quiz: [
      { question: 'What happens in the HALF-OPEN state of a Circuit Breaker?', options: ['100% of traffic floods back immediately', 'A small number of probe requests are allowed through; if they succeed, the breaker closes, otherwise it trips back OPEN', 'The service shuts down permanently', 'All caches are deleted'], answer: 1, explain: 'Half-Open safely tests whether the downstream service has truly recovered before restoring full load.' },
      { question: 'Why is a SLOW dependency (30s hang) often worse than a DEAD dependency (instant connection refused)?', options: ['Instant errors are slower', 'Slow calls hold onto caller threads and sockets until the caller’s own pool runs dry, causing Cascading Failure', 'TCP ignores slow calls', 'Dead servers use more CPU'], answer: 1, explain: 'Strict timeouts + Circuit Breakers break the cascading thread-exhaustion chain.' },
    ],
    steps: [
      {
        short: 'Cascade Hang', stage: 'PROBLEM', title: 'A slow Payment Service exhausts Order Service threads',
        body: 'Payment stalls for 30s per call. Without timeouts or a Circuit Breaker, every Order Service thread blocks waiting on Payment — bringing down unrelated Order endpoints too.',
        callout: { type: 'warn', title: 'SLOW > DEAD', text: 'A hanging dependency steals caller threads far faster than an instant 503 error.' },
        changes: [{ kind: 'mod', text: 'Payment Latency 80 ms → 30 s · Order Pool 100% full' }],
        metrics: [{ label: 'PAYMENT', value: '30 s Hang', level: 'bad' }, { label: 'ORDER POOL', value: '100% Full', level: 'bad' }],
        nodes: placeNodes('chain3', [
          { id: 'u', type: 'users', label: 'Clients', sub: 'Blocked', role: 'Entire Order API hangs.' },
          { id: 's1', type: 'server', label: 'Order Svc', badge: 'Threads Full', alert: 'CASCADE FAIL', status: 'hot', role: 'Starved waiting on Payment.' },
          { id: 's2', type: 'server', label: 'Payment Svc', badge: '30s Hang', status: 'hot', role: 'Overloaded downstream.' },
        ]),
        edges: [{ from: 'u', to: 's1', kind: 'heavy' }, { from: 's1', to: 's2', kind: 'fail', active: true, label: 'Waiting 30s...' }],
      },
      {
        short: 'Trip OPEN', stage: 'SOLUTION', title: 'Trip OPEN & Fail-Fast in 1 ms',
        body: 'Once Payment error/timeout rate exceeds 50%, the Circuit Breaker trips OPEN. Calls return a graceful fallback in 1 ms — keeping Order Service healthy while Payment recovers.',
        callout: { type: 'insight', title: 'PROTECT BOTH SIDES', text: 'Failing fast saves caller threads AND stops hammering the struggling dependency.' },
        changes: [{ kind: 'add', text: 'Circuit Breaker (OPEN → 1 ms Fallback)' }, { kind: 'mod', text: 'Order Service CPU recovers to 30%' }],
        metrics: [{ label: 'BREAKER', value: 'OPEN', level: 'warn' }, { label: 'FAIL-FAST', value: '1 ms', level: 'good' }, { label: 'ORDER SVC', value: 'Healthy', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: 'Clients', sub: 'Graceful UX', role: 'Other features stay live.' },
          { id: 's1', type: 'server', label: 'Order Svc', badge: '30% CPU', role: 'Threads protected.' },
          { id: 'cb', type: 'shield', label: 'Circuit\nBreaker', badge: 'OPEN', status: 'warn', role: 'Short-circuits failing calls.' },
          { id: 's2', type: 'server', label: 'Payment Svc', badge: 'Recovering', status: 'down', role: 'Given time to heal.' },
        ]),
        edges: [{ from: 'u', to: 's1' }, { from: 's1', to: 'cb', kind: 'health', label: '1ms Fallback' }, { from: 'cb', to: 's2', kind: 'fail', dim: true, static: true }],
      },
      {
        short: 'Half-Open Probe', stage: 'RECAP', title: 'Half-Open probes verify recovery before closing',
        body: 'After a 30-second cooldown, the breaker enters HALF-OPEN and sends 5 test probes. All 5 succeed cleanly → breaker returns to CLOSED and restores full traffic.',
        callout: { type: 'tip', title: 'RESILIENCE STACK', text: 'Pair Circuit Breakers with strict Timeouts, Bulkheads, and Jittered Retries.' },
        changes: [{ kind: 'mod', text: '5/5 Half-Open probes pass → Breaker CLOSED' }],
        metrics: [{ label: 'BREAKER', value: 'CLOSED ✓', level: 'good' }, { label: 'PAYMENT', value: '85 ms', level: 'good' }],
        nodes: placeNodes('chain4', [
          { id: 'u', type: 'users', label: 'Clients', sub: 'Normal Flow', role: 'Checkout restored.' },
          { id: 's1', type: 'server', label: 'Order Svc', badge: 'Healthy', role: 'Normal latency.' },
          { id: 'cb', type: 'shield', label: 'Circuit\nBreaker', badge: 'CLOSED ✓', role: 'Probes succeeded.' },
          { id: 's2', type: 'server', label: 'Payment Svc', badge: '85 ms OK', role: 'Fully recovered.' },
        ]),
        edges: [{ from: 'u', to: 's1' }, { from: 's1', to: 'cb', kind: 'health' }, { from: 'cb', to: 's2', kind: 'health', active: true, label: 'Probes OK' }],
      },
    ],
  }),

  makePair(
    {
      id: 'bulkhead-pattern', moduleIndex: 12, title: 'Bulkhead Pattern',
      subtitle: 'Partition thread pools and connection pools like watertight ship compartments to contain failures.',
      duration: '7 min', difficulty: 'Intermediate', tags: ['bulkhead', 'isolation', 'thread pool'],
      learnGoals: ['Isolate pools per downstream dependency so one stalled service only fills its own compartment', 'Apply Bulkheads at thread-pool, DB-pool, and tenant/cell levels', 'Combine Bulkheads + Timeouts + Circuit Breakers for rock-solid isolation'],
      exercise: 'Your app calls both critical Checkout API and non-critical Recommendations API. How do separate thread pools prevent Recommendations from taking down Checkout?',
      quiz: [{ question: 'Where does the name "Bulkhead Pattern" come from, and what does it do?', options: ['Database partitioning only', 'Watertight ship compartments: isolating resource pools (threads/connections) per dependency so one leak cannot sink the whole service', 'Compressing HTTP headers', 'Encrypting TLS traffic'], answer: 1, explain: 'If Recommendations stalls and fills all 10 of its threads, Checkout’s dedicated 40 threads stay 100% unaffected.' }],
    },
    {
      short: 'Isolated Pools', stage: 'SOLUTION', title: 'Dedicated pools contain slow-dependency blast radius',
      body: 'Split Order Service’s worker pool: 40 threads dedicated to Checkout, 10 threads to Recommendations. Even if Recommendations hangs completely, Checkout never drops a single request.',
      callout: { type: 'tip', title: 'CELL-BASED ARCHITECTURE', text: 'At AWS scale, Bulkheads evolve into Cells — completely isolated shards of the entire stack serving subsets of customers.' },
      changes: [{ kind: 'add', text: 'Isolated Thread Pools (40 Checkout / 10 Recs)' }],
      metrics: [{ label: 'CHECKOUT', value: '100% Up', level: 'good' }, { label: 'RECS POOL', value: 'Contained', level: 'warn' }],
      nodes: placeNodes('fan4', [
        { id: 's', type: 'server', label: 'Order Svc', badge: 'Bulkheaded', role: 'Separate resource pools.' },
        { id: 'p', type: 'shield', label: 'Pool Guard', badge: '40 | 10', role: 'Enforces compartment limits.' },
        { id: 'c', type: 'server', label: 'Checkout\n(40 threads)', badge: 'Healthy', role: 'Unaffected by Recs stall.' },
        { id: 'r', type: 'server', label: 'Recs\n(10 threads)', alert: 'FULL (10/10)', status: 'hot', role: 'Failure isolated here.' },
      ]),
      edges: [{ from: 's', to: 'p' }, { from: 'p', to: 'c', kind: 'health', active: true }, { from: 'p', to: 'r', kind: 'fail' }],
    }
  ),

  makePair(
    {
      id: 'strangler-fig-pattern', moduleIndex: 12, title: 'Strangler Fig Migration Pattern',
      subtitle: 'Incrementally migrate a legacy monolith to new services route-by-route with zero big-bang risk.',
      duration: '8 min', difficulty: 'Intermediate', tags: ['strangler fig', 'migration', 'legacy'],
      learnGoals: ['Place a routing facade/proxy in front of the legacy monolith', 'Extract one bounded domain at a time (e.g., `/search` → `/payments`) and shift traffic incrementally', 'Avoid catastrophic "big-bang rewrites" while delivering value continuously'],
      exercise: 'You have a 10-year-old monolith. Which domain should you strangle first: the core tangled billing engine or a cleanly bounded notification/search module?',
      quiz: [{ question: 'Why is the Strangler Fig pattern dramatically safer than a "big-bang rewrite" of a legacy monolith?', options: ['It requires no testing', 'It migrates one route/domain at a time behind a proxy so you validate in production incrementally and can roll back any single route instantly', 'It deletes the old database on day 1', 'It freezes all product features for 2 years'], answer: 1, explain: 'Incremental cutover keeps risk tiny and delivers production benefits from week one.' }],
    },
    {
      short: 'Incremental Cutover', stage: 'SOLUTION', title: 'Proxy shifts routes from Legacy Monolith to New Services',
      body: 'An edge facade routes `/search` to the newly extracted Search Microservice while `/orders` and `/users` stay on the Legacy Monolith until ready to migrate.',
      callout: { type: 'insight', title: 'SHADOW TRAFFIC', text: 'Mirror live read traffic to the new service first ("dark launch") and diff its outputs against the legacy monolith before cutting over.' },
      changes: [{ kind: 'add', text: 'Strangler Proxy routing /search → New Svc' }],
      metrics: [{ label: 'MIGRATED', value: '/search (100%)', level: 'good' }, { label: 'RISK', value: 'Incremental', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'u', type: 'users', label: 'Clients', sub: 'Unchanged URL', role: 'Unaware of migration.' },
        { id: 'p', type: 'gateway', label: 'Strangler\nFacade', badge: 'Route Split', role: 'Shifts endpoints gradually.' },
        { id: 'n', type: 'server', label: 'New Search\nService', badge: 'Extracted', role: 'Modern microservice.' },
        { id: 'l', type: 'db', label: 'Legacy\nMonolith', badge: 'Shrinking', status: 'warn', role: 'Retires route by route.' },
      ]),
      edges: [{ from: 'u', to: 'p' }, { from: 'p', to: 'n', kind: 'health', active: true, label: '/search' }, { from: 'p', to: 'l', label: '/* legacy' }],
    }
  ),

  makePair(
    {
      id: 'service-mesh', moduleIndex: 12, title: 'Service Mesh (Istio / Envoy)',
      subtitle: 'Zero-trust mTLS, traffic shaping, retries, and telemetry across every service-to-service hop.',
      duration: '8 min', difficulty: 'Advanced', tags: ['service mesh', 'istio', 'mtls', 'envoy'],
      learnGoals: ['Separate Data Plane (Envoy Sidecars intercepting traffic) from Control Plane (Istio pushing policies/certs)', 'Get automatic mutual TLS (mTLS) rotation, canary splits, and distributed traces without app code changes', 'Weigh benefits against operational complexity (only adopt at 20+ microservices)'],
      exercise: 'When is adopting Istio / Service Mesh premature for a team?',
      quiz: [{ question: 'In a Service Mesh (like Istio), what is the difference between the Control Plane and the Data Plane?', options: ['Control Plane handles user HTTP requests directly', 'Data Plane (Envoy sidecars) proxies actual network packets; Control Plane distributes routing policies, mTLS certificates, and config to all sidecars', 'They are the same binary', 'Data Plane only runs in browsers'], answer: 1, explain: 'If the Control Plane briefly restarts, existing Data Plane sidecars keep routing traffic smoothly.' }],
    },
    {
      short: 'Mesh Planes', stage: 'CONCEPT', title: 'Control Plane configures mTLS & routing on Data Plane sidecars',
      body: 'Istio Control Plane pushes short-lived mTLS certificates and canary rules to every Envoy Sidecar. Services talk plain HTTP locally while every wire packet is encrypted and traced automatically.',
      callout: { type: 'warn', title: 'COMPLEXITY BUDGET', text: 'If you have 5 services, a Service Mesh adds more overhead than value. Adopt it when managing 20+ polyglot services needing zero-trust mTLS.' },
      changes: [{ kind: 'add', text: 'Istio Control Plane + Envoy Data Plane (mTLS)' }],
      metrics: [{ label: 'SECURITY', value: 'Zero-Trust mTLS', level: 'good' }, { label: 'APP CODE', value: '0 Changes', level: 'good' }],
      nodes: placeNodes('fan4', [
        { id: 'cp', type: 'monitor', label: 'Control Plane\n(Istio)', badge: 'Policies/Certs', role: 'Pushes config & mTLS certs.' },
        { id: 'e1', type: 'shield', label: 'Order +\nEnvoy', badge: 'Data Plane', role: 'Encrypts outbound call.' },
        { id: 'e2', type: 'shield', label: 'Payment +\nEnvoy', badge: 'Data Plane', role: 'Verifies peer cert.' },
        { id: 't', type: 'monitor', label: 'Telemetry', badge: 'Auto Traces', role: 'Golden signals for free.' },
      ]),
      edges: [{ from: 'cp', to: 'e1', label: 'Config' }, { from: 'cp', to: 'e2', label: 'Config' }, { from: 'e1', to: 'e2', kind: 'health', active: true, label: 'mTLS' }, { from: 'e2', to: 't', dim: true }],
    }
  ),
];
