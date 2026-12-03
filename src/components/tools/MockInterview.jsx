'use client';

import { useEffect, useState } from 'react';
import { CASE_STUDIES } from '@/data/caseStudies';
import { readStorage, writeStorage } from '@/lib/storage';

const PHASES = [
  { name: '1. Clarify Requirements', mins: 5, tip: 'Lock down 3–4 functional & non-functional requirements (scale, latency, CAP).' },
  { name: '2. Estimation & APIs', mins: 10, tip: 'Compute QPS, storage, bandwidth, and define clean REST/RPC endpoints + DB schema.' },
  { name: '3. High-Level Design', mins: 15, tip: 'Draw the end-to-end happy path from Client → Edge → API → Cache → DB → Queue.' },
  { name: '4. Deep Dive & Bottlenecks', mins: 15, tip: 'Attack SPOFs, sharding, hot keys, failures, monitoring, and trade-offs.' },
];

const RUBRIC = [
  'Clarified Functional vs Non-Functional Requirements before drawing boxes',
  'Estimated QPS, Peak QPS, and 5-year Storage with clear math',
  'Defined clean API endpoints & core Database schema/indexes',
  'Started with a simple baseline before scaling bottlenecks',
  'Identified and eliminated Single Points of Failure (SPOFs)',
  'Addressed Caching, Partitioning/Sharding, or Async Queues where justified',
  'Explicitly discussed CAP / Consistency / Latency trade-offs',
  'Covered Observability (metrics/traces/alerts) and failure recovery',
];

export default function MockInterview({ initialCaseId }) {
  const [caseId, setCaseId] = useState(initialCaseId || CASE_STUDIES[0].id);
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [running, setRunning] = useState(false);
  const [checked, setChecked] = useState([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (initialCaseId) setCaseId(initialCaseId);
  }, [initialCaseId]);

  useEffect(() => {
    setNotes(readStorage(`mock-${caseId}`, ''));
  }, [caseId]);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [running, secondsLeft]);

  const study = CASE_STUDIES.find((c) => c.id === caseId) || CASE_STUDIES[0];
  const elapsedMins = (45 * 60 - secondsLeft) / 60;
  const activePhaseIdx = elapsedMins < 5 ? 0 : elapsedMins < 15 ? 1 : elapsedMins < 30 ? 2 : 3;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const toggleCheck = (idx) => {
    setChecked((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="paper-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="eyebrow" style={{ color: 'var(--brand-cyan)' }}>45-Minute FAANG Mock Interview Simulator</div>
            <h2 style={{ marginTop: 4 }}>{study.title}</h2>
            <p className="lesson-head__sub">{study.scale}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="mock-timer">{mm}:{ss}</div>
            <button className="btn-pop btn-pop--primary" style={{ height: 36, padding: '0 14px' }} onClick={() => setRunning((r) => !r)}>
              {running ? '⏸ Pause' : '▶ Start'}
            </button>
            <button className="btn-pop" style={{ height: 36, padding: '0 12px' }} onClick={() => { setRunning(false); setSecondsLeft(45 * 60); }}>
              ↻ Reset
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
          {CASE_STUDIES.map((c) => (
            <button
              key={c.id}
              className={`btn-pop ${c.id === caseId ? 'is-active' : ''}`}
              style={{ height: 30, padding: '0 10px', fontSize: 12 }}
              onClick={() => setCaseId(c.id)}
            >
              {c.title.replace('Design a ', '').replace('Design ', '')}
            </button>
          ))}
        </div>

        <div className="est-strip" style={{ marginTop: 14 }}>
          {PHASES.map((p, i) => (
            <div className={`est-card ${i === activePhaseIdx ? 'is-active-phase' : ''}`} key={p.name}>
              <div className="chip__label">{p.name} ({p.mins}m)</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>{p.tip}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="dd-grid-2">
        <section className="paper-box">
          <h2>Interview Whiteboard Notes</h2>
          <textarea
            id={`mock-notes-${caseId}`}
            name="mock-notes"
            className="notes-area"
            style={{ minHeight: 240, marginTop: 8 }}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              writeStorage(`mock-${caseId}`, e.target.value);
            }}
            placeholder="Write your requirements, APIs, DB schema, bottleneck analysis, and trade-offs here..."
          />
        </section>

        <section className="paper-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Self-Grading Rubric</h2>
            <span className="tag tag--mint">{checked.length} / {RUBRIC.length}</span>
          </div>
          <ul className="learn-list" style={{ marginTop: 12 }}>
            {RUBRIC.map((item, idx) => {
              const isDone = checked.includes(idx);
              return (
                <li key={idx}>
                  <button
                    className={`learn-item ${isDone ? 'is-checked' : ''}`}
                    style={{ background: 'transparent', border: 0, padding: '3px 0', textAlign: 'left', width: '100%' }}
                    onClick={() => toggleCheck(idx)}
                  >
                    <span className="learn-box">{isDone ? '✓' : ''}</span>
                    <span>{item}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
