import type { FastifyInstance, FastifyRequest, preHandlerHookHandler } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import { sql, type Database } from '@codetoscale/database';
import type { AuthUserDto, UpdateProfileInput, UserProfileDto } from '@codetoscale/contracts';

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

export function slugifyUsername(fullName: string, fallbackId: string): string {
  const base = fullName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const suffix = fallbackId.replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase();
  return base ? `${base}-${suffix}` : `learner-${suffix}`;
}

export interface ProfilesRepository {
  getProfileByUserId(userId: string, includeEmail?: boolean): Promise<UserProfileDto | null>;
  getProfileByUsername(username: string, includeEmail?: boolean): Promise<UserProfileDto | null>;
  updateProfile(userId: string, input: UpdateProfileInput): Promise<UserProfileDto | 'USERNAME_TAKEN' | null>;
}

export class PgProfilesRepository implements ProfilesRepository {
  constructor(private readonly db: Kysely<Database>) {}

  private async getUserStats(userId: string): Promise<{ completedLessons: number; solvedLabs: number; interviewCalls: number }> {
    const [progress, calls] = await Promise.all([
      this.db
        .selectFrom('learner_progress')
        .select(['completed_lesson_slugs', 'solved_lab_ids'])
        .where('learner_id', '=', userId)
        .executeTakeFirst(),
      this.db
        .selectFrom('interview_sessions')
        .select(sql<number>`count(*)::int`.as('c'))
        .where('learner_id', '=', userId)
        .executeTakeFirst(),
    ]);
    return {
      completedLessons: parseArray<string>(progress?.completed_lesson_slugs).length,
      solvedLabs: parseArray<string>(progress?.solved_lab_ids).length,
      interviewCalls: calls?.c ?? 0,
    };
  }

  private async ensureProfileRow(userId: string, fullName: string): Promise<void> {
    const exists = await this.db
      .selectFrom('user_profiles')
      .select(['user_id'])
      .where('user_id', '=', userId)
      .executeTakeFirst();
    if (exists) return;

    await this.db
      .insertInto('user_profiles')
      .values({
        user_id: userId,
        username: slugifyUsername(fullName, userId),
        headline: 'Systems Engineer & Learner',
        bio: '',
        location: '',
        avatar_url: '',
        github_url: '',
        linkedin_url: '',
        website_url: '',
        skills: JSON.stringify(['System Design']),
        is_public: true,
      })
      .onConflict((oc) => oc.column('user_id').doNothing())
      .execute();
  }

  async getProfileByUserId(userId: string, includeEmail = true): Promise<UserProfileDto | null> {
    const user = await this.db
      .selectFrom('users')
      .select(['id', 'email', 'full_name', 'role', 'is_active', 'created_at'])
      .where('id', '=', userId)
      .executeTakeFirst();
    if (!user) return null;

    await this.ensureProfileRow(user.id, user.full_name);

    const [profile, stats] = await Promise.all([
      this.db.selectFrom('user_profiles').selectAll().where('user_id', '=', user.id).executeTakeFirstOrThrow(),
      this.getUserStats(user.id),
    ]);

    return {
      userId: user.id,
      username: profile.username,
      fullName: user.full_name,
      email: includeEmail ? user.email : undefined,
      role: user.role === 'admin' ? 'admin' : 'learner',
      isActive: user.is_active,
      headline: profile.headline,
      bio: profile.bio,
      location: profile.location,
      avatarUrl: profile.avatar_url,
      githubUrl: profile.github_url,
      linkedinUrl: profile.linkedin_url,
      websiteUrl: profile.website_url,
      skills: parseArray<string>(profile.skills),
      isPublic: profile.is_public,
      stats,
      createdAt: user.created_at instanceof Date ? user.created_at.toISOString() : String(user.created_at),
    };
  }

  async getProfileByUsername(username: string, includeEmail = false): Promise<UserProfileDto | null> {
    const profile = await this.db
      .selectFrom('user_profiles')
      .select(['user_id'])
      .where('username', '=', username.trim().toLowerCase())
      .executeTakeFirst();
    if (!profile) return null;
    return this.getProfileByUserId(profile.user_id, includeEmail);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<UserProfileDto | 'USERNAME_TAKEN' | null> {
    const user = await this.db
      .selectFrom('users')
      .select(['id', 'full_name'])
      .where('id', '=', userId)
      .executeTakeFirst();
    if (!user) return null;

    await this.ensureProfileRow(user.id, user.full_name);

    if (input.username) {
      const normalized = input.username.trim().toLowerCase();
      const taken = await this.db
        .selectFrom('user_profiles')
        .select(['user_id'])
        .where('username', '=', normalized)
        .where('user_id', '!=', userId)
        .executeTakeFirst();
      if (taken) return 'USERNAME_TAKEN';
    }

    if (input.fullName) {
      await this.db
        .updateTable('users')
        .set({ full_name: input.fullName.trim(), updated_at: new Date() })
        .where('id', '=', userId)
        .execute();
    }

    await this.db
      .updateTable('user_profiles')
      .set({
        ...(input.username !== undefined ? { username: input.username.trim().toLowerCase() } : {}),
        ...(input.headline !== undefined ? { headline: input.headline.trim() } : {}),
        ...(input.bio !== undefined ? { bio: input.bio.trim() } : {}),
        ...(input.location !== undefined ? { location: input.location.trim() } : {}),
        ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl.trim() } : {}),
        ...(input.githubUrl !== undefined ? { github_url: input.githubUrl.trim() } : {}),
        ...(input.linkedinUrl !== undefined ? { linkedin_url: input.linkedinUrl.trim() } : {}),
        ...(input.websiteUrl !== undefined ? { website_url: input.websiteUrl.trim() } : {}),
        ...(input.skills !== undefined ? { skills: JSON.stringify(input.skills) } : {}),
        ...(input.isPublic !== undefined ? { is_public: input.isPublic } : {}),
        updated_at: new Date(),
      })
      .where('user_id', '=', userId)
      .execute();

    return this.getProfileByUserId(userId, true);
  }
}

export async function registerProfilesModule(
  baseApp: FastifyInstance,
  repo: ProfilesRepository,
  guards: {
    resolveUser: (req: FastifyRequest) => Promise<AuthUserDto | null>;
    requireAuth: preHandlerHookHandler;
    requireAdmin: preHandlerHookHandler;
  }
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/profiles/me',
    { preHandler: guards.requireAuth, schema: { tags: ['Profiles'], summary: 'Get authenticated user profile' } },
    async (req, reply) => {
      const userId = req.authUser?.id;
      if (!userId) return reply.status(401).send({ status: 401, title: 'Unauthorized' });
      const profile = await repo.getProfileByUserId(userId, true);
      if (!profile) return reply.status(404).send({ status: 404, title: 'Profile Not Found' });
      return { profile };
    }
  );

  app.put(
    '/api/v1/profiles/me',
    {
      preHandler: guards.requireAuth,
      schema: {
        tags: ['Profiles'],
        summary: 'Update authenticated user profile',
        body: Type.Object({
          fullName: Type.Optional(Type.String({ minLength: 2, maxLength: 120 })),
          username: Type.Optional(Type.String({ minLength: 2, maxLength: 40, pattern: '^[a-z0-9-]+$' })),
          headline: Type.Optional(Type.String({ maxLength: 160 })),
          bio: Type.Optional(Type.String({ maxLength: 1200 })),
          location: Type.Optional(Type.String({ maxLength: 120 })),
          avatarUrl: Type.Optional(Type.String({ maxLength: 400 })),
          githubUrl: Type.Optional(Type.String({ maxLength: 300 })),
          linkedinUrl: Type.Optional(Type.String({ maxLength: 300 })),
          websiteUrl: Type.Optional(Type.String({ maxLength: 300 })),
          skills: Type.Optional(Type.Array(Type.String({ minLength: 1, maxLength: 40 }), { maxItems: 20 })),
          isPublic: Type.Optional(Type.Boolean()),
        }),
      },
    },
    async (req, reply) => {
      const userId = req.authUser?.id;
      if (!userId) return reply.status(401).send({ status: 401, title: 'Unauthorized' });
      const res = await repo.updateProfile(userId, req.body);
      if (res === 'USERNAME_TAKEN') {
        return reply.status(409).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/conflict',
          title: 'Username Taken',
          status: 409,
          code: 'USERNAME_TAKEN',
          detail: 'That public profile username is already in use.',
          instance: req.url,
          requestId: req.id,
        });
      }
      if (!res) return reply.status(404).send({ status: 404, title: 'User Not Found' });
      return { profile: res };
    }
  );

  app.get(
    '/api/v1/profiles/:username',
    {
      schema: {
        tags: ['Profiles'],
        summary: 'Get public learner/admin profile by username',
        params: Type.Object({ username: Type.String({ minLength: 1, maxLength: 60 }) }),
      },
    },
    async (req, reply) => {
      const requester = await guards.resolveUser(req);
      const profile = await repo.getProfileByUsername(req.params.username, false);
      if (!profile) {
        return reply.status(404).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/not-found',
          title: 'Profile Not Found',
          status: 404,
          code: 'PROFILE_NOT_FOUND',
          detail: `No public profile exists for "@${req.params.username}".`,
          instance: req.url,
          requestId: req.id,
        });
      }
      const isOwnerOrAdmin = requester?.id === profile.userId || requester?.role === 'admin';
      if (!profile.isPublic && !isOwnerOrAdmin) {
        return reply.status(403).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/private-profile',
          title: 'Profile Is Private',
          status: 403,
          code: 'PROFILE_PRIVATE',
          detail: 'This learner has set their profile to private.',
          instance: req.url,
          requestId: req.id,
        });
      }
      return { profile };
    }
  );

  app.get(
    '/api/v1/admin/users/:id/profile',
    {
      preHandler: guards.requireAdmin,
      schema: {
        tags: ['Admin', 'Profiles'],
        summary: 'Admin: view full user profile & learning stats by user ID',
        params: Type.Object({ id: Type.String({ minLength: 1 }) }),
      },
    },
    async (req, reply) => {
      const profile = await repo.getProfileByUserId(req.params.id, true);
      if (!profile) {
        return reply.status(404).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/not-found',
          title: 'User Profile Not Found',
          status: 404,
          code: 'USER_NOT_FOUND',
          instance: req.url,
          requestId: req.id,
        });
      }
      return { profile };
    }
  );
}
