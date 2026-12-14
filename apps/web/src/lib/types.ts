export type ThemeMode = 'light' | 'dark';

export interface OllamaProbeResult {
  online: boolean;
  model: string | null;
  models: string[];
}

export type InterviewVerdict = 'pass' | 'clarify' | 'move_on';

export interface InterviewRetryResolution {
  verdict: InterviewVerdict;
  nextRetryCount: number;
  movedOn: boolean;
}

export interface CourseModuleSummary {
  title: string;
  topics: string;
}

export interface CourseTrack {
  id: string;
  title: string;
  shortTitle: string;
  tagline: string;
  status: 'live' | 'planned';
  statusLabel: string;
  level: string;
  accent: string;
  href: string;
  techStack: string[];
  capstone: string;
  modules: CourseModuleSummary[];
  relatedLessonIds?: string[];
}
