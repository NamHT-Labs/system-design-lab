import { createDatabase } from '@codetoscale/database';
import { loadEnv } from './config/env.js';
import { buildApp } from './app.js';
import { PgCurriculumRepository } from './modules/curriculum/index.js';
import { PgLabsRepository } from './modules/labs/index.js';
import { PgInterviewsRepository } from './modules/interviews/index.js';
import { PgProgressRepository } from './modules/progress/index.js';
import { PgAuthRepository } from './modules/auth/index.js';
import { PgAdminRepository } from './modules/admin/index.js';
import { PgProfilesRepository } from './modules/profiles/index.js';
import { PgBlogRepository } from './modules/blog/index.js';
import { PgLessonSessionsRepository } from './modules/sessions/index.js';

const env = loadEnv();
const database = createDatabase({
  connectionString: env.DATABASE_URL,
  maxConnections: env.DB_POOL_MAX,
});

const app = await buildApp({
  corsOrigins: env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
  isProduction: env.NODE_ENV === 'production',
  logLevel: env.LOG_LEVEL,
  checkDatabaseReady: database.healthCheck,
  curriculumRepo: new PgCurriculumRepository(database.db),
  labsRepo: new PgLabsRepository(database.db),
  interviewsRepo: new PgInterviewsRepository(database.db),
  progressRepo: new PgProgressRepository(database.db),
  authRepo: new PgAuthRepository(database.db),
  adminRepo: new PgAdminRepository(database.db),
  profilesRepo: new PgProfilesRepository(database.db),
  blogRepo: new PgBlogRepository(database.db),
  sessionsRepo: new PgLessonSessionsRepository(database.db),
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'Shutting down Fastify API gracefully...');
  try {
    await app.close();
    await database.close();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ host: env.HOST, port: env.PORT });
