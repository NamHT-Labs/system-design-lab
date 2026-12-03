'use client';

import { useEffect, useState } from 'react';
import CapacityEstimator from './CapacityEstimator';
import MockInterview from './MockInterview';
import CheatsheetsView from '@/components/cheatsheets/CheatsheetsView';

export default function ToolsHub({ modules, lessons, initialTool = 'estimator', mockCaseId, onSelectLesson }) {
  const [sub, setSub] = useState(initialTool);

  useEffect(() => {
    if (initialTool) setSub(initialTool);
  }, [initialTool]);

  return (
    <div className="lesson-flow">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div className="mode-switch" role="tablist" aria-label="Engineering tools">
          <button role="tab" aria-selected={sub === 'estimator'} className={`mode-switch__btn ${sub === 'estimator' ? 'is-active' : ''}`} onClick={() => setSub('estimator')}>
            ⊞ Capacity Estimator
          </button>
          <button role="tab" aria-selected={sub === 'mock'} className={`mode-switch__btn ${sub === 'mock' ? 'is-active' : ''}`} onClick={() => setSub('mock')}>
            ⏱ Mock Interview
          </button>
          <button role="tab" aria-selected={sub === 'cheatsheets'} className={`mode-switch__btn ${sub === 'cheatsheets' ? 'is-active' : ''}`} onClick={() => setSub('cheatsheets')}>
            ☷ Cheatsheets
          </button>
        </div>
      </div>

      {sub === 'estimator' && <CapacityEstimator />}
      {sub === 'mock' && <MockInterview initialCaseId={mockCaseId} />}
      {sub === 'cheatsheets' && (
        <CheatsheetsView modules={modules} lessons={lessons} onSelectLesson={onSelectLesson} />
      )}
    </div>
  );
}
