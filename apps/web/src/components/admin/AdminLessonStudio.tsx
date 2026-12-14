'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LessonSessionType, LessonSummaryDto } from '@codetoscale/contracts';
import {
  deleteAdminLesson,
  deleteAdminLessonSession,
  fetchDynamicLessonDetail,
  fetchLessonSessions,
  upsertAdminLesson,
  upsertAdminLessonSession,
} from '@/lib/apiClient';
import RichMarkdownEditor from '@/components/admin/RichMarkdownEditor';
import MarkdownRenderer, { CodeBlockCard } from '@/components/common/MarkdownRenderer';

interface CodeExampleItem {
  title: string;
  language: string;
  code: string;
}

interface ToastFn {
  (toast: { text: string; isError?: boolean }): void;
}

function extractDeepDiveContent(deepDive: unknown): {
  contentMd: string;
  codeExamples: CodeExampleItem[];
  legacySections: Array<{ heading?: string; body?: string; bullets?: string[] }>;
} {
  if (!deepDive || typeof deepDive !== 'object') {
    return { contentMd: '', codeExamples: [], legacySections: [] };
  }
  const dd = deepDive as Record<string, unknown>;
  const contentMd = typeof dd.contentMd === 'string' ? dd.contentMd : '';
  const codeExamples = Array.isArray(dd.codeExamples)
    ? (dd.codeExamples as CodeExampleItem[]).filter((c) => c && typeof c.code === 'string')
    : [];
  const legacySections = Array.isArray(dd.sections)
    ? (dd.sections as Array<{ heading?: string; body?: string; bullets?: string[] }>)
    : [];

  if (!contentMd && legacySections.length > 0) {
    const converted = legacySections
      .map((s) => {
        const parts: string[] = [];
        if (s.heading) parts.push(`## ${s.heading}`);
        if (s.body) parts.push(s.body);
        if (Array.isArray(s.bullets) && s.bullets.length > 0) {
          parts.push(s.bullets.map((b) => `- ${b}`).join('\n'));
        }
        return parts.join('\n\n');
      })
      .join('\n\n');
    return { contentMd: converted, codeExamples, legacySections };
  }

  return { contentMd, codeExamples, legacySections };
}

export default function AdminLessonStudio({
  lessons,
  searchQuery,
  onToast,
  onRefresh,
}: {
  lessons: LessonSummaryDto[];
  searchQuery: string;
  onToast: ToastFn;
  onRefresh: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [subTab, setSubTab] = useState<'detail' | 'edit' | 'sessions'>('detail');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  // Lesson Authoring Form State
  const [form, setForm] = useState({
    slug: '',
    moduleIndex: 0,
    title: '',
    subtitle: '',
    difficulty: 'Intermediate',
    duration: '12 min',
    learnGoalsText: '',
    contentMd: '',
  });
  const [codeExamples, setCodeExamples] = useState<CodeExampleItem[]>([]);

  // Session Authoring Form State
  const [sessionForm, setSessionForm] = useState({
    sessionOrder: 1,
    title: '',
    sessionType: 'reading' as LessonSessionType,
    durationMinutes: 10,
    videoUrl: '',
    contentMd: '',
    takeawaysText: '',
  });

  const { data: lessonDetail, isLoading: loadingDetail } = useQuery({
    queryKey: ['admin', 'lesson-detail', selectedSlug],
    queryFn: () => (selectedSlug ? fetchDynamicLessonDetail(selectedSlug) : null),
    enabled: Boolean(selectedSlug) && !isCreatingNew,
  });

  const { data: sessions = [], isLoading: loadingSessions } = useQuery({
    queryKey: ['admin', 'lesson-sessions', selectedSlug],
    queryFn: () => (selectedSlug ? fetchLessonSessions(selectedSlug) : Promise.resolve([])),
    enabled: Boolean(selectedSlug) && !isCreatingNew,
  });

  useEffect(() => {
    if (!lessonDetail || isCreatingNew) return;
    const dd = extractDeepDiveContent(lessonDetail.deepDive);
    setForm({
      slug: lessonDetail.slug,
      moduleIndex: lessonDetail.moduleIndex,
      title: lessonDetail.title,
      subtitle: lessonDetail.subtitle,
      difficulty: lessonDetail.difficulty || 'Intermediate',
      duration: lessonDetail.duration || '12 min',
      learnGoalsText: (lessonDetail.learnGoals ?? []).join('\n'),
      contentMd: dd.contentMd,
    });
    setCodeExamples(dd.codeExamples);
  }, [lessonDetail, isCreatingNew]);

  function openNewLesson() {
    setSelectedSlug(null);
    setIsCreatingNew(true);
    setSubTab('edit');
    setForm({
      slug: '',
      moduleIndex: 2,
      title: '',
      subtitle: '',
      difficulty: 'Intermediate',
      duration: '15 min',
      learnGoalsText: 'Understand core architecture trade-offs\nImplement production-safe failover',
      contentMd:
        '## Architecture Problem\n\nDescribe the real-world scaling bottleneck and why naive implementations fail.\n\n```typescript\n// Sample production pattern\nexport async function withIdempotency(key: string, fn: () => Promise<void>) {\n  // Check Redis/PostgreSQL key before executing\n}\n```\n\n> **Production Tip:** Always enforce bounded timeouts and graceful degradation.',
    });
    setCodeExamples([
      {
        title: 'PostgreSQL Idempotency Schema',
        language: 'sql',
        code: 'CREATE TABLE idempotency_keys (\n  key TEXT PRIMARY KEY,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);',
      },
    ]);
  }

  function openLesson(slug: string, initialTab: 'detail' | 'edit' | 'sessions' = 'detail') {
    setIsCreatingNew(false);
    setSelectedSlug(slug);
    setSubTab(initialTab);
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    const learnGoals = form.learnGoalsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const existingDeepDive =
      lessonDetail?.deepDive && typeof lessonDetail.deepDive === 'object'
        ? (lessonDetail.deepDive as Record<string, unknown>)
        : {};

    const res = await upsertAdminLesson({
      slug: form.slug.trim().toLowerCase(),
      moduleIndex: Number(form.moduleIndex),
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      difficulty: form.difficulty,
      duration: form.duration,
      learnGoals,
      deepDive: {
        ...existingDeepDive,
        contentMd: form.contentMd,
        codeExamples: codeExamples.filter((c) => c.code.trim()),
      },
    });

    if (!res.ok) {
      onToast({ text: `Error saving lesson: ${res.error}`, isError: true });
      return;
    }

    const savedSlug = form.slug.trim().toLowerCase();
    onToast({ text: `Saved lesson "${savedSlug}" with formatted content & code examples to PostgreSQL.` });
    setIsCreatingNew(false);
    setSelectedSlug(savedSlug);
    setSubTab('detail');
    await queryClient.invalidateQueries({ queryKey: ['admin', 'lesson-detail', savedSlug] });
    await onRefresh();
  }

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlug) return;
    const keyTakeaways = sessionForm.takeawaysText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await upsertAdminLessonSession(selectedSlug, {
      sessionOrder: Number(sessionForm.sessionOrder),
      title: sessionForm.title,
      sessionType: sessionForm.sessionType,
      durationMinutes: Number(sessionForm.durationMinutes),
      videoUrl: sessionForm.videoUrl,
      contentMd: sessionForm.contentMd,
      keyTakeaways,
    });
    if (!res.ok) {
      onToast({ text: `Error saving session: ${res.error}`, isError: true });
      return;
    }
    onToast({ text: `Added session "${sessionForm.title}" to "${selectedSlug}" in PostgreSQL.` });
    setSessionForm({
      sessionOrder: sessions.length + 2,
      title: '',
      sessionType: 'reading',
      durationMinutes: 10,
      videoUrl: '',
      contentMd: '',
      takeawaysText: '',
    });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'lesson-sessions', selectedSlug] });
    await onRefresh();
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredLessons = useMemo(
    () =>
      lessons.filter((l) => {
        if (moduleFilter !== 'all' && String(l.moduleIndex) !== moduleFilter) return false;
        if (!q) return true;
        return (
          l.title.toLowerCase().includes(q) ||
          l.slug.toLowerCase().includes(q) ||
          `m${l.moduleIndex}`.includes(q)
        );
      }),
    [lessons, moduleFilter, q]
  );

  const PER_PAGE = 12;
  const totalPages = Math.max(1, Math.ceil(filteredLessons.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredLessons.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  /* ==================== DETAIL / EDITOR / SESSIONS STUDIO VIEW ==================== */
  if (selectedSlug || isCreatingNew) {
    const activeTitle = isCreatingNew ? 'Create New Lesson' : lessonDetail?.title ?? selectedSlug ?? 'Lesson Studio';
    const stepsList = Array.isArray(lessonDetail?.steps)
      ? (lessonDetail.steps as Array<{ title?: string; explanation?: string; caption?: string }>)
      : [];
    const quizList = Array.isArray(lessonDetail?.quiz)
      ? (lessonDetail.quiz as Array<{ question?: string; q?: string; options?: string[]; answer?: number }>)
      : [];

    return (
      <div style={{ display: 'grid', gap: 20 }}>
        {/* Studio Header Bar */}
        <section className="ak-card" style={{ padding: '16px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ak-btn ak-btn--sm"
                style={{ background: 'var(--ak-primary-soft)', color: 'var(--ak-primary)' }}
                onClick={() => {
                  setSelectedSlug(null);
                  setIsCreatingNew(false);
                }}
              >
                ← Back to All Lessons
              </button>
              <div>
                <h2 className="ak-card__title" style={{ fontSize: 18 }}>
                  {activeTitle}
                </h2>
                {!isCreatingNew && lessonDetail && (
                  <p className="ak-card__subtitle">
                    Module {lessonDetail.moduleIndex} · {lessonDetail.difficulty} · {lessonDetail.duration} ·{' '}
                    <code>{lessonDetail.slug}</code>
                  </p>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {!isCreatingNew && (
                <div className="ak-pill-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={subTab === 'detail'}
                    className={`ak-pill-tab ${subTab === 'detail' ? 'is-active' : ''}`}
                    onClick={() => setSubTab('detail')}
                  >
                    Detail &amp; Preview
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={subTab === 'edit'}
                    className={`ak-pill-tab ${subTab === 'edit' ? 'is-active' : ''}`}
                    onClick={() => setSubTab('edit')}
                  >
                    Edit Content &amp; Code
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={subTab === 'sessions'}
                    className={`ak-pill-tab ${subTab === 'sessions' ? 'is-active' : ''}`}
                    onClick={() => setSubTab('sessions')}
                  >
                    Sessions ({sessions.length})
                  </button>
                </div>
              )}

              {!isCreatingNew && selectedSlug && (
                <a
                  href={`/learn/${encodeURIComponent(selectedSlug)}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="ak-btn ak-btn--coral ak-btn--sm"
                >
                  Open Public Lesson ↗
                </a>
              )}
            </div>
          </div>
        </section>

        {/* SUB-TAB 1: ADMIN LESSON DETAIL & PREVIEW */}
        {subTab === 'detail' && !isCreatingNew && (
          <div style={{ display: 'grid', gap: 20 }}>
            {loadingDetail ? (
              <section className="ak-card">Loading full lesson detail from PostgreSQL...</section>
            ) : !lessonDetail ? (
              <section className="ak-card">Lesson not found in PostgreSQL.</section>
            ) : (
              <>
                <section className="ak-kpi-strip">
                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--indigo">M{lessonDetail.moduleIndex}</div>
                    <div className="ak-kpi-meta">
                      <small>Module</small>
                      <strong>#{lessonDetail.moduleIndex}</strong>
                    </div>
                  </div>
                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--coral">{stepsList.length}</div>
                    <div className="ak-kpi-meta">
                      <small>Diagram Steps</small>
                      <strong>{stepsList.length}</strong>
                    </div>
                  </div>
                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--yellow">{quizList.length}</div>
                    <div className="ak-kpi-meta">
                      <small>Quiz Questions</small>
                      <strong>{quizList.length}</strong>
                    </div>
                  </div>
                  <div className="ak-kpi-item">
                    <div className="ak-kpi-icon ak-kpi-icon--navy">{sessions.length}</div>
                    <div className="ak-kpi-meta">
                      <small>Sessions</small>
                      <strong>{sessions.length}</strong>
                    </div>
                  </div>
                </section>

                <section className="ak-card">
                  <div className="ak-card__header">
                    <div>
                      <h3 className="ak-card__title">Lesson Overview &amp; Learning Goals</h3>
                      <p className="ak-card__subtitle">{lessonDetail.subtitle}</p>
                    </div>
                    <button type="button" className="ak-btn ak-btn--primary ak-btn--sm" onClick={() => setSubTab('edit')}>
                      ✎ Edit Content &amp; Code
                    </button>
                  </div>
                  {lessonDetail.learnGoals?.length ? (
                    <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
                      {lessonDetail.learnGoals.map((g, i) => (
                        <li key={i} style={{ fontSize: 13.5 }}>{g}</li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ color: 'var(--ak-muted)', margin: 0 }}>No learning goals configured yet.</p>
                  )}
                </section>

                <section className="ak-card">
                  <div className="ak-card__header">
                    <h3 className="ak-card__title">Formatted Lesson Content &amp; Code Examples</h3>
                  </div>
                  <MarkdownRenderer content={form.contentMd} />
                  {codeExamples.length > 0 && (
                    <div style={{ marginTop: 18 }}>
                      <h4 style={{ fontSize: 14.5, marginBottom: 8 }}>Attached Code Examples ({codeExamples.length})</h4>
                      {codeExamples.map((ex, idx) => (
                        <CodeBlockCard key={idx} title={ex.title} language={ex.language} code={ex.code} />
                      ))}
                    </div>
                  )}
                </section>

                {stepsList.length > 0 && (
                  <section className="ak-card">
                    <div className="ak-card__header">
                      <h3 className="ak-card__title">Interactive Diagram Steps ({stepsList.length})</h3>
                    </div>
                    <div style={{ display: 'grid', gap: 10 }}>
                      {stepsList.map((st, idx) => (
                        <div key={idx} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--ak-border)', background: 'var(--ak-surface-alt)' }}>
                          <strong>Step {idx + 1}: {st.title || `Phase ${idx + 1}`}</strong>
                          {(st.explanation || st.caption) && (
                            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ak-body)' }}>
                              {st.explanation || st.caption}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {quizList.length > 0 && (
                  <section className="ak-card">
                    <div className="ak-card__header">
                      <h3 className="ak-card__title">Practice Quiz ({quizList.length})</h3>
                    </div>
                    <div style={{ display: 'grid', gap: 10 }}>
                      {quizList.map((qz, idx) => (
                        <div key={idx} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--ak-border)' }}>
                          <strong>Q{idx + 1}: {qz.question || qz.q}</strong>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {/* SUB-TAB 2: RICH LESSON AUTHORING & CODE EXAMPLES EDITOR */}
        {subTab === 'edit' && (
          <section className="ak-card">
            <form onSubmit={handleSaveLesson} className="ak-form" style={{ gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
                <div className="ak-field">
                  <label htmlFor="ed-slug">Lesson Slug</label>
                  <input
                    id="ed-slug"
                    className="ak-input"
                    required
                    disabled={!isCreatingNew}
                    placeholder="e.g. distributed-locks"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  />
                </div>
                <div className="ak-field">
                  <label htmlFor="ed-mod">Module Index (0–19)</label>
                  <input
                    id="ed-mod"
                    className="ak-input"
                    type="number"
                    min={0}
                    max={19}
                    required
                    value={form.moduleIndex}
                    onChange={(e) => setForm({ ...form, moduleIndex: Number(e.target.value) })}
                  />
                </div>
                <div className="ak-field">
                  <label htmlFor="ed-diff">Difficulty</label>
                  <select
                    id="ed-diff"
                    className="ak-input"
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div className="ak-field">
                  <label htmlFor="ed-dur">Estimated Duration</label>
                  <input
                    id="ed-dur"
                    className="ak-input"
                    required
                    placeholder="15 min"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                <div className="ak-field">
                  <label htmlFor="ed-title">Lesson Title</label>
                  <input
                    id="ed-title"
                    className="ak-input"
                    required
                    placeholder="Distributed Locks & Fencing Tokens"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="ak-field">
                  <label htmlFor="ed-sub">Subtitle</label>
                  <input
                    id="ed-sub"
                    className="ak-input"
                    placeholder="Preventing split-brain writes with Redlock & ZooKeeper"
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  />
                </div>
              </div>

              <div className="ak-field">
                <label htmlFor="ed-goals">Learning Goals (one takeaway per line)</label>
                <textarea
                  id="ed-goals"
                  className="ak-input"
                  rows={3}
                  value={form.learnGoalsText}
                  onChange={(e) => setForm({ ...form, learnGoalsText: e.target.value })}
                  placeholder="Compare Redlock vs ZooKeeper leases&#10;Prevent stale writes using monotonic fencing tokens"
                />
              </div>

              <RichMarkdownEditor
                id="ed-content"
                label="Lesson Body & Formatting (Markdown + Code Blocks + Live Preview)"
                value={form.contentMd}
                onChange={(next) => setForm({ ...form, contentMd: next })}
                minHeight={260}
              />

              {/* Dedicated Code Examples Builder */}
              <div style={{ display: 'grid', gap: 12, padding: 16, borderRadius: 12, background: 'var(--ak-surface-alt)', border: '1px solid var(--ak-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong style={{ fontSize: 14 }}>Structured Code Examples ({codeExamples.length})</strong>
                    <div style={{ fontSize: 12, color: 'var(--ak-muted)' }}>
                      Attach copyable production code snippets (TypeScript, SQL, Go, Python, YAML)
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ak-btn ak-btn--primary ak-btn--sm"
                    onClick={() =>
                      setCodeExamples((prev) => [
                        ...prev,
                        { title: `Example #${prev.length + 1}`, language: 'typescript', code: '// Write code example here\n' },
                      ])
                    }
                  >
                    + Add Code Example
                  </button>
                </div>

                {codeExamples.map((ex, idx) => (
                  <div key={idx} style={{ padding: 14, borderRadius: 10, background: 'var(--ak-surface)', border: '1px solid var(--ak-border)', display: 'grid', gap: 10 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px auto', gap: 10, alignItems: 'center' }}>
                      <input
                        className="ak-input"
                        placeholder="Code Example Title (e.g. Redis Lua Atomic Decrement)"
                        value={ex.title}
                        onChange={(e) =>
                          setCodeExamples((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                      />
                      <select
                        className="ak-input"
                        value={ex.language}
                        onChange={(e) =>
                          setCodeExamples((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, language: e.target.value } : item))
                          )
                        }
                      >
                        {['typescript', 'sql', 'go', 'python', 'javascript', 'yaml', 'bash', 'json'].map((lang) => (
                          <option key={lang} value={lang}>{lang}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="ak-btn ak-btn--danger-outline"
                        onClick={() => setCodeExamples((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                    <textarea
                      className="ak-input"
                      rows={5}
                      style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}
                      value={ex.code}
                      onChange={(e) =>
                        setCodeExamples((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, code: e.target.value } : item))
                        )
                      }
                    />
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="ak-btn"
                  style={{ background: 'var(--ak-primary-soft)', color: 'var(--ak-primary)' }}
                  onClick={() => (isCreatingNew ? setIsCreatingNew(false) : setSubTab('detail'))}
                >
                  Cancel
                </button>
                <button type="submit" className="ak-btn ak-btn--coral">
                  Save Lesson &amp; Code to PostgreSQL
                </button>
              </div>
            </form>
          </section>
        )}

        {/* SUB-TAB 3: SESSIONS MANAGER WITH RICH MARKDOWN & CODE BLOCKS */}
        {subTab === 'sessions' && selectedSlug && (
          <div style={{ display: 'grid', gap: 20 }}>
            <section className="ak-card">
              <div className="ak-card__header">
                <div>
                  <h3 className="ak-card__title">Add Session to &ldquo;{activeTitle}&rdquo;</h3>
                  <p className="ak-card__subtitle">Supports formatted Markdown, code blocks, video links &amp; key takeaways</p>
                </div>
              </div>
              <form onSubmit={handleSaveSession} className="ak-form" style={{ gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '100px 160px 1fr 110px', gap: 12 }}>
                  <div className="ak-field">
                    <label htmlFor="s-ord">Order #</label>
                    <input
                      id="s-ord"
                      className="ak-input"
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={sessionForm.sessionOrder}
                      onChange={(e) => setSessionForm({ ...sessionForm, sessionOrder: Number(e.target.value) })}
                    />
                  </div>
                  <div className="ak-field">
                    <label htmlFor="s-type">Type</label>
                    <select
                      id="s-type"
                      className="ak-input"
                      value={sessionForm.sessionType}
                      onChange={(e) => setSessionForm({ ...sessionForm, sessionType: e.target.value as LessonSessionType })}
                    >
                      <option value="video">Video</option>
                      <option value="reading">Reading</option>
                      <option value="lab">Hands-on Lab</option>
                      <option value="quiz">Quiz / Review</option>
                    </select>
                  </div>
                  <div className="ak-field">
                    <label htmlFor="s-title">Session Title</label>
                    <input
                      id="s-title"
                      className="ak-input"
                      required
                      placeholder="Session 3: Implementing Token Bucket Rate Limiter in Redis"
                      value={sessionForm.title}
                      onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                    />
                  </div>
                  <div className="ak-field">
                    <label htmlFor="s-dur">Minutes</label>
                    <input
                      id="s-dur"
                      className="ak-input"
                      type="number"
                      min={1}
                      max={240}
                      required
                      value={sessionForm.durationMinutes}
                      onChange={(e) => setSessionForm({ ...sessionForm, durationMinutes: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="ak-field">
                  <label htmlFor="s-vid">Video URL (optional)</label>
                  <input
                    id="s-vid"
                    className="ak-input"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={sessionForm.videoUrl}
                    onChange={(e) => setSessionForm({ ...sessionForm, videoUrl: e.target.value })}
                  />
                </div>

                <RichMarkdownEditor
                  id="s-md"
                  label="Session Content & Code Examples"
                  value={sessionForm.contentMd}
                  onChange={(next) => setSessionForm({ ...sessionForm, contentMd: next })}
                  minHeight={180}
                />

                <div className="ak-field">
                  <label htmlFor="s-tk">Key Takeaways (one per line)</label>
                  <textarea
                    id="s-tk"
                    className="ak-input"
                    rows={2}
                    value={sessionForm.takeawaysText}
                    onChange={(e) => setSessionForm({ ...sessionForm, takeawaysText: e.target.value })}
                  />
                </div>

                <div>
                  <button type="submit" className="ak-btn ak-btn--coral">
                    + Add Session to Lesson
                  </button>
                </div>
              </form>
            </section>

            <section className="ak-card">
              <div className="ak-card__header">
                <h3 className="ak-card__title">Existing Sessions ({sessions.length})</h3>
              </div>
              {loadingSessions ? (
                <p style={{ color: 'var(--ak-muted)' }}>Loading sessions...</p>
              ) : sessions.length === 0 ? (
                <p style={{ color: 'var(--ak-muted)' }}>No sessions added yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: 14 }}>
                  {sessions.map((s) => (
                    <div key={s.id} style={{ padding: 16, borderRadius: 12, border: '1px solid var(--ak-border)', background: 'var(--ak-surface-alt)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="ak-cell-badge" style={{ width: 28, height: 28, fontSize: 12, background: '#4d44b5' }}>
                            {s.sessionOrder}
                          </span>
                          <strong>{s.title}</strong>
                          <span className="ak-status-pill ak-status-pill--admin">{s.sessionType}</span>
                          <span style={{ fontSize: 12, color: 'var(--ak-muted)' }}>{s.durationMinutes} min</span>
                        </div>
                        <button
                          type="button"
                          className="ak-btn ak-btn--danger-outline"
                          onClick={async () => {
                            await deleteAdminLessonSession(selectedSlug, s.id);
                            onToast({ text: `Deleted session "${s.title}".` });
                            await queryClient.invalidateQueries({ queryKey: ['admin', 'lesson-sessions', selectedSlug] });
                          }}
                        >
                          Delete
                        </button>
                      </div>
                      <MarkdownRenderer content={s.contentMd} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  /* ==================== FULL-WIDTH LESSON CATALOG TABLE ==================== */
  return (
    <section className="ak-card">
      <div className="ak-card__header">
        <div>
          <h2 className="ak-card__title">Lessons Catalog in PostgreSQL ({filteredLessons.length})</h2>
          <p className="ak-card__subtitle">
            Click &ldquo;View / Edit&rdquo; to inspect full lesson details, format content &amp; attach code examples, or manage sessions
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select
            aria-label="Filter by module"
            className="ak-input"
            style={{ width: 155, padding: '8px 10px' }}
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Modules (0–19)</option>
            {Array.from({ length: 20 }, (_, i) => (
              <option key={i} value={String(i)}>
                Module {i}
              </option>
            ))}
          </select>
          <button type="button" className="ak-btn ak-btn--coral" onClick={openNewLesson}>
            + Create New Lesson
          </button>
        </div>
      </div>

      <div className="ak-table-wrap">
        <table className="ak-table">
          <thead>
            <tr>
              <th>Lesson Title</th>
              <th>Slug</th>
              <th>Module</th>
              <th>Difficulty</th>
              <th>Duration</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((l) => (
              <tr key={l.slug}>
                <td>
                  <strong>{l.title}</strong>
                  {l.subtitle && (
                    <div style={{ fontSize: 11.5, color: 'var(--ak-muted)' }}>
                      {l.subtitle.slice(0, 72)}{l.subtitle.length > 72 ? '...' : ''}
                    </div>
                  )}
                </td>
                <td><span className="ak-id-link">{l.slug}</span></td>
                <td><span className="ak-status-pill ak-status-pill--admin">M{l.moduleIndex}</span></td>
                <td>{l.difficulty || 'Intermediate'}</td>
                <td>{l.duration || '12 min'}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="ak-btn ak-btn--primary ak-btn--sm"
                      onClick={() => openLesson(l.slug, 'detail')}
                    >
                      View / Edit
                    </button>
                    <button
                      type="button"
                      className="ak-btn ak-btn--sm"
                      style={{ background: 'var(--ak-primary-soft)', color: 'var(--ak-primary)' }}
                      onClick={() => openLesson(l.slug, 'sessions')}
                    >
                      Sessions
                    </button>
                    <button
                      type="button"
                      className="ak-btn ak-btn--danger-outline"
                      onClick={async () => {
                        await deleteAdminLesson(l.slug);
                        onToast({ text: `Deleted lesson "${l.slug}" from PostgreSQL.` });
                        await onRefresh();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ak-pagination">
        <span>
          Showing {(safePage - 1) * PER_PAGE + 1} to {Math.min(safePage * PER_PAGE, filteredLessons.length)} of{' '}
          {filteredLessons.length} lessons
        </span>
        <div className="ak-page-btns">
          <button
            type="button"
            className="ak-page-btn"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </button>
          {[safePage - 1, safePage, safePage + 1]
            .filter((p) => p >= 1 && p <= totalPages)
            .map((p) => (
              <button
                key={p}
                type="button"
                className={`ak-page-btn ${p === safePage ? 'is-active' : ''}`}
                onClick={() => setPage(p)}
              >
                {p}
              </button>
            ))}
          <button
            type="button"
            className="ak-page-btn"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
}
