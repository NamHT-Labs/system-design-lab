import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredCases, coverageReport } from '../src/components/playground/loadProfiles.mjs';
import { runSuiteCase, validateCase } from '../src/components/playground/testSuite.mjs';
import { buildRun, compareRuns } from '../src/components/playground/runHistory.mjs';

const nodes = [
  { id: 'client', name: 'Client', capacity: '', latency: 0, online: true },
  { id: 'edge', name: 'Load balancer', capacity: 500, latency: 1, online: true, skipOffline: true },
  { id: 'api-a', name: 'Payment API A', capacity: 100, latency: 5, online: true },
  { id: 'api-b', name: 'Payment API B', capacity: 100, latency: 5, online: true },
];
const edges = [['client', 'edge'], ['edge', 'api-a'], ['edge', 'api-b']]
  .map(([from, to], index) => ({ id: String(index), from, to, weight: 1 }));
const entry = 'client';
const required = requiredCases(nodes, edges, entry, 80, 2, 'api-a');
const tests = required.map((item, index) => ({ ...item, id: `test-${index}` }));
const validate = (item) => Boolean(validateCase(item, nodes));

test('requires scheduled bursts and rare faults, with a separate warning for unrun scenarios', () => {
  assert.deepEqual(required.map((item) => item.coverage), ['sale', 'repeat', 'failover', 'correlated', 'slow', 'degraded']);
  assert.equal(coverageReport(required, [], {}, validate).missing.length, 6);
  assert.equal(coverageReport(required, tests, {}, validate).unrun.length, 6);
  const results = Object.fromEntries(tests.map((item) => [item.id, runSuiteCase(item, nodes, edges, entry)]));
  assert.deepEqual(coverageReport(required, tests, results, validate).unrun, []);
  assert.equal(coverageReport(required, tests.map((item) => item.coverage === 'slow' ? { ...item, maxLatency: null } : item), results, validate).missing.includes('slow'), true);
});

test('timeline records when a burst fails and accounts for its duration without mutating nodes', () => {
  const sale = tests.find((item) => item.coverage === 'sale');
  const result = runSuiteCase(sale, nodes, edges, entry);
  assert.equal(result.status, 'fail');
  const first = result.phases.find((phase) => phase.status === 'fail');
  assert.equal(first.title, 'Opening burst');
  assert.equal(first.startSeconds, 1800);
  assert.equal(result.droppedRequests, 40 * 300);
  assert.equal(result.phases.at(-1).status, 'pass');
  assert.equal(nodes[2].online, true);
  const firstRun = buildRun({ history: [], kind: 'manual', tests: [sale], results: { [sale.id]: result }, nodes, edges, entry, id: 'first' });
  const edited = { ...sale, phases: sale.phases.map((phase, index) => index === 3 ? { ...phase, seconds: 30 } : phase) };
  const secondRun = buildRun({ history: [firstRun], kind: 'manual', tests: [edited],
    results: { [sale.id]: runSuiteCase(edited, nodes, edges, entry) }, nodes, edges, entry, id: 'second' });
  assert.equal(compareRuns(firstRun, secondRun)[0].change, 'edited');
  assert.match(firstRun.cases[0].reasons[0], /First failed phase: Opening burst/);
});

test('a checkout mix shift holds total load steady and changes downstream pressure', () => {
  const labeled = edges.map((edge) => edge.to === 'api-a' ? { ...edge, label: 'checkout', weight: 28 }
    : edge.to === 'api-b' ? { ...edge, weight: 72 } : edge);
  const checks = requiredCases(nodes, labeled, entry, 80, 2, 'api-a');
  const mix = checks.find((item) => item.coverage === 'mix');
  const run = runSuiteCase(mix, nodes, labeled, entry);
  assert.equal(mix.input, 160);
  assert.match(mix.title, /28% → 40%/);
  assert.equal(Math.round(run.result.stats['api-a'].load), 64);
  assert.equal(labeled.find((edge) => edge.to === 'api-a').weight, 28);
});
