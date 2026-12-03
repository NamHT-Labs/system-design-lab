'use client';

import { useState } from 'react';
import { COMPARISON_TABLES } from '@/data/cheatsheets';

export default function CheatsheetsView({ modules, lessons, onSelectLesson }) {
  const [filter, setFilter] = useState('all');

  return (
    <div className="subview">
      <div className="lesson-head" style={{ marginBottom: 0 }}>
        <div>
          <div className="lesson-head__crumb">Code to Scale · Quick Reference</div>
          <h1 className="lesson-head__title">System Design Cheatsheets</h1>
          <p className="lesson-head__sub">
            Architecture trade-off matrices, latency numbers every engineer should know, and an index of all 20 Code to Scale modules.
          </p>
        </div>
        <div className="tags">
          <button
            className={`tag ${filter === 'all' ? 'tag--mint' : 'tag--sand'}`}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            className={`tag ${filter === 'tables' ? 'tag--mint' : 'tag--sand'}`}
            onClick={() => setFilter('tables')}
          >
            Comparison Tables
          </button>
          <button
            className={`tag ${filter === 'modules' ? 'tag--mint' : 'tag--sand'}`}
            onClick={() => setFilter('modules')}
          >
            20 Course Modules
          </button>
        </div>
      </div>

      {(filter === 'all' || filter === 'tables') &&
        COMPARISON_TABLES.map((tbl) => (
          <section className="paper-box" key={tbl.title}>
            <h2>{tbl.title}</h2>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <table className="cheat-table">
                <thead>
                  <tr>
                    {tbl.cols.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tbl.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((cell, j) => (
                        <td key={j} style={j === 0 ? { fontWeight: 700, color: 'var(--ink)' } : undefined}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

      {(filter === 'all' || filter === 'modules') && (
        <section>
          <div className="eyebrow" style={{ marginBottom: 10 }}>
            Quick Summary of All 20 Code to Scale Modules
          </div>
          <div className="cheat-grid">
            {modules.map((mod, mIdx) => {
              const modLessons = lessons.filter((l) => l.moduleIndex === mIdx);
              return (
                <article className="cheat-card" key={mod.code}>
                  <div className="cheat-card__head">
                    <h3>
                      {mod.code}. {mod.title}
                    </h3>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: mod.color,
                        border: '1px solid var(--ink)',
                        flexShrink: 0,
                      }}
                    />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>{mod.topics}</div>
                  <ul>
                    {modLessons.map((l) => (
                      <li key={l.id}>
                        <button
                          onClick={() => onSelectLesson(l.id)}
                          style={{
                            background: 'transparent',
                            border: 0,
                            padding: 0,
                            textAlign: 'left',
                            textDecoration: 'underline',
                            textUnderlineOffset: 3,
                            fontWeight: 700,
                          }}
                        >
                          {l.title}
                        </button>
                        {' — '}
                        {l.subtitle}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
