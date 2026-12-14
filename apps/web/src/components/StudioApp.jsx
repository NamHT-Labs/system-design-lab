'use client';

import { LESSONS, MODULES } from '@/data/curriculum';
import { useStudioState } from '@/hooks/useStudioState';
import { useKeyboardNav } from '@/hooks/useKeyboardNav';
import Topbar from '@/components/layout/Topbar';
import Sidebar from '@/components/layout/Sidebar';
import LearnView from '@/components/learn/LearnView';
import LessonSessionsPanel from '@/components/LessonSessionsPanel';
import CaseStudiesView from '@/components/cases/CaseStudiesView';
import PracticeView from '@/components/practice/PracticeView';
import ToolsHub from '@/components/tools/ToolsHub';
import LabView from '@/components/lab/LabView';
import CommandPalette from '@/components/common/CommandPalette';

export default function StudioApp({ initialLessonId }) {
  const s = useStudioState(initialLessonId);

  useKeyboardNav({
    enabled: !s.cmdOpen && s.tab === 'learn',
    onNext: s.handleNextStep,
    onPrev: s.handlePrevStep,
    onReplay: s.replay,
    onTogglePause: s.togglePause,
    onToggleCmd: () => s.setCmdOpen((v) => !v),
    onEscape: () => {
      s.setCmdOpen(false);
      s.setSelectedNode(null);
      s.setMobileMenu(false);
    },
  });

  return (
    <div className="window">
      <Topbar
        tab={s.tab}
        onSwitchTab={s.switchTab}
        dark={s.dark}
        onToggleTheme={s.toggleTheme}
        sidebarHidden={s.sidebarHidden}
        onToggleSidebar={() => s.setSidebarHidden((v) => !v)}
        onToggleMobileMenu={() => s.setMobileMenu((v) => !v)}
        onOpenSearch={() => s.setCmdOpen(true)}
      />

      <div
        className={`workspace-grid workspace-grid--wide ${s.sidebarHidden ? 'workspace-grid--collapsed' : ''}`}
      >
        {!s.sidebarHidden && (
          <Sidebar
            modules={MODULES}
            lessons={s.visibleLessons}
            allLessonsCount={LESSONS.length}
            trackId={s.trackId}
            onChangeTrack={s.setTrackId}
            activeLessonId={s.lesson.id}
            completed={s.completed}
            expandedMods={s.expandedMods}
            progressOpen={s.progressOpen}
            mobileMenu={s.mobileMenu}
            tab={s.tab}
            onToggleModule={s.toggleModule}
            onToggleProgress={() => s.setProgressOpen((v) => !v)}
            onSelectLesson={s.selectLesson}
            onExportProgress={s.exportProgress}
            onImportProgress={s.importProgress}
          />
        )}

        <main className={`sheet ${s.tab !== 'lab' ? 'sheet--scroll' : ''}`}>
          {s.tab === 'learn' && (
            <>
              <LearnView
                lesson={s.lesson}
                moduleInfo={s.moduleInfo}
                lessonPosInMod={s.lessonPosInMod}
                modLessonsCount={s.modLessons.length || 1}
                step={s.step}
                stepIndex={s.stepIndex}
                isLastStep={s.isLastStep}
                isLessonCompleted={s.isLessonCompleted}
                dark={s.dark}
                paused={s.paused}
                replayKey={s.replayKey}
                selectedNode={s.selectedNode}
                onSelectNode={s.setSelectedNode}
                onReplay={s.replay}
                onTogglePause={s.togglePause}
                onGoStep={s.goStep}
                onPrevStep={s.handlePrevStep}
                onNextStep={s.handleNextStep}
                onOpenPractice={() => s.switchTab('practice')}
              />
              <LessonSessionsPanel lessonSlug={s.lesson.id} />
            </>
          )}

          {s.tab === 'cases' && (
            <CaseStudiesView dark={s.dark} onStartMock={s.launchMockInterview} />
          )}

          {s.tab === 'practice' && (
            <PracticeView
              lesson={s.lesson}
              moduleInfo={s.moduleInfo}
              onOpenLab={() => s.switchTab('lab')}
              onNextLesson={() => s.nextLesson && s.selectLesson(s.nextLesson.id, 'learn')}
              hasNext={Boolean(s.nextLesson)}
              isCompleted={s.isLessonCompleted}
              onMarkComplete={() => s.markComplete(s.lesson.id)}
            />
          )}

          {s.tab === 'tools' && (
            <ToolsHub
              modules={MODULES}
              lessons={LESSONS}
              initialTool={s.toolSubTab}
              mockCaseId={s.mockCaseId}
              onSelectLesson={(id) => s.selectLesson(id, 'learn')}
            />
          )}

          {s.labMounted && (
            <LabView
              lesson={s.lesson}
              hidden={s.tab !== 'lab'}
              onBackToLesson={() => s.switchTab('learn')}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={s.cmdOpen}
        onClose={() => s.setCmdOpen(false)}
        lessons={LESSONS}
        modules={MODULES}
        recentIds={s.recentIds}
        onSelectLesson={(id) => s.selectLesson(id, 'learn')}
      />
    </div>
  );
}
