/**
 * The review-centre checklist.
 *
 * A reviewee walks into a review centre with a handout: three areas, twenty
 * topics, and a stack of practice problems per topic. Nothing in this app knew
 * about that stack, so the only way to answer "am I actually keeping up" was a
 * paper notebook.
 *
 * This module is the notebook, in data form. It is deliberately **independent
 * of the question bank**: the items here are the printed problems a reviewee is
 * working through, not the app's own items, so marking item 14 of a set says
 * nothing about whether question 14 exists. Keeping the two apart means a
 * problem set can carry a review-centre code (PW: MSTC8794) that the bank has
 * never heard of, and that adding a set never requires a new question.
 *
 * Everything is local. A progress ledger is personal and small, it has no
 * leaderboard, and storing it in Firestore would mean a rules change and a
 * round trip for every ticked checkbox.
 */

export type ReviewAreaId = 'MSTC' | 'HPGE' | 'PSAD';

export interface ReviewArea {
  id: ReviewAreaId;
  /** Full name as the handout prints it. */
  name: string;
  short: string;
}

export const REVIEW_AREAS: ReviewArea[] = [
  { id: 'MSTC', name: 'Mathematics, Surveying and Construction', short: 'MSTC' },
  { id: 'HPGE', name: 'Hydraulics and Geotechnical Engineering', short: 'HPGE' },
  { id: 'PSAD', name: 'Structural Analysis and Design', short: 'PSAD' },
];

export interface ReviewTopic {
  id: string;
  name: string;
  area: ReviewAreaId;
}

export const REVIEW_TOPICS: ReviewTopic[] = [
  { id: 'algebra', name: 'Algebra', area: 'MSTC' },
  { id: 'trigonometry', name: 'Trigonometry', area: 'MSTC' },
  { id: 'geometry', name: 'Geometry', area: 'MSTC' },
  { id: 'calculus', name: 'Calculus', area: 'MSTC' },
  { id: 'surveying', name: 'Surveying', area: 'MSTC' },
  { id: 'physics', name: 'Physics', area: 'MSTC' },
  { id: 'transpo', name: 'Transportation', area: 'MSTC' },
  { id: 'probstat', name: 'Probability & Statistics', area: 'MSTC' },
  { id: 'highway', name: 'Highway Engineering', area: 'MSTC' },
  { id: 'enggeco', name: 'Engineering Economics', area: 'MSTC' },
  { id: 'construction', name: 'Construction Engineering', area: 'MSTC' },
  { id: 'fluid', name: 'Fluid Mechanics', area: 'HPGE' },
  { id: 'soil', name: 'Soil Mechanics', area: 'HPGE' },
  { id: 'hydraulics', name: 'Hydraulics', area: 'HPGE' },
  { id: 'geotech', name: 'Geotechnical Engineering', area: 'HPGE' },
  { id: 'statics', name: 'Statics', area: 'PSAD' },
  { id: 'som', name: 'Strength of Materials', area: 'PSAD' },
  { id: 'tos', name: 'Theory of Structures', area: 'PSAD' },
  { id: 'rcd', name: 'Reinforced Concrete Design', area: 'PSAD' },
  { id: 'steel', name: 'Steel Design', area: 'PSAD' },
];

export interface ProblemSetDef {
  id: string;
  topicId: string;
  label: string;
  /** Review-centre code printed under the title, e.g. `PW: MSTC8794`. */
  code?: string;
  /** Starting item count. The reviewee can change it; this is only a default. */
  defaultItems: number;
}

/**
 * The sets the handout names, plus a drill for every topic it does not cover.
 * Where the handout prints a code it is kept verbatim — those are how a
 * reviewee finds the paper again.
 */
export const PROBLEM_SETS: ProblemSetDef[] = [
  { id: 'algebra-intro', topicId: 'algebra', label: 'Intro to B. Math', code: 'MSTC8794', defaultItems: 20 },
  { id: 'algebra-basic', topicId: 'algebra', label: 'Basic Math', code: 'MSTC5927', defaultItems: 20 },
  { id: 'trigonometry-drill', topicId: 'trigonometry', label: 'Trigonometry', defaultItems: 20 },
  { id: 'geometry-drill', topicId: 'geometry', label: 'Geometry', defaultItems: 20 },
  { id: 'calculus-intro', topicId: 'calculus', label: 'Intro to Calculus', code: 'MSTC7893', defaultItems: 20 },
  { id: 'calculus-main', topicId: 'calculus', label: 'Calculus', code: 'MSTC6255', defaultItems: 20 },
  { id: 'surveying-drill', topicId: 'surveying', label: 'Surveying', defaultItems: 20 },
  { id: 'physics-drill', topicId: 'physics', label: 'Physics', code: 'MSTC9924', defaultItems: 20 },
  { id: 'transpo-drill', topicId: 'transpo', label: 'Transportation', defaultItems: 20 },
  { id: 'probstat-drill', topicId: 'probstat', label: 'ProbaStat', code: 'MSTC6284', defaultItems: 20 },
  { id: 'highway-drill', topicId: 'highway', label: 'Highway Engg', defaultItems: 20 },
  { id: 'enggeco-drill', topicId: 'enggeco', label: 'Engineering Economics', defaultItems: 20 },
  { id: 'construction-drill', topicId: 'construction', label: 'Construction Engg', defaultItems: 20 },
  { id: 'fluid-drill', topicId: 'fluid', label: 'Fluid Mech', code: 'HPGE5146', defaultItems: 20 },
  { id: 'soil-drill', topicId: 'soil', label: 'Soil Mechanics', defaultItems: 20 },
  { id: 'hydraulics-drill', topicId: 'hydraulics', label: 'Hydraulics', code: 'HPGE5853', defaultItems: 20 },
  { id: 'geotech-drill', topicId: 'geotech', label: 'Geotech Engg', defaultItems: 20 },
  { id: 'statics-drill', topicId: 'statics', label: 'Statics', code: 'PSAD5594', defaultItems: 20 },
  { id: 'som-drill', topicId: 'som', label: 'Strength', code: 'PSAD8269', defaultItems: 20 },
  { id: 'tos-drill', topicId: 'tos', label: 'Theory', code: 'PSAD5418', defaultItems: 20 },
  { id: 'rcd-drill', topicId: 'rcd', label: 'Reinforced Concrete', defaultItems: 20 },
  { id: 'steel-drill', topicId: 'steel', label: 'Steel Design', defaultItems: 20 },
];

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/** One problem set's ledger. Item numbers are 1-based, as printed on paper. */
export interface SetProgress {
  itemCount: number;
  /** Item numbers already worked. Stored as a list, not a bitmap, so the JSON
   *  stays readable and a shrinking count cannot resurrect stale flags. */
  answered: number[];
  difficulty: Record<number, Difficulty>;
}

export interface ProgressStore {
  version: 1;
  sets: Record<string, SetProgress>;
  /** Deadline to finish *every* set in a topic, as `YYYY-MM-DD`. */
  topicDeadlines: Record<string, string>;
  /**
   * The day the deadline was set. Pace needs a window to measure against, and
   * without this the only honest answer would be "x% done" — which cannot tell
   * a reviewee whether they are ahead or behind.
   */
  topicStartedAt: Record<string, string>;
  /**
   * The board exam itself, as `YYYY-MM-DD`. Everything else here is about
   * keeping up with the handout; this is the date the handout is *for*, so it
   * is what turns "12 items a day" into "12 items a day, and you finish with
   * four days to spare".
   */
  examDate?: string;
  /**
   * Free text, keyed by area id and by problem-set id. Deliberately not per
   * item: a note about item 14 is a marginal annotation on paper, while a note
   * about a set is "this one is heavy on integration" — the thing a reviewee
   * actually needs when deciding what to open tonight.
   */
  areaNotes?: Record<string, string>;
  setNotes?: Record<string, string>;
}

const STORAGE_PREFIX = 'ce_progress_checker_v1';

export const emptyStore = (): ProgressStore => ({
  version: 1,
  sets: {},
  topicDeadlines: {},
  topicStartedAt: {},
});

const storageKey = (ownerId?: string | null) => `${STORAGE_PREFIX}_${ownerId || 'guest'}`;

export function loadProgress(ownerId?: string | null): ProgressStore {
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<ProgressStore>;
    if (!parsed || parsed.version !== 1) return emptyStore();
    return {
      version: 1,
      sets: parsed.sets && typeof parsed.sets === 'object' ? parsed.sets : {},
      topicDeadlines:
        parsed.topicDeadlines && typeof parsed.topicDeadlines === 'object'
          ? parsed.topicDeadlines
          : {},
      topicStartedAt:
        parsed.topicStartedAt && typeof parsed.topicStartedAt === 'object'
          ? parsed.topicStartedAt
          : {},
      ...(typeof parsed.examDate === 'string' && parsed.examDate
        ? { examDate: parsed.examDate }
        : {}),
      areaNotes:
        parsed.areaNotes && typeof parsed.areaNotes === 'object' ? parsed.areaNotes : {},
      setNotes: parsed.setNotes && typeof parsed.setNotes === 'object' ? parsed.setNotes : {},
    };
  } catch {
    return emptyStore();
  }
}

export function saveProgress(ownerId: string | null | undefined, store: ProgressStore): void {
  try {
    localStorage.setItem(storageKey(ownerId), JSON.stringify(store));
  } catch {
    // A full or blocked quota must not break the screen; the in-memory state
    // still works for this session.
  }
}

/** A set's ledger, seeded with its default item count the first time it is seen. */
export function setProgressFor(store: ProgressStore, def: ProblemSetDef): SetProgress {
  const existing = store.sets[def.id];
  if (existing) {
    return {
      itemCount: Math.max(1, existing.itemCount || def.defaultItems),
      answered: Array.isArray(existing.answered) ? existing.answered : [],
      difficulty: existing.difficulty && typeof existing.difficulty === 'object' ? existing.difficulty : {},
    };
  }
  return { itemCount: def.defaultItems, answered: [], difficulty: {} };
}

/** Local calendar date as `YYYY-MM-DD`; `toISOString` would shift the day. */
export function todayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Whole days from today to `deadline`; negative once it has passed. */
export function daysUntil(deadline?: string, now: Date = new Date()): number | null {
  if (!deadline) return null;
  const [y, m, d] = deadline.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export interface SetStats {
  total: number;
  answered: number;
  remaining: number;
  percent: number;
  difficulties: Record<Difficulty, number>;
}

/** One problem set on its own, for the card grid inside an area. */
export function computeSetStats(def: ProblemSetDef, store: ProgressStore): SetStats {
  const set = setProgressFor(store, def);
  const answered = set.answered.filter((n) => n >= 1 && n <= set.itemCount).length;
  const difficulties: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };
  for (const [item, level] of Object.entries(set.difficulty)) {
    const n = Number(item);
    if (n >= 1 && n <= set.itemCount) difficulties[level] += 1;
  }
  return {
    total: set.itemCount,
    answered,
    remaining: Math.max(0, set.itemCount - answered),
    percent: set.itemCount > 0 ? Math.round((answered / set.itemCount) * 100) : 0,
    difficulties,
  };
}

export interface TopicStats {
  topicId: string;
  totalItems: number;
  answered: number;
  remaining: number;
  /** 0..100, rounded. */
  percent: number;
  deadline?: string;
  daysLeft: number | null;
  /** Items to work per day to finish on time; null when there is no deadline. */
  perDay: number | null;
  /**
   * How many items should be done by today to be on schedule, assuming even
   * progress across the whole window. Used to say "ahead" or "behind" rather
   * than only "x%".
   */
  expectedByNow: number | null;
  /** Positive means ahead of schedule. */
  paceDelta: number | null;
  difficulties: Record<Difficulty, number>;
  isComplete: boolean;
  isOverdue: boolean;
}

export function computeTopicStats(
  topicId: string,
  store: ProgressStore,
  now: Date = new Date()
): TopicStats {
  const defs = PROBLEM_SETS.filter((s) => s.topicId === topicId);
  let totalItems = 0;
  let answered = 0;
  const difficulties: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };

  for (const def of defs) {
    const set = setProgressFor(store, def);
    totalItems += set.itemCount;
    // Guard against a stale answered list outliving a reduced item count.
    const valid = set.answered.filter((n) => n >= 1 && n <= set.itemCount);
    answered += valid.length;
    for (const [item, level] of Object.entries(set.difficulty)) {
      const n = Number(item);
      if (n >= 1 && n <= set.itemCount) difficulties[level] += 1;
    }
  }

  const remaining = Math.max(0, totalItems - answered);
  const percent = totalItems > 0 ? Math.round((answered / totalItems) * 100) : 0;
  const deadline = store.topicDeadlines[topicId];
  const daysLeft = daysUntil(deadline, now);
  const isComplete = totalItems > 0 && remaining === 0;

  let perDay: number | null = null;
  let expectedByNow: number | null = null;
  let paceDelta: number | null = null;

  if (deadline && daysLeft !== null) {
    // A deadline that has arrived still needs a number, so an overdue topic
    // asks for everything today rather than dividing by zero.
    perDay = remaining === 0 ? 0 : daysLeft > 0 ? Math.ceil(remaining / daysLeft) : remaining;

    const startedAt = store.topicStartedAt?.[topicId];
    if (totalItems > 0 && startedAt) {
      // The window runs from the day the deadline was set, so pace is measured
      // against the plan the reviewee actually made rather than against a guess
      // at when they started. A same-day deadline is one day long, not zero.
      const span = Math.max(1, daysUntil(deadline, new Date(startedAt)) ?? 1);
      const elapsed = Math.min(span, Math.max(0, span - daysLeft));
      expectedByNow = Math.round((totalItems * elapsed) / span);
      paceDelta = answered - expectedByNow;
    }
  }

  return {
    topicId,
    totalItems,
    answered,
    remaining,
    percent,
    deadline,
    daysLeft,
    perDay,
    expectedByNow,
    paceDelta,
    difficulties,
    isComplete,
    isOverdue: Boolean(deadline && daysLeft !== null && daysLeft < 0 && remaining > 0),
  };
}

export interface OverallStats {
  totalItems: number;
  answered: number;
  remaining: number;
  percent: number;
  difficulties: Record<Difficulty, number>;
  /** Items to work today across every topic that has a deadline. */
  dueToday: number;
  topicsComplete: number;
  topicsTotal: number;
  topicsOverdue: number;
}

export function computeOverall(
  store: ProgressStore,
  topicIds: string[] = REVIEW_TOPICS.map((t) => t.id),
  now: Date = new Date()
): OverallStats {
  const totals: OverallStats = {
    totalItems: 0,
    answered: 0,
    remaining: 0,
    percent: 0,
    difficulties: { easy: 0, medium: 0, hard: 0 },
    dueToday: 0,
    topicsComplete: 0,
    topicsTotal: topicIds.length,
    topicsOverdue: 0,
  };

  for (const topicId of topicIds) {
    const stats = computeTopicStats(topicId, store, now);
    totals.totalItems += stats.totalItems;
    totals.answered += stats.answered;
    totals.remaining += stats.remaining;
    totals.dueToday += stats.perDay ?? 0;
    if (stats.isComplete) totals.topicsComplete += 1;
    if (stats.isOverdue) totals.topicsOverdue += 1;
    for (const level of DIFFICULTIES) totals.difficulties[level] += stats.difficulties[level];
  }

  totals.percent = totals.totalItems > 0 ? Math.round((totals.answered / totals.totalItems) * 100) : 0;
  return totals;
}

export function topicsForArea(area: ReviewAreaId | 'all'): ReviewTopic[] {
  return area === 'all' ? REVIEW_TOPICS : REVIEW_TOPICS.filter((t) => t.area === area);
}

export function setsForTopic(topicId: string): ProblemSetDef[] {
  return PROBLEM_SETS.filter((s) => s.topicId === topicId);
}

/*
 * Mutations are pure: each returns a new store rather than editing in place, so
 * the component can hand the result straight to `setState` and the persistence
 * effect sees exactly one write per action.
 */

function withSet(
  store: ProgressStore,
  def: ProblemSetDef,
  update: (set: SetProgress) => SetProgress
): ProgressStore {
  const current = setProgressFor(store, def);
  return { ...store, sets: { ...store.sets, [def.id]: update(current) } };
}

export function toggleAnswered(
  store: ProgressStore,
  def: ProblemSetDef,
  item: number
): ProgressStore {
  return withSet(store, def, (set) => {
    const has = set.answered.includes(item);
    return {
      ...set,
      answered: has ? set.answered.filter((n) => n !== item) : [...set.answered, item].sort((a, b) => a - b),
    };
  });
}

export function setItemDifficulty(
  store: ProgressStore,
  def: ProblemSetDef,
  item: number,
  level: Difficulty | null
): ProgressStore {
  return withSet(store, def, (set) => {
    const difficulty = { ...set.difficulty };
    if (level) {
      difficulty[item] = level;
    } else {
      delete difficulty[item];
    }
    // Flagging an item implies it has been worked; clearing the flag does not
    // un-answer it, because the two are separate judgements.
    const answered =
      level && !set.answered.includes(item)
        ? [...set.answered, item].sort((a, b) => a - b)
        : set.answered;
    return { ...set, difficulty, answered };
  });
}

export function setItemCount(
  store: ProgressStore,
  def: ProblemSetDef,
  count: number
): ProgressStore {
  const itemCount = Math.min(500, Math.max(1, Math.round(count) || 1));
  return withSet(store, def, (set) => ({
    ...set,
    itemCount,
    // Shrinking a set must not leave ticks pointing at items that no longer
    // exist; they would silently inflate every total.
    answered: set.answered.filter((n) => n >= 1 && n <= itemCount),
    difficulty: Object.fromEntries(
      Object.entries(set.difficulty).filter(([item]) => Number(item) >= 1 && Number(item) <= itemCount)
    ),
  }));
}

/**
 * Notes are stored without empty keys. A cleared note should stop existing,
 * otherwise every area and every set would accumulate `""` entries that make
 * the stored document look like it holds far more than it does.
 */
function withNote(
  store: ProgressStore,
  field: 'areaNotes' | 'setNotes',
  key: string,
  text: string
): ProgressStore {
  const notes = { ...(store[field] ?? {}) };
  const trimmed = text.trim();
  if (trimmed) {
    notes[key] = text;
  } else {
    delete notes[key];
  }
  return { ...store, [field]: notes };
}

export function setAreaNote(store: ProgressStore, areaId: ReviewAreaId, text: string): ProgressStore {
  return withNote(store, 'areaNotes', areaId, text);
}

export function setSetNote(store: ProgressStore, setId: string, text: string): ProgressStore {
  return withNote(store, 'setNotes', setId, text);
}

export function setExamDate(store: ProgressStore, date: string | null): ProgressStore {
  if (!date) {
    const { examDate: _dropped, ...rest } = store;
    return rest;
  }
  return { ...store, examDate: date };
}

export function setTopicDeadline(
  store: ProgressStore,
  topicId: string,
  deadline: string | null,
  now: Date = new Date()
): ProgressStore {
  const topicDeadlines = { ...store.topicDeadlines };
  const topicStartedAt = { ...store.topicStartedAt };
  if (deadline) {
    topicDeadlines[topicId] = deadline;
    // The window starts the first time a deadline is set; re-picking a later
    // date keeps the original start so pace is not quietly reset to "ahead".
    if (!topicStartedAt[topicId]) topicStartedAt[topicId] = todayKey(now);
  } else {
    delete topicDeadlines[topicId];
    delete topicStartedAt[topicId];
  }
  return { ...store, topicDeadlines, topicStartedAt };
}
