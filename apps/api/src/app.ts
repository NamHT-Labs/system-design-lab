import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { registerErrorHandler } from './plugins/errorHandler.js';
import { registerCurriculumModule, type CurriculumRepository } from './modules/curriculum/index.js';
import { registerLabsModule, type LabsRepository } from './modules/labs/index.js';
import { registerInterviewsModule, type InterviewsRepository } from './modules/interviews/index.js';
import { registerProgressModule, type ProgressRepository } from './modules/progress/index.js';
import { createAuthGuards, registerAuthModule, type AuthRepository } from './modules/auth/index.js';
import { registerAdminModule, type AdminRepository } from './modules/admin/index.js';
import { registerProfilesModule, type ProfilesRepository } from './modules/profiles/index.js';
import { registerBlogModule, type BlogRepository } from './modules/blog/index.js';
import { registerLessonSessionsModule, type LessonSessionsRepository } from './modules/sessions/index.js';

export interface AppDependencies {
  corsOrigins: string[];
  isProduction?: boolean;
  logLevel?: string;
  checkDatabaseReady: () => Promise<boolean>;
  curriculumRepo: CurriculumRepository;
  labsRepo: LabsRepository;
  interviewsRepo: InterviewsRepository;
  progressRepo: ProgressRepository;
  authRepo: AuthRepository;
  adminRepo: AdminRepository;
  profilesRepo?: ProfilesRepository;
  blogRepo?: BlogRepository;
  sessionsRepo?: LessonSessionsRepository;
}

/**
 * Independent Fastify Application Factory.
 * Kept separate from server.ts so integration tests can invoke routes via Fastify Inject.
 */
export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: deps.logLevel ?? 'info',
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
    bodyLimit: 1024 * 1024, // 1 MiB max payload
    requestTimeout: 30_000,
  });

  await app.register(cookie);
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: deps.corsOrigins,
    credentials: true,
  });
  await app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Code to Scale — Enterprise API',
        description:
          'Independent Fastify REST API with TypeBox JSON Schema, HttpOnly Session Auth, RBAC Admin CMS, PostgreSQL, Flyway & Kysely.',
        version: '1.0.0',
      },
      tags: [
        { name: 'Health', description: 'Liveness & readiness probes' },
        { name: 'Auth', description: 'Session authentication (HttpOnly cookies + scrypt)' },
        { name: 'Admin', description: 'RBAC-protected Admin CMS & audit logs' },
        { name: 'Profiles', description: 'Public learner profiles & self-service profile editor' },
        { name: 'Blog', description: 'Engineering blog & featured platform news' },
        { name: 'Curriculum', description: 'Dynamic courses, modules, lessons, sessions & case studies' },
        { name: 'Labs', description: '2D/3D Design Lab challenges & persistent drafts' },
        { name: 'Interviews', description: 'AI Interview job catalog, 3-strike turn engine & sessions' },
        { name: 'Progress', description: 'Cross-device learner progress' },
        { name: 'Playground', description: 'Persistent Architecture Playground projects' },
      ],
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  registerErrorHandler(app);

  app.get('/health/live', { schema: { tags: ['Health'] } }, async () => ({
    status: 'ok',
    uptimeSec: Math.floor(process.uptime()),
  }));

  app.get('/health/ready', { schema: { tags: ['Health'] } }, async (_req, reply) => {
    const dbOk = await deps.checkDatabaseReady();
    if (!dbOk) {
      return reply.status(503).send({ status: 'degraded', database: 'unreachable' });
    }
    return { status: 'ready', database: 'connected' };
  });

  const guards = createAuthGuards(deps.authRepo);

  await registerAuthModule(app, deps.authRepo, Boolean(deps.isProduction));
  await registerAdminModule(app, deps.adminRepo, guards.requireAdmin);
  await registerCurriculumModule(app, deps.curriculumRepo);
  await registerLabsModule(app, deps.labsRepo);
  await registerInterviewsModule(app, deps.interviewsRepo);
  await registerProgressModule(app, deps.progressRepo);
  if (deps.profilesRepo) {
    await registerProfilesModule(app, deps.profilesRepo, guards);
  }
  if (deps.blogRepo) {
    await registerBlogModule(app, deps.blogRepo, guards.requireAdmin, (actorId, action, type, resId) =>
      deps.adminRepo.logAudit(actorId, action, type, resId)
    );
  }
  if (deps.sessionsRepo) {
    await registerLessonSessionsModule(app, deps.sessionsRepo, guards.requireAdmin, (actorId, action, type, resId) =>
      deps.adminRepo.logAudit(actorId, action, type, resId)
    );
  }

  return app;
}
