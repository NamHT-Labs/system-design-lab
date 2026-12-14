'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/providers/AuthProvider';
import { readStorage, writeStorage } from '@/lib/storage';
import {
  deleteAdminCourse,
  deleteAdminJob,
  deleteAdminLesson,
  fetchAdminOverview,
  fetchAdminUsers,
  fetchDynamicCourses,
  fetchDynamicInterviewJobs,
  fetchDynamicLessons,
  updateAdminUserRole,
  upsertAdminCourse,
  upsertAdminJob,
  upsertAdminLesson,
} from '@/lib/apiClient';
import {
  CurriculumSplineChart,
  PlatformOverviewChart,
  ReleaseCalendarCard,
} from '@/components/admin/AdminDashboardWidgets';
import {
  AdminBlogTab,
  AdminUserProfilePanel,
} from '@/components/admin/AdminExtraTabs';
import AdminLessonStudio from '@/components/admin/AdminLessonStudio';

type AdminTab = 'overview' | 'courses' | 'lessons' | 'blog' | 'jobs' | 'users';

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Dashboard',
  courses: 'Courses Management',
  lessons: 'Lessons & Sessions',
  blog: 'Blog & Featured News',
  jobs: 'Interview Jobs',
  users: 'Users & Profiles',
};

const AVATAR_COLORS = ['#4d44b5', '#fb7d5b', '#fcc43e', '#303972', '#3ac977', '#00ada3'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return 'AD';
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export default function AdminPortal() {
  const { user, loading, isAdmin, logout } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lessonPage, setLessonPage] = useState(1);
  const [selectedUserProfileId, setSelectedUserProfileId] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    readStorage('sd-theme', 'light') === 'dark' ? 'dark' : 'light'
  );

  // Create / Update form states
  const [courseForm, setCourseForm] = useState({
    id: '',
    title: '',
    shortTitle: '',
    tagline: '',
    status: 'planned' as 'live' | 'planned',
    level: 'Intermediate',
  });
  const [lessonForm, setLessonForm] = useState({
    slug: '',
    moduleIndex: 0,
    title: '',
    subtitle: '',
    difficulty: 'Intermediate',
    duration: '12 min',
  });
  const [jobForm, setJobForm] = useState({
    id: '',
    title: '',
    company: '',
    location: 'Remote',
    level: 'Senior',
    jdText: '',
  });

  const { data: overviewRes, isFetching: fetchingOverview } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminOverview,
    enabled: isAdmin,
  });

  const { data: courses = [] } = useQuery({
    queryKey: ['admin', 'courses'],
    queryFn: async () => (await fetchDynamicCourses()) ?? [],
    enabled: isAdmin,
  });

  const { data: lessons = [] } = useQuery({
    queryKey: ['admin', 'lessons'],
    queryFn: async () => (await fetchDynamicLessons()) ?? [],
    enabled: isAdmin,
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ['admin', 'jobs'],
    queryFn: async () => (await fetchDynamicInterviewJobs()) ?? [],
    enabled: isAdmin,
  });

  const { data: usersRes } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: fetchAdminUsers,
    enabled: isAdmin,
  });

  const overview = overviewRes?.data;
  const counts = overview?.counts ?? {
    courses: courses.length,
    modules: 20,
    lessons: lessons.length,
    caseStudies: 6,
    labChallenges: 20,
    interviewJobs: jobs.length,
    users: usersRes?.data?.total ?? 0,
  };
  const usersList = usersRes?.data?.items ?? [];
  const auditLogs = overview?.recentAuditLogs ?? [];

  const q = searchQuery.trim().toLowerCase();

  const filteredCourses = useMemo(
    () =>
      courses.filter(
        (c) =>
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q)
      ),
    [courses, q]
  );

  const filteredLessons = useMemo(
    () =>
      lessons.filter(
        (l) =>
          !q ||
          l.title.toLowerCase().includes(q) ||
          l.slug.toLowerCase().includes(q) ||
          `m${l.moduleIndex}`.includes(q)
      ),
    [lessons, q]
  );

  const filteredJobs = useMemo(
    () =>
      jobs.filter(
        (j) =>
          !q ||
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          j.id.toLowerCase().includes(q)
      ),
    [jobs, q]
  );

  const filteredUsers = useMemo(
    () =>
      usersList.filter(
        (u) =>
          !q ||
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
      ),
    [usersList, q]
  );

  const LESSONS_PER_PAGE = 6;
  const totalLessonPages = Math.max(1, Math.ceil(filteredLessons.length / LESSONS_PER_PAGE));
  const safeLessonPage = Math.min(lessonPage, totalLessonPages);
  const paginatedLessons = filteredLessons.slice(
    (safeLessonPage - 1) * LESSONS_PER_PAGE,
    safeLessonPage * LESSONS_PER_PAGE
  );

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    writeStorage('sd-theme', next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
  }

  async function refreshAll() {
    await queryClient.invalidateQueries({ queryKey: ['admin'] });
  }

  async function handleSaveCourse(e: React.FormEvent) {
    e.preventDefault();
    const res = await upsertAdminCourse({
      ...courseForm,
      statusLabel: courseForm.status === 'live' ? 'LIVE' : 'ROADMAP',
      accent: '#4d44b5',
      href: `/courses/${courseForm.id}/`,
      techStack: ['PostgreSQL', 'Fastify', 'Next.js'],
      capstone: 'Production capstone project',
    });
    setStatusToast(
      res.ok
        ? { text: `Saved course "${courseForm.id}" to PostgreSQL.` }
        : { text: `Error: ${res.error}`, isError: true }
    );
    if (res.ok) {
      setCourseForm({ id: '', title: '', shortTitle: '', tagline: '', status: 'planned', level: 'Intermediate' });
      await refreshAll();
    }
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    const res = await upsertAdminLesson({
      ...lessonForm,
      moduleIndex: Number(lessonForm.moduleIndex),
    });
    setStatusToast(
      res.ok
        ? { text: `Saved lesson "${lessonForm.slug}" to PostgreSQL.` }
        : { text: `Error: ${res.error}`, isError: true }
    );
    if (res.ok) {
      setLessonForm({ slug: '', moduleIndex: 0, title: '', subtitle: '', difficulty: 'Intermediate', duration: '12 min' });
      await refreshAll();
    }
  }

  async function handleSaveJob(e: React.FormEvent) {
    e.preventDefault();
    const res = await upsertAdminJob({ ...jobForm, tags: ['Backend', 'System Design'] });
    setStatusToast(
      res.ok
        ? { text: `Saved interview job "${jobForm.id}" to PostgreSQL.` }
        : { text: `Error: ${res.error}`, isError: true }
    );
    if (res.ok) {
      setJobForm({ id: '', title: '', company: '', location: 'Remote', level: 'Senior', jdText: '' });
      await refreshAll();
    }
  }

  if (loading) {
    return (
      <div className="ak-admin">
        <div className="ak-gate-wrap">
          <div className="ak-gate-card">
            <div className="ak-sidebar__logo-mark" style={{ margin: '0 auto 16px' }}>C</div>
            <h1 style={{ margin: '0 0 8px', fontSize: 22 }}>Checking Admin Session...</h1>
            <p style={{ margin: 0, color: 'var(--ak-muted)' }}>
              Verifying HttpOnly session against Fastify API &amp; PostgreSQL.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="ak-admin">
        <div className="ak-gate-wrap">
          <div className="ak-gate-card">
            <div className="ak-sidebar__logo-mark" style={{ margin: '0 auto 16px' }}>C</div>
            <span className="ak-status-pill ak-status-pill--admin">ADMIN RBAC REQUIRED</span>
            <h1 style={{ margin: '14px 0 8px', fontSize: 24, fontWeight: 700 }}>
              Code to Scale Admin Portal
            </h1>
            <p style={{ margin: '0 0 22px', color: 'var(--ak-muted)' }}>
              Sign in with an Administrator account to manage PostgreSQL courses, lessons, interview jobs, and user roles.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <a href="/login/" className="ak-btn ak-btn--primary">
                Sign In as Admin →
              </a>
              <a href="/" className="ak-btn" style={{ background: 'var(--ak-primary-soft)', color: 'var(--ak-primary)' }}>
                ← Back to Public Site
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; badge?: number; icon: React.ReactNode }> = [
    {
      id: 'overview',
      label: 'Dashboard',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </svg>
      ),
    },
    {
      id: 'courses',
      label: 'Courses',
      badge: courses.length,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      ),
    },
    {
      id: 'lessons',
      label: 'Lessons & Sessions',
      badge: lessons.length,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      ),
    },
    {
      id: 'blog',
      label: 'Blog & News',
      badge: (counts as Record<string, number>).blogPosts ?? 4,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      ),
    },
    {
      id: 'jobs',
      label: 'Interview Jobs',
      badge: jobs.length,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </svg>
      ),
    },
    {
      id: 'users',
      label: 'Users & RBAC',
      badge: usersRes?.data?.total ?? usersList.length,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
  ];

  return (
    <div className="ak-admin">
      <div className="ak-shell">
        <div
          className={`ak-backdrop ${sidebarOpen ? 'is-open' : ''}`}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />

        {/* ---------- Left Fixed Indigo Sidebar ---------- */}
        <aside className={`ak-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Admin Sidebar">
          <a href="/admin/" className="ak-sidebar__brand">
            <span className="ak-sidebar__logo-mark">C</span>
            <span className="ak-sidebar__brand-text">
              <strong>Code to Scale</strong>
              <small>Akademi Admin CMS</small>
            </span>
          </a>

          <nav className="ak-sidebar__nav">
            <div className="ak-sidebar__section-label">Main Menu</div>
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ak-nav-btn ${tab === item.id ? 'is-active' : ''}`}
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
              >
                <span className="ak-nav-btn__left">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined ? (
                  <span className="ak-nav-btn__badge">{item.badge}</span>
                ) : (
                  <span aria-hidden="true">›</span>
                )}
              </button>
            ))}

            <div className="ak-sidebar__section-label">Platform Apps</div>
            <a href="/" className="ak-nav-btn">
              <span className="ak-nav-btn__left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <span>Public Site</span>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
            <a href="/blog/" className="ak-nav-btn">
              <span className="ak-nav-btn__left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
                </svg>
                <span>Public Blog</span>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
            <a href="/courses/system-design/" className="ak-nav-btn">
              <span className="ak-nav-btn__left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
                <span>Studio</span>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
            <a href="/lab/" className="ak-nav-btn">
              <span className="ak-nav-btn__left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 3h6M10 3v6.5L4.5 19A2 2 0 0 0 6.2 22h11.6a2 2 0 0 0 1.7-3L14 9.5V3" />
                </svg>
                <span>Design Lab</span>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
            <a href="/interview/" className="ak-nav-btn">
              <span className="ak-nav-btn__left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
                </svg>
                <span>AI Interview</span>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
          </nav>

          <div className="ak-sidebar__footer">
            <strong>Code to Scale CMS</strong>
            <span>PostgreSQL · Fastify RBAC</span>
          </div>
        </aside>

        {/* ---------- Center Workspace ---------- */}
        <div className={`ak-main-wrap ${tab !== 'overview' ? 'ak-main-wrap--wide' : ''}`}>
          <header className="ak-topbar">
            <div className="ak-topbar__left">
              <button
                type="button"
                className="ak-grid-toggle"
                aria-label="Toggle navigation menu"
                onClick={() => setSidebarOpen((v) => !v)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="5" cy="5" r="2" /><circle cx="12" cy="5" r="2" /><circle cx="19" cy="5" r="2" />
                  <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
                  <circle cx="5" cy="19" r="2" /><circle cx="12" cy="19" r="2" /><circle cx="19" cy="19" r="2" />
                </svg>
              </button>
              <h1 className="ak-topbar__title">{TAB_TITLES[tab]}</h1>
            </div>

            <div className="ak-topbar__actions">
              <div className="ak-search-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  type="search"
                  placeholder="Search PostgreSQL..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setLessonPage(1);
                  }}
                />
              </div>

              <button
                type="button"
                className="ak-icon-btn"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label="Toggle theme"
                onClick={toggleTheme}
              >
                {theme === 'dark' ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="5" />
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="ak-icon-btn"
                title="Refresh PostgreSQL data"
                aria-label="Refresh data"
                onClick={() => void refreshAll()}
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ opacity: fetchingOverview ? 0.5 : 1 }}
                >
                  <polyline points="23 4 23 10 17 10" />
                  <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                </svg>
              </button>

              <button
                type="button"
                className="ak-icon-btn"
                title={`${auditLogs.length} recent audit logs`}
                aria-label="Audit notifications"
                onClick={() => setTab('overview')}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {auditLogs.length > 0 && <span className="ak-icon-btn__dot" />}
              </button>

              <button
                type="button"
                className="ak-avatar-btn"
                title={`Signed in as ${user?.email} — Click to Sign Out`}
                onClick={() => void logout()}
              >
                <span className="ak-avatar-circle">{getInitials(user?.fullName ?? 'Admin')}</span>
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          <main className="ak-content">
            {statusToast && (
              <div className={`ak-toast ${statusToast.isError ? 'ak-toast--error' : ''}`}>
                <span>{statusToast.text}</span>
                <button
                  type="button"
                  className="ak-btn ak-btn--sm"
                  style={{ background: 'transparent', color: 'var(--ak-muted)' }}
                  onClick={() => setStatusToast(null)}
                >
                  ✕
                </button>
              </div>
            )}

            {/* ==================== DASHBOARD OVERVIEW ==================== */}
            {tab === 'overview' && (
              <>
                {/* Signature Akademi 4-KPI White Strip */}
                <section className="ak-kpi-strip" aria-label="PostgreSQL KPI Summary">
                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--indigo">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                    </div>
                    <div className="ak-kpi-meta">
                      <small>Courses</small>
                      <strong>{counts.courses ?? 0}</strong>
                    </div>
                  </div>

                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--coral">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                      </svg>
                    </div>
                    <div className="ak-kpi-meta">
                      <small>Lessons</small>
                      <strong>{counts.lessons ?? 0}</strong>
                    </div>
                  </div>

                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--yellow">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M9 3h6M10 3v6.5L4.5 19A2 2 0 0 0 6.2 22h11.6a2 2 0 0 0 1.7-3L14 9.5V3" />
                      </svg>
                    </div>
                    <div className="ak-kpi-meta">
                      <small>Labs &amp; Cases</small>
                      <strong>{(counts.labChallenges ?? 0) + (counts.caseStudies ?? 0)}</strong>
                    </div>
                  </div>

                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--navy">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      </svg>
                    </div>
                    <div className="ak-kpi-meta">
                      <small>Users / Jobs</small>
                      <strong>
                        {counts.users ?? 0} / {counts.interviewJobs ?? 0}
                      </strong>
                    </div>
                  </div>
                </section>

                {/* Row 2: Two Side-by-Side Analytics Charts */}
                <div className="ak-grid-2">
                  <CurriculumSplineChart lessons={lessons} />
                  <PlatformOverviewChart counts={counts} />
                </div>

                {/* Row 3: Release Calendar + Courses Table */}
                <div className="ak-grid-cal-table">
                  <ReleaseCalendarCard />
                  <section className="ak-card">
                    <div className="ak-card__header">
                      <div>
                        <h2 className="ak-card__title">Academy Courses</h2>
                        <p className="ak-card__subtitle">Live PostgreSQL tracks ({filteredCourses.length})</p>
                      </div>
                      <button type="button" className="ak-btn ak-btn--primary ak-btn--sm" onClick={() => setTab('courses')}>
                        + Manage Courses
                      </button>
                    </div>
                    <div className="ak-table-wrap">
                      <table className="ak-table">
                        <thead>
                          <tr>
                            <th>Track</th>
                            <th>Slug</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCourses.map((c) => (
                            <tr key={c.id}>
                              <td><strong>{c.shortTitle || c.title}</strong></td>
                              <td><span className="ak-id-link">{c.id}</span></td>
                              <td>
                                <span
                                  className={`ak-status-pill ${
                                    c.status === 'live' ? 'ak-status-pill--live' : 'ak-status-pill--planned'
                                  }`}
                                >
                                  {c.status}
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="ak-btn ak-btn--danger-outline"
                                  onClick={async () => {
                                    await deleteAdminCourse(c.id);
                                    setStatusToast({ text: `Deleted course "${c.id}" from PostgreSQL.` });
                                    await refreshAll();
                                  }}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>

                {/* Row 4: Full-Width Paginated Lessons Table */}
                <section className="ak-card">
                  <div className="ak-card__header">
                    <div>
                      <h2 className="ak-card__title">Curriculum Lessons in PostgreSQL</h2>
                      <p className="ak-card__subtitle">
                        Real-time catalog synced from Fastify API ({filteredLessons.length} matching records)
                      </p>
                    </div>
                    <button type="button" className="ak-btn ak-btn--coral ak-btn--sm" onClick={() => setTab('lessons')}>
                      + Add Lesson
                    </button>
                  </div>
                  <div className="ak-table-wrap">
                    <table className="ak-table">
                      <thead>
                        <tr>
                          <th>Lesson Title</th>
                          <th>Slug ID</th>
                          <th>Module</th>
                          <th>Difficulty</th>
                          <th>Duration</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedLessons.map((l, idx) => (
                          <tr key={l.slug}>
                            <td>
                              <div className="ak-cell-user">
                                <span
                                  className="ak-cell-badge"
                                  style={{ background: AVATAR_COLORS[(l.moduleIndex + idx) % AVATAR_COLORS.length] }}
                                >
                                  M{l.moduleIndex}
                                </span>
                                <strong>{l.title}</strong>
                              </div>
                            </td>
                            <td><span className="ak-id-link">{l.slug}</span></td>
                            <td>
                              <div className="ak-cell-user">
                                <span className="ak-cell-badge" style={{ width: 28, height: 28, fontSize: 11, background: '#fb7d5b' }}>
                                  {l.moduleIndex}
                                </span>
                                <span>Module {l.moduleIndex}</span>
                              </div>
                            </td>
                            <td><strong>{l.difficulty || 'Intermediate'}</strong></td>
                            <td>{l.duration || '12 min'}</td>
                            <td>
                              <button
                                type="button"
                                className="ak-btn ak-btn--danger-outline"
                                onClick={async () => {
                                  await deleteAdminLesson(l.slug);
                                  setStatusToast({ text: `Deleted lesson "${l.slug}" from PostgreSQL.` });
                                  await refreshAll();
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="ak-pagination">
                    <span>
                      Showing {(safeLessonPage - 1) * LESSONS_PER_PAGE + 1} to{' '}
                      {Math.min(safeLessonPage * LESSONS_PER_PAGE, filteredLessons.length)} of{' '}
                      {filteredLessons.length} entries
                    </span>
                    <div className="ak-page-btns">
                      <button
                        type="button"
                        className="ak-page-btn"
                        disabled={safeLessonPage <= 1}
                        onClick={() => setLessonPage((p) => Math.max(1, p - 1))}
                      >
                        ‹
                      </button>
                      {[safeLessonPage - 1, safeLessonPage, safeLessonPage + 1]
                        .filter((p) => p >= 1 && p <= totalLessonPages)
                        .map((p) => (
                          <button
                            key={p}
                            type="button"
                            className={`ak-page-btn ${p === safeLessonPage ? 'is-active' : ''}`}
                            onClick={() => setLessonPage(p)}
                          >
                            {p}
                          </button>
                        ))}
                      <button
                        type="button"
                        className="ak-page-btn"
                        disabled={safeLessonPage >= totalLessonPages}
                        onClick={() => setLessonPage((p) => Math.min(totalLessonPages, p + 1))}
                      >
                        ›
                      </button>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* ==================== COURSES CRUD TAB ==================== */}
            {tab === 'courses' && (
              <div className="ak-grid-crud">
                <section className="ak-card">
                  <div className="ak-card__header">
                    <h2 className="ak-card__title">Create / Update Course</h2>
                  </div>
                  <form onSubmit={handleSaveCourse} className="ak-form">
                    <div className="ak-field">
                      <label htmlFor="course-id">Slug ID</label>
                      <input
                        id="course-id"
                        className="ak-input"
                        required
                        placeholder="e.g. go-microservices"
                        value={courseForm.id}
                        onChange={(e) => setCourseForm({ ...courseForm, id: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="course-title">Full Title</label>
                      <input
                        id="course-title"
                        className="ak-input"
                        required
                        placeholder="Go High-Concurrency Microservices"
                        value={courseForm.title}
                        onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="course-short">Short Title</label>
                      <input
                        id="course-short"
                        className="ak-input"
                        required
                        placeholder="Go Microservices"
                        value={courseForm.shortTitle}
                        onChange={(e) => setCourseForm({ ...courseForm, shortTitle: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="course-tagline">Tagline</label>
                      <textarea
                        id="course-tagline"
                        className="ak-input"
                        required
                        rows={3}
                        placeholder="Production gRPC, concurrency patterns, and observability."
                        value={courseForm.tagline}
                        onChange={(e) => setCourseForm({ ...courseForm, tagline: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="course-status">Status</label>
                      <select
                        id="course-status"
                        className="ak-input"
                        value={courseForm.status}
                        onChange={(e) => setCourseForm({ ...courseForm, status: e.target.value as 'live' | 'planned' })}
                      >
                        <option value="live">Live</option>
                        <option value="planned">Planned</option>
                      </select>
                    </div>
                    <button type="submit" className="ak-btn ak-btn--primary" style={{ width: '100%' }}>
                      Save Course to PostgreSQL
                    </button>
                  </form>
                </section>

                <section className="ak-card">
                  <div className="ak-card__header">
                    <h2 className="ak-card__title">Courses in PostgreSQL ({filteredCourses.length})</h2>
                  </div>
                  <div className="ak-table-wrap">
                    <table className="ak-table">
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th>Slug</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCourses.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.title}</strong>
                              <div style={{ fontSize: 11.5, color: 'var(--ak-muted)' }}>{c.tagline}</div>
                            </td>
                            <td><span className="ak-id-link">{c.id}</span></td>
                            <td>
                              <span
                                className={`ak-status-pill ${
                                  c.status === 'live' ? 'ak-status-pill--live' : 'ak-status-pill--planned'
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="ak-btn ak-btn--danger-outline"
                                onClick={async () => {
                                  await deleteAdminCourse(c.id);
                                  setStatusToast({ text: `Deleted course "${c.id}" from PostgreSQL.` });
                                  await refreshAll();
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* ==================== LESSONS & SESSIONS STUDIO TAB ==================== */}
            {tab === 'lessons' && (
              <AdminLessonStudio
                lessons={lessons}
                searchQuery={searchQuery}
                onToast={setStatusToast}
                onRefresh={refreshAll}
              />
            )}

            {/* ==================== BLOG & FEATURED NEWS TAB ==================== */}
            {tab === 'blog' && (
              <AdminBlogTab searchQuery={searchQuery} onToast={setStatusToast} onRefresh={refreshAll} />
            )}

            {/* ==================== INTERVIEW JOBS CRUD TAB ==================== */}
            {tab === 'jobs' && (
              <div className="ak-grid-crud">
                <section className="ak-card">
                  <div className="ak-card__header">
                    <h2 className="ak-card__title">Create / Update Interview Job</h2>
                  </div>
                  <form onSubmit={handleSaveJob} className="ak-form">
                    <div className="ak-field">
                      <label htmlFor="job-id">Job ID</label>
                      <input
                        id="job-id"
                        className="ak-input"
                        required
                        placeholder="JOB-BE-009"
                        value={jobForm.id}
                        onChange={(e) => setJobForm({ ...jobForm, id: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="job-title">Role Title</label>
                      <input
                        id="job-title"
                        className="ak-input"
                        required
                        placeholder="Staff Backend Engineer"
                        value={jobForm.title}
                        onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="job-company">Company</label>
                      <input
                        id="job-company"
                        className="ak-input"
                        required
                        placeholder="FinScale Payments"
                        value={jobForm.company}
                        onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
                      />
                    </div>
                    <div className="ak-field">
                      <label htmlFor="job-jd">Job Description</label>
                      <textarea
                        id="job-jd"
                        className="ak-input"
                        required
                        rows={4}
                        placeholder="Minimum 10 characters describing system design requirements..."
                        value={jobForm.jdText}
                        onChange={(e) => setJobForm({ ...jobForm, jdText: e.target.value })}
                      />
                    </div>
                    <button type="submit" className="ak-btn ak-btn--primary" style={{ width: '100%' }}>
                      Save Job to PostgreSQL
                    </button>
                  </form>
                </section>

                <section className="ak-card">
                  <div className="ak-card__header">
                    <h2 className="ak-card__title">Interview Jobs in PostgreSQL ({filteredJobs.length})</h2>
                  </div>
                  <div className="ak-table-wrap">
                    <table className="ak-table">
                      <thead>
                        <tr>
                          <th>Role</th>
                          <th>Job ID</th>
                          <th>Company</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredJobs.map((j) => (
                          <tr key={j.id}>
                            <td><strong>{j.title}</strong></td>
                            <td><span className="ak-id-link">{j.id}</span></td>
                            <td>{j.company}</td>
                            <td>
                              <button
                                type="button"
                                className="ak-btn ak-btn--danger-outline"
                                onClick={async () => {
                                  await deleteAdminJob(j.id);
                                  setStatusToast({ text: `Deleted job "${j.id}" from PostgreSQL.` });
                                  await refreshAll();
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* ==================== USERS & RBAC TAB ==================== */}
            {tab === 'users' && (
              <div style={{ display: 'grid', gap: 22 }}>
                {selectedUserProfileId && (
                  <AdminUserProfilePanel
                    userId={selectedUserProfileId}
                    onClose={() => setSelectedUserProfileId(null)}
                  />
                )}
                <section className="ak-card">
                  <div className="ak-card__header">
                    <div>
                      <h2 className="ak-card__title">Registered Users &amp; Profiles ({filteredUsers.length})</h2>
                      <p className="ak-card__subtitle">Inspect full learner profiles, public handles, and Fastify RBAC roles</p>
                    </div>
                  </div>
                  <div className="ak-table-wrap">
                    <table className="ak-table">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Email / Handle</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((u, idx) => (
                          <tr key={u.id}>
                            <td>
                              <div className="ak-cell-user">
                                <span
                                  className="ak-cell-badge"
                                  style={{ background: AVATAR_COLORS[idx % AVATAR_COLORS.length] }}
                                >
                                  {getInitials(u.fullName)}
                                </span>
                                <strong>{u.fullName}</strong>
                              </div>
                            </td>
                            <td>
                              <span className="ak-id-link">{u.email}</span>
                              {u.username && (
                                <div style={{ fontSize: 11.5, color: 'var(--ak-muted)' }}>
                                  <a href={`/profile/?u=${encodeURIComponent(u.username)}`} target="_blank" rel="noreferrer" style={{ color: 'var(--ak-primary)' }}>
                                    @{u.username} ↗
                                  </a>
                                </div>
                              )}
                            </td>
                            <td>
                              <span
                                className={`ak-status-pill ${
                                  u.role === 'admin' ? 'ak-status-pill--admin' : 'ak-status-pill--live'
                                }`}
                              >
                                {u.role}
                              </span>
                            </td>
                            <td>{u.isActive === false ? 'Suspended' : 'Active'}</td>
                            <td>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="ak-btn ak-btn--coral ak-btn--sm"
                                  onClick={() => setSelectedUserProfileId(u.id)}
                                >
                                  View Profile
                                </button>
                                <button
                                  type="button"
                                  className="ak-btn ak-btn--primary ak-btn--sm"
                                  onClick={async () => {
                                    const nextRole = u.role === 'admin' ? 'learner' : 'admin';
                                    await updateAdminUserRole(u.id, nextRole, u.isActive ?? true);
                                    setStatusToast({ text: `Updated ${u.email} role to ${nextRole}.` });
                                    await refreshAll();
                                  }}
                                >
                                  Switch to {u.role === 'admin' ? 'Learner' : 'Admin'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
          </main>

          <footer className="ak-footer">
            Code to Scale Admin CMS · Powered by <strong>PostgreSQL + Fastify + Next.js</strong>
          </footer>
        </div>

        {/* ---------- Right Summary Rail (Akademi #wallet-bar style, shown on Dashboard) ---------- */}
        {tab === 'overview' && (
        <aside className="ak-right-rail" aria-label="Admin Quick Summary Rail">
          <div>
            <div className="ak-rail-head">
              <div>
                <h3>Registered Users</h3>
                <small>You have {usersRes?.data?.total ?? usersList.length} Accounts</small>
              </div>
              <button
                type="button"
                className="ak-circle-add"
                title="Manage Users & RBAC"
                onClick={() => setTab('users')}
              >
                +
              </button>
            </div>
            <div className="ak-rail-list">
              {usersList.slice(0, 5).map((u, idx) => (
                <div key={u.id} className="ak-rail-row">
                  <div className="ak-rail-row__left">
                    <span
                      className="ak-cell-badge"
                      style={{ background: AVATAR_COLORS[idx % AVATAR_COLORS.length] }}
                    >
                      {getInitials(u.fullName)}
                    </span>
                    <div className="ak-rail-row__meta">
                      <strong>{u.fullName}</strong>
                      <small>{u.role.toUpperCase()} · {u.email}</small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ak-rail-mail"
                    title="View User RBAC"
                    onClick={() => setTab('users')}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                      <polyline points="22,6 12,13 2,6" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="ak-btn ak-btn--soft" onClick={() => setTab('users')}>
              View More
            </button>
          </div>

          <div>
            <div className="ak-rail-head">
              <div>
                <h3>Audit Activity</h3>
                <small>Recent PostgreSQL mutations</small>
              </div>
            </div>
            <div className="ak-rail-list">
              {auditLogs.length > 0 ? (
                auditLogs.slice(0, 5).map((log, idx) => (
                  <div key={log.id} className="ak-rail-row">
                    <div className="ak-rail-row__left">
                      <span
                        className="ak-cell-badge"
                        style={{
                          width: 32,
                          height: 32,
                          fontSize: 11,
                          background: AVATAR_COLORS[(idx + 1) % AVATAR_COLORS.length],
                        }}
                      >
                        {log.resourceType.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="ak-rail-row__meta">
                        <strong>{log.action}</strong>
                        <small>{log.resourceType} · {log.resourceId}</small>
                      </div>
                    </div>
                    <small style={{ fontSize: 10.5, color: 'var(--ak-muted)', flexShrink: 0 }}>
                      {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </small>
                  </div>
                ))
              ) : (
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ak-muted)' }}>
                  No admin mutations recorded yet. Create or update a course to see live audit trails here.
                </p>
              )}
            </div>
          </div>

          <div>
            <div className="ak-rail-head">
              <div>
                <h3>Academy Tracks</h3>
                <small>Active &amp; planned roadmap</small>
              </div>
            </div>
            <div className="ak-rail-list">
              {courses.slice(0, 3).map((c, idx) => (
                <div key={c.id} className="ak-track-card">
                  <div
                    className="ak-track-card__banner"
                    style={{
                      background:
                        idx === 0
                          ? 'linear-gradient(135deg, #4d44b5, #6c63e0)'
                          : idx === 1
                            ? 'linear-gradient(135deg, #fb7d5b, #ff9f7f)'
                            : 'linear-gradient(135deg, #303972, #4d44b5)',
                    }}
                  >
                    <span>{c.status.toUpperCase()}</span>
                    <span>{c.id}</span>
                  </div>
                  <div className="ak-track-card__body">
                    <strong>{c.shortTitle || c.title}</strong>
                    <small>{c.tagline}</small>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="ak-btn ak-btn--soft" onClick={() => setTab('courses')}>
              Manage Tracks
            </button>
          </div>
        </aside>
        )}
      </div>
    </div>
  );
}
