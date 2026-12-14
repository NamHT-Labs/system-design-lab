import type { FastifyInstance } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { CreateInterviewSessionInput, InterviewJobDto } from '@codetoscale/contracts';
import {
  AnalyzeInterviewBodySchema,
  CreateInterviewSessionBodySchema,
  GradeInterviewBodySchema,
  InterviewTurnBodySchema,
} from './schemas.js';
import {
  analyzeCvAndJdDomain,
  evaluateInterviewTurnDomain,
  gradeInterviewDomain,
} from './service.js';

export interface InterviewSessionRecord extends CreateInterviewSessionInput {
  id: string;
  createdAt: string;
}

export interface InterviewsRepository {
  listJobs(keyword?: string): Promise<InterviewJobDto[]>;
  listSessions(learnerId: string): Promise<InterviewSessionRecord[]>;
  createSession(input: CreateInterviewSessionInput): Promise<InterviewSessionRecord>;
}

export class PgInterviewsRepository implements InterviewsRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async listJobs(keyword?: string): Promise<InterviewJobDto[]> {
    const rows = await this.db.selectFrom('interview_jobs').selectAll().orderBy('id', 'asc').execute();
    const mapped = rows.map((r) => ({
      id: r.id,
      title: r.title,
      company: r.company,
      location: r.location,
      level: r.level,
      jdText: r.jd_text,
      tags: (r.tags as string[]) || [],
    }));
    const q = (keyword || '').trim().toLowerCase();
    if (!q) return mapped;
    return mapped.filter((j) => `${j.title} ${j.company} ${j.jdText} ${j.tags.join(' ')}`.toLowerCase().includes(q));
  }

  async listSessions(learnerId: string): Promise<InterviewSessionRecord[]> {
    const rows = await this.db
      .selectFrom('interview_sessions')
      .selectAll()
      .where('learner_id', '=', learnerId)
      .orderBy('created_at', 'desc')
      .limit(50)
      .execute();

    return rows.map((r) => ({
      id: r.id,
      learnerId: r.learner_id,
      jobId: r.job_id,
      jobTitle: r.job_title,
      language: r.language === 'vi' ? 'vi' : 'en',
      matchScore: r.match_score,
      overallScore: r.overall_score ?? undefined,
      verdict: r.verdict ?? undefined,
      transcript: (r.transcript as { role: 'ai' | 'user'; text: string; phase: number }[]) || [],
      scorecard: r.scorecard ?? undefined,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  }

  async createSession(input: CreateInterviewSessionInput): Promise<InterviewSessionRecord> {
    const inserted = await this.db
      .insertInto('interview_sessions')
      .values({
        learner_id: input.learnerId,
        job_id: input.jobId,
        job_title: input.jobTitle,
        language: input.language,
        match_score: input.matchScore,
        overall_score: input.overallScore ?? null,
        verdict: input.verdict ?? null,
        transcript: JSON.stringify(input.transcript),
        scorecard: input.scorecard ? JSON.stringify(input.scorecard) : null,
      })
      .returning(['id', 'created_at'])
      .executeTakeFirstOrThrow();

    return {
      ...input,
      id: inserted.id,
      createdAt:
        inserted.created_at instanceof Date ? inserted.created_at.toISOString() : String(inserted.created_at),
    };
  }
}

export async function registerInterviewsModule(
  baseApp: FastifyInstance,
  repo: InterviewsRepository
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/interviews/jobs',
    {
      schema: {
        tags: ['Interviews'],
        querystring: Type.Object({ q: Type.Optional(Type.String()) }),
      },
    },
    async (req) => {
      const items = await repo.listJobs(req.query.q);
      return { items, total: items.length };
    }
  );

  app.post(
    '/api/v1/interviews/analyze',
    {
      schema: {
        tags: ['Interviews'],
        summary: 'Analyze CV vs JD match & generate 120-minute 5-phase interview roadmap',
        body: AnalyzeInterviewBodySchema,
      },
    },
    async (req) => analyzeCvAndJdDomain(req.body)
  );

  app.post(
    '/api/v1/interviews/turn',
    {
      schema: {
        tags: ['Interviews'],
        summary: 'Evaluate candidate answer with 3-strike verification rule and return next turn',
        body: InterviewTurnBodySchema,
      },
    },
    async (req) => evaluateInterviewTurnDomain(req.body)
  );

  app.post(
    '/api/v1/interviews/grade',
    {
      schema: {
        tags: ['Interviews'],
        summary: 'Grade completed interview transcript into Hiring Committee scorecard',
        body: GradeInterviewBodySchema,
      },
    },
    async (req) => gradeInterviewDomain(req.body)
  );

  app.get(
    '/api/v1/interviews/sessions/:learnerId',
    {
      schema: {
        tags: ['Interviews'],
        params: Type.Object({ learnerId: Type.String({ minLength: 1, maxLength: 128 }) }),
      },
    },
    async (req) => {
      const items = await repo.listSessions(req.params.learnerId);
      return { items, total: items.length };
    }
  );

  app.post(
    '/api/v1/interviews/sessions',
    {
      schema: {
        tags: ['Interviews'],
        body: CreateInterviewSessionBodySchema,
      },
    },
    async (req, reply) => {
      const body = req.body;
      const created = await repo.createSession({
        learnerId: body.learnerId,
        jobId: body.jobId,
        jobTitle: body.jobTitle,
        language: body.language ?? 'en',
        matchScore: body.matchScore,
        overallScore: body.overallScore,
        verdict: body.verdict,
        transcript: body.transcript ?? [],
        scorecard: body.scorecard,
      });
      return reply.status(201).send(created);
    }
  );
}
