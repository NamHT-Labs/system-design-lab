const LABELS = { pass: 'PASS', fail: 'FAIL', invalid: 'INVALID', pending: 'NOT RUN', running: 'RUNNING', fixed: 'FIXED', regressed: 'REGRESSION', added: 'NEW TEST' };

export function ResultBadge({ status = 'pending', children }) {
  return <span className="pg-badge" data-status={status}>{children || LABELS[status]}</span>;
}

const FIELDS = { capacity: 'Capacity', latency: 'Processing latency', skipOffline: 'Routing' };

function formatValue(key, value) {
  if (key === 'capacity') return value === '' ? 'Unlimited' : `${value.toLocaleString()} RPS`;
  if (key === 'latency') return `${value} ms`;
  if (value === undefined) return 'Default routing';
  return value ? 'Skip offline next hops' : 'Include offline next hops';
}

export function FixChanges({ changes, name, onLocate }) {
  return changes.map(({ id, patch, source, reason }) => (
    <div key={id} className="pg-fix-change">
      <div className="pg-actions">
        <strong>{name(id)}</strong>
        {onLocate && <button onClick={() => onLocate(id)}>Locate node</button>}
      </div>
      <dl className="pg-fix-values">
        {Object.entries(patch).map(([key, value]) => (
          <div key={key}>
            <dt>{FIELDS[key]}</dt>
            <dd><span className="pg-fix-before"><small>Before</small> {formatValue(key, source[key])}</span>
              <span aria-hidden="true">→</span><span className="pg-fix-after"><small>After</small> {formatValue(key, value)}</span></dd>
          </div>
        ))}
      </dl>
      {reason && <small>{reason}</small>}
    </div>
  ));
}
