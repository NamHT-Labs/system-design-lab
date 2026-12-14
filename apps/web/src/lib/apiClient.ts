import { z } from 'zod';
import {
  AuthUserDtoSchema,
  CourseDtoSchema,
  InterviewJobDtoSchema,
  LessonSummaryDtoSchema,
  type AuthUserDto,
  type BlogPostDto,
  type CourseDto,
  type CreateInterviewSessionInput,
  type InterviewJobDto,
  type LessonDetailDto,
  type LessonSessionDto,
  type LessonSummaryDto,
  type UpdateProfileInput,
  type UpsertBlogPostInput,
  type UpsertLessonSessionInput,
  type UpsertProgressInput,
  type UserProfileDto,
  type UserRole,
} from '@codetoscale/contracts';

const DEFAULT_API_BASE = 'http://127.0.0.1:4000/api/v1';

export function getApiBaseUrl(): string {
  const configured =
    typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_API_BASE_URL
      ? process.env.NEXT_PUBLIC_API_BASE_URL.trim().replace(/\/+$/, '')
      : '';
  return configured || DEFAULT_API_BASE;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

async function requestJson<T>(path: string, init: RequestInit = {}, timeoutMs = 6000): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: body?.detail || body?.title || `HTTP ${res.status}`,
      };
    }
    return { ok: true, status: res.status, data: body as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err instanceof Error ? err.message : 'API unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ==================== Dynamic Public Data ==================== */
export async function fetchDynamicCourses(): Promise<CourseDto[] | null> {
  const res = await requestJson<{ items: unknown[] }>('/courses');
  if (!res.ok || !res.data?.items) return null;
  const parsed = z.array(CourseDtoSchema).safeParse(res.data.items);
  return parsed.success && parsed.data.length > 0 ? parsed.data : null;
}

export async function fetchDynamicLessons(): Promise<LessonSummaryDto[] | null> {
  const res = await requestJson<{ items: unknown[] }>('/lessons');
  if (!res.ok || !res.data?.items) return null;
  const parsed = z.array(LessonSummaryDtoSchema).safeParse(res.data.items);
  return parsed.success ? parsed.data : null;
}

export async function fetchDynamicInterviewJobs(keyword = ''): Promise<InterviewJobDto[] | null> {
  const q = keyword.trim() ? `?q=${encodeURIComponent(keyword.trim())}` : '';
  const res = await requestJson<{ items: unknown[] }>(`/interviews/jobs${q}`);
  if (!res.ok || !res.data?.items) return null;
  const parsed = z.array(InterviewJobDtoSchema).safeParse(res.data.items);
  return parsed.success && parsed.data.length > 0 ? parsed.data : null;
}

export async function saveInterviewSession(input: CreateInterviewSessionInput): Promise<boolean> {
  const res = await requestJson('/interviews/sessions', { method: 'POST', body: JSON.stringify(input) });
  return res.ok;
}

export async function syncLearnerProgress(learnerId: string, input: UpsertProgressInput): Promise<boolean> {
  const res = await requestJson(`/progress/${encodeURIComponent(learnerId)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return res.ok;
}

/* ==================== Authentication (HttpOnly Session Cookie) ==================== */
export async function fetchCurrentUser(): Promise<AuthUserDto | null> {
  const res = await requestJson<{ user: unknown }>('/auth/me');
  if (!res.ok || !res.data?.user) return null;
  const parsed = AuthUserDtoSchema.safeParse(res.data.user);
  return parsed.success ? parsed.data : null;
}

export async function loginWithApi(input: { email: string; password: string }): Promise<ApiResult<{ user: AuthUserDto }>> {
  return requestJson('/auth/login', { method: 'POST', body: JSON.stringify(input) });
}

export async function registerWithApi(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<ApiResult<{ user: AuthUserDto }>> {
  return requestJson('/auth/register', { method: 'POST', body: JSON.stringify(input) });
}

export async function logoutWithApi(): Promise<boolean> {
  const res = await requestJson('/auth/logout', { method: 'POST', body: '{}' });
  return res.ok;
}

/* ==================== Admin CMS APIs (RBAC Admin Required) ==================== */
export interface AdminOverview {
  counts: {
    courses: number;
    modules: number;
    lessons: number;
    caseStudies: number;
    labChallenges: number;
    interviewJobs: number;
    users: number;
    interviewSessions: number;
  };
  recentAuditLogs: { id: string; action: string; resourceType: string; resourceId: string; createdAt: string }[];
}

export async function fetchAdminOverview(): Promise<ApiResult<AdminOverview>> {
  return requestJson<AdminOverview>('/admin/overview');
}

export async function fetchAdminUsers(): Promise<ApiResult<{ items: AuthUserDto[]; total: number }>> {
  return requestJson('/admin/users');
}

export async function updateAdminUserRole(
  userId: string,
  role: UserRole,
  isActive: boolean
): Promise<ApiResult<AuthUserDto>> {
  return requestJson(`/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role, isActive }),
  });
}

export async function upsertAdminCourse(body: Record<string, unknown>) {
  return requestJson('/admin/courses', { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteAdminCourse(id: string) {
  return requestJson(`/admin/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function upsertAdminLesson(body: Record<string, unknown>) {
  return requestJson('/admin/lessons', { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteAdminLesson(slug: string) {
  return requestJson(`/admin/lessons/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

export async function fetchDynamicLessonDetail(slug: string): Promise<LessonDetailDto | null> {
  const res = await requestJson<LessonDetailDto>(`/lessons/${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
  return res.ok && res.data ? res.data : null;
}

export async function upsertAdminJob(body: Record<string, unknown>) {
  return requestJson('/admin/jobs', { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteAdminJob(id: string) {
  return requestJson(`/admin/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* ---------- User Profiles (Public, Self & Admin) ---------- */
export async function fetchMyProfile() {
  return requestJson<{ profile: UserProfileDto }>('/profiles/me', { method: 'GET' });
}

export async function updateMyProfile(input: UpdateProfileInput) {
  return requestJson<{ profile: UserProfileDto }>('/profiles/me', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function fetchPublicProfile(username: string) {
  return requestJson<{ profile: UserProfileDto }>(`/profiles/${encodeURIComponent(username)}`, {
    method: 'GET',
  });
}

export async function fetchAdminUserProfile(userId: string) {
  return requestJson<{ profile: UserProfileDto }>(`/admin/users/${encodeURIComponent(userId)}/profile`, {
    method: 'GET',
  });
}

/* ---------- Lesson Sessions ---------- */
export async function fetchLessonSessions(lessonSlug: string): Promise<LessonSessionDto[]> {
  const res = await requestJson<{ items: LessonSessionDto[] }>(
    `/lessons/${encodeURIComponent(lessonSlug)}/sessions`,
    { method: 'GET' }
  );
  return res.ok && Array.isArray(res.data?.items) ? res.data.items : [];
}

export async function upsertAdminLessonSession(lessonSlug: string, body: UpsertLessonSessionInput) {
  return requestJson<{ session: LessonSessionDto }>(
    `/admin/lessons/${encodeURIComponent(lessonSlug)}/sessions`,
    { method: 'POST', body: JSON.stringify(body) }
  );
}

export async function deleteAdminLessonSession(lessonSlug: string, sessionId: string) {
  return requestJson(`/admin/lessons/${encodeURIComponent(lessonSlug)}/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

/* ---------- Engineering Blog & Featured News ---------- */
export async function fetchPublishedBlogPosts(opts?: {
  featured?: boolean;
  category?: string;
}): Promise<BlogPostDto[]> {
  const params = new URLSearchParams();
  if (opts?.featured) params.set('featured', 'true');
  if (opts?.category && opts.category !== 'All') params.set('category', opts.category);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await requestJson<{ items: BlogPostDto[] }>(`/blog${qs}`, { method: 'GET' });
  return res.ok && Array.isArray(res.data?.items) ? res.data.items : [];
}

export async function fetchBlogPostBySlug(slug: string) {
  return requestJson<{ post: BlogPostDto }>(`/blog/${encodeURIComponent(slug)}`, { method: 'GET' });
}

export async function fetchAdminBlogPosts(): Promise<BlogPostDto[]> {
  const res = await requestJson<{ items: BlogPostDto[] }>('/admin/blog', { method: 'GET' });
  return res.ok && Array.isArray(res.data?.items) ? res.data.items : [];
}

export async function upsertAdminBlogPost(body: UpsertBlogPostInput) {
  return requestJson<{ slug: string }>('/admin/blog', { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteAdminBlogPost(slug: string) {
  return requestJson(`/admin/blog/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}
