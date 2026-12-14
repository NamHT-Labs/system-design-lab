import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateScenarios, simulateTraffic } from '../src/components/playground/traffic.mjs';

const node = (id, capacity = '', latency = 0, online = true) => ({ id, capacity, latency, online });
const edge = (from, to, weight = 1) => ({ id: `${from}-${to}`, from, to, weight });

test('splits traffic by weight and reports overload and an offline branch', () => {
  const nodes = [node('gateway', '', 2), node('app', 100, 8), node('offline', '', 6, false)];
  const result = simulateTraffic(nodes, [edge('gateway', 'app', 3), edge('gateway', 'offline')], 'gateway', 200);

  assert.equal(result.delivered, 100);
  assert.equal(result.dropped, 100);
  assert.equal(result.maxPathMs, 10);
  assert.deepEqual(result.stats.app, { load: 150, passed: 100, rejected: 50 });
  assert.equal(result.stats.offline.rejected, 50);
  assert.deepEqual(result.edgeFlows, { 'gateway-app': 150, 'gateway-offline': 50 });
});

test('reports cycles reachable from entry and ignores disconnected components', () => {
  const nodes = [node('a'), node('b'), node('c')];
  assert.match(simulateTraffic(nodes, [edge('a', 'b'), edge('b', 'a')], 'a', 100).error, /cycle/);
  assert.equal(simulateTraffic(nodes, [edge('b', 'c'), edge('c', 'b')], 'a', 100).delivered, 100);
});

test('edges downstream from an offline component carry zero traffic', () => {
  const nodes = [node('entry'), node('offline', '', 0, false), node('worker')];
  const result = simulateTraffic(nodes, [edge('entry', 'offline'), edge('offline', 'worker')], 'entry', 100);
  assert.deepEqual(result.edgeFlows, { 'entry-offline': 100, 'offline-worker': 0 });
});

test('peak failure reroutes traffic only when health-aware routing is enabled', () => {
  const nodes = [{ ...node('lb'), skipOffline: true }, node('a', 150, 8), node('b', 150, 4)];
  const edges = [{ ...edge('lb', 'a'), latency: 5 }, edge('lb', 'b')];
  const [baseline, peak, failure] = simulateScenarios(nodes, edges, 'lb', 100, 2, 'b');
  assert.equal(baseline.result.delivered, 100);
  assert.equal(peak.result.delivered, 200);
  assert.equal(failure.result.delivered, 150);
  assert.equal(failure.result.dropped, 50);
  assert.equal(failure.result.maxPathMs, 13);
  assert.deepEqual(failure.result.edgeFlows, { 'lb-a': 200, 'lb-b': 0 });
  assert.equal(nodes[2].online, true);
  nodes[0].skipOffline = false;
  assert.equal(simulateScenarios(nodes, edges, 'lb', 100, 2, 'b')[2].result.delivered, 100);
});

test('a health-aware router sends traffic to standby only when primaries are offline', () => {
  const links = [edge('router', 'primary'), { ...edge('router', 'backup'), standby: true }];
  const nodes = [{ ...node('router'), skipOffline: true }, node('primary'), node('backup')];
  assert.equal(simulateTraffic(nodes, links, 'router', 100).edgeFlows['router-backup'], 0);
  nodes[1].online = false;
  const failover = simulateTraffic(nodes, links, 'router', 100);
  assert.equal(failover.edgeFlows['router-backup'], 100);
  assert.equal(failover.delivered, 100);
});
