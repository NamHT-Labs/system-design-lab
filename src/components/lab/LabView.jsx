'use client';

function resolveLabPreset(lesson) {
  const id = lesson?.id || '';
  if (id.includes('cache') || id.includes('cdn') || id.includes('replication') || lesson?.moduleIndex === 7) {
    return {
      scenario: 'read',
      hint: 'Preset: Run GET twice to observe Cache MISS (DB read) vs Cache HIT (2 ms).',
      label: 'Caching Preset (GET · View Product)',
    };
  }
  if (id.includes('idempotency') || id.includes('retry') || id.includes('handling-failures')) {
    return {
      scenario: 'retry',
      hint: 'Preset: Run POST Timeout & Retry to watch Idempotency-Key prevent double commit.',
      label: 'Idempotency Preset (POST · Timeout & Retry)',
    };
  }
  if (id.includes('load-balanc') || id.includes('spof') || id.includes('scalability')) {
    return {
      scenario: 'read',
      hint: 'Preset: Click Order API #3 → Simulate Failure, then run GET to watch LB failover.',
      label: 'Failover Preset (Toggle API #3 Offline)',
    };
  }
  return {
    scenario: 'order',
    hint: 'Preset: Run POST Order — or take Queue/Worker offline to watch Outbox buffering.',
    label: 'Async & Outbox Preset (POST · Place Order)',
  };
}

export default function LabView({ lesson, hidden, onBackToLesson }) {
  const preset = resolveLabPreset(lesson);
  const src = `/sandbox.html?scenario=${preset.scenario}&hint=${encodeURIComponent(preset.hint)}`;

  return (
    <div className="lab-frame-wrap" hidden={hidden}>
      <div className="lesson-head" style={{ marginBottom: 4 }}>
        <div>
          <div className="lesson-head__crumb">
            Interactive 3D Lab · Context: {lesson.title} · {preset.label}
          </div>
          <h1 className="lesson-head__title" style={{ fontSize: 22 }}>
            Design Lab — Order System Simulator
          </h1>
        </div>
        <button className="btn-pop" style={{ height: 32, padding: '0 12px' }} onClick={onBackToLesson}>
          ← Back to Lesson
        </button>
      </div>
      <iframe key={preset.scenario} className="lab-frame" title="Code to Scale 3D Design Lab" src={src} />
    </div>
  );
}
