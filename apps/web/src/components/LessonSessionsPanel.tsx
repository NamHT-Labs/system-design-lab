'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchLessonSessions } from '@/lib/apiClient';
import MarkdownRenderer from '@/components/common/MarkdownRenderer';

const DEFAULT_TYPE_META = { label: 'READING', bg: 'rgba(58, 201, 119, 0.14)', color: '#1eba62' };
const TYPE_META: Record<string, { label: string; bg: string; color: string }> = {
  video: { label: 'VIDEO', bg: 'rgba(77, 68, 181, 0.14)', color: '#4d44b5' },
  reading: DEFAULT_TYPE_META,
  lab: { label: 'LAB', bg: 'rgba(251, 125, 91, 0.15)', color: '#d9532f' },
  quiz: { label: 'QUIZ', bg: 'rgba(252, 196, 62, 0.2)', color: '#b78103' },
};

export default function LessonSessionsPanel({ lessonSlug }: { lessonSlug: string }) {
  const { data: sessions = [] } = useQuery({
    queryKey: ['lesson-sessions', lessonSlug],
    queryFn: () => fetchLessonSessions(lessonSlug),
    enabled: Boolean(lessonSlug),
    staleTime: 0,
  });

  if (sessions.length === 0) return null;

  return (
    <section
      aria-label="Lesson Sessions"
      style={{
        marginTop: 22,
        padding: 20,
        borderRadius: 14,
        border: '1px solid var(--ed-border, #e2e8f0)',
        background: 'var(--ed-surface, #ffffff)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <small style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#4d44b5' }}>
            LESSON SESSIONS · POSTGRESQL LIVE SYLLABUS
          </small>
          <h3 style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 700 }}>
            Structured Learning Sessions ({sessions.length})
          </h3>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        {sessions.map((s) => {
          const meta = TYPE_META[s.sessionType] ?? DEFAULT_TYPE_META;
          return (
            <div
              key={s.id}
              style={{
                padding: 16,
                borderRadius: 12,
                border: '1px solid var(--ed-border, #e2e8f0)',
                display: 'grid',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: '#4d44b5',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {s.sessionOrder}
                  </span>
                  <strong style={{ fontSize: 15 }}>{s.title}</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: meta.bg, color: meta.color }}>
                    {meta.label}
                  </span>
                  <span style={{ fontSize: 12, opacity: 0.75 }}>{s.durationMinutes} min</span>
                </div>
              </div>

              {s.contentMd && (
                <div style={{ marginTop: 4 }}>
                  <MarkdownRenderer content={s.contentMd} />
                </div>
              )}

              {s.keyTakeaways.length > 0 && (
                <ul style={{ margin: '2px 0 0', paddingLeft: 18, fontSize: 13, display: 'grid', gap: 4 }}>
                  {s.keyTakeaways.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}

              {s.videoUrl && (
                <div>
                  <a
                    href={s.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: 12.5, fontWeight: 700, color: '#4d44b5' }}
                  >
                    Watch Session Video ↗
                  </a>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
