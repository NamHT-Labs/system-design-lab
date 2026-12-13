import { CHALLENGES, CHALLENGE_CATEGORIES, buildTestCases } from '../../../public/lab/engine.mjs';

function challengeNumber(challenge) {
  return String(CHALLENGES.indexOf(challenge) + 1).padStart(2, '0');
}

export function ChallengeSpecs({ challenge }) {
  const { workload, targets } = challenge;
  const specs = [
    ['Peak Traffic', `${workload.rps.toLocaleString()} RPS`],
    ['Mix', `${Math.round(workload.readRatio * 100)}% R / ${Math.round((1 - workload.readRatio) * 100)}% W`],
    ...(workload.botRatio ? [['Bot Flood', `${Math.round(workload.botRatio * 100)}%`]] : []),
    ['p95 SLA', `≤ ${targets.maxP95Ms} ms`],
    ['Max Error', `≤ ${targets.maxErrorPct}%`],
    ...(targets.requireZeroSpof ? [['HA', 'Zero SPOF']] : []),
    ...(targets.requireAsync ? [['Async', 'Queue + Worker']] : []),
    ['Budget', `≤ $${targets.maxCostUsd}/mo`],
  ];

  return (
    <div className="challenge-specs">
      {specs.map(([label, value]) => (
        <span key={label} className="spec-chip">{label}: <strong>{value}</strong></span>
      ))}
    </div>
  );
}

export function ChallengeBrief({ challenge, activeCategory, solvedIds, onFilter, onSelect, onStart }) {
  const visible = activeCategory === 'All'
    ? CHALLENGES
    : CHALLENGES.filter((item) => item.category === activeCategory);
  const cases = buildTestCases(challenge);

  return (
    <>
      <div className="brief-toolbar">
        <div className="brief-filters" role="group" aria-label="Filter challenges by category">
          {CHALLENGE_CATEGORIES.map((category) => {
            const count = category === 'All'
              ? CHALLENGES.length
              : CHALLENGES.filter((item) => item.category === category).length;
            const selected = category === activeCategory;
            return (
              <button
                key={category}
                type="button"
                className={`cat-pill ${selected ? 'is-active' : ''}`}
                aria-pressed={selected}
                onClick={() => onFilter(category)}
              >
                {category} ({count})
              </button>
            );
          })}
        </div>
        <span className="solved-pill">{solvedIds.size} / {CHALLENGES.length} Solved</span>
      </div>
      <div className="brief-split">
        <div className="brief-list-col" role="group" aria-label="Select challenge">
          {visible.map((item) => {
            const selected = item.id === challenge.id;
            const solved = solvedIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`brief-row ${selected ? 'is-active' : ''}`}
                aria-pressed={selected}
                onClick={() => onSelect(item.id)}
              >
                <span className="brief-row__top">
                  <span className="brief-row__num">#{challengeNumber(item)} · {item.company}</span>
                  <span className={solved ? 'brief-row__solved' : 'brief-row__num'}>
                    {solved ? '✓ Solved' : item.difficulty}
                  </span>
                </span>
                <strong className="brief-row__title">{item.title}</strong>
                <small className="brief-row__meta">
                  Peak {item.workload.rps.toLocaleString()} RPS · p95 ≤ {item.targets.maxP95Ms} ms · {item.category}
                </small>
              </button>
            );
          })}
        </div>

        <article className="brief-card">
          <div className="brief-card__head">
            <div>
              <span className="brief-eyebrow">
                #{challengeNumber(challenge)} · {challenge.category.toUpperCase()} · {challenge.company.toUpperCase()}
              </span>
              <h1>{challenge.title}</h1>
              <p className="brief-summary">{challenge.summary}</p>
            </div>
            <div className="brief-cta-col">
              <span className="diff-pill">{challenge.difficulty.toUpperCase()} · {cases.length} TEST CASES</span>
              <button type="button" className="primary start-btn" onClick={onStart}>▶ Start Test &amp; Open Canvas</button>
            </div>
          </div>
          <ChallengeSpecs challenge={challenge} />

          <div className="brief-grid">
            <div className="brief-box">
              <h2>1. Requirements &amp; Constraints</h2>
              <ul className="brief-list">
                {challenge.requirements.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div className="brief-box">
              <h2>2. Progressive Test Cases (Low → Peak → Chaos)</h2>
              <p className="brief-sub">When you click <b>Run Test Suite</b>, traffic ramps up stage by stage.</p>
              <ol className="brief-cases">
                {cases.map((item) => (
                  <li key={item.id}><strong>{item.name}</strong><span>{item.rps.toLocaleString()} RPS</span></li>
                ))}
              </ol>
            </div>
          </div>

          <details className="brief-hints">
            <summary>💡 Guided Strategy &amp; Step-by-Step Hints</summary>
            <ol className="brief-list">
              {challenge.hints.map((hint) => <li key={hint}>{hint}</li>)}
            </ol>
          </details>
          <div className="brief-howto">
            Open the canvas, add components from the palette, and drag a node’s arrow to connect it to another node.
            Select <b>Run Test Suite</b> to see the results and architecture feedback.
          </div>
        </article>
      </div>
    </>
  );
}
