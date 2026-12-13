import { simulateTraffic } from './traffic.mjs';

const LABELS = {
  sale: 'Scheduled ramp, spike and cooldown',
  repeat: 'Repeated peak and recovery',
  failover: 'Peak with a component offline',
  correlated: 'Correlated failures at peak',
  slow: 'Slow dependency at peak',
  degraded: 'Capacity degradation at peak',
  mix: 'Checkout-heavy traffic mix at the same peak RPS',
};

const clampRate = (value) => Math.max(1, Math.min(1e14, Math.round(value)));

export function requiredCases(nodes, edges, entry, baseline, peakMultiplier, failureNode) {
  if (!nodes.some((node) => node.id === entry)) return [];
  const peak = clampRate(baseline * peakMultiplier);
  const report = simulateTraffic(nodes, edges, entry, peak);
  const reachable = Object.keys(report.stats || {});
  const downstream = nodes.filter((node) => node.id !== entry && node.online && reachable.includes(node.id));
  const rank = (node) => report.stats[node.id].load / (Number(node.capacity) || Infinity);
  const ranked = [...downstream].sort((a, b) => rank(b) - rank(a));
  const explicit = downstream.find((node) => node.id === failureNode);
  const primary = explicit || ranked[0];
  // Prefer a second target behind the same parent, such as another replica in
  // a pool, before selecting a separate downstream fault.
  const parents = new Set(edges.filter((edge) => edge.to === primary?.id).map(({ from }) => from));
  const siblingIds = new Set(edges.filter(({ from }) => parents.has(from)).map(({ to }) => to));
  const secondary = ranked.find((node) => node.id !== primary?.id && siblingIds.has(node.id))
    || ranked.find((node) => node.id !== primary?.id);
  const slow = downstream.find((node) => /payment|external/i.test(`${node.name} ${node.service}`))
    || downstream.find((node) => !edges.some((edge) => edge.from === node.id)) || primary;
  const finite = ranked.find((node) => Number(node.capacity) > 0);
  const phase = (title, input, seconds, fault = 'none', affected = [], amount = 0) => ({
    title, input: clampRate(input), seconds, fault, affected, amount,
  });
  const cases = [];
  const add = (coverage, title, fields) => cases.push({
    coverage, title, input: peak, minDelivery: 99, maxLatency: null, fault: 'none', affected: [], amount: 0, ...fields,
  });

  add('sale', 'Scheduled sale: ramp, burst, sustain and cooldown', { phases: [
    phase('Normal traffic', baseline, 900),
    phase('Ramp midpoint', (baseline + peak) / 2, 450),
    phase('Pre-sale peak', peak, 450),
    phase('Opening burst', peak * 1.5, 300),
    phase('Sustained sale', peak, 3600),
    phase('Cooldown', baseline, 900),
  ] });
  add('repeat', 'Two sale waves with a short recovery window', { phases: [
    phase('First wave', peak, 900), phase('Short lull', Math.min(baseline, Math.max(1, peak * .75)), 180),
    phase('Second wave', peak * 1.25, 900), phase('Recovery', baseline, 600),
  ] });
  if (primary) add('failover', `Peak outage: ${primary.name || primary.service || primary.id}`,
    { fault: 'offline', affected: [primary.id] });
  if (primary && secondary) add('correlated', 'Two components fail during the opening burst',
    { input: clampRate(peak * 1.25), fault: 'offline', affected: [primary.id, secondary.id] });
  if (slow) add('slow', `Peak dependency slowdown: ${slow.name || slow.service || slow.id}`, {
    fault: 'latency', affected: [slow.id], amount: 250,
    maxLatency: Math.ceil((report.maxPathMs || 0) + 100),
  });
  if (finite) add('degraded', 'Opening burst before planned capacity is ready', { phases: [
    phase('Before opening', baseline, 900),
    phase('Opening with reduced capacity', peak * 1.25, 120, 'capacity', [finite.id], 50),
    phase('Capacity restored', peak, 900),
    phase('Cooldown', baseline, 600),
  ] });
  const checkout = edges.find((edge) => reachable.includes(edge.from) && /checkout/i.test(edge.label || ''));
  const siblings = checkout ? edges.filter((edge) => edge.from === checkout.from && edge.id !== checkout.id) : [];
  const siblingWeight = siblings.reduce((sum, edge) => sum + Number(edge.weight), 0);
  if (checkout && siblingWeight > 0) {
    const checkoutShare = Number(checkout.weight) / (Number(checkout.weight) + siblingWeight);
    const stressedShare = Math.min(.98, checkoutShare + Math.min(.12, (1 - checkoutShare) / 2));
    add('mix', `Peak checkout mix: ${Math.round(checkoutShare * 100)}% → ${Math.round(stressedShare * 100)}%`, {
      routing: [{ id: checkout.id, weight: siblingWeight * stressedShare / (1 - stressedShare) }],
    });
  }
  return cases;
}

function covers(test, kind, minimumInput) {
  const phaseFaults = test.phases || [];
  const variants = phaseFaults.length ? phaseFaults : [test];
  if (kind === 'mix') return variants.some((phase) => phase.input >= minimumInput && phase.routing?.length > 0);
  if (kind === 'sale' || kind === 'repeat' || kind === 'degraded') {
    if (test.coverage !== kind || phaseFaults.length < (kind === 'degraded' ? 3 : 4)) return false;
    if (kind === 'degraded') return variants.some((phase, index) => phase.fault === 'capacity'
      && phase.amount < 100 && phase.input >= minimumInput
      && variants.slice(index + 1).some((later) => later.fault === 'none' && later.input >= minimumInput));
    const hasPeak = variants.some((phase) => phase.input >= minimumInput);
    if (kind === 'sale') return hasPeak && (variants.some((phase) => phase.input > minimumInput) || minimumInput === 1 || minimumInput === 1e14) && variants[0].input <= minimumInput && variants.at(-1).input <= minimumInput;
    return hasPeak && variants.some((phase, index) => (phase.input < minimumInput || minimumInput === 1)
      && variants.slice(0, index).some((earlier) => earlier.input >= minimumInput)
      && variants.slice(index + 1).some((later) => later.input >= minimumInput));
  }
  return variants.some((variant) => {
    if (variant.input < minimumInput) return false;
    if (kind === 'failover') return variant.fault === 'offline' && variant.affected.length >= 1;
    if (kind === 'correlated') return variant.fault === 'offline' && variant.affected.length >= 2;
    return variant.fault === 'latency' && variant.amount > 0 && test.maxLatency !== null;
  });
}

export function coverageReport(required, tests, results, validate) {
  const requiredKinds = required.map((item) => item.coverage);
  const valid = tests.filter(validate);
  const meets = (item, test) => covers(test, item.coverage, item.input);
  const missing = required.filter((item) => !valid.some((test) => meets(item, test))).map((item) => item.coverage);
  const unrun = required.filter((item) => !missing.includes(item.coverage)
    && !valid.some((test) => meets(item, test) && ['pass', 'fail'].includes(results[test.id]?.status))).map((item) => item.coverage);
  return { required: requiredKinds, missing, unrun, labels: LABELS };
}
