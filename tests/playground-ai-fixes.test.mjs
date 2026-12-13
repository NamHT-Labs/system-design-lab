import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFixPlan, parseFixPlan } from '../src/components/playground/aiFixes.mjs';

const nodes = [
  { id: 'client', name: 'Client', capacity: '', latency: 0, online: true },
  { id: 'api', name: 'API', capacity: 80, latency: 5, online: true },
  { id: 'note', name: 'Note', annotation: true },
];
const edges = [{ id: 'traffic', from: 'client', to: 'api', weight: 1 }];
const original = { id: 'baseline', title: 'Baseline', input: 100, minDelivery: 99, maxLatency: null, fault: 'none', affected: [], amount: 0 };
const ai = { ...original, title: 'AI latency check', input: 110, maxLatency: 10 };
const fix = { nodeId: 'api', reason: 'Increase capacity to meet target', capacity: 150 };

test('parses only supported fixes to existing traffic nodes', () => {
  const plan = parseFixPlan(JSON.stringify({ changes: [
    { nodeId: 'unknown', capacity: 9000 },
    { nodeId: 'note', skipOffline: true },
    { ...fix, online: false, name: 'unsafe change' },
    { nodeId: 'api', latency: 3 },
  ], tests: [ai] }), nodes, [original]);
  assert.deepEqual(plan.changes, [{ id: 'api', patch: { capacity: 150 }, source: { capacity: 80 }, reason: fix.reason }]);
  assert.equal(plan.tests.length, 1);
});

test('applies validated changes, preserves criteria and reports an equal-scope before/after comparison', () => {
  const traffic = nodes.filter((node) => !node.annotation);
  const plan = parseFixPlan(JSON.stringify({ changes: [fix], tests: [ai] }), traffic, [original]);
  let index = 0;
  const run = applyFixPlan({ nodes: traffic, edges, entry: 'client', tests: [original], plan,
    baseline: 100, peakMultiplier: 2, makeId: () => `auto-${++index}` });
  assert.equal(run.nodes[1].capacity, 150);
  assert.equal(traffic[1].capacity, 80);
  assert.equal(run.tests[0], original);
  assert.equal(run.results.baseline.status, 'pass');
  assert.equal(run.summary.before, 0);
  assert.equal(run.summary.after, 1);
  assert.equal(run.summary.aiAdded, 1);
  assert.deepEqual(run.summary.beforeStatus, { baseline: 'fail' });
  assert.deepEqual(run.summary.fixed, ['Baseline']);
  assert.deepEqual(run.summary.changes, plan.changes);
  assert.ok(run.summary.addedIds.every((id) => run.results[id]));
  assert.ok(run.summary.added > 1);
  assert.equal(Object.keys(run.results).length, run.tests.length);
  assert.throws(() => applyFixPlan({ nodes: run.nodes, plan }), /after this preview/);
});
