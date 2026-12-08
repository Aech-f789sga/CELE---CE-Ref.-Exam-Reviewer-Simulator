import type { ExamMode, TimerMode } from '../types/exam';
import { TOPIC_QUESTIONS, topicDefById, type TopicQuestion } from './topicBanks';

export interface SavedDrill {
  id: string;
  topicIds: string[];
  questionIds: string[];
  currentIndex: number;
  userAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>;
  flaggedQuestions: Record<string, boolean>;
  secondsElapsed: number;
  secondsRemaining: number;
  totalQuestions: number;
  totalDurationSeconds: number;
  timerMode: TimerMode;
  examMode: ExamMode;
  savedAt: string;
  ownerId?: string;
}

const KEY_BASE = 'ce_board_saved_drills_v1';
const EVENT_NAME = 'ce_board_saved_drills_changed';
const MAX_SAVED = 12;

function storageKey(ownerId?: string): string {
  return ownerId ? `${KEY_BASE}_${ownerId}` : KEY_BASE;
}

function notify(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
    window.dispatchEvent(new CustomEvent('ce-study-data-dirty'));
  }
}

export function getSavedDrills(ownerId?: string): SavedDrill[] {
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedDrill[]) : [];
  } catch {
    return [];
  }
}

export function onSavedDrillsChanged(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT_NAME, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT_NAME, cb);
    window.removeEventListener('storage', cb);
  };
}

export function saveDrill(
  input: Omit<SavedDrill, 'id' | 'savedAt'> & { id?: string }
): SavedDrill {
  const uniqueTopics = Array.from(new Set(input.topicIds));
  const drill: SavedDrill = {
    ...input,
    topicIds: uniqueTopics,
    id: input.id || `drill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const existing = getSavedDrills(input.ownerId).filter((d) => d.id !== drill.id);
  const next = [drill, ...existing].slice(0, MAX_SAVED);
  try {
    localStorage.setItem(storageKey(input.ownerId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  notify();
  return drill;
}

export function removeSavedDrill(id: string, ownerId?: string): SavedDrill[] {
  const kept = getSavedDrills(ownerId).filter((d) => d.id !== id);
  try {
    localStorage.setItem(storageKey(ownerId), JSON.stringify(kept));
  } catch {
    // ignore
  }
  notify();
  return kept;
}

export function resolveSavedDrill(drill: SavedDrill): TopicQuestion[] | null {
  const byId = new Map(TOPIC_QUESTIONS.map((q) => [q.id, q]));
  const out: TopicQuestion[] = [];
  for (const id of drill.questionIds) {
    const q = byId.get(id);
    if (!q) return null;
    out.push(q);
  }
  return out.length > 0 ? out : null;
}

export function savedDrillAnswered(drill: SavedDrill): number {
  return Object.keys(drill.userAnswers ?? {}).length;
}

export function savedDrillLabel(drill: SavedDrill): string {
  const names = drill.topicIds.map((id) => topicDefById(id)?.name ?? id);
  if (names.length === 0) return 'Topic Drill';
  if (names.length === 1) return names[0];
  return `${names[0]} +${names.length - 1}`;
}

export function savedDrillFullLabel(drill: SavedDrill): string {
  const names = drill.topicIds.map((id) => topicDefById(id)?.name ?? id);
  return names.length > 0 ? names.join(', ') : 'Topic Drill';
}
