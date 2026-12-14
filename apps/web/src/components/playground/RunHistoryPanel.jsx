import { useState } from 'react';
import { compareRuns, MAX_SAVED_RUNS } from './runHistory.mjs';
import { FixChanges, ResultBadge } from './ResultDetails';

const KINDS = { manual: 'Run all', 'before-fix': 'Before AI fix', 'after-fix': 'After AI fix' };
const CHANGES = {
  fixed: 'FIXED', regressed: 'REGRESSION', 'still-failing': 'STILL FAILING',
  new: 'NEW TEST', removed: 'REMOVED', edited: 'INPUTS CHANGED', changed: 'STATUS CHANGED',
};

function runName(run) {
  return `Run #${run.sequence} · ${KINDS[run.kind]}`;
}

function CaseResult({ item, label }) {
  if (!item) return <div><strong>{label}</strong><p>Not in this run</p></div>;
  return <div className="pg-history-case">
    <div className="pg-actions"><strong>{label}</strong><ResultBadge status={item.status} /></div>
    <small>{item.input?.toLocaleString()} RPS · target ≥{item.minDelivery}% delivery
      {item.maxLatency !== null ? ` · ≤${item.maxLatency} ms` : ''}</small>
    {item.fault !== 'none' && <small>{item.fault === 'offline' ? 'Offline' : item.fault === 'capacity'
      ? `Remaining capacity ${item.amount}%` : `Added latency ${item.amount} ms`} · {item.affected.join(', ')}</small>}
    {item.delivery !== null && <small>{item.delivery.toFixed(1)}% delivered · {Math.round(item.dropped ?? 0).toLocaleString()} RPS dropped
      {item.latency !== null ? ` · ${item.latency.toFixed(1)} ms path latency` : ''}</small>}
    {item.phases && <details>
      <summary>{item.phases.length} phases · {Math.round(item.droppedRequests || 0).toLocaleString()} requests dropped</summary>
      {item.phases.map((phase, index) => <small key={index}>
        T+{phase.startSeconds}s · {phase.title} · {phase.input?.toLocaleString()} RPS · {phase.status.toUpperCase()}
      </small>)}
    </details>}
    {item.reasons.map((reason, index) => <small className="pg-history-reason" key={index}>{reason}</small>)}
    {item.bottlenecks.map((reason, index) => <small key={index}>{reason}</small>)}
  </div>;
}

export default function RunHistory({ runs }) {
  const [selected, setSelected] = useState('');
  const [compareTo, setCompareTo] = useState('');
  const [filter, setFilter] = useState('all');
  if (!runs.length) return <p>Run all tests to save the first run for comparison.</p>;

  const after = runs.find((run) => run.id === selected) || runs.at(-1);
  const earlier = runs.filter((run) => run.sequence < after.sequence);
  const before = compareTo === 'none' ? null : earlier.find((run) => run.id === compareTo)
    || earlier.find((run) => run.id === after.baselineId) || earlier.at(-1);
  const rows = compareRuns(before, after);
  const changes = before
    ? runs.filter((run) => run.sequence > before.sequence && run.sequence <= after.sequence && run.changes.length)
    : after.changes.length ? [after] : [];
  const visible = rows.filter((row) => filter === 'all' || (filter === 'changed' ? row.change !== 'unchanged' : (row.current?.status || row.previous?.status) === filter));

  return <details className="pg-history">
    <summary>Run History · {runs.length} saved · latest #{runs.at(-1).sequence}</summary>
    <div className="pg-history-controls">
      <label>Run<select value={selected || ''} onChange={(event) => {
        setSelected(event.target.value);
        setCompareTo('');
      }}>
        <option value="">Latest · #{runs.at(-1).sequence}</option>
        {[...runs].reverse().map((run) => <option key={run.id} value={run.id}>{runName(run)}</option>)}
      </select></label>
      <label>Compare with<select value={before?.id || 'none'} onChange={(event) => setCompareTo(event.target.value)}>
        <option value="none">No comparison</option>
        {[...earlier].reverse().map((run) => <option key={run.id} value={run.id}>{runName(run)}</option>)}
      </select></label>
      <label>History filter<select value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="all">All case results</option>
        <option value="changed">Changed cases</option>
        <option value="fail">Failed cases</option>
        <option value="pass">Passed cases</option>
        <option value="invalid">Invalid cases</option>
      </select></label>
    </div>
    <p>{runName(after)} · {new Date(after.now).toLocaleString()}.
      {before && ` Comparing with ${runName(before)}. ${before.design === after.design ? 'Same simulation configuration.' : 'Simulation configuration changed.'}`}
      {after.cases.length > 0 && ` ${after.cases.filter((item) => item.status === 'pass').length} of ${after.cases.length} passed.`}
    </p>
    <div className="pg-actions">
      {before && Object.entries(CHANGES).map(([change, label]) => {
        const count = rows.filter((row) => row.change === change).length;
        return count ? <ResultBadge key={change} status={change === 'new' ? 'added' : change === 'still-failing' ? 'fail' : change}>{count} {label}</ResultBadge> : null;
      })}
    </div>
    {changes.length > 0 && <details className="pg-history-changes">
      <summary>View configuration changes</summary>
      {changes.map((run) => <div key={run.id}>
        <strong>{runName(run)}</strong>
        <FixChanges changes={run.changes.map((change, index) => ({ ...change, id: index }))} name={(index) => run.changes[index].name} />
      </div>)}
    </details>}
    <ul className="pg-history-list">
      {visible.map(({ id, change, previous, current }) => <li key={id}>
        <div className="pg-actions">
          <strong>{current?.title || previous?.title}</strong>
          {CHANGES[change] && <ResultBadge status={change === 'new' ? 'added' : change === 'still-failing' ? 'fail' : change}>{CHANGES[change]}</ResultBadge>}
        </div>
        <div className="pg-history-pair">
          {before && <CaseResult item={previous} label={`Run #${before.sequence}`} />}
          <CaseResult item={current} label={`Run #${after.sequence}`} />
        </div>
      </li>)}
    </ul>
    {visible.length === 0 && <p>No cases match this filter.</p>}
    <small>The latest {MAX_SAVED_RUNS} complete runs per diagram are kept with the project.</small>
  </details>;
}
