const DEFAULT_OLLAMA_BASE = 'http://127.0.0.1:11434';

/**
 * Resolve the configured Ollama endpoint (supports NEXT_PUBLIC_OLLAMA_BASE_URL for
 * authenticated private tunnels such as WireGuard/Tailscale, defaulting to local loopback).
 */
export function getOllamaBaseUrl() {
  const configured =
    typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_OLLAMA_BASE_URL
      ? process.env.NEXT_PUBLIC_OLLAMA_BASE_URL.trim().replace(/\/+$/, '')
      : '';
  return configured || DEFAULT_OLLAMA_BASE;
}

/**
 * Probe the Ollama daemon and select qwen4 (or the first available local model).
 */
export async function probeOllamaModels({ timeoutMs = 2500, signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const combinedSignal =
    signal && typeof AbortSignal?.any === 'function'
      ? AbortSignal.any([controller.signal, signal])
      : controller.signal;
  try {
    const res = await fetch(`${getOllamaBaseUrl()}/api/tags`, { signal: combinedSignal });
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
    clearTimeout(timer);
  }
}
