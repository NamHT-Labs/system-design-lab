-- V3: Dynamic Learner Progress, Lab Drafts & Architecture Playground Projects

CREATE TABLE learner_progress (
  learner_id             TEXT PRIMARY KEY,
  completed_lesson_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  solved_lab_ids         JSONB NOT NULL DEFAULT '[]'::jsonb,
  theme                  TEXT NOT NULL CHECK (theme IN ('light', 'dark')) DEFAULT 'light',
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE lab_drafts (
  learner_id   TEXT NOT NULL,
  challenge_id TEXT NOT NULL REFERENCES lab_challenges(id) ON DELETE CASCADE,
  nodes        JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges        JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_node_id INTEGER NOT NULL DEFAULT 1 CHECK (next_node_id >= 1),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (learner_id, challenge_id)
);

CREATE TABLE playground_projects (
  learner_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  name       TEXT NOT NULL,
  payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (learner_id, project_id)
);

CREATE INDEX idx_playground_projects_learner_updated ON playground_projects (learner_id, updated_at DESC);
