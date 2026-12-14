import assert from 'node:assert/strict';
import test from 'node:test';
import { chatExample, encodeProject, parseProject } from '../src/components/playground/projects.mjs';
import { defaultSuitePreview, generateSuite, parseSuggestions, runSuiteCase, summarizeSuite, validateCase } from '../src/components/playground/testSuite.mjs';

const chat = chatExample();
const baselineCase = { title: 'Baseline', input: 2000, minDelivery: 99, maxLatency: null, fault: 'none', affected: [], amount: 0 };

test('generates at least 20 valid cases for both a large topology and a minimal diagram', () => {
  for (const [nodes, edges] of [[chat.nodes, chat.edges], [[chat.nodes[0]], []]]) {
    const tests = generateSuite(nodes, edges, chat.entry, chat.rps, chat.peakMultiplier, chat.failureNode);
    assert.ok(tests.length >= 20);
    for (const candidate of tests) assert.ok(validateCase(candidate, nodes), candidate.title);
    assert.equal(new Set(tests.map((candidate) => candidate.title)).size, tests.length);
  }
});

test('runs custom thresholds and faults without mutating the diagram', () => {
  const nodes = chat.nodes.map((node) => ({ ...node, skipOffline: node.id === 'lb' }));
  const latency = { ...baselineCase, id: 'latency', fault: 'latency', affected: ['db'], amount: 250, maxLatency: 100 };
  const weightedFailure = { ...baselineCase, id: 'failure', input: 4000, fault: 'offline', affected: ['b'] };
  const healthy = runSuiteCase(baselineCase, nodes, chat.edges, chat.entry);
  const slow = runSuiteCase(latency, nodes, chat.edges, chat.entry);
  const failed = runSuiteCase(weightedFailure, nodes, chat.edges, chat.entry);
  assert.equal(healthy.status, 'pass');
  assert.equal(slow.status, 'fail');
  assert.equal(slow.deliveryPass, true);
  assert.equal(slow.latencyPass, false);
  assert.equal(failed.result.delivered, 2400);
  assert.equal(failed.result.dropped, 1600);
  assert.equal(nodes.find((node) => node.id === 'b').online, true);
  assert.equal(runSuiteCase({ ...baselineCase, fault: 'capacity', affected: ['users'], amount: 50 }, nodes, chat.edges, chat.entry).status, 'invalid');
  assert.equal(summarizeSuite([latency, weightedFailure], { failure: failed })[0].bottlenecks.length, 2);
});

test('accepts unique validated AI tests and round-trips them through project JSON', () => {
  const extra = { ...baselineCase, title: 'Storage outage', fault: 'offline', affected: ['db'] };
  const invalid = { ...extra, affected: ['invented'] };
  const duplicate = { ...baselineCase, title: 'Under another name' };
  const parsed = parseSuggestions('```json\n' + JSON.stringify([extra, invalid, duplicate, extra]) + '\n```', chat.nodes, [baselineCase]);
  assert.deepEqual(parsed, [extra]);
  const fixture = { name: 'Tests', views: [{ name: 'Architecture', diagram: { ...chat, tests: [{ ...parsed[0], id: 'test-1', source: 'ai' }] } }] };
  assert.deepEqual(parseProject(encodeProject(fixture), () => 'id').views[0].diagram.tests, fixture.views[0].diagram.tests);
});

test('suite opens the normal peak case without hiding a peak failure or a failed outage', () => {
  const candidates = [
    { id: 'outage', input: 4000, fault: 'offline' },
    { id: 'baseline', input: 2000, fault: 'none' },
    { id: 'peak', input: 4000, fault: 'none' },
  ];
  const outcomes = { outage: { status: 'fail' }, baseline: { status: 'pass' }, peak: { status: 'pass' } };
  assert.equal(defaultSuitePreview(candidates, outcomes, 4000).id, 'peak');
  outcomes.peak.status = 'fail';
  assert.equal(defaultSuitePreview(candidates, outcomes, 4000).id, 'peak');
  assert.equal(defaultSuitePreview([candidates[0]], outcomes, 4000).id, 'outage');
});
