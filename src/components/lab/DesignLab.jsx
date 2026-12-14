'use client';

import { useEffect, useRef, useState } from 'react';
import { CHALLENGES, types, getDomainNodeInfo } from '../../../public/lab/engine.mjs';
import { readStorage, writeStorage } from '@/lib/storage';
import { mountLab } from './labController.mjs';
import { ChallengeBrief, ChallengeSpecs } from './ChallengeBrief';
import LabScorecard from './LabScorecard';
import './lab.css';

export default function DesignLab({ scenario, presetHint, embedded = false }) {
  const root = useRef(null);
  const controller = useRef(null);
  const [brief, setBrief] = useState({
    challenge: CHALLENGES[0],
    activeCategory: 'All',
    solvedIds: new Set(),
  });
  const [score, setScore] = useState({ rows: {} });
  const [dark, setDark] = useState(false);
  const { challenge } = brief;

  useEffect(() => {
    const saved = readStorage('theme', 'light');
    const isDark = saved === 'dark';
    setDark(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    writeStorage('theme', next ? 'dark' : 'light');
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const instance = mountLab(root.current, scenario ?? params.get('scenario'), setBrief, setScore);
    controller.current = instance;
    return () => {
      controller.current = null;
      instance.dispose();
    };
  }, [scenario]);

  return (
    <div ref={root} className="design-lab">
        <header>
          {!embedded && <a className="lab-home-link" href="/">← Academy</a>}
          <div className="lab-brand">
            <b className="logo">⬡</b>
            <div>
              <strong>Code to Scale Lab</strong>
              <small>LeetCode-Style System Design Arena &amp; Local AI Architect</small>
            </div>
          </div>
          <div className="header-right">
            <a className="lab-home-link" href="/playground/">Freeform Playground ↗</a>
            <span id="ollamaStatus" className="ollama-pill" title="Local Ollama AI status">○ Checking Ollama...</span>
            {!embedded && (
              <button
                type="button"
                className="lab-theme-btn"
                onClick={toggleTheme}
                aria-label="Toggle Light/Dark theme"
                title="Switch Light / Dark mode"
              >
                {dark ? '☀' : '☾'}
              </button>
            )}
            <button id="toggleViewBtn" hidden>← Problem Brief</button>
            <button id="loadStarter" hidden title="Clear canvas to empty whiteboard">Clear Canvas</button>
            <button id="reset" hidden title={`Replace the canvas with the example for ${challenge.title}`}>Load Example</button>
          </div>
        </header>

        {presetHint && <p className="lab-preset">{presetHint}</p>}
        <section id="briefView" className="brief-shell">
          <ChallengeBrief
            challenge={challenge}
            activeCategory={brief.activeCategory}
            solvedIds={brief.solvedIds}
            onFilter={(category) => controller.current?.filter(category)}
            onSelect={(id) => controller.current?.selectChallenge(id)}
            onStart={() => controller.current?.openArena()}
          />
        </section>

        <section id="arenaView" className="lab-arena" hidden>
          <section className="workspace">
            <div className="challenge-bar">
              <div className="challenge-bar__top">
                <div className="challenge-picker">
                  <label htmlFor="challenge">Challenge</label>
                  <select id="challenge" name="challenge" value={challenge.id} onChange={(event) => controller.current?.selectChallenge(event.target.value)}>
                      {CHALLENGES.map((item, index) => (
                        <option key={item.id} value={item.id}>#{String(index + 1).padStart(2, '0')} · {item.title} ({item.difficulty})</option>
                      ))}
                    </select>
                </div>
                <div className="controls">
                  <button className="primary" id="runLoad">⚡ Run Test Suite (Low → Peak)</button>
                  <button id="autoArrange" title="Neatly arrange nodes left-to-right by architectural tier">✨ Auto-Layout</button>
                  <button id="rotate">Rotate</button>
                  <button id="view" aria-pressed="false">2D</button>
                </div>
              </div>
              <ChallengeSpecs challenge={challenge} />
            </div>

            <div id="stage" aria-label="Architecture diagram">
              <div id="world">
                <svg id="wires" width="1120" height="620" aria-hidden="true">
                  <defs>
                    <marker id="arrow" viewBox="0 0 10 10" markerWidth="5.5" markerHeight="5.5" refX="8" refY="5" orient="auto">
                      <path d="M1 1.5 L8.5 5 L1 8.5 L3 5 Z" fill="#64748b"/>
                    </marker>
                    <marker id="arrow-ok" viewBox="0 0 10 10" markerWidth="5.5" markerHeight="5.5" refX="8" refY="5" orient="auto">
                      <path d="M1 1.5 L8.5 5 L1 8.5 L3 5 Z" fill="#2575fc"/>
                    </marker>
                    <marker id="arrow-warn" viewBox="0 0 10 10" markerWidth="5.5" markerHeight="5.5" refX="8" refY="5" orient="auto">
                      <path d="M1 1.5 L8.5 5 L1 8.5 L3 5 Z" fill="#fbbf24"/>
                    </marker>
                    <marker id="arrow-bad" viewBox="0 0 10 10" markerWidth="5.5" markerHeight="5.5" refX="8" refY="5" orient="auto">
                      <path d="M1 1.5 L8.5 5 L1 8.5 L3 5 Z" fill="#fb7185"/>
                    </marker>
                    <filter id="pkt-glow" x="-60%" y="-60%" width="220%" height="220%">
                      <feGaussianBlur stdDeviation="2.5" result="blur"/>
                      <feMerge>
                        <feMergeNode in="blur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>
                  <g id="edges"></g>
                  <path id="draftWire" className="draft-wire" visibility="hidden" markerEnd="url(#arrow-ok)"/>
                  <g id="packets"></g>
                  <circle id="packet" r="6" visibility="hidden"/>
                </svg>
                <div id="nodes"></div>
              </div>
              <div id="rampBanner" className="ramp-banner" hidden></div>
              <div id="emptyPrompt" className="empty-prompt">
                <strong>Blank Architecture Canvas</strong>
                <span>Drag components from the <b>Component Palette</b> below (start with <b>Client</b>). Click any node and drag its <b>→ arrow handle</b> onto another node to connect.</span>
              </div>
              <div id="hint" role="status">Drag components onto the canvas, then drag a node's → handle onto another node to connect.</div>
              <div className="zoom-bar" aria-label="Canvas zoom controls">
                <button type="button" id="zoomOut" title="Zoom out (−)">−</button>
                <button type="button" id="zoomReset" title="Reset zoom to 100%">100%</button>
                <button type="button" id="zoomIn" title="Zoom in (+)">+</button>
              </div>
            </div>

            <div className="palette-wrap">
              <div className="palette-head">
                <strong>Component Palette</strong>
                <small>Drag or click any component to add. Click a node and drag its <b>→</b> arrow handle onto another node to connect.</small>
              </div>
              <div className="palette">
                {Object.keys(types).map((type) => {
                  const { label, icon, color, desc, cap, cost } = getDomainNodeInfo(type, challenge.category, types);
                  return (
                    <button
                      key={type}
                      type="button"
                      className="pal-chip"
                      draggable
                      style={{ '--chip-color': color }}
                      title={`${label} — ${desc}`}
                      onClick={() => controller.current?.addFromPalette(type)}
                      onDragStart={(event) => controller.current?.dragFromPalette(event, type)}
                    >
                      <span className="pal-chip__icon" aria-hidden="true">{icon}</span>
                      <span className="pal-chip__meta">
                        <span className="pal-chip__name">{label}</span>
                        <span className="pal-chip__cap">{cap ? `${(cap / 1000).toFixed(cap % 1000 ? 1 : 0)}k/s · $${cost}` : 'Source'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <aside>
            <LabScorecard challenge={challenge} score={score} />

            <section className="panel ai-panel">
              <div className="panel-head">
                <h2>AI Architect Feedback</h2>
                <button id="askAi" className="mini-btn" title="Re-analyze current topology with local Ollama">↻ Analyze</button>
              </div>
              <div id="aiMeta" className="ai-meta">Click ⚡ Run Test Suite to ramp traffic from low to peak and get live Ollama feedback.</div>
              <div id="aiFeedback" className="ai-body"></div>
            </section>

            <section className="panel">
              <h2 id="nodeTitle">Component Inspector</h2>
              <div id="inspector"></div>
            </section>

            <details className="panel trace">
              <summary>Single Request Packet Trace (GET / POST / Retry)</summary>
              <div className="trace-body">
                <label htmlFor="scenario">Scenario</label>
                <select id="scenario" name="scenario">
                  <option value="read">GET · View Product</option>
                  <option value="order">POST · Place Order</option>
                  <option value="retry">POST · Timeout &amp; Retry</option>
                </select>
                <div className="actions">
                  <button className="primary" id="run">Run Trace</button>
                  <button id="step">Step</button>
                  <button id="clear">Stop / Clear</button>
                </div>
                <div id="summary" role="status">No request run yet</div>
                <ol id="log" aria-live="polite"></ol>
              </div>
            </details>
          </aside>
        </section>
    </div>
  );
}
