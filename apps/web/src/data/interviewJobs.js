/**
 * Curated real-world engineering job templates for instant keyword search,
 * plus Google Jobs search URL builder for live external discovery.
 */
export const SAMPLE_JOBS = [
  {
    id: 'JOB-BE-001',
    title: 'Senior Backend Engineer (Distributed Systems)',
    company: 'Shopee / Regional E-Commerce',
    location: 'Ho Chi Minh City / Hybrid',
    tags: ['backend', 'go', 'java', 'kafka', 'redis', 'postgresql', 'system design', 'flash sale'],
    jd: `Role: Senior Backend Engineer — Core Order & Inventory Platform
Requirements:
- 4+ years building high-throughput backend services (Go, Java, or Node.js) handling 10k+ RPS.
- Deep experience with PostgreSQL indexing, transactions, locking, and Redis caching/Lua scripts.
- Hands-on production experience with Kafka / RabbitMQ, Transactional Outbox, and idempotency.
- Ability to design fault-tolerant microservices, rate limiting, and observability (Prometheus/OTel).`,
  },
  {
    id: 'JOB-ROR-002',
    title: 'Senior Ruby on Rails Engineer',
    company: 'Global SaaS Fintech',
    location: 'Remote / Singapore',
    tags: ['ruby', 'rails', 'ruby on rails', 'sidekiq', 'postgresql', 'hotwire', 'backend'],
    jd: `Role: Senior Ruby on Rails Engineer — Billing & Subscriptions
Requirements:
- 4+ years shipping production Ruby on Rails (Rails 7/8) applications at scale.
- Strong ActiveRecord optimization skills (eliminating N+1 queries, composite indexes, EXPLAIN ANALYZE).
- Production experience with Sidekiq / Solid Queue, Redis caching, and Stripe/Adyen webhook idempotency.
- Familiarity with modular monoliths, zero-downtime migrations, and RSpec testing.`,
  },
  {
    id: 'JOB-FE-003',
    title: 'Senior ReactJS / Next.js Frontend Architect',
    company: 'Product-Led SaaS Platform',
    location: 'Ho Chi Minh City / Remote',
    tags: ['react', 'reactjs', 'nextjs', 'typescript', 'frontend', 'performance', 'web'],
    jd: `Role: Senior Frontend Engineer (ReactJS & Next.js)
Requirements:
- 4+ years building complex SPAs and SSR apps with React 18/19, Next.js App Router, and TypeScript.
- Deep knowledge of React reconciliation, memoization, Core Web Vitals (LCP/INP/CLS), and bundle optimization.
- Experience with TanStack Query, WebSockets/SSE real-time UIs, and accessible Design Systems.
- Strong automated testing habits with Vitest and Playwright.`,
  },
  {
    id: 'JOB-AI-004',
    title: 'AI Engineer — LLMs, RAG & Production Agents',
    company: 'Enterprise AI Startup',
    location: 'Remote / Global',
    tags: ['ai', 'llm', 'python', 'rag', 'agents', 'ollama', 'vllm', 'vector', 'fastapi'],
    jd: `Role: AI Engineer — Production RAG & Agent Platform
Requirements:
- 3+ years in Python (FastAPI, AsyncIO) and shipping production LLM applications.
- Hands-on experience with Hybrid RAG (BM25 + Vector DBs like Qdrant/pgvector), reranking, and structured outputs.
- Experience building tool-calling agents, automated LLM evals, PII guardrails, and token rate-limiting.
- Bonus: Self-hosting quantized models with Ollama / vLLM and optimizing TTFT latency.`,
  },
  {
    id: 'JOB-PY-005',
    title: 'Senior Python Backend & Data Platform Engineer',
    company: 'Fintech Risk & Analytics',
    location: 'Hanoi / Remote',
    tags: ['python', 'fastapi', 'asyncio', 'kafka', 'clickhouse', 'sql', 'data'],
    jd: `Role: Senior Python Backend & Data Engineer
Requirements:
- 4+ years building async Python services with FastAPI, Pydantic v2, and SQLAlchemy 2.
- Strong understanding of Python concurrency (AsyncIO, multiprocessing, GIL trade-offs).
- Experience with Kafka streaming pipelines, ClickHouse / BigQuery OLAP, and Docker/Kubernetes.`,
  },
  {
    id: 'JOB-FS-006',
    title: 'Full-Stack Staff Engineer (React + Rails/Node + AWS)',
    company: 'Series B Tech Scaleup',
    location: 'Remote',
    tags: ['fullstack', 'react', 'rails', 'node', 'aws', 'system design', 'docker'],
    jd: `Role: Staff Full-Stack Engineer
Requirements:
- End-to-end ownership across React/TypeScript frontend, Ruby on Rails or Node.js backend, and PostgreSQL.
- Proven track record scaling monoliths, designing REST/GraphQL APIs, and mentoring engineers.
- Strong system design instincts around caching, queues, CI/CD, and incident postmortems.`,
  },
];

export function searchLocalJobs(keyword = '') {
  const q = keyword.trim().toLowerCase();
  if (!q) return SAMPLE_JOBS;
  const terms = q.split(/\s+/).filter(Boolean);
  return SAMPLE_JOBS.filter((job) => {
    const hay = `${job.id} ${job.title} ${job.company} ${job.tags.join(' ')} ${job.jd}`.toLowerCase();
    return terms.some((t) => hay.includes(t));
  });
}

export function buildGoogleJobsUrl(keyword = '') {
  const q = encodeURIComponent(`${keyword.trim() || 'Senior Software Engineer'} jobs`);
  return `https://www.google.com/search?q=${q}&ibp=htl;jobs`;
}
