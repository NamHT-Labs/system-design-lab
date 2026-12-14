-- V5: User Profiles (Public & Admin), Lesson Sessions, and Engineering Blog & News

CREATE TABLE user_profiles (
  user_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username     TEXT NOT NULL UNIQUE,
  headline     TEXT NOT NULL DEFAULT 'Systems Engineer & Learner',
  bio          TEXT NOT NULL DEFAULT '',
  location     TEXT NOT NULL DEFAULT '',
  avatar_url   TEXT NOT NULL DEFAULT '',
  github_url   TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  website_url  TEXT NOT NULL DEFAULT '',
  skills       JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_public    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_username ON user_profiles (username);

CREATE TABLE lesson_sessions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_slug      TEXT NOT NULL REFERENCES lessons(slug) ON DELETE CASCADE,
  session_order    INT NOT NULL DEFAULT 1,
  title            TEXT NOT NULL,
  session_type     TEXT NOT NULL CHECK (session_type IN ('video', 'reading', 'lab', 'quiz')) DEFAULT 'reading',
  duration_minutes INT NOT NULL DEFAULT 10,
  video_url        TEXT NOT NULL DEFAULT '',
  content_md       TEXT NOT NULL DEFAULT '',
  key_takeaways    JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_lesson_sessions_slug_order ON lesson_sessions (lesson_slug, session_order);

CREATE TABLE blog_posts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  excerpt         TEXT NOT NULL,
  content_md      TEXT NOT NULL,
  category        TEXT NOT NULL DEFAULT 'System Design',
  cover_gradient  TEXT NOT NULL DEFAULT 'linear-gradient(135deg, #4d44b5, #6c63e0)',
  author_name     TEXT NOT NULL DEFAULT 'Code to Scale Editorial',
  author_username TEXT NOT NULL DEFAULT 'admin',
  read_time       TEXT NOT NULL DEFAULT '6 min read',
  is_featured     BOOLEAN NOT NULL DEFAULT FALSE,
  status          TEXT NOT NULL CHECK (status IN ('published', 'draft')) DEFAULT 'published',
  published_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_blog_posts_published ON blog_posts (status, is_featured, published_at DESC);
