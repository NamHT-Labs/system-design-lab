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
