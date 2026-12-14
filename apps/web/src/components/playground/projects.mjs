import { normalizeRunHistory } from './runHistory.mjs';
import { MAX_TEST_CASES, validateCase } from './testSuite.mjs';

export const INITIAL_DIAGRAM = { nodes: [], edges: [], frames: [], tests: [], runs: [], entry: '', rps: 1000, peakMultiplier: 2, failureNode: '', requirements: '' };
const FORMAT = 'code-to-scale-playground';
const string = (value, limit) => typeof value === 'string' ? value.slice(0, limit) : '';
const number = (value, fallback, min, max) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const id = (value) => typeof value === 'string' && /^[\w-]{1,100}$/.test(value) && !Object.hasOwn(Object.prototype, value);

export function normalizeDiagram(value) {
  if (!value || !Array.isArray(value.nodes) || !Array.isArray(value.edges) || value.nodes.length > 1000 || value.edges.length > 5000) {
    throw new Error('Invalid diagram or diagram exceeds the import limits.');
  }
  const ids = new Set();
  const nodes = value.nodes.map((node) => {
    if (!node || !id(node.id) || ids.has(node.id)) throw new Error('Invalid or duplicate component ID.');
    ids.add(node.id);
    return {
      id: node.id, name: string(node.name, 80), service: string(node.service, 100),
      provider: ['AWS', 'Azure', 'Google Cloud'].includes(node.provider) ? node.provider : 'Generic',
      x: number(node.x, 24, 0, 60000), y: number(node.y, 24, 0, 60000),
      capacity: node.capacity === '' ? '' : number(node.capacity, '', 0, 1e12),
      latency: number(node.latency, 0, 0, 1e9), online: node.online !== false,
      skipOffline: typeof node.skipOffline === 'boolean' ? node.skipOffline : undefined,
      notes: string(node.notes, 240), annotation: node.annotation === true,
    };
  });
  const trafficIds = new Set(nodes.filter((node) => !node.annotation).map((node) => node.id));
  const pairs = new Set();
  const edges = value.edges.map((edge) => {
    if (!edge || !id(edge.id) || ids.has(edge.id) || !trafficIds.has(edge.from) || !trafficIds.has(edge.to) || edge.from === edge.to) {
      throw new Error('Invalid connection or missing endpoint.');
    }
    const key = `${edge.from}|${edge.to}`;
    if (pairs.has(key)) throw new Error('Duplicate connection.');
    pairs.add(key);
    ids.add(edge.id);
    return { id: edge.id, from: edge.from, to: edge.to, weight: number(edge.weight, 1, 1, 1e9), label: string(edge.label, 80), latency: number(edge.latency, 0, 0, 1e9), ...(edge.standby === true ? { standby: true } : {}), ...(edge.routing === 'curve' ? { routing: 'curve' } : {}) };
  });
  const frames = (Array.isArray(value.frames) ? value.frames.slice(0, 250) : []).map((frame) => {
    if (!frame || !id(frame.id) || ids.has(frame.id) || !Array.isArray(frame.members)) throw new Error('Invalid frame.');
    ids.add(frame.id);
    return {
      id: frame.id, name: string(frame.name, 80),
      kind: ['Team', 'Environment', 'Network', 'System'].includes(frame.kind) ? frame.kind : 'System',
      members: [...new Set(frame.members.filter((member) => nodes.some((node) => node.id === member)))],
    };
  }).filter((frame) => frame.members.length);

  const testIds = new Set();
  const tests = (Array.isArray(value.tests) ? value.tests.slice(0, MAX_TEST_CASES) : []).flatMap((test) => {
    const valid = validateCase(test, nodes);
    if (!valid || !id(test.id) || testIds.has(test.id)) return [];
    testIds.add(test.id);
    return [{ ...valid, id: test.id, source: ['generated', 'ai'].includes(test.source) ? test.source : 'manual' }];
  });
  return {
    nodes, edges, frames, tests, runs: normalizeRunHistory(value.runs),
    entry: trafficIds.has(value.entry) ? value.entry : '',
    failureNode: trafficIds.has(value.failureNode) ? value.failureNode : '',
    rps: number(value.rps, 1000, 1, 1e12),
    peakMultiplier: number(value.peakMultiplier, 2, 1, 100),
    requirements: string(value.requirements, 1500),
  };
}

export function encodeProject(project) {
  return JSON.stringify({ format: FORMAT, version: 1, project }, null, 2);
}

export function parseProject(text, makeId) {
  const data = JSON.parse(text);
  if (data.format !== FORMAT || data.version !== 1 || !Array.isArray(data.project?.views) || !data.project.views.length || data.project.views.length > 50) {
    throw new Error('Expected a version 1 Playground project with 1–50 diagrams.');
  }
  return {
    id: makeId(),
    name: string(data.project.name, 80).trim() || 'Imported project',
    views: data.project.views.map((view) => ({
      id: makeId(),
      name: string(view?.name, 80).trim() || 'Diagram',
      diagram: normalizeDiagram(view?.diagram),
    })),
  };
}

export function chatExample() {
  const definitions = [
    ['users', 'Client', '20k chat clients', 40, 220, '', 0],
    ['lb', 'Load balancer', 'WebSocket LB', 265, 220, 6000, 3],
    ['a', 'Gateway', 'Gateway A', 490, 85, 1200, 5],
    ['b', 'Gateway', 'Gateway B', 490, 220, 1200, 5],
    ['c', 'Gateway', 'Gateway C', 490, 355, 1200, 5],
    ['api', 'API service', 'Chat Message API', 715, 220, 4000, 12],
    ['db', 'PostgreSQL', 'Postgres + Outbox', 940, 220, 3500, 18],
    ['event', 'Kafka', 'Kafka Chat Events', 1165, 220, 6000, 5],
    ['delivery', 'Worker', 'Fanout Workers', 1390, 220, 4500, 12],
  ];
  const links = [
    ['users', 'lb', 'WSS'], ['lb', 'a'], ['lb', 'b'], ['lb', 'c'],
    ['a', 'api'], ['b', 'api'], ['c', 'api'], ['api', 'db', 'commit'],
    ['db', 'event', 'outbox relay'], ['event', 'delivery', 'consume'],
  ];
  return {
    ...INITIAL_DIAGRAM, entry: 'users', failureNode: 'b', rps: 2000,
    requirements: '20,000 concurrent WebSocket connections. Assume 2,000 messages/s baseline and 4,000 at peak. Verify reconnect and outbound fanout independently.',
    nodes: definitions.map(([id, service, name, x, y, capacity, latency]) => ({
      id, provider: 'Generic', service, name, x, y, capacity, latency, online: true,
    })),
    edges: links.map(([from, to, label = ''], index) => ({ id: `edge-${index}`, from, to, label, weight: 1 })),
    frames: [{ id: 'gateways', name: 'Realtime team', kind: 'Team', members: ['a', 'b', 'c'] }],
  };
}
