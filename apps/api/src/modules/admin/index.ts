import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import { sql, type Database } from '@codetoscale/database';
import type { AuthUserDto, UserRole } from '@codetoscale/contracts';

export interface AdminOverviewDto {
  counts: {
    courses: number;
    modules: number;
    lessons: number;
    lessonSessions?: number;
    caseStudies: number;
    labChallenges: number;
    interviewJobs: number;
    users: number;
    interviewSessions: number;
    blogPosts?: number;
  };
  recentAuditLogs: {
    id: string;
    action: string;
    resourceType: string;
    resourceId: string;
    createdAt: string;
  }[];
}

export interface AdminRepository {
  getOverview(): Promise<AdminOverviewDto>;
  listUsers(): Promise<AuthUserDto[]>;
  updateUserRole(userId: string, role: UserRole, isActive: boolean): Promise<AuthUserDto | null>;
  upsertCourse(input: {
    id: string;
    title: string;
    shortTitle: string;
    tagline: string;
    status: 'live' | 'planned';
    statusLabel: string;
    level: string;
    accent: string;
    href: string;
    techStack: string[];
    capstone: string;
  }): Promise<{ id: string }>;
  deleteCourse(id: string): Promise<boolean>;
  upsertLesson(input: {
    slug: string;
    moduleIndex: number;
    title: string;
    subtitle: string;
    difficulty: string;
    duration: string;
    learnGoals?: string[];
    deepDive?: unknown;
  }): Promise<{ slug: string }>;
  deleteLesson(slug: string): Promise<boolean>;
  upsertJob(input: {
    id: string;
    title: string;
    company: string;
    location: string;
    level: string;
    jdText: string;
    tags: string[];
  }): Promise<{ id: string }>;
  deleteJob(id: string): Promise<boolean>;
  logAudit(actorUserId: string | null, action: string, resourceType: string, resourceId: string, metadata?: unknown): Promise<void>;
}

export class PgAdminRepository implements AdminRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async getOverview(): Promise<AdminOverviewDto> {
    const countTable = async (table: keyof Database): Promise<number> => {
      const row = await this.db
        .selectFrom(table)
        .select(sql<number>`count(*)::int`.as('c'))
        .executeTakeFirst();
      return row?.c ?? 0;
    };

    const [
      courses,
      modules,
      lessons,
      lessonSessions,
      caseStudies,
      labChallenges,
      interviewJobs,
      users,
      interviewSessions,
      blogPosts,
      logs,
    ] = await Promise.all([
      countTable('courses'),
      countTable('modules'),
      countTable('lessons'),
      countTable('lesson_sessions'),
      countTable('case_studies'),
      countTable('lab_challenges'),
      countTable('interview_jobs'),
      countTable('users'),
      countTable('interview_sessions'),
      countTable('blog_posts'),
      this.db.selectFrom('admin_audit_logs').selectAll().orderBy('created_at', 'desc').limit(15).execute(),
    ]);

    return {
      counts: {
        courses,
        modules,
        lessons,
        lessonSessions,
        caseStudies,
        labChallenges,
        interviewJobs,
        users,
        interviewSessions,
        blogPosts,
      },
      recentAuditLogs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        resourceType: l.resource_type,
        resourceId: l.resource_id,
        createdAt: l.created_at instanceof Date ? l.created_at.toISOString() : String(l.created_at),
      })),
    };
  }

  async listUsers(): Promise<AuthUserDto[]> {
    const rows = await this.db
      .selectFrom('users')
      .leftJoin('user_profiles', 'user_profiles.user_id', 'users.id')
      .select([
        'users.id',
        'users.email',
        'users.full_name',
        'users.role',
        'users.is_active',
        'users.created_at',
        'user_profiles.username',
      ])
      .orderBy('users.created_at', 'desc')
      .limit(100)
      .execute();

    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      username: r.username ?? undefined,
      role: r.role === 'admin' ? 'admin' : 'learner',
      isActive: r.is_active,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  }

  async updateUserRole(userId: string, role: UserRole, isActive: boolean): Promise<AuthUserDto | null> {
    const r = await this.db
      .updateTable('users')
      .set({ role, is_active: isActive, updated_at: new Date() })
      .where('id', '=', userId)
      .returning(['id', 'email', 'full_name', 'role', 'is_active', 'created_at'])
      .executeTakeFirst();
    if (!r) return null;
    return {
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      role: r.role === 'admin' ? 'admin' : 'learner',
      isActive: r.is_active,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    };
  }

  async upsertCourse(input: {
    id: string;
    title: string;
    shortTitle: string;
    tagline: string;
    status: 'live' | 'planned';
    statusLabel: string;
    level: string;
    accent: string;
    href: string;
    techStack: string[];
    capstone: string;
  }): Promise<{ id: string }> {
    await this.db
      .insertInto('courses')
      .values({
        id: input.id,
        slug: input.id,
        title: input.title,
        short_title: input.shortTitle,
        tagline: input.tagline,
        status: input.status,
        status_label: input.statusLabel,
        level: input.level,
        accent: input.accent,
        href: input.href,
        tech_stack: JSON.stringify(input.techStack),
        capstone: input.capstone,
        modules: JSON.stringify([]),
        related_lesson_ids: JSON.stringify([]),
        sort_order: 99,
      })
      .onConflict((oc) =>
        oc.column('id').doUpdateSet({
          title: input.title,
          short_title: input.shortTitle,
          tagline: input.tagline,
          status: input.status,
          status_label: input.statusLabel,
          level: input.level,
          accent: input.accent,
          href: input.href,
          tech_stack: JSON.stringify(input.techStack),
          capstone: input.capstone,
          updated_at: new Date(),
        })
      )
      .execute();
    return { id: input.id };
  }

  async deleteCourse(id: string): Promise<boolean> {
    const res = await this.db.deleteFrom('courses').where('id', '=', id).executeTakeFirst();
    return Number(res.numDeletedRows) > 0;
  }

  async upsertLesson(input: {
    slug: string;
    moduleIndex: number;
    title: string;
    subtitle: string;
    difficulty: string;
    duration: string;
    learnGoals?: string[];
    deepDive?: unknown;
  }): Promise<{ slug: string }> {
    const updateFields: Record<string, unknown> = {
      module_index: input.moduleIndex,
      title: input.title,
      subtitle: input.subtitle,
      difficulty: input.difficulty,
      duration: input.duration,
      updated_at: new Date(),
    };
    if (input.learnGoals !== undefined) {
      updateFields.learn_goals = JSON.stringify(input.learnGoals);
    }
    if (input.deepDive !== undefined) {
      updateFields.deep_dive = input.deepDive === null ? null : JSON.stringify(input.deepDive);
    }

    await this.db
      .insertInto('lessons')
      .values({
        slug: input.slug,
        module_index: input.moduleIndex,
        title: input.title,
        subtitle: input.subtitle,
        difficulty: input.difficulty,
        duration: input.duration,
        learn_goals: JSON.stringify(input.learnGoals ?? []),
        steps: JSON.stringify([]),
        quiz: JSON.stringify([]),
        deep_dive: input.deepDive !== undefined && input.deepDive !== null ? JSON.stringify(input.deepDive) : null,
        sort_order: 999,
      })
      .onConflict((oc) => oc.column('slug').doUpdateSet(updateFields))
      .execute();
    return { slug: input.slug };
  }

  async deleteLesson(slug: string): Promise<boolean> {
    const res = await this.db.deleteFrom('lessons').where('slug', '=', slug).executeTakeFirst();
    return Number(res.numDeletedRows) > 0;
  }

  async upsertJob(input: {
    id: string;
    title: string;
    company: string;
    location: string;
    level: string;
    jdText: string;
    tags: string[];
  }): Promise<{ id: string }> {
    await this.db
      .insertInto('interview_jobs')
      .values({
        id: input.id,
        title: input.title,
        company: input.company,
        location: input.location,
        level: input.level,
        jd_text: input.jdText,
        tags: JSON.stringify(input.tags),
      })
      .onConflict((oc) =>
        oc.column('id').doUpdateSet({
          title: input.title,
          company: input.company,
          location: input.location,
          level: input.level,
          jd_text: input.jdText,
          tags: JSON.stringify(input.tags),
        })
      )
      .execute();
    return { id: input.id };
  }

  async deleteJob(id: string): Promise<boolean> {
    const res = await this.db.deleteFrom('interview_jobs').where('id', '=', id).executeTakeFirst();
    return Number(res.numDeletedRows) > 0;
  }

  async logAudit(
    actorUserId: string | null,
    action: string,
    resourceType: string,
    resourceId: string,
    metadata: unknown = {}
  ): Promise<void> {
    await this.db
      .insertInto('admin_audit_logs')
      .values({
        actor_user_id: actorUserId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        metadata: JSON.stringify(metadata),
      })
      .execute();
  }
}

export async function registerAdminModule(
  baseApp: FastifyInstance,
  repo: AdminRepository,
  requireAdmin: preHandlerHookHandler
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/admin/overview',
    { preHandler: requireAdmin, schema: { tags: ['Admin'] } },
    async () => repo.getOverview()
  );

  app.get(
    '/api/v1/admin/users',
    { preHandler: requireAdmin, schema: { tags: ['Admin'] } },
    async () => {
      const items = await repo.listUsers();
      return { items, total: items.length };
    }
  );

  app.patch(
    '/api/v1/admin/users/:id/role',
    {
      preHandler: requireAdmin,
      schema: {
        tags: ['Admin'],
        params: Type.Object({ id: Type.String({ minLength: 1 }) }),
        body: Type.Object({
          role: Type.Union([Type.Literal('learner'), Type.Literal('admin')]),
          isActive: Type.Boolean(),
        }),
      },
    },
    async (req, reply) => {
      const updated = await repo.updateUserRole(req.params.id, req.body.role, req.body.isActive);
      if (!updated) return reply.status(404).send({ code: 'USER_NOT_FOUND', title: 'User Not Found', status: 404 });
      await repo.logAudit(req.authUser?.id ?? null, 'UPDATE_USER_ROLE', 'user', req.params.id, req.body);
      return updated;
    }
  );

  const CourseBody = Type.Object({
    id: Type.String({ minLength: 2, maxLength: 80 }),
    title: Type.String({ minLength: 2, maxLength: 200 }),
    shortTitle: Type.String({ minLength: 2, maxLength: 80 }),
    tagline: Type.String({ minLength: 2, maxLength: 500 }),
    status: Type.Union([Type.Literal('live'), Type.Literal('planned')]),
    statusLabel: Type.String({ minLength: 1, maxLength: 80 }),
    level: Type.String({ minLength: 1, maxLength: 80 }),
    accent: Type.String({ minLength: 3, maxLength: 32 }),
    href: Type.String({ minLength: 1, maxLength: 200 }),
    techStack: Type.Array(Type.String()),
    capstone: Type.String({ maxLength: 500 }),
  });

  app.post(
    '/api/v1/admin/courses',
    { preHandler: requireAdmin, schema: { tags: ['Admin'], body: CourseBody } },
    async (req, reply) => {
      const res = await repo.upsertCourse(req.body);
      await repo.logAudit(req.authUser?.id ?? null, 'UPSERT_COURSE', 'course', res.id);
      return reply.status(201).send(res);
    }
  );

  app.delete(
    '/api/v1/admin/courses/:id',
    { preHandler: requireAdmin, schema: { tags: ['Admin'], params: Type.Object({ id: Type.String({ minLength: 1 }) }) } },
    async (req) => {
      const deleted = await repo.deleteCourse(req.params.id);
      await repo.logAudit(req.authUser?.id ?? null, 'DELETE_COURSE', 'course', req.params.id);
      return { deleted };
    }
  );

  const LessonBody = Type.Object({
    slug: Type.String({ minLength: 2, maxLength: 120 }),
    moduleIndex: Type.Integer({ minimum: 0, maximum: 50 }),
    title: Type.String({ minLength: 2, maxLength: 200 }),
    subtitle: Type.String({ maxLength: 500 }),
    difficulty: Type.String({ minLength: 1, maxLength: 60 }),
    duration: Type.String({ minLength: 1, maxLength: 40 }),
    learnGoals: Type.Optional(Type.Array(Type.String())),
    deepDive: Type.Optional(Type.Unknown()),
  });

  app.post(
    '/api/v1/admin/lessons',
    { preHandler: requireAdmin, schema: { tags: ['Admin'], body: LessonBody } },
    async (req, reply) => {
      const res = await repo.upsertLesson(req.body);
      await repo.logAudit(req.authUser?.id ?? null, 'UPSERT_LESSON', 'lesson', res.slug);
      return reply.status(201).send(res);
    }
  );

  app.delete(
    '/api/v1/admin/lessons/:slug',
    { preHandler: requireAdmin, schema: { tags: ['Admin'], params: Type.Object({ slug: Type.String({ minLength: 1 }) }) } },
    async (req) => {
      const deleted = await repo.deleteLesson(req.params.slug);
      await repo.logAudit(req.authUser?.id ?? null, 'DELETE_LESSON', 'lesson', req.params.slug);
      return { deleted };
    }
  );

  const JobBody = Type.Object({
    id: Type.String({ minLength: 2, maxLength: 64 }),
    title: Type.String({ minLength: 2, maxLength: 200 }),
    company: Type.String({ minLength: 1, maxLength: 120 }),
    location: Type.String({ minLength: 1, maxLength: 120 }),
    level: Type.String({ minLength: 1, maxLength: 60 }),
    jdText: Type.String({ minLength: 10, maxLength: 20000 }),
    tags: Type.Array(Type.String()),
  });

  app.post(
    '/api/v1/admin/jobs',
    { preHandler: requireAdmin, schema: { tags: ['Admin'], body: JobBody } },
    async (req, reply) => {
      const res = await repo.upsertJob(req.body);
      await repo.logAudit(req.authUser?.id ?? null, 'UPSERT_JOB', 'interview_job', res.id);
      return reply.status(201).send(res);
    }
  );

  app.delete(
    '/api/v1/admin/jobs/:id',
    { preHandler: requireAdmin, schema: { tags: ['Admin'], params: Type.Object({ id: Type.String({ minLength: 1 }) }) } },
    async (req) => {
      const deleted = await repo.deleteJob(req.params.id);
      await repo.logAudit(req.authUser?.id ?? null, 'DELETE_JOB', 'interview_job', req.params.id);
      return { deleted };
    }
  );
}
