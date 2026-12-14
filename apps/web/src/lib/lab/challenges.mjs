/**
 * 20 Real-World Company System Design Challenges (LeetCode-Style Arena).
 * Every challenge models an authentic production traffic spike, outage, or scaling milestone.
 */
export const CHALLENGE_CATEGORIES = [
  'All',
  'E-Commerce',
  'Fintech',
  'Social & Media',
  'AI & APIs',
  'SaaS & Mobility',
  'Incidents & Security',
];

export const CHALLENGES = [
  // ==================== 1. E-COMMERCE ====================
  {
    id: 'flash-sale',
    category: 'E-Commerce',
    company: 'Shopee / TikTok Shop',
    title: 'Flash-Sale Checkout Spike',
    difficulty: 'Intermediate',
    summary: 'Survive a 24,000 RPS midnight flash drop (80% reads / 20% writes) under 120 ms p95 with zero SPOF and async order notifications.',
    workload: { rps: 24000, readRatio: 0.80, botRatio: 0.05 },
    targets: { maxP95Ms: 120, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, maxCostUsd: 2600 },
    requirements: [
      'Serve product catalog reads (80%) and checkout writes (20%) up to 24,000 RPS peak',
      'Keep p95 latency ≤ 120 ms and error rate ≤ 0.5% under peak traffic',
      'Eliminate Single Points of Failure (survive 1 API server crashing during peak)',
      'Decouple order confirmation side-effects asynchronously via Queue + Worker',
      'Stay within monthly infrastructure budget ≤ $2,600/mo',
    ],
    hints: [
      'Put a CDN Edge in front of Load Balancer to absorb 55% of public reads.',
      'Add Load Balancer + 3 Order APIs so Chaos Failover still handles load smoothly.',
      'Connect APIs → Redis Cache + 2 Primary DBs, and wire DB → Message Queue → Async Worker.',
    ],
  },
  {
    id: 'concert-ticket-drop',
    category: 'E-Commerce',
    company: 'Ticketmaster',
    title: 'Concert Ticket Drop & Scalper Flood',
    difficulty: 'Advanced',
    summary: 'A global stadium tour goes on sale at 45,000 RPS — 40% is automated scalper bots. Block bots at the edge, hold seats reliably, and stay under 110 ms p95.',
    workload: { rps: 45000, readRatio: 0.85, botRatio: 0.40 },
    targets: { maxP95Ms: 110, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, requireRateLimit: true, maxCostUsd: 3100 },
    requirements: [
      'Absorb 45,000 RPS total traffic where 40% is automated ticket-scalping bots',
      'Shed malicious bot requests at the edge using a Rate Limiter / WAF',
      'Keep legitimate buyer p95 ≤ 110 ms and error rate ≤ 0.5%',
      'Decouple e-ticket PDF generation via Queue + Async Worker with Zero SPOF',
    ],
    hints: [
      'Chain Client → CDN Edge → Rate Limiter → Load Balancer to strip both static reads and 92% of bots.',
      'Scale behind LB with 3–4 Order APIs connected to Redis Cache + 2 Primary DBs.',
      'Add Message Queue → Async Worker off Primary DB for async ticket issuance.',
    ],
  },
  {
    id: 'black-friday-catalog',
    category: 'E-Commerce',
    company: 'Amazon / Lazada',
    title: 'Black Friday Product Catalog Surge',
    difficulty: 'Beginner',
    summary: 'Millions of shoppers browse deals simultaneously (35,000 RPS, 96% reads / 4% writes). Keep catalog pages snappy under 75 ms p95 on a tight $2,200/mo budget.',
    workload: { rps: 35000, readRatio: 0.96, botRatio: 0.0 },
    targets: { maxP95Ms: 75, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, maxCostUsd: 2200 },
    requirements: [
      'Handle 35,000 RPS browse-heavy traffic (96% reads / 4% writes)',
      'Deliver fast page loads with p95 latency ≤ 75 ms and error rate ≤ 0.5%',
      'Maintain Zero SPOF across the API layer',
      'Stay cost-efficient under $2,200/mo',
    ],
    hints: [
      'CDN Edge absorbs 55% of reads right at the edge — huge savings on API pods!',
      'Use Load Balancer + 3 Order APIs + Redis Cache + 1 Primary DB (under $1,900/mo total!).',
    ],
  },
  {
    id: 'livestream-flash-cart',
    category: 'E-Commerce',
    company: 'TikTok Live Commerce',
    title: 'Live-Stream Shopping Flash Cart',
    difficulty: 'Advanced',
    summary: 'An influencer drops a 5-minute deal causing 30,000 RPS (75% reads / 25% cart writes, 15% bot traffic). Scale writes and keep checkout under 115 ms p95.',
    workload: { rps: 30000, readRatio: 0.75, botRatio: 0.15 },
    targets: { maxP95Ms: 115, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3200 },
    requirements: [
      'Handle 30,000 RPS with heavy 25% write ratio during live-stream coupon drops',
      'Keep p95 ≤ 115 ms and error rate ≤ 0.5% with Zero SPOF',
      'Decouple livestream inventory/notification events via Message Queue + Async Worker',
      'Stay within $3,200/mo infrastructure budget',
    ],
    hints: [
      'Combine CDN Edge + Rate Limiter in front of Load Balancer to trim read & bot load.',
      'Use 3 Order APIs + Redis Cache + 3 Primary DBs (to absorb 25% write load) + Queue + Worker.',
    ],
  },

  // ==================== 2. FINTECH ====================
  {
    id: 'payment-ledger',
    category: 'Fintech',
    company: 'Stripe / Adyen',
    title: 'High-Throughput Order & Payment API',
    difficulty: 'Advanced',
    summary: 'Process 12,000 RPS with heavy writes (40% read / 60% write), < 140 ms p95, < 0.1% error, zero SPOF, and decoupled Queue + Worker receipts.',
    workload: { rps: 12000, readRatio: 0.40, botRatio: 0.0 },
    targets: { maxP95Ms: 140, maxErrorPct: 0.1, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3100 },
    requirements: [
      'Sustain 12,000 RPS write-heavy ledger traffic (40% read / 60% write)',
      'Strict reliability: p95 ≤ 140 ms and error rate ≤ 0.1%',
      'Zero SPOF: survive 1 API crash seamlessly',
      'Decouple receipts/webhooks using Message Queue → Async Worker',
    ],
    hints: [
      'Add Load Balancer + 3 Order APIs (2 survive Chaos Failover).',
      'Writes weigh 1.6× on SQL — use 3 Primary DBs + Redis Cache so DBs stay comfortably under 100%.',
      'Wire Primary DB → Message Queue → Async Worker.',
    ],
  },
  {
    id: 'realtime-fraud-scoring',
    category: 'Fintech',
    company: 'Visa / Revolut',
    title: 'Real-Time Fraud Scoring Gateway',
    difficulty: 'Advanced',
    summary: 'Score 16,000 card transactions/sec (65% feature reads / 35% decision writes) in under 90 ms p95 before card networks time out.',
    workload: { rps: 16000, readRatio: 0.65, botRatio: 0.0 },
    targets: { maxP95Ms: 90, maxErrorPct: 0.1, requireZeroSpof: true, requireAsync: false, maxCostUsd: 2900 },
    requirements: [
      'Score 16,000 RPS (65% velocity feature reads / 35% audit writes)',
      'Ultra-strict payment timeout: p95 ≤ 90 ms and error rate ≤ 0.1%',
      'Zero SPOF across compute tier',
      'Keep monthly infra cost ≤ $2,900/mo',
    ],
    hints: [
      'Use CDN or direct LB → 4 Order APIs → Redis Cache (feature store) + 2–3 Primary DBs.',
      'Avoid unnecessary latency hops; Redis Cache keeps read latency ultra-low.',
    ],
  },
  {
    id: 'payday-disbursement',
    category: 'Fintech',
    company: 'Banking / Payroll',
    title: 'Payday Salary Disbursement Spike',
    difficulty: 'Intermediate',
    summary: 'At 09:00 on the 1st of the month, corporate payroll batches trigger 10,000 RPS (30% read / 70% write). Handle heavy ledger writes and async SMS alerts.',
    workload: { rps: 10000, readRatio: 0.30, botRatio: 0.0 },
    targets: { maxP95Ms: 150, maxErrorPct: 0.1, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3100 },
    requirements: [
      'Process 10,000 RPS write-dominant payroll transfers (70% writes)',
      'Keep p95 ≤ 150 ms and error rate ≤ 0.1%',
      'Zero SPOF across API tier',
      'Offload SMS/email salary notifications to Message Queue → Async Worker',
    ],
    hints: [
      'Load Balancer + 3 Order APIs handle 10k RPS even when 1 API dies in Chaos Test.',
      '7,000 writes/s × 1.6 = 11,200 DB units — use 3 Primary DBs + Redis Cache + Queue + Worker.',
    ],
  },
  {
    id: 'crypto-ticker-book',
    category: 'Fintech',
    company: 'Binance / Coinbase',
    title: 'Crypto Price Ticker & Trading Bot Surge',
    difficulty: 'Advanced',
    summary: 'Sudden market volatility triggers 48,000 RPS (92% price reads / 8% orders) with 25% abusive HFT scraper bots. Protect the matching engine under 85 ms p95.',
    workload: { rps: 48000, readRatio: 0.92, botRatio: 0.25 },
    targets: { maxP95Ms: 85, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, requireRateLimit: true, maxCostUsd: 2800 },
    requirements: [
      'Handle 48,000 RPS with 25% abusive scraper bot traffic',
      'Require Rate Limiter / WAF to protect origin APIs from scraper floods',
      'Keep p95 ≤ 85 ms and Zero SPOF within $2,800/mo budget',
    ],
    hints: [
      'Client → CDN Edge → Rate Limiter → Load Balancer slashes origin load by >60%.',
      'Connect LB → 4 Order APIs → Redis Cache + 2 Primary DBs.',
    ],
  },

  // ==================== 3. SOCIAL & MEDIA ====================
  {
    id: 'viral-feed',
    category: 'Social & Media',
    company: 'X / Threads',
    title: 'Viral Social News Feed',
    difficulty: 'Beginner',
    summary: 'Handle 40,000 RPS (95% reads / 5% writes) under 80 ms p95 with zero SPOF by offloading reads via CDN, Redis Cache, and Read Replicas.',
    workload: { rps: 40000, readRatio: 0.95, botRatio: 0.0 },
    targets: { maxP95Ms: 80, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, maxCostUsd: 2400 },
    requirements: [
      'Handle 40,000 RPS read-heavy feed traffic (95% reads / 5% writes)',
      'Maintain ultra-fast p95 latency ≤ 80 ms and error rate ≤ 0.5%',
      'Survive a single API node crash without dropping traffic (Zero SPOF)',
      'Keep total infrastructure cost ≤ $2,400/mo',
    ],
    hints: [
      'Place CDN Edge right after Client to shed 55% of read load.',
      'Add Load Balancer + 4 Order APIs + Redis Cache + Primary DB + Read Replica.',
    ],
  },
  {
    id: 'breaking-news-storm',
    category: 'Social & Media',
    company: 'BBC / CNN',
    title: 'Breaking News Homepage Storm',
    difficulty: 'Beginner',
    summary: 'A major global event sends 55,000 RPS (98% article reads / 2% CMS publishes) to your news portal. Keep p95 ≤ 70 ms without blowing the budget.',
    workload: { rps: 55000, readRatio: 0.98, botRatio: 0.0 },
    targets: { maxP95Ms: 70, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, maxCostUsd: 2700 },
    requirements: [
      'Survive 55,000 RPS (98% reads / 2% editorial writes)',
      'Keep p95 latency ≤ 70 ms with Zero SPOF',
      'Stay within $2,700/mo budget',
    ],
    hints: [
      'CDN Edge + Redis Cache absorbs over 90% of read pressure before SQL.',
      'Use Client → CDN Edge → Load Balancer → 5 Order APIs → Redis Cache + 2 Primary DBs (or Read Replica).',
    ],
  },
  {
    id: 'video-metadata-cdn',
    category: 'Social & Media',
    company: 'YouTube / Netflix',
    title: 'Video Metadata & View-Counter Pipeline',
    difficulty: 'Intermediate',
    summary: 'A blockbuster release hits 50,000 RPS (94% metadata reads / 6% view-count writes). Cache metadata aggressively and process view analytics asynchronously.',
    workload: { rps: 50000, readRatio: 0.94, botRatio: 0.0 },
    targets: { maxP95Ms: 85, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3100 },
    requirements: [
      'Serve 50,000 RPS video metadata & playback init calls (94% reads / 6% writes)',
      'Keep p95 ≤ 85 ms with Zero SPOF',
      'Buffer view-counter updates asynchronously via Message Queue → Async Worker',
      'Stay under $3,100/mo budget',
    ],
    hints: [
      'Client → CDN Edge → Load Balancer → 4–5 Order APIs → Redis Cache + 2 Primary DBs.',
      'Wire Primary DB → Message Queue → Async Worker for async view aggregation.',
    ],
  },

  // ==================== 4. AI & APIS ====================
  {
    id: 'bot-ddos-shield',
    category: 'AI & APIs',
    company: 'Cloudflare / OpenAI',
    title: 'Public API Under Bot & Scraper Flood',
    difficulty: 'Advanced',
    summary: 'Defend against 50,000 RPS where 45% is malicious bot traffic. Shed abuse at the edge, keep p95 < 100 ms, and maintain zero SPOF.',
    workload: { rps: 50000, readRatio: 0.85, botRatio: 0.45 },
    targets: { maxP95Ms: 100, maxErrorPct: 1.0, requireZeroSpof: true, requireAsync: false, requireRateLimit: true, maxCostUsd: 2800 },
    requirements: [
      'Absorb 50,000 RPS total ingress where 45% is automated bot/scraper traffic',
      'Block malicious bot flood with a Rate Limiter / WAF before origin APIs',
      'Keep legitimate user p95 latency ≤ 100 ms and error rate ≤ 1.0%',
      'Maintain Zero SPOF across API tier within $2,800/mo budget',
    ],
    hints: [
      'Insert CDN Edge + Rate Limiter between Client and Load Balancer.',
      'Scale behind LB with 4 Order APIs connected to Redis Cache + 2 Primary DBs.',
    ],
  },
  {
    id: 'llm-gateway-cache',
    category: 'AI & APIs',
    company: 'Enterprise AI Proxy',
    title: 'Multi-Tenant LLM Gateway & Token Metering',
    difficulty: 'Intermediate',
    summary: 'Route 22,000 RPS of enterprise AI calls (82% semantic cacheable reads / 18% fresh generations, 10% quota abusers) with async token billing.',
    workload: { rps: 22000, readRatio: 0.82, botRatio: 0.10 },
    targets: { maxP95Ms: 110, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, requireRateLimit: true, maxCostUsd: 2900 },
    requirements: [
      'Enforce per-tenant quotas with a Rate Limiter on 22,000 RPS traffic',
      'Cache repetitive prompts using Redis Cache to protect downstream compute',
      'Emit token usage events asynchronously via Queue → Async Worker',
      'Keep p95 ≤ 110 ms and Zero SPOF within $2,900/mo',
    ],
    hints: [
      'Client → CDN Edge → Rate Limiter → Load Balancer → 3 Order APIs.',
      'Connect APIs → Redis Cache + 2 Primary DBs → Message Queue → Async Worker.',
    ],
  },
  {
    id: 'webhook-delivery-storm',
    category: 'AI & APIs',
    company: 'GitHub / Twilio',
    title: 'Webhook Event Ingestion & Delivery Storm',
    difficulty: 'Intermediate',
    summary: 'A CI/CD push wave generates 15,000 RPS (50% status reads / 50% webhook writes). Decouple outbound webhook deliveries so slow customer servers never block ingestion.',
    workload: { rps: 15000, readRatio: 0.50, botRatio: 0.0 },
    targets: { maxP95Ms: 130, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3200 },
    requirements: [
      'Ingest 15,000 RPS balanced read/write webhook events (50% R / 50% W)',
      'Decouple outbound HTTP delivery retries via Message Queue → Async Worker',
      'Maintain p95 ≤ 130 ms and Zero SPOF within $3,200/mo',
    ],
    hints: [
      'Load Balancer + 3 Order APIs + Redis Cache + 3 Primary DBs handle the 50% write volume cleanly.',
      'Connect Primary DB → Message Queue → Async Worker for background delivery.',
    ],
  },

  // ==================== 5. SAAS & MOBILITY ====================
  {
    id: 'ride-hailing-dispatch',
    category: 'SaaS & Mobility',
    company: 'Grab / Uber',
    title: 'Ride-Hailing Driver Location & Dispatch',
    difficulty: 'Advanced',
    summary: 'Rush-hour rainstorms push 18,000 RPS (45% rider ETA lookups / 55% driver GPS writes). Keep matching responsive under 120 ms p95 with async trip analytics.',
    workload: { rps: 18000, readRatio: 0.45, botRatio: 0.0 },
    targets: { maxP95Ms: 120, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3400 },
    requirements: [
      'Sustain 18,000 RPS with 55% continuous GPS location writes',
      'Keep matching p95 ≤ 120 ms and error rate ≤ 0.5% with Zero SPOF',
      'Stream trip events asynchronously through Message Queue → Async Worker',
      'Stay within $3,400/mo budget',
    ],
    hints: [
      'Place a CDN before the Load Balancer and use 4 Order APIs (3 survive Chaos Failover).',
      'Use Redis Cache + 3 Primary DBs to absorb heavy GPS write load + Queue + Worker.',
    ],
  },
  {
    id: 'food-delivery-dinner',
    category: 'SaaS & Mobility',
    company: 'DoorDash / GrabFood',
    title: 'Food Delivery Dinner-Peak Ordering',
    difficulty: 'Intermediate',
    summary: 'Friday 19:00 dinner peak hits 20,000 RPS (78% menu browsing / 22% order placement). Keep menus instant and send restaurant kitchen alerts asynchronously.',
    workload: { rps: 20000, readRatio: 0.78, botRatio: 0.0 },
    targets: { maxP95Ms: 110, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: true, maxCostUsd: 2700 },
    requirements: [
      'Handle 20,000 RPS (78% menu reads / 22% order writes)',
      'Keep p95 ≤ 110 ms and Zero SPOF during peak dinner hour',
      'Dispatch restaurant notifications asynchronously via Queue → Async Worker',
      'Stay within $2,700/mo budget',
    ],
    hints: [
      'CDN Edge + Redis Cache absorbs menu browsing reads.',
      'Load Balancer + 3 Order APIs + 2 Primary DBs + Queue + Worker passes 4/4.',
    ],
  },
  {
    id: 'saas-analytics-dashboard',
    category: 'SaaS & Mobility',
    company: 'Datadog / Mixpanel',
    title: 'Multi-Tenant SaaS Analytics Dashboard',
    difficulty: 'Beginner',
    summary: 'Monday morning executive standups hit 28,000 RPS (90% chart queries / 10% report saves). Keep dashboards under 95 ms p95 on a $2,300/mo budget.',
    workload: { rps: 28000, readRatio: 0.90, botRatio: 0.0 },
    targets: { maxP95Ms: 95, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, maxCostUsd: 2300 },
    requirements: [
      'Serve 28,000 RPS dashboard reads (90% R / 10% W)',
      'Keep chart p95 ≤ 95 ms with Zero SPOF',
      'Stay under $2,300/mo infrastructure budget',
    ],
    hints: [
      'Client → CDN Edge → Load Balancer → 3 Order APIs → Redis Cache + 2 Primary DBs.',
    ],
  },

  // ==================== 6. INCIDENTS & SECURITY ====================
  {
    id: 'credential-stuffing-attack',
    category: 'Incidents & Security',
    company: 'Auth0 / Okta',
    title: 'Credential Stuffing Login Attack',
    difficulty: 'Intermediate',
    summary: 'An attacker replays leaked passwords at 38,000 RPS — 60% of traffic is malicious bots! Shed the attack before your Auth DB collapses and keep real logins under 105 ms.',
    workload: { rps: 38000, readRatio: 0.75, botRatio: 0.60 },
    targets: { maxP95Ms: 105, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, requireRateLimit: true, maxCostUsd: 2600 },
    requirements: [
      'Defend against 38,000 RPS where 60% is automated credential-stuffing bots',
      'Deploy a Rate Limiter / WAF to block abusive login bursts at the edge',
      'Keep legitimate login p95 ≤ 105 ms and Zero SPOF within $2,600/mo',
    ],
    hints: [
      'Put Rate Limiter (+ optional CDN Edge) right after Client to shed 92% of the 60% bot flood!',
      'Behind Load Balancer, 3 Order APIs + Redis Cache + 2 Primary DBs will sail through.',
    ],
  },
  {
    id: 'cache-stampede-recovery',
    category: 'Incidents & Security',
    company: 'Startup Outage',
    title: 'Cache Stampede Recovery (Thundering Herd)',
    difficulty: 'Beginner',
    summary: 'Your startup’s single API + SQL DB just crashed at 18,000 RPS (92% reads / 8% writes) after a viral Product Hunt launch. Stabilize under 85 ms p95 for ≤ $2,000/mo.',
    workload: { rps: 18000, readRatio: 0.92, botRatio: 0.0 },
    targets: { maxP95Ms: 85, maxErrorPct: 0.5, requireZeroSpof: true, requireAsync: false, maxCostUsd: 2000 },
    requirements: [
      'Stabilize 18,000 RPS viral launch traffic (92% reads / 8% writes)',
      'Keep p95 ≤ 85 ms and Zero SPOF on a startup budget ≤ $2,000/mo',
    ],
    hints: [
      'Client → CDN Edge → Load Balancer → 2–3 Order APIs → Redis Cache + 1 Primary DB costs only ~$1,600/mo!',
    ],
  },
  {
    id: 'iot-telemetry-burst',
    category: 'Incidents & Security',
    company: 'Tesla / Fleet IoT',
    title: 'IoT Fleet Telemetry Ingestion Burst',
    difficulty: 'Advanced',
    summary: 'After a regional cellular outage recovers, 500k vehicles reconnect simultaneously sending 14,000 RPS (35% config reads / 65% telemetry writes). Buffer writes safely.',
    workload: { rps: 14000, readRatio: 0.35, botRatio: 0.0 },
    targets: { maxP95Ms: 135, maxErrorPct: 0.2, requireZeroSpof: true, requireAsync: true, maxCostUsd: 3400 },
    requirements: [
      'Absorb 14,000 RPS reconnect burst (65% write-heavy telemetry)',
      'Strict ingestion reliability: p95 ≤ 135 ms and error rate ≤ 0.2%',
      'Zero SPOF + Async Message Queue → Worker pipeline for downstream ETL',
      'Stay within $3,400/mo budget',
    ],
    hints: [
      'Load Balancer + 3 Order APIs + Redis Cache + 3 Primary DBs handle the 65% write storm.',
      'Connect Primary DB → Message Queue → Async Worker to decouple telemetry processing.',
    ],
  },
];


/**
 * Domain-specific component naming & roles per Challenge Category.
 * Underlying capacity/cost physics stay consistent while each company problem
 * presents authentic production components (e.g. Waiting Room & Redis Stock for E-Commerce,
 * Feature Store & Ledger SQL for Fintech, TPM Limiter & Vector Cache for AI & APIs).
 */
export const DOMAIN_PROFILES = {
  'E-Commerce': {
    client: { label: 'Shoppers', desc: 'Millions of buyers browsing deals and clicking Checkout simultaneously.' },
    cdn: { label: 'Catalog CDN', desc: 'Caches product pages, images, and static inventory metadata at edge PoPs (~55% read offload).' },
    ratelimit: { label: 'Waiting Room', desc: 'Virtual waiting room & bot shield throttling scalpers during flash drops.' },
    lb: { label: 'Edge LB', desc: 'Distributes shopper traffic evenly across stateless Checkout API pods.' },
    api: { label: 'Checkout API', desc: 'Stateless e-commerce API (6,000 RPS) validating carts and inventory holds.' },
    cache: { label: 'Redis Stock', desc: 'In-memory Redis cluster (80,000 RPS) for atomic stock counters and hot SKU reads.' },
    db: { label: 'Orders SQL', desc: 'Primary transactional SQL database (5,500 RPS) storing confirmed orders and payments.' },
    replica: { label: 'Catalog Replica', desc: 'Read Replica (10,000 read RPS) serving uncached catalog searches.' },
    queue: { label: 'Order Kafka', desc: 'Durable event stream decoupling order confirmation & shipping notifications.' },
    worker: { label: 'Fulfill Worker', desc: 'Async worker sending order emails, invoices, and warehouse webhooks.' },
  },
  Fintech: {
    client: { label: 'Card / POS', desc: 'Payment terminals, mobile wallets, and checkout gateways submitting transactions.' },
    cdn: { label: 'Static Edge', desc: 'Caches static merchant configs and public pricing/ticker endpoints at edge.' },
    ratelimit: { label: 'Fraud WAF', desc: 'Blocks abusive card-testing bots and HFT scrapers before hitting Risk/Ledger APIs.' },
    lb: { label: 'Payment GW', desc: 'High-availability L7 Payment Gateway routing transactions with zero SPOF.' },
    api: { label: 'Ledger / Risk API', desc: 'Stateless payment & fraud scoring service (6,000 RPS) with strict p95 SLA.' },
    cache: { label: 'Feature Store', desc: 'Sub-5ms online Redis Feature Store (80,000 RPS) for velocity & balance lookups.' },
    db: { label: 'Ledger SQL', desc: 'ACID-compliant Primary Ledger DB (5,500 RPS) recording double-entry transactions.' },
    replica: { label: 'Audit Replica', desc: 'Read Replica (10,000 read RPS) serving compliance & statement queries.' },
    queue: { label: 'Tx Event Bus', desc: 'Durable Kafka bus streaming committed transactions for settlement & receipts.' },
    worker: { label: 'Settlement Worker', desc: 'Async consumer handling bank settlement, SMS alerts, and receipt webhooks.' },
  },
  'Social & Media': {
    client: { label: 'Viewers', desc: 'Global users scrolling feeds, reading breaking news, or starting video playback.' },
    cdn: { label: 'Media CDN', desc: 'Global edge CDN absorbing ~55% of viral feed, article, and thumbnail reads at 8 ms.' },
    ratelimit: { label: 'Abuse Shield', desc: 'Protects social & media endpoints from spam bots and scraping spikes.' },
    lb: { label: 'Edge Router', desc: 'Distributes massive viewer traffic evenly across stateless Feed/Metadata APIs.' },
    api: { label: 'Feed / Meta API', desc: 'Stateless feed ranking & video metadata service (6,000 RPS).' },
    cache: { label: 'Timeline Cache', desc: 'High-throughput Redis cluster (80,000 RPS) caching hot timelines and video metadata.' },
    db: { label: 'Social DB', desc: 'Primary database (5,500 RPS) storing posts, comments, and video records.' },
    replica: { label: 'Read Replica', desc: 'SQL Read Replica (10,000 read RPS) absorbing uncached feed queries.' },
    queue: { label: 'Fanout Kafka', desc: 'Event stream buffering async timeline fanout and view-counter increments.' },
    worker: { label: 'Analytics Worker', desc: 'Background consumer aggregating view counts, trending ranks, and push alerts.' },
  },
  'AI & APIs': {
    client: { label: 'AI SDK / Apps', desc: 'Enterprise apps, AI agents, and developer webhooks calling your public API.' },
    cdn: { label: 'Edge Cache', desc: 'Caches static docs, public model configs, and deterministic GET responses at edge.' },
    ratelimit: { label: 'TPM Limiter', desc: 'Token-Per-Minute (TPM) & bot quota enforcer protecting expensive downstream compute.' },
    lb: { label: 'LLM Router', desc: 'Adaptive API/Model Router balancing traffic across healthy stateless gateways.' },
    api: { label: 'Gateway API', desc: 'Stateless AI proxy / webhook ingestion service (6,000 RPS).' },
    cache: { label: 'Vector Cache', desc: 'Semantic Vector & Response Cache (80,000 RPS) cutting duplicate inference calls by ~80%.' },
    db: { label: 'Metadata DB', desc: 'Primary SQL store (5,500 RPS) for API keys, tenant quotas, and webhook logs.' },
    replica: { label: 'Read Replica', desc: 'Read Replica (10,000 read RPS) serving dashboard usage lookups.' },
    queue: { label: 'Usage Kafka', desc: 'Durable stream decoupling token billing metering and outbound webhook retries.' },
    worker: { label: 'Billing / Hook Worker', desc: 'Async worker reconciling token spend and delivering retried webhooks.' },
  },
  'SaaS & Mobility': {
    client: { label: 'Drivers / Users', desc: 'Mobile drivers streaming GPS pings, riders requesting ETAs, and SaaS dashboards.' },
    cdn: { label: 'Asset CDN', desc: 'Caches static map tiles, restaurant menus, and dashboard bundles at edge.' },
    ratelimit: { label: 'Tenant Guard', desc: 'Per-tenant rate limiter preventing noisy neighbors from starving shared clusters.' },
    lb: { label: 'Dispatch LB', desc: 'Geo-aware Load Balancer distributing live requests across stateless APIs.' },
    api: { label: 'Dispatch / Query API', desc: 'Stateless matching, ordering, or analytics query service (6,000 RPS).' },
    cache: { label: 'Geo / Query Cache', desc: 'In-memory Redis cluster (80,000 RPS) for live driver locations & 30s chart cache.' },
    db: { label: 'Trips / Core DB', desc: 'Primary database (5,500 RPS) storing active rides, orders, and tenant data.' },
    replica: { label: 'OLAP Replica', desc: 'Read Replica (10,000 read RPS) offloading heavy analytics & menu queries.' },
    queue: { label: 'Event Stream', desc: 'Kafka stream buffering kitchen alerts, trip telemetry, and async ETL.' },
    worker: { label: 'Alert / ETA Worker', desc: 'Background worker sending restaurant notifications and updating ETA models.' },
  },
  'Incidents & Security': {
    client: { label: 'Users / IoT', desc: 'Legitimate users, reconnecting IoT vehicles, or mixed attack traffic.' },
    cdn: { label: 'Edge Shield', desc: 'Absorbs static read bursts and protects origin during viral launches.' },
    ratelimit: { label: 'DDoS / Bot WAF', desc: 'Edge WAF & Token-Bucket limiter dropping credential-stuffing and bot floods.' },
    lb: { label: 'Ingress LB', desc: 'Multi-AZ Load Balancer eliminating single points of failure during outages.' },
    api: { label: 'Auth / Ingest API', desc: 'Stateless authentication or telemetry ingestion service (6,000 RPS).' },
    cache: { label: 'Session Cache', desc: 'Redis cluster (80,000 RPS) stopping cache stampedes & serving hot session reads.' },
    db: { label: 'Core Store', desc: 'Primary database (5,500 RPS) storing user credentials or vehicle telemetry.' },
    replica: { label: 'Read Replica', desc: 'Read Replica (10,000 read RPS) isolating read recovery queries from writes.' },
    queue: { label: 'Ingest Buffer', desc: 'Elastic Kafka buffer absorbing IoT reconnect bursts without dropping writes.' },
    worker: { label: 'ETL / Alert Worker', desc: 'Async consumer processing buffered telemetry and triggering security alerts.' },
  },
};

export function getDomainNodeInfo(type, category, baseTypes) {
  const base = baseTypes[type];
  if (!base) return null;
  const override = DOMAIN_PROFILES[category]?.[type];
  return {
    label: override?.label || base[0],
    icon: base[1],
    color: base[2],
    desc: override?.desc || base[3],
    cap: base[4],
    cost: base[5],
  };
}
