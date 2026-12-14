import { randomBytes, scryptSync } from 'node:crypto';
import { createDatabase } from '@codetoscale/database';
import { COURSES } from '../../apps/web/src/data/courses.js';
import { MODULES, LESSONS } from '../../apps/web/src/data/curriculum.js';
import { DEEP_DIVES } from '../../apps/web/src/data/deepDives.js';
import { CASE_STUDIES } from '../../apps/web/src/data/caseStudies.js';
import { CHALLENGES } from '../../apps/web/src/lib/lab/challenges.mjs';
import { SAMPLE_JOBS } from '../../apps/web/src/data/interviewJobs.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is required to seed PostgreSQL.');
  process.exit(1);
}

const { db, close } = createDatabase({ connectionString });

try {
  await db.transaction().execute(async (trx) => {
    for (const [idx, c] of COURSES.entries()) {
      const normalizedStatus = c.status === 'live' ? 'live' : 'planned';
      await trx
        .insertInto('courses')
        .values({
          id: c.id,
          slug: c.id,
          title: c.title,
          short_title: c.shortTitle,
          tagline: c.tagline,
          status: normalizedStatus,
          status_label: c.statusLabel,
          level: c.level,
          accent: c.accent,
          href: c.href,
          tech_stack: JSON.stringify(c.techStack || []),
          capstone: c.capstone || '',
          modules: JSON.stringify(c.modules || []),
          related_lesson_ids: JSON.stringify(c.relatedLessonIds || []),
          sort_order: idx,
        })
        .onConflict((oc) =>
          oc.column('id').doUpdateSet({
            title: c.title,
            tagline: c.tagline,
            status: normalizedStatus,
            status_label: c.statusLabel,
            modules: JSON.stringify(c.modules || []),
            related_lesson_ids: JSON.stringify(c.relatedLessonIds || []),
            updated_at: new Date(),
          })
        )
        .execute();
    }

    for (const [idx, m] of MODULES.entries()) {
      await trx
        .insertInto('modules')
        .values({
          id: idx,
          code: m.code || String(idx).padStart(2, '0'),
          title: m.title,
          sort_order: idx,
        })
        .onConflict((oc) => oc.column('id').doUpdateSet({ title: m.title, sort_order: idx }))
        .execute();
    }

    for (const [idx, l] of LESSONS.entries()) {
      await trx
        .insertInto('lessons')
        .values({
          slug: l.id,
          module_index: l.moduleIndex,
          title: l.title,
          subtitle: l.subtitle || '',
          difficulty: l.difficulty || 'Intermediate',
          duration: l.duration || '10 min',
          learn_goals: JSON.stringify(l.learnGoals || []),
          steps: JSON.stringify(l.steps || []),
          quiz: JSON.stringify(l.quiz || []),
          deep_dive: DEEP_DIVES[l.id] ? JSON.stringify(DEEP_DIVES[l.id]) : null,
          sort_order: idx,
        })
        .onConflict((oc) =>
          oc.column('slug').doUpdateSet({
            title: l.title,
            subtitle: l.subtitle || '',
            steps: JSON.stringify(l.steps || []),
            quiz: JSON.stringify(l.quiz || []),
            deep_dive: DEEP_DIVES[l.id] ? JSON.stringify(DEEP_DIVES[l.id]) : null,
            updated_at: new Date(),
          })
        )
        .execute();
    }

    for (const [idx, cs] of CASE_STUDIES.entries()) {
      await trx
        .insertInto('case_studies')
        .values({
          slug: cs.id,
          title: cs.title,
          company: cs.company || 'Production',
          scale: cs.scale || '',
          summary: cs.summary || '',
          requirements: JSON.stringify(cs.requirements || {}),
          steps: JSON.stringify(cs.steps || []),
          sort_order: idx,
        })
        .onConflict((oc) => oc.column('slug').doUpdateSet({ title: cs.title, steps: JSON.stringify(cs.steps || []) }))
        .execute();
    }

    for (const [idx, ch] of CHALLENGES.entries()) {
      await trx
        .insertInto('lab_challenges')
        .values({
          id: ch.id,
          title: ch.title,
          company: ch.company || 'Production',
          category: ch.category || 'General',
          difficulty: ch.difficulty || 'Intermediate',
          summary: ch.summary || '',
          peak_rps: Number(ch.peakRps) || 10000,
          p95_sla_ms: Number(ch.p95SlaMs) || 120,
          budget_monthly: Number(ch.budget) || 2500,
          spec: JSON.stringify(ch),
          sort_order: idx,
        })
        .onConflict((oc) => oc.column('id').doUpdateSet({ title: ch.title, spec: JSON.stringify(ch) }))
        .execute();
    }

    for (const job of SAMPLE_JOBS) {
      await trx
        .insertInto('interview_jobs')
        .values({
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          level: job.level || 'Senior',
          jd_text: job.jd,
          tags: JSON.stringify(job.tags || []),
        })
        .onConflict((oc) => oc.column('id').doUpdateSet({ title: job.title, jd_text: job.jd }))
        .execute();
    }

    // Seed initial Admin user (only inserts if not already present; never overwrites production password)
    const adminEmail = (process.env.ADMIN_SEED_EMAIL || 'admin@codetoscale.dev').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_SEED_PASSWORD || 'ChangeMeAdmin123!';
    const salt = randomBytes(16).toString('hex');
    const derived = scryptSync(adminPassword, salt, 64).toString('hex');
    await trx
      .insertInto('users')
      .values({
        email: adminEmail,
        password_hash: `scrypt:${salt}:${derived}`,
        full_name: 'Code to Scale Admin',
        role: 'admin',
      })
      .onConflict((oc) => oc.column('email').doNothing())
      .execute();

    const adminRow = await trx
      .selectFrom('users')
      .select(['id'])
      .where('email', '=', adminEmail)
      .executeTakeFirst();

    if (adminRow) {
      await trx
        .insertInto('user_profiles')
        .values({
          user_id: adminRow.id,
          username: 'admin',
          headline: 'Founder & Principal Systems Architect · Code to Scale',
          bio: 'Building visual distributed systems courses, interactive 2D/3D load-test labs, and local AI interview coaching for backend engineers.',
          location: 'Ho Chi Minh City, Vietnam',
          avatar_url: '/logo.jpg',
          github_url: 'https://github.com/NamHT-Labs/system-design-lab',
          linkedin_url: 'https://www.youtube.com/channel/UCj5HIAuPvrH0UJg0TLys5_w',
          website_url: 'https://codetoscale.dev',
          skills: JSON.stringify(['System Design', 'PostgreSQL', 'Fastify', 'Next.js', 'Distributed Systems', 'AI Engineering']),
          is_public: true,
        })
        .onConflict((oc) => oc.column('user_id').doNothing())
        .execute();
    }

    // Seed starter Lesson Sessions for flagship lessons (idempotent)
    const existingSessions = await trx
      .selectFrom('lesson_sessions')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .executeTakeFirst();

    if (Number(existingSessions?.count ?? 0) === 0) {
      const starterSessions = [
        {
          lesson_slug: 'course-introduction',
          session_order: 1,
          title: 'Session 1: How to Think in Distributed Systems Trade-offs',
          session_type: 'video',
          duration_minutes: 12,
          video_url: 'https://www.youtube.com/channel/UCj5HIAuPvrH0UJg0TLys5_w',
          content_md:
            'Understand why senior architecture interviews focus on latency budgets, failure domains, and capacity math rather than memorizing buzzwords.',
          key_takeaways: JSON.stringify([
            'Start every design with functional + non-functional SLAs',
            'Identify read/write ratio and peak RPS before picking storage',
            'Always design for single-node failure (Zero SPOF)',
          ]),
        },
        {
          lesson_slug: 'course-introduction',
          session_order: 2,
          title: 'Session 2: Walking Through the 20-Module Roadmap & Design Lab',
          session_type: 'reading',
          duration_minutes: 8,
          video_url: '',
          content_md:
            'Pair every visual module with a hands-on Design Lab incident so you can validate p95 latency, error rate, and cloud cost under progressive load.',
          key_takeaways: JSON.stringify([
            'Complete Modules 00–04 before tackling multi-region replication',
            'Use Design Lab progressive load tests (Smoke → Growth → Peak → Chaos)',
          ]),
        },
        {
          lesson_slug: 'scalability',
          session_order: 1,
          title: 'Session 1: Vertical Ceiling & Hardware SPOF Breakdown',
          session_type: 'reading',
          duration_minutes: 10,
          video_url: '',
          content_md:
            'Trace what happens when a 64-vCPU monolith saturates CPU/RAM during a traffic spike and why vertical scaling hits a hard availability ceiling.',
          key_takeaways: JSON.stringify([
            'Vertical scaling keeps code simple but caps fault tolerance',
            'Horizontal scaling requires stateless application tiers behind L7 load balancers',
          ]),
        },
        {
          lesson_slug: 'scalability',
          session_order: 2,
          title: 'Session 2: Hands-On Horizontal Scale-Out Lab',
          session_type: 'lab',
          duration_minutes: 15,
          video_url: '',
          content_md:
            'Open the Design Lab Flash-Sale Checkout challenge and scale from 1 API node to 3 stateless API nodes behind an L7 Load Balancer with Redis caching.',
          key_takeaways: JSON.stringify([
            'Eliminate sticky sessions with external Redis session stores',
            'Verify Chaos Failover passes with 0% outage when 1 API node crashes',
          ]),
        },
        {
          lesson_slug: 'load-balancing-algorithms',
          session_order: 1,
          title: 'Session 1: Round Robin vs Least Connections Under Uneven Workloads',
          session_type: 'video',
          duration_minutes: 14,
          video_url: 'https://www.youtube.com/channel/UCj5HIAuPvrH0UJg0TLys5_w',
          content_md:
            'Compare static Round Robin against dynamic Least Connections and active health checks when 5 ms reads mix with 5 s report exports.',
          key_takeaways: JSON.stringify([
            'Round Robin blinds the balancer to slow tail requests',
            'Active health checks drain unhealthy backends automatically',
          ]),
        },
      ];

      for (const s of starterSessions) {
        const lessonExists = await trx
          .selectFrom('lessons')
          .select(['slug'])
          .where('slug', '=', s.lesson_slug)
          .executeTakeFirst();
        if (lessonExists) {
          await trx.insertInto('lesson_sessions').values(s).execute();
        }
      }
    }

    // Seed Featured Engineering Blog & News Posts
    const starterPosts = [
      {
        slug: 'scaling-flash-sale-checkout-24k-rps',
        title: 'Scaling Flash-Sale Checkout to 24,000 RPS Without Overselling',
        excerpt:
          'How atomic Redis Lua scripts, waiting-room rate limiters, and Kafka order buffers protect PostgreSQL from midnight traffic spikes.',
        content_md: `## The Flash-Sale Bottleneck\n\nWhen 2 million shoppers click **Buy Now** in the same second, a traditional SQL \`SELECT ... FOR UPDATE\` row lock collapses under lock contention.\n\n### 3-Layer Production Architecture\n\n1. **Edge Waiting Room & Token Bucket**: Absorb bot floods before requests touch application servers.\n2. **Atomic Redis Lua Inventory Decrement**: Reserve stock in sub-millisecond memory with zero race conditions.\n3. **Asynchronous Kafka + Idempotent Order Worker**: Persist confirmed orders into PostgreSQL at a steady, predictable write rate.\n\nTry building this exact topology in our **Design Lab** and run the 4-stage Chaos Test Suite!`,
        category: 'System Design',
        cover_gradient: 'linear-gradient(135deg, #4d44b5, #6c63e0)',
        author_name: 'Code to Scale Admin',
        author_username: 'admin',
        read_time: '7 min read',
        is_featured: true,
        status: 'published',
      },
      {
        slug: 'fastify-kysely-postgresql-architecture',
        title: 'Why We Standardized Code to Scale on Fastify 5, Kysely & Flyway',
        excerpt:
          'Separating our Next.js frontend from a pure TypeScript Fastify API with SQL-first Kysely queries and Flyway migrations.',
        content_md: `## Pragmatic Clean Architecture Without ORM Magic\n\nHeavy ORMs hide N+1 queries and generate unpredictable SQL migrations. By pairing **Flyway** (versioned SQL files as the single source of truth) with **Kysely** (compile-time type-safe SQL) and **Fastify 5 + TypeBox**, every API endpoint stays fast, explicit, and easy to audit.\n\n### Key Wins\n\n- **Strict BE/FE Separation**: Zero database imports in \`apps/web\`.\n- **RFC 9457 Problem Details**: Consistent error envelopes across every route.\n- **HttpOnly PostgreSQL Sessions**: Instant revocation and RBAC auditing.`,
        category: 'Architecture',
        cover_gradient: 'linear-gradient(135deg, #fb7d5b, #ff9f7f)',
        author_name: 'Code to Scale Admin',
        author_username: 'admin',
        read_time: '5 min read',
        is_featured: true,
        status: 'published',
      },
      {
        slug: 'ai-voice-interview-3-strike-rubric',
        title: 'Inside Our 120-Minute Local AI Voice Interview & 3-Strike Evaluator',
        excerpt:
          'How we engineered full-duplex voice calls with local Ollama Qwen4, echo suppression, and structured Staff-level follow-up probing.',
        content_md: `## Real Interviews Are Conversations, Not Chatbots\n\nMost mock interview tools make you type essays into a chat box. Real Staff Engineer interviews test how you think aloud, clarify ambiguous requirements, and defend trade-offs under pressure.\n\n### How the 3-Strike Engine Works\n\n- **Strike 1 & 2**: If an answer is vague or misses key bottlenecks (e.g., forgetting cache invalidation or failover), the AI interviewer probes deeper.\n- **Strike 3**: Automatically logs the gap for the final hiring scorecard and advances to the next architectural phase.`,
        category: 'AI Engineering',
        cover_gradient: 'linear-gradient(135deg, #303972, #4d44b5)',
        author_name: 'Code to Scale Admin',
        author_username: 'admin',
        read_time: '6 min read',
        is_featured: true,
        status: 'published',
      },
      {
        slug: 'zero-downtime-flyway-migrations-postgres',
        title: 'Zero-Downtime Flyway Migrations: Expand & Contract in PostgreSQL',
        excerpt:
          'A practical checklist for evolving live production schemas without table-lock outages or breaking rolling deploys.',
        content_md: `## Never Lock a Hot Table in Production\n\nAdding a column with a heavy rewrite or dropping an active column during a rolling deploy will trigger 500 errors.\n\n### The Expand & Contract Playbook\n\n1. **Expand**: Add nullable columns or new tables (like \`V5__profiles_sessions_and_blog.sql\`).\n2. **Backfill**: Populate data in bounded batches without holding long locks.\n3. **Switch & Contract**: Deploy application code reading the new schema, then drop legacy columns in a later release.`,
        category: 'Release News',
        cover_gradient: 'linear-gradient(135deg, #00ada3, #3ac977)',
        author_name: 'Code to Scale Admin',
        author_username: 'admin',
        read_time: '4 min read',
        is_featured: false,
        status: 'published',
      },
    ];

    for (const post of starterPosts) {
      await trx
        .insertInto('blog_posts')
        .values(post)
        .onConflict((oc) => oc.column('slug').doNothing())
        .execute();
    }
  });

  console.log(
    `Seeded PostgreSQL successfully: ${COURSES.length} courses, ${MODULES.length} modules, ${LESSONS.length} lessons, ${CASE_STUDIES.length} case studies, ${CHALLENGES.length} lab challenges, ${SAMPLE_JOBS.length} interview jobs, admin profile, starter lesson sessions & blog posts.`
  );
} finally {
  await close();
}
