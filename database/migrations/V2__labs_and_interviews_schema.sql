-- V2: Design Lab Challenges, AI Interview Job Catalog & Interview Sessions

CREATE TABLE lab_challenges (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  company        TEXT NOT NULL,
  category       TEXT NOT NULL,
  difficulty     TEXT NOT NULL,
  summary        TEXT NOT NULL,
  peak_rps       INTEGER NOT NULL CHECK (peak_rps > 0),
  p95_sla_ms     INTEGER NOT NULL CHECK (p95_sla_ms > 0),
  budget_monthly INTEGER NOT NULL CHECK (budget_monthly > 0),
  spec           JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lab_challenges_category ON lab_challenges (category, sort_order);

CREATE TABLE interview_jobs (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  company    TEXT NOT NULL,
  location   TEXT NOT NULL,
  level      TEXT NOT NULL,
  jd_text    TEXT NOT NULL,
  tags       JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE interview_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id    TEXT NOT NULL,
  job_id        TEXT NOT NULL,
  job_title     TEXT NOT NULL,
  language      TEXT NOT NULL CHECK (language IN ('en', 'vi')) DEFAULT 'en',
  match_score   INTEGER NOT NULL CHECK (match_score BETWEEN 0 AND 100),
  overall_score INTEGER CHECK (overall_score IS NULL OR (overall_score BETWEEN 0 AND 100)),
  verdict       TEXT,
  transcript    JSONB NOT NULL DEFAULT '[]'::jsonb,
  scorecard     JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_interview_sessions_learner ON interview_sessions (learner_id, created_at DESC);
