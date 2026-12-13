import { buildTestCases } from '../../../public/lab/engine.mjs';

export default function LabScorecard({ challenge, score }) {
  const { rows, running, suite } = score;
  const report = suite?.peakReport;
  const verdict = suite
    ? `${suite.allPassed ? 'ACCEPTED' : 'FAILED'} (${suite.passedCount}/${suite.totalCount})`
    : running ? 'RUNNING...' : 'NOT RUN';
  const status = suite ? (suite.allPassed ? 'pass' : 'fail') : '';
  const metrics = [
    ['PEAK RPS', report && `${report.achievedRps.toLocaleString()} / ${report.targetRps.toLocaleString()}`],
    ['PEAK P95', report && (report.p95Ms >= 9999 ? 'TIMEOUT' : `${report.p95Ms} ms`)],
    ['ERROR RATE', report && `${report.errorPct}%`],
    ['EST. COST', report && `$${report.totalCostUsd}/mo`],
  ];

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Test Suite (Low → Peak)</h2>
        <span className={`verdict ${status}`} role="status">{verdict}</span>
      </div>
      <ol className="tc-list">
        {buildTestCases(challenge).map((item) => {
          const row = rows[item.id];
          return (
            <li key={item.id} className={`tc-item ${row?.state ?? ''}`}>
              <span>{row?.label ?? `○ ${item.name}`}</span>
              <span className="tc-item__meta">{row?.meta ?? `${item.rps.toLocaleString()} RPS`}</span>
            </li>
          );
        })}
      </ol>
      <div className="score-grid">
        {metrics.map(([label, value]) => (
          <div className="score-kpi" key={label}><small>{label}</small><strong>{value ?? '—'}</strong></div>
        ))}
      </div>
      <ul className="checklist">
        {report?.checks.map((check) => (
          <li key={check.label} className={check.pass ? 'pass' : 'fail'}>
            <span>{check.pass ? '✓' : '✗'} {check.label}</span>
            <span className="chk-tag">{check.detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
