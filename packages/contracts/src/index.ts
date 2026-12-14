import { z } from 'zod';

/** RFC 9457 Problem Details error contract */
export const ProblemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  instance: z.string().optional(),
  code: z.string().optional(),
  requestId: z.string().optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;

/** Academy Courses & Curriculum */
export const CourseDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  shortTitle: z.string(),
  tagline: z.string(),
  status: z.enum(['live', 'planned']),
  statusLabel: z.string(),
  level: z.string(),
  accent: z.string(),
  href: z.string(),
  techStack: z.array(z.string()),
  capstone: z.string(),
  modules: z.array(z.object({ title: z.string(), topics: z.string() })),
  relatedLessonIds: z.array(z.string()),
});
export type CourseDto = z.infer<typeof CourseDtoSchema>;

export const ModuleDtoSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  title: z.string(),
  lessonCount: z.number().int().optional(),
});
export type ModuleDto = z.infer<typeof ModuleDtoSchema>;

export const LessonSummaryDtoSchema = z.object({
  slug: z.string(),
  moduleIndex: z.number().int(),
  title: z.string(),
  subtitle: z.string(),
  difficulty: z.string(),
  duration: z.string(),
});
export type LessonSummaryDto = z.infer<typeof LessonSummaryDtoSchema>;

export const LessonDetailDtoSchema = LessonSummaryDtoSchema.extend({
  learnGoals: z.array(z.string()),
  steps: z.array(z.unknown()),
  quiz: z.array(z.unknown()),
  deepDive: z.unknown().nullable().optional(),
});
export type LessonDetailDto = z.infer<typeof LessonDetailDtoSchema>;

export const CaseStudyDtoSchema = z.object({
  slug: z.string(),
  title: z.string(),
  company: z.string(),
  scale: z.string(),
  summary: z.string(),
  requirements: z.unknown(),
  steps: z.array(z.unknown()),
});
export type CaseStudyDto = z.infer<typeof CaseStudyDtoSchema>;

/** Design Lab & Draft Persistence */
export const LabChallengeDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  category: z.string(),
  difficulty: z.string(),
  summary: z.string(),
  peakRps: z.number().int(),
  p95SlaMs: z.number().int(),
  budgetMonthly: z.number().int(),
  spec: z.unknown(),
});
export type LabChallengeDto = z.infer<typeof LabChallengeDtoSchema>;

export const SaveLabDraftInputSchema = z.object({
  learnerId: z.string().min(1).max(128),
  nodes: z.array(z.unknown()),
  edges: z.array(z.unknown()),
  nextNodeId: z.number().int().min(1),
});
export type SaveLabDraftInput = z.infer<typeof SaveLabDraftInputSchema>;

/** AI Interview Jobs & Sessions */
export const InterviewJobDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string(),
  level: z.string(),
  jdText: z.string(),
  tags: z.array(z.string()),
});
export type InterviewJobDto = z.infer<typeof InterviewJobDtoSchema>;

export const CreateInterviewSessionInputSchema = z.object({
  learnerId: z.string().min(1).max(128),
  jobId: z.string().min(1).max(64),
  jobTitle: z.string().min(1).max(200),
  language: z.enum(['en', 'vi']).default('en'),
  matchScore: z.number().int().min(0).max(100),
  overallScore: z.number().int().min(0).max(100).optional(),
  verdict: z.string().max(64).optional(),
  transcript: z.array(z.object({ role: z.enum(['ai', 'user']), text: z.string(), phase: z.number().int() })).default([]),
  scorecard: z.unknown().optional(),
});
export type CreateInterviewSessionInput = z.infer<typeof CreateInterviewSessionInputSchema>;

/** Learner Progress & Playground Projects */
export const UpsertProgressInputSchema = z.object({
  completedLessonSlugs: z.array(z.string()),
  solvedLabIds: z.array(z.string()),
  theme: z.enum(['light', 'dark']).default('light'),
});
export type UpsertProgressInput = z.infer<typeof UpsertProgressInputSchema>;

export const SavePlaygroundProjectInputSchema = z.object({
  learnerId: z.string().min(1).max(128),
  projectId: z.string().min(1).max(128),
  name: z.string().min(1).max(200),
  payload: z.unknown(),
});
export type SavePlaygroundProjectInput = z.infer<typeof SavePlaygroundProjectInputSchema>;

/** Authentication & Admin RBAC */
export const UserRoleSchema = z.enum(['learner', 'admin']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const AuthUserDtoSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  username: z.string().optional(),
  role: UserRoleSchema,
  isActive: z.boolean().optional(),
  createdAt: z.string().optional(),
});
export type AuthUserDto = z.infer<typeof AuthUserDtoSchema>;

export const LoginFormSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type LoginFormInput = z.infer<typeof LoginFormSchema>;

export const RegisterFormSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});
export type RegisterFormInput = z.infer<typeof RegisterFormSchema>;

/** User Profiles (Public & Admin) */
export const UserProfileDtoSchema = z.object({
  userId: z.string(),
  username: z.string(),
  fullName: z.string(),
  email: z.string().optional(),
  role: UserRoleSchema,
  isActive: z.boolean().optional(),
  headline: z.string(),
  bio: z.string(),
  location: z.string(),
  avatarUrl: z.string(),
  githubUrl: z.string(),
  linkedinUrl: z.string(),
  websiteUrl: z.string(),
  skills: z.array(z.string()),
  isPublic: z.boolean(),
  stats: z
    .object({
      completedLessons: z.number().int(),
      solvedLabs: z.number().int(),
      interviewCalls: z.number().int(),
    })
    .optional(),
  createdAt: z.string().optional(),
});
export type UserProfileDto = z.infer<typeof UserProfileDtoSchema>;

export const UpdateProfileInputSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  username: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Username may only contain lowercase letters, numbers, and hyphens')
    .optional(),
  headline: z.string().max(160).optional(),
  bio: z.string().max(1200).optional(),
  location: z.string().max(120).optional(),
  avatarUrl: z.string().max(400).optional(),
  githubUrl: z.string().max(300).optional(),
  linkedinUrl: z.string().max(300).optional(),
  websiteUrl: z.string().max(300).optional(),
  skills: z.array(z.string().min(1).max(40)).max(20).optional(),
  isPublic: z.boolean().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;

/** Lesson Sessions */
export const LessonSessionTypeSchema = z.enum(['video', 'reading', 'lab', 'quiz']);
export type LessonSessionType = z.infer<typeof LessonSessionTypeSchema>;

export const LessonSessionDtoSchema = z.object({
  id: z.string(),
  lessonSlug: z.string(),
  sessionOrder: z.number().int(),
  title: z.string(),
  sessionType: LessonSessionTypeSchema,
  durationMinutes: z.number().int(),
  videoUrl: z.string(),
  contentMd: z.string(),
  keyTakeaways: z.array(z.string()),
  createdAt: z.string().optional(),
});
export type LessonSessionDto = z.infer<typeof LessonSessionDtoSchema>;

export const UpsertLessonSessionInputSchema = z.object({
  id: z.string().optional(),
  sessionOrder: z.number().int().min(1).max(100).default(1),
  title: z.string().min(2).max(200),
  sessionType: LessonSessionTypeSchema.default('reading'),
  durationMinutes: z.number().int().min(1).max(240).default(10),
  videoUrl: z.string().max(500).default(''),
  contentMd: z.string().max(12000).default(''),
  keyTakeaways: z.array(z.string()).default([]),
});
export type UpsertLessonSessionInput = z.infer<typeof UpsertLessonSessionInputSchema>;

/** Engineering Blog & Featured News */
export const BlogPostDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  contentMd: z.string(),
  category: z.string(),
  coverGradient: z.string(),
  authorName: z.string(),
  authorUsername: z.string(),
  readTime: z.string(),
  isFeatured: z.boolean(),
  status: z.enum(['published', 'draft']),
  publishedAt: z.string(),
});
export type BlogPostDto = z.infer<typeof BlogPostDtoSchema>;

export const UpsertBlogPostInputSchema = z.object({
  slug: z.string().min(2).max(120),
  title: z.string().min(4).max(220),
  excerpt: z.string().min(10).max(500),
  contentMd: z.string().min(20).max(30000),
  category: z.string().min(2).max(60).default('System Design'),
  coverGradient: z.string().max(200).default('linear-gradient(135deg, #4d44b5, #6c63e0)'),
  authorName: z.string().min(2).max(120).default('Code to Scale Editorial'),
  authorUsername: z.string().min(2).max(60).default('admin'),
  readTime: z.string().max(40).default('6 min read'),
  isFeatured: z.boolean().default(false),
  status: z.enum(['published', 'draft']).default('published'),
});
export type UpsertBlogPostInput = z.infer<typeof UpsertBlogPostInputSchema>;
