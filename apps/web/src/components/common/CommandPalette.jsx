'use client';

import { useEffect, useRef, useState } from 'react';
import { normalizeText } from '@/lib/text';

export default function CommandPalette({
  open,
  onClose,
  lessons,
  modules,
  recentIds,
  onSelectLesson,
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const q = normalizeText(query.trim());
  const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
  const recentLessons = recentIds.map((id) => byId[id]).filter(Boolean).slice(0, 4);

  const filtered = q
    ? lessons.filter((l) => {
        const mod = modules[l.moduleIndex];
        const haystack = `${l.title} ${l.subtitle} ${mod?.title || ''} ${(l.tags || []).join(' ')} ${(l.learnGoals || []).join(' ')}`;
        return normalizeText(haystack).includes(q);
      })
    : lessons;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search lessons and concepts"
      onClick={onClose}
    >
      <div className="cmd-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <span aria-hidden="true">⌕</span>
          <input
            ref={inputRef}
            id="cmd-search-input"
            name="search"
            className="cmd-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lessons or concepts (e.g. CAP, Sharding, Cache, Raft)..."
          />
          <span className="kbd">ESC</span>
        </div>

        <div className="cmd-results">
          {!q && recentLessons.length > 0 && (
            <>
              <div className="cmd-section">Recent</div>
              {recentLessons.map((lesson) => {
                const mod = modules[lesson.moduleIndex];
                return (
                  <button
                    key={`recent-${lesson.id}`}
                    className="cmd-item"
                    onClick={() => {
                      onSelectLesson(lesson.id);
                      onClose();
                    }}
                  >
                    <div>
                      <div className="cmd-item__title">{lesson.title}</div>
                      <div className="cmd-item__sub">
                        {mod?.code}. {mod?.title} · {lesson.steps.length} steps
                      </div>
                    </div>
                    <span className="tag tag--mint">{lesson.difficulty}</span>
                  </button>
                );
              })}
            </>
          )}

          <div className="cmd-section">
            {q ? `Results (${filtered.length})` : `All Lessons (${lessons.length})`}
          </div>

          {filtered.length === 0 ? (
            <div style={{ padding: '18px 10px', color: 'var(--muted)', textAlign: 'center' }}>
              No lessons found matching &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((lesson) => {
              const mod = modules[lesson.moduleIndex];
              return (
                <button
                  key={lesson.id}
                  className="cmd-item"
                  onClick={() => {
                    onSelectLesson(lesson.id);
                    onClose();
                  }}
                >
                  <div>
                    <div className="cmd-item__title">{lesson.title}</div>
                    <div className="cmd-item__sub">
                      {mod?.code}. {mod?.title} — {lesson.subtitle}
                    </div>
                  </div>
                  <span className="tag tag--sand">{lesson.duration}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
