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
 * nothing about whether question 14 exists. Keeping the two apart means adding
 * a set never requires a new question.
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
  /** Starting item count. The reviewee can change it; this is only a default. */
  defaultItems: number;
}

/** The sets the handout names, plus a drill for every topic it does not cover. */
export const PROBLEM_SETS: ProblemSetDef[] = [
  { id: 'algebra-intro', topicId: 'algebra', label: 'Intro to B. Math', defaultItems: 0 },
  { id: 'algebra-basic', topicId: 'algebra', label: 'Basic Math', defaultItems: 0 },
  { id: 'trigonometry-drill', topicId: 'trigonometry', label: 'Trigonometry', defaultItems: 0 },
  { id: 'geometry-drill', topicId: 'geometry', label: 'Geometry', defaultItems: 0 },
  { id: 'calculus-intro', topicId: 'calculus', label: 'Intro to Calculus', defaultItems: 0 },
  { id: 'calculus-main', topicId: 'calculus', label: 'Calculus', defaultItems: 0 },
  { id: 'surveying-drill', topicId: 'surveying', label: 'Surveying', defaultItems: 0 },
  { id: 'physics-drill', topicId: 'physics', label: 'Physics', defaultItems: 0 },
  { id: 'transpo-drill', topicId: 'transpo', label: 'Transportation', defaultItems: 0 },
  { id: 'probstat-drill', topicId: 'probstat', label: 'ProbaStat', defaultItems: 0 },
  { id: 'highway-drill', topicId: 'highway', label: 'Highway Engg', defaultItems: 0 },
  { id: 'enggeco-drill', topicId: 'enggeco', label: 'Engineering Economics', defaultItems: 0 },
  { id: 'construction-drill', topicId: 'construction', label: 'Construction Engg', defaultItems: 0 },
  { id: 'fluid-drill', topicId: 'fluid', label: 'Fluid Mech', defaultItems: 0 },
  { id: 'soil-drill', topicId: 'soil', label: 'Soil Mechanics', defaultItems: 0 },
  { id: 'hydraulics-drill', topicId: 'hydraulics', label: 'Hydraulics', defaultItems: 0 },
  { id: 'geotech-drill', topicId: 'geotech', label: 'Geotech Engg', defaultItems: 0 },
  { id: 'statics-drill', topicId: 'statics', label: 'Statics', defaultItems: 0 },
  { id: 'som-drill', topicId: 'som', label: 'Strength', defaultItems: 0 },
  { id: 'tos-drill', topicId: 'tos', label: 'Theory', defaultItems: 0 },
  { id: 'rcd-drill', topicId: 'rcd', label: 'Reinforced Concrete', defaultItems: 0 },
  { id: 'steel-drill', topicId: 'steel', label: 'Steel Design', defaultItems: 0 },
];

/**
 * The list a reviewee actually works from.
 *
 * The tables above are the administrator's curriculum, written once and left
 * alone. Everyone else starts from a blank one — a single "Topic" per area,
 * each holding a single "Probset" — and renames, adds to and reorders it as
 * their own review centre is laid out. Keeping the two apart is what lets a
 * release change the administrator's names without touching a reviewee's.
 */
export interface Curriculum {
  topics: ReviewTopic[];
  sets: ProblemSetDef[];
}

/** The administrator's curriculum, unchanged, as a working copy. */
export function staticCurriculum(): Curriculum {
  return {
    topics: REVIEW_TOPICS.map((topic) => ({ ...topic })),
    sets: PROBLEM_SETS.map((set) => ({ ...set })),
  };
}

/**
 * One placeholder topic per area, each holding one placeholder set. Item counts
 * start at zero: the handout's size is the reviewee's fact to enter, not one to
 * assume on their behalf.
 */
export function seedUserCurriculum(): Curriculum {
  const topics: ReviewTopic[] = REVIEW_AREAS.map((area) => ({
    id: `ut-${area.id.toLowerCase()}`,
    name: 'Topic',
    area: area.id,
  }));
  const sets: ProblemSetDef[] = topics.map((topic) => ({
    id: `us-${topic.id.slice(3)}`,
    topicId: topic.id,
    label: 'Probset',
    defaultItems: 0,
  }));
  return { topics, sets };
}

const STATIC_TOPIC_IDS = new Set(REVIEW_TOPICS.map((t) => t.id));
const STATIC_SET_IDS = new Set(PROBLEM_SETS.map((s) => s.id));

/**
 * Whether this ledger already points at the static taxonomy (a reviewee who
 * ticked `PROBLEM_SETS` or set `REVIEW_TOPICS` deadlines before the blank seed
 * existed). New accounts editing `ut-*` / `us-*`, setting an exam date, or
 * writing area notes stay on the blank seed so their work never vanishes.
 */
function hasStaticTaxonomyHistory(store: ProgressStore): boolean {
  return (
    Object.keys(store.sets).some((id) => STATIC_SET_IDS.has(id)) ||
    Object.keys(store.topicDeadlines).some((id) => STATIC_TOPIC_IDS.has(id)) ||
    Object.keys(store.setNotes ?? {}).some((id) => STATIC_SET_IDS.has(id))
  );
}

/**
 * The curriculum in force for this ledger. A stored one wins. Otherwise the
 * administrator keeps the hard-coded taxonomy, and so does any reviewee who
 * already has progress in it; a reviewee starting fresh gets the blank seed.
 * The administrator only gets a stored copy once they deliberately edit
 * something, so no release can rename their topics out from under them.
 */
export function resolveCurriculum(store: ProgressStore, isAdmin: boolean): Curriculum {
  if (store.curriculum) return store.curriculum;
  if (isAdmin) return staticCurriculum();
  return hasStaticTaxonomyHistory(store) ? staticCurriculum() : seedUserCurriculum();
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/** A contiguous 1-based item span inside a problem set tagged with the specific topic covered. */
export interface SetTopicRange {
  id: string;
  from: number;
  to: number;
  topicLabel: string;
  /**
   * Optional custom item goal within `[from, to]` (`0 <= targetCount <= span`).
   * When omitted, every item in `[from, to]` counts toward set/topic totals and daily pace.
   */
  targetCount?: number;
}

/** One problem set's ledger. Item numbers are 1-based, as printed on paper. */
export interface SetProgress {
  itemCount: number;
  /** Item numbers already worked. Stored as a list, not a bitmap, so the JSON
   *  stays readable and a shrinking count cannot resurrect stale flags. */
  answered: number[];
  difficulty: Record<number, Difficulty>;
  /** Optional item-range tags identifying specific subtopics covered inside this set. */
  topicRanges?: SetTopicRange[];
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
  /**
   * The reviewee's own topic and set list, once they have touched it. Absent
   * means "not customised": the administrator falls back to the static tables
   * and everyone else to the blank seed, so a fresh install stores nothing.
   */
  curriculum?: Curriculum;
  /**
   * One-time migration marker. Stored item counts used to start at twenty;
   * they are reset to zero once, so a count the reviewee enters afterwards
   * stays entered. Missing on older ledgers, present on every new one.
   */
  itemCountsZeroed?: boolean;
  /**
   * Net solved problem count per local calendar day (`YYYY-MM-DD`), split by
   * area so daily trend charts compare actual solves against daily targets.
   */
  dailySolved?: Record<string, Partial<Record<ReviewAreaId, number>>>;
  /**
   * Net solved problem count per local calendar day (`YYYY-MM-DD`), split by
   * topic id so each topic and the daily summary count items left for today.
   */
  dailySolvedByTopic?: Record<string, Record<string, number>>;
  /**
   * Net solved problem count per local calendar day (`YYYY-MM-DD`), split by
   * problem set id so excluding/including a probset on the trend line hides and
   * restores that set's daily solve history without touching overall progress.
   */
  dailySolvedBySet?: Record<string, Record<string, number>>;
  /** Problem set ids currently hidden from the Solved vs Target / Day trend line. */
  excludedTrendSetIds?: string[];
  /**
   * Recorded daily target ("Supposed / day") snapshots keyed by local date (`YYYY-MM-DD`)
   * and scope (`all` | `MSTC` | `HPGE` | `PSAD`). Preserves each day's target so later
   * item edits, deadline adjustments, or day rollovers do not rewrite past days.
   */
  dailyTargets?: Record<string, Partial<Record<ReviewAreaId | 'all', number>>>;
  /**
   * Net raw item answers ticked/flagged per local calendar day (`YYYY-MM-DD`),
   * used as a fallback activity signal for Day Streak when a probset's custom
   * `topicRanges` target caps `effectiveAnswered` deltas at zero.
   */
  dailyRawSolved?: Record<string, number>;
  /**
   * Specific local calendar dates (`YYYY-MM-DD`) marked by the user as rest/exempted
   * days so short missed gaps (e.g., Saturday pause or rest-day adjustment) do not
   * break an active Day Streak.
   */
  exemptedStreakDates?: string[];
}

const STORAGE_PREFIX = 'ce_progress_checker_v1';

export const emptyStore = (): ProgressStore => ({
  version: 1,
  sets: {},
  topicDeadlines: {},
  topicStartedAt: {},
  itemCountsZeroed: true,
});

const storageKey = (ownerId?: string | null) => `${STORAGE_PREFIX}_${ownerId || 'guest'}`;

/**
 * A stored curriculum is only trusted after a shape check: it is user-editable
 * data, and one malformed entry would take the whole panel down. A set whose
 * topic has gone is dropped rather than left dangling.
 */
function readCurriculum(raw: unknown): Curriculum | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const { topics, sets } = raw as { topics?: unknown; sets?: unknown };
  if (!Array.isArray(topics) || !Array.isArray(sets)) return undefined;

  const cleanTopics = topics.flatMap((entry): ReviewTopic[] => {
    const topic = entry as Partial<ReviewTopic>;
    if (!topic || typeof topic.id !== 'string' || typeof topic.name !== 'string') return [];
    if (topic.area !== 'MSTC' && topic.area !== 'HPGE' && topic.area !== 'PSAD') return [];
    return [{ id: topic.id, name: topic.name, area: topic.area }];
  });

  const known = new Set(cleanTopics.map((topic) => topic.id));
  const cleanSets = sets.flatMap((entry): ProblemSetDef[] => {
    const set = entry as Partial<ProblemSetDef>;
    if (!set || typeof set.id !== 'string' || typeof set.label !== 'string') return [];
    if (typeof set.topicId !== 'string' || !known.has(set.topicId)) return [];
    const count = Number(set.defaultItems);
    return [
      {
        id: set.id,
        topicId: set.topicId,
        label: set.label,
        defaultItems: Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0,
      },
    ];
  });

  return { topics: cleanTopics, sets: cleanSets };
}

export function loadProgress(ownerId?: string | null): ProgressStore {
  try {
    const raw = localStorage.getItem(storageKey(ownerId));
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<ProgressStore>;
    if (!parsed || parsed.version !== 1) return emptyStore();
    const curriculum = readCurriculum(parsed.curriculum);

    const savedSets = parsed.sets && typeof parsed.sets === 'object' ? parsed.sets : {};
    /*
     * Ledgers saved before the default changed carry itemCount: 20 on every
     * set they touched, so the card still reads 0/20. Zero those counts once;
     * a marker on the ledger means the next count the reviewee enters sticks.
     * Only the count is touched — ticks, flags, notes and deadlines survive.
     */
    const baseSets = parsed.itemCountsZeroed
      ? savedSets
      : Object.fromEntries(
          Object.entries(savedSets).map(([id, set]) => [id, { ...set, itemCount: 0 }])
        );
    const sets: Record<string, SetProgress> = Object.fromEntries(
      Object.entries(baseSets).map(([id, set]) => {
        const count = Number.isFinite(Number(set?.itemCount))
          ? Math.max(0, Math.round(Number(set.itemCount)))
          : 0;
        const cleanRanges = sanitizeTopicRanges(set?.topicRanges, count);
        return [
          id,
          {
            itemCount: count,
            answered: Array.isArray(set?.answered) ? set.answered : [],
            difficulty:
              set?.difficulty && typeof set.difficulty === 'object' ? set.difficulty : {},
            ...(cleanRanges.length > 0 ? { topicRanges: cleanRanges } : {}),
          },
        ];
      })
    );

    const cleanDailySolved: Record<string, Partial<Record<ReviewAreaId, number>>> = {};
    if (parsed.dailySolved && typeof parsed.dailySolved === 'object') {
      for (const [dateKey, perArea] of Object.entries(parsed.dailySolved)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !perArea || typeof perArea !== 'object') {
          continue;
        }
        const entry: Partial<Record<ReviewAreaId, number>> = {};
        for (const areaId of ['MSTC', 'HPGE', 'PSAD'] as const) {
          const val = Number((perArea as Record<string, unknown>)[areaId]);
          if (Number.isFinite(val) && val > 0) {
            entry[areaId] = Math.round(val);
          }
        }
        if (Object.keys(entry).length > 0) {
          cleanDailySolved[dateKey] = entry;
        }
      }
    }

    const cleanDailySolvedByTopic: Record<string, Record<string, number>> = {};
    if (parsed.dailySolvedByTopic && typeof parsed.dailySolvedByTopic === 'object') {
      for (const [dateKey, perTopic] of Object.entries(parsed.dailySolvedByTopic)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !perTopic || typeof perTopic !== 'object') {
          continue;
        }
        const entry: Record<string, number> = {};
        for (const [topicId, rawVal] of Object.entries(perTopic as Record<string, unknown>)) {
          const val = Number(rawVal);
          if (typeof topicId === 'string' && topicId && Number.isFinite(val) && val > 0) {
            entry[topicId] = Math.round(val);
          }
        }
        if (Object.keys(entry).length > 0) {
          cleanDailySolvedByTopic[dateKey] = entry;
        }
      }
    }

    const cleanDailySolvedBySet: Record<string, Record<string, number>> = {};
    if (parsed.dailySolvedBySet && typeof parsed.dailySolvedBySet === 'object') {
      for (const [dateKey, perSet] of Object.entries(parsed.dailySolvedBySet)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !perSet || typeof perSet !== 'object') {
          continue;
        }
        const entry: Record<string, number> = {};
        for (const [setId, rawVal] of Object.entries(perSet as Record<string, unknown>)) {
          const val = Number(rawVal);
          if (typeof setId === 'string' && setId && Number.isFinite(val) && val > 0) {
            entry[setId] = Math.round(val);
          }
        }
        if (Object.keys(entry).length > 0) {
          cleanDailySolvedBySet[dateKey] = entry;
        }
      }
    }

    const cleanExcludedTrendSetIds: string[] = Array.isArray(parsed.excludedTrendSetIds)
      ? Array.from(
          new Set(
            parsed.excludedTrendSetIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        )
      : [];

    const cleanDailyTargets: Record<string, Partial<Record<ReviewAreaId | 'all', number>>> = {};
    if (parsed.dailyTargets && typeof parsed.dailyTargets === 'object') {
      for (const [dateKey, perScope] of Object.entries(parsed.dailyTargets)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !perScope || typeof perScope !== 'object') {
          continue;
        }
        const entry: Partial<Record<ReviewAreaId | 'all', number>> = {};
        for (const scopeKey of ['all', 'MSTC', 'HPGE', 'PSAD'] as const) {
          const rawVal = (perScope as Record<string, unknown>)[scopeKey];
          if (rawVal === undefined || rawVal === null) continue;
          const val = Number(rawVal);
          if (Number.isFinite(val) && val >= 0) {
            entry[scopeKey] = Math.round(val);
          }
        }
        if (Object.keys(entry).length > 0) {
          cleanDailyTargets[dateKey] = entry;
        }
      }
    }

    const cleanDailyRawSolved: Record<string, number> = {};
    if (parsed.dailyRawSolved && typeof parsed.dailyRawSolved === 'object') {
      for (const [dateKey, rawVal] of Object.entries(parsed.dailyRawSolved)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
        const val = Number(rawVal);
        if (Number.isFinite(val) && val > 0) {
          cleanDailyRawSolved[dateKey] = Math.round(val);
        }
      }
    }

    const cleanExemptedStreakDates: string[] = Array.isArray(parsed.exemptedStreakDates)
      ? Array.from(
          new Set(
            parsed.exemptedStreakDates.filter(
              (dateKey): dateKey is string =>
                typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
            )
          )
        ).sort()
      : [];

    return {
      version: 1,
      sets,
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
      itemCountsZeroed: true,
      ...(Object.keys(cleanDailySolved).length > 0 ? { dailySolved: cleanDailySolved } : {}),
      ...(Object.keys(cleanDailySolvedByTopic).length > 0
        ? { dailySolvedByTopic: cleanDailySolvedByTopic }
        : {}),
      ...(Object.keys(cleanDailySolvedBySet).length > 0
        ? { dailySolvedBySet: cleanDailySolvedBySet }
        : {}),
      ...(cleanExcludedTrendSetIds.length > 0
        ? { excludedTrendSetIds: cleanExcludedTrendSetIds }
        : {}),
      ...(Object.keys(cleanDailyTargets).length > 0 ? { dailyTargets: cleanDailyTargets } : {}),
      ...(Object.keys(cleanDailyRawSolved).length > 0
        ? { dailyRawSolved: cleanDailyRawSolved }
        : {}),
      ...(cleanExemptedStreakDates.length > 0
        ? { exemptedStreakDates: cleanExemptedStreakDates }
        : {}),
      ...(curriculum ? { curriculum } : {}),
    };
  } catch {
    return emptyStore();
  }
}

export const PROGRESS_UPDATED_EVENT = 'ce-progress-store-updated';

export function saveProgress(ownerId: string | null | undefined, store: ProgressStore): void {
  try {
    localStorage.setItem(storageKey(ownerId), JSON.stringify(store));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(PROGRESS_UPDATED_EVENT, {
          detail: { ownerId: ownerId || null, store },
        })
      );
      window.dispatchEvent(
        new CustomEvent('ce-study-data-dirty', {
          detail: { uid: ownerId || null },
        })
      );
    }
  } catch {
    // A full or blocked quota must not break the screen; the in-memory state
    // still works for this session.
  }
}

const SCROLL_STORAGE_PREFIX = 'ce_progress_checker_scroll_v1';
const scrollStorageKey = (ownerId?: string | null) =>
  `${SCROLL_STORAGE_PREFIX}_${ownerId || 'guest'}`;

export function loadSetScrollTop(
  ownerId: string | null | undefined,
  setId: string
): number | null {
  try {
    const raw = localStorage.getItem(scrollStorageKey(ownerId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = parsed?.[setId];
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : null;
  } catch {
    return null;
  }
}

export function saveSetScrollTop(
  ownerId: string | null | undefined,
  setId: string,
  scrollTop: number | null
): void {
  try {
    const key = scrollStorageKey(ownerId);
    const raw = localStorage.getItem(key);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    if (scrollTop === null || !Number.isFinite(scrollTop) || scrollTop < 0) {
      delete map[setId];
    } else {
      map[setId] = Math.round(scrollTop);
    }
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota or restricted storage errors
  }
}

function sanitizeTopicRanges(raw: unknown, itemCount: number): SetTopicRange[] {
  if (!Array.isArray(raw) || itemCount <= 0) return [];
  const valid: SetTopicRange[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i] as Partial<SetTopicRange> | null | undefined;
    if (!entry || typeof entry !== 'object') continue;
    const rawFrom = Number(entry.from);
    const rawTo = Number(entry.to);
    const label = typeof entry.topicLabel === 'string' ? entry.topicLabel.trim() : '';
    if (!Number.isFinite(rawFrom) || !Number.isFinite(rawTo) || !label) continue;
    const minBound = Math.min(Math.round(rawFrom), Math.round(rawTo));
    const maxBound = Math.max(Math.round(rawFrom), Math.round(rawTo));
    if (maxBound < 1 || minBound > itemCount) continue;
    const from = Math.max(1, minBound);
    const to = Math.min(itemCount, maxBound);
    if (from > to) continue;
    const span = to - from + 1;
    const id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `rng-${from}-${to}-${i}`;
    const rawTarget = entry.targetCount;
    let targetCount: number | undefined;
    if (rawTarget !== undefined && rawTarget !== null && Number.isFinite(Number(rawTarget))) {
      const clamped = Math.max(0, Math.min(span, Math.round(Number(rawTarget))));
      if (clamped < span) targetCount = clamped;
    }
    valid.push({
      id,
      from,
      to,
      topicLabel: label,
      ...(targetCount !== undefined ? { targetCount } : {}),
    });
  }
  valid.sort((a, b) => a.from - b.from || a.to - b.to);
  return valid;
}

/** A set's ledger, seeded with its default item count the first time it is seen. */
export function setProgressFor(store: ProgressStore, def: ProblemSetDef): SetProgress {
  const existing = store.sets[def.id];
  if (existing) {
    // Zero is a real count here — a set whose size has not been entered yet —
    // so the stored number wins whenever it is a number at all.
    const stored = Number(existing.itemCount);
    const itemCount = Number.isFinite(stored) ? Math.max(0, Math.round(stored)) : def.defaultItems;
    const cleanRanges = sanitizeTopicRanges(existing.topicRanges, itemCount);
    return {
      itemCount,
      answered: Array.isArray(existing.answered) ? existing.answered : [],
      difficulty: existing.difficulty && typeof existing.difficulty === 'object' ? existing.difficulty : {},
      ...(cleanRanges.length > 0 ? { topicRanges: cleanRanges } : {}),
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

/**
 * Net items ticked off on a calendar day (today by default), optionally
 * narrowed to some areas. `computeOverall().dueToday` is a target, so this is
 * what gets subtracted from it to say how much of the day is still owed.
 */
export function solvedOn(
  store: ProgressStore,
  now: Date = new Date(),
  areas: readonly ReviewAreaId[] = ['MSTC', 'HPGE', 'PSAD']
): number {
  const day = store.dailySolved?.[todayKey(now)];
  if (!day) return 0;
  let total = 0;
  for (const areaId of areas) {
    const value = Number(day[areaId] ?? 0);
    if (Number.isFinite(value) && value > 0) total += value;
  }
  return total;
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

export interface EffectiveSetCounts {
  rawTotal: number;
  rawAnswered: number;
  effectiveTotal: number;
  effectiveAnswered: number;
  remaining: number;
  hasCustomTargets: boolean;
}

/**
 * Computes both the raw item count and the goal-adjusted effective count for a
 * problem set. Labeled ranges with a `targetCount` count toward `effectiveTotal`
 * up to that target (capping `effectiveAnswered` per range at its target so bonus
 * solves inside one subtopic do not prematurely clear another), while unlabeled
 * items count 1:1.
 */
export function computeEffectiveSetCounts(set: SetProgress): EffectiveSetCounts {
  const rawTotal = Math.max(0, set.itemCount);
  if (rawTotal <= 0) {
    return {
      rawTotal: 0,
      rawAnswered: 0,
      effectiveTotal: 0,
      effectiveAnswered: 0,
      remaining: 0,
      hasCustomTargets: false,
    };
  }

  const validAnswered = new Set<number>();
  for (const n of set.answered) {
    if (n >= 1 && n <= rawTotal) validAnswered.add(n);
  }
  const rawAnswered = validAnswered.size;

  const ranges = sanitizeTopicRanges(set.topicRanges, rawTotal);
  if (ranges.length === 0) {
    return {
      rawTotal,
      rawAnswered,
      effectiveTotal: rawTotal,
      effectiveAnswered: rawAnswered,
      remaining: Math.max(0, rawTotal - rawAnswered),
      hasCustomTargets: false,
    };
  }

  const covered = new Set<number>();
  let effectiveTotal = 0;
  let effectiveAnswered = 0;
  let hasCustomTargets = false;

  for (const r of ranges) {
    let spanCount = 0;
    let answeredInRange = 0;
    for (let item = r.from; item <= r.to; item += 1) {
      if (covered.has(item)) continue;
      covered.add(item);
      spanCount += 1;
      if (validAnswered.has(item)) answeredInRange += 1;
    }
    if (spanCount === 0) continue;
    const goal =
      r.targetCount !== undefined
        ? Math.max(0, Math.min(spanCount, Math.round(r.targetCount)))
        : spanCount;
    if (goal < spanCount) hasCustomTargets = true;
    effectiveTotal += goal;
    effectiveAnswered += Math.min(answeredInRange, goal);
  }

  for (let item = 1; item <= rawTotal; item += 1) {
    if (covered.has(item)) continue;
    effectiveTotal += 1;
    if (validAnswered.has(item)) effectiveAnswered += 1;
  }

  return {
    rawTotal,
    rawAnswered,
    effectiveTotal,
    effectiveAnswered,
    remaining: Math.max(0, effectiveTotal - effectiveAnswered),
    hasCustomTargets,
  };
}

export interface RangeProgressSummary {
  span: number;
  target: number;
  answered: number;
  effectiveAnswered: number;
  remaining: number;
  isComplete: boolean;
  isCustomTarget: boolean;
}

/** Progress breakdown for a single `SetTopicRange` within a set. */
export function computeRangeProgress(
  set: SetProgress,
  range: SetTopicRange
): RangeProgressSummary {
  if (set.itemCount <= 0) {
    return {
      span: 0,
      target: 0,
      answered: 0,
      effectiveAnswered: 0,
      remaining: 0,
      isComplete: false,
      isCustomTarget: false,
    };
  }
  const from = Math.max(1, Math.min(set.itemCount, range.from));
  const to = Math.max(1, Math.min(set.itemCount, range.to));
  if (from > to) {
    return {
      span: 0,
      target: 0,
      answered: 0,
      effectiveAnswered: 0,
      remaining: 0,
      isComplete: false,
      isCustomTarget: false,
    };
  }
  const span = to - from + 1;
  const isCustomTarget =
    range.targetCount !== undefined &&
    Number.isFinite(range.targetCount) &&
    Math.round(range.targetCount) < span;
  const target = isCustomTarget
    ? Math.max(0, Math.min(span, Math.round(range.targetCount!)))
    : span;

  const answeredSet = new Set(set.answered);
  let answered = 0;
  for (let item = from; item <= to; item += 1) {
    if (answeredSet.has(item)) answered += 1;
  }
  const effectiveAnswered = Math.min(answered, target);
  const remaining = Math.max(0, target - effectiveAnswered);
  return {
    span,
    target,
    answered,
    effectiveAnswered,
    remaining,
    isComplete: answered >= target,
    isCustomTarget,
  };
}

export interface SetStats {
  total: number;
  rawTotal: number;
  answered: number;
  rawAnswered: number;
  remaining: number;
  percent: number;
  hasCustomTargets: boolean;
  difficulties: Record<Difficulty, number>;
}

/** One problem set on its own, for the card grid inside an area. */
export function computeSetStats(def: ProblemSetDef, store: ProgressStore): SetStats {
  const set = setProgressFor(store, def);
  const eff = computeEffectiveSetCounts(set);
  const difficulties: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };
  for (const [item, level] of Object.entries(set.difficulty)) {
    const n = Number(item);
    if (n >= 1 && n <= set.itemCount) difficulties[level] += 1;
  }
  return {
    total: eff.effectiveTotal,
    rawTotal: eff.rawTotal,
    answered: eff.effectiveAnswered,
    rawAnswered: eff.rawAnswered,
    remaining: eff.remaining,
    percent:
      eff.effectiveTotal > 0 ? Math.round((eff.effectiveAnswered / eff.effectiveTotal) * 100) : 0,
    hasCustomTargets: eff.hasCustomTargets,
    difficulties,
  };
}

/**
 * Lowest 1-based item index that has not been marked answered yet (skipping
 * items in custom-target ranges whose item goal is already reached), or `null`
 * when the set is empty or every active item/goal is satisfied.
 */
export function findFirstUnansweredItem(
  itemCount: number,
  answered: readonly number[],
  topicRanges?: readonly SetTopicRange[]
): number | null {
  if (itemCount <= 0) return null;
  const answeredSet = new Set(answered);
  const cleanRanges = sanitizeTopicRanges(topicRanges, itemCount);

  const satisfiedItems = new Set<number>();
  for (const r of cleanRanges) {
    if (r.targetCount === undefined) continue;
    let count = 0;
    for (let i = r.from; i <= r.to; i += 1) {
      if (answeredSet.has(i)) count += 1;
    }
    if (count >= r.targetCount) {
      for (let i = r.from; i <= r.to; i += 1) satisfiedItems.add(i);
    }
  }

  for (let item = 1; item <= itemCount; item += 1) {
    if (!answeredSet.has(item) && !satisfiedItems.has(item)) return item;
  }
  return null;
}

export interface TopicStats {
  topicId: string;
  totalItems: number;
  rawTotalItems: number;
  answered: number;
  remaining: number;
  /** 0..100, rounded. */
  percent: number;
  deadline?: string;
  daysLeft: number | null;
  /** Items to work per day to finish on time; null when there is no deadline. */
  perDay: number | null;
  /** Net items solved today for this topic. */
  solvedToday: number;
  /** Today's daily target (computed from items remaining at start of today). */
  todayTarget: number | null;
  /** Unanswered items still left for today's target in this topic. */
  leftToday: number | null;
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
  now: Date = new Date(),
  sets: ProblemSetDef[] = PROBLEM_SETS
): TopicStats {
  const defs = sets.filter((s) => s.topicId === topicId);
  let totalItems = 0;
  let rawTotalItems = 0;
  let answered = 0;
  const difficulties: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };

  for (const def of defs) {
    const set = setProgressFor(store, def);
    const eff = computeEffectiveSetCounts(set);
    totalItems += eff.effectiveTotal;
    rawTotalItems += eff.rawTotal;
    answered += eff.effectiveAnswered;
    for (const [item, level] of Object.entries(set.difficulty)) {
      const n = Number(item);
      if (n >= 1 && n <= set.itemCount) difficulties[level] += 1;
    }
  }

  const remaining = Math.max(0, totalItems - answered);
  const percent = totalItems > 0 ? Math.round((answered / totalItems) * 100) : 0;
  const deadline = store.topicDeadlines[topicId];
  const daysLeft = daysUntil(deadline, now);
  const isComplete = (totalItems > 0 || rawTotalItems > 0) && remaining === 0;
  const solvedToday = Math.max(0, store.dailySolvedByTopic?.[todayKey(now)]?.[topicId] ?? 0);

  let perDay: number | null = null;
  let todayTarget: number | null = null;
  let leftToday: number | null = null;
  let expectedByNow: number | null = null;
  let paceDelta: number | null = null;

  if (deadline && daysLeft !== null) {
    // A deadline that has arrived still needs a number, so an overdue topic
    // asks for everything today rather than dividing by zero.
    perDay = remaining === 0 ? 0 : daysLeft > 0 ? Math.ceil(remaining / daysLeft) : remaining;

    const startOfTodayRemaining = remaining + solvedToday;
    todayTarget =
      startOfTodayRemaining === 0
        ? 0
        : daysLeft > 0
        ? Math.ceil(startOfTodayRemaining / daysLeft)
        : startOfTodayRemaining;
    leftToday =
      remaining === 0
        ? 0
        : Math.min(remaining, Math.max(0, todayTarget - solvedToday));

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
    rawTotalItems,
    answered,
    remaining,
    percent,
    deadline,
    daysLeft,
    perDay,
    solvedToday,
    todayTarget,
    leftToday,
    expectedByNow,
    paceDelta,
    difficulties,
    isComplete,
    isOverdue: Boolean(deadline && daysLeft !== null && daysLeft < 0 && remaining > 0),
  };
}

export interface OverallStats {
  totalItems: number;
  rawTotalItems: number;
  answered: number;
  remaining: number;
  percent: number;
  difficulties: Record<Difficulty, number>;
  /** Items to work today across every topic that has a deadline. */
  dueToday: number;
  /** Combined daily target across all planned topics for today. */
  todayTarget: number;
  /** Unanswered items still left for today across planned topics. */
  leftToday: number;
  topicsComplete: number;
  topicsTotal: number;
  topicsOverdue: number;
}

export function computeOverall(
  store: ProgressStore,
  topicIds: string[] = REVIEW_TOPICS.map((t) => t.id),
  now: Date = new Date(),
  sets: ProblemSetDef[] = PROBLEM_SETS
): OverallStats {
  const totals: OverallStats = {
    totalItems: 0,
    rawTotalItems: 0,
    answered: 0,
    remaining: 0,
    percent: 0,
    difficulties: { easy: 0, medium: 0, hard: 0 },
    dueToday: 0,
    todayTarget: 0,
    leftToday: 0,
    topicsComplete: 0,
    topicsTotal: topicIds.length,
    topicsOverdue: 0,
  };

  let sumTopicLeft = 0;

  for (const topicId of topicIds) {
    const stats = computeTopicStats(topicId, store, now, sets);
    totals.totalItems += stats.totalItems;
    totals.rawTotalItems += stats.rawTotalItems;
    totals.answered += stats.answered;
    totals.remaining += stats.remaining;
    totals.dueToday += stats.perDay ?? 0;
    totals.todayTarget += stats.todayTarget ?? 0;
    sumTopicLeft += stats.leftToday ?? 0;
    if (stats.isComplete) totals.topicsComplete += 1;
    if (stats.isOverdue) totals.topicsOverdue += 1;
    for (const level of DIFFICULTIES) totals.difficulties[level] += stats.difficulties[level];
  }

  totals.leftToday = sumTopicLeft;
  totals.percent = totals.totalItems > 0 ? Math.round((totals.answered / totals.totalItems) * 100) : 0;
  return totals;
}

export function topicsForArea(
  area: ReviewAreaId | 'all',
  topics: ReviewTopic[] = REVIEW_TOPICS
): ReviewTopic[] {
  return area === 'all' ? topics : topics.filter((t) => t.area === area);
}

export function setsForTopic(topicId: string, sets: ProblemSetDef[] = PROBLEM_SETS): ProblemSetDef[] {
  return sets.filter((s) => s.topicId === topicId);
}

/*
 * Mutations are pure: each returns a new store rather than editing in place, so
 * the component can hand the result straight to `setState` and the persistence
 * effect sees exactly one write per action.
 */

function resolveAreaForTopic(store: ProgressStore, topicId: string): ReviewAreaId | null {
  const custom = store.curriculum?.topics.find((t) => t.id === topicId);
  if (custom) return custom.area;
  const builtin = REVIEW_TOPICS.find((t) => t.id === topicId);
  if (builtin) return builtin.area;
  if (topicId === 'ut-mstc') return 'MSTC';
  if (topicId === 'ut-hpge') return 'HPGE';
  if (topicId === 'ut-psad') return 'PSAD';
  return null;
}

function recordDailySolvedDeltas(
  store: ProgressStore,
  def: ProblemSetDef,
  delta: number,
  now: Date
): {
  dailySolved: Record<string, Partial<Record<ReviewAreaId, number>>> | undefined;
  dailySolvedByTopic: Record<string, Record<string, number>> | undefined;
  dailySolvedBySet: Record<string, Record<string, number>> | undefined;
} {
  if (delta === 0) {
    return {
      dailySolved: store.dailySolved,
      dailySolvedByTopic: store.dailySolvedByTopic,
      dailySolvedBySet: store.dailySolvedBySet,
    };
  }
  const day = todayKey(now);

  const nextDailySolvedByTopic = { ...(store.dailySolvedByTopic ?? {}) };
  const existingTopics = nextDailySolvedByTopic[day] ?? {};
  const nextTopicVal = Math.max(0, (existingTopics[def.topicId] ?? 0) + delta);
  const nextDayTopics: Record<string, number> = { ...existingTopics };
  if (nextTopicVal > 0) {
    nextDayTopics[def.topicId] = nextTopicVal;
  } else {
    delete nextDayTopics[def.topicId];
  }
  if (Object.keys(nextDayTopics).length > 0) {
    nextDailySolvedByTopic[day] = nextDayTopics;
  } else {
    delete nextDailySolvedByTopic[day];
  }
  const dailySolvedByTopic =
    Object.keys(nextDailySolvedByTopic).length > 0 ? nextDailySolvedByTopic : undefined;

  const nextDailySolvedBySet = { ...(store.dailySolvedBySet ?? {}) };
  const existingSets = nextDailySolvedBySet[day] ?? {};
  const nextSetVal = Math.max(0, (existingSets[def.id] ?? 0) + delta);
  const nextDaySets: Record<string, number> = { ...existingSets };
  if (nextSetVal > 0) {
    nextDaySets[def.id] = nextSetVal;
  } else {
    delete nextDaySets[def.id];
  }
  if (Object.keys(nextDaySets).length > 0) {
    nextDailySolvedBySet[day] = nextDaySets;
  } else {
    delete nextDailySolvedBySet[day];
  }
  const dailySolvedBySet =
    Object.keys(nextDailySolvedBySet).length > 0 ? nextDailySolvedBySet : undefined;

  const area = resolveAreaForTopic(store, def.topicId);
  if (!area) {
    return { dailySolved: store.dailySolved, dailySolvedByTopic, dailySolvedBySet };
  }
  const existingDay = store.dailySolved?.[day] ?? {};
  const nextVal = Math.max(0, (existingDay[area] ?? 0) + delta);
  const nextDay: Partial<Record<ReviewAreaId, number>> = { ...existingDay };
  if (nextVal > 0) {
    nextDay[area] = nextVal;
  } else {
    delete nextDay[area];
  }
  const nextDailySolved = { ...(store.dailySolved ?? {}) };
  if (Object.keys(nextDay).length > 0) {
    nextDailySolved[day] = nextDay;
  } else {
    delete nextDailySolved[day];
  }
  const dailySolved = Object.keys(nextDailySolved).length > 0 ? nextDailySolved : undefined;

  return { dailySolved, dailySolvedByTopic, dailySolvedBySet };
}

function withSet(
  store: ProgressStore,
  def: ProblemSetDef,
  update: (set: SetProgress) => SetProgress,
  now: Date = new Date(),
  trackRaw = false
): ProgressStore {
  const current = setProgressFor(store, def);
  const updated = update(current);
  const prevEff = computeEffectiveSetCounts(current);
  const nextEff = computeEffectiveSetCounts(updated);
  const { dailySolved, dailySolvedByTopic, dailySolvedBySet } = recordDailySolvedDeltas(
    store,
    def,
    nextEff.effectiveAnswered - prevEff.effectiveAnswered,
    now
  );
  const rawDelta = trackRaw ? nextEff.rawAnswered - prevEff.rawAnswered : 0;
  let dailyRawSolved = store.dailyRawSolved;
  if (rawDelta !== 0) {
    const day = todayKey(now);
    const nextRawMap = { ...(store.dailyRawSolved ?? {}) };
    const nextRawVal = Math.max(0, (nextRawMap[day] ?? 0) + rawDelta);
    if (nextRawVal > 0) {
      nextRawMap[day] = nextRawVal;
    } else {
      delete nextRawMap[day];
    }
    dailyRawSolved = Object.keys(nextRawMap).length > 0 ? nextRawMap : undefined;
  }

  const nextStore: ProgressStore = {
    ...store,
    sets: { ...store.sets, [def.id]: updated },
  };
  if (dailySolved) {
    nextStore.dailySolved = dailySolved;
  } else {
    delete nextStore.dailySolved;
  }
  if (dailySolvedByTopic) {
    nextStore.dailySolvedByTopic = dailySolvedByTopic;
  } else {
    delete nextStore.dailySolvedByTopic;
  }
  if (dailySolvedBySet) {
    nextStore.dailySolvedBySet = dailySolvedBySet;
  } else {
    delete nextStore.dailySolvedBySet;
  }
  if (dailyRawSolved) {
    nextStore.dailyRawSolved = dailyRawSolved;
  } else {
    delete nextStore.dailyRawSolved;
  }
  return nextStore;
}

/**
 * Updates range metadata / quotas on a set without mutating `dailySolved`,
 * because planning how many items to answer in a range is not solving items today.
 */
function withSetRanges(
  store: ProgressStore,
  def: ProblemSetDef,
  update: (set: SetProgress) => SetProgress
): ProgressStore {
  const current = setProgressFor(store, def);
  const updated = update(current);
  return {
    ...store,
    sets: { ...store.sets, [def.id]: updated },
  };
}

export function toggleAnswered(
  store: ProgressStore,
  def: ProblemSetDef,
  item: number,
  now: Date = new Date()
): ProgressStore {
  return withSet(
    store,
    def,
    (set) => {
      const has = set.answered.includes(item);
      return {
        ...set,
        answered: has ? set.answered.filter((n) => n !== item) : [...set.answered, item].sort((a, b) => a - b),
      };
    },
    now,
    true
  );
}

export function setItemDifficulty(
  store: ProgressStore,
  def: ProblemSetDef,
  item: number,
  level: Difficulty | null,
  now: Date = new Date()
): ProgressStore {
  return withSet(
    store,
    def,
    (set) => {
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
    },
    now,
    true
  );
}

export function setItemCount(
  store: ProgressStore,
  def: ProblemSetDef,
  count: number,
  now: Date = new Date()
): ProgressStore {
  const itemCount = Math.min(500, Math.max(0, Math.round(count) || 0));
  return withSet(
    store,
    def,
    (set) => {
      const clippedRanges = sanitizeTopicRanges(set.topicRanges, itemCount);
      const next: SetProgress = {
        ...set,
        itemCount,
        // Shrinking a set must not leave ticks pointing at items that no longer
        // exist; they would silently inflate every total.
        answered: set.answered.filter((n) => n >= 1 && n <= itemCount),
        difficulty: Object.fromEntries(
          Object.entries(set.difficulty).filter(([item]) => Number(item) >= 1 && Number(item) <= itemCount)
        ),
      };
      if (clippedRanges.length > 0) {
        next.topicRanges = clippedRanges;
      } else {
        delete next.topicRanges;
      }
      return next;
    },
    now
  );
}

export function markAllSetAnswered(
  store: ProgressStore,
  def: ProblemSetDef,
  now: Date = new Date()
): ProgressStore {
  return withSet(
    store,
    def,
    (set) => ({
      ...set,
      answered: Array.from({ length: set.itemCount }, (_, i) => i + 1),
    }),
    now
  );
}

export function clearSetProgress(
  store: ProgressStore,
  def: ProblemSetDef,
  now: Date = new Date()
): ProgressStore {
  return withSet(
    store,
    def,
    (set) => ({
      itemCount: set.itemCount,
      answered: [],
      difficulty: {},
      ...(set.topicRanges?.length ? { topicRanges: set.topicRanges } : {}),
    }),
    now
  );
}

/**
 * Resolves the specific covered topic label for a 1-based `item` inside a
 * problem set's `topicRanges`, or `null` when that item is unlabeled.
 */
export function findCoveredTopicForItem(
  ranges: readonly SetTopicRange[] | undefined,
  item: number
): string | null {
  if (!ranges?.length) return null;
  for (const r of ranges) {
    if (item >= r.from && item <= r.to) return r.topicLabel;
  }
  return null;
}

/**
 * Suggests the lowest 1-based item not yet covered by any `topicRanges` entry,
 * making sequential section tagging inside a probset effortless.
 */
export function nextUnlabeledRangeStart(
  itemCount: number,
  ranges: readonly SetTopicRange[] | undefined
): number {
  if (itemCount <= 0) return 1;
  if (!ranges?.length) return 1;
  for (let i = 1; i <= itemCount; i += 1) {
    if (!findCoveredTopicForItem(ranges, i)) return i;
  }
  return 1;
}

/**
 * Distinct covered-topic labels previously entered anywhere in the user's
 * ledger, sorted alphabetically for quick autocomplete suggestions.
 */
export function collectKnownCoveredTopics(store: ProgressStore): string[] {
  const seen = new Map<string, string>();
  for (const set of Object.values(store.sets)) {
    for (const r of set.topicRanges ?? []) {
      const trimmed = r.topicLabel.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) seen.set(key, trimmed);
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Assigns `topicLabel` (and optional custom `targetCount`) to items `[from, to]`
 * inside `def`, splitting or trimming any overlapping ranges so every item
 * belongs to at most one specific topic and merging adjacent same-label spans.
 */
export function upsertSetTopicRange(
  store: ProgressStore,
  def: ProblemSetDef,
  fromRaw: number,
  toRaw: number,
  topicLabelRaw: string,
  targetCountRaw?: number | null
): ProgressStore {
  const label = topicLabelRaw.trim();
  if (!label) return store;
  const current = setProgressFor(store, def);
  if (current.itemCount <= 0) return store;
  if (!Number.isFinite(fromRaw) || !Number.isFinite(toRaw)) return store;

  const a = Math.max(1, Math.min(current.itemCount, Math.round(fromRaw)));
  const b = Math.max(1, Math.min(current.itemCount, Math.round(toRaw)));
  const from = Math.min(a, b);
  const to = Math.max(a, b);
  const newSpan = to - from + 1;
  let newTargetCount: number | undefined;
  if (
    targetCountRaw !== undefined &&
    targetCountRaw !== null &&
    Number.isFinite(Number(targetCountRaw))
  ) {
    const clamped = Math.max(0, Math.min(newSpan, Math.round(Number(targetCountRaw))));
    if (clamped < newSpan) newTargetCount = clamped;
  }

  return withSetRanges(store, def, (set) => {
    const existing = sanitizeTopicRanges(set.topicRanges, set.itemCount);
    const splitPieces: SetTopicRange[] = [];
    let suffix = 0;

    for (const r of existing) {
      if (r.to < from || r.from > to) {
        splitPieces.push(r);
        continue;
      }
      const oldSpan = r.to - r.from + 1;
      if (r.from < from) {
        const pieceSpan = from - r.from;
        const pieceTarget =
          r.targetCount !== undefined
            ? Math.min(pieceSpan, Math.round((r.targetCount * pieceSpan) / oldSpan))
            : undefined;
        splitPieces.push({
          id: `${r.id}-L${suffix++}`,
          from: r.from,
          to: from - 1,
          topicLabel: r.topicLabel,
          ...(pieceTarget !== undefined && pieceTarget < pieceSpan
            ? { targetCount: pieceTarget }
            : {}),
        });
      }
      if (r.to > to) {
        const pieceSpan = r.to - to;
        const pieceTarget =
          r.targetCount !== undefined
            ? Math.min(pieceSpan, Math.round((r.targetCount * pieceSpan) / oldSpan))
            : undefined;
        splitPieces.push({
          id: `${r.id}-R${suffix++}`,
          from: to + 1,
          to: r.to,
          topicLabel: r.topicLabel,
          ...(pieceTarget !== undefined && pieceTarget < pieceSpan
            ? { targetCount: pieceTarget }
            : {}),
        });
      }
    }

    const takenIds = new Set(splitPieces.map((r) => r.id));
    let newId = `tr-${from}-${to}`;
    let bump = 1;
    while (takenIds.has(newId)) {
      newId = `tr-${from}-${to}-${bump}`;
      bump += 1;
    }

    splitPieces.push({
      id: newId,
      from,
      to,
      topicLabel: label,
      ...(newTargetCount !== undefined ? { targetCount: newTargetCount } : {}),
    });
    splitPieces.sort((x, y) => x.from - y.from || x.to - y.to);

    const merged: SetTopicRange[] = [];
    for (const r of splitPieces) {
      const prev = merged[merged.length - 1];
      if (
        prev &&
        prev.to + 1 === r.from &&
        prev.topicLabel.trim().toLowerCase() === r.topicLabel.trim().toLowerCase()
      ) {
        const prevSpan = prev.to - prev.from + 1;
        const rSpan = r.to - r.from + 1;
        const prevEff = prev.targetCount !== undefined ? Math.min(prevSpan, prev.targetCount) : prevSpan;
        const rEff = r.targetCount !== undefined ? Math.min(rSpan, r.targetCount) : rSpan;
        const mergedSpan = r.to - prev.from + 1;
        const mergedTarget = Math.min(mergedSpan, prevEff + rEff);
        const nextRange: SetTopicRange = {
          id: prev.id,
          from: prev.from,
          to: r.to,
          topicLabel: prev.topicLabel,
          ...(mergedTarget < mergedSpan ? { targetCount: mergedTarget } : {}),
        };
        merged[merged.length - 1] = nextRange;
      } else {
        merged.push(r);
      }
    }

    return {
      ...set,
      topicRanges: merged,
    };
  });
}

/**
 * Updates (or resets with `null`) the custom `targetCount` for an existing
 * topic range inside `def`.
 */
export function setTopicRangeTarget(
  store: ProgressStore,
  def: ProblemSetDef,
  rangeId: string,
  targetCountRaw: number | null
): ProgressStore {
  return withSetRanges(store, def, (set) => {
    const existing = sanitizeTopicRanges(set.topicRanges, set.itemCount);
    let changed = false;
    const nextRanges = existing.map((r) => {
      if (r.id !== rangeId) return r;
      const span = r.to - r.from + 1;
      let nextTarget: number | undefined;
      if (targetCountRaw !== null && Number.isFinite(Number(targetCountRaw))) {
        const clamped = Math.max(0, Math.min(span, Math.round(Number(targetCountRaw))));
        if (clamped < span) nextTarget = clamped;
      }
      if (nextTarget === r.targetCount) return r;
      changed = true;
      const next: SetTopicRange = { id: r.id, from: r.from, to: r.to, topicLabel: r.topicLabel };
      if (nextTarget !== undefined) next.targetCount = nextTarget;
      return next;
    });
    if (!changed) return set;
    return {
      ...set,
      topicRanges: nextRanges,
    };
  });
}

export function removeSetTopicRange(
  store: ProgressStore,
  def: ProblemSetDef,
  rangeId: string
): ProgressStore {
  return withSetRanges(store, def, (set) => {
    const nextRanges = (set.topicRanges ?? []).filter((r) => r.id !== rangeId);
    const next: SetProgress = { ...set };
    if (nextRanges.length > 0) {
      next.topicRanges = nextRanges;
    } else {
      delete next.topicRanges;
    }
    return next;
  });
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

/*
 * Curriculum edits.
 *
 * Every one of these writes the whole curriculum down, because the seed is
 * derived rather than stored: until the first edit there is nothing on disk to
 * change. Writing on edit also means a reviewee who never renames anything
 * carries no copy of a list they never touched.
 */

const withCurriculum = (store: ProgressStore, curriculum: Curriculum): ProgressStore => ({
  ...store,
  curriculum,
});

const nextId = (prefix: string, taken: string[]): string => {
  let n = 1;
  while (taken.includes(`${prefix}-${n}`)) n += 1;
  return `${prefix}-${n}`;
};

export function renameTopic(
  store: ProgressStore,
  curriculum: Curriculum,
  topicId: string,
  name: string
): ProgressStore {
  const trimmed = name.trim();
  if (!trimmed) return store;
  return withCurriculum(store, {
    ...curriculum,
    topics: curriculum.topics.map((topic) =>
      topic.id === topicId ? { ...topic, name: trimmed } : topic
    ),
  });
}

export function renameSet(
  store: ProgressStore,
  curriculum: Curriculum,
  setId: string,
  name: string
): ProgressStore {
  const trimmed = name.trim();
  if (!trimmed) return store;
  return withCurriculum(store, {
    ...curriculum,
    sets: curriculum.sets.map((set) => (set.id === setId ? { ...set, label: trimmed } : set)),
  });
}

/** Appends a new topic to the end of its area, ready to be renamed. */
export function addTopic(
  store: ProgressStore,
  curriculum: Curriculum,
  area: ReviewAreaId
): { store: ProgressStore; topic: ReviewTopic } {
  const topic: ReviewTopic = {
    id: nextId('ut', curriculum.topics.map((t) => t.id)),
    name: 'Topic',
    area,
  };
  return {
    store: withCurriculum(store, { ...curriculum, topics: [...curriculum.topics, topic] }),
    topic,
  };
}

/** Appends a new set to the end of a topic, with no items until one is entered. */
export function addSet(
  store: ProgressStore,
  curriculum: Curriculum,
  topicId: string
): { store: ProgressStore; set: ProblemSetDef } {
  const set: ProblemSetDef = {
    id: nextId('us', curriculum.sets.map((s) => s.id)),
    topicId,
    label: 'Probset',
    defaultItems: 0,
  };
  return {
    store: withCurriculum(store, { ...curriculum, sets: [...curriculum.sets, set] }),
    set,
  };
}

export function deleteTopic(
  store: ProgressStore,
  curriculum: Curriculum,
  topicId: string
): ProgressStore {
  if (!curriculum.topics.some((t) => t.id === topicId)) return store;
  const removedSetIds = new Set(
    curriculum.sets.filter((s) => s.topicId === topicId).map((s) => s.id)
  );
  const nextCurriculum: Curriculum = {
    topics: curriculum.topics.filter((t) => t.id !== topicId),
    sets: curriculum.sets.filter((s) => s.topicId !== topicId),
  };

  const nextSets = { ...store.sets };
  for (const sid of removedSetIds) delete nextSets[sid];

  const nextSetNotes = store.setNotes ? { ...store.setNotes } : undefined;
  if (nextSetNotes) {
    for (const sid of removedSetIds) delete nextSetNotes[sid];
  }

  const nextDeadlines = { ...store.topicDeadlines };
  delete nextDeadlines[topicId];

  const nextStartedAt = { ...store.topicStartedAt };
  delete nextStartedAt[topicId];

  const nextExcludedTrend = store.excludedTrendSetIds
    ? store.excludedTrendSetIds.filter((id) => !removedSetIds.has(id))
    : undefined;

  const nextStore: ProgressStore = {
    ...store,
    sets: nextSets,
    topicDeadlines: nextDeadlines,
    topicStartedAt: nextStartedAt,
    ...(nextSetNotes ? { setNotes: nextSetNotes } : {}),
    curriculum: nextCurriculum,
  };
  if (nextExcludedTrend && nextExcludedTrend.length > 0) {
    nextStore.excludedTrendSetIds = nextExcludedTrend;
  } else {
    delete nextStore.excludedTrendSetIds;
  }
  return nextStore;
}

/**
 * Deletes a single problem set from the curriculum and cleans up its progress,
 * notes, trend-exclusion flag, and per-set daily logs while leaving sibling
 * sets and its parent topic intact.
 */
export function deleteSet(
  store: ProgressStore,
  curriculum: Curriculum,
  setId: string
): ProgressStore {
  if (!curriculum.sets.some((s) => s.id === setId)) return store;

  const nextCurriculum: Curriculum = {
    topics: curriculum.topics,
    sets: curriculum.sets.filter((s) => s.id !== setId),
  };

  const nextSets = { ...store.sets };
  delete nextSets[setId];

  const nextSetNotes = store.setNotes ? { ...store.setNotes } : undefined;
  if (nextSetNotes) {
    delete nextSetNotes[setId];
  }

  const nextExcludedTrend = store.excludedTrendSetIds
    ? store.excludedTrendSetIds.filter((id) => id !== setId)
    : undefined;

  let nextDailySolvedBySet: Record<string, Record<string, number>> | undefined;
  if (store.dailySolvedBySet) {
    const cleaned: Record<string, Record<string, number>> = {};
    for (const [day, map] of Object.entries(store.dailySolvedBySet)) {
      if (!map || !(setId in map)) {
        if (map && Object.keys(map).length > 0) cleaned[day] = map;
        continue;
      }
      const { [setId]: _removed, ...rest } = map;
      if (Object.keys(rest).length > 0) cleaned[day] = rest;
    }
    if (Object.keys(cleaned).length > 0) {
      nextDailySolvedBySet = cleaned;
    }
  }

  const nextStore: ProgressStore = {
    ...store,
    sets: nextSets,
    ...(nextSetNotes && Object.keys(nextSetNotes).length > 0 ? { setNotes: nextSetNotes } : {}),
    curriculum: nextCurriculum,
  };
  if (!nextSetNotes || Object.keys(nextSetNotes).length === 0) {
    delete nextStore.setNotes;
  }
  if (nextDailySolvedBySet) {
    nextStore.dailySolvedBySet = nextDailySolvedBySet;
  } else {
    delete nextStore.dailySolvedBySet;
  }
  if (nextExcludedTrend && nextExcludedTrend.length > 0) {
    nextStore.excludedTrendSetIds = nextExcludedTrend;
  } else {
    delete nextStore.excludedTrendSetIds;
  }
  return nextStore;
}

export function isProbsetExcludedFromTrend(store: ProgressStore, setId: string): boolean {
  return Boolean(store.excludedTrendSetIds?.includes(setId));
}

/**
 * Marks or unmarks a problem set as excluded from the daily trend line chart
 * while preserving its underlying solved counts so re-including restores its record.
 */
export function setProbsetTrendExcluded(
  store: ProgressStore,
  setId: string,
  excluded: boolean
): ProgressStore {
  const existing = store.excludedTrendSetIds ?? [];
  const has = existing.includes(setId);
  if (has === excluded) return store;
  const next = excluded ? [...existing, setId] : existing.filter((id) => id !== setId);
  if (next.length === 0) {
    const { excludedTrendSetIds: _dropped, ...rest } = store;
    return rest;
  }
  return { ...store, excludedTrendSetIds: next };
}

export function toggleProbsetTrendExcluded(store: ProgressStore, setId: string): ProgressStore {
  return setProbsetTrendExcluded(store, setId, !isProbsetExcludedFromTrend(store, setId));
}

/**
 * Marks one or more `YYYY-MM-DD` calendar dates as exempted rest days for Day
 * Streak continuity without modifying any solved item counts or daily logs.
 */
export function exemptStreakDates(
  store: ProgressStore,
  dateKeys: readonly string[]
): ProgressStore {
  const validIncoming = dateKeys.filter(
    (key): key is string => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key)
  );
  if (validIncoming.length === 0) return store;
  const existing = store.exemptedStreakDates ?? [];
  const merged = Array.from(new Set([...existing, ...validIncoming])).sort();
  if (
    merged.length === existing.length &&
    merged.every((value, idx) => value === existing[idx])
  ) {
    return store;
  }
  return { ...store, exemptedStreakDates: merged };
}

/**
 * Removes a user-exempted rest date from `exemptedStreakDates`.
 */
export function unexemptStreakDate(store: ProgressStore, dateKey: string): ProgressStore {
  const existing = store.exemptedStreakDates;
  if (!existing || !existing.includes(dateKey)) return store;
  const next = existing.filter((key) => key !== dateKey);
  if (next.length === 0) {
    const { exemptedStreakDates: _dropped, ...rest } = store;
    return rest;
  }
  return { ...store, exemptedStreakDates: next };
}

/**
 * Drops one topic onto another's slot. Reordering is confined to a single
 * area: a topic carries its area with it, and letting it cross areas would
 * silently move every item under it to a different score.
 */
export function moveTopic(
  store: ProgressStore,
  curriculum: Curriculum,
  topicId: string,
  targetId: string
): ProgressStore {
  const topics = [...curriculum.topics];
  const from = topics.findIndex((t) => t.id === topicId);
  const to = topics.findIndex((t) => t.id === targetId);
  if (from < 0 || to < 0 || from === to) return store;
  if (topics[from].area !== topics[to].area) return store;
  const [moved] = topics.splice(from, 1);
  topics.splice(to, 0, moved);
  return withCurriculum(store, { ...curriculum, topics });
}

/** Same, for a set inside one topic. Sets never cross topics. */
export function moveSet(
  store: ProgressStore,
  curriculum: Curriculum,
  setId: string,
  targetId: string
): ProgressStore {
  const sets = [...curriculum.sets];
  const from = sets.findIndex((s) => s.id === setId);
  const to = sets.findIndex((s) => s.id === targetId);
  if (from < 0 || to < 0 || from === to) return store;
  if (sets[from].topicId !== sets[to].topicId) return store;
  const [moved] = sets.splice(from, 1);
  sets.splice(to, 0, moved);
  return withCurriculum(store, { ...curriculum, sets });
}
