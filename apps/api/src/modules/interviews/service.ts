import type { AnalyzeInterviewBody, GradeInterviewBody, InterviewTurnBody } from './schemas.js';

const TECH_KEYWORDS = [
  'go', 'golang', 'node', 'typescript', 'javascript', 'react', 'next.js', 'ruby', 'rails',
  'python', 'fastapi', 'postgresql', 'postgres', 'mysql', 'redis', 'kafka', 'rabbitmq',
  'docker', 'kubernetes', 'aws', 'gcp', 'graphql', 'grpc', 'rest', 'microservices',
  'rag', 'llm', 'ollama', 'pgvector', 'sidekiq', 'caching', 'sharding',
];

export interface RetryResolution {
  verdict: 'pass' | 'clarify' | 'move_on';
  nextRetryCount: number;
  movedOn: boolean;
}

/** Domain rule: clarify at most twice; on the 3rd unclear attempt, move on to a fresh topic. */
export function resolveRetryState(verdict: 'pass' | 'clarify' | 'move_on', currentRetries = 0): RetryResolution {
  if (verdict === 'pass') {
    return { verdict: 'pass', nextRetryCount: 0, movedOn: false };
  }
  if (verdict === 'move_on' || currentRetries >= 2) {
    return { verdict: 'move_on', nextRetryCount: 0, movedOn: true };
  }
  return { verdict: 'clarify', nextRetryCount: currentRetries + 1, movedOn: false };
}

export function analyzeCvAndJdDomain(input: AnalyzeInterviewBody) {
  const isVi = input.language === 'vi';
  const jdLower = input.jd.toLowerCase();
  const cvLower = input.cv.toLowerCase();

  const jdSkills = TECH_KEYWORDS.filter((k) => jdLower.includes(k));
  const matched = jdSkills.filter((k) => cvLower.includes(k));
  const missing = jdSkills.filter((k) => !cvLower.includes(k));
  const ratio = jdSkills.length > 0 ? matched.length / jdSkills.length : 0.65;
  const matchScore = Math.max(35, Math.min(96, Math.round(40 + ratio * 55)));

  return {
    matchScore,
    strengths: matched.length > 0 ? matched.slice(0, 6) : ['Backend engineering fundamentals', 'API design'],
    gaps: missing.length > 0 ? missing.slice(0, 5) : ['High-scale failover trade-offs', 'Capacity math'],
    summary: isVi
      ? `Hồ sơ của bạn phù hợp ${matchScore}% với vị trí ${input.jobTitle}. Lộ trình phỏng vấn 120 phút sẽ đào sâu các dự án thực tế và kiểm tra các kỹ năng còn thiếu.`
      : `Your CV aligns ${matchScore}% with ${input.jobTitle}. This 120-minute 5-phase interview validates your core projects and probes key architecture gaps.`,
    phases: [
      { phase: 1, title: 'Intro & CV Project Deep-Dive', mins: 20, focus: 'Ownership, scale metrics, production impact' },
      { phase: 2, title: 'Core Backend & Data Modeling', mins: 25, focus: 'Database indexing, transactions, caching' },
      { phase: 3, title: 'System Design Whiteboard', mins: 35, focus: 'High availability, failover, bottlenecks' },
      { phase: 4, title: 'Incident Debugging & Trade-Offs', mins: 25, focus: 'Latency spikes, queues, idempotency' },
      { phase: 5, title: 'Behavioral & Role Fit', mins: 15, focus: 'Leadership, cross-team collaboration, Q&A' },
    ],
    openingQuestion: isVi
      ? `Chào bạn! Cảm ơn bạn đã tham gia phỏng vấn cho vị trí ${input.jobTitle}. Hãy giới thiệu ngắn gọn hệ thống lớn nhất bạn từng xây dựng và nút thắt hiệu năng khó nhất bạn đã xử lý?`
      : `Hi! Welcome to the ${input.jobTitle} interview. Could you walk me through the highest-scale system you built in your CV and the toughest production bottleneck you resolved?`,
  };
}

export function evaluateInterviewTurnDomain(input: InterviewTurnBody) {
  const isVi = input.language === 'vi';
  const lastUser = [...input.history].reverse().find((m) => m.role === 'user')?.text ?? '';
  const wordCount = lastUser.trim().split(/\s+/).filter(Boolean).length;
  const looksWeak = wordCount < 6 || /i don'?t know|không biết|chưa rõ|pass|skip|chịu/i.test(lastUser);

  const state = resolveRetryState(looksWeak ? 'clarify' : 'pass', input.currentRetries ?? 0);

  let spokenReply: string;
  if (state.verdict === 'move_on') {
    spokenReply = isVi
      ? `Không sao cả, mình ghi nhận phần này và chuyển sang câu hỏi mới trong ${input.activePhaseTitle}. Bạn sẽ thiết kế cơ chế caching và bảo vệ database như thế nào khi traffic tăng đột biến 10 lần?`
      : `No worries at all — let's move on to a fresh question in ${input.activePhaseTitle}. How would you design caching and protect your primary database during a sudden 10x traffic spike?`;
  } else if (state.verdict === 'clarify') {
    spokenReply = isVi
      ? `Mình chưa nắm rõ hết ý kỹ thuật của bạn (lần hỏi lại ${state.nextRetryCount}/3). Bạn có thể giải thích cụ thể hơn về cơ chế hoạt động hoặc ví dụ thực tế được không?`
      : `I want to make sure I understood your answer clearly (clarification ${state.nextRetryCount} of 3). Could you walk me through the exact technical mechanism or a concrete example?`;
  } else {
    spokenReply = isVi
      ? `Câu trả lời rất rõ ràng! Tiếp tục trong ${input.activePhaseTitle}, nếu một node quan trọng gặp sự cố ở production, bạn sẽ phát hiện và failover như thế nào?`
      : `That is a clear and solid explanation! Continuing in ${input.activePhaseTitle}, how would you detect and recover if a critical production node failed unexpectedly?`;
  }

  return {
    ...state,
    reason: state.verdict === 'pass' ? 'Answer verified' : state.movedOn ? 'Moved on after 3 attempts' : 'Needs clarification',
    spokenReply,
  };
}

export function gradeInterviewDomain(input: GradeInterviewBody) {
  const isVi = input.language === 'vi';
  const userTurns = input.history.filter((m) => m.role === 'user');
  const avgWords =
    userTurns.length > 0
      ? Math.round(userTurns.reduce((acc, m) => acc + m.text.split(/\s+/).filter(Boolean).length, 0) / userTurns.length)
      : 0;
  const base = Math.max(45, Math.min(92, 58 + Math.min(24, userTurns.length * 4) + (avgWords >= 20 ? 10 : 0)));
  const verdict = base >= 85 ? 'Strong Hire' : base >= 74 ? 'Hire' : base >= 62 ? 'Lean Hire' : 'No Hire';

  return {
    verdict,
    overallScore: base,
    dimensions: [
      { name: 'Technical Depth', score: base },
      { name: 'System Design & Trade-Offs', score: Math.max(40, base - 3) },
      { name: 'Communication Clarity', score: Math.min(96, base + 4) },
      { name: 'JD Role Alignment', score: Math.max(40, base - 2) },
    ],
    strengths: input.strengths?.length ? input.strengths.slice(0, 3) : ['Clear structured explanation', 'Production ownership'],
    improvements: input.gaps?.length
      ? input.gaps.slice(0, 4)
      : ['Quantify QPS, latency, and storage assumptions upfront', 'Address SPOFs, retries, and idempotency explicitly'],
    actionPlan: isVi
      ? [
          'Luyện ước lượng năng lực (QPS, Storage, Cache RAM) trong 5 phút đầu.',
          'Ôn sâu các kỹ năng còn thiếu so với JD và chuẩn bị 2 ví dụ sự cố production.',
          'Thực hành 2D/3D Design Lab để nắm chắc failover & bottleneck.',
        ]
      : [
          'Practice 5-minute back-of-the-envelope capacity math before drawing boxes.',
          'Deep-dive missing JD skills and prepare 2 concrete production incident stories.',
          'Solve at least 3 high-scale challenges in the 2D/3D Load-Test Arena.',
        ],
    recommendedLessons: [
      { id: 'load-balancing', title: 'Load Balancing Algorithms' },
      { id: 'caching-strategies', title: 'Caching Strategies (Cache-Aside & Write-Through)' },
      { id: 'message-queues', title: 'Message Queues & Async Decoupling' },
      { id: 'database-replication', title: 'Database Replication & Failover' },
    ],
    summary: isVi
      ? `Hoàn thành buổi phỏng vấn giả lập cho ${input.jobTitle} với kết quả ${verdict} (${base}/100).`
      : `Completed mock interview for ${input.jobTitle} with verdict ${verdict} (${base}/100).`,
  };
}
