export default function LoadProfileEditor({ test, nodes, onChange }) {
  const newPhase = (index) => ({ title: `Phase ${index}`, input: Math.max(1, test.input), seconds: 60, fault: 'none', affected: [], amount: 0 });
  if (!test.phases) return <button onClick={() => onChange({ phases: [newPhase(1), newPhase(2)] })}>Add traffic timeline</button>;

  function edit(index, patch) {
    onChange({ phases: test.phases.map((phase, item) => item === index ? { ...phase, ...patch } : phase) });
  }

  return <details className="pg-profile-editor">
    <summary>Traffic timeline · {test.phases.length} phases</summary>
    {test.phases.map((phase, index) => <fieldset key={index}>
      <legend>Phase {index + 1}</legend>
      <label>Phase name<input value={phase.title} maxLength={80} onChange={(event) => edit(index, { title: event.target.value })} /></label>
      <label>Phase RPS<input type="number" min="1" value={phase.input} onChange={(event) => edit(index, { input: Number(event.target.value) })} /></label>
      <label>Duration (seconds)<input type="number" min="1" max="86400" value={phase.seconds} onChange={(event) => edit(index, { seconds: Number(event.target.value) })} /></label>
      <label>Phase fault<select value={phase.fault} onChange={(event) => {
        const fault = event.target.value;
        edit(index, { fault, amount: fault === 'capacity' ? 50 : fault === 'latency' ? 100 : 0 });
      }}>
        <option value="none">None</option><option value="offline">Take nodes offline</option>
        <option value="capacity">Reduce capacity</option><option value="latency">Add latency</option>
      </select></label>
      {phase.fault !== 'none' && <label>Affected components<select multiple value={phase.affected}
        onChange={(event) => edit(index, { affected: [...event.target.selectedOptions].map((option) => option.value) })}>
        {nodes.map((node) => <option key={node.id} value={node.id}>{node.name || node.service}</option>)}
      </select></label>}
      {['capacity', 'latency'].includes(phase.fault) && <label>{phase.fault === 'capacity' ? 'Remaining capacity (%)' : 'Extra latency (ms)'}
        <input type="number" min="0" max={phase.fault === 'capacity' ? 100 : 1000000} value={phase.amount}
          onChange={(event) => edit(index, { amount: Number(event.target.value) })} /></label>}
      <button disabled={test.phases.length <= 2} onClick={() => onChange({ phases: test.phases.filter((_, item) => item !== index) })}>Remove phase</button>
    </fieldset>)}
    <div className="pg-actions">
      <button disabled={test.phases.length >= 12} onClick={() => onChange({ phases: [...test.phases, newPhase(test.phases.length + 1)] })}>Add phase</button>
      <button onClick={() => onChange({ phases: undefined })}>Remove timeline</button>
    </div>
  </details>;
}
