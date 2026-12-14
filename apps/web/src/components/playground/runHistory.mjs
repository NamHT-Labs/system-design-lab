import { MAX_TEST_CASES } from './testSuite.mjs';

export const MAX_SAVED_RUNS = 20;
const OUTCOMES = ['pass', 'fail', 'invalid'];
const KINDS = ['manual', 'before-fix', 'after-fix'];
const number = (value) => Number.isFinite(value) ? value : null;
const text = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';

function caseSignature({ input, minDelivery, maxLatency, fault, affected, amount, phases, routing }) {
  const inputs = [input, minDelivery, maxLatency, fault,
    fault === 'none' ? [] : [...(affected || [])].sort(), fault === 'capacity' || fault === 'latency' ? amount : 0];
  if (phases) inputs.push(phases.map((stage) => [stage.seconds, stage.input, stage.fault, [...stage.affected].sort(), stage.amount, stage.routing || []]));
  if (routing?.length) inputs.push(routing);
  return JSON.stringify(inputs);
}

function designSignature(nodes, edges, entry) {
  // Keep the snapshot small while detecting differences in simulation inputs.
  const source = JSON.stringify([
    entry,
    nodes.map(({ id, capacity, latency, online, skipOffline }) => [id, capacity, latency, online, skipOffline]),
    edges.map(({ from, to, weight, latency, standby }) => [from, to, weight, latency || 0, ...(standby ? [true] : [])]),
  ]);
  let hash = 2166136261;
  for (let index = 0; index < source.length; index++) hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
  return `${source.length}-${(hash >>> 0).toString(36)}`;
}

export function buildRun({ history, kind, tests, results, nodes, edges, entry, changes = [], baselineId = null, id, now = Date.now() }) {
  const names = new Map(nodes.map((node) => [node.id, node.name || node.service || 'Unnamed']));
  return {
    id, sequence: (history.at(-1)?.sequence ?? 0) + 1, kind, now, baselineId,
    design: designSignature(nodes, edges, entry),
    changes: changes.map(({ id, patch, source }) => ({ name: names.get(id) || id, patch, source })),
    cases: tests.flatMap((test) => {
      const outcome = results[test.id];
      if (!outcome) return [];
      const { result } = outcome;
      const reasons = [];
      if (outcome.previewPhase && outcome.status === 'fail') reasons.push(`First failed phase: ${outcome.phases.find((phase) => phase.status === 'fail')?.title}. Showing worst phase: ${outcome.previewPhase.title}.`);
      if (result.error) reasons.push(result.error);
      if (outcome.deliveryPass === false) reasons.push(`Delivery ${outcome.delivery.toFixed(1)}% is below ${test.minDelivery}%.`);
      if (outcome.latencyPass === false) reasons.push(result.delivered > 0
        ? `Path latency ${result.maxPathMs.toFixed(1)} ms exceeds ${test.maxLatency} ms.`
        : 'No delivered requests to measure path latency.');
      const bottlenecks = Object.entries(result.stats || {}).filter(([, stat]) => stat.rejected > 0)
        .sort(([, a], [, b]) => b.rejected - a.rejected).slice(0, 3)
        .map(([id, stat]) => `${names.get(id) || id}: ${Math.round(stat.rejected).toLocaleString()} RPS dropped`);
      return [{
        id: test.id, title: test.title, signature: caseSignature(test), status: outcome.status,
        input: test.input, minDelivery: test.minDelivery, maxLatency: test.maxLatency,
        fault: test.fault, affected: (test.affected || []).map((id) => names.get(id) || id), amount: test.amount,
        delivery: number(outcome.delivery), dropped: number(result.dropped), latency: result.delivered > 0 ? number(result.maxPathMs) : null,
        reasons, bottlenecks,
        ...(outcome.phases ? { phases: outcome.phases, droppedRequests: outcome.droppedRequests } : {}),
      }];
    }),
  };
}

export function sameRunInputs(a, b) {
  if (!a || a.design !== b.design || a.cases.length !== b.cases.length) return false;
  const signatures = new Map(a.cases.map((item) => [item.id, item.signature]));
  return b.cases.every((item) => signatures.get(item.id) === item.signature);
}

export function appendRuns(history, ...runs) {
  return [...history, ...runs].slice(-MAX_SAVED_RUNS);
}

export function compareRuns(before, after) {
  const old = new Map((before?.cases || []).map((item) => [item.id, item]));
  const items = (after?.cases || []).map((current) => {
    const previous = old.get(current.id);
    old.delete(current.id);
    let change = 'unchanged';
    if (!previous) change = before ? 'new' : 'unchanged';
    else if (previous.signature !== current.signature) change = 'edited';
    else if (previous.status === 'fail' && current.status === 'pass') change = 'fixed';
    else if (previous.status === 'pass' && current.status === 'fail') change = 'regressed';
    else if (previous.status === 'fail' && current.status === 'fail') change = 'still-failing';
    else if (previous.status !== current.status) change = 'changed';
    return { id: current.id, previous, current, change };
  });
  for (const previous of old.values()) items.push({ id: previous.id, previous, current: null, change: 'removed' });
  return items;
}

export function normalizeRunHistory(value) {
  if (!Array.isArray(value)) return [];
  const identifiers = new Set();
  return value.slice(-MAX_SAVED_RUNS).flatMap((run) => {
    if (!run || typeof run.id !== 'string' || !/^[\w-]{1,100}$/.test(run.id) || identifiers.has(run.id) ||
      !Array.isArray(run.cases) || !Number.isSafeInteger(run.sequence) || run.sequence < 1 || !KINDS.includes(run.kind)) return [];
    identifiers.add(run.id);
    const caseIds = new Set();
    const cases = run.cases.slice(0, MAX_TEST_CASES).flatMap((item) => {
      if (!item || typeof item.id !== 'string' || caseIds.has(item.id) || !OUTCOMES.includes(item.status)) return [];
      caseIds.add(item.id);
      return [{
        id: text(item.id, 100), title: text(item.title, 90), signature: text(item.signature, 120000), status: item.status,
        input: number(item.input), minDelivery: number(item.minDelivery), maxLatency: number(item.maxLatency),
        fault: text(item.fault, 20), affected: Array.isArray(item.affected) ? item.affected.slice(0, 1000).map((name) => text(name, 100)) : [],
        amount: number(item.amount), delivery: number(item.delivery), dropped: number(item.dropped), latency: number(item.latency),
        reasons: Array.isArray(item.reasons) ? item.reasons.slice(0, 4).map((reason) => text(reason, 240)) : [],
        ...(Array.isArray(item.phases) ? { phases: item.phases.slice(0, 12).filter(Boolean).map((phase) => ({
          title: text(phase.title, 80), input: number(phase.input), startSeconds: number(phase.startSeconds), seconds: number(phase.seconds),
          status: OUTCOMES.includes(phase.status) ? phase.status : 'invalid', delivery: number(phase.delivery),
          pathMs: number(phase.pathMs), dropped: number(phase.dropped),
          deliveryPass: phase.deliveryPass === true, latencyPass: phase.latencyPass === true,
        })), droppedRequests: number(item.droppedRequests) } : {}),
        bottlenecks: Array.isArray(item.bottlenecks) ? item.bottlenecks.slice(0, 3).map((value) => text(value, 160)) : [],
      }];
    });
    const changes = Array.isArray(run.changes) ? run.changes.slice(0, 6).flatMap((change) => {
      if (!change || !change.patch || !change.source) return [];
      const patch = {};
      const source = {};
      for (const key of ['capacity', 'latency', 'skipOffline']) {
        const value = change.patch[key];
        if (key === 'skipOffline' ? typeof value !== 'boolean' : !Number.isFinite(value)) continue;
        patch[key] = change.patch[key];
        const previous = change.source[key];
        if (key === 'capacity') source[key] = number(previous) ?? '';
        if (key === 'latency') source[key] = number(previous) ?? 0;
        if (key === 'skipOffline' && typeof previous === 'boolean') source[key] = previous;
      }
      return [{ name: text(change.name, 100), patch, source }];
    }) : [];
    return [{ id: run.id, sequence: run.sequence, kind: run.kind, now: number(run.now) ?? 0,
      baselineId: text(run.baselineId, 100) || null, design: text(run.design, 40), changes, cases }];
  });
}
