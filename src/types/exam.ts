export type SubjectArea = 'MSTC' | 'HPGE' | 'PSAD';

export type ExamMonth = 'March' | 'April' | 'May' | 'October' | 'November';

export type ReferenceSource = 'Gillesania' | 'Besavilla';

export const REFERENCE_SOURCES: ReferenceSource[] = ['Gillesania', 'Besavilla'];

export const REFERENCE_SOURCE_META: Record<
  ReferenceSource,
  { label: string; badge: string; blurb: string }
> = {
  Gillesania: {
    label: 'Gillesania',
    badge: 'PRC Compilations',
    blurb: 'Board compilations with A–D keys & booklet worked solutions',
  },
  Besavilla: {
    label: 'Besavilla',
    badge: 'Solved Problems',
    blurb: 'Reveal-and-self-mark worked problems & conceptual items',
  },
};

export type TimerMode = 'exam_timer' | 'stopwatch' | 'no_limit';

export type ExamMode = 'interactive' | 'non_interactive';

export const SELF_MARK_SOLVED = 'A' as const;
export const SELF_MARK_MISSED = 'B' as const;

export interface SubjectConfig {
  id: SubjectArea;
  name: string;
  fullName: string;
  weight: number;
  weightPercent: number;
  defaultMinutes: number;
  passingRate: number;
  colorClass: string;
  accentHex: string;
}

export const SUBJECT_CONFIGS: Record<SubjectArea, SubjectConfig> = {
  MSTC: {
    id: 'MSTC',
    name: 'MSTC',
    fullName: 'Mathematics, Surveying & Transportation Engineering',
    weight: 0.35,
    weightPercent: 35,
    defaultMinutes: 300,
    passingRate: 70,
    colorClass: 'amber',
    accentHex: '#f59e0b',
  },
  HPGE: {
    id: 'HPGE',
    name: 'HPGE',
    fullName: 'Hydraulics & Geotechnical Engineering',
    weight: 0.3,
    weightPercent: 30,
    defaultMinutes: 240,
    passingRate: 70,
    colorClass: 'sky',
    accentHex: '#38bdf8',
  },
  PSAD: {
    id: 'PSAD',
    name: 'PSAD',
    fullName: 'Structural Engineering & Construction',
    weight: 0.35,
    weightPercent: 35,
    defaultMinutes: 360,
    passingRate: 70,
    colorClass: 'emerald',
    accentHex: '#10b981',
  },
};

export interface QuestionOption {
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
  image?: string;
}

export interface QuestionSolution {
  summary: string;
  formulas?: string[];
  steps: string[];
  finalAnswer: string;
  pageNumber?: number;
  pageNumberEnd?: number;
  images?: string[];
  note?: string;
}

export interface Question {
  id: string;
  number: number;
  pageNumber?: number;
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  category: string;
  text: string;
  options: QuestionOption[];
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  workedSolution?: boolean;
  keyPending?: boolean;
  referenceSource?: ReferenceSource;
  figureSvg?: string;
  figureCaption?: string;
  topicId?: string;
  situation?: number | string;
  situationText?: string;
  solution: QuestionSolution;
}

export interface ExamAttempt {
  id: string;
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  source?: ReferenceSource;
  date: string;
  timeSpentSeconds: number;
  timerMode: TimerMode;
  isInteractive: boolean;
  userAnswers: Record<string, string>;
  score: number;
  totalQuestions: number;
  ratingPercentage: number;
  passedArea: boolean;
  attemptIndexInSubject?: number;
  scratchpadId?: string;
}

export interface PairedCycle {
  cycleNumber: number;
  mstcAttempt?: ExamAttempt;
  hpgeAttempt?: ExamAttempt;
  psadAttempt?: ExamAttempt;
  mstc?: ExamAttempt;
  hpge?: ExamAttempt;
  psad?: ExamAttempt;
  isComplete: boolean;
  isPassed: boolean;
  compositeRating: number | null;
  overallGwa?: number;
  gwa?: number;
  passedBoard?: boolean;
  failureReason?: string;
  status?: 'PASSED' | 'REMOVAL' | 'FAILED' | 'IN_PROGRESS';
}

export interface PausedExamSession {
  id?: string;
  key?: string;
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  source?: ReferenceSource;
  timerMode: TimerMode;
  examMode: ExamMode;
  customMinutes?: number;
  userAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>;
  flaggedIds?: string[];
  flaggedQuestions?: Record<string, boolean>;
  currentIndex: number;
  remainingSeconds?: number;
  timeLeftSeconds?: number;
  elapsedSeconds?: number;
  secondsElapsed: number;
  pausedAt?: string;
  savedAt: string;
  totalQuestions: number;
  answeredCount: number;
  scratchpadId?: string;
}
