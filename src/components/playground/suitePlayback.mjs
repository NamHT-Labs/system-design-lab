export const CASE_PREVIEW_MS = 2000;
export const CASE_GAP_MS = 600;

function hold(ms, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const cancel = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve(true);
    }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

export async function playSuite({ tests, evaluate, signal, onStart, onResult, wait = hold }) {
  const results = {};
  for (const [index, test] of tests.entries()) {
    if (signal.aborted) return null;
    const started = performance.now();
    const calculated = evaluate(test);
    const computeMs = performance.now() - started;
    const outcome = { ...calculated, computeMs, previewMs: CASE_PREVIEW_MS };
    onStart({ test, index, outcome, computeMs });
    if (!await wait(CASE_PREVIEW_MS, signal) || signal.aborted) return null;
    results[test.id] = outcome;
    onResult({ test, index, outcome, computeMs, next: tests[index + 1] });
    if (tests[index + 1] && (!await wait(CASE_GAP_MS, signal) || signal.aborted)) return null;
  }
  return results;
}
