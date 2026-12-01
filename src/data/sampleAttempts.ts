import { ExamAttempt, SubjectArea, SUBJECT_CONFIGS } from '../types/exam';

const SAMPLE_PREFIX = 'sample-demo-attempt-';

export const SAMPLE_ATTEMPT_COUNT = 6;

export function isSampleAttempt(attempt: Pick<ExamAttempt, 'id'>): boolean {
  return typeof attempt.id === 'string' && attempt.id.startsWith(SAMPLE_PREFIX);
}

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(19, 30, 0, 0);
  return d.toISOString();
}

export function createSampleAttempts(): ExamAttempt[] {
  const rows: {
    subject: SubjectArea;
    year: number;
    month: ExamAttempt['month'];
    score: number;
    totalQuestions: number;
    timeSpentSeconds: number;
    daysAgo: number;
    idx: number;
  }[] = [
    { subject: 'MSTC', year: 2024, month: 'April', score: 48, totalQuestions: 75, timeSpentSeconds: 13200, daysAgo: 28, idx: 1 },
    { subject: 'HPGE', year: 2024, month: 'April', score: 34, totalQuestions: 50, timeSpentSeconds: 9900, daysAgo: 26, idx: 1 },
    { subject: 'PSAD', year: 2024, month: 'April', score: 49, totalQuestions: 75, timeSpentSeconds: 14800, daysAgo: 24, idx: 1 },
    { subject: 'MSTC', year: 2024, month: 'November', score: 52, totalQuestions: 66, timeSpentSeconds: 12100, daysAgo: 10, idx: 2 },
    { subject: 'HPGE', year: 2024, month: 'November', score: 35, totalQuestions: 46, timeSpentSeconds: 8800, daysAgo: 7, idx: 2 },
    { subject: 'PSAD', year: 2024, month: 'November', score: 56, totalQuestions: 75, timeSpentSeconds: 13900, daysAgo: 4, idx: 2 },
  ];

  return rows.map((r, i) => {
    const ratingPercentage = Math.round((r.score / r.totalQuestions) * 10000) / 100;
    return {
      id: `${SAMPLE_PREFIX}${i + 1}`,
      attemptIndexInSubject: r.idx,
      subject: r.subject,
      year: r.year,
      month: r.month,
      source: 'Gillesania',
      date: isoDaysAgo(r.daysAgo),
      timeSpentSeconds: r.timeSpentSeconds,
      timerMode: 'exam_timer',
      isInteractive: true,
      userAnswers: {},
      score: r.score,
      totalQuestions: r.totalQuestions,
      ratingPercentage,
      passedArea: ratingPercentage >= SUBJECT_CONFIGS[r.subject].passingRate * 0 + 50,
    };
  });
}
