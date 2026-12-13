import { types, getDomainNodeInfo } from './engine.mjs';

const OLLAMA_BASE = 'http://127.0.0.1:11434';

/**
 * Probe local Ollama daemon and pick qwen4 (or first available local model).
 */
export async function detectOllama(lifecycleSignal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: lifecycleSignal ? AbortSignal.any([controller.signal, lifecycleSignal]) : controller.signal });
    if (!res.ok) return { online: false, model: null, models: [] };
    const data = await res.json();
    const models = (data.models || []).map((m) => m.name);
    const preferred =
      models.find((m) => /^qwen4/i.test(m)) ||
      models.find((m) => /qwen/i.test(m)) ||
      models[0] ||
      null;
    return { online: Boolean(preferred), model: preferred, models };
  } catch {
    return { online: false, model: null, models: [] };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Stream a Staff-Engineer architecture review from local Ollama (qwen4).
 */
export async function streamArchitectReview({ model, challenge, lab, report, suite, signal, onToken }) {
  const nodeList = lab.nodes
    .map((n) => {
      const stat = report.nodeStats[n.id];
      const info = getDomainNodeInfo(n.type, challenge.category, types);
      return `- #${n.id} ${info?.label || n.type} (${n.up ? 'Online' : 'Offline'}, ${stat?.rps || 0} RPS, ${stat?.util || 0}% load)`;
    })
    .join('\n');

  const edgeList = lab.edges.map(([a, b]) => `#${a} -> #${b}`).join(', ') || 'None';
  const suiteSummary = suite
    ? suite.results
        .map(
          (r) =>
            `- [${r.passed ? 'PASS' : 'FAIL'}] ${r.testCase.name} (${r.testCase.rps.toLocaleString()} RPS): p95=${r.report.p95Ms}ms, err=${r.report.errorPct}%`
        )
        .join('\n')
    : '';
  const checkList = report.checks
    .map((c) => `- [${c.pass ? 'PASS' : 'FAIL'}] ${c.label}: ${c.detail}`)
    .join('\n');

  const verdictLine = suite
    ? `${suite.allPassed ? 'ACCEPTED' : 'FAILED'} (${suite.passedCount}/${suite.totalCount} test cases${suite.firstFailure ? ` — first failed at ${suite.firstFailure.testCase.name}` : ''})`
    : report.passed
      ? 'PASSED'
      : 'FAILED';

  const prompt = `You are a Staff System Design Engineer reviewing a learner's interactive architecture in Code to Scale Lab (LeetCode-style ramp-up test).

CHALLENGE: ${challenge.title}
Target Peak Workload: ${challenge.workload.rps.toLocaleString()} RPS (${Math.round(challenge.workload.readRatio * 100)}% Read / ${Math.round((1 - challenge.workload.readRatio) * 100)}% Write${challenge.workload.botRatio ? `, ${Math.round(challenge.workload.botRatio * 100)}% Bot traffic` : ''})

LEARNER TOPOLOGY:
${nodeList}
Connections: ${edgeList}

PROGRESSIVE RAMP-UP TEST SUITE: ${verdictLine}
${suiteSummary}

PEAK SLA CHECKS ($${report.totalCostUsd}/mo):
${checkList}

Respond concisely in English (max 160 words) using these exact 3 short bullet sections:
1. **Breaking Point Diagnosis**: At which RPS stage it broke (or why all 4 stages passed) and the exact saturated component.
2. **Exact Next Moves**: Specific components to drag onto the canvas and connect (e.g. "Add CDN Edge -> Load Balancer -> 3x Order API, connect API -> Redis Cache").
3. **Production Trade-Off**: One sharp senior-level trade-off (cost, cache invalidation, replication lag, or failover).`;

  return streamOllamaReview({
    model, prompt, signal, onToken,
    instruction: 'Be crisp, practical, and specific to the provided topology numbers. No fluff.',
    maxTokens: 320,
  });
}

export async function streamOllamaReview({ model, prompt, instruction, maxTokens = 650, signal, onToken }) {
  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      stream: true,
      think: false,
      options: { temperature: 0.25, num_predict: maxTokens },
      messages: [
        { role: 'system', content: instruction },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Ollama returned HTTP ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  function consume(line) {
    if (!line.trim()) return;
    const chunk = JSON.parse(line);
    if (chunk.error) throw new Error(chunk.error);
    if (chunk.message?.content) {
      full += chunk.message.content;
      onToken(full);
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) consume(line);
    }
    consume(buffer + decoder.decode());
    if (!full.trim()) throw new Error('The model returned an empty review.');
    return full;
  } finally {
    try {
      await reader.cancel();
    } catch {
      // The reader may already have been aborted.
    }
    reader.releaseLock();
  }
}
