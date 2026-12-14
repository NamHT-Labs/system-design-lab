import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_JOBS, buildGoogleJobsUrl, searchLocalJobs } from '../src/data/interviewJobs.js';
import { LESSONS } from '../src/data/curriculum.js';
import { buildFallbackAnalysis } from '../src/lib/interviewAi.js';

test('interview job catalog search filters accurately by keyword and builds Google Jobs URL', () => {
  assert.ok(SAMPLE_JOBS.length >= 6);
  const rails = searchLocalJobs('Ruby on Rails');
  assert.ok(rails.some((j) => j.id === 'JOB-ROR-002'));
  const ai = searchLocalJobs('RAG Ollama');
  assert.ok(ai.some((j) => j.id === 'JOB-AI-004'));
  const url = buildGoogleJobsUrl('Senior Rails Vietnam');
  assert.ok(url.includes('google.com/search') && url.includes('ibp=htl;jobs'));
});

test('fallback CV-JD analyzer computes realistic match score and 120-minute 5-phase plan', () => {
  const job = SAMPLE_JOBS[0];
  const cv = 'Senior engineer skilled in Go, PostgreSQL, Redis, Docker, REST APIs.';
  const plan = buildFallbackAnalysis(job.jd, cv, 'en');
  assert.ok(plan.matchScore >= 35 && plan.matchScore <= 100);
  assert.equal(plan.phases.length, 5);
  const totalMins = plan.phases.reduce((sum, p) => sum + p.mins, 0);
  assert.equal(totalMins, 120);
  assert.ok(plan.openingQuestion.length > 20);
});


import {
  resolveRetryState,
  analyzeCvAndJd,
  nextInterviewTurn,
  gradeInterviewCall,
  validateLocalTtsUrl,
} from '../src/lib/interviewAi.js';

test('answer verification 3-strike rule clarifies twice then auto-moves to a new question on 3rd attempt', () => {
  const attempt1 = resolveRetryState({ verdict: 'clarify', currentRetries: 0 });
  assert.equal(attempt1.verdict, 'clarify');
  assert.equal(attempt1.nextRetryCount, 1);
  assert.equal(attempt1.movedOn, false);

  const attempt2 = resolveRetryState({ verdict: 'clarify', currentRetries: 1 });
  assert.equal(attempt2.verdict, 'clarify');
  assert.equal(attempt2.nextRetryCount, 2);
  assert.equal(attempt2.movedOn, false);

  const attempt3 = resolveRetryState({ verdict: 'clarify', currentRetries: 2 });
  assert.equal(attempt3.verdict, 'move_on');
  assert.equal(attempt3.nextRetryCount, 0);
  assert.equal(attempt3.movedOn, true);

  const passed = resolveRetryState({ verdict: 'pass', currentRetries: 2 });
  assert.equal(passed.verdict, 'pass');
  assert.equal(passed.nextRetryCount, 0);
  assert.equal(passed.movedOn, false);
});

test('job search handles empty, whitespace, case-insensitive, and non-matching queries cleanly', () => {
  assert.equal(searchLocalJobs('').length, SAMPLE_JOBS.length);
  assert.equal(searchLocalJobs('   ').length, SAMPLE_JOBS.length);
  assert.equal(searchLocalJobs('nonexistent-xyz-99999').length, 0);
  assert.ok(searchLocalJobs('POSTGRESQL').length >= 1);
  assert.ok(buildGoogleJobsUrl('').includes('google.com/search'));
});

test('fallback analyzer handles empty CV/JD and Vietnamese language mode without crashing', () => {
  const emptyPlan = buildFallbackAnalysis('', '', 'en');
  assert.ok(emptyPlan.matchScore >= 35 && emptyPlan.matchScore <= 100);
  assert.equal(emptyPlan.phases.length, 5);

  const viPlan = buildFallbackAnalysis(SAMPLE_JOBS[0].jd, 'Kỹ sư Go, Redis, PostgreSQL', 'vi');
  assert.equal(viPlan.phases.length, 5);
  assert.ok(viPlan.openingQuestion.length > 20);
});

test('offline analyzeCvAndJd, nextInterviewTurn (3-strike + pass), and gradeInterviewCall work end-to-end', async () => {
  const job = SAMPLE_JOBS[0];
  const cv = 'Senior Backend Engineer with 6 years in Go, PostgreSQL, Redis, Kafka, Docker, Kubernetes.';
  const analysis = await analyzeCvAndJd({
    model: null,
    jobTitle: job.title,
    jd: job.jd,
    cv,
    language: 'en',
  });
  assert.equal(analysis.phases.length, 5);

  // Weak answer -> clarify (retry 1)
  const t1 = await nextInterviewTurn({
    model: null,
    jobTitle: job.title,
    jd: job.jd,
    cv,
    analysis,
    activePhase: analysis.phases[0],
    history: [
      { role: 'ai', text: analysis.openingQuestion, phase: 1 },
      { role: 'user', text: 'Not sure', phase: 1 },
    ],
    currentRetries: 0,
    language: 'en',
  });
  assert.equal(t1.verdict, 'clarify');
  assert.equal(t1.nextRetryCount, 1);

  // 3rd weak answer -> move_on (resets retry count)
  const t3 = await nextInterviewTurn({
    model: null,
    jobTitle: job.title,
    jd: job.jd,
    cv,
    analysis,
    activePhase: analysis.phases[0],
    history: [
      { role: 'ai', text: analysis.openingQuestion, phase: 1 },
      { role: 'user', text: 'Still unsure', phase: 1 },
    ],
    currentRetries: 2,
    language: 'en',
  });
  assert.equal(t3.verdict, 'move_on');
  assert.equal(t3.nextRetryCount, 0);

  // Detailed technical answer -> pass
  const tPass = await nextInterviewTurn({
    model: null,
    jobTitle: job.title,
    jd: job.jd,
    cv,
    analysis,
    activePhase: analysis.phases[1],
    history: [
      { role: 'ai', text: 'How do you scale checkout?', phase: 2 },
      {
        role: 'user',
        text: 'We put a Redis cache-aside layer in front of PostgreSQL with composite indexes, used idempotency keys for payment retries, and decoupled email notifications via Kafka workers to keep p95 latency under 80ms at 10,000 RPS.',
        phase: 2,
      },
    ],
    currentRetries: 0,
    language: 'en',
  });
  assert.equal(tPass.verdict, 'pass');
  assert.equal(tPass.nextRetryCount, 0);
  assert.ok(tPass.spokenReply.length > 15);

  // Grade both empty transcript and full transcript
  const emptyGrade = await gradeInterviewCall({
    model: null,
    jobTitle: job.title,
    jd: job.jd,
    cv,
    analysis,
    history: [],
    language: 'en',
  });
  assert.ok(emptyGrade.overallScore >= 0 && emptyGrade.overallScore <= 100);
  assert.ok(Array.isArray(emptyGrade.recommendedLessons));

  const fullGrade = await gradeInterviewCall({
    model: null,
    jobTitle: job.title,
    jd: job.jd,
    cv,
    analysis,
    history: [
      { role: 'ai', text: 'Explain your caching strategy', phase: 1 },
      {
        role: 'user',
        text: 'We used Redis cache-aside with TTL jitter, Kafka async queues, and PostgreSQL read replicas to scale to 20k RPS under 50ms p95.',
        phase: 1,
      },
    ],
    language: 'vi',
  });
  assert.ok(fullGrade.overallScore >= 40 && fullGrade.overallScore <= 100);
  assert.ok(fullGrade.dimensions.length >= 4);
  assert.ok(fullGrade.actionPlan.length >= 2);
  const validLessonIds = new Set(LESSONS.map((l) => l.id));
  for (const rec of fullGrade.recommendedLessons) {
    assert.ok(validLessonIds.has(rec.id), `Recommended lesson "${rec.id}" does not exist in LESSONS (would 404!)`);
  }
});

test('validateLocalTtsUrl allows loopback HTTP(S) endpoints and rejects remote or unsafe schemes', () => {
  assert.equal(validateLocalTtsUrl('http://127.0.0.1:8880/v1/audio/speech'), 'http://127.0.0.1:8880/v1/audio/speech');
  assert.equal(validateLocalTtsUrl('http://localhost:5000/tts'), 'http://localhost:5000/tts');
  assert.equal(validateLocalTtsUrl('https://[::1]:8443/v1/audio/speech'), 'https://[::1]:8443/v1/audio/speech');
  assert.equal(validateLocalTtsUrl(''), null);
  assert.equal(validateLocalTtsUrl('javascript:alert(1)'), null);
  assert.equal(validateLocalTtsUrl('file:///etc/passwd'), null);
  assert.equal(validateLocalTtsUrl('https://evil.example.com/steal'), null);
  assert.equal(validateLocalTtsUrl('not a url'), null);
});
