'use client';

import { useRef } from 'react';
import { STUDY_TRACKS } from '@/data/tracks';

export default function Sidebar({
  modules,
  lessons,
  allLessonsCount,
  trackId,
  onChangeTrack,
  activeLessonId,
  completed,
  expandedMods,
  progressOpen,
  mobileMenu,
  tab,
  onToggleModule,
  onToggleProgress,
  onSelectLesson,
  onExportProgress,
  onImportProgress,
}) {
  const fileRef = useRef(null);
  const completedInView = lessons.filter((l) => completed.includes(l.id)).length;
  const progressPct = lessons.length ? Math.round((completedInView / lessons.length) * 100) : 0;

  return (
    <aside className={`sidebar ${mobileMenu ? 'is-mobile-open' : ''}`} aria-label="Course curriculum">
      <div className="sidebar__head">
        <div className="sidebar__title">
          <span aria-hidden="true">▤</span>
          <span>Course</span>
        </div>
        <span className="sidebar__count">
          {lessons.length}{lessons.length !== allLessonsCount ? ` / ${allLessonsCount}` : ''} lessons
        </span>
      </div>

      {/* Study Track Selector */}
      <div className="track-select-wrap">
        <label htmlFor="study-track-select" className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>
          Study Track
        </label>
        <select
          id="study-track-select"
          name="study-track"
          className="track-select"
          value={trackId}
          onChange={(e) => onChangeTrack(e.target.value)}
        >
          {STUDY_TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="sidebar__tree">
        {modules.map((mod, mIdx) => {
          const items = lessons.filter((l) => l.moduleIndex === mIdx);
          if (items.length === 0) return null;
          const isOpen = expandedMods.has(mIdx);
          const doneInMod = items.filter((l) => completed.includes(l.id)).length;

          return (
            <div key={mod.code}>
              <button
                className="mod-btn"
                aria-expanded={isOpen}
                onClick={() => onToggleModule(mIdx)}
              >
                <span className={`mod-btn__chev ${isOpen ? 'is-open' : ''}`}>▸</span>
                <span
                  className="mod-btn__folder"
                  style={{ background: mod.color }}
                  aria-hidden="true"
                />
                <span className="mod-btn__name">
                  {mod.code}. {mod.title}
                </span>
                <span className="mod-btn__stat">
                  {doneInMod}/{items.length}
                </span>
              </button>

              {isOpen && (
                <div className="mod-lessons">
                  {items.map((item) => {
                    const isActive = item.id === activeLessonId;
                    const isDone = completed.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        className={`lesson-nav-btn ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => onSelectLesson(item.id, tab === 'tools' || tab === 'cases' ? 'learn' : tab)}
                      >
                        <span className={`lesson-nav-btn__icon ${isDone ? 'is-done' : ''}`}>
                          {isDone ? '✓' : '▭'}
                        </span>
                        <span>{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="progress-card">
        <button
          className="progress-card__head"
          onClick={onToggleProgress}
          aria-expanded={progressOpen}
        >
          <span>PROGRESS</span>
          <span>
            <strong>
              {completedInView} / {lessons.length}
            </strong>{' '}
            {progressOpen ? '▾' : '▴'}
          </span>
        </button>
        <div className="progress-bar-wrap">
          <div className="progress-bar">
            <div className="progress-bar__fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        {progressOpen && (
          <>
            <div className="progress-list">
              {modules.map((mod, mIdx) => {
                const items = lessons.filter((l) => l.moduleIndex === mIdx);
                if (items.length === 0) return null;
                const doneInMod = items.filter((l) => completed.includes(l.id)).length;
                const allDone = doneInMod === items.length;
                return (
                  <button
                    key={`prog-${mod.code}`}
                    className="progress-row"
                    onClick={() => onSelectLesson(items[0].id, 'learn')}
                  >
                    <span className={`progress-row__box ${allDone ? 'is-done' : ''}`}>
                      {allDone ? '✓' : ''}
                    </span>
                    <span className="progress-row__name">{mod.title}</span>
                    <span className="progress-row__stat">
                      {doneInMod}/{items.length}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="progress-io">
              <button type="button" onClick={onExportProgress} title="Export progress JSON">
                ↓ Backup
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} title="Import progress JSON">
                ↑ Restore
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => {
                  onImportProgress(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
