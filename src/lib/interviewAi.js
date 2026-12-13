const OLLAMA_BASE = 'http://127.0.0.1:11434';

/**
 * Detect local Ollama daemon & pick qwen4 (or first installed model).
 */
export async function detectLocalOllama() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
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
    clearTimeout(timer);
  }
}

async function ollamaChat({ model, system, messages, maxTokens = 450, temperature = 0.35 }) {
  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
      ? `CV của bạn khớp khoảng ${matchScore}% với yêu cầu JD. Buổi phỏng vấn 45 phút sẽ tập trung xác thực kinh nghiệm thực chiến và đào sâu các kỹ năng còn thiếu.`
      : `Your CV aligns ~${matchScore}% with the target JD. This 45-minute call will validate your core production experience and probe key skill gaps.`,
    strengths: matched.length ? matched.slice(0, 5) : ['Core Software Engineering', 'Problem Solving'],
    gaps: missing.length ? missing.slice(0, 4) : ['Large-Scale System Design Trade-offs', 'Observability & Failure Recovery'],
    phases: [
      {
        phase: 1,
        title: isVi ? 'Giới thiệu & Xác thực CV' : 'Intro & CV Deep-Dive',
        mins: 5,
        focus: isVi ? 'Dự án nổi bật nhất và vai trò thực tế của ứng viên.' : 'Validate your highest-impact project and ownership.',
      },
      {
        phase: 2,
        title: isVi ? 'Kỹ thuật chuyên sâu & Lỗ hổng JD' : 'Technical Core & Gap Probing',
        mins: 15,
        focus: missing.length
          ? `Probe ${missing.slice(0, 3).join(', ')} alongside core stack.`
          : 'Deep dive into performance tuning, concurrency, and reliability.',
      },
      {
        phase: 3,
        title: isVi ? 'Thiết kế hệ thống (System Design)' : 'System Design Scenario',
        mins: 15,
        focus: isVi ? 'Thiết kế kiến trúc chịu tải cao gắn với domain JD.' : 'Design a scalable production system matching the target role.',
      },
      {
        phase: 4,
        title: isVi ? 'Behavioral (STAR) & Tổng kết' : 'Behavioral (STAR) & Closing',
        mins: 10,
        focus: isVi ? 'Xử lý sự cố production, làm việc nhóm và Q&A.' : 'Production incident handling, trade-offs, and candidate Q&A.',
      },
    ],
    openingQuestion: isVi
      ? 'Chào bạn, rất vui được gặp bạn hôm nay! Để bắt đầu buổi phỏng vấn 45 phút, bạn hãy giới thiệu ngắn gọn về bản thân và dự án kỹ thuật mà bạn tự hào nhất trong CV nhé.'
      : 'Hi! Great to meet you on this call today. To kick off our 45-minute interview, could you briefly introduce yourself and walk me through the most impactful production system you built on your CV?',
  };
}

/**
 * Analyze CV vs JD with local Ollama Qwen4 and return structured 45-min interview plan.
 */
export async function analyzeCvAndJd({ model, jobTitle, jd, cv, language = 'en' }) {
  const fallback = buildFallbackAnalysis(jd, cv, language);
  if (!model) return fallback;

  const langRule = language === 'vi' ? 'Write all strings in natural Vietnamese.' : 'Write all strings in crisp English.';
  const prompt = `Analyze this candidate CV against the Job Description for "${jobTitle}".
${langRule}
Return ONLY valid JSON with this exact shape:
{
  "matchScore": 78,
  "summary": "2 concise sentences on fit and focus areas",
  "strengths": ["up to 4 concrete strengths from CV"],
  "gaps": ["up to 4 concrete gaps vs JD"],
  "phases": [
    {"phase": 1, "title": "Intro & CV Deep-Dive", "mins": 5, "focus": "..."},
    {"phase": 2, "title": "Technical Core", "mins": 15, "focus": "..."},
    {"phase": 3, "title": "System Design", "mins": 15, "focus": "..."},
    {"phase": 4, "title": "Behavioral & Closing", "mins": 10, "focus": "..."}
  ],
  "openingQuestion": "Warm, spoken 2-sentence opening interview question"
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
      maxTokens: 650,
      temperature: 0.25,
    });
    const parsed = safeParseJson(raw);
    if (parsed && typeof parsed.matchScore === 'number' && Array.isArray(parsed.phases) && parsed.phases.length >= 3) {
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
 * Generate the AI Interviewer's next spoken turn during the live 45-min call.
 */
export async function nextInterviewTurn({ model, jobTitle, analysis, activePhase, history, language = 'en' }) {
  const langRule =
    language === 'vi'
      ? 'Respond in natural spoken Vietnamese like a real senior interviewer on a video call.'
      : 'Respond in natural spoken English like a real senior interviewer on a video call.';

  if (!model) {
    return language === 'vi'
      ? `Cảm ơn chia sẻ của bạn! Sang phần ${activePhase.title}, bạn có thể phân tích sâu hơn cách bạn xử lý bottleneck và đảm bảo độ tin cậy khi traffic tăng đột biến không?`
      : `Thanks for walking me through that! Moving deeper into ${activePhase.title}, how would you handle bottlenecks and ensure high reliability if traffic spiked 10x?`;
  }

  const system = `You are Alex, a Principal Engineer conducting a live 45-minute online voice/video interview for "${jobTitle}".
${langRule}
Current Phase: Phase ${activePhase.phase}/4 — ${activePhase.title} (${activePhase.mins} min). Focus: ${activePhase.focus}.
Candidate Strengths: ${(analysis.strengths || []).join(', ')}.
Skill Gaps to Probe: ${(analysis.gaps || []).join(', ')}.
Rules for voice call realism:
- Keep every reply concise (2 to 4 spoken sentences max, NO markdown bullets, NO asterisks, NO code blocks).
- Acknowledge what the candidate just said specifically, then ask ONE sharp follow-up question probing trade-offs, failure modes, or real metrics.`;

  const messages = history.slice(-10).map((m) => ({
    role: m.role === 'ai' ? 'assistant' : 'user',
    content: m.text,
  }));

  return ollamaChat({ model, system, messages, maxTokens: 180, temperature: 0.45 });
}

/**
 * Grade the completed interview transcript into a Hiring Committee Scorecard.
 */
export async function gradeInterviewCall({ model, jobTitle, analysis, history, language = 'en' }) {
  const userTurns = history.filter((h) => h.role === 'user');
  const fallback = {
    verdict: userTurns.length >= 3 ? 'Lean Hire' : 'Needs More Practice',
    overallScore: Math.min(92, Math.max(55, (analysis?.matchScore || 70))),
    dimensions: [
      { name: 'Technical Depth', score: 76 },
      { name: 'System Design & Trade-Offs', score: 74 },
      { name: 'Communication Clarity', score: 80 },
      { name: 'JD Role Alignment', score: analysis?.matchScore || 75 },
    ],
    strengths: analysis?.strengths?.slice(0, 3) || ['Clear communication', 'Structured thinking'],
    improvements: analysis?.gaps?.slice(0, 3) || ['Quantify scale metrics (QPS, p95, storage)', 'Discuss failure recovery & SPOFs'],
    summary:
      language === 'vi'
        ? 'Bạn đã hoàn thành buổi phỏng vấn giả lập. Hãy tập trung bổ sung số liệu ước lượng và phương án xử lý lỗi cho các vòng tiếp theo.'
        : 'You completed the mock call interview. Focus on quantifying scale numbers (QPS, p95, storage) and explicitly addressing failure recovery in future rounds.',
  };

  if (!model || userTurns.length === 0) return fallback;

  const transcript = history.map((h) => `${h.role === 'ai' ? 'Interviewer' : 'Candidate'}: ${h.text}`).join('\n');
  const langRule = language === 'vi' ? 'Write summary/strengths/improvements in Vietnamese.' : 'Write in English.';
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
  "strengths": ["2-3 specific strengths observed"],
  "improvements": ["2-3 concrete improvements"],
  "summary": "2-sentence hiring committee summary"
}

TRANSCRIPT:
${transcript.slice(-3500)}`;

  try {
    const raw = await ollamaChat({
      model,
      system: 'You are a calibrated FAANG Hiring Committee bar-raiser. Output strictly valid JSON only.',
      messages: [{ role: 'user', content: prompt }],
      maxTokens: 450,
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
  if (localTtsUrl && localTtsUrl.trim()) {
    try {
      const res = await fetch(localTtsUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
