'use client';

export default function ReportStage({
  jobTitle,
  ollama,
  grading,
  scorecard,
  history,
  onRestart,
}) {
  return (
    <div className="ed-page">
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>AI Interview Report</small>
            </div>
          </a>
          <div className="ed-header__right">
            <button type="button" className="ed-btn ed-btn--gold" onClick={onRestart}>
              ↻ Start New Interview
            </button>
            <a href="/courses/system-design/" className="ed-btn ed-btn--teal">
              Study System Design →
            </a>
          </div>
        </div>
      </header>

      <main className="iv-container">
        {grading || !scorecard ? (
          <div className="iv-card" style={{ textAlign: 'center', padding: 48 }}>
            <h2>⏳ Grading Your 120-Minute Interview with {ollama.model || 'AI Rubric'}...</h2>
            <p>Analyzing technical depth, system design trade-offs, and JD alignment.</p>
          </div>
        ) : (
          <div className="iv-card">
            <div className="iv-report-head">
              <div>
                <span className="ed-eyebrow-pill">HIRING COMMITTEE SCORECARD</span>
                <h1>{jobTitle}</h1>
                <p>{scorecard.summary}</p>
              </div>
              <div className="iv-score-badge">
                <strong>{scorecard.overallScore}</strong>
                <span>{scorecard.verdict}</span>
              </div>
            </div>

            <div className="iv-dims">
              {scorecard.dimensions.map((d) => (
                <div key={d.name} className="iv-dim-card">
                  <div className="iv-dim-card__top">
                    <span>{d.name}</span>
                    <strong>{d.score}/100</strong>
                  </div>
                  <div className="iv-bar">
                    <div className="iv-bar__fill" style={{ width: `${d.score}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="iv-two-col">
              <div className="iv-subbox">
                <h3>✓ Key Strengths</h3>
                <ul>
                  {scorecard.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="iv-subbox">
                <h3>▲ Areas to Improve</h3>
                <ul>
                  {scorecard.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {scorecard.actionPlan?.length > 0 && (
              <div className="iv-subbox" style={{ marginBottom: 18 }}>
                <h3>🎯 Recommended Next-Week Improvement Plan</h3>
                <ul>
                  {scorecard.actionPlan.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
            )}

            {scorecard.recommendedLessons?.length > 0 && (
              <div className="iv-subbox" style={{ marginBottom: 18 }}>
                <h3>📚 Recommended Code to Scale Lessons &amp; Labs to Practice</h3>
                <div className="iv-pills" style={{ marginTop: 8 }}>
                  {scorecard.recommendedLessons.map((l) => (
                    <a
                      key={l.id}
                      href={`/learn/${l.id}/`}
                      className="iv-pill iv-pill--good"
                      style={{ textDecoration: 'none' }}
                    >
                      ▶ {l.title}
                    </a>
                  ))}
                  <a href="/sandbox.html" className="iv-pill iv-pill--warn" style={{ textDecoration: 'none' }}>
                    ⚡ Practice in 2D/3D Load-Test Lab
                  </a>
                </div>
              </div>
            )}

            {history.length > 0 && (
              <details className="iv-subbox">
                <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                  📝 Review Full Interview Transcript ({history.length} turns)
                </summary>
                <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                  {history.map((m, idx) => (
                    <div key={idx} style={{ fontSize: 13, lineHeight: 1.5 }}>
                      <strong>
                        {m.role === 'ai' ? 'Alex (Interviewer)' : 'You (Candidate)'} [Phase {m.phase}]:
                      </strong>{' '}
                      {m.text}
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
