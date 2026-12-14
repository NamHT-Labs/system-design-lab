import type { FastifyInstance } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { SavePlaygroundProjectInput, UpsertProgressInput } from '@codetoscale/contracts';

export interface ProgressRecord extends UpsertProgressInput {
  learnerId: string;
  updatedAt: string;
}

export interface PlaygroundProjectRecord extends SavePlaygroundProjectInput {
  updatedAt: string;
}

export interface ProgressRepository {
  getProgress(learnerId: string): Promise<ProgressRecord>;
  upsertProgress(learnerId: string, input: UpsertProgressInput): Promise<ProgressRecord>;
  listProjects(learnerId: string): Promise<PlaygroundProjectRecord[]>;
  saveProject(input: SavePlaygroundProjectInput): Promise<PlaygroundProjectRecord>;
}

export class PgProgressRepository implements ProgressRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async getProgress(learnerId: string): Promise<ProgressRecord> {
    const r = await this.db
      .selectFrom('learner_progress')
      .selectAll()
      .where('learner_id', '=', learnerId)
      .executeTakeFirst();

    if (!r) {
      return {
        learnerId,
        completedLessonSlugs: [],
        solvedLabIds: [],
        theme: 'light',
        updatedAt: new Date(0).toISOString(),
      };
    }

    return {
      learnerId: r.learner_id,
      completedLessonSlugs: (r.completed_lesson_slugs as string[]) || [],
      solvedLabIds: (r.solved_lab_ids as string[]) || [],
      theme: r.theme === 'dark' ? 'dark' : 'light',
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
    };
  }

  async upsertProgress(learnerId: string, input: UpsertProgressInput): Promise<ProgressRecord> {
    const now = new Date();
    await this.db
      .insertInto('learner_progress')
      .values({
        learner_id: learnerId,
        completed_lesson_slugs: JSON.stringify(input.completedLessonSlugs),
        solved_lab_ids: JSON.stringify(input.solvedLabIds),
        theme: input.theme,
        updated_at: now,
      })
      .onConflict((oc) =>
        oc.column('learner_id').doUpdateSet({
          completed_lesson_slugs: JSON.stringify(input.completedLessonSlugs),
          solved_lab_ids: JSON.stringify(input.solvedLabIds),
          theme: input.theme,
          updated_at: now,
        })
      )
      .execute();

    return { learnerId, ...input, updatedAt: now.toISOString() };
  }

  async listProjects(learnerId: string): Promise<PlaygroundProjectRecord[]> {
    const rows = await this.db
      .selectFrom('playground_projects')
      .selectAll()
      .where('learner_id', '=', learnerId)
      .orderBy('updated_at', 'desc')
      .limit(50)
      .execute();

    return rows.map((r) => ({
      learnerId: r.learner_id,
      projectId: r.project_id,
      name: r.name,
      payload: r.payload,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
    }));
  }

  async saveProject(input: SavePlaygroundProjectInput): Promise<PlaygroundProjectRecord> {
    const now = new Date();
    await this.db
      .insertInto('playground_projects')
      .values({
        learner_id: input.learnerId,
        project_id: input.projectId,
        name: input.name,
        payload: JSON.stringify(input.payload),
        updated_at: now,
      })
      .onConflict((oc) =>
        oc.columns(['learner_id', 'project_id']).doUpdateSet({
          name: input.name,
          payload: JSON.stringify(input.payload),
          updated_at: now,
        })
      )
      .execute();

    return { ...input, updatedAt: now.toISOString() };
  }
}

export async function registerProgressModule(
  baseApp: FastifyInstance,
  repo: ProgressRepository
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/progress/:learnerId',
    {
      schema: {
        tags: ['Progress'],
        params: Type.Object({ learnerId: Type.String({ minLength: 1, maxLength: 128 }) }),
      },
    },
    async (req) => repo.getProgress(req.params.learnerId)
  );

  app.put(
    '/api/v1/progress/:learnerId',
    {
      schema: {
        tags: ['Progress'],
        params: Type.Object({ learnerId: Type.String({ minLength: 1, maxLength: 128 }) }),
        body: Type.Object({
          completedLessonSlugs: Type.Array(Type.String()),
          solvedLabIds: Type.Array(Type.String()),
          theme: Type.Optional(Type.Union([Type.Literal('light'), Type.Literal('dark')])),
        }),
      },
    },
    async (req) =>
      repo.upsertProgress(req.params.learnerId, {
        completedLessonSlugs: req.body.completedLessonSlugs,
        solvedLabIds: req.body.solvedLabIds,
        theme: req.body.theme ?? 'light',
      })
  );

  app.get(
    '/api/v1/playground/projects/:learnerId',
    {
      schema: {
        tags: ['Playground'],
        params: Type.Object({ learnerId: Type.String({ minLength: 1, maxLength: 128 }) }),
      },
    },
    async (req) => {
      const items = await repo.listProjects(req.params.learnerId);
      return { items, total: items.length };
    }
  );

  app.put(
    '/api/v1/playground/projects',
    {
      schema: {
        tags: ['Playground'],
        body: Type.Object({
          learnerId: Type.String({ minLength: 1, maxLength: 128 }),
          projectId: Type.String({ minLength: 1, maxLength: 128 }),
          name: Type.String({ minLength: 1, maxLength: 200 }),
          payload: Type.Unknown(),
        }),
      },
    },
    async (req) => repo.saveProject(req.body)
  );
}
