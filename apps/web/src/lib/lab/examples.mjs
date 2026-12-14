import { createChallengeLab } from './engine.mjs';

// Reference topologies follow the challenge hints. The suite verifies the exact examples loaded by the UI.
const TOPOLOGIES = new Map([
  ['flash-sale', { cdn: true, apis: 3, databases: 2 }],
  ['concert-ticket-drop', { cdn: true, rateLimiter: true, apis: 4, databases: 2 }],
  ['black-friday-catalog', { cdn: true, apis: 3, databases: 1 }],
  ['livestream-flash-cart', { cdn: true, rateLimiter: true, apis: 3, databases: 3 }],
  ['payment-ledger', { apis: 3, databases: 3 }],
  ['realtime-fraud-scoring', { apis: 4, databases: 2 }],
  ['payday-disbursement', { apis: 3, databases: 3 }],
  ['crypto-ticker-book', { cdn: true, rateLimiter: true, apis: 4, databases: 2 }],
  ['viral-feed', { cdn: true, apis: 4, databases: 1, replica: true }],
  ['breaking-news-storm', { cdn: true, apis: 5, databases: 2 }],
  ['video-metadata-cdn', { cdn: true, apis: 5, databases: 2 }],
  ['bot-ddos-shield', { cdn: true, rateLimiter: true, apis: 4, databases: 2 }],
  ['llm-gateway-cache', { cdn: true, rateLimiter: true, apis: 3, databases: 2 }],
  ['webhook-delivery-storm', { apis: 3, databases: 3 }],
  ['ride-hailing-dispatch', { cdn: true, apis: 4, databases: 3 }],
  ['food-delivery-dinner', { cdn: true, apis: 3, databases: 2 }],
  ['saas-analytics-dashboard', { cdn: true, apis: 3, databases: 2 }],
  ['credential-stuffing-attack', { rateLimiter: true, apis: 3, databases: 2 }],
  ['cache-stampede-recovery', { cdn: true, apis: 3, databases: 1 }],
  ['iot-telemetry-burst', { apis: 3, databases: 3 }],
]);

export function createChallengeExample(challenge) {
  const topology = TOPOLOGIES.get(challenge.id);
  if (!topology) return null;

  const lab = createChallengeLab();
  const add = (type) => {
    const id = lab.next++;
    lab.nodes.push({ id, type, x: 560, y: 310, up: true });
    return id;
  };
  const connect = (from, to) => lab.edges.push([from, to]);

  let ingress = add('client');
  for (const type of [
    ...(topology.cdn ? ['cdn'] : []),
    ...(topology.rateLimiter ? ['ratelimit'] : []),
    'lb',
  ]) {
    const next = add(type);
    connect(ingress, next);
    ingress = next;
  }

  const apis = Array.from({ length: topology.apis }, () => add('api'));
  const cache = add('cache');
  const databases = Array.from({ length: topology.databases }, () => add('db'));
  for (const api of apis) {
    connect(ingress, api);
    connect(api, cache);
    for (const database of databases) connect(api, database);
  }

  if (topology.replica) connect(databases[0], add('replica'));
  if (challenge.targets.requireAsync) {
    const queue = add('queue');
    for (const database of databases) connect(database, queue);
    connect(queue, add('worker'));
  }

  return lab;
}
