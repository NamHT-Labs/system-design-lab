import type { ColumnType } from 'kysely';

export type Generated<T> = T extends ColumnType<infer S, infer I, infer U>
  ? ColumnType<S, I | undefined, U>
  : ColumnType<T, T | undefined, T>;

export type Timestamp = ColumnType<Date, Date | string, Date | string>;

/**
 * Generated database schema types matching Flyway V1–V3 SQL migrations.
 * Regenerate against a live migrated PostgreSQL instance with `yarn db:codegen`.
 */
export interface CoursesTable {
  id: string;
  slug: string;
  title: string;
  short_title: string;
  tagline: string;
  status: string;
  status_label: string;
  level: string;
  accent: string;
  href: string;
  tech_stack: unknown;
  capstone: string;
  modules: unknown;
  related_lesson_ids: unknown;
  sort_order: number;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface ModulesTable {
  id: number;
  code: string;
  title: string;
  sort_order: number;
  created_at: Generated<Timestamp>;
}

export interface LessonsTable {
  slug: string;
  module_index: number;
  title: string;
  subtitle: string;
  difficulty: string;
  duration: string;
  learn_goals: unknown;
  steps: unknown;
  quiz: unknown;
  deep_dive: unknown | null;
  sort_order: number;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface CaseStudiesTable {
  slug: string;
  title: string;
  company: string;
  scale: string;
  summary: string;
  requirements: unknown;
  steps: unknown;
  sort_order: number;
  created_at: Generated<Timestamp>;
}

export interface LabChallengesTable {
  id: string;
  title: string;
  company: string;
  category: string;
  difficulty: string;
  summary: string;
  peak_rps: number;
  p95_sla_ms: number;
  budget_monthly: number;
  spec: unknown;
  sort_order: number;
  created_at: Generated<Timestamp>;
}

export interface InterviewJobsTable {
  id: string;
  title: string;
  company: string;
  location: string;
  level: string;
  jd_text: string;
  tags: unknown;
  created_at: Generated<Timestamp>;
}

export interface InterviewSessionsTable {
  id: Generated<string>;
  learner_id: string;
  job_id: string;
  job_title: string;
  language: string;
  match_score: number;
  overall_score: number | null;
  verdict: string | null;
  transcript: unknown;
  scorecard: unknown | null;
  created_at: Generated<Timestamp>;
}

export interface LearnerProgressTable {
  learner_id: string;
  completed_lesson_slugs: unknown;
  solved_lab_ids: unknown;
  theme: string;
  updated_at: Generated<Timestamp>;
}

export interface LabDraftsTable {
  learner_id: string;
  challenge_id: string;
  nodes: unknown;
  edges: unknown;
  next_node_id: number;
  updated_at: Generated<Timestamp>;
}

export interface PlaygroundProjectsTable {
  learner_id: string;
  project_id: string;
  name: string;
  payload: unknown;
  updated_at: Generated<Timestamp>;
}

export interface UsersTable {
  id: Generated<string>;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
  is_active: Generated<boolean>;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface SessionsTable {
  id: Generated<string>;
  user_id: string;
  token_hash: string;
  expires_at: Timestamp;
  revoked_at: Timestamp | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: Generated<Timestamp>;
}

export interface AdminAuditLogsTable {
  id: Generated<string>;
  actor_user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string;
  metadata: unknown;
  created_at: Generated<Timestamp>;
}

export interface UserProfilesTable {
  user_id: string;
  username: string;
  headline: string;
  bio: string;
  location: string;
  avatar_url: string;
  github_url: string;
  linkedin_url: string;
  website_url: string;
  skills: unknown;
  is_public: Generated<boolean>;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface LessonSessionsTable {
  id: Generated<string>;
  lesson_slug: string;
  session_order: number;
  title: string;
  session_type: string;
  duration_minutes: number;
  video_url: string;
  content_md: string;
  key_takeaways: unknown;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface BlogPostsTable {
  id: Generated<string>;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  category: string;
  cover_gradient: string;
  author_name: string;
  author_username: string;
  read_time: string;
  is_featured: Generated<boolean>;
  status: string;
  published_at: Generated<Timestamp>;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface Database {
  courses: CoursesTable;
  modules: ModulesTable;
  lessons: LessonsTable;
  case_studies: CaseStudiesTable;
  lab_challenges: LabChallengesTable;
  interview_jobs: InterviewJobsTable;
  interview_sessions: InterviewSessionsTable;
  learner_progress: LearnerProgressTable;
  lab_drafts: LabDraftsTable;
  playground_projects: PlaygroundProjectsTable;
  users: UsersTable;
  sessions: SessionsTable;
  admin_audit_logs: AdminAuditLogsTable;
  user_profiles: UserProfilesTable;
  lesson_sessions: LessonSessionsTable;
  blog_posts: BlogPostsTable;
}
