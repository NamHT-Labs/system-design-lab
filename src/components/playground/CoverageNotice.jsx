export default function CoverageNotice({ coverage, onAction, actionLabel }) {
  if (!coverage?.required.length || (!coverage.missing.length && !coverage.unrun.length)) return null;
  return <div className="pg-coverage-warning" role="status">
    <strong>Required readiness checks are incomplete</strong>
    {coverage.missing.length > 0 && <div>Missing: {coverage.missing.map((kind) => coverage.labels[kind]).join('; ')}.</div>}
    {coverage.unrun.length > 0 && <div>Not run: {coverage.unrun.map((kind) => coverage.labels[kind]).join('; ')}.</div>}
    <small>Review can identify gaps before testing. Run the required checks before applying an AI fix.</small>
    {onAction && <button onClick={onAction}>{actionLabel}</button>}
  </div>;
}
