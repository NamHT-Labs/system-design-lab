import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import type { CurriculumRepository } from '../src/modules/curriculum/index.js';
import type { LabsRepository, LabDraftRecord } from '../src/modules/labs/index.js';
import type { InterviewsRepository, InterviewSessionRecord } from '../src/modules/interviews/index.js';
import type {
  ProgressRepository,
  ProgressRecord,
  PlaygroundProjectRecord,
} from '../src/modules/progress/index.js';
import type { AuthRepository, UserWithPassword } from '../src/modules/auth/index.js';
import type { AdminRepository } from '../src/modules/admin/index.js';
import { hashPassword } from '../src/modules/auth/password.js';

describe('@codetoscale/api — Fastify Inject Contract & Module Tests', () => {
  let app: FastifyInstance;
  let dbReady = true;
  const drafts = new Map<string, LabDraftRecord>();
  const sessions: InterviewSessionRecord[] = [];
  const progressStore = new Map<string, ProgressRecord>();
  const projects = new Map<string, PlaygroundProjectRecord>();
  const usersByEmail = new Map<string, UserWithPassword>();
  const sessionsByHash = new Map<string, { userId: string; revoked: boolean }>();
  const auditLogs: { id: string; action: string; resourceType: string; resourceId: string; createdAt: string }[] = [];

  // Seed 1 admin user for RBAC tests
  const seededAdmin: UserWithPassword = {
    id: 'admin-uuid-1',
    email: 'admin@codetoscale.dev',
    fullName: 'Admin User',
    role: 'admin',
    isActive: true,
    passwordHash: hashPassword('AdminPass123!'),
    createdAt: new Date().toISOString(),
  };
  usersByEmail.set(seededAdmin.email, seededAdmin);

  const authRepo: AuthRepository = {
    async findUserByEmail(email) {
      return usersByEmail.get(email.trim().toLowerCase()) ?? null;
    },
    async createUser(input) {
      const user: UserWithPassword = {
        id: `user-${usersByEmail.size + 1}`,
        email: input.email.trim().toLowerCase(),
        fullName: input.fullName,
        role: input.role ?? 'learner',
        isActive: true,
        passwordHash: input.passwordHash,
        createdAt: new Date().toISOString(),
      };
      usersByEmail.set(user.email, user);
      return { id: user.id, email: user.email, fullName: user.fullName, role: user.role, isActive: true, createdAt: user.createdAt };
    },
    async createSession(input) {
      sessionsByHash.set(input.tokenHash, { userId: input.userId, revoked: false });
    },
    async findUserBySessionTokenHash(tokenHash) {
      const sess = sessionsByHash.get(tokenHash);
      if (!sess || sess.revoked) return null;
      const u = [...usersByEmail.values()].find((x) => x.id === sess.userId);
      if (!u || !u.isActive) return null;
      return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, isActive: u.isActive, createdAt: u.createdAt };
    },
    async revokeSession(tokenHash) {
      const sess = sessionsByHash.get(tokenHash);
      if (sess) sess.revoked = true;
    },
  };

  const adminRepo: AdminRepository = {
    async getOverview() {
      return {
        counts: { courses: 5, modules: 20, lessons: 159, caseStudies: 6, labChallenges: 20, interviewJobs: 6, users: usersByEmail.size, interviewSessions: sessions.length },
        recentAuditLogs: auditLogs,
      };
    },
    async listUsers() {
      return [...usersByEmail.values()].map((u) => ({ id: u.id, email: u.email, fullName: u.fullName, role: u.role, isActive: u.isActive, createdAt: u.createdAt }));
    },
    async updateUserRole(userId, role, isActive) {
      const u = [...usersByEmail.values()].find((x) => x.id === userId);
      if (!u) return null;
      u.role = role;
      u.isActive = isActive;
      return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, isActive: u.isActive };
    },
    async upsertCourse(input) { return { id: input.id }; },
    async deleteCourse() { return true; },
    async upsertLesson(input) { return { slug: input.slug }; },
    async deleteLesson() { return true; },
    async upsertJob(input) { return { id: input.id }; },
    async deleteJob() { return true; },
    async logAudit(_actor, action, resourceType, resourceId) {
      auditLogs.push({ id: `log-${auditLogs.length + 1}`, action, resourceType, resourceId, createdAt: new Date().toISOString() });
    },
  };

  const curriculumRepo: CurriculumRepository = {
    async listCourses() {
      return [
        {
          id: 'system-design',
          slug: 'system-design',
          title: 'System Design & Distributed Systems',
          shortTitle: 'System Design',
          tagline: 'Master large-scale architecture visually',
          status: 'live',
          statusLabel: 'LIVE',
          level: 'All Levels',
          accent: '#6a11cb',
          href: '/courses/system-design/',
          techStack: ['Load Balancers', 'Redis', 'PostgreSQL', 'Kafka'],
          capstone: 'Design 4 high-scale systems',
          modules: [{ title: '01. Foundations', topics: 'Scalability, CAP' }],
          relatedLessonIds: ['raft-algorithm'],
        },
      ];
    },
    async listModules() {
      return [{ id: 0, code: '00', title: 'Welcome' }];
    },
    async listLessons() {
      return [
        {
          slug: 'raft-algorithm',
          moduleIndex: 13,
          title: 'Raft Consensus Algorithm',
          subtitle: 'Leader election & log replication',
          difficulty: 'Advanced',
          duration: '11 min',
        },
      ];
    },
    async getLessonBySlug(slug) {
      if (slug !== 'raft-algorithm') return null;
      return {
        slug: 'raft-algorithm',
        moduleIndex: 13,
        title: 'Raft Consensus Algorithm',
        subtitle: 'Leader election & log replication',
        difficulty: 'Advanced',
        duration: '11 min',
        learnGoals: ['Trace Leader, Follower, Candidate'],
        steps: [],
        quiz: [],
        deepDive: null,
      };
    },
    async listCaseStudies() {
      return [];
    },
  };

  const labsRepo: LabsRepository = {
    async listChallenges() {
      return [
        {
          id: 'flash-sale',
          title: 'Flash-Sale Checkout Spike',
          company: 'Shopee / TikTok Shop',
          category: 'E-Commerce',
          difficulty: 'Intermediate',
          summary: 'Survive 24k RPS checkout',
          peakRps: 24000,
          p95SlaMs: 120,
          budgetMonthly: 2600,
          spec: {},
        },
      ];
    },
    async getDraft(learnerId, challengeId) {
      return drafts.get(`${learnerId}:${challengeId}`) ?? null;
    },
    async saveDraft(challengeId, input) {
      const rec: LabDraftRecord = {
        learnerId: input.learnerId,
        challengeId,
        nodes: input.nodes,
        edges: input.edges,
        nextNodeId: input.nextNodeId,
        updatedAt: new Date().toISOString(),
      };
      drafts.set(`${input.learnerId}:${challengeId}`, rec);
      return rec;
    },
  };

  const interviewsRepo: InterviewsRepository = {
    async listJobs(keyword) {
      const jobs = [
        {
          id: 'JOB-BE-001',
          title: 'Senior Backend Engineer',
          company: 'Shopee',
          location: 'HCMC',
          level: 'Senior',
          jdText: 'Go, PostgreSQL, Redis, Kafka',
          tags: ['Go', 'PostgreSQL'],
        },
      ];
      return keyword ? jobs.filter((j) => j.title.toLowerCase().includes(keyword.toLowerCase())) : jobs;
    },
    async listSessions(learnerId) {
      return sessions.filter((s) => s.learnerId === learnerId);
    },
    async createSession(input) {
      const rec: InterviewSessionRecord = {
        ...input,
        id: '00000000-0000-4000-8000-000000000001',
        createdAt: new Date().toISOString(),
      };
      sessions.push(rec);
      return rec;
    },
  };

  const progressRepo: ProgressRepository = {
    async getProgress(learnerId) {
      return (
        progressStore.get(learnerId) ?? {
          learnerId,
          completedLessonSlugs: [],
          solvedLabIds: [],
          theme: 'light',
          updatedAt: new Date(0).toISOString(),
        }
      );
    },
    async upsertProgress(learnerId, input) {
      const rec: ProgressRecord = { learnerId, ...input, updatedAt: new Date().toISOString() };
      progressStore.set(learnerId, rec);
      return rec;
    },
    async listProjects(learnerId) {
      return [...projects.values()].filter((p) => p.learnerId === learnerId);
    },
    async saveProject(input) {
      const rec: PlaygroundProjectRecord = { ...input, updatedAt: new Date().toISOString() };
      projects.set(`${input.learnerId}:${input.projectId}`, rec);
      return rec;
    },
  };

  beforeAll(async () => {
    app = await buildApp({
      corsOrigins: ['http://127.0.0.1:8176'],
      logLevel: 'silent',
      checkDatabaseReady: async () => dbReady,
      curriculumRepo,
      labsRepo,
      interviewsRepo,
      progressRepo,
      authRepo,
      adminRepo,
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves /health/live, /health/ready, and OpenAPI /docs/json', async () => {
    const live = await app.inject({ method: 'GET', url: '/health/live' });
    expect(live.statusCode).toBe(200);
    expect(live.json().status).toBe('ok');

    const ready = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(ready.statusCode).toBe(200);
    expect(ready.json().database).toBe('connected');

    dbReady = false;
    const degraded = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(degraded.statusCode).toBe(503);
    dbReady = true;

    const spec = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(spec.statusCode).toBe(200);
    expect(spec.json().openapi).toMatch(/^3\./);
  });

  it('returns dynamic courses, lessons, and RFC 9457 404 on unknown lesson slug', async () => {
    const courses = await app.inject({ method: 'GET', url: '/api/v1/courses' });
    expect(courses.statusCode).toBe(200);
    expect(courses.json().total).toBe(1);

    const lesson = await app.inject({ method: 'GET', url: '/api/v1/lessons/raft-algorithm' });
    expect(lesson.statusCode).toBe(200);
    expect(lesson.json().title).toBe('Raft Consensus Algorithm');

    const missing = await app.inject({ method: 'GET', url: '/api/v1/lessons/does-not-exist' });
    expect(missing.statusCode).toBe(404);
    expect(missing.headers['content-type']).toContain('application/problem+json');
    expect(missing.json().code).toBe('LESSON_NOT_FOUND');
  });

  it('persists and retrieves lab drafts and validates payloads with Zod (400 RFC 9457)', async () => {
    const bad = await app.inject({
      method: 'PUT',
      url: '/api/v1/labs/drafts/flash-sale',
      payload: { learnerId: '', nodes: [], edges: [], nextNodeId: 0 },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().code).toBe('VALIDATION_ERROR');

    const saved = await app.inject({
      method: 'PUT',
      url: '/api/v1/labs/drafts/flash-sale',
      payload: { learnerId: 'learner-1', nodes: [{ id: 1 }], edges: [], nextNodeId: 2 },
    });
    expect(saved.statusCode).toBe(200);

    const fetched = await app.inject({
      method: 'GET',
      url: '/api/v1/labs/drafts/learner-1/flash-sale',
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().nextNodeId).toBe(2);
  });

  it('creates interview sessions and persists learner progress & playground projects', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/interviews/sessions',
      payload: {
        learnerId: 'learner-1',
        jobId: 'JOB-BE-001',
        jobTitle: 'Senior Backend Engineer',
        language: 'en',
        matchScore: 86,
        overallScore: 88,
        verdict: 'Hire',
        transcript: [{ role: 'ai', text: 'Tell me about your caching architecture.', phase: 1 }],
      },
    });
    expect(created.statusCode).toBe(201);

    const prog = await app.inject({
      method: 'PUT',
      url: '/api/v1/progress/learner-1',
      payload: { completedLessonSlugs: ['raft-algorithm'], solvedLabIds: ['flash-sale'], theme: 'dark' },
    });
    expect(prog.statusCode).toBe(200);
    expect(prog.json().theme).toBe('dark');

    const proj = await app.inject({
      method: 'PUT',
      url: '/api/v1/playground/projects',
      payload: { learnerId: 'learner-1', projectId: 'p1', name: 'Chat 20k', payload: { nodes: [] } },
    });
    expect(proj.statusCode).toBe(200);
  });

  it('executes backend Interview AI domain service (/analyze, 3-strike /turn, /grade) with TypeBox validation', async () => {
    const analyze = await app.inject({
      method: 'POST',
      url: '/api/v1/interviews/analyze',
      payload: {
        jobTitle: 'Senior Backend Engineer',
        jd: 'Requires Go, PostgreSQL, Redis, Kafka, Kubernetes',
        cv: '5 years building Go, PostgreSQL, Redis payment APIs',
        language: 'en',
      },
    });
    expect(analyze.statusCode).toBe(200);
    expect(analyze.json().phases).toHaveLength(5);
    expect(analyze.json().matchScore).toBeGreaterThanOrEqual(35);

    // 1st unclear answer -> clarify (retry 1)
    const turn1 = await app.inject({
      method: 'POST',
      url: '/api/v1/interviews/turn',
      payload: {
        jobTitle: 'Senior Backend Engineer',
        activePhaseTitle: 'Core Backend',
        history: [{ role: 'user', text: 'Not sure', phase: 2 }],
        currentRetries: 0,
      },
    });
    expect(turn1.statusCode).toBe(200);
    expect(turn1.json().verdict).toBe('clarify');
    expect(turn1.json().nextRetryCount).toBe(1);

    // 3rd unclear answer -> move_on (resets retries)
    const turn3 = await app.inject({
      method: 'POST',
      url: '/api/v1/interviews/turn',
      payload: {
        jobTitle: 'Senior Backend Engineer',
        activePhaseTitle: 'Core Backend',
        history: [{ role: 'user', text: 'Still unsure', phase: 2 }],
        currentRetries: 2,
      },
    });
    expect(turn3.statusCode).toBe(200);
    expect(turn3.json().verdict).toBe('move_on');
    expect(turn3.json().nextRetryCount).toBe(0);

    // Grade interview transcript
    const grade = await app.inject({
      method: 'POST',
      url: '/api/v1/interviews/grade',
      payload: {
        jobTitle: 'Senior Backend Engineer',
        history: [
          { role: 'ai', text: 'Explain caching', phase: 2 },
          { role: 'user', text: 'We used Redis cache-aside with TTL jitter and PostgreSQL read replicas to scale 20k RPS.', phase: 2 },
        ],
        language: 'en',
      },
    });
    expect(grade.statusCode).toBe(200);
    expect(grade.json().dimensions).toHaveLength(4);
    expect(grade.json().overallScore).toBeGreaterThanOrEqual(45);

    // TypeBox rejects invalid payload with RFC 9457 400
    const badTurn = await app.inject({
      method: 'POST',
      url: '/api/v1/interviews/turn',
      payload: { jobTitle: '', activePhaseTitle: 'Phase 1', history: [] },
    });
    expect(badTurn.statusCode).toBe(400);
    expect(badTurn.headers['content-type']).toContain('application/problem+json');
    expect(badTurn.json().code).toBe('VALIDATION_ERROR');
  });

  it('enforces HttpOnly session auth, logout revocation, and strict Admin RBAC (401/403/201)', async () => {
    // 1. Unauthenticated admin access -> 401
    const unauth = await app.inject({ method: 'GET', url: '/api/v1/admin/overview' });
    expect(unauth.statusCode).toBe(401);

    // 2. Register learner -> receives HttpOnly session cookie
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { fullName: 'Learner One', email: 'learner1@codetoscale.dev', password: 'StrongPassword123!' },
    });
    expect(reg.statusCode).toBe(201);
    const learnerCookie = reg.cookies.find((c) => c.name === 'cts_session');
    expect(learnerCookie?.httpOnly).toBe(true);

    // 3. Learner /auth/me -> 200, but /admin/overview -> 403 Forbidden
    const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', cookies: { cts_session: learnerCookie!.value } });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.role).toBe('learner');

    const forbidden = await app.inject({ method: 'GET', url: '/api/v1/admin/overview', cookies: { cts_session: learnerCookie!.value } });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json().code).toBe('FORBIDDEN');

    // 4. Logout revokes session -> /auth/me becomes 401
    await app.inject({ method: 'POST', url: '/api/v1/auth/logout', cookies: { cts_session: learnerCookie!.value } });
    const afterLogout = await app.inject({ method: 'GET', url: '/api/v1/auth/me', cookies: { cts_session: learnerCookie!.value } });
    expect(afterLogout.statusCode).toBe(401);

    // 5. Admin login -> 200 & can access /admin/overview + create course + record audit log
    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin@codetoscale.dev', password: 'AdminPass123!' },
    });
    expect(adminLogin.statusCode).toBe(200);
    const adminCookie = adminLogin.cookies.find((c) => c.name === 'cts_session')!;

    const overview = await app.inject({ method: 'GET', url: '/api/v1/admin/overview', cookies: { cts_session: adminCookie.value } });
    expect(overview.statusCode).toBe(200);
    expect(overview.json().counts.lessons).toBe(159);

    const createCourse = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/courses',
      cookies: { cts_session: adminCookie.value },
      payload: {
        id: 'go-scale',
        title: 'Go Distributed Systems',
        shortTitle: 'Go Scale',
        tagline: 'Build high-throughput Go services',
        status: 'planned',
        statusLabel: 'ROADMAP',
        level: 'Senior',
        accent: '#6a11cb',
        href: '/courses/go-scale/',
        techStack: ['Go', 'PostgreSQL'],
        capstone: 'High-scale Go gateway',
      },
    });
    expect(createCourse.statusCode).toBe(201);
    expect(auditLogs.some((l) => l.action === 'UPSERT_COURSE' && l.resourceId === 'go-scale')).toBe(true);
  });
});
