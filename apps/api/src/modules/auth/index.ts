import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { AuthUserDto, UserRole } from '@codetoscale/contracts';
import { generateSessionToken, hashPassword, hashSessionToken, verifyPassword } from './password.js';
import { slugifyUsername } from '../profiles/index.js';

export const SESSION_COOKIE_NAME = 'cts_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface UserWithPassword extends AuthUserDto {
  passwordHash: string;
  isActive: boolean;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<UserWithPassword | null>;
  createUser(input: { email: string; passwordHash: string; fullName: string; role?: UserRole }): Promise<AuthUserDto>;
  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<void>;
  findUserBySessionTokenHash(tokenHash: string): Promise<AuthUserDto | null>;
  revokeSession(tokenHash: string): Promise<void>;
}

export class PgAuthRepository implements AuthRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async findUserByEmail(email: string): Promise<UserWithPassword | null> {
    const r = await this.db
      .selectFrom('users')
      .selectAll()
      .where('email', '=', email.trim().toLowerCase())
      .executeTakeFirst();
    if (!r) return null;
    return {
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      role: r.role === 'admin' ? 'admin' : 'learner',
      passwordHash: r.password_hash,
      isActive: r.is_active,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    };
  }

  async createUser(input: {
    email: string;
    passwordHash: string;
    fullName: string;
    role?: UserRole;
  }): Promise<AuthUserDto> {
    const r = await this.db
      .insertInto('users')
      .values({
        email: input.email.trim().toLowerCase(),
        password_hash: input.passwordHash,
        full_name: input.fullName.trim(),
        role: input.role ?? 'learner',
      })
      .returning(['id', 'email', 'full_name', 'role', 'is_active', 'created_at'])
      .executeTakeFirstOrThrow();

    const username = slugifyUsername(r.full_name, r.id);
    await this.db
      .insertInto('user_profiles')
      .values({
        user_id: r.id,
        username,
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

    return {
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      username,
      role: r.role === 'admin' ? 'admin' : 'learner',
      isActive: r.is_active,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    };
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    await this.db
      .insertInto('sessions')
      .values({
        user_id: input.userId,
        token_hash: input.tokenHash,
        expires_at: input.expiresAt,
        revoked_at: null,
        ip_address: input.ipAddress ?? null,
        user_agent: input.userAgent ?? null,
      })
      .execute();
  }

  async findUserBySessionTokenHash(tokenHash: string): Promise<AuthUserDto | null> {
    const row = await this.db
      .selectFrom('sessions')
      .innerJoin('users', 'users.id', 'sessions.user_id')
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
      .where('sessions.token_hash', '=', tokenHash)
      .where('sessions.revoked_at', 'is', null)
      .where('sessions.expires_at', '>', new Date())
      .where('users.is_active', '=', true)
      .executeTakeFirst();

    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      username: row.username ?? undefined,
      role: row.role === 'admin' ? 'admin' : 'learner',
      isActive: row.is_active,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.db
      .updateTable('sessions')
      .set({ revoked_at: new Date() })
      .where('token_hash', '=', tokenHash)
      .where('revoked_at', 'is', null)
      .execute();
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUserDto;
  }
}

export function createAuthGuards(repo: AuthRepository) {
  async function resolveUser(req: FastifyRequest): Promise<AuthUserDto | null> {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken) return null;
    const user = await repo.findUserBySessionTokenHash(hashSessionToken(rawToken));
    if (user) req.authUser = user;
    return user;
  }

  async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = await resolveUser(req);
    if (!user) {
      return reply.status(401).type('application/problem+json').send({
        type: 'https://codetoscale.dev/problems/unauthorized',
        title: 'Authentication Required',
        status: 401,
        code: 'UNAUTHORIZED',
        detail: 'Please sign in to access this resource.',
        instance: req.url,
        requestId: req.id,
      });
    }
  }

  async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = await resolveUser(req);
    if (!user) {
      return reply.status(401).type('application/problem+json').send({
        type: 'https://codetoscale.dev/problems/unauthorized',
        title: 'Authentication Required',
        status: 401,
        code: 'UNAUTHORIZED',
        detail: 'Admin authentication is required.',
        instance: req.url,
        requestId: req.id,
      });
    }
    if (user.role !== 'admin') {
      return reply.status(403).type('application/problem+json').send({
        type: 'https://codetoscale.dev/problems/forbidden',
        title: 'Forbidden',
        status: 403,
        code: 'FORBIDDEN',
        detail: 'Admin role is required to perform this action.',
        instance: req.url,
        requestId: req.id,
      });
    }
  }

  return { resolveUser, requireAuth, requireAdmin };
}

export async function registerAuthModule(
  baseApp: FastifyInstance,
  repo: AuthRepository,
  isProduction: boolean
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();
  const { resolveUser } = createAuthGuards(repo);

  function setSessionCookie(reply: FastifyReply, rawToken: string): void {
    reply.setCookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      path: '/',
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
  }

  app.post(
    '/api/v1/auth/register',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Register a new learner account and issue HttpOnly session cookie',
        body: Type.Object({
          fullName: Type.String({ minLength: 2, maxLength: 120 }),
          email: Type.String({ format: 'email', maxLength: 254 }),
          password: Type.String({ minLength: 8, maxLength: 128 }),
        }),
      },
    },
    async (req, reply) => {
      const email = req.body.email.trim().toLowerCase();
      const existing = await repo.findUserByEmail(email);
      if (existing) {
        return reply.status(409).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/conflict',
          title: 'Account Already Exists',
          status: 409,
          code: 'EMAIL_TAKEN',
          detail: 'An account with this email already exists.',
          instance: req.url,
          requestId: req.id,
        });
      }

      const user = await repo.createUser({
        email,
        fullName: req.body.fullName,
        passwordHash: hashPassword(req.body.password),
        role: 'learner',
      });

      const rawToken = generateSessionToken();
      await repo.createSession({
        userId: user.id,
        tokenHash: hashSessionToken(rawToken),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'] ?? null,
      });

      setSessionCookie(reply, rawToken);
      return reply.status(201).send({ user });
    }
  );

  app.post(
    '/api/v1/auth/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Authenticate with email & password and issue HttpOnly session cookie',
        body: Type.Object({
          email: Type.String({ format: 'email', maxLength: 254 }),
          password: Type.String({ minLength: 1, maxLength: 128 }),
        }),
      },
    },
    async (req, reply) => {
      const user = await repo.findUserByEmail(req.body.email);
      // Uniform error message to prevent account enumeration
      if (!user || !user.isActive || !verifyPassword(req.body.password, user.passwordHash)) {
        return reply.status(401).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/invalid-credentials',
          title: 'Invalid Credentials',
          status: 401,
          code: 'INVALID_CREDENTIALS',
          detail: 'Email or password is incorrect.',
          instance: req.url,
          requestId: req.id,
        });
      }

      const rawToken = generateSessionToken();
      await repo.createSession({
        userId: user.id,
        tokenHash: hashSessionToken(rawToken),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'] ?? null,
      });

      setSessionCookie(reply, rawToken);
      return {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
        },
      };
    }
  );

  app.post(
    '/api/v1/auth/logout',
    { schema: { tags: ['Auth'], summary: 'Revoke active session and clear cookie' } },
    async (req, reply) => {
      const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
      if (rawToken) {
        await repo.revokeSession(hashSessionToken(rawToken));
      }
      reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return { ok: true };
    }
  );

  app.get(
    '/api/v1/auth/me',
    { schema: { tags: ['Auth'], summary: 'Return current authenticated user from HttpOnly session' } },
    async (req, reply) => {
      const user = await resolveUser(req);
      if (!user) {
        return reply.status(401).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/unauthorized',
          title: 'Not Authenticated',
          status: 401,
          code: 'UNAUTHORIZED',
          instance: req.url,
          requestId: req.id,
        });
      }
      return { user };
    }
  );
}
