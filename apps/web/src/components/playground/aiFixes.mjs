import { generateSuite, MAX_TEST_CASES, parseSuggestions, runSuiteCase } from './testSuite.mjs';

const MAX_FIXES = 6;
const numeric = (value, limit) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= limit;

export function parseFixPlan(text, nodes, tests) {
  const payload = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const plan = JSON.parse(payload);
  if (!Array.isArray(plan?.changes)) throw new Error('Expected a list of proposed changes.');
  const byId = new Map(nodes.filter((node) => !node.annotation).map((node) => [node.id, node]));
  const picked = new Set();
  const changes = [];

  for (const change of plan.changes.slice(0, MAX_FIXES)) {
    const node = byId.get(change?.nodeId);
    if (!node || picked.has(node.id)) continue;
    const patch = {};
    if (numeric(change.capacity, 1e12) && change.capacity !== node.capacity) patch.capacity = change.capacity;
    if (numeric(change.latency, 1e9) && change.latency !== node.latency) patch.latency = change.latency;
    if (typeof change.skipOffline === 'boolean' && change.skipOffline !== node.skipOffline) patch.skipOffline = change.skipOffline;
    if (!Object.keys(patch).length) continue;
    picked.add(node.id);
    changes.push({
      id: node.id, patch, source: Object.fromEntries(Object.keys(patch).map((key) => [key, node[key]])),
      reason: typeof change.reason === 'string' ? change.reason.slice(0, 260) : '',
    });
  }

  return { changes, tests: parseSuggestions(JSON.stringify(Array.isArray(plan.tests) ? plan.tests : []), nodes, tests) };
}

export function applyFixPlan({ nodes, edges, entry, tests, plan, baseline, peakMultiplier, failureNode, makeId, configure = (items) => items }) {
  if (!plan.changes.length) throw new Error('No valid changes to apply.');
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const change of plan.changes) {
    const node = byId.get(change.id);
    if (!node || Object.entries(change.source).some(([key, value]) => node[key] !== value)) {
      throw new Error('A component changed after this preview. Generate a fresh fix plan.');
    }
  }

  const patches = new Map(plan.changes.map(({ id, patch }) => [id, patch]));
  const updated = nodes.map((node) => patches.has(node.id) ? { ...node, ...patches.get(node.id) } : node);
  const suite = tests.length ? tests : generateSuite(configure(nodes), edges, entry, baseline, peakMultiplier, failureNode)
    .map((test) => ({ ...test, id: makeId(), source: 'generated' }));
  const peak = Math.min(1e14, Math.round(baseline * peakMultiplier));
  const verification = plan.changes.flatMap(({ id }) => {
    const name = byId.get(id).name || byId.get(id).service || 'Component';
    return [
      { title: `${name}: post-fix headroom`, input: Math.min(1e14, Math.round(peak * 1.1)), fault: 'none',
        affected: [], amount: 0, minDelivery: 99, maxLatency: null },
      { title: `${name}: post-fix outage`, input: peak, fault: 'offline',
        affected: [id], amount: 0, minDelivery: 99, maxLatency: null },
    ];
  });
  const aiTests = parseSuggestions(JSON.stringify(plan.tests), updated, suite)
    .slice(0, MAX_TEST_CASES - suite.length).map((test) => ({ ...test, id: makeId(), source: 'ai' }));
  const added = [...aiTests, ...parseSuggestions(JSON.stringify(verification), updated, [...suite, ...aiTests])
    .slice(0, MAX_TEST_CASES - suite.length - aiTests.length)
    .map((test) => ({ ...test, id: makeId(), source: 'generated' }))];
  const combined = [...suite, ...added];
  const beforeNodes = configure(nodes);
  const afterNodes = configure(updated);
  const before = Object.fromEntries(suite.map((test) => [test.id, runSuiteCase(test, beforeNodes, edges, entry)]));
  const results = Object.fromEntries(combined.map((test) => [test.id, runSuiteCase(test, afterNodes, edges, entry)]));
  const count = (runs) => Object.values(runs).filter((run) => run.status === 'pass').length;
  const comparableAfter = Object.fromEntries(suite.map((test) => [test.id, results[test.id]]));

  return { nodes: updated, tests: combined, results, baseline: { tests: suite, results: before }, summary: {
    compared: suite.length, before: count(before), after: count(comparableAfter),
    added: added.length, aiAdded: aiTests.length,
    changes: plan.changes,
    beforeStatus: Object.fromEntries(suite.map((test) => [test.id, before[test.id].status])),
    addedIds: added.map((test) => test.id),
    fixed: suite.filter((test) => before[test.id].status === 'fail' && results[test.id].status === 'pass').map((test) => test.title),
    regressions: suite.filter((test) => before[test.id].status === 'pass' && results[test.id].status !== 'pass').map((test) => test.title),
  } };
}
