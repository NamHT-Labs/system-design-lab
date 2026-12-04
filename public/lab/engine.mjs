export const types = {
  client: ['Client', '◈', '#38bdf8', 'Sends HTTP traffic and receives responses. Represents end-user browsers or mobile apps.', 0, 0],
  cdn: ['CDN Edge', '◉', '#2dd4bf', 'Caches static & public read responses at the network edge, absorbing ~55% of read traffic at 8 ms latency.', 120000, 180],
  ratelimit: ['Rate Limiter', '⛨', '#f472b6', 'WAF & Token-Bucket Rate Limiter. Sheds malicious bot floods and protects downstream APIs from traffic spikes.', 90000, 140],
  lb: ['Load Balancer', '⇄', '#60a5fa', 'Distributes incoming requests evenly across all connected healthy API servers and eliminates API single points of failure.', 65000, 120],
  api: ['Order API', '⟐', '#22d3ee', 'Stateless application server (6,000 RPS capacity). Add multiple APIs behind a Load Balancer to scale horizontally.', 6000, 220],
  cache: ['Redis Cache', 'ϟ', '#fbbf24', 'In-memory Cache-Aside cluster (80,000 RPS capacity). Absorbs ~80% of remaining read queries in 2 ms.', 80000, 260],
  db: ['Primary DB', '▤', '#a78bfa', 'Primary SQL database (5,500 effective RPS). Handles all durable writes and uncached reads. Add Cache or Read Replicas to relieve read pressure.', 5500, 480],
  replica: ['Read Replica', '◫', '#c084fc', 'Asynchronous SQL Read Replica (10,000 read RPS). Offloads heavy read traffic from the Primary DB.', 10000, 320],
  queue: ['Message Queue', '▱', '#fb923c', 'Durable event bus (Kafka/SQS, 50,000 msg/s). Decouples slow async tasks from the synchronous HTTP response path.', 50000, 190],
  worker: ['Async Worker', '✦', '#34d399', 'Background consumer fleet (12,000 jobs/s). Processes queued write side-effects (emails, invoices, notifications) asynchronously.', 12000, 160],
};

export const CHALLENGES = [
  {
    id: 'flash-sale',
    title: 'Flash-Sale Checkout Spike',
    difficulty: 'Intermediate',
    summary: 'Survive a 24,000 RPS flash drop with 80% reads / 20% writes, < 120 ms p95 latency, zero SPOF, and async order notifications.',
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
      'Step 1 (Edge & Reads): Put a CDN Edge in front of your Load Balancer to absorb 55% of public reads.',
      'Step 2 (API Scale & HA): Add a Load Balancer + at least 3 Order API servers so 1 API crash never breaks failover.',
      'Step 3 (Database Relief): Connect your APIs to a Redis Cache (80% hit rate) and add a second Primary DB or Read Replica.',
      'Step 4 (Async Decoupling): Wire Primary DB → Message Queue → Async Worker to remove the +65 ms sync penalty.',
    ],
    starter: {
      nodes: [
        { id: 1, type: 'client', x: 120, y: 310, up: true },
        { id: 2, type: 'api', x: 420, y: 310, up: true },
        { id: 3, type: 'db', x: 740, y: 310, up: true },
      ],
      edges: [[1, 2], [2, 3]],
    },
  },
  {
    id: 'viral-feed',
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
      'Step 1: Place a CDN Edge right after Client to shed 55% of read load at 8 ms.',
      'Step 2: Add a Load Balancer + 4 Order APIs (enough headroom even if 1 API goes offline in Chaos Test).',
      'Step 3: Connect APIs to Redis Cache + Primary DB + Read Replica so SQL stays well below 50% load.',
    ],
    starter: {
      nodes: [
        { id: 1, type: 'client', x: 120, y: 310, up: true },
        { id: 2, type: 'api', x: 420, y: 310, up: true },
        { id: 3, type: 'db', x: 740, y: 310, up: true },
      ],
      edges: [[1, 2], [2, 3]],
    },
  },
  {
    id: 'bot-ddos-shield',
    title: 'Public API Under Bot Flood',
    difficulty: 'Advanced',
    summary: 'Defend against 50,000 RPS where 45% is malicious bot traffic. Shed abuse at the edge, keep p95 < 100 ms, and maintain zero SPOF.',
    workload: { rps: 50000, readRatio: 0.85, botRatio: 0.45 },
    targets: { maxP95Ms: 100, maxErrorPct: 1.0, requireZeroSpof: true, requireAsync: false, requireRateLimit: true, maxCostUsd: 2800 },
    requirements: [
      'Absorb 50,000 RPS total ingress where 45% is automated bot/scraper traffic',
      'Block malicious bot flood before it saturates origin APIs & databases',
      'Keep legitimate user p95 latency ≤ 100 ms and error rate ≤ 1.0%',
      'Maintain Zero SPOF across API tier within $2,800/mo budget',
    ],
    hints: [
      'Step 1: Insert CDN Edge + Rate Limiter between Client and Load Balancer to shed 92% of the 45% bot flood.',
      'Step 2: Scale behind Load Balancer with 3–4 Order APIs so Chaos Failover still has capacity.',
      'Step 3: Connect APIs → Redis Cache + Primary DB (+ Read Replica if needed).',
    ],
    starter: {
      nodes: [
        { id: 1, type: 'client', x: 120, y: 310, up: true },
        { id: 2, type: 'lb', x: 320, y: 310, up: true },
        { id: 3, type: 'api', x: 540, y: 310, up: true },
        { id: 4, type: 'db', x: 780, y: 310, up: true },
      ],
      edges: [[1, 2], [2, 3], [3, 4]],
    },
  },
  {
    id: 'payment-ledger',
    title: 'High-Throughput Order & Payment API',
    difficulty: 'Advanced',
    summary: 'Process 12,000 RPS with heavy writes (40% read / 60% write), < 140 ms p95, < 0.1% error, zero SPOF, and decoupled Queue + Worker processing.',
    workload: { rps: 12000, readRatio: 0.40, botRatio: 0.0 },
    targets: { maxP95Ms: 140, maxErrorPct: 0.1, requireZeroSpof: true, requireAsync: true, maxCostUsd: 2800 },
    requirements: [
      'Sustain 12,000 RPS write-heavy ledger traffic (40% read / 60% write)',
      'Strict reliability: p95 ≤ 140 ms and error rate ≤ 0.1%',
      'Zero SPOF: survive 1 API crash seamlessly',
      'Decouple receipts/notifications using Message Queue → Async Worker',
    ],
    hints: [
      'Step 1: Add Load Balancer + 3 Order APIs (2 survive Chaos Failover to handle 9k+ RPS).',
      'Step 2: Writes weigh 1.6× on SQL — use 3 Primary DB shards (or 2 DBs + Redis Cache) to stay under 100% DB load.',
      'Step 3: Wire DB → Message Queue → Async Worker so slow notifications never block checkout.',
    ],
    starter: {
      nodes: [
        { id: 1, type: 'client', x: 120, y: 310, up: true },
        { id: 2, type: 'api', x: 420, y: 310, up: true },
        { id: 3, type: 'db', x: 740, y: 310, up: true },
      ],
      edges: [[1, 2], [2, 3]],
    },
  },
];

/**
 * Build 4 LeetCode-style progressive test cases ramping from low RPS to peak + chaos failover.
 */
export function buildTestCases(challenge) {
  const peak = challenge.workload.rps;
  const smokeRps = Math.max(1000, Math.round(peak * 0.08 / 500) * 500);
  const growthRps = Math.max(3000, Math.round(peak * 0.40 / 500) * 500);
  const chaosRps = Math.max(3000, Math.round(peak * 0.70 / 500) * 500);

  return [
    {
      id: 'smoke',
      name: 'Case 1 · Smoke (Low Load)',
      rps: smokeRps,
      chaosKillApi: false,
      strictTargets: false,
      desc: `Verify basic end-to-end connectivity at ${smokeRps.toLocaleString()} RPS`,
    },
    {
      id: 'growth',
      name: 'Case 2 · Growth Traffic',
      rps: growthRps,
      chaosKillApi: false,
      strictTargets: false,
      desc: `Ramp load to ${growthRps.toLocaleString()} RPS to test caching & API scaling`,
    },
    {
      id: 'peak',
      name: 'Case 3 · Peak SLA Target',
      rps: peak,
      chaosKillApi: false,
      strictTargets: true,
      desc: `Full ${peak.toLocaleString()} RPS spike — must pass every SLA, HA & budget check`,
    },
    {
      id: 'chaos',
      name: 'Case 4 · Chaos (1 API Down)',
      rps: chaosRps,
      chaosKillApi: true,
      strictTargets: false,
      desc: `Kill 1 online API node at ${chaosRps.toLocaleString()} RPS to verify Zero-SPOF failover`,
    },
  ];
}

/**
 * Evaluate a single test case against a cloned lab topology (so Chaos Kill doesn't mutate user canvas).
 */
export function evaluateTestCase(lab, challenge, testCase) {
  const cloned = {
    ...lab,
    nodes: lab.nodes.map((n) => ({ ...n })),
    edges: lab.edges.map((e) => [...e]),
  };

  let killedApiId = null;
  if (testCase.chaosKillApi) {
    const onlineApis = cloned.nodes.filter((n) => n.type === 'api' && n.up);
    if (onlineApis.length > 0) {
      onlineApis[0].up = false;
      killedApiId = onlineApis[0].id;
    }
  }

  const stageChallenge = {
    ...challenge,
    workload: { ...challenge.workload, rps: testCase.rps },
    targets: testCase.strictTargets
      ? challenge.targets
      : {
          ...challenge.targets,
          // On smoke/growth/chaos stages, enforce latency, error rate, and no overload;
          // Chaos stage additionally verifies remaining APIs survive without 100% outage.
          requireZeroSpof: false,
          requireAsync: testCase.id === 'peak' ? challenge.targets.requireAsync : false,
          requireRateLimit: testCase.id === 'peak' ? challenge.targets.requireRateLimit : false,
          maxCostUsd: testCase.strictTargets ? challenge.targets.maxCostUsd : null,
        },
  };

  const report = evaluateLoadTest(cloned, stageChallenge);
  return {
    testCase,
    killedApiId,
    report,
    passed: report.passed,
  };
}

/**
 * Run all 4 progressive test cases from low RPS to peak + chaos failover.
 */
export function runTestSuite(lab, challenge) {
  const cases = buildTestCases(challenge);
  const results = cases.map((tc) => evaluateTestCase(lab, challenge, tc));
  const passedCount = results.filter((r) => r.passed).length;
  const firstFailure = results.find((r) => !r.passed) || null;
  const peakResult = results.find((r) => r.testCase.id === 'peak') || results[results.length - 1];

  return {
    allPassed: passedCount === results.length,
    passedCount,
    totalCount: results.length,
    firstFailure,
    peakReport: peakResult.report,
    results,
  };
}

export function createLab() {
  const layout = [
    ['client', 105, 320], ['lb', 280, 320], ['api', 460, 220], ['api', 460, 400],
    ['cache', 650, 125], ['db', 670, 305], ['queue', 665, 485], ['worker', 850, 485],
  ];
  const nodes = layout.map(([type, x, y], index) => ({ id: index + 1, type, x, y, up: true }));
  return {
    nodes,
    edges: [[1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [3, 6], [4, 6], [6, 7], [7, 8]],
    next: 9,
    caches: new Map(),
    orders: new Map(),
    orderCount: 0,
    outbox: [],
    rr: new Map(),
    clock: 0,
  };
}

export function createChallengeLab(challengeId) {
  const challenge = CHALLENGES.find((c) => c.id === challengeId) || CHALLENGES[0];
  const nodes = challenge.starter.nodes.map((n) => ({ ...n }));
  const edges = challenge.starter.edges.map((e) => [...e]);
  return {
    nodes,
    edges,
    next: Math.max(0, ...nodes.map((n) => n.id)) + 1,
    caches: new Map(),
    orders: new Map(),
    orderCount: 0,
    outbox: [],
    rr: new Map(),
    clock: 0,
  };
}

/**
 * Deterministic Load-Test & Capacity Physics Engine.
 * Traces traffic from online Client through learner's connected graph,
 * calculates per-node RPS & utilization %, p95 latency, error rate, SPOFs, and PASS/FAIL checks.
 */
export function evaluateLoadTest(lab, challenge) {
  const nodeById = new Map(lab.nodes.map((n) => [n.id, n]));
  const online = (n) => Boolean(n && n.up);
  const outgoing = (fromId, typeFilter = null) =>
    lab.edges
      .filter(([a]) => a === fromId)
      .map(([, b]) => nodeById.get(b))
      .filter((n) => online(n) && (!typeFilter || n.type === typeFilter));

  const nodeLoad = new Map();
  const addLoad = (id, rps) => nodeLoad.set(id, (nodeLoad.get(id) || 0) + rps);

  const { rps: targetRps, readRatio, botRatio = 0 } = challenge.workload;
  const targets = challenge.targets;
  const issues = [];
  const spofs = [];

  const clients = lab.nodes.filter((n) => n.type === 'client' && n.up);
  const totalCostUsd = lab.nodes.reduce((sum, n) => sum + (types[n.type]?.[5] || 0), 0);

  if (!clients.length) {
    return {
      passed: false,
      targetRps,
      achievedRps: 0,
      p95Ms: 9999,
      errorPct: 100,
      totalCostUsd,
      spofs: ['No online Client node'],
      overloaded: [],
      nodeStats: {},
      checks: [
        { label: 'Client Connectivity', pass: false, detail: 'Add an online Client node to generate traffic' },
      ],
      issues: ['No online Client node exists on the canvas.'],
    };
  }

  // BFS / Layered flow propagation from client
  let activeRps = targetRps;
  let readRps = targetRps * readRatio;
  let writeRps = targetRps * (1 - readRatio);
  let latencyMs = 12; // Base network RTT

  const client = clients[0];
  addLoad(client.id, targetRps);

  // Layer 1: Optional CDN (edge read offload)
  const reachable = new Set();
  const queueBfs = [client.id];
  while (queueBfs.length) {
    const cur = queueBfs.shift();
    if (reachable.has(cur)) continue;
    reachable.add(cur);
    for (const nxt of outgoing(cur)) queueBfs.push(nxt.id);
  }
  const reachNodes = (type) => lab.nodes.filter((n) => n.type === type && n.up && reachable.has(n.id));

  const cdns = reachNodes('cdn');
  if (cdns.length) {
    const cdnReadHit = readRps * 0.55;
    cdns.forEach((c) => addLoad(c.id, readRps / cdns.length));
    readRps -= cdnReadHit;
    activeRps = readRps + writeRps;
    latencyMs += 4;
  }

  // Layer 2: Optional Rate Limiter / WAF (sheds bot flood)
  const rateLimiters = reachNodes('ratelimit');
  if (rateLimiters.length) {
    rateLimiters.forEach((r) => addLoad(r.id, activeRps / rateLimiters.length));
    const shedFactor = 1 - botRatio * 0.92;
    readRps *= shedFactor;
    writeRps *= shedFactor;
    activeRps = readRps + writeRps;
    latencyMs += 3;
  } else if (botRatio >= 0.2) {
    issues.push(`Unfiltered bot flood (${Math.round(botRatio * 100)}% of traffic) is hitting your origin APIs. Add a Rate Limiter / WAF.`);
  }

  // Layer 3: Load Balancer & API Servers
  const lbs = reachNodes('lb');
  const apis = reachNodes('api');

  if (!apis.length) {
    issues.push('No online API Server is reachable from Client. Connect Client → Load Balancer → Order API.');
  }

  // Check APIs actually fed by LB vs direct
  let activeApis = apis;
  if (lbs.length) {
    lbs.forEach((l) => addLoad(l.id, activeRps / lbs.length));
    latencyMs += 5;
    const lbFedApis = new Set();
    for (const lb of lbs) {
      for (const a of outgoing(lb.id, 'api')) lbFedApis.add(a);
    }
    if (lbFedApis.size > 0) {
      activeApis = [...lbFedApis];
    }
  } else if (apis.length > 1) {
    issues.push('Multiple API servers exist, but without a Load Balancer traffic cannot be evenly balanced across them.');
    activeApis = [apis[0]];
  }

  if (activeApis.length === 1) {
    spofs.push(`Single Order API (#${activeApis[0].id}) is a Single Point of Failure`);
    issues.push('Only 1 active API server is handling traffic (SPOF). Add at least 2 API servers behind a Load Balancer.');
  } else if (!lbs.length && activeApis.length >= 1) {
    spofs.push('Missing Load Balancer in front of API tier');
  }

  if (activeApis.length) {
    const rpsPerApi = activeRps / activeApis.length;
    activeApis.forEach((a) => addLoad(a.id, rpsPerApi));
    latencyMs += 14;
  }

  // Layer 4: Cache-Aside (offloads ~80% of remaining reads from DB)
  const caches = [];
  for (const a of activeApis) {
    for (const c of outgoing(a.id, 'cache')) {
      if (!caches.includes(c)) caches.push(c);
    }
  }
  let dbReadRps = readRps;
  if (caches.length) {
    caches.forEach((c) => addLoad(c.id, readRps / caches.length));
    dbReadRps = readRps * 0.20; // 80% cache hit ratio
    latencyMs += 3;
  } else if (readRps > 3500) {
    issues.push('High read traffic is hitting SQL directly. Connect a Redis Cache to your API servers to absorb ~80% of reads.');
  }

  // Layer 5: Primary DB & Read Replicas
  const dbs = [];
  const replicas = [];
  for (const a of activeApis) {
    for (const d of outgoing(a.id, 'db')) if (!dbs.includes(d)) dbs.push(d);
    for (const r of outgoing(a.id, 'replica')) if (!replicas.includes(r)) replicas.push(r);
  }
  // Also allow DB -> Replica replication link
  for (const d of dbs) {
    for (const r of outgoing(d.id, 'replica')) if (!replicas.includes(r)) replicas.push(r);
  }

  if (!dbs.length) {
    issues.push('No online Primary Database is connected to your API tier. Connect API → Primary DB.');
  }

  let primaryReadRps = dbReadRps;
  if (replicas.length) {
    const offloadedReads = dbReadRps * 0.85;
    replicas.forEach((r) => addLoad(r.id, offloadedReads / replicas.length));
    primaryReadRps = dbReadRps * 0.15;
    latencyMs += 10;
  }

  // Writes cost 1.6x read weight on Primary SQL
  const effectiveDbRps = primaryReadRps + writeRps * 1.6;
  if (dbs.length) {
    dbs.forEach((d) => addLoad(d.id, effectiveDbRps / dbs.length));
    latencyMs += caches.length ? 12 : 34;
  }

  // Layer 6: Async Queue + Worker decoupling
  const queues = [];
  for (const src of [...activeApis, ...dbs]) {
    for (const q of outgoing(src.id, 'queue')) if (!queues.includes(q)) queues.push(q);
  }
  const workers = [];
  for (const q of queues) {
    for (const w of outgoing(q.id, 'worker')) if (!workers.includes(w)) workers.push(w);
  }
  const hasAsync = queues.length > 0 && workers.length > 0;
  if (queues.length) queues.forEach((q) => addLoad(q.id, writeRps / queues.length));
  if (workers.length) workers.forEach((w) => addLoad(w.id, writeRps / workers.length));

  if (targets.requireAsync && !hasAsync) {
    latencyMs += 65; // Synchronous email/webhook processing blocks HTTP response!
    issues.push('Slow write side-effects are blocking the sync HTTP path (+65 ms). Connect Primary DB (or API) → Message Queue → Async Worker.');
  }

  // Compute per-node utilization, overload & queuing delay
  const nodeStats = {};
  const overloaded = [];
  let maxUtil = 0;

  for (const n of lab.nodes) {
    const cap = types[n.type]?.[4] || 0;
    const rps = Math.round(nodeLoad.get(n.id) || 0);
    const util = cap > 0 ? Math.round((rps / cap) * 100) : 0;
    nodeStats[n.id] = { rps, cap, util, overloaded: cap > 0 && util > 100 };
    if (cap > 0 && n.up) {
      if (util > maxUtil) maxUtil = util;
      if (util > 100) {
        overloaded.push({
          id: n.id,
          label: `${types[n.type][0]} #${n.id}`,
          type: n.type,
          rps,
          cap,
          util,
        });
      }
    }
  }

  // Queueing theory latency & error rate penalty when saturated
  let errorPct = 0;
  if (!apis.length || !dbs.length) {
    errorPct = 100;
    latencyMs = 9999;
  } else if (maxUtil > 100) {
    const excessRatio = (maxUtil - 100) / maxUtil;
    errorPct = Math.min(98, Number((excessRatio * 75).toFixed(1)));
    latencyMs += Math.round((maxUtil - 100) * 2.4);
  } else if (maxUtil > 80) {
    latencyMs += Math.round((maxUtil - 80) * 1.1);
  }

  for (const o of overloaded) {
    issues.push(`${o.label} is overloaded at ${o.util}% capacity (${o.rps.toLocaleString()} / ${o.cap.toLocaleString()} RPS).`);
  }

  const achievedRps = Math.round(targetRps * (1 - errorPct / 100));
  const p95Ms = Math.round(latencyMs);

  // Requirement checks
  const checks = [
    {
      label: `p95 Latency ≤ ${targets.maxP95Ms} ms`,
      pass: p95Ms <= targets.maxP95Ms,
      detail: `${p95Ms} ms`,
    },
    {
      label: `Error Rate ≤ ${targets.maxErrorPct}%`,
      pass: errorPct <= targets.maxErrorPct,
      detail: `${errorPct}%`,
    },
    {
      label: 'Zero Overloaded Nodes',
      pass: overloaded.length === 0 && apis.length > 0 && dbs.length > 0,
      detail: overloaded.length ? `${overloaded.length} saturated` : 'All healthy',
    },
  ];

  if (targets.requireZeroSpof) {
    checks.push({
      label: 'Zero Single Point of Failure',
      pass: spofs.length === 0 && activeApis.length >= 2 && lbs.length >= 1,
      detail: spofs.length ? spofs[0] : `${activeApis.length} APIs behind LB`,
    });
  }
  if (targets.requireAsync) {
    checks.push({
      label: 'Async Queue + Worker Decoupling',
      pass: hasAsync,
      detail: hasAsync ? 'Decoupled' : 'Missing Queue → Worker',
    });
  }
  if (targets.requireRateLimit) {
    checks.push({
      label: 'Edge Rate Limiter / WAF Shield',
      pass: rateLimiters.length > 0,
      detail: rateLimiters.length ? 'Bot traffic shed' : 'Unprotected',
    });
  }
  if (targets.maxCostUsd) {
    checks.push({
      label: `Budget ≤ $${targets.maxCostUsd}/mo`,
      pass: totalCostUsd <= targets.maxCostUsd,
      detail: `$${totalCostUsd}/mo`,
    });
  }

  const passed = checks.every((c) => c.pass);

  return {
    passed,
    targetRps,
    achievedRps,
    p95Ms,
    errorPct,
    totalCostUsd,
    spofs,
    overloaded,
    nodeStats,
    checks,
    issues,
  };
}

export function* simulate(lab, scenario, key) {
  const node = (id) => lab.nodes.find((n) => n.id === id);
  const targets = (from, type) =>
    lab.edges
      .filter(([id]) => id === from.id)
      .map(([, id]) => node(id))
      .filter((n) => n?.type === type && n.up);
  const event = (from, to, message, ms = 0, status = '') => {
    lab.clock += ms;
    return { from: from?.id, to: to?.id, message, ms, status, time: lab.clock };
  };
  const client = lab.nodes.find((n) => n.type === 'client' && n.up);
  if (!client) {
    yield event(null, null, 'At least one online Client node is required.', 0, 'error');
    return;
  }
  const read = scenario === 'read';
  for (let attempt = 0; attempt < (scenario === 'retry' ? 2 : 1); attempt++) {
    const start = lab.clock;
    const lb = targets(client, 'lb')[0];
    const first = lb || targets(client, 'api')[0];
    if (!first) {
      yield event(client, client, '503 · Client has no route to an online Load Balancer or API.', 0, 'error');
      return;
    }
    yield event(client, first, read ? 'GET /products/42' : `POST /orders · Idempotency-Key: ${key}`, 12);
    const apis = lb ? targets(lb, 'api') : [first];
    if (!apis.length) {
      yield event(lb, client, '503 · Load Balancer has no healthy Order APIs.', 5, 'error');
      return;
    }
    const round = lab.rr.get(lb?.id) || 0;
    const api = apis[round % apis.length];
    if (lb) {
      lab.rr.set(lb.id, round + 1);
      yield event(lb, api, `Round Robin selects Order API #${api.id}`, 4);
    }
    const db = targets(api, 'db')[0];
    const cache = targets(api, 'cache')[0];
    const reply = function* (message, status = 'ok') {
      if (lb) yield event(api, lb, 'API forwards response to Load Balancer.', 4);
      yield event(lb || api, client, message, 8, status);
    };
    if (read && cache) {
      yield event(api, cache, 'Lookup key product:42 in cache.', 3);
      if ((lab.caches.get(cache.id) || 0) > lab.clock) {
        yield event(cache, api, 'Cache HIT · Valid within TTL.', 3);
        yield* reply(`200 OK · Total latency ${lab.clock - start + (lb ? 12 : 8)} ms.`);
        return;
      }
      yield event(cache, api, 'Cache MISS · Key absent or TTL expired.', 3);
    }
    if (!db) {
      yield* reply('503 · API has no route to an online Database.', 'error');
      return;
    }
    if (read) {
      yield event(api, db, 'SELECT product #42 from database.', 18);
      yield event(db, api, 'Return product payload.', 10);
      if (cache) {
        lab.caches.set(cache.id, lab.clock + 30000);
        yield event(api, cache, 'Populate cache · TTL 30s.', 3);
      }
      yield* reply(`200 OK · Total latency ${lab.clock - start + (lb ? 12 : 8)} ms.`);
      return;
    }
    const orderKey = `${db.id}:${key}`;
    yield event(api, db, 'Check Idempotency-Key in database.', 8);
    let order = lab.orders.get(orderKey);
    const existing = Boolean(order);
    if (!existing) {
      order = ++lab.orderCount;
      lab.orders.set(orderKey, order);
      lab.outbox.push({ db: db.id, order });
      yield event(db, api, `COMMIT order #${order} and Outbox event atomically.`, 24);
    } else {
      yield event(db, api, `Idempotency key already exists · return order #${order}.`, 5);
    }
    if (scenario === 'retry' && attempt === 0) {
      yield event(client, client, 'Timeout · Response lost after commit. Client retries with same key.', 120, 'warning');
      continue;
    }
    yield* reply(`${existing ? '200 OK · Existing order' : '201 Created · Order'} #${order} · ${lab.clock - start + (lb ? 12 : 8)} ms.`);
  }
  for (const message of [...lab.outbox]) {
    const db = node(message.db);
    if (!message.queue && !db?.up) continue;
    const queue = message.queue ? node(message.queue) : targets(db, 'queue')[0];
    if (message.queue && !queue?.up) {
      yield event(null, null, 'Queue offline · event waiting for delivery.', 0, 'warning');
      continue;
    }
    if (!queue) {
      yield event(db, db, `Outbox retains event for order #${message.order} until Queue recovers.`, 0, 'warning');
      continue;
    }
    if (!message.queue) {
      message.queue = queue.id;
      yield event(db, queue, `Outbox relay publishes OrderCreated #${message.order} to Queue.`, 20);
    }
    const worker = targets(queue, 'worker')[0];
    if (!worker) {
      yield event(queue, queue, 'Event queued · waiting for an online worker.', 0, 'warning');
      continue;
    }
    lab.outbox.splice(lab.outbox.indexOf(message), 1);
    yield event(queue, worker, `Worker sends confirmation email for order #${message.order} and ACKs.`, 45);
  }
}
