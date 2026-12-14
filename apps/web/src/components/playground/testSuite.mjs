import { requiredCases } from './loadProfiles.mjs';
import { simulateTraffic } from './traffic.mjs';

export const MAX_TEST_CASES = 100;
const TYPES = ['none', 'offline', 'capacity', 'latency'];
const bounded = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function validateFault(value, ids) {
  if (!value || !bounded(value.input, 1, 1e14) || !TYPES.includes(value.fault)) return null;
  const affected = value.fault === 'none' ? [] : value.affected;
  if (!Array.isArray(affected) || (value.fault !== 'none' && !affected.length) || !affected.every((id) => ids.has(id))) return null;
  if (value.fault === 'capacity' && !bounded(value.amount, 0, 100)) return null;
  if (value.fault === 'latency' && !bounded(value.amount, 0, 1e6)) return null;
  if (value.routing !== undefined && (!Array.isArray(value.routing) || value.routing.length > 50 ||
    !value.routing.every((item) => item && typeof item.id === 'string' && bounded(item.weight, .0001, 1e9)))) return null;
  return {
    input: value.input, fault: value.fault, affected: [...new Set(affected)],
    amount: value.fault === 'capacity' || value.fault === 'latency' ? value.amount : 0,
    ...(value.routing ? { routing: value.routing.map(({ id, weight }) => ({ id, weight })) } : {}),
  };
}

export function validateCase(value, nodes) {
  if (!value || typeof value.title !== 'string' || !value.title.trim() ||
      !bounded(value.minDelivery, 0, 100) || (value.maxLatency !== null && !bounded(value.maxLatency, 0, 1e9))) return null;
  const ids = new Set(nodes.filter((node) => !node.annotation).map((node) => node.id));
  const fault = validateFault(value, ids);
  if (!fault) return null;
  const result = { title: value.title.trim().slice(0, 90), ...fault, minDelivery: value.minDelivery, maxLatency: value.maxLatency };
  if (['sale', 'repeat', 'failover', 'correlated', 'slow', 'degraded', 'mix'].includes(value.coverage)) result.coverage = value.coverage;
  if (value.phases !== undefined) {
    if (!Array.isArray(value.phases) || value.phases.length < 2 || value.phases.length > 12) return null;
    const phases = [];
    for (const phase of value.phases) {
      const setup = validateFault(phase, ids);
      if (!setup || typeof phase.title !== 'string' || !phase.title.trim() || !bounded(phase.seconds, 1, 86400)) return null;
      phases.push({ title: phase.title.trim().slice(0, 80), seconds: phase.seconds, ...setup });
    }
    result.phases = phases;
  }
  return result;
}

export function generateSuite(nodes, edges, entry, baseline, multiplier, failureNode) {
  const peak = Math.min(1e14, Math.round(baseline * multiplier));
  const report = simulateTraffic(nodes, edges, entry, peak);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edgeSources = new Set(edges.map((edge) => edge.from));
  const connected = Object.keys(report.stats || {}).filter((id) => id !== entry && byId.get(id).online);
  const ranked = connected.sort((a, b) => {
    const utilization = (id) => report.stats[id].load / (Number(byId.get(id).capacity) || Infinity);
    return utilization(b) - utilization(a);
  });
  const targets = [...new Set([failureNode, ...ranked])].filter((id) => id && id !== entry && byId.has(id));
  const cases = [];
  function add(title, input, fault = 'none', affected = [], amount = 0) {
    cases.push({ title, input: Math.max(1, Math.min(1e14, Math.round(input))), fault, affected, amount, minDelivery: 99, maxLatency: null });
  }
  for (const [title, rate] of [
    ['Smoke traffic', baseline * .1], ['Quiet period', baseline * .25], ['Half baseline', baseline * .5],
    ['Baseline', baseline], ['Growth · baseline ×1.5', baseline * 1.5], ['Peak', peak],
    ['Peak +25%', peak * 1.25], ['Peak +50%', peak * 1.5], ['Surge · peak ×2', peak * 2],
    ['Surge · peak ×3', peak * 3],
  ]) add(title, rate);

  for (const id of targets.slice(0, 4)) {
    const label = byId.get(id).name || byId.get(id).service || id;
    add(`${label} unavailable at peak`, peak, 'offline', [id]);
    if (byId.get(id).capacity !== '') add(`${label} at 50% capacity`, peak, 'capacity', [id], 50);
    add(`${label} adds 100 ms`, peak, 'latency', [id], 100);
  }
  if (targets.length >= 2) add('Two dependent components unavailable', peak, 'offline', targets.slice(0, 2));
  const terminal = targets.find((id) => !edgeSources.has(id));
  if (terminal) add('Downstream slowdown at baseline', baseline, 'latency', [terminal], 250);

  // Small graphs still get a load sweep with independently reproducible inputs.
  const inputs = new Set(cases.filter((test) => test.fault === 'none').map((test) => test.input));
  for (let step = 1; cases.length < 20; step++) {
    let input = Math.min(1e14, Math.max(1, Math.round(baseline * (1 + step * .15))));
    while (inputs.has(input) && input < 1e14) input++;
    if (inputs.has(input)) {
      input = 1;
      while (inputs.has(input)) input++;
    }
    inputs.add(input);
    add(`Capacity sweep · ${input.toLocaleString()} RPS`, input);
  }
  return [...cases.slice(0, 24), ...requiredCases(nodes, edges, entry, baseline, multiplier, failureNode)];
}

function runPhase(valid, nodes, edges, entry) {
  const affected = new Set(valid.affected);
  if (valid.fault === 'capacity' && nodes.some((node) => affected.has(node.id) && node.capacity === '')) {
    return { status: 'invalid', result: { error: 'Set a finite capacity on affected components before reducing it.' } };
  }
  const overrides = nodes.map((node) => {
    if (!affected.has(node.id)) return node;
    if (valid.fault === 'offline') return { ...node, online: false };
    if (valid.fault === 'capacity' && node.capacity !== '') return { ...node, capacity: node.capacity * valid.amount / 100 };
    if (valid.fault === 'latency') return { ...node, latency: Number(node.latency) + valid.amount };
    return node;
  });
  const routing = new Map(valid.routing?.map(({ id, weight }) => [id, weight]));
  if ([...routing.keys()].some((id) => !edges.some((edge) => edge.id === id))) {
    return { status: 'invalid', result: { error: 'A connection used by this traffic mix no longer exists.' } };
  }
  const links = routing.size ? edges.map((edge) => routing.has(edge.id) ? { ...edge, weight: routing.get(edge.id) } : edge) : edges;
  const result = simulateTraffic(overrides, links, entry, valid.input);
  if (result.error) return { status: 'invalid', result };
  const delivery = Math.min(100, result.delivered * 100 / valid.input);
  const deliveryPass = delivery + 1e-8 >= valid.minDelivery;
  const latencyPass = valid.maxLatency === null || (result.delivered > 0 && result.maxPathMs <= valid.maxLatency);
  return { status: deliveryPass && latencyPass ? 'pass' : 'fail', delivery, deliveryPass, latencyPass, result };
}

export function runSuiteCase(test, nodes, edges, entry) {
  const valid = validateCase(test, nodes);
  if (!valid) return { status: 'invalid', result: { error: 'Check inputs, durations and affected components.' } };
  if (!valid.phases) return runPhase(valid, nodes, edges, entry);

  const phases = [];
  let worst = null;
  let offset = 0;
  let droppedRequests = 0;
  for (const phase of valid.phases) {
    const run = runPhase({ ...valid, ...phase }, nodes, edges, entry);
    if (run.status === 'invalid') return { ...run, result: { error: `${phase.title}: ${run.result.error}` } };
    phases.push({ title: phase.title, input: phase.input, startSeconds: offset, seconds: phase.seconds, status: run.status,
      delivery: run.delivery, pathMs: run.result.maxPathMs, dropped: run.result.dropped,
      deliveryPass: run.deliveryPass, latencyPass: run.latencyPass });
    offset += phase.seconds;
    droppedRequests += phase.seconds * run.result.dropped;
    if (!worst || (run.status === 'fail' && worst.run.status !== 'fail') ||
      (run.status === worst.run.status && (run.delivery < worst.run.delivery ||
        (run.delivery === worst.run.delivery && run.result.maxPathMs > worst.run.result.maxPathMs)))) worst = { run, phase };
  }
  return { ...worst.run, phases, previewPhase: worst.phase, droppedRequests };
}

export function suiteCaseSignature(test) {
  const fault = (item) => [item.input, item.fault, [...(item.affected || [])].sort(), item.amount || 0, item.routing || []];
  return JSON.stringify([fault(test), test.minDelivery, test.maxLatency, test.phases?.map((phase) => [phase.seconds, ...fault(phase)])]);
}

export function parseSuggestions(text, nodes, existing = []) {
  const payload = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const data = JSON.parse(payload);
  if (!Array.isArray(data)) throw new Error('Expected a JSON array of test cases.');
  const seen = new Set(existing.map(suiteCaseSignature));
  const accepted = [];
  for (const value of data.slice(0, 12)) {
    const test = validateCase(value, nodes);
    if (!test || seen.has(suiteCaseSignature(test))) continue;
    seen.add(suiteCaseSignature(test));
    accepted.push(test);
  }
  return accepted;
}

export function summarizeSuite(tests, results) {
  return tests.flatMap((test) => {
    const run = results[test.id];
    if (!run) return [];
    return [{
      title: test.title, input: test.input, targetDeliveryPct: test.minDelivery, targetPathMs: test.maxLatency,
      fault: test.fault, affected: test.affected, status: run.status, coverage: test.coverage, routing: test.routing, phases: run.phases, droppedRequests: run.droppedRequests,
      delivered: run.result.delivered, dropped: run.result.dropped, pathMs: run.result.maxPathMs, error: run.result.error,
      bottlenecks: Object.entries(run.result.stats || {}).filter(([, stat]) => stat.rejected > 0)
        .sort(([, a], [, b]) => b.rejected - a.rejected).slice(0, 3).map(([id, stat]) => ({ id, dropped: stat.rejected })),
    }];
  });
}

export function defaultSuitePreview(tests, results, peakRps) {
  const executed = tests.filter((item) => results[item.id] && results[item.id].status !== 'invalid');
  const candidates = executed.filter((item) => item.fault === 'none' && !item.phases && !item.routing?.length);
  return candidates.reduce((best, item) => (
    !best || Math.abs(item.input - peakRps) < Math.abs(best.input - peakRps) ? item : best
  ), null) || executed[0] || tests.find((item) => results[item.id]) || null;
}
