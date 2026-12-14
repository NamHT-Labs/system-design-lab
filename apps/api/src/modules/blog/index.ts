import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { Kysely } from 'kysely';
import type { Database } from '@codetoscale/database';
import type { BlogPostDto, UpsertBlogPostInput } from '@codetoscale/contracts';

export interface BlogRepository {
  listPublished(filters?: { featured?: boolean; category?: string }): Promise<BlogPostDto[]>;
  listAll(): Promise<BlogPostDto[]>;
  getBySlug(slug: string, includeDrafts?: boolean): Promise<BlogPostDto | null>;
  upsertPost(input: UpsertBlogPostInput): Promise<{ slug: string }>;
  deletePost(slug: string): Promise<boolean>;
}

function mapBlogRow(r: {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  category: string;
  cover_gradient: string;
  author_name: string;
  author_username: string;
  read_time: string;
  is_featured: boolean;
  status: string;
  published_at: Date | string;
}): BlogPostDto {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    contentMd: r.content_md,
    category: r.category,
    coverGradient: r.cover_gradient,
    authorName: r.author_name,
    authorUsername: r.author_username,
    readTime: r.read_time,
    isFeatured: r.is_featured,
    status: r.status === 'draft' ? 'draft' : 'published',
    publishedAt: r.published_at instanceof Date ? r.published_at.toISOString() : String(r.published_at),
  };
}

export class PgBlogRepository implements BlogRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async listPublished(filters?: { featured?: boolean; category?: string }): Promise<BlogPostDto[]> {
    let query = this.db.selectFrom('blog_posts').selectAll().where('status', '=', 'published');
    if (filters?.featured) {
      query = query.where('is_featured', '=', true);
    }
    if (filters?.category && filters.category !== 'All') {
      query = query.where('category', '=', filters.category);
    }
    const rows = await query.orderBy('is_featured', 'desc').orderBy('published_at', 'desc').execute();
    return rows.map(mapBlogRow);
  }

  async listAll(): Promise<BlogPostDto[]> {
    const rows = await this.db
      .selectFrom('blog_posts')
      .selectAll()
      .orderBy('published_at', 'desc')
      .execute();
    return rows.map(mapBlogRow);
  }

  async getBySlug(slug: string, includeDrafts = false): Promise<BlogPostDto | null> {
    let query = this.db.selectFrom('blog_posts').selectAll().where('slug', '=', slug);
    if (!includeDrafts) {
      query = query.where('status', '=', 'published');
    }
    const row = await query.executeTakeFirst();
    return row ? mapBlogRow(row) : null;
  }

  async upsertPost(input: UpsertBlogPostInput): Promise<{ slug: string }> {
    const slug = input.slug.trim().toLowerCase();
    await this.db
      .insertInto('blog_posts')
      .values({
        slug,
        title: input.title.trim(),
        excerpt: input.excerpt.trim(),
        content_md: input.contentMd.trim(),
        category: input.category.trim(),
        cover_gradient: input.coverGradient,
        author_name: input.authorName.trim(),
        author_username: input.authorUsername.trim().toLowerCase(),
        read_time: input.readTime.trim(),
        is_featured: input.isFeatured,
        status: input.status,
      })
      .onConflict((oc) =>
        oc.column('slug').doUpdateSet({
          title: input.title.trim(),
          excerpt: input.excerpt.trim(),
          content_md: input.contentMd.trim(),
          category: input.category.trim(),
          cover_gradient: input.coverGradient,
          author_name: input.authorName.trim(),
          author_username: input.authorUsername.trim().toLowerCase(),
          read_time: input.readTime.trim(),
          is_featured: input.isFeatured,
          status: input.status,
          updated_at: new Date(),
        })
      )
      .execute();
    return { slug };
  }

  async deletePost(slug: string): Promise<boolean> {
    const res = await this.db.deleteFrom('blog_posts').where('slug', '=', slug).executeTakeFirst();
    return Number(res.numDeletedRows) > 0;
  }
}

export async function registerBlogModule(
  baseApp: FastifyInstance,
  repo: BlogRepository,
  requireAdmin: preHandlerHookHandler,
  logAudit?: (actorUserId: string | null, action: string, resourceType: string, resourceId: string) => Promise<void>
): Promise<void> {
  const app = baseApp.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    '/api/v1/blog',
    {
      schema: {
        tags: ['Blog'],
        summary: 'List published engineering blog & featured news articles',
        querystring: Type.Object({
          featured: Type.Optional(Type.String()),
          category: Type.Optional(Type.String()),
        }),
      },
    },
    async (req) => {
      const items = await repo.listPublished({
        featured: req.query.featured === 'true',
        category: req.query.category,
      });
      return { items, total: items.length };
    }
  );

  app.get(
    '/api/v1/blog/:slug',
    {
      schema: {
        tags: ['Blog'],
        summary: 'Get a single published blog article by slug',
        params: Type.Object({ slug: Type.String({ minLength: 1 }) }),
      },
    },
    async (req, reply) => {
      const post = await repo.getBySlug(req.params.slug, false);
      if (!post) {
        return reply.status(404).type('application/problem+json').send({
          type: 'https://codetoscale.dev/problems/not-found',
          title: 'Article Not Found',
          status: 404,
          code: 'BLOG_POST_NOT_FOUND',
          detail: `No published blog article exists for slug "${req.params.slug}".`,
          instance: req.url,
          requestId: req.id,
        });
      }
      return { post };
    }
  );

  app.get(
    '/api/v1/admin/blog',
    { preHandler: requireAdmin, schema: { tags: ['Admin', 'Blog'], summary: 'Admin: list all blog posts including drafts' } },
    async () => {
      const items = await repo.listAll();
      return { items, total: items.length };
    }
  );

  const BlogBody = Type.Object({
    slug: Type.String({ minLength: 2, maxLength: 120 }),
    title: Type.String({ minLength: 4, maxLength: 220 }),
    excerpt: Type.String({ minLength: 10, maxLength: 500 }),
    contentMd: Type.String({ minLength: 20, maxLength: 30000 }),
    category: Type.String({ minLength: 2, maxLength: 60 }),
    coverGradient: Type.String({ maxLength: 200 }),
    authorName: Type.String({ minLength: 2, maxLength: 120 }),
    authorUsername: Type.String({ minLength: 2, maxLength: 60 }),
    readTime: Type.String({ maxLength: 40 }),
    isFeatured: Type.Boolean(),
    status: Type.Union([Type.Literal('published'), Type.Literal('draft')]),
  });

  app.post(
    '/api/v1/admin/blog',
    { preHandler: requireAdmin, schema: { tags: ['Admin', 'Blog'], body: BlogBody } },
    async (req, reply) => {
      const res = await repo.upsertPost(req.body);
      if (logAudit) await logAudit(req.authUser?.id ?? null, 'UPSERT_BLOG_POST', 'blog_post', res.slug);
      return reply.status(201).send(res);
    }
  );

  app.delete(
    '/api/v1/admin/blog/:slug',
    {
      preHandler: requireAdmin,
      schema: { tags: ['Admin', 'Blog'], params: Type.Object({ slug: Type.String({ minLength: 1 }) }) },
    },
    async (req) => {
      const deleted = await repo.deletePost(req.params.slug);
      if (logAudit) await logAudit(req.authUser?.id ?? null, 'DELETE_BLOG_POST', 'blog_post', req.params.slug);
      return { deleted };
    }
  );
}
