import assert from 'node:assert/strict';
import test from 'node:test';
import { appendRuns, buildRun, compareRuns, normalizeRunHistory, sameRunInputs } from '../src/components/playground/runHistory.mjs';
import { encodeProject, parseProject, INITIAL_DIAGRAM } from '../src/components/playground/projects.mjs';
import { runSuiteCase } from '../src/components/playground/testSuite.mjs';

const entry = 'client';
const nodes = [{ id: 'client', capacity: '', latency: 0, online: true },
  { id: 'api', name: 'Checkout API', capacity: 80, latency: 10, online: true }];
const edges = [{ id: 'edge', from: 'client', to: 'api', weight: 1 }];
const setup = (id, input) => ({ id, title: id, input, minDelivery: 99, maxLatency: 12, fault: 'none', affected: [], amount: 0 });
const run = (history, tests, topology, kind = 'manual', baselineId = null) => buildRun({
  history, tests, nodes: topology, edges, entry, kind, baselineId,
  results: Object.fromEntries(tests.map((item) => [item.id, runSuiteCase(item, topology, edges, entry)])),
  id: `run-${history.length + 1}`, now: 1234,
});

test('retains reasons before and after a fix and separates new and edited cases', () => {
  const original = [setup('fixed', 100), setup('edited', 120), setup('removed', 30), setup('still', 200)];
  const first = run([], original, nodes);
  const upgraded = nodes.map((node) => node.id === 'api' ? { ...node, capacity: 150 } : node);
  const second = run([first], [original[0], { ...original[1], minDelivery: 90 }, original[3], setup('new', 90)], upgraded, 'after-fix', first.id);
  const rows = compareRuns(first, second);
  assert.deepEqual(rows.map(({ id, change }) => [id, change]), [
    ['fixed', 'fixed'], ['edited', 'edited'], ['still', 'still-failing'], ['new', 'new'], ['removed', 'removed'],
  ]);
  assert.match(rows[0].previous.reasons[0], /80.0% is below 99%/);
  assert.deepEqual(rows[0].previous.bottlenecks, ['Checkout API: 20 RPS dropped']);
  assert.equal(rows[0].current.dropped, 0);
  assert.equal(rows[3].previous, undefined);
  assert.equal(sameRunInputs(first, run([first], original, nodes)), true);
  assert.equal(sameRunInputs(first, second), false);
});

test('export and import retain independent run snapshots even if current tests were deleted', () => {
  const baseline = run([], [setup('historical', 100)], nodes);
  const project = { name: 'History', views: [{ name: 'Main', diagram: { ...INITIAL_DIAGRAM, runs: [baseline] } }] };
  const restored = parseProject(encodeProject(project), () => 'copied').views[0].diagram;
  assert.deepEqual(restored.tests, []);
  assert.deepEqual(restored.runs, [baseline]);
  assert.equal(appendRuns(Array(20).fill(baseline), baseline).length, 20);
  assert.deepEqual(normalizeRunHistory([baseline, baseline, { id: 'junk' }]), [baseline]);
});
