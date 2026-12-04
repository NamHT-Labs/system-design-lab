import { types } from './engine.mjs';

const OLLAMA_BASE = 'http://127.0.0.1:11434';

/**
 * Probe local Ollama daemon and pick qwen4 (or first available local model).
 */
export async function detectOllama() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: controller.signal });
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
export async function streamArchitectReview({ model, challenge, lab, report, signal, onToken }) {
  const nodeList = lab.nodes
    .map((n) => {
      const stat = report.nodeStats[n.id];
      return `- #${n.id} ${types[n.type]?.[0] || n.type} (${n.up ? 'Online' : 'Offline'}, ${stat?.rps || 0} RPS, ${stat?.util || 0}% load)`;
    })
    .join('\n');

  const edgeList = lab.edges.map(([a, b]) => `#${a} -> #${b}`).join(', ') || 'None';
  const checkList = report.checks
    .map((c) => `- [${c.pass ? 'PASS' : 'FAIL'}] ${c.label}: ${c.detail}`)
    .join('\n');

  const prompt = `You are a Staff System Design Engineer reviewing a learner's interactive architecture in Code to Scale Lab.

CHALLENGE: ${challenge.title}
Target Workload: ${challenge.workload.rps.toLocaleString()} RPS (${Math.round(challenge.workload.readRatio * 100)}% Read / ${Math.round((1 - challenge.workload.readRatio) * 100)}% Write${challenge.workload.botRatio ? `, ${Math.round(challenge.workload.botRatio * 100)}% Bot traffic` : ''})

LEARNER TOPOLOGY:
${nodeList}
Connections: ${edgeList}

LOAD TEST RESULT: ${report.passed ? 'PASSED' : 'FAILED'}
- Achieved: ${report.achievedRps.toLocaleString()} / ${report.targetRps.toLocaleString()} RPS | p95: ${report.p95Ms} ms | Errors: ${report.errorPct}% | Est. Cost: $${report.totalCostUsd}/mo
${checkList}

Respond concisely in English (max 160 words) using these exact 3 short bullet sections:
1. **Bottleneck Diagnosis**: What failed (or why it succeeded) based on the load numbers.
2. **Exact Next Moves**: Specific components to drag onto the canvas and connect (e.g. "Add 2 Order APIs behind Load Balancer, connect API -> Redis Cache").
3. **Production Trade-Off**: One sharp senior-level trade-off (cost, cache invalidation, replication lag, or failure mode).`;

  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      stream: true,
      think: false,
      options: { temperature: 0.25, num_predict: 320 },
      messages: [
        { role: 'system', content: 'Be crisp, practical, and specific to the provided topology numbers. No fluff.' },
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

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const chunk = JSON.parse(line);
        const token = chunk.message?.content || '';
        if (token) {
          full += token;
          onToken(full);
        }
      } catch {
        // ignore partial JSON fragments
      }
    }
  }
  return full;
}
