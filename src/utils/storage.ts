import {
  ExamAttempt,
  ExamMonth,
  PairedCycle,
  PausedExamSession,
  ReferenceSource,
  SubjectArea,
  SUBJECT_CONFIGS,
} from '../types/exam';
import { createSampleAttempts, isSampleAttempt } from '../data/sampleAttempts';

const ATTEMPTS_STORAGE_KEY = 'ce_board_exam_attempts_v1';
const PAUSED_SESSIONS_STORAGE_KEY = 'ce_board_paused_sessions_v1';

export function getExamStorageBase(
  subject: SubjectArea,
  year: number,
  month: ExamMonth,
  source: ReferenceSource = 'Gillesania'
): string {
  const srcSlug = source === 'Gillesania' ? 'gillesania' : source.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `ce_${subject}_${year}_${month}_${srcSlug}`;
}

export function getSessionKey(
  subject: SubjectArea,
  year: number,
  month: ExamMonth,
  source: ReferenceSource = 'Gillesania'
): string {
  return `${subject}-${year}-${month}-${source}`;
}

export function getStoredAttempts(): ExamAttempt[] {
  try {
    const raw = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamAttempt[]) : [];
  } catch {
    return [];
  }
}

function writeAttempts(list: ExamAttempt[]): void {
  try {
    localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(list));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ce-study-data-dirty'));
    }
  } catch {
    // ignore storage errors
  }
}

export function saveAttempt(attempt: ExamAttempt): ExamAttempt[] {
  const current = getStoredAttempts().filter((a) => !isSampleAttempt(a));
  const sameSubjectCount = current.filter((a) => a.subject === attempt.subject).length;
  const enriched: ExamAttempt = {
    ...attempt,
    attemptIndexInSubject: attempt.attemptIndexInSubject ?? sameSubjectCount + 1,
  };
  const updated = [enriched, ...current];
  writeAttempts(updated);
  return updated;
}

export function clearAllAttempts(): void {
  try {
    localStorage.removeItem(ATTEMPTS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function seedSampleAttempts(): ExamAttempt[] {
  const current = getStoredAttempts().filter((a) => !isSampleAttempt(a));
  const samples = createSampleAttempts();
  const merged = [...current, ...samples];
  writeAttempts(merged);
  return merged;
}

export function removeSampleAttempts(): ExamAttempt[] {
  const kept = getStoredAttempts().filter((a) => !isSampleAttempt(a));
  writeAttempts(kept);
  return kept;
}

export function computePairedCycles(attempts: ExamAttempt[]): PairedCycle[] {
  if (!attempts.length) return [];

  const chronological = [...attempts].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const byArea: Record<SubjectArea, ExamAttempt[]> = {
    MSTC: chronological.filter((a) => a.subject === 'MSTC'),
    HPGE: chronological.filter((a) => a.subject === 'HPGE'),
    PSAD: chronological.filter((a) => a.subject === 'PSAD'),
  };

  const count = Math.max(byArea.MSTC.length, byArea.HPGE.length, byArea.PSAD.length);
  const cycles: PairedCycle[] = [];

  for (let i = 0; i < count; i++) {
    const mstcAttempt = byArea.MSTC[i];
    const hpgeAttempt = byArea.HPGE[i];
    const psadAttempt = byArea.PSAD[i];
    const isComplete = Boolean(mstcAttempt && hpgeAttempt && psadAttempt);

    const composite =
      Math.round(
        ((mstcAttempt?.ratingPercentage ?? 0) * SUBJECT_CONFIGS.MSTC.weight +
          (hpgeAttempt?.ratingPercentage ?? 0) * SUBJECT_CONFIGS.HPGE.weight +
          (psadAttempt?.ratingPercentage ?? 0) * SUBJECT_CONFIGS.PSAD.weight) *
          100
      ) / 100;

    const subMinViolation = [mstcAttempt, hpgeAttempt, psadAttempt].find(
      (a) => a && a.ratingPercentage < 50
    );

    let failureReason: string | undefined;
    let isPassed = false;
    let status: PairedCycle['status'] = 'IN_PROGRESS';

    if (isComplete) {
      if (subMinViolation) {
        failureReason = `${subMinViolation.subject} rating (${subMinViolation.ratingPercentage.toFixed(2)}%) is below the 50.0% area minimum.`;
        status = 'FAILED';
      } else if (composite < 70) {
        failureReason = `Composite GWA (${composite.toFixed(2)}%) is below the 70.0% PRC passing average.`;
        status = composite >= 65 ? 'REMOVAL' : 'FAILED';
      } else {
        isPassed = true;
        status = 'PASSED';
      }
    }

    cycles.push({
      cycleNumber: i + 1,
      mstcAttempt,
      hpgeAttempt,
      psadAttempt,
      mstc: mstcAttempt,
      hpge: hpgeAttempt,
      psad: psadAttempt,
      isComplete,
      isPassed,
      compositeRating: isComplete || mstcAttempt || hpgeAttempt || psadAttempt ? composite : null,
      overallGwa: isComplete ? composite : undefined,
      gwa: isComplete ? composite : undefined,
      passedBoard: isComplete ? isPassed : undefined,
      failureReason,
      status,
    });
  }

  return cycles.reverse();
}

export function getAllPausedSessions(): PausedExamSession[] {
  try {
    const raw = localStorage.getItem(PAUSED_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PausedExamSession[]) : [];
  } catch {
    return [];
  }
}

export function getPausedSession(
  subject: SubjectArea,
  year: number,
  month: ExamMonth,
  source: ReferenceSource = 'Gillesania'
): PausedExamSession | null {
  const key = getSessionKey(subject, year, month, source);
  return (
    getAllPausedSessions().find(
      (s) =>
        s.id === key ||
        s.key === key ||
        (s.subject === subject &&
          s.year === year &&
          s.month === month &&
          (s.source ?? 'Gillesania') === source)
    ) ?? null
  );
}

export function savePausedSession(session: PausedExamSession): void {
  const key = session.id || session.key || getSessionKey(session.subject, session.year, session.month, session.source);
  const normalized: PausedExamSession = {
    ...session,
    id: key,
    key,
    savedAt: session.savedAt || new Date().toISOString(),
  };
  const existing = getAllPausedSessions().filter((s) => (s.id || s.key) !== key);
  try {
    localStorage.setItem(PAUSED_SESSIONS_STORAGE_KEY, JSON.stringify([normalized, ...existing]));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ce-study-data-dirty'));
    }
  } catch {
    // ignore storage errors
  }
}

export function deletePausedSession(
  subject: SubjectArea,
  year: number,
  month: ExamMonth,
  source: ReferenceSource = 'Gillesania'
): void {
  const key = getSessionKey(subject, year, month, source);
  const kept = getAllPausedSessions().filter(
    (s) =>
      s.id !== key &&
      s.key !== key &&
      !(
        s.subject === subject &&
        s.year === year &&
        s.month === month &&
        (s.source ?? 'Gillesania') === source
      )
  );
  try {
    localStorage.setItem(PAUSED_SESSIONS_STORAGE_KEY, JSON.stringify(kept));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ce-study-data-dirty'));
    }
  } catch {
    // ignore
  }
}

export function clearAllPausedSessions(): void {
  try {
    localStorage.removeItem(PAUSED_SESSIONS_STORAGE_KEY);
  } catch {
    // ignore
  }
}
