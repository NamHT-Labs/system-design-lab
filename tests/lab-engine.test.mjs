import test from 'node:test';
import assert from 'node:assert/strict';
import { createLab, simulate } from '../public/lab/engine.mjs';

function runScenario(lab, scenario, key) {
  return [...simulate(lab, scenario, key)];
}

test('GET read scenario misses cache first, then hits cache with lower latency', () => {
  const lab = createLab();
  const first = runScenario(lab, 'read', 'req-1');
  assert.ok(first.some((e) => e.message.includes('Cache MISS')));
  assert.ok(first.some((e) => e.message.includes('SELECT product #42')));

  const second = runScenario(lab, 'read', 'req-2');
  assert.ok(second.some((e) => e.message.includes('Cache HIT')));
  assert.ok(!second.some((e) => e.message.includes('SELECT product #42')));
});

test('POST retry scenario with same Idempotency-Key commits only once', () => {
  const lab = createLab();
  const events = runScenario(lab, 'retry', 'order-idem-1');
  const commits = events.filter((e) => e.message.includes('COMMIT order'));
  assert.equal(commits.length, 1);
  assert.equal(lab.orderCount, 1);
  assert.ok(events.some((e) => e.message.includes('Idempotency key already exists')));
});

test('Load Balancer routes around offline API node', () => {
  const lab = createLab();
  const api3 = lab.nodes.find((n) => n.id === 3);
  api3.up = false;

  const events = runScenario(lab, 'read', 'req-failover');
  assert.ok(events.some((e) => e.message.includes('Order API #4')));
  assert.ok(!events.some((e) => e.message.includes('Order API #3')));
});

test('Outbox preserves event when Message Queue is offline', () => {
  const lab = createLab();
  const queue = lab.nodes.find((n) => n.type === 'queue');
  queue.up = false;

  const events = runScenario(lab, 'order', 'order-outbox-1');
  assert.equal(lab.orderCount, 1);
  assert.equal(lab.outbox.length, 1);
  assert.ok(events.some((e) => e.message.includes('Outbox retains event')));
});
