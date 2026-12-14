import type {
  ExamAttempt,
  ExamMonth,
  PausedExamSession,
  ReferenceSource,
  SubjectArea,
} from '../types/exam';
import type { DrillResult } from '../data/drillResults';
import type { DifficultyMap } from '../data/itemDifficulty';
import type { SavedDrill } from '../data/savedDrills';
import type {
  Curriculum,
  ProblemSetDef,
  ProgressStore,
  ReviewAreaId,
  ReviewTopic,
  SetProgress,
  SetTopicRange,
} from '../data/progressChecker';
import type { CardsActivity, CardMark, McqQuizState, TermCardsState } from './cardsStorage';

export interface CloudStudyRecord {
  userId: string;
  userEmail?: string;
  version: number;
  updatedAt: string;
  cardsActivity?: CardsActivity;
  progressStore?: ProgressStore;
  drillResults?: DrillResult[];
  savedDrills?: SavedDrill[];
  itemDifficulty?: DifficultyMap;
  pausedSessions?: PausedExamSession[];
  examAttempts?: ExamAttempt[];
  engCardStatusMap?: Record<string, 'unseen' | 'known' | 'learning'>;
  aliasUids?: string[];
  mediaOmittedLocalOnly?: boolean;
}

export const LEGACY_CARD_MARKS_KEY = 'ce_fc_marks_v1';
export const LEGACY_CARD_QUIZ_KEY = 'ce_fc_quiz_stats_v1';
export const LEGACY_ENG_CARD_STATUS_KEY = 'ce_eng_card_status_map';
export const UNNAMESPACED_CARDS_ACTIVITY_KEY = 'ce_board_cards_activity_v1';
export const CLOUD_BACKUP_MAX_BYTES = 720_000;
export const PHOTO_LOCAL_ONLY_PLACEHOLDER = '[Photo saved on device]';

export function sanitizeUidKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'guest';
}

export function buildAliasUidCandidates(
  primaryUid?: string | null,
  email?: string | null,
  extraAliases: readonly string[] = []
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (val?: string | null) => {
    const trimmed = typeof val === 'string' ? val.trim() : '';
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };

  add(primaryUid);
  if (primaryUid) add(sanitizeUidKey(primaryUid));

  for (const alias of extraAliases) {
    add(alias);
    if (alias) add(sanitizeUidKey(alias));
  }

  const normEmail = (email || '').trim().toLowerCase();
  if (normEmail) {
    add(`local_${normEmail}`);
    add(sanitizeUidKey(`local_${normEmail}`));
    add(`manual_${normEmail}`);
    add(sanitizeUidKey(`manual_${normEmail}`));
    add(`user_uid_${normEmail}`);
    add(sanitizeUidKey(`user-uid-${normEmail}`));
    add(`google_uid_${normEmail}`);
    add(sanitizeUidKey(`google-uid-${normEmail}`));
  }

  return out;
}

export function isMeaningfulCardsActivity(act?: CardsActivity | null): boolean {
  if (!act) return false;
  if (Object.keys(act.marks || {}).length > 0) return true;
  if (act.deckActivity && (act.deckActivity.index > 0 || act.deckActivity.cat !== 'all' || act.deckActivity.filter !== 'all' || Boolean(act.deckActivity.cardId))) {
    return true;
  }
  if (act.mcqActivity && (act.mcqActivity.pos > 0 || act.mcqActivity.score.right > 0 || act.mcqActivity.score.wrong > 0)) {
    return true;
  }
  if (act.termCardsActivity && ((act.termCardsActivity.known?.length ?? 0) > 0 || (act.termCardsActivity.review?.length ?? 0) > 0 || act.termCardsActivity.qpos > 0)) {
    return true;
  }
  return false;
}

function emptyCardsActivity(): CardsActivity {
  return {
    activeTab: 'quiz',
    quizMode: 'mcq',
    deckActivity: {
      cat: 'all',
      filter: 'all',
      index: 0,
    },
    marks: {},
    mcqActivity: null,
    termCardsActivity: null,
  };
}

function pickBetterMcq(a: McqQuizState | null, b: McqQuizState | null): McqQuizState | null {
  if (!a) return b;
  if (!b) return a;
  const aProgress = (a.score?.right ?? 0) + (a.score?.wrong ?? 0) + (a.pos ?? 0);
  const bProgress = (b.score?.right ?? 0) + (b.score?.wrong ?? 0) + (b.pos ?? 0);
  if (a.updatedAt && b.updatedAt && a.updatedAt !== b.updatedAt) {
    return a.updatedAt > b.updatedAt ? a : b;
  }
  return aProgress >= bProgress ? a : b;
}

function pickBetterTermCards(a: TermCardsState | null, b: TermCardsState | null): TermCardsState | null {
  if (!a) return b;
  if (!b) return a;
  const aProgress = (a.known?.length ?? 0) + (a.review?.length ?? 0) + (a.qpos ?? 0);
  const bProgress = (b.known?.length ?? 0) + (b.review?.length ?? 0) + (b.qpos ?? 0);
  if (a.updatedAt && b.updatedAt && a.updatedAt !== b.updatedAt) {
    return a.updatedAt > b.updatedAt ? a : b;
  }
  return aProgress >= bProgress ? a : b;
}

export function mergeCardsActivity(
  primary?: Partial<CardsActivity> | null,
  incoming?: Partial<CardsActivity> | null
): CardsActivity {
  const base = emptyCardsActivity();
  const a: CardsActivity = {
    ...base,
    ...(primary ?? {}),
    deckActivity: { ...base.deckActivity, ...(primary?.deckActivity ?? {}) },
    marks: { ...(primary?.marks ?? {}) },
    mcqActivity: primary?.mcqActivity ?? null,
    termCardsActivity: primary?.termCardsActivity ?? null,
  };
  const b: CardsActivity = {
    ...base,
    ...(incoming ?? {}),
    deckActivity: { ...base.deckActivity, ...(incoming?.deckActivity ?? {}) },
    marks: { ...(incoming?.marks ?? {}) },
    mcqActivity: incoming?.mcqActivity ?? null,
    termCardsActivity: incoming?.termCardsActivity ?? null,
  };

  const mergedMarks: Record<string, CardMark> = { ...b.marks, ...a.marks };

  const aDeckUntouched =
    a.deckActivity.cat === 'all' &&
    a.deckActivity.filter === 'all' &&
    a.deckActivity.index === 0 &&
    !a.deckActivity.cardId;
  const deckActivity = aDeckUntouched ? b.deckActivity : a.deckActivity;

  const activeTab =
    a.activeTab === 'quiz' && b.activeTab !== 'quiz' && Object.keys(a.marks).length === 0 && !a.mcqActivity
      ? b.activeTab
      : a.activeTab;

  const quizMode =
    a.quizMode === 'mcq' && b.quizMode === 'cards' && !a.mcqActivity && Boolean(b.termCardsActivity)
      ? b.quizMode
      : a.quizMode;

  const termKnown = Array.from(
    new Set([
      ...(b.termKnown ?? []),
      ...(a.termKnown ?? []),
      ...(a.mcqActivity?.known ?? []),
      ...(b.mcqActivity?.known ?? []),
      ...(a.termCardsActivity?.known ?? []),
      ...(b.termCardsActivity?.known ?? []),
    ])
  ).filter((idx) => !(a.termReview ?? []).includes(idx));

  const knownSet = new Set(termKnown);
  const termReview = Array.from(
    new Set([
      ...(b.termReview ?? []),
      ...(a.termReview ?? []),
      ...(a.mcqActivity?.missed ?? []),
      ...(b.mcqActivity?.missed ?? []),
      ...(a.termCardsActivity?.review ?? []),
      ...(b.termCardsActivity?.review ?? []),
    ])
  ).filter((idx) => !knownSet.has(idx));

  const termFilter =
    a.termFilter && a.termFilter !== 'all' ? a.termFilter : b.termFilter ?? a.termFilter ?? 'all';

  return {
    activeTab,
    quizMode,
    deckActivity,
    marks: mergedMarks,
    termFilter,
    termKnown,
    termReview,
    mcqActivity: pickBetterMcq(a.mcqActivity, b.mcqActivity),
    termCardsActivity: pickBetterTermCards(a.termCardsActivity, b.termCardsActivity),
  };
}

export function parseLegacyFormulaMarks(
  rawMarksJson: string | null,
  rawEngStatusJson?: string | null
): Record<string, CardMark> {
  const out: Record<string, CardMark> = {};

  if (rawEngStatusJson) {
    try {
      const parsed = JSON.parse(rawEngStatusJson) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, val] of Object.entries(parsed)) {
          if (val === 'known') out[id] = 'known';
          else if (val === 'learning' || val === 'review') out[id] = 'review';
        }
      }
    } catch {
      // ignore invalid legacy JSON
    }
  }

  if (rawMarksJson) {
    try {
      const parsed = JSON.parse(rawMarksJson) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, val] of Object.entries(parsed)) {
          if (val === 'known' || val === 'review') {
            out[id] = val;
          }
        }
      }
    } catch {
      // ignore invalid legacy JSON
    }
  }

  return out;
}

function mergeTopicRanges(a: SetTopicRange[] = [], b: SetTopicRange[] = []): SetTopicRange[] {
  if (a.length === 0) return b;
  if (b.length === 0) return a;
  const out = [...a];
  const seen = new Set(a.map((r) => `${r.from}:${r.to}:${r.topicLabel}`));
  for (const r of b) {
    const sig = `${r.from}:${r.to}:${r.topicLabel}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      out.push(r);
    }
  }
  return out;
}

function mergeCurriculum(a?: Curriculum, b?: Curriculum): Curriculum | undefined {
  if (!a) return b;
  if (!b) return a;
  const topicsMap = new Map<string, ReviewTopic>();
  for (const t of b.topics) topicsMap.set(t.id, t);
  for (const t of a.topics) topicsMap.set(t.id, t);

  const setsMap = new Map<string, ProblemSetDef>();
  for (const s of b.sets) setsMap.set(s.id, s);
  for (const s of a.sets) setsMap.set(s.id, s);

  return {
    topics: Array.from(topicsMap.values()),
    sets: Array.from(setsMap.values()),
  };
}

function mergeNoteHtml(primaryHtml?: string, incomingHtml?: string): string | undefined {
  const a = (primaryHtml ?? '').trim();
  const b = (incomingHtml ?? '').trim();
  if (!a) return b || undefined;
  if (!b) return a;
  if (a === b) return a;
  // Prefer local/rich version when the other side replaced photos with the cloud-cap placeholder
  if (b.includes(PHOTO_LOCAL_ONLY_PLACEHOLDER) && !a.includes(PHOTO_LOCAL_ONLY_PLACEHOLDER)) {
    return a;
  }
  if (a.includes(PHOTO_LOCAL_ONLY_PLACEHOLDER) && !b.includes(PHOTO_LOCAL_ONLY_PLACEHOLDER)) {
    return b;
  }
  return a;
}

function emptyProgressStore(): ProgressStore {
  return {
    version: 1,
    sets: {},
    topicDeadlines: {},
    topicStartedAt: {},
    itemCountsZeroed: true,
  };
}

export function isMeaningfulProgressStore(store?: ProgressStore | null): boolean {
  if (!store) return false;
  if (Object.keys(store.sets || {}).length > 0) return true;
  if (Object.keys(store.topicDeadlines || {}).length > 0) return true;
  if (store.examDate) return true;
  if (Object.values(store.areaNotes || {}).some((v) => Boolean(v && v.trim()))) return true;
  if (Object.values(store.setNotes || {}).some((v) => Boolean(v && v.trim()))) return true;
  if (Object.keys(store.dailySolved || {}).length > 0) return true;
  if (Object.keys(store.dailySolvedByTopic || {}).length > 0) return true;
  if (Object.keys(store.dailySolvedBySet || {}).length > 0) return true;
  if (Object.keys(store.dailyRawSolved || {}).length > 0) return true;
  if ((store.exemptedStreakDates || []).length > 0) return true;
  if (store.curriculum) return true;
  return false;
}

export function mergeProgressStores(
  primary?: ProgressStore | null,
  incoming?: ProgressStore | null
): ProgressStore {
  if (!primary) return incoming ? { ...emptyProgressStore(), ...incoming } : emptyProgressStore();
  if (!incoming) return { ...emptyProgressStore(), ...primary };

  const allSetIds = new Set([...Object.keys(incoming.sets || {}), ...Object.keys(primary.sets || {})]);
  const mergedSets: Record<string, SetProgress> = {};
  for (const id of allSetIds) {
    const a = primary.sets?.[id];
    const b = incoming.sets?.[id];
    if (a && !b) {
      mergedSets[id] = a;
    } else if (!a && b) {
      mergedSets[id] = b;
    } else if (a && b) {
      const answered = Array.from(new Set([...(b.answered || []), ...(a.answered || [])])).sort(
        (x, y) => x - y
      );
      const maxAns = answered.length > 0 ? answered[answered.length - 1] : 0;
      const itemCount = Math.max(a.itemCount || 0, b.itemCount || 0, maxAns);
      const topicRanges = mergeTopicRanges(a.topicRanges, b.topicRanges);
      mergedSets[id] = {
        itemCount,
        answered,
        difficulty: { ...(b.difficulty || {}), ...(a.difficulty || {}) },
        ...(topicRanges.length > 0 ? { topicRanges } : {}),
      };
    }
  }

  const topicDeadlines = { ...(incoming.topicDeadlines || {}), ...(primary.topicDeadlines || {}) };
  const topicStartedAt: Record<string, string> = { ...(incoming.topicStartedAt || {}) };
  for (const [tid, started] of Object.entries(primary.topicStartedAt || {})) {
    const prev = topicStartedAt[tid];
    topicStartedAt[tid] = !prev || started < prev ? started : prev;
  }

  const areaNotes: Record<string, string> = {};
  for (const key of new Set([
    ...Object.keys(incoming.areaNotes || {}),
    ...Object.keys(primary.areaNotes || {}),
  ])) {
    const merged = mergeNoteHtml(primary.areaNotes?.[key], incoming.areaNotes?.[key]);
    if (merged) areaNotes[key] = merged;
  }

  const setNotes: Record<string, string> = {};
  for (const key of new Set([
    ...Object.keys(incoming.setNotes || {}),
    ...Object.keys(primary.setNotes || {}),
  ])) {
    const merged = mergeNoteHtml(primary.setNotes?.[key], incoming.setNotes?.[key]);
    if (merged) setNotes[key] = merged;
  }

  const dailySolved: Record<string, Partial<Record<ReviewAreaId, number>>> = {};
  for (const dateKey of new Set([
    ...Object.keys(incoming.dailySolved || {}),
    ...Object.keys(primary.dailySolved || {}),
  ])) {
    const aRow = primary.dailySolved?.[dateKey] ?? {};
    const bRow = incoming.dailySolved?.[dateKey] ?? {};
    const entry: Partial<Record<ReviewAreaId, number>> = {};
    for (const areaId of ['MSTC', 'HPGE', 'PSAD'] as const) {
      const val = Math.max(aRow[areaId] ?? 0, bRow[areaId] ?? 0);
      if (val > 0) entry[areaId] = val;
    }
    if (Object.keys(entry).length > 0) dailySolved[dateKey] = entry;
  }

  const dailySolvedByTopic: Record<string, Record<string, number>> = {};
  for (const dateKey of new Set([
    ...Object.keys(incoming.dailySolvedByTopic || {}),
    ...Object.keys(primary.dailySolvedByTopic || {}),
  ])) {
    const aRow = primary.dailySolvedByTopic?.[dateKey] ?? {};
    const bRow = incoming.dailySolvedByTopic?.[dateKey] ?? {};
    const entry: Record<string, number> = {};
    for (const tid of new Set([...Object.keys(aRow), ...Object.keys(bRow)])) {
      const val = Math.max(aRow[tid] ?? 0, bRow[tid] ?? 0);
      if (val > 0) entry[tid] = val;
    }
    if (Object.keys(entry).length > 0) dailySolvedByTopic[dateKey] = entry;
  }

  const dailySolvedBySet: Record<string, Record<string, number>> = {};
  for (const dateKey of new Set([
    ...Object.keys(incoming.dailySolvedBySet || {}),
    ...Object.keys(primary.dailySolvedBySet || {}),
  ])) {
    const aRow = primary.dailySolvedBySet?.[dateKey] ?? {};
    const bRow = incoming.dailySolvedBySet?.[dateKey] ?? {};
    const entry: Record<string, number> = {};
    for (const sid of new Set([...Object.keys(aRow), ...Object.keys(bRow)])) {
      const val = Math.max(aRow[sid] ?? 0, bRow[sid] ?? 0);
      if (val > 0) entry[sid] = val;
    }
    if (Object.keys(entry).length > 0) dailySolvedBySet[dateKey] = entry;
  }

  const excludedTrendSetIds = Array.from(
    new Set([...(incoming.excludedTrendSetIds || []), ...(primary.excludedTrendSetIds || [])])
  );

  const dailyTargets: Record<string, Partial<Record<ReviewAreaId | 'all', number>>> = {};
  for (const dateKey of new Set([
    ...Object.keys(incoming.dailyTargets || {}),
    ...Object.keys(primary.dailyTargets || {}),
  ])) {
    const aRow = primary.dailyTargets?.[dateKey] ?? {};
    const bRow = incoming.dailyTargets?.[dateKey] ?? {};
    const entry: Partial<Record<ReviewAreaId | 'all', number>> = {};
    for (const scopeKey of ['all', 'MSTC', 'HPGE', 'PSAD'] as const) {
      const aVal = aRow[scopeKey];
      const bVal = bRow[scopeKey];
      const chosen =
        typeof aVal === 'number' && Number.isFinite(aVal) && aVal >= 0
          ? Math.round(aVal)
          : typeof bVal === 'number' && Number.isFinite(bVal) && bVal >= 0
          ? Math.round(bVal)
          : undefined;
      if (chosen !== undefined) entry[scopeKey] = chosen;
    }
    if (Object.keys(entry).length > 0) dailyTargets[dateKey] = entry;
  }

  const dailyRawSolved: Record<string, number> = {};
  for (const dateKey of new Set([
    ...Object.keys(incoming.dailyRawSolved || {}),
    ...Object.keys(primary.dailyRawSolved || {}),
  ])) {
    const val = Math.max(
      primary.dailyRawSolved?.[dateKey] ?? 0,
      incoming.dailyRawSolved?.[dateKey] ?? 0
    );
    if (val > 0) dailyRawSolved[dateKey] = val;
  }

  const exemptedStreakDates = Array.from(
    new Set([
      ...(incoming.exemptedStreakDates || []),
      ...(primary.exemptedStreakDates || []),
    ])
  )
    .filter((dateKey) => /^\d{4}-\d{2}-\d{2}$/.test(dateKey))
    .sort();

  const curriculum = mergeCurriculum(primary.curriculum, incoming.curriculum);
  const examDate = primary.examDate || incoming.examDate;

  return {
    version: 1,
    sets: mergedSets,
    topicDeadlines,
    topicStartedAt,
    ...(examDate ? { examDate } : {}),
    ...(Object.keys(areaNotes).length > 0 ? { areaNotes } : {}),
    ...(Object.keys(setNotes).length > 0 ? { setNotes } : {}),
    itemCountsZeroed: true,
    ...(Object.keys(dailySolved).length > 0 ? { dailySolved } : {}),
    ...(Object.keys(dailySolvedByTopic).length > 0 ? { dailySolvedByTopic } : {}),
    ...(Object.keys(dailySolvedBySet).length > 0 ? { dailySolvedBySet } : {}),
    ...(excludedTrendSetIds.length > 0 ? { excludedTrendSetIds } : {}),
    ...(Object.keys(dailyTargets).length > 0 ? { dailyTargets } : {}),
    ...(Object.keys(dailyRawSolved).length > 0 ? { dailyRawSolved } : {}),
    ...(exemptedStreakDates.length > 0 ? { exemptedStreakDates } : {}),
    ...(curriculum ? { curriculum } : {}),
  };
}

export function mergeDrillResults(
  primary: readonly DrillResult[] = [],
  incoming: readonly DrillResult[] = []
): DrillResult[] {
  const byKey = new Map<string, DrillResult>();
  for (const d of [...incoming, ...primary]) {
    if (!d || !d.topicId) continue;
    const key = d.id || `${d.topicId}|${d.at}|${d.scorable}|${d.correct}`;
    byKey.set(key, d);
  }
  return Array.from(byKey.values())
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-600);
}

export function mergeSavedDrills(
  primary: readonly SavedDrill[] = [],
  incoming: readonly SavedDrill[] = []
): SavedDrill[] {
  const byId = new Map<string, SavedDrill>();
  for (const d of [...incoming, ...primary]) {
    if (!d || !d.id) continue;
    const prev = byId.get(d.id);
    if (!prev || (d.savedAt || '') >= (prev.savedAt || '')) {
      byId.set(d.id, d);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''))
    .slice(0, 12);
}

export function mergeItemDifficulty(
  primary: DifficultyMap = {},
  incoming: DifficultyMap = {}
): DifficultyMap {
  return { ...incoming, ...primary };
}

export function mergePausedSessions(
  primary: readonly PausedExamSession[] = [],
  incoming: readonly PausedExamSession[] = []
): PausedExamSession[] {
  const byKey = new Map<string, PausedExamSession>();
  for (const s of [...incoming, ...primary]) {
    if (!s) continue;
    const key = s.id || s.key || `${s.subject}-${s.year}-${s.month}-${s.source ?? 'Gillesania'}`;
    const prev = byKey.get(key);
    if (!prev || (s.savedAt || '') >= (prev.savedAt || '')) {
      byKey.set(key, s);
    }
  }
  return Array.from(byKey.values()).sort((a, b) =>
    (b.savedAt || '').localeCompare(a.savedAt || '')
  );
}

export function mergeExamAttempts(
  primary: readonly ExamAttempt[] = [],
  incoming: readonly ExamAttempt[] = []
): ExamAttempt[] {
  const bySig = new Map<string, ExamAttempt>();
  for (const a of [...incoming, ...primary]) {
    if (!a || String(a.id || '').startsWith('sample-')) continue;
    const sig =
      a.id && !a.id.startsWith('cloud-')
        ? `id:${a.id}`
        : `sig:${a.subject}|${a.year}|${a.month}|${a.score}|${a.totalQuestions}|${a.date.slice(0, 19)}`;
    const prev = bySig.get(sig);
    if (!prev || Object.keys(a.userAnswers || {}).length >= Object.keys(prev.userAnswers || {}).length) {
      bySig.set(sig, a);
    }
  }
  return Array.from(bySig.values()).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

export function cloudAttemptToExamAttempt(row: {
  id?: string;
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  source?: ReferenceSource;
  score: number;
  totalQuestions: number;
  ratingPercentage: number;
  passedArea: boolean;
  timeSpentSeconds: number;
  timerMode: string;
  isInteractive?: boolean;
  completedAt: string;
}): ExamAttempt {
  return {
    id: row.id || `cloud-${row.subject}-${row.year}-${row.month}-${row.completedAt}`,
    attemptIndexInSubject: 1,
    subject: row.subject,
    year: row.year,
    month: row.month,
    source: row.source || 'Gillesania',
    date: row.completedAt,
    timeSpentSeconds: row.timeSpentSeconds || 0,
    timerMode: (row.timerMode as ExamAttempt['timerMode']) || 'exam_timer',
    isInteractive: row.isInteractive ?? false,
    userAnswers: {},
    score: row.score,
    totalQuestions: row.totalQuestions,
    ratingPercentage: row.ratingPercentage,
    passedArea: row.passedArea,
  };
}

function stripDataImagesFromHtml(html: string): { stripped: string; didStrip: boolean } {
  let didStrip = false;
  const stripped = html.replace(
    /<img\b[^>]*\bsrc=["']data:image\/[^"']+["'][^>]*>/gi,
    () => {
      didStrip = true;
      return `<p><em>${PHOTO_LOCAL_ONLY_PLACEHOLDER}</em></p>`;
    }
  );
  return { stripped, didStrip };
}

function byteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length * 2;
}

export function buildSafeCloudBackupPayload(
  record: CloudStudyRecord,
  maxBytes = CLOUD_BACKUP_MAX_BYTES
): CloudStudyRecord {
  const cleaned: CloudStudyRecord = {
    userId: sanitizeUidKey(record.userId),
    ...(record.userEmail ? { userEmail: record.userEmail.trim().toLowerCase().slice(0, 128) } : {}),
    version: record.version || 1,
    updatedAt: record.updatedAt || new Date().toISOString(),
    ...(record.cardsActivity ? { cardsActivity: record.cardsActivity } : {}),
    ...(record.progressStore ? { progressStore: record.progressStore } : {}),
    ...(record.drillResults && record.drillResults.length > 0
      ? { drillResults: record.drillResults.slice(-600) }
      : {}),
    ...(record.savedDrills && record.savedDrills.length > 0
      ? { savedDrills: record.savedDrills.slice(0, 24) }
      : {}),
    ...(record.itemDifficulty && Object.keys(record.itemDifficulty).length > 0
      ? { itemDifficulty: record.itemDifficulty }
      : {}),
    ...(record.pausedSessions && record.pausedSessions.length > 0
      ? { pausedSessions: record.pausedSessions.slice(0, 50) }
      : {}),
    ...(record.examAttempts && record.examAttempts.length > 0
      ? {
          examAttempts: record.examAttempts.slice(0, 300).map((a) => ({
            ...a,
            // Trim massive answer maps only if needed later; keep intact first
          })),
        }
      : {}),
    ...(record.engCardStatusMap && Object.keys(record.engCardStatusMap).length > 0
      ? { engCardStatusMap: record.engCardStatusMap }
      : {}),
    ...(record.aliasUids && record.aliasUids.length > 0
      ? { aliasUids: Array.from(new Set(record.aliasUids)).slice(0, 30) }
      : {}),
  };

  if (byteLength(JSON.stringify(cleaned)) <= maxBytes) {
    return cleaned;
  }

  // Pass 1: Strip oversized inline base64 images from Progress Checker notes for cloud copy
  let mediaOmitted = false;
  if (cleaned.progressStore) {
    const nextStore: ProgressStore = {
      ...cleaned.progressStore,
      areaNotes: { ...(cleaned.progressStore.areaNotes || {}) },
      setNotes: { ...(cleaned.progressStore.setNotes || {}) },
    };
    for (const [k, html] of Object.entries(nextStore.areaNotes || {})) {
      if (typeof html === 'string') {
        const res = stripDataImagesFromHtml(html);
        if (res.didStrip) {
          mediaOmitted = true;
          nextStore.areaNotes![k] = res.stripped;
        }
      }
    }
    for (const [k, html] of Object.entries(nextStore.setNotes || {})) {
      if (typeof html === 'string') {
        const res = stripDataImagesFromHtml(html);
        if (res.didStrip) {
          mediaOmitted = true;
          nextStore.setNotes![k] = res.stripped;
        }
      }
    }
    cleaned.progressStore = nextStore;
  }
  if (mediaOmitted) {
    cleaned.mediaOmittedLocalOnly = true;
  }

  if (byteLength(JSON.stringify(cleaned)) <= maxBytes) {
    return cleaned;
  }

  // Pass 2: Trim per-attempt full userAnswers maps in backup mirror while keeping scores
  if (cleaned.examAttempts) {
    cleaned.examAttempts = cleaned.examAttempts.slice(0, 120).map((a) => ({
      ...a,
      userAnswers: {},
    }));
  }

  return cleaned;
}
