import test from 'node:test';
import assert from 'node:assert/strict';
import { CASE_GAP_MS, CASE_PREVIEW_MS, playSuite } from '../src/components/playground/suitePlayback.mjs';

test('plays one case at a time and waits between completed cases', async () => {
  const events = [];
  const tests = [{ id: 'first' }, { id: 'second' }];
  const result = await playSuite({
    tests, signal: new AbortController().signal,
    evaluate: () => ({ status: 'pass' }),
    onStart: ({ test }) => events.push(`start:${test.id}`),
    onResult: ({ test }) => events.push(`finish:${test.id}`),
    wait: async (ms) => { events.push(ms); return true; },
  });
  assert.deepEqual(events, ['start:first', CASE_PREVIEW_MS, 'finish:first', CASE_GAP_MS, 'start:second', CASE_PREVIEW_MS, 'finish:second']);
  assert.deepEqual(Object.keys(result), ['first', 'second']);
  assert.equal(result.first.previewMs, CASE_PREVIEW_MS);
});

test('canceling the preview prevents its result and later cases from being published', async () => {
  const abort = new AbortController();
  const events = [];
  const output = await playSuite({
    tests: [{ id: 'first' }, { id: 'second' }], signal: abort.signal,
    evaluate: () => ({ status: 'pass' }),
    onStart: ({ test }) => { events.push(test.id); abort.abort(); },
    onResult: () => events.push('unexpected result'),
  });
  assert.equal(output, null);
  assert.deepEqual(events, ['first']);
});
