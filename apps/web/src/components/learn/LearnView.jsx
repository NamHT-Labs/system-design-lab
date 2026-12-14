'use client';

import IsoDiagram from './IsoDiagram';
import DeepDivePanel from './DeepDivePanel';

const STAGE_LABEL = {
  PROBLEM: { text: 'PROBLEM', cls: 'stage-pill--problem' },
  SOLUTION: { text: 'SOLUTION', cls: 'stage-pill--solution' },
  CONCEPT: { text: 'CONCEPT', cls: 'stage-pill--concept' },
  RECAP: { text: 'RECAP', cls: 'stage-pill--recap' },
};

const CALLOUT_ICON = {
  insight: '◈',
  warn: '△',
  tip: '✓',
};

export default function LearnView({
  lesson,
  moduleInfo,
  lessonPosInMod,
  modLessonsCount,
  step,
  stepIndex,
  isLastStep,
  isLessonCompleted,
  dark,
  paused,
  replayKey,
  selectedNode,
  onSelectNode,
  onReplay,
  onTogglePause,
  onGoStep,
  onPrevStep,
  onNextStep,
  onOpenPractice,
}) {
  const railFillPct =
    lesson.steps.length > 1 ? (stepIndex / (lesson.steps.length - 1)) * 100 : 100;
  const stageMeta = STAGE_LABEL[step.stage] || STAGE_LABEL.CONCEPT;

  return (
    <div className="lesson-flow">
      {/* 1. Lesson Header */}
      <header className="lesson-head">
        <div>
          <div className="lesson-head__crumb">
            {moduleInfo.code}. {moduleInfo.title} · Lesson {lessonPosInMod} of {modLessonsCount}
          </div>
          <h1 className="lesson-head__title">{lesson.title}</h1>
          <p className="lesson-head__sub">{lesson.subtitle}</p>
        </div>
        <div className="tags">
          <span className="tag tag--sand">◷ {lesson.duration}</span>
          <span className="tag tag--mint">▤ {lesson.difficulty}</span>
          <span className="tag tag--violet">☷ {lesson.steps.length} steps</span>
        </div>
      </header>

      {/* 2. Prominent "What You'll Learn" Banner (Front & Center for Beginners) */}
      <section className="objectives-banner" aria-label="Learning objectives">
        <div className="objectives-banner__head">
          <span className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>
            What You&apos;ll Learn in This Lesson
          </span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {isLessonCompleted ? '✓ Completed' : `${lesson.learnGoals.length} key takeaways`}
          </span>
        </div>
        <ul className="objectives-grid">
          {lesson.learnGoals.map((goal, idx) => {
            const threshold = Math.floor(
              ((idx + 1) / lesson.learnGoals.length) * lesson.steps.length
            );
            const checked = isLessonCompleted || stepIndex + 1 >= Math.max(1, threshold);
            return (
              <li className={`objective-item ${checked ? 'is-checked' : ''}`} key={idx}>
                <span className="objective-box" aria-hidden="true">
                  {checked ? '✓' : idx + 1}
                </span>
                <span>{goal}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 3. Interactive Architecture Studio (Balanced Diagram + Step Guide + Stepper) */}
      <section className="studio-card" aria-label="Interactive architecture walkthrough">
        <div className="studio-card__split">
          {/* Left: Isometric Stage */}
          <div className="stage studio-card__stage">
            <div className="stage__hud">
              {(step.metrics || []).map((m, idx) => (
                <div className="chip" data-level={m.level || 'good'} key={idx}>
                  <div className="chip__label">{m.label}</div>
                  <div className="chip__val">{m.value}</div>
                </div>
              ))}
            </div>

            <div className="stage__tools">
              <button
                className="btn-pop stage__tool-btn"
                onClick={onReplay}
                title="Replay animation (R)"
              >
                ↻ Replay
              </button>
              <button
                className={`btn-pop stage__tool-btn ${paused ? 'is-active' : ''}`}
                onClick={onTogglePause}
                title="Pause / Play (Space)"
              >
                {paused ? '▶ Play' : '⏸ Pause'}
              </button>
            </div>

            <IsoDiagram
              nodes={step.nodes}
              edges={step.edges}
              dark={dark}
              paused={paused}
              replayKey={replayKey}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(n) => onSelectNode((prev) => (prev?.id === n.id ? null : n))}
            />

            <div className="stage__legend">
              <span className="legend-item">
                <span className="legend-dot legend-dot--req" /> request
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--heavy" /> heavy
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--health" /> sync / health
              </span>
              <span className="legend-item">
                <span className="legend-dot legend-dot--fail" /> failed (×)
              </span>
            </div>

            {selectedNode && (
              <div className="stage__node-tip" role="status">
                <div className="stage__node-tip-head">
                  <strong>{selectedNode.label.replace('\n', ' ')}</strong>
                  <button onClick={() => onSelectNode(null)} aria-label="Close">
                    ×
                  </button>
                </div>
                <div style={{ color: 'var(--muted)' }}>
                  {selectedNode.role || 'Click any node on the diagram to inspect its role.'}
                </div>
              </div>
            )}
          </div>

          {/* Right: Step-by-Step Guide */}
          <div className="studio-card__guide">
            <div className="guide-card__body">
              <div className="guide-card__meta">
                <span className="eyebrow">
                  STEP {stepIndex + 1} / {lesson.steps.length}
                </span>
                <span className={`stage-pill ${stageMeta.cls}`}>{stageMeta.text}</span>
              </div>

              <h2 className="guide-card__title">{step.title}</h2>
              <p className="guide-card__text">{step.body}</p>

              {step.callout && (
                <div className={`callout callout--${step.callout.type || 'insight'}`}>
                  <div className="callout__icon" aria-hidden="true">
                    {CALLOUT_ICON[step.callout.type] || '◈'}
                  </div>
                  <div>
                    <div className="callout__head">{step.callout.title}</div>
                    <div className="callout__body">{step.callout.text}</div>
                  </div>
                </div>
              )}

              {step.changes && step.changes.length > 0 && (
                <div className="changes">
                  <div className="eyebrow">What Changed</div>
                  <div className="changes__list">
                    {step.changes.map((c, idx) => (
                      <div className="change-row" key={idx}>
                        <span
                          className={`change-badge ${c.kind === 'add' ? 'change-badge--add' : 'change-badge--mod'}`}
                        >
                          {c.kind === 'add' ? '+' : '~'}
                        </span>
                        <span>{c.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="guide-card__foot">
              <div className="guide-nav">
                <button
                  className="btn-pop guide-nav__back"
                  disabled={stepIndex === 0}
                  onClick={onPrevStep}
                >
                  ← Back
                </button>
                <button
                  className="btn-pop btn-pop--primary guide-nav__next"
                  onClick={onNextStep}
                >
                  <span>
                    {isLastStep
                      ? 'Finish & Practice'
                      : `Next: ${lesson.steps[stepIndex + 1].short}`}
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <div className="shortcut-hint">
                <span>
                  <span className="kbd">←</span> <span className="kbd">→</span> step
                </span>
                <span>·</span>
                <span>
                  <span className="kbd">R</span> replay
                </span>
                <span>·</span>
                <span>
                  <span className="kbd">Space</span> pause
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Stepper Footer */}
        <div className="timeline studio-card__timeline">
          <div className="timeline__head">
            <span className="eyebrow">Interactive Steps</span>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              Step {stepIndex + 1} of {lesson.steps.length}
            </span>
          </div>
          <div className="timeline__track">
            <div className="timeline__rail">
              <div className="timeline__rail-fill" style={{ width: `${railFillPct}%` }} />
            </div>
            {lesson.steps.map((s, idx) => {
              const isCurrent = idx === stepIndex;
              const isDone = idx < stepIndex;
              return (
                <button
                  key={idx}
                  className={`step-dot-btn ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => onGoStep(idx)}
                >
                  <span className="step-dot">{idx + 1}</span>
                  <span className="step-dot-label">{s.short}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Full Lesson Explanation, Video, Pros/Cons, Case Studies & Interview Q&A (Always Visible!) */}
      <section className="lesson-article" aria-label="Full lesson explanation">
        <div className="lesson-article__divider">
          <span className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>
            Full Lesson Explanation &amp; Deep Dive
          </span>
        </div>
        <DeepDivePanel
          lesson={lesson}
          moduleInfo={moduleInfo}
          onBackToStage={() => {
            document.querySelector('.studio-card')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenPractice={onOpenPractice}
        />
      </section>
    </div>
  );
}
