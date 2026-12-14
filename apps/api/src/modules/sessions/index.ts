import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { LessonSessionDto, UpsertLessonSessionInput } from '@codetoscale/contracts';

function parseArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export interface LessonSessionsRepository {
  listByLesson(lessonSlug: string): Promise<LessonSessionDto[]>;
  upsertSession(lessonSlug: string, input: UpsertLessonSessionInput): Promise<LessonSessionDto>;
  deleteSession(lessonSlug: string, sessionId: string): Promise<boolean>;
}

function mapSessionRow(r: {
  id: string;
  lesson_slug: string;
  session_order: number;
  title: string;
  session_type: string;
  duration_minutes: number;
  video_url: string;
  content_md: string;
  key_takeaways: unknown;
  created_at: Date | string;
}): LessonSessionDto {
  const sessionType =
    r.session_type === 'video' || r.session_type === 'lab' || r.session_type === 'quiz'
      ? r.session_type
      : 'reading';
  return {
    id: r.id,
    lessonSlug: r.lesson_slug,
    sessionOrder: r.session_order,
    title: r.title,
    sessionType,
    durationMinutes: r.duration_minutes,
    videoUrl: r.video_url,
    contentMd: r.content_md,
    keyTakeaways: parseArray<string>(r.key_takeaways),
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

export class PgLessonSessionsRepository implements LessonSessionsRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async listByLesson(lessonSlug: string): Promise<LessonSessionDto[]> {
    const rows = await this.db
      .selectFrom('lesson_sessions')
      .selectAll()
      .where('lesson_slug', '=', lessonSlug)
      .orderBy('session_order', 'asc')
      .orderBy('created_at', 'asc')
      .execute();
    return rows.map(mapSessionRow);
  }

  async upsertSession(lessonSlug: string, input: UpsertLessonSessionInput): Promise<LessonSessionDto> {
    if (input.id) {
      const updated = await this.db
        .updateTable('lesson_sessions')
        .set({
          session_order: input.sessionOrder,
          title: input.title.trim(),
          session_type: input.sessionType,
          duration_minutes: input.durationMinutes,
          video_url: input.videoUrl.trim(),
          content_md: input.contentMd.trim(),
          key_takeaways: JSON.stringify(input.keyTakeaways),
          updated_at: new Date(),
        })
        .where('id', '=', input.id)
        .where('lesson_slug', '=', lessonSlug)
        .returningAll()
        .executeTakeFirst();
      if (updated) return mapSessionRow(updated);
    }

    const inserted = await this.db
      .insertInto('lesson_sessions')
      .values({
        lesson_slug: lessonSlug,
        session_order: input.sessionOrder,
        title: input.title.trim(),
        session_type: input.sessionType,
        duration_minutes: input.durationMinutes,
        video_url: input.videoUrl.trim(),
        content_md: input.contentMd.trim(),
        key_takeaways: JSON.stringify(input.keyTakeaways),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return mapSessionRow(inserted);
  }

  async deleteSession(lessonSlug: string, sessionId: string): Promise<boolean> {
    const res = await this.db
      .deleteFrom('lesson_sessions')
      .where('lesson_slug', '=', lessonSlug)
      .where('id', '=', sessionId)
      .executeTakeFirst();
    return Number(res.numDeletedRows) > 0;
  }
}

export async function registerLessonSessionsModule(
  baseApp: FastifyInstance,
  repo: LessonSessionsRepository,
  requireAdmin: preHandlerHookHandler,
  logAudit?: (actorUserId: string | null, action: string, resourceType: string, resourceId: string) => Promise<void>
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/lessons/:slug/sessions',
    {
      schema: {
        tags: ['Curriculum'],
        summary: 'List ordered learning sessions for a specific lesson',
        params: Type.Object({ slug: Type.String({ minLength: 1 }) }),
      },
    },
    async (req) => {
      const items = await repo.listByLesson(req.params.slug);
      return { items, total: items.length };
    }
  );

  const SessionBody = Type.Object({
    id: Type.Optional(Type.String()),
    sessionOrder: Type.Integer({ minimum: 1, maximum: 100 }),
    title: Type.String({ minLength: 2, maxLength: 200 }),
    sessionType: Type.Union([
      Type.Literal('video'),
      Type.Literal('reading'),
      Type.Literal('lab'),
      Type.Literal('quiz'),
    ]),
    durationMinutes: Type.Integer({ minimum: 1, maximum: 240 }),
    videoUrl: Type.String({ maxLength: 500 }),
    contentMd: Type.String({ maxLength: 12000 }),
    keyTakeaways: Type.Array(Type.String()),
  });

  app.post(
    '/api/v1/admin/lessons/:slug/sessions',
    {
      preHandler: requireAdmin,
      schema: {
        tags: ['Admin', 'Curriculum'],
        summary: 'Admin: create or update a session inside a lesson',
        params: Type.Object({ slug: Type.String({ minLength: 1 }) }),
        body: SessionBody,
      },
    },
    async (req, reply) => {
      const session = await repo.upsertSession(req.params.slug, req.body);
      if (logAudit) {
        await logAudit(req.authUser?.id ?? null, 'UPSERT_LESSON_SESSION', 'lesson_session', `${req.params.slug}:${session.id}`);
      }
      return reply.status(201).send({ session });
    }
  );

  app.delete(
    '/api/v1/admin/lessons/:slug/sessions/:sessionId',
    {
      preHandler: requireAdmin,
      schema: {
        tags: ['Admin', 'Curriculum'],
        summary: 'Admin: delete a session from a lesson',
        params: Type.Object({
          slug: Type.String({ minLength: 1 }),
          sessionId: Type.String({ minLength: 1 }),
        }),
      },
    },
    async (req) => {
      const deleted = await repo.deleteSession(req.params.slug, req.params.sessionId);
      if (logAudit) {
        await logAudit(req.authUser?.id ?? null, 'DELETE_LESSON_SESSION', 'lesson_session', req.params.sessionId);
      }
      return { deleted };
    }
  );
}
