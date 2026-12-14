import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText } from '../src/lib/text.js';
import { readStorage, writeStorage, readJsonStorage, writeJsonStorage } from '../src/lib/storage.js';
import { BRAND } from '../src/lib/brand.js';
import { extractCvTextFromFile } from '../src/lib/cvParser.js';
import { getOllamaBaseUrl, probeOllamaModels } from '../src/lib/ollamaClient.js';

test('normalizeText strips Vietnamese diacritics, handles đ/Đ, and tolerates null/empty', () => {
  assert.equal(normalizeText(''), '');
  assert.equal(normalizeText(null), '');
  assert.equal(normalizeText(undefined), '');
  assert.equal(normalizeText('Cân Bằng Tải — Đường Ống Dữ Liệu'), 'can bang tai — duong ong du lieu');
  assert.equal(normalizeText('ĐỒNG BỘ HÓA'), 'dong bo hoa');
  assert.equal(normalizeText('Consistent Hashing'), 'consistent hashing');
});

test('storage helpers are SSR-safe when window is undefined and persist/recover with localStorage', () => {
  // SSR mode (Node environment has no window)
  assert.equal(readStorage('theme', 'light'), 'light');
  assert.deepEqual(readJsonStorage('progress', { done: [] }), { done: [] });
  assert.doesNotThrow(() => writeStorage('theme', 'dark'));
  assert.doesNotThrow(() => writeJsonStorage('progress', { done: ['a'] }));

  // Mock browser localStorage
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => {
        store.set(k, String(v));
      },
    },
  };
  try {
    writeStorage('theme', 'dark');
    assert.equal(store.get('sd-theme'), 'dark');
    assert.equal(readStorage('theme', 'light'), 'dark');

    writeJsonStorage('progress', { count: 3, ids: ['raft-algorithm'] });
    assert.deepEqual(readJsonStorage('progress', {}), { count: 3, ids: ['raft-algorithm'] });

    // Malformed JSON gracefully returns fallback
    store.set('sd-broken', '{not-valid-json');
    assert.deepEqual(readJsonStorage('broken', ['fallback']), ['fallback']);

    // Storage throwing QuotaExceededError never crashes caller
    globalThis.window.localStorage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    assert.doesNotThrow(() => writeStorage('theme', 'light'));
    assert.doesNotThrow(() => writeJsonStorage('progress', { a: 1 }));
  } finally {
    delete globalThis.window;
  }
});

test('BRAND metadata uses valid YouTube channel and matching uploads playlist ID', () => {
  assert.equal(BRAND.name, 'CODE TO SCALE');
  assert.ok(BRAND.youtubeChannelId.startsWith('UC'));
  assert.equal(BRAND.youtubeUploadsPlaylistId, `UU${BRAND.youtubeChannelId.slice(2)}`);
  assert.ok(BRAND.youtubeChannelUrl.includes(BRAND.youtubeChannelId));
});

test('extractCvTextFromFile handles null, plain text/markdown, and PDF literal text streams', async () => {
  assert.equal(await extractCvTextFromFile(null), '');

  const txtFile = {
    name: 'resume.txt',
    type: 'text/plain',
    text: async () => '  Alex Nguyen — Go, PostgreSQL, Redis  \n',
  };
  assert.equal(await extractCvTextFromFile(txtFile), 'Alex Nguyen — Go, PostgreSQL, Redis');

  const mdFile = {
    name: 'cv.md',
    type: '',
    text: async () => '# Senior Engineer\nRails, Sidekiq, Postgres',
  };
  assert.ok((await extractCvTextFromFile(mdFile)).includes('Sidekiq'));

  const pdfPayload =
    '%PDF-1.4\nBT (Senior Distributed Systems Engineer \\(Go + Kafka + Redis + Kubernetes\\)) Tj (Built 50k RPS payment checkout API with PostgreSQL read replicas and idempotency keys) Tj ET';
  const pdfBytes = new TextEncoder().encode(pdfPayload);
  const pdfFile = {
    name: 'candidate.pdf',
    type: 'application/pdf',
    arrayBuffer: async () => pdfBytes.buffer,
  };
  const extracted = await extractCvTextFromFile(pdfFile);
  assert.ok(extracted.includes('Senior Distributed Systems Engineer (Go + Kafka + Redis + Kubernetes)'));
  assert.ok(extracted.includes('50k RPS payment checkout API'));
});

test('ollamaClient resolves default/configured base URL and prioritizes qwen4 model cleanly', async () => {
  const prevEnv = process.env.NEXT_PUBLIC_OLLAMA_BASE_URL;
  delete process.env.NEXT_PUBLIC_OLLAMA_BASE_URL;
  assert.equal(getOllamaBaseUrl(), 'http://127.0.0.1:11434');

  process.env.NEXT_PUBLIC_OLLAMA_BASE_URL = 'https://ollama.internal.example///';
  assert.equal(getOllamaBaseUrl(), 'https://ollama.internal.example');
  if (prevEnv === undefined) delete process.env.NEXT_PUBLIC_OLLAMA_BASE_URL;
  else process.env.NEXT_PUBLIC_OLLAMA_BASE_URL = prevEnv;

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ models: [{ name: 'llama3.2' }, { name: 'qwen4:ud-iq2-m' }, { name: 'qwen2.5' }] }),
    });
    const probe = await probeOllamaModels({ timeoutMs: 1000 });
    assert.equal(probe.online, true);
    assert.equal(probe.model, 'qwen4:ud-iq2-m');
    assert.equal(probe.models.length, 3);

    globalThis.fetch = async () => {
      throw new Error('ECONNREFUSED');
    };
    const offline = await probeOllamaModels({ timeoutMs: 1000 });
    assert.deepEqual(offline, { online: false, model: null, models: [] });
  } finally {
    globalThis.fetch = origFetch;
  }
});
