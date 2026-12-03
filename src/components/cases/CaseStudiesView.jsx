'use client';

import { useState } from 'react';
import { CASE_STUDIES } from '@/data/caseStudies';
import IsoDiagram from '@/components/learn/IsoDiagram';

export default function CaseStudiesView({ dark, onStartMock }) {
  const [activeId, setActiveId] = useState(CASE_STUDIES[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const study = CASE_STUDIES.find((c) => c.id === activeId) || CASE_STUDIES[0];
  const step = study.steps[stepIdx] || study.steps[0];

  const pickStudy = (id) => {
    setActiveId(id);
    setStepIdx(0);
    setPaused(false);
  };

  return (
    <div className="lesson-flow">
      <header className="lesson-head" style={{ marginBottom: 0 }}>
        <div>
          <div className="lesson-head__crumb">Production Architecture · 6 Real-World Engineering Case Studies</div>
          <h1 className="lesson-head__title">Real-World System Design Case Studies</h1>
          <p className="lesson-head__sub">
            Modern production architectures engineers actually build and scale: flash-sale engines, real-time fraud pipelines, LLM gateways, job orchestrators, OLAP analytics, and CRDT sync.
          </p>
        </div>
        <button className="btn-pop btn-pop--primary" style={{ height: 36, padding: '0 15px' }} onClick={() => onStartMock(study.id)}>
          ⏱ Practice in Mock Interview
        </button>
      </header>

      {/* Case Study Selector Strip */}
      <div className="case-picker" role="tablist" aria-label="Case studies">
        {CASE_STUDIES.map((item) => {
          const active = item.id === study.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              className={`case-pill ${active ? 'is-active' : ''}`}
              onClick={() => pickStudy(item.id)}
            >
              <span className="case-pill__title">{item.title.replace('Design a ', '').replace('Design ', '')}</span>
              <span className="case-pill__meta">{item.company} · {item.difficulty}</span>
            </button>
          );
        })}
      </div>

      {/* Estimates Bar */}
      <div className="est-strip">
        {study.estimates.map((e) => (
          <div className="est-card" key={e.label}>
            <div className="chip__label">{e.label}</div>
            <div className="est-card__val">{e.value}</div>
          </div>
        ))}
      </div>

      {/* Interactive Architecture Stage */}
      <section className="studio-card">
        <div className="studio-card__split">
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
              <button className="btn-pop stage__tool-btn" onClick={() => setPaused((p) => !p)}>
                {paused ? '▶ Play' : '⏸ Pause'}
              </button>
            </div>
            <IsoDiagram nodes={step.nodes} edges={step.edges} dark={dark} paused={paused} replayKey={`${study.id}-${stepIdx}`} />
          </div>

          <div className="studio-card__guide">
            <div className="guide-card__body">
              <div className="guide-card__meta">
                <span className="eyebrow">ARCHITECTURE PHASE {stepIdx + 1} / {study.steps.length}</span>
                <span className="stage-pill stage-pill--solution">{study.difficulty}</span>
              </div>
              <h2 className="guide-card__title">{step.title}</h2>
              <p className="guide-card__text">{step.body}</p>
              <div className="callout callout--insight">
                <div className="callout__icon">◈</div>
                <div>
                  <div className="callout__head">TARGET SCALE</div>
                  <div className="callout__body">{study.scale}</div>
                </div>
              </div>
            </div>

            {study.steps.length > 1 && (
              <div className="guide-card__foot">
                <div className="guide-nav">
                  <button className="btn-pop guide-nav__back" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => i - 1)}>
                    ← Prev
                  </button>
                  <button
                    className="btn-pop btn-pop--primary guide-nav__next"
                    disabled={stepIdx >= study.steps.length - 1}
                    onClick={() => setStepIdx((i) => i + 1)}
                  >
                    <span>Next: {study.steps[stepIdx + 1]?.short || 'Done'}</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Functional vs Non-Functional Requirements */}
      <section className="dd-grid-2">
        <div className="dd-card dd-card--pros">
          <div className="eyebrow" style={{ color: 'var(--good-val)' }}>Functional Requirements</div>
          <ul>
            {study.requirements.functional.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
        <div className="dd-card" style={{ background: 'var(--violet-tile)', borderColor: 'var(--violet-tile-line)' }}>
          <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>Non-Functional Requirements</div>
          <ul>
            {study.requirements.nonFunctional.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      </section>

      {/* Key Trade-offs */}
      <section className="dd-section">
        <div className="eyebrow">Critical Interview Trade-offs</div>
        <ul className="dd-bullets">
          {study.tradeoffs.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      </section>
    </div>
  );
}
