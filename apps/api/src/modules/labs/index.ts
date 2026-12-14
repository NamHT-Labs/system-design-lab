import type { FastifyInstance } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { LabChallengeDto, SaveLabDraftInput } from '@codetoscale/contracts';

export interface LabDraftRecord {
  learnerId: string;
  challengeId: string;
  nodes: unknown[];
  edges: unknown[];
  nextNodeId: number;
  updatedAt: string;
}

export interface LabsRepository {
  listChallenges(category?: string): Promise<LabChallengeDto[]>;
  getDraft(learnerId: string, challengeId: string): Promise<LabDraftRecord | null>;
  saveDraft(challengeId: string, input: SaveLabDraftInput): Promise<LabDraftRecord>;
}

export class PgLabsRepository implements LabsRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async listChallenges(category?: string): Promise<LabChallengeDto[]> {
    let q = this.db.selectFrom('lab_challenges').selectAll().orderBy('sort_order', 'asc');
    if (category && category !== 'All') {
      q = q.where('category', '=', category);
    }
    const rows = await q.execute();
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      company: r.company,
      category: r.category,
      difficulty: r.difficulty,
      summary: r.summary,
      peakRps: r.peak_rps,
      p95SlaMs: r.p95_sla_ms,
      budgetMonthly: r.budget_monthly,
      spec: r.spec,
    }));
  }

  async getDraft(learnerId: string, challengeId: string): Promise<LabDraftRecord | null> {
    const r = await this.db
      .selectFrom('lab_drafts')
      .selectAll()
      .where('learner_id', '=', learnerId)
      .where('challenge_id', '=', challengeId)
      .executeTakeFirst();
    if (!r) return null;
    return {
      learnerId: r.learner_id,
      challengeId: r.challenge_id,
      nodes: (r.nodes as unknown[]) || [],
      edges: (r.edges as unknown[]) || [],
      nextNodeId: r.next_node_id,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
    };
  }

  async saveDraft(challengeId: string, input: SaveLabDraftInput): Promise<LabDraftRecord> {
    const now = new Date();
    await this.db
      .insertInto('lab_drafts')
      .values({
        learner_id: input.learnerId,
        challenge_id: challengeId,
        nodes: JSON.stringify(input.nodes),
        edges: JSON.stringify(input.edges),
        next_node_id: input.nextNodeId,
        updated_at: now,
      })
      .onConflict((oc) =>
        oc.columns(['learner_id', 'challenge_id']).doUpdateSet({
          nodes: JSON.stringify(input.nodes),
          edges: JSON.stringify(input.edges),
          next_node_id: input.nextNodeId,
          updated_at: now,
        })
      )
      .execute();

    return {
      learnerId: input.learnerId,
      challengeId,
      nodes: input.nodes,
      edges: input.edges,
      nextNodeId: input.nextNodeId,
      updatedAt: now.toISOString(),
    };
  }
}

export async function registerLabsModule(baseApp: FastifyInstance, repo: LabsRepository): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/labs/challenges',
    {
      schema: {
        tags: ['Labs'],
        querystring: Type.Object({ category: Type.Optional(Type.String()) }),
      },
    },
    async (req) => {
      const items = await repo.listChallenges(req.query.category);
      return { items, total: items.length };
    }
  );

  app.get(
    '/api/v1/labs/drafts/:learnerId/:challengeId',
    {
      schema: {
        tags: ['Labs'],
        params: Type.Object({
          learnerId: Type.String({ minLength: 1, maxLength: 128 }),
          challengeId: Type.String({ minLength: 1, maxLength: 128 }),
        }),
      },
    },
    async (req, reply) => {
      const draft = await repo.getDraft(req.params.learnerId, req.params.challengeId);
      if (!draft) {
        return reply.status(404).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/not-found',
          title: 'Lab Draft Not Found',
          status: 404,
          code: 'DRAFT_NOT_FOUND',
          instance: req.url,
          requestId: req.id,
        });
      }
      return draft;
    }
  );

  app.put(
    '/api/v1/labs/drafts/:challengeId',
    {
      schema: {
        tags: ['Labs'],
        params: Type.Object({ challengeId: Type.String({ minLength: 1, maxLength: 128 }) }),
        body: Type.Object({
          learnerId: Type.String({ minLength: 1, maxLength: 128 }),
          nodes: Type.Array(Type.Unknown()),
          edges: Type.Array(Type.Unknown()),
          nextNodeId: Type.Integer({ minimum: 1 }),
        }),
      },
    },
    async (req) => repo.saveDraft(req.params.challengeId, req.body)
  );
}
