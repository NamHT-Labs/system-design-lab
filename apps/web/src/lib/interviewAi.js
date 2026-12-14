import { getOllamaBaseUrl, probeOllamaModels } from './ollamaClient.js';

/**
 * Detect local Ollama daemon & pick qwen4 (or first installed model).
 */
export async function detectLocalOllama() {
  return probeOllamaModels();
}

const DEFAULT_CHAT_TIMEOUT_MS = 25000;
const DEFAULT_TTS_TIMEOUT_MS = 10000;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

/**
 * Allowlist local loopback HTTP(S) endpoints for custom TTS so interview transcripts
 * cannot be accidentally dispatched to arbitrary schemes or untrusted remote hosts.
 */
export function validateLocalTtsUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function ollamaChat({ model, system, messages, maxTokens = 450, temperature = 0.35, timeoutMs = DEFAULT_CHAT_TIMEOUT_MS, signal }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const combinedSignal =
    signal && typeof AbortSignal?.any === 'function'
      ? AbortSignal.any([controller.signal, signal])
      : controller.signal;
  try {
    const res = await fetch(`${getOllamaBaseUrl()}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: combinedSignal,
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        options: { temperature, num_predict: maxTokens },
        messages: [{ role: 'system', content: system }, ...messages],
      }),
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const data = await res.json();
    return data.message?.content?.trim() || '';
  } finally {
    clearTimeout(timer);
  }
}

function safeParseJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Deterministic fallback CV–JD analyzer when Ollama is offline or returns non-JSON.
 */
export function buildFallbackAnalysis(jd, cv, language = 'en') {
  const jdLower = (jd || '').toLowerCase();
  const cvLower = (cv || '').toLowerCase();
  const skills = [
    'postgresql', 'postgres', 'redis', 'kafka', 'go', 'java', 'node', 'python', 'fastapi',
    'ruby', 'rails', 'sidekiq', 'react', 'next.js', 'typescript', 'docker', 'kubernetes',
    'aws', 'rag', 'llm', 'vector', 'microservices', 'graphql', 'rest', 'ci/cd', 'testing',
  ];
  const jdSkills = skills.filter((s) => jdLower.includes(s));
  const matched = jdSkills.filter((s) => cvLower.includes(s));
  const missing = jdSkills.filter((s) => !cvLower.includes(s));
  const matchScore = jdSkills.length
    ? Math.max(35, Math.min(96, Math.round((matched.length / jdSkills.length) * 100)))
    : 72;

  const isVi = language === 'vi';
  return {
    matchScore,
    summary: isVi
      ? `CV của bạn khớp khoảng ${matchScore}% với yêu cầu JD. Buổi phỏng vấn thực chiến 120 phút sẽ gồm 5 vòng chuyên sâu, xác thực kinh nghiệm trong CV và xoáy thẳng vào các khoảng trống kỹ năng.`
      : `Your CV aligns ~${matchScore}% with the target JD. This realistic 120-minute onsite call spans 5 deep phases validating your CV projects and probing key skill gaps.`,
    strengths: matched.length ? matched.slice(0, 5) : ['Core Software Engineering', 'Problem Solving'],
    gaps: missing.length ? missing.slice(0, 4) : ['Large-Scale System Design Trade-offs', 'Observability & Failure Recovery'],
    phases: [
      {
        phase: 1,
        title: isVi ? 'Giới thiệu & Xác thực CV' : 'Intro & CV Project Deep-Dive',
        mins: 15,
        focus: isVi ? 'Đào sâu dự án nổi bật nhất trong CV, vai trò thực tế và số liệu tác động.' : 'Validate your highest-impact CV project, ownership, and measurable metrics.',
      },
      {
        phase: 2,
        title: isVi ? 'Kỹ thuật chuyên sâu & Lỗ hổng JD' : 'Technical Core & Gap Probing',
        mins: 30,
        focus: missing.length
          ? `Probe ${missing.slice(0, 3).join(', ')} alongside core stack from CV.`
          : 'Deep dive into internals, concurrency, database tuning, and reliability.',
      },
      {
        phase: 3,
        title: isVi ? 'Thiết kế hệ thống (System Design)' : 'System Design & Scalability',
        mins: 35,
        focus: isVi ? 'Thiết kế kiến trúc chịu tải cao gắn trực tiếp với domain công ty trong JD.' : 'Design a production-scale architecture tailored to the target company domain.',
      },
      {
        phase: 4,
        title: isVi ? 'Xử lý sự cố Production & Tối ưu' : 'Production Incidents & Debugging',
        mins: 25,
        focus: isVi ? 'Phân tích bottleneck, rollback, monitoring và trade-offs thực tế.' : 'Walk through live outages, root-cause debugging, observability, and trade-offs.',
      },
      {
        phase: 5,
        title: isVi ? 'Behavioral (STAR) & Tổng kết' : 'Behavioral (STAR) & Closing Q&A',
        mins: 15,
        focus: isVi ? 'Giải quyết xung đột kỹ thuật, leadership và câu hỏi ngược cho công ty.' : 'Technical leadership, cross-team collaboration, and candidate questions.',
      },
    ],
    openingQuestion: isVi
      ? 'Chào bạn, rất vui được gặp bạn trong buổi phỏng vấn 120 phút hôm nay! Để mở đầu, bạn hãy giới thiệu ngắn gọn về bản thân và kể chi tiết về hệ thống hoặc dự án trong CV mà bạn trực tiếp thiết kế và chịu trách nhiệm chính nhé.'
      : 'Hi! Great to meet you on this 120-minute interview call today. To kick things off, could you briefly introduce yourself and walk me through the most complex production project on your CV that you personally architected?',
  };
}

/**
 * Analyze CV vs JD with local Ollama Qwen4 and return structured 120-min interview plan.
 */
export async function analyzeCvAndJd({ model, jobTitle, jd, cv, language = 'en' }) {
  const fallback = buildFallbackAnalysis(jd, cv, language);
  if (!model) return fallback;

  const langRule = language === 'vi' ? 'Write all strings in natural Vietnamese.' : 'Write all strings in crisp English.';
  const prompt = `Analyze this candidate CV against the Job Description for "${jobTitle}".
${langRule}
Return ONLY valid JSON with this exact shape (total phase minutes MUST equal 120):
{
  "matchScore": 78,
  "summary": "2 concise sentences on fit and focus areas",
  "strengths": ["up to 4 concrete strengths from CV"],
  "gaps": ["up to 4 concrete gaps vs JD"],
  "phases": [
    {"phase": 1, "title": "Intro & CV Project Deep-Dive", "mins": 15, "focus": "..."},
    {"phase": 2, "title": "Technical Core & Gap Probing", "mins": 30, "focus": "..."},
    {"phase": 3, "title": "System Design & Scalability", "mins": 35, "focus": "..."},
    {"phase": 4, "title": "Production Incidents & Debugging", "mins": 25, "focus": "..."},
    {"phase": 5, "title": "Behavioral (STAR) & Closing", "mins": 15, "focus": "..."}
  ],
  "openingQuestion": "Warm, spoken 2-sentence opening interview question referencing a real project from the CV"
}

JOB DESCRIPTION:
${jd.slice(0, 2200)}

CANDIDATE CV:
${cv.slice(0, 2400)}`;

  try {
    const raw = await ollamaChat({
      model,
      system: 'You are a Principal Engineering Interviewer. Output strictly valid JSON only.',
      messages: [{ role: 'user', content: prompt }],
      maxTokens: 700,
      temperature: 0.25,
    });
    const parsed = safeParseJson(raw);
    if (parsed && typeof parsed.matchScore === 'number' && Array.isArray(parsed.phases) && parsed.phases.length >= 4) {
      return {
        ...fallback,
        ...parsed,
        matchScore: Math.max(0, Math.min(100, Math.round(parsed.matchScore))),
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Pure state-machine helper enforcing the 3-strike clarification rule:
 * - 'pass' -> resets retryCount to 0, continues forward
 * - 'clarify' -> increments retryCount; on the 3rd consecutive unclear/wrong attempt (>= maxRetries),
 *   automatically forces 'move_on' and resets retryCount to 0 for a brand-new question.
 */
export function resolveRetryState({ verdict, currentRetries = 0, maxRetries = 3 }) {
  if (verdict === 'pass') {
    return { verdict: 'pass', nextRetryCount: 0, movedOn: false };
  }
  const nextCount = currentRetries + 1;
  if (verdict === 'move_on' || nextCount >= maxRetries) {
    return { verdict: 'move_on', nextRetryCount: 0, movedOn: true };
  }
  return { verdict: 'clarify', nextRetryCount: nextCount, movedOn: false };
}

/**
 * Verify the candidate's answer and generate the AI Interviewer's next spoken turn.
 * If the answer is incorrect or unclear, politely asks for clarification (up to 3 times);
 * after 3 attempts, gracefully moves on to a new question.
 */
export async function nextInterviewTurn({
  model,
  jobTitle,
  jd,
  cv,
  analysis,
  activePhase,
  history,
  currentRetries = 0,
  language = 'en',
}) {
  const isVi = language === 'vi';
  const lastUserMsg = [...history].reverse().find((m) => m.role === 'user')?.text || '';
  const wordCount = lastUserMsg.trim().split(/\s+/).filter(Boolean).length;

  // Deterministic fallback when Ollama is offline
  if (!model) {
    const looksWeak = wordCount < 6 || /i don'?t know|không biết|chưa rõ|pass|skip|chịu/i.test(lastUserMsg);
    const state = resolveRetryState({ verdict: looksWeak ? 'clarify' : 'pass', currentRetries });
    let spokenReply;
    if (state.verdict === 'move_on') {
      spokenReply = isVi
        ? `Không sao cả, mình ghi nhận phần này và chuyển sang một câu hỏi hoàn toàn mới trong ${activePhase.title} nhé. Bạn hãy chia sẻ cách bạn thiết kế cơ chế caching và xử lý khi database bị quá tải?`
        : `No worries at all — let's note that down and move on to a fresh question in ${activePhase.title}. How would you design caching and protect your database if read traffic suddenly spiked 10x?`;
    } else if (state.verdict === 'clarify') {
      spokenReply = isVi
        ? `Mình chưa nắm rõ hết ý kỹ thuật của bạn (lần hỏi lại ${state.nextRetryCount}/3). Bạn có thể giải thích cụ thể hơn về cơ chế hoạt động hoặc đưa ví dụ thực tế bạn từng làm được không?`
        : `I want to make sure I understood your answer clearly (clarification ${state.nextRetryCount} of 3). Could you walk me through the exact technical mechanism or a concrete example?`;
    } else {
      spokenReply = isVi
        ? `Câu trả lời rất rõ ràng và đúng trọng tâm! Tiếp tục trong ${activePhase.title}, nếu một node gặp sự cố đột ngột ở production, bạn sẽ phát hiện và khôi phục như thế nào?`
        : `That's a clear and solid explanation! Continuing in ${activePhase.title}, how would you detect and recover if a critical production node failed unexpectedly?`;
    }
    return {
      ...state,
      reason: state.verdict === 'pass' ? 'Answer verified' : state.movedOn ? 'Moved on after 3 attempts' : 'Needs clarification',
      spokenReply,
    };
  }

  const langRule = isVi
    ? 'Write spokenReply and reason in natural Vietnamese (no markdown, no bullets, no asterisks).'
    : 'Write spokenReply and reason in natural spoken English (no markdown, no bullets, no asterisks).';

  const forceMoveInstruction =
    currentRetries >= 2
      ? 'CRITICAL: The candidate has already struggled 2 times on this question. If their latest answer is still unclear, incomplete, or incorrect, you MUST set "verdict": "move_on", warmly reassure them, and ask a BRAND-NEW question on a different topic.'
      : `Current clarification attempts on this question: ${currentRetries}/3. If the candidate's answer is wrong, vague, or you did not understand it, set "verdict": "clarify", briefly explain what was unclear or incorrect, and re-ask the SAME question with a helpful hint. Only set "verdict": "pass" if the answer is technically accurate and clear.`;

  const system = `You are Alex, a Principal Engineer conducting a realistic 120-minute live voice interview for "${jobTitle}".
${langRule}
Current Phase: Phase ${activePhase.phase}/5 — ${activePhase.title} (${activePhase.mins} min). Focus: ${activePhase.focus}.
Candidate CV Summary: ${(cv || '').slice(0, 1000)}
Target JD Highlights: ${(jd || '').slice(0, 800)}
Matched Strengths: ${(analysis?.strengths || []).join(', ')}.
Skill Gaps to Probe: ${(analysis?.gaps || []).join(', ')}.
${forceMoveInstruction}

Output ONLY valid JSON with this exact schema:
{
  "verdict": "pass" | "clarify" | "move_on",
  "reason": "1 short phrase explaining why the answer passed, was unclear/incorrect, or moved on",
  "spokenReply": "2 to 4 natural spoken sentences for TTS (NO markdown, NO bullets, NO asterisks)"
}`;

  const messages = history.slice(-12).map((m) => ({
    role: m.role === 'ai' ? 'assistant' : 'user',
    content: m.text,
  }));

  try {
    const raw = await ollamaChat({ model, system, messages, maxTokens: 280, temperature: 0.35 });
    const parsed = safeParseJson(raw);
    if (parsed && parsed.spokenReply) {
      const rawVerdict = ['pass', 'clarify', 'move_on'].includes(parsed.verdict) ? parsed.verdict : 'pass';
      const state = resolveRetryState({ verdict: rawVerdict, currentRetries });
      return {
        ...state,
        reason: parsed.reason || (state.verdict === 'pass' ? 'Verified' : 'Clarification requested'),
        spokenReply: String(parsed.spokenReply).replace(/[*#`_]/g, '').trim(),
      };
    }
    // If model replied with plain text instead of JSON, still handle cleanly
    return {
      verdict: 'pass',
      nextRetryCount: 0,
      movedOn: false,
      reason: 'Follow-up turn',
      spokenReply: raw.replace(/[*#`_]/g, '').trim(),
    };
  } catch {
    return {
      verdict: 'pass',
      nextRetryCount: 0,
      movedOn: false,
      reason: 'Fallback turn',
      spokenReply: isVi
        ? 'Cảm ơn bạn! Bạn có thể chia sẻ thêm về trade-offs và cách bạn đo lường hiệu năng cho giải pháp vừa rồi không?'
        : 'Thanks for sharing that! Could you elaborate on the key trade-offs and how you would measure performance for that approach?',
    };
  }
}

/**
 * Grade the completed interview transcript into a rich Hiring Committee Debrief & Improvement Roadmap.
 */
export async function gradeInterviewCall({ model, jobTitle, jd, cv, analysis, history, language = 'en' }) {
  const userTurns = history.filter((h) => h.role === 'user');
  const isVi = language === 'vi';
  const fallback = {
    verdict: userTurns.length >= 4 ? 'Hire' : userTurns.length >= 2 ? 'Lean Hire' : 'Needs More Practice',
    overallScore: Math.min(92, Math.max(55, analysis?.matchScore || 70)),
    dimensions: [
      { name: 'Technical Depth', score: 76 },
      { name: 'System Design & Trade-Offs', score: 74 },
      { name: 'Communication Clarity', score: 80 },
      { name: 'JD Role Alignment', score: analysis?.matchScore || 75 },
    ],
    strengths: analysis?.strengths?.slice(0, 3) || ['Clear structured explanation', 'Solid real-world project ownership'],
    improvements: analysis?.gaps?.slice(0, 4) || [
      'Quantify scale assumptions (QPS, p95 latency, storage) before proposing components',
      'Explicitly address Single Points of Failure (SPOFs), retries, and idempotency',
    ],
    actionPlan: isVi
      ? [
          'Luyện ước lượng năng lực (QPS, Storage, Cache RAM) trong 5 phút đầu trước khi vẽ kiến trúc.',
          'Ôn sâu các kỹ năng còn thiếu so với JD và chuẩn bị ít nhất 2 ví dụ xử lý sự cố production (STAR).',
          'Thực hành kéo thả và test chịu tải trên 2D/3D Design Lab để nắm chắc failover & bottleneck.',
        ]
      : [
          'Practice 5-minute back-of-the-envelope math (QPS, p95, storage) before drawing boxes.',
          'Deep-dive the missing JD technologies and prepare 2 concrete production incident stories (STAR).',
          'Run at least 3 high-scale challenges in the 2D/3D Load-Test Arena to sharpen bottleneck intuition.',
        ],
    recommendedLessons: [
      { id: 'load-balancing', title: 'Load Balancing Algorithms' },
      { id: 'caching-strategies', title: 'Caching Strategies (Cache-Aside & Write-Through)' },
      { id: 'message-queues', title: 'Message Queues & Async Decoupling' },
      { id: 'database-replication', title: 'Database Replication & Failover' },
    ],
    summary: isVi
      ? 'Bạn đã hoàn thành buổi phỏng vấn giả lập. Phần trình bày có nền tảng thực chiến tốt; để nâng mức lên Strong Hire, hãy chủ động đưa số liệu đo lường cụ thể và phân tích sâu hơn về trade-offs khi hệ thống lỗi.'
      : 'You completed the mock call interview with solid practical grounding. To reach Strong Hire, proactively quantify scale metrics and analyze failure modes and architectural trade-offs deeper.',
  };

  if (!model || userTurns.length === 0) return fallback;

  const transcript = history.map((h) => `${h.role === 'ai' ? 'Interviewer' : 'Candidate'}: ${h.text}`).join('\n');
  const langRule = isVi ? 'Write summary, strengths, improvements, and actionPlan in Vietnamese.' : 'Write all text in English.';
  const prompt = `Evaluate this mock interview for "${jobTitle}". ${langRule}
Return ONLY valid JSON:
{
  "verdict": "Strong Hire" | "Hire" | "Lean Hire" | "No Hire",
  "overallScore": 0-100,
  "dimensions": [
    {"name": "Technical Depth", "score": 0-100},
    {"name": "System Design & Trade-Offs", "score": 0-100},
    {"name": "Communication Clarity", "score": 0-100},
    {"name": "JD Role Alignment", "score": 0-100}
  ],
  "strengths": ["3 specific strengths observed from the candidate's spoken answers & CV"],
  "improvements": ["3-4 concrete technical/communication gaps to fix"],
  "actionPlan": ["3 specific next-week practice steps to pass the real interview"],
  "summary": "2-3 sentence hiring committee debrief"
}

CV EXCERPT:
${(cv || '').slice(0, 800)}

JD EXCERPT:
${(jd || '').slice(0, 800)}

TRANSCRIPT:
${transcript.slice(-3600)}`;

  try {
    const raw = await ollamaChat({
      model,
      system: 'You are a calibrated Principal Hiring Committee bar-raiser. Output strictly valid JSON only.',
      messages: [{ role: 'user', content: prompt }],
      maxTokens: 600,
      temperature: 0.2,
    });
    const parsed = safeParseJson(raw);
    if (parsed && typeof parsed.overallScore === 'number' && Array.isArray(parsed.dimensions)) {
      return { ...fallback, ...parsed };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Dual-Engine TTS Speaker:
 * 1. If a custom Local TTS Server URL is configured (e.g. Kokoro-FastAPI / Piper / OpenAI-compatible /v1/audio/speech),
 *    streams high-quality neural audio from localhost.
 * 2. Otherwise uses the browser's built-in SpeechSynthesis neural voices with zero setup!
 */
export async function speakText({ text, language = 'en', voiceName = '', localTtsUrl = '', onStart, onEnd }) {
  stopSpeaking();
  if (!text) return;

  // Engine 1: Local OpenAI-compatible TTS endpoint (e.g., Kokoro / Piper / LocalAI)
  const safeTtsUrl = validateLocalTtsUrl(localTtsUrl);
  if (safeTtsUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TTS_TIMEOUT_MS);
    try {
      const res = await fetch(safeTtsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'kokoro',
          input: text,
          voice: voiceName || (language === 'vi' ? 'vi' : 'af_heart'),
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        window.__sdInterviewAudio = audio;
        audio.onplay = () => onStart?.();
        audio.onended = () => {
          URL.revokeObjectURL(url);
          onEnd?.();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          onEnd?.();
        };
        await audio.play();
        return;
      }
    } catch {
      // Gracefully fall back to browser SpeechSynthesis
    } finally {
      clearTimeout(timer);
    }
  }

  // Engine 2: Built-in Browser SpeechSynthesis (macOS / Chrome voices)
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    onEnd?.();
    return;
  }

  const utter = new SpeechSynthesisUtterance(text);
  const langTag = language === 'vi' ? 'vi-VN' : 'en-US';
  utter.lang = langTag;
  utter.rate = 1.02;
  const voices = window.speechSynthesis.getVoices();
  const picked =
    (voiceName && voices.find((v) => v.name === voiceName)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(language === 'vi' ? 'vi' : 'en') && /samantha|google|daniel|linh|karen|alex/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(language === 'vi' ? 'vi' : 'en'));
  if (picked) utter.voice = picked;

  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

export function stopSpeaking() {
  if (typeof window === 'undefined') return;
  if (window.__sdInterviewAudio) {
    try {
      window.__sdInterviewAudio.pause();
      window.__sdInterviewAudio = null;
    } catch {}
  }
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}
