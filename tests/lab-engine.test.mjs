import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES, createChallengeLab, createLab, evaluateLoadTest, runTestSuite, simulate } from '../public/lab/engine.mjs';

function runScenario(lab, scenario, key) {
  return [...simulate(lab, scenario, key)];
}

test('GET read scenario misses cache first, then hits cache with lower latency', () => {
  const lab = createLab();
  const first = runScenario(lab, 'read', 'req-1');
  assert.ok(first.some((e) => e.message.includes('Cache MISS')));
  assert.ok(first.some((e) => e.message.includes('SELECT product #42')));

  const second = runScenario(lab, 'read', 'req-2');
  assert.ok(second.some((e) => e.message.includes('Cache HIT')));
  assert.ok(!second.some((e) => e.message.includes('SELECT product #42')));
});

test('POST retry scenario with same Idempotency-Key commits only once', () => {
  const lab = createLab();
  const events = runScenario(lab, 'retry', 'order-idem-1');
  const commits = events.filter((e) => e.message.includes('COMMIT order'));
  assert.equal(commits.length, 1);
  assert.equal(lab.orderCount, 1);
  assert.ok(events.some((e) => e.message.includes('Idempotency key already exists')));
});

test('Load Balancer routes around offline API node', () => {
  const lab = createLab();
  const api3 = lab.nodes.find((n) => n.id === 3);
  api3.up = false;

  const events = runScenario(lab, 'read', 'req-failover');
  assert.ok(events.some((e) => e.message.includes('Order API #4')));
  assert.ok(!events.some((e) => e.message.includes('Order API #3')));
});

test('Outbox preserves event when Message Queue is offline', () => {
  const lab = createLab();
  const queue = lab.nodes.find((n) => n.type === 'queue');
  queue.up = false;

  const events = runScenario(lab, 'order', 'order-outbox-1');
  assert.equal(lab.orderCount, 1);
  assert.equal(lab.outbox.length, 1);
  assert.ok(events.some((e) => e.message.includes('Outbox retains event')));
});


test('Challenge starts with a blank empty canvas and fails until learner builds topology', () => {
  const ch = CHALLENGES.find((c) => c.id === 'flash-sale');
  const blank = createChallengeLab('flash-sale');
  assert.equal(blank.nodes.length, 0);
  assert.equal(blank.edges.length, 0);
  const report = evaluateLoadTest(blank, ch);
  assert.equal(report.passed, false);
  assert.equal(report.errorPct, 100);
});

test('Load Test passes when learner scales topology with CDN, LB, 3 APIs, Cache, 2 DBs, Queue & Worker', () => {
  const ch = CHALLENGES.find((c) => c.id === 'flash-sale');
  const lab = {
    nodes: [
      { id: 1, type: 'client', x: 80, y: 300, up: true },
      { id: 2, type: 'cdn', x: 200, y: 300, up: true },
      { id: 3, type: 'lb', x: 340, y: 300, up: true },
      { id: 4, type: 'api', x: 500, y: 150, up: true },
      { id: 5, type: 'api', x: 500, y: 300, up: true },
      { id: 6, type: 'api', x: 500, y: 450, up: true },
      { id: 7, type: 'cache', x: 680, y: 150, up: true },
      { id: 8, type: 'db', x: 680, y: 300, up: true },
      { id: 9, type: 'db', x: 680, y: 420, up: true },
      { id: 10, type: 'queue', x: 820, y: 300, up: true },
      { id: 11, type: 'worker', x: 900, y: 300, up: true },
    ],
    edges: [
      [1, 2], [2, 3],
      [3, 4], [3, 5], [3, 6],
      [4, 7], [5, 7], [6, 7],
      [4, 8], [5, 8], [6, 9],
      [8, 10], [10, 11],
    ],
  };
  const report = evaluateLoadTest(lab, ch);
  assert.equal(report.passed, true, `Expected PASS, got issues: ${report.issues.join('; ')}`);
  assert.equal(report.errorPct, 0);
  assert.ok(report.p95Ms <= ch.targets.maxP95Ms);
});


test('Progressive 4-stage Test Suite passes Smoke on minimal 3-node build, fails at Growth, and passes 4/4 when scaled', () => {
  const ch = CHALLENGES.find((c) => c.id === 'flash-sale');
  const minimal = {
    nodes: [
      { id: 1, type: 'client', x: 120, y: 310, up: true },
      { id: 2, type: 'api', x: 420, y: 310, up: true },
      { id: 3, type: 'db', x: 740, y: 310, up: true },
    ],
    edges: [[1, 2], [2, 3]],
  };
  const minimalSuite = runTestSuite(minimal, ch);
  assert.equal(minimalSuite.totalCount, 4);
  assert.equal(minimalSuite.results[0].passed, true, 'Minimal 3-node build should pass Case 1 Smoke (low load)');
  assert.equal(minimalSuite.results[1].passed, false, 'Minimal 3-node build should fail Case 2 Growth traffic');
  assert.equal(minimalSuite.allPassed, false);

  const scaled = {
    nodes: [
      { id: 1, type: 'client', x: 80, y: 300, up: true },
      { id: 2, type: 'cdn', x: 200, y: 300, up: true },
      { id: 3, type: 'lb', x: 340, y: 300, up: true },
      { id: 4, type: 'api', x: 500, y: 150, up: true },
      { id: 5, type: 'api', x: 500, y: 300, up: true },
      { id: 6, type: 'api', x: 500, y: 450, up: true },
      { id: 7, type: 'cache', x: 680, y: 150, up: true },
      { id: 8, type: 'db', x: 680, y: 300, up: true },
      { id: 9, type: 'db', x: 680, y: 420, up: true },
      { id: 10, type: 'queue', x: 820, y: 300, up: true },
      { id: 11, type: 'worker', x: 900, y: 300, up: true },
    ],
    edges: [
      [1, 2], [2, 3],
      [3, 4], [3, 5], [3, 6],
      [4, 7], [5, 7], [6, 7],
      [4, 8], [5, 8], [6, 9],
      [8, 10], [10, 11],
    ],
  };
  const scaledSuite = runTestSuite(scaled, ch);
  assert.equal(scaledSuite.allPassed, true, `Expected 4/4 ACCEPTED, first failure: ${scaledSuite.firstFailure?.testCase?.name}`);
  assert.equal(scaledSuite.passedCount, 4);
});


test('all 20 real-world company CHALLENGES are well-formed and mathematically solvable (4/4 ACCEPTED)', () => {
  assert.equal(CHALLENGES.length, 20);
  const seen = new Set();
  for (const ch of CHALLENGES) {
    assert.ok(ch.id && !seen.has(ch.id), `Duplicate or missing challenge id: ${ch.id}`);
    seen.add(ch.id);
    assert.ok(ch.category && ch.company && ch.title, `Missing metadata on ${ch.id}`);
    assert.ok(ch.requirements?.length >= 2, `Missing requirements on ${ch.id}`);
    assert.ok(ch.hints?.length >= 1, `Missing hints on ${ch.id}`);

    // Programmatically construct a clean candidate architecture and verify at least one valid topology passes 4/4 within budget!
    let solved = false;
    for (const useCdn of [true, false]) {
      for (const useRl of [Boolean(ch.targets.requireRateLimit || ch.workload.botRatio >= 0.15), false]) {
        for (const apiCount of [2, 3, 4, 5]) {
          for (const dbCount of [1, 2, 3, 4]) {
            const nodes = [{ id: 1, type: 'client', x: 80, y: 300, up: true }];
            const edges = [];
            let prev = 1;
            let nextId = 2;
            if (useCdn) {
              const cid = nextId++;
              nodes.push({ id: cid, type: 'cdn', x: 180, y: 300, up: true });
              edges.push([prev, cid]);
              prev = cid;
            }
            if (useRl) {
              const rid = nextId++;
              nodes.push({ id: rid, type: 'ratelimit', x: 260, y: 300, up: true });
              edges.push([prev, rid]);
              prev = rid;
            }
            const lbId = nextId++;
            nodes.push({ id: lbId, type: 'lb', x: 360, y: 300, up: true });
            edges.push([prev, lbId]);

            const apiIds = [];
            for (let i = 0; i < apiCount; i++) {
              const aid = nextId++;
              apiIds.push(aid);
              nodes.push({ id: aid, type: 'api', x: 520, y: 120 + i * 90, up: true });
              edges.push([lbId, aid]);
            }
            const cacheId = nextId++;
            nodes.push({ id: cacheId, type: 'cache', x: 700, y: 120, up: true });
            const dbIds = [];
            for (let i = 0; i < dbCount; i++) {
              const did = nextId++;
              dbIds.push(did);
              nodes.push({ id: did, type: 'db', x: 700, y: 240 + i * 90, up: true });
            }
            for (const aid of apiIds) {
              edges.push([aid, cacheId]);
              for (const did of dbIds) edges.push([aid, did]);
            }
            if (ch.targets.requireAsync) {
              const qid = nextId++;
              const wid = nextId++;
              nodes.push({ id: qid, type: 'queue', x: 860, y: 280, up: true });
              nodes.push({ id: wid, type: 'worker', x: 980, y: 280, up: true });
              edges.push([dbIds[0], qid], [qid, wid]);
            }
            const suite = runTestSuite({ nodes, edges }, ch);
            if (suite.allPassed) {
              solved = true;
              break;
            }
          }
          if (solved) break;
        }
        if (solved) break;
      }
      if (solved) break;
    }
    assert.ok(solved, `Challenge "${ch.id}" (${ch.title}) had no passing 4/4 architecture within budget/SLA!`);
  }
});
