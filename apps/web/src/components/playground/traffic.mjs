export function simulateTraffic(nodes, edges, entry, inputRps) {
  if (!nodes.some((node) => node.id === entry)) return { error: 'Choose an entry component.' };

  const outgoing = new Map(nodes.map((node) => [node.id, []]));
  for (const edge of edges) outgoing.get(edge.from)?.push(edge);

  const reachable = new Set();
  const pending = [entry];
  while (pending.length) {
    const id = pending.pop();
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const edge of outgoing.get(id)) pending.push(edge.to);
  }

  const incoming = new Map([...reachable].map((id) => [id, 0]));
  for (const id of reachable) {
    for (const edge of outgoing.get(id)) incoming.set(edge.to, incoming.get(edge.to) + 1);
  }

  const ready = [...reachable].filter((id) => incoming.get(id) === 0);
  const arrivals = new Map([[entry, inputRps]]);
  const parents = new Map();
  const stats = {};
  const edgeFlows = {};
  const byId = new Map(nodes.map((node) => [node.id, node]));
  let delivered = 0;
  let maxPathMs = 0;

  for (const id of ready) {
    const node = byId.get(id);
    const load = arrivals.get(id) || 0;
    const capacity = node.capacity === '' ? Infinity : Number(node.capacity);
    const passed = node.online ? Math.min(load, capacity) : 0;
    const pathMs = (parents.get(id) || 0) + Number(node.latency);
    const links = outgoing.get(id);
    stats[id] = { load, passed, rejected: load - passed };

    if (!links.length && passed > 0) {
      delivered += passed;
      maxPathMs = Math.max(maxPathMs, pathMs);
    }

    const healthyLinks = links.filter(({ to }) => byId.get(to).online);
    const eligibleLinks = node.skipOffline && healthyLinks.length ? healthyLinks : links;
    const primaryLinks = eligibleLinks.filter((edge) => !edge.standby);
    const activeLinks = primaryLinks.length ? primaryLinks : eligibleLinks;
    const totalWeight = activeLinks.reduce((total, edge) => total + Number(edge.weight), 0);
    for (const edge of links) {
      const { id: edgeId, to, weight, latency = 0 } = edge;
      const share = totalWeight && activeLinks.includes(edge) ? passed * Number(weight) / totalWeight : 0;
      edgeFlows[edgeId] = share;
      arrivals.set(to, (arrivals.get(to) || 0) + share);
      if (share > 0) parents.set(to, Math.max(parents.get(to) || 0, pathMs + Number(latency)));
      incoming.set(to, incoming.get(to) - 1);
      if (incoming.get(to) === 0) ready.push(to);
    }
  }

  if (ready.length !== reachable.size) {
    return { error: 'The traffic path contains a cycle. Remove a return edge before running.' };
  }

  return { stats, edgeFlows, delivered, dropped: Math.max(0, inputRps - delivered), maxPathMs };
}

export function simulateScenarios(nodes, edges, entry, baselineRps, peakMultiplier, failureNode) {
  const peak = Math.round(baselineRps * peakMultiplier);
  const scenarios = [
    { id: 'baseline', title: 'Baseline', input: baselineRps, nodes },
    { id: 'peak', title: 'Peak', input: peak, nodes },
  ];
  if (failureNode && nodes.some((node) => node.id === failureNode)) {
    scenarios.push({
      id: 'failure', title: 'Node failure at peak', input: peak,
      nodes: nodes.map((node) => node.id === failureNode ? { ...node, online: false } : node),
    });
  }
  return scenarios.map((scenario) => ({
    id: scenario.id, title: scenario.title, input: scenario.input,
    failedNode: scenario.id === 'failure' ? failureNode : null,
    result: simulateTraffic(scenario.nodes, edges, entry, scenario.input),
  }));
}
