'use client';

import { useState } from 'react';
import { CASE_STUDIES } from '@/data/caseStudies';
import IsoDiagram from '@/components/learn/IsoDiagram';

export default function CaseStudiesView({ dark, onStartMock }) {
  const [activeId, setActiveId] = useState(CASE_STUDIES[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);

  const study = CASE_STUDIES.find((c) => c.id === activeId) || CASE_STUDIES[0];
  const step = study.steps[stepIdx] || study.steps[0];

  const pickStudy = (id) => {
    setActiveId(id);
    setStepIdx(0);
    setPaused(false);
    setSelectedNode(null);
  };

  const pickStep = (idx) => {
    setStepIdx(idx);
    setSelectedNode(null);
  };

  const inspectedNode =
    (selectedNode && step.nodes.find((n) => n.id === selectedNode.id)) || null;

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
              <span className="case-pill__title">{item.title}</span>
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

      {/* Full-Width Interactive Production Blueprint */}
      <section className="studio-card case-blueprint">
        {/* Phase Selector Header */}
        <div className="case-phase-bar">
          <div className="case-phase-tabs" role="tablist" aria-label="Architecture phases">
            {study.steps.map((s, idx) => (
              <button
                key={s.short}
                role="tab"
                aria-selected={idx === stepIdx}
                className={`case-phase-tab ${idx === stepIdx ? 'is-active' : ''}`}
                onClick={() => pickStep(idx)}
              >
                {s.short}
              </button>
            ))}
          </div>
          <div className="case-phase-actions">
            <span className="stage-pill stage-pill--solution">{study.difficulty}</span>
            <button className="btn-pop" style={{ height: 30, padding: '0 10px', fontSize: 12 }} disabled={stepIdx === 0} onClick={() => pickStep(stepIdx - 1)}>
              ← Prev
            </button>
            <button className="btn-pop btn-pop--primary" style={{ height: 30, padding: '0 12px', fontSize: 12 }} disabled={stepIdx >= study.steps.length - 1} onClick={() => pickStep(stepIdx + 1)}>
              Next →
            </button>
          </div>
        </div>

        {/* Full-Width 1060x580 Multi-Tier Isometric Stage */}
        <div className="stage case-blueprint__stage">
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
          <IsoDiagram
            nodes={step.nodes}
            edges={step.edges}
            zones={step.zones || []}
            viewBox="0 0 1060 580"
            dark={dark}
            paused={paused}
            replayKey={`${study.id}-${stepIdx}`}
            selectedNodeId={inspectedNode?.id || null}
            onSelectNode={(n) => setSelectedNode((prev) => (prev?.id === n.id ? null : n))}
          />
        </div>

        {/* Interactive Component Inspector */}
        <div className="case-inspector">
          {inspectedNode ? (
            <>
              <div className="case-inspector__head">
                <span className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>COMPONENT INSPECTOR</span>
                <strong className="case-inspector__name">{inspectedNode.label.replace(/\n/g, ' ')}</strong>
                {inspectedNode.tech && <span className="case-inspector__tech">{inspectedNode.tech}</span>}
              </div>
              <p className="case-inspector__role">{inspectedNode.role}</p>
            </>
          ) : (
            <div className="case-inspector__hint">
              <span>◈</span>
              <span>
                <strong>Interactive Production Blueprint ({step.nodes.length} components · 4 architectural layers):</strong> Click any component node above to inspect its production tech stack and exact responsibility.
              </span>
            </div>
          )}
        </div>

        {/* Phase Walkthrough & Target Scale */}
        <div className="case-walkthrough">
          <div>
            <div className="eyebrow">PHASE {stepIdx + 1} / {study.steps.length} · ARCHITECTURE DEEP DIVE</div>
            <h2 className="case-walkthrough__title">{step.title}</h2>
            <p className="case-walkthrough__body">{step.body}</p>
          </div>
          <div className="callout callout--insight" style={{ margin: 0 }}>
            <div className="callout__icon">◈</div>
            <div>
              <div className="callout__head">TARGET PRODUCTION SCALE</div>
              <div className="callout__body">{study.scale}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Production API Contract & Core Data Model */}
      {(study.apiContract?.length > 0 || study.dataModel?.length > 0) && (
        <section className="dd-grid-2">
          <div className="dd-card case-spec-card">
            <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>API Contract & Interfaces</div>
            <ul className="case-spec-list">
              {(study.apiContract || []).map((line, i) => (
                <li key={i}><code>{line}</code></li>
              ))}
            </ul>
          </div>
          <div className="dd-card case-spec-card">
            <div className="eyebrow" style={{ color: 'var(--brand-violet)' }}>Core Data Model & Storage Keys</div>
            <ul className="case-spec-list">
              {(study.dataModel || []).map((line, i) => (
                <li key={i}><code>{line}</code></li>
              ))}
            </ul>
          </div>
        </section>
      )}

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
        <div className="eyebrow">Critical Production Trade-Offs</div>
        <ul className="dd-bullets">
          {study.tradeoffs.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      </section>
    </div>
  );
}
