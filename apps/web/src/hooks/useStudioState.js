'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { LESSONS, MODULES } from '@/data/curriculum';
import { filterLessonsByTrack } from '@/data/tracks';
import { readJsonStorage, readStorage, writeJsonStorage, writeStorage } from '@/lib/storage';

const DEFAULT_LESSON_ID = 'load-balancing';

export function useStudioState(initialLessonId) {
  const startLesson =
    (initialLessonId && LESSONS.find((l) => l.id === initialLessonId)) ||
    LESSONS.find((l) => l.id === DEFAULT_LESSON_ID) ||
    LESSONS[0];

  const [tab, setTab] = useState('learn');
  const [toolSubTab, setToolSubTab] = useState('estimator');
  const [mockCaseId, setMockCaseId] = useState('flash-sale-engine');
  const [trackId, setTrackId] = useState('all');
  const [lessonId, setLessonId] = useState(startLesson.id);
  const [stepIndex, setStepIndex] = useState(initialLessonId ? 0 : 1);
  const [paused, setPaused] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [selectedNode, setSelectedNode] = useState(null);
  const [dark, setDark] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [progressOpen, setProgressOpen] = useState(true);
  const [labMounted, setLabMounted] = useState(false);
  const [completed, setCompleted] = useState([]);
  const [recentIds, setRecentIds] = useState([startLesson.id, 'course-introduction']);
  const [expandedMods, setExpandedMods] = useState(() => new Set([0, 2, 4, startLesson.moduleIndex]));
  const [hydrated, setHydrated] = useState(false);

  const visibleLessons = useMemo(() => filterLessonsByTrack(LESSONS, trackId), [trackId]);

  const lesson = useMemo(
    () => LESSONS.find((l) => l.id === lessonId) || LESSONS[0],
    [lessonId]
  );
  const moduleInfo = MODULES[lesson.moduleIndex];
  const modLessons = useMemo(
    () => visibleLessons.filter((l) => l.moduleIndex === lesson.moduleIndex),
    [visibleLessons, lesson.moduleIndex]
  );
  const lessonPosInMod = Math.max(1, modLessons.findIndex((l) => l.id === lesson.id) + 1);
  const step = lesson.steps[stepIndex] || lesson.steps[0];
  const isLastStep = stepIndex >= lesson.steps.length - 1;
  const nextLesson = LESSONS[lesson.index + 1] || null;

  useEffect(() => {
    const savedTheme = readStorage('theme', 'light');
    const isDark = savedTheme === 'dark';
    setDark(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

    const savedCompleted = readJsonStorage('completed', []);
    if (Array.isArray(savedCompleted)) {
      setCompleted(savedCompleted.filter((id) => LESSONS.some((l) => l.id === id)));
    }
    const savedRecent = readJsonStorage('recent', []);
    if (Array.isArray(savedRecent) && savedRecent.length > 0) {
      setRecentIds(savedRecent);
    }

    const savedTrack = readStorage('track', 'all');
    if (savedTrack) setTrackId(savedTrack);

    // Restore last active lesson, step, and tab when entering Studio without a specific /learn/[slug] deep link
    if (!initialLessonId) {
      const savedSession = readJsonStorage('session', null);
      if (savedSession && typeof savedSession === 'object') {
        const found = savedSession.lessonId && LESSONS.find((l) => l.id === savedSession.lessonId);
        if (found) {
          setLessonId(found.id);
          setExpandedMods((prev) => new Set([...prev, found.moduleIndex]));
          const maxStep = Math.max(0, (found.steps?.length || 1) - 1);
          const restoredStep = Math.max(0, Math.min(maxStep, Number(savedSession.stepIndex) || 0));
          setStepIndex(restoredStep);
        }
        if (savedSession.tab && ['learn', 'cases', 'practice', 'lab', 'tools'].includes(savedSession.tab)) {
          if (savedSession.tab === 'lab') setLabMounted(true);
          setTab(savedSession.tab);
        }
      }
    }
    setHydrated(true);
  }, [initialLessonId]);

  useEffect(() => {
    if (hydrated) writeJsonStorage('completed', completed);
  }, [completed, hydrated]);

  useEffect(() => {
    if (hydrated) writeJsonStorage('recent', recentIds);
  }, [recentIds, hydrated]);

  useEffect(() => {
    if (hydrated) writeStorage('track', trackId);
  }, [trackId, hydrated]);

  useEffect(() => {
    if (hydrated) {
      writeJsonStorage('session', { lessonId, stepIndex, tab });
    }
  }, [lessonId, stepIndex, tab, hydrated]);

  const toggleTheme = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
      writeStorage('theme', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  const switchTab = useCallback((nextTab) => {
    if (nextTab === 'lab') setLabMounted(true);
    setTab(nextTab);
    setMobileMenu(false);
  }, []);

  const launchMockInterview = useCallback((caseId) => {
    setMockCaseId(caseId);
    setToolSubTab('mock');
    setTab('tools');
    setMobileMenu(false);
  }, []);

  const selectLesson = useCallback((id, targetTab = 'learn') => {
    const found = LESSONS.find((l) => l.id === id);
    if (!found) return;
    setLessonId(id);
    setStepIndex(0);
    setSelectedNode(null);
    setPaused(false);
    setReplayKey((k) => k + 1);
    setMobileMenu(false);
    setExpandedMods((prev) => new Set([...prev, found.moduleIndex]));
    setRecentIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 6));
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        window.history.replaceState(null, '', `/learn/${id}/`);
      } catch {}
    }
    if (targetTab) {
      if (targetTab === 'lab') setLabMounted(true);
      setTab(targetTab);
    }
  }, []);

  const markComplete = useCallback((id) => {
    setCompleted((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const goStep = useCallback((idx) => {
    setStepIndex(idx);
    setSelectedNode(null);
    setReplayKey((k) => k + 1);
  }, []);

  const handleNextStep = useCallback(() => {
    if (!isLastStep) {
      goStep(stepIndex + 1);
    } else {
      markComplete(lesson.id);
      switchTab('practice');
    }
  }, [isLastStep, goStep, stepIndex, markComplete, lesson.id, switchTab]);

  const handlePrevStep = useCallback(() => {
    if (stepIndex > 0) goStep(stepIndex - 1);
  }, [stepIndex, goStep]);

  const replay = useCallback(() => {
    setPaused(false);
    setReplayKey((k) => k + 1);
  }, []);

  const togglePause = useCallback(() => {
    setPaused((p) => !p);
  }, []);

  const toggleModule = useCallback((mIdx) => {
    setExpandedMods((prev) => {
      const next = new Set(prev);
      if (next.has(mIdx)) next.delete(mIdx);
      else next.add(mIdx);
      return next;
    });
  }, []);

  const exportProgress = useCallback(() => {
    const payload = JSON.stringify({ completed, recentIds, exportedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'code-to-scale-progress.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [completed, recentIds]);

  const importProgress = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(data.completed)) {
          setCompleted(data.completed.filter((id) => LESSONS.some((l) => l.id === id)));
        }
      } catch {}
    };
    reader.readAsText(file);
  }, []);

  return {
    tab,
    switchTab,
    toolSubTab,
    setToolSubTab,
    mockCaseId,
    launchMockInterview,
    trackId,
    setTrackId,
    visibleLessons,
    lesson,
    moduleInfo,
    modLessons,
    lessonPosInMod,
    step,
    stepIndex,
    isLastStep,
    nextLesson,
    paused,
    replayKey,
    selectedNode,
    setSelectedNode,
    dark,
    toggleTheme,
    cmdOpen,
    setCmdOpen,
    mobileMenu,
    setMobileMenu,
    sidebarHidden,
    setSidebarHidden,
    progressOpen,
    setProgressOpen,
    labMounted,
    completed,
    isLessonCompleted: completed.includes(lesson.id),
    recentIds,
    expandedMods,
    selectLesson,
    markComplete,
    goStep,
    handleNextStep,
    handlePrevStep,
    replay,
    togglePause,
    toggleModule,
    exportProgress,
    importProgress,
  };
}
