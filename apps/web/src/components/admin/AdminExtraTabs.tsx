'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LessonSessionType } from '@codetoscale/contracts';
import {
  deleteAdminBlogPost,
  deleteAdminLessonSession,
  fetchAdminBlogPosts,
  fetchAdminUserProfile,
  fetchLessonSessions,
  upsertAdminBlogPost,
  upsertAdminLessonSession,
} from '@/lib/apiClient';
import RichMarkdownEditor from '@/components/admin/RichMarkdownEditor';

interface ToastFn {
  (toast: { text: string; isError?: boolean }): void;
}

/* ==================== 1. LESSON SESSIONS MANAGER ==================== */
export function AdminLessonSessionsManager({
  lessonSlug,
  lessonTitle,
  onClose,
  onToast,
}: {
  lessonSlug: string;
  lessonTitle: string;
  onClose: () => void;
  onToast: ToastFn;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    sessionOrder: 1,
    title: '',
    sessionType: 'reading' as LessonSessionType,
    durationMinutes: 10,
    videoUrl: '',
    contentMd: '',
    takeawaysText: '',
  });

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['admin', 'lesson-sessions', lessonSlug],
    queryFn: () => fetchLessonSessions(lessonSlug),
  });

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    const keyTakeaways = form.takeawaysText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await upsertAdminLessonSession(lessonSlug, {
      sessionOrder: Number(form.sessionOrder),
      title: form.title,
      sessionType: form.sessionType,
      durationMinutes: Number(form.durationMinutes),
      videoUrl: form.videoUrl,
      contentMd: form.contentMd,
      keyTakeaways,
    });
    if (!res.ok) {
      onToast({ text: `Error saving session: ${res.error}`, isError: true });
      return;
    }
    onToast({ text: `Added session "${form.title}" to lesson "${lessonSlug}" in PostgreSQL.` });
    setForm({
      sessionOrder: sessions.length + 2,
      title: '',
      sessionType: 'reading',
      durationMinutes: 10,
      videoUrl: '',
      contentMd: '',
      takeawaysText: '',
    });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'lesson-sessions', lessonSlug] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  }

  return (
    <section className="ak-card" style={{ borderColor: 'var(--ak-primary)', borderWidth: 1.5 }}>
      <div className="ak-card__header">
        <div>
          <h2 className="ak-card__title">Lesson Sessions · {lessonTitle}</h2>
          <p className="ak-card__subtitle">
            Manage ordered chapters, videos, labs &amp; takeaways for <code>{lessonSlug}</code> in PostgreSQL
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a href={`/learn/${encodeURIComponent(lessonSlug)}/`} target="_blank" rel="noreferrer" className="ak-btn ak-btn--sm" style={{ background: 'var(--ak-primary-soft)', color: 'var(--ak-primary)' }}>
            View Live Lesson ↗
          </a>
          <button type="button" className="ak-btn ak-btn--danger-outline" onClick={onClose}>
            Close Sessions
          </button>
        </div>
      </div>

      <div className="ak-grid-crud">
        <form onSubmit={handleSaveSession} className="ak-form">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="ak-field">
              <label htmlFor="sess-order">Order #</label>
              <input
                id="sess-order"
                className="ak-input"
                type="number"
                min={1}
                max={100}
                required
                value={form.sessionOrder}
                onChange={(e) => setForm({ ...form, sessionOrder: Number(e.target.value) })}
              />
            </div>
            <div className="ak-field">
              <label htmlFor="sess-type">Type</label>
              <select
                id="sess-type"
                className="ak-input"
                value={form.sessionType}
                onChange={(e) => setForm({ ...form, sessionType: e.target.value as LessonSessionType })}
              >
                <option value="video">Video</option>
                <option value="reading">Reading</option>
                <option value="lab">Hands-on Lab</option>
                <option value="quiz">Quiz / Review</option>
              </select>
            </div>
          </div>

          <div className="ak-field">
            <label htmlFor="sess-title">Session Title</label>
            <input
              id="sess-title"
              className="ak-input"
              required
              placeholder="e.g. Session 3: Active Health Checks & Failover"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 10 }}>
            <div className="ak-field">
              <label htmlFor="sess-dur">Minutes</label>
              <input
                id="sess-dur"
                className="ak-input"
                type="number"
                min={1}
                max={240}
                required
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              />
            </div>
            <div className="ak-field">
              <label htmlFor="sess-vid">Video URL (optional)</label>
              <input
                id="sess-vid"
                className="ak-input"
                placeholder="https://youtube.com/..."
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              />
            </div>
          </div>

          <div className="ak-field">
            <label htmlFor="sess-content">Session Summary / Content</label>
            <textarea
              id="sess-content"
              className="ak-input"
              rows={3}
              placeholder="Explain what the learner will practice in this session..."
              value={form.contentMd}
              onChange={(e) => setForm({ ...form, contentMd: e.target.value })}
            />
          </div>

          <div className="ak-field">
            <label htmlFor="sess-takeaways">Key Takeaways (one per line)</label>
            <textarea
              id="sess-takeaways"
              className="ak-input"
              rows={2}
              placeholder="Identify bottlenecks&#10;Configure multi-AZ replicas"
              value={form.takeawaysText}
              onChange={(e) => setForm({ ...form, takeawaysText: e.target.value })}
            />
          </div>

          <button type="submit" className="ak-btn ak-btn--coral" style={{ width: '100%' }}>
            + Add Session to Lesson
          </button>
        </form>

        <div>
          <h3 style={{ margin: '0 0 12px', fontSize: 14.5 }}>
            Existing Sessions ({sessions.length})
          </h3>
          {isLoading ? (
            <p style={{ color: 'var(--ak-muted)' }}>Loading sessions...</p>
          ) : sessions.length === 0 ? (
            <p style={{ color: 'var(--ak-muted)' }}>
              No sessions added for this lesson yet. Use the form on the left to add Session 1.
            </p>
          ) : (
            <div className="ak-table-wrap">
              <table className="ak-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Duration</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.sessionOrder}</strong></td>
                      <td>
                        <strong>{s.title}</strong>
                        {s.contentMd && (
                          <div style={{ fontSize: 11.5, color: 'var(--ak-muted)' }}>
                            {s.contentMd.slice(0, 90)}{s.contentMd.length > 90 ? '...' : ''}
                          </div>
                        )}
                      </td>
                      <td><span className="ak-status-pill ak-status-pill--admin">{s.sessionType}</span></td>
                      <td>{s.durationMinutes} min</td>
                      <td>
                        <button
                          type="button"
                          className="ak-btn ak-btn--danger-outline"
                          onClick={async () => {
                            await deleteAdminLessonSession(lessonSlug, s.id);
                            onToast({ text: `Deleted session "${s.title}".` });
                            await queryClient.invalidateQueries({ queryKey: ['admin', 'lesson-sessions', lessonSlug] });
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
          )}
        </div>
      </div>
    </section>
  );
}

/* ==================== 2. BLOG & FEATURED NEWS TAB ==================== */
export function AdminBlogTab({
  searchQuery,
  onToast,
  onRefresh,
}: {
  searchQuery: string;
  onToast: ToastFn;
  onRefresh: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    slug: '',
    title: '',
    excerpt: '',
    contentMd: '',
    category: 'System Design',
    coverGradient: 'linear-gradient(135deg, #4d44b5, #6c63e0)',
    authorName: 'Code to Scale Admin',
    authorUsername: 'admin',
    readTime: '6 min read',
    isFeatured: true,
    status: 'published' as 'published' | 'draft',
  });

  const { data: posts = [] } = useQuery({
    queryKey: ['admin', 'blog'],
    queryFn: fetchAdminBlogPosts,
  });

  const q = searchQuery.trim().toLowerCase();
  const filtered = posts.filter(
    (p) => !q || p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
  );

  async function handleSavePost(e: React.FormEvent) {
    e.preventDefault();
    const res = await upsertAdminBlogPost(form);
    if (!res.ok) {
      onToast({ text: `Error saving article: ${res.error}`, isError: true });
      return;
    }
    onToast({ text: `Published article "${form.slug}" to PostgreSQL.` });
    setForm({
      slug: '',
      title: '',
      excerpt: '',
      contentMd: '',
      category: 'System Design',
      coverGradient: 'linear-gradient(135deg, #4d44b5, #6c63e0)',
      authorName: 'Code to Scale Admin',
      authorUsername: 'admin',
      readTime: '6 min read',
      isFeatured: true,
      status: 'published',
    });
    await onRefresh();
  }

  return (
    <div className="ak-grid-crud">
      <section className="ak-card">
        <div className="ak-card__header">
          <h2 className="ak-card__title">Create / Update Blog Post</h2>
        </div>
        <form onSubmit={handleSavePost} className="ak-form">
          <div className="ak-field">
            <label htmlFor="blog-slug">Slug</label>
            <input
              id="blog-slug"
              className="ak-input"
              required
              placeholder="e.g. kafka-exactly-once-patterns"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
          </div>
          <div className="ak-field">
            <label htmlFor="blog-title">Article Title</label>
            <input
              id="blog-title"
              className="ak-input"
              required
              placeholder="Exactly-Once Delivery Patterns with Kafka & PostgreSQL"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="ak-field">
              <label htmlFor="blog-cat">Category</label>
              <select
                id="blog-cat"
                className="ak-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="System Design">System Design</option>
                <option value="Architecture">Architecture</option>
                <option value="AI Engineering">AI Engineering</option>
                <option value="Release News">Release News</option>
              </select>
            </div>
            <div className="ak-field">
              <label htmlFor="blog-status">Status</label>
              <select
                id="blog-status"
                className="ak-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'published' | 'draft' })}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>
          <div className="ak-field">
            <label htmlFor="blog-excerpt">Excerpt (min 10 chars)</label>
            <textarea
              id="blog-excerpt"
              className="ak-input"
              required
              rows={2}
              placeholder="Short summary shown on Home featured news & Blog cards..."
              value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            />
          </div>
          <RichMarkdownEditor
            id="blog-content"
            label="Article Content (Markdown + Code Blocks + Live Preview)"
            value={form.contentMd}
            onChange={(next) => setForm({ ...form, contentMd: next })}
            placeholder="## Architecture Overview&#10;&#10;Write your full engineering breakdown here..."
            minHeight={200}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
            />
            ★ Feature on Home Page &amp; Blog Spotlight
          </label>
          <button type="submit" className="ak-btn ak-btn--primary" style={{ width: '100%' }}>
            Publish / Save Article to PostgreSQL
          </button>
        </form>
      </section>

      <section className="ak-card">
        <div className="ak-card__header">
          <div>
            <h2 className="ak-card__title">Blog &amp; News Articles ({filtered.length})</h2>
            <p className="ak-card__subtitle">Featured articles automatically appear on Home `/` and `/blog/`</p>
          </div>
          <a href="/blog/" target="_blank" rel="noreferrer" className="ak-btn ak-btn--coral ak-btn--sm">
            Open Public Blog ↗
          </a>
        </div>
        <div className="ak-table-wrap">
          <table className="ak-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Featured</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.slug}>
                  <td>
                    <strong>{p.title}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--ak-muted)' }}>
                      <a href={`/blog/?post=${encodeURIComponent(p.slug)}`} target="_blank" rel="noreferrer" className="ak-id-link">
                        /blog/?post={p.slug} ↗
                      </a>
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td>{p.isFeatured ? '★ Featured' : 'Standard'}</td>
                  <td>
                    <span className={`ak-status-pill ${p.status === 'published' ? 'ak-status-pill--live' : 'ak-status-pill--planned'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="ak-btn ak-btn--danger-outline"
                      onClick={async () => {
                        await deleteAdminBlogPost(p.slug);
                        onToast({ text: `Deleted article "${p.slug}" from PostgreSQL.` });
                        await onRefresh();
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
  );
}

/* ==================== 3. ADMIN USER PROFILE INSPECTOR ==================== */
export function AdminUserProfilePanel({
  userId,
  onClose,
}: {
  userId: string;
  onClose: () => void;
}) {
  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'user-profile', userId],
    queryFn: () => fetchAdminUserProfile(userId),
    enabled: Boolean(userId),
  });

  const profile = res?.ok ? res.data?.profile : undefined;

  return (
    <section className="ak-card" style={{ borderColor: 'var(--ak-primary)', borderWidth: 1.5 }}>
      <div className="ak-card__header">
        <div>
          <h2 className="ak-card__title">Admin User Profile Inspector</h2>
          <p className="ak-card__subtitle">Live PostgreSQL profile, RBAC role &amp; learning progress</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {profile && (
            <a
              href={`/profile/?u=${encodeURIComponent(profile.username)}`}
              target="_blank"
              rel="noreferrer"
              className="ak-btn ak-btn--primary ak-btn--sm"
            >
              Open Public Profile ↗
            </a>
          )}
          <button type="button" className="ak-btn ak-btn--danger-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {isLoading ? (
        <p style={{ color: 'var(--ak-muted)' }}>Loading user profile from PostgreSQL...</p>
      ) : !profile ? (
        <p style={{ color: 'var(--ak-danger)' }}>Could not load user profile.</p>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              className="ak-cell-badge"
              style={{ width: 56, height: 56, fontSize: 20, background: 'linear-gradient(135deg, #4d44b5, #fb7d5b)' }}
            >
              {profile.fullName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <strong style={{ fontSize: 18 }}>{profile.fullName}</strong>{' '}
              <span className="ak-status-pill ak-status-pill--admin">{profile.role}</span>{' '}
              <span className={`ak-status-pill ${profile.isPublic ? 'ak-status-pill--live' : 'ak-status-pill--planned'}`}>
                {profile.isPublic ? 'PUBLIC' : 'PRIVATE'}
              </span>
              <div style={{ fontSize: 12.5, color: 'var(--ak-muted)', marginTop: 2 }}>
                @{profile.username} · {profile.email} {profile.location ? `· ${profile.location}` : ''}
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>{profile.headline}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--ak-surface-alt)', border: '1px solid var(--ak-border)' }}>
              <small style={{ color: 'var(--ak-muted)' }}>Completed Lessons</small>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--ak-primary)' }}>
                {profile.stats?.completedLessons ?? 0}
              </div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--ak-surface-alt)', border: '1px solid var(--ak-border)' }}>
              <small style={{ color: 'var(--ak-muted)' }}>Solved Labs</small>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#fb7d5b' }}>
                {profile.stats?.solvedLabs ?? 0}
              </div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--ak-surface-alt)', border: '1px solid var(--ak-border)' }}>
              <small style={{ color: 'var(--ak-muted)' }}>AI Interviews</small>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#1eba62' }}>
                {profile.stats?.interviewCalls ?? 0}
              </div>
            </div>
          </div>

          {profile.bio && <p style={{ margin: 0, color: 'var(--ak-body)' }}>{profile.bio}</p>}

          {profile.skills.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {profile.skills.map((s) => (
                <span key={s} className="ak-status-pill ak-status-pill--admin">{s}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
