-- V1: Core Academy Curriculum Schema (Courses, Modules, Lessons, Case Studies)
-- Single source of truth managed exclusively by Flyway.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE courses (
  id                 TEXT PRIMARY KEY,
  slug               TEXT NOT NULL UNIQUE,
  title              TEXT NOT NULL,
  short_title        TEXT NOT NULL,
  tagline            TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('live', 'planned')),
  status_label       TEXT NOT NULL,
  level              TEXT NOT NULL,
  accent             TEXT NOT NULL,
  href               TEXT NOT NULL,
  tech_stack         JSONB NOT NULL DEFAULT '[]'::jsonb,
  capstone           TEXT NOT NULL DEFAULT '',
  modules            JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_lesson_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order         INTEGER NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE modules (
  id         INTEGER PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  title      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE lessons (
  slug         TEXT PRIMARY KEY,
  module_index INTEGER NOT NULL REFERENCES modules(id) ON DELETE RESTRICT,
  title        TEXT NOT NULL,
  subtitle     TEXT NOT NULL,
  difficulty   TEXT NOT NULL,
  duration     TEXT NOT NULL,
  learn_goals  JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps        JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz         JSONB NOT NULL DEFAULT '[]'::jsonb,
  deep_dive    JSONB,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lessons_module_sort ON lessons (module_index, sort_order);

CREATE TABLE case_studies (
  slug         TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  company      TEXT NOT NULL,
  scale        TEXT NOT NULL,
  summary      TEXT NOT NULL,
  requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  steps        JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
