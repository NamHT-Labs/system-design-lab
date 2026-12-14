'use client';

import { DEEP_DIVES } from '@/data/deepDives';
import { MODULE_VIDEOS } from '@/data/videos';
import { BRAND } from '@/lib/brand';

export default function DeepDivePanel({ lesson, moduleInfo, onBackToStage, onOpenPractice }) {
  const rich = DEEP_DIVES[lesson.id];
  const moduleVideo = MODULE_VIDEOS[lesson.moduleIndex];
  const videoId = rich?.youtubeId || moduleVideo?.id || null;
  const videoTitle = rich?.youtubeId
    ? lesson.title
    : moduleVideo?.title || `${moduleInfo.code}. ${moduleInfo.title}`;
  const videoDuration = moduleVideo?.duration || null;

  return (
    <div className="deepdive">
      {/* Code to Scale YouTube Video Section */}
      <section className="dd-video-card">
        {videoId ? (
          <>
            <div className="dd-video-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <img src="/logo.jpg" alt={BRAND.name} className="dd-video-logo" width={40} height={40} />
                <div style={{ minWidth: 0 }}>
                  <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>
                    {BRAND.name} · YOUTUBE EPISODE {videoDuration ? `· ${videoDuration}` : ''}
                  </div>
                  <h3 className="dd-video-title">{videoTitle}</h3>
                </div>
              </div>
              <a
                href={`https://www.youtube.com/watch?v=${videoId}`}
                target="_blank"
                rel="noreferrer"
                className="btn-pop"
                style={{
                  height: 32,
                  padding: '0 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  textDecoration: 'none',
                  fontSize: 12,
                  flexShrink: 0,
                }}
              >
                <span style={{ color: '#fb7185' }}>▶</span> Watch on YouTube
              </a>
            </div>

            <div className="dd-video-embed">
              <iframe
                key={videoId}
                src={`https://www.youtube.com/embed/${videoId}?rel=0`}
                title={`${videoTitle} — ${BRAND.name}`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </>
        ) : (
          <div className="dd-video-placeholder">
            <img src="/logo.jpg" alt={BRAND.name} className="dd-video-logo" width={48} height={48} />
            <div className="dd-video-meta">
              <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>
                {BRAND.name} · UPCOMING YOUTUBE EPISODE
              </div>
              <h3>{moduleInfo.code}. {moduleInfo.title} — {lesson.title}</h3>
              <p>
                Video episode for Module {moduleInfo.code} is coming soon on the Code to Scale YouTube channel. Subscribe to get notified when it drops!
              </p>
            </div>
            <a
              href={BRAND.youtubeChannelUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-pop btn-pop--primary"
              style={{
                height: 36,
                padding: '0 15px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                textDecoration: 'none',
                flexShrink: 0,
              }}
            >
              ▶ Subscribe on YouTube
            </a>
          </div>
        )}
      </section>

      {/* Rich Deep Dive Content (if authored) OR Structured Auto-Summary */}
      {rich ? (
        <>
          <section className="dd-section">
            <div className="eyebrow">Architecture Deep Dive</div>
            <p className="dd-lead">{rich.overview}</p>
            {rich.mechanics && (
              <ul className="dd-bullets">
                {rich.mechanics.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            )}
          </section>

          <section className="dd-grid-2">
            <div className="dd-card dd-card--pros">
              <div className="eyebrow" style={{ color: 'var(--good-val)' }}>
                ✓ Strengths &amp; When to Use
              </div>
              <ul>
                {rich.pros.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="dd-card dd-card--cons">
              <div className="eyebrow" style={{ color: 'var(--warn-ink)' }}>
                △ Trade-offs &amp; Pitfalls
              </div>
              <ul>
                {rich.cons.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </section>

          {rich.realWorld && rich.realWorld.length > 0 && (
            <section className="dd-section">
              <div className="eyebrow">Real-World Production Case Studies</div>
              <div className="dd-cases">
                {rich.realWorld.map((item, i) => (
                  <div className="dd-case" key={i}>
                    <span className="dd-case__co">{item.company}</span>
                    <span className="dd-case__desc">{item.how}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {rich.interviewQA && rich.interviewQA.length > 0 && (
            <section className="dd-section">
              <div className="eyebrow">Top System Design Interview Questions</div>
              <div className="dd-qa-list">
                {rich.interviewQA.map((qa, i) => (
                  <details className="dd-qa" key={i} open={i === 0}>
                    <summary>{qa.q}</summary>
                    <p>{qa.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <section className="dd-section">
          <div className="eyebrow">Lesson Notes · {moduleInfo.code}. {moduleInfo.title}</div>
          <p className="dd-lead">{lesson.subtitle}</p>
          <ul className="dd-bullets">
            {lesson.steps.map((s, i) => (
              <li key={i}>
                <strong>{s.title}:</strong> {s.body}
              </li>
            ))}
          </ul>
          <div className="dd-card dd-card--pros" style={{ marginTop: 12 }}>
            <div className="eyebrow" style={{ color: 'var(--good-val)' }}>Key Takeaways</div>
            <ul>
              {lesson.learnGoals.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 4 }}>
        <button className="btn-pop" style={{ height: 36, padding: '0 14px' }} onClick={onBackToStage}>
          ← Back to Isometric Stage
        </button>
        <button className="btn-pop btn-pop--primary" style={{ height: 36, padding: '0 16px' }} onClick={onOpenPractice}>
          Take Quiz &amp; Practice →
        </button>
      </div>
    </div>
  );
}
