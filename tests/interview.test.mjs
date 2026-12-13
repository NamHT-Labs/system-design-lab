import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_JOBS, buildGoogleJobsUrl, searchLocalJobs } from '../src/data/interviewJobs.js';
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

test('fallback CV-JD analyzer computes realistic match score and 45-minute 4-phase plan', () => {
  const job = SAMPLE_JOBS[0];
  const cv = 'Senior engineer skilled in Go, PostgreSQL, Redis, Docker, REST APIs.';
  const plan = buildFallbackAnalysis(job.jd, cv, 'en');
  assert.ok(plan.matchScore >= 35 && plan.matchScore <= 100);
  assert.equal(plan.phases.length, 4);
  const totalMins = plan.phases.reduce((sum, p) => sum + p.mins, 0);
  assert.equal(totalMins, 45);
  assert.ok(plan.openingQuestion.length > 20);
});
