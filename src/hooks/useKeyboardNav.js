'use client';

import { useEffect } from 'react';

export function useKeyboardNav({
  enabled,
  onNext,
  onPrev,
  onReplay,
  onTogglePause,
  onToggleCmd,
  onEscape,
}) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onToggleCmd();
        return;
      }
      if (e.key === 'Escape') {
        onEscape();
        return;
      }
      const tag = e.target?.tagName;
      if (!enabled || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onPrev();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        onReplay();
      } else if (e.key === ' ') {
        e.preventDefault();
        onTogglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onNext, onPrev, onReplay, onTogglePause, onToggleCmd, onEscape]);
}
