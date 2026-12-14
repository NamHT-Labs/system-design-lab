import type { FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { CaseStudyDto, CourseDto, LessonDetailDto, LessonSummaryDto, ModuleDto } from '@codetoscale/contracts';

export interface CurriculumRepository {
  listCourses(): Promise<CourseDto[]>;
  listModules(): Promise<ModuleDto[]>;
  listLessons(moduleIndex?: number): Promise<LessonSummaryDto[]>;
  getLessonBySlug(slug: string): Promise<LessonDetailDto | null>;
  listCaseStudies(): Promise<CaseStudyDto[]>;
}

export class PgCurriculumRepository implements CurriculumRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async listCourses(): Promise<CourseDto[]> {
    const rows = await this.db
      .selectFrom('courses')
      .selectAll()
      .orderBy('sort_order', 'asc')
      .execute();

    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      shortTitle: r.short_title,
      tagline: r.tagline,
      status: r.status === 'live' ? 'live' : 'planned',
      statusLabel: r.status_label,
      level: r.level,
      accent: r.accent,
      href: r.href,
      techStack: (r.tech_stack as string[]) || [],
      capstone: r.capstone,
      modules: (r.modules as { title: string; topics: string }[]) || [],
      relatedLessonIds: (r.related_lesson_ids as string[]) || [],
    }));
  }

  async listModules(): Promise<ModuleDto[]> {
    const rows = await this.db
      .selectFrom('modules')
      .select(['id', 'code', 'title'])
      .orderBy('sort_order', 'asc')
      .execute();
    return rows;
  }

  async listLessons(moduleIndex?: number): Promise<LessonSummaryDto[]> {
    let q = this.db
      .selectFrom('lessons')
      .select(['slug', 'module_index', 'title', 'subtitle', 'difficulty', 'duration'])
      .orderBy('sort_order', 'asc');
    if (typeof moduleIndex === 'number' && Number.isInteger(moduleIndex)) {
      q = q.where('module_index', '=', moduleIndex);
    }
    const rows = await q.execute();
    return rows.map((r) => ({
      slug: r.slug,
      moduleIndex: r.module_index,
      title: r.title,
      subtitle: r.subtitle,
      difficulty: r.difficulty,
      duration: r.duration,
    }));
  }

  async getLessonBySlug(slug: string): Promise<LessonDetailDto | null> {
    const r = await this.db
      .selectFrom('lessons')
      .selectAll()
      .where('slug', '=', slug)
      .executeTakeFirst();
    if (!r) return null;
    return {
      slug: r.slug,
      moduleIndex: r.module_index,
      title: r.title,
      subtitle: r.subtitle,
      difficulty: r.difficulty,
      duration: r.duration,
      learnGoals: (r.learn_goals as string[]) || [],
      steps: (r.steps as unknown[]) || [],
      quiz: (r.quiz as unknown[]) || [],
      deepDive: r.deep_dive ?? null,
    };
  }

  async listCaseStudies(): Promise<CaseStudyDto[]> {
    const rows = await this.db
      .selectFrom('case_studies')
      .selectAll()
      .orderBy('sort_order', 'asc')
      .execute();
    return rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      company: r.company,
      scale: r.scale,
      summary: r.summary,
      requirements: r.requirements,
      steps: (r.steps as unknown[]) || [],
    }));
  }
}

export async function registerCurriculumModule(
  app: FastifyInstance,
  repo: CurriculumRepository
): Promise<void> {
  app.get('/api/v1/courses', { schema: { tags: ['Curriculum'] } }, async () => {
    const items = await repo.listCourses();
    return { items, total: items.length };
  });

  app.get('/api/v1/modules', { schema: { tags: ['Curriculum'] } }, async () => {
    const items = await repo.listModules();
    return { items, total: items.length };
  });

  app.get<{ Querystring: { moduleIndex?: string } }>(
    '/api/v1/lessons',
    { schema: { tags: ['Curriculum'] } },
    async (req) => {
      const idx = req.query.moduleIndex !== undefined ? Number(req.query.moduleIndex) : undefined;
      const items = await repo.listLessons(Number.isInteger(idx) ? idx : undefined);
      return { items, total: items.length };
    }
  );

  app.get<{ Params: { slug: string } }>(
    '/api/v1/lessons/:slug',
    { schema: { tags: ['Curriculum'] } },
    async (req, reply) => {
      const lesson = await repo.getLessonBySlug(req.params.slug);
      if (!lesson) {
        return reply.status(404).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/not-found',
          title: 'Lesson Not Found',
          status: 404,
          code: 'LESSON_NOT_FOUND',
          detail: `No lesson found with slug "${req.params.slug}".`,
          instance: req.url,
          requestId: req.id,
        });
      }
      return lesson;
    }
  );

  app.get('/api/v1/case-studies', { schema: { tags: ['Curriculum'] } }, async () => {
    const items = await repo.listCaseStudies();
    return { items, total: items.length };
  });
}
