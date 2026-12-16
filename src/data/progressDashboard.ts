/**
 * Pure dashboard computations for the Progress Checker.
 *
 * Keeps area color tokens (MSTC light yellow, HPGE light blue, PSAD light green),
 * topic status classification, and daily solved-vs-target trend math pure and
 * unit-testable without DOM.
 */

import {
  computeEffectiveSetCounts,
  computeOverall,
  computeSetStats,
  computeTopicStats,
  daysUntil,
  setProgressFor,
  todayKey,
  type Difficulty,
  type ProblemSetDef,
  type ProgressStore,
  type ReviewAreaId,
  type ReviewTopic,
  type SetStats,
  type TopicStats,
} from './progressChecker';
import type { CardsActivity } from '../utils/cardsStorage';
import type { FormulaDeck, TermBook } from '../services/formulaCards';

export type TopicStatusKind =
  | 'done'
  | 'on_track'
  | 'behind'
  | 'overdue'
  | 'in_progress'
  | 'not_started';

export type TopicPriorityKind = 'high' | 'normal' | 'low';

export interface AreaThemeAccent {
  id: ReviewAreaId;
  /** Primary light color-code fill (light yellow / light blue / light green). */
  bg: string;
  /** High-contrast dark ink text for sitting directly on `bg`. */
  ink: string;
  /** Readable chart/bar stroke on light paper themes. */
  barLight: string;
  /** Readable chart/bar stroke on dark slate themes. */
  barDark: string;
  /** Translucent container/pill tint for light themes. */
  softBg: string;
  /** Translucent container/pill tint for dark themes. */
  softBgDark: string;
  /** Primary color alias. */
  color: string;
  label: string;
}

export const AREA_ACCENTS: Record<ReviewAreaId, AreaThemeAccent> = {
  MSTC: {
    id: 'MSTC',
    bg: '#fef08a', // Light yellow
    ink: '#713f12',
    barLight: '#eab308',
    barDark: '#fde047',
    softBg: 'rgba(254, 240, 138, 0.36)',
    softBgDark: 'rgba(254, 240, 138, 0.16)',
    color: '#eab308',
    label: 'MSTC',
  },
  HPGE: {
    id: 'HPGE',
    bg: '#bae6fd', // Light blue
    ink: '#0c4a6e',
    barLight: '#38bdf8',
    barDark: '#7dd3fc',
    softBg: 'rgba(186, 230, 253, 0.40)',
    softBgDark: 'rgba(186, 230, 253, 0.16)',
    color: '#38bdf8',
    label: 'HPGE',
  },
  PSAD: {
    id: 'PSAD',
    bg: '#bbf7d0', // Light green
    ink: '#14532d',
    barLight: '#22c55e',
    barDark: '#86efac',
    softBg: 'rgba(187, 247, 208, 0.40)',
    softBgDark: 'rgba(187, 247, 208, 0.16)',
    color: '#4ade80',
    label: 'PSAD',
  },
};

export interface StatusBadgeMeta {
  kind: TopicStatusKind;
  label: string;
  color: string;
  bg: string;
}

export function classifyTopicStatus(stats: TopicStats): StatusBadgeMeta {
  if (stats.isComplete) {
    return {
      kind: 'done',
      label: 'Done',
      color: '#16a34a',
      bg: 'rgba(22, 163, 74, 0.14)',
    };
  }
  if (stats.isOverdue) {
    return {
      kind: 'overdue',
      label: 'Overdue',
      color: '#f43f5e',
      bg: 'rgba(244, 63, 94, 0.14)',
    };
  }
  if (stats.deadline) {
    const behind = stats.paceDelta !== null && stats.paceDelta < 0;
    if (behind) {
      return {
        kind: 'behind',
        label: 'Behind',
        color: '#d97706',
        bg: 'rgba(217, 119, 6, 0.14)',
      };
    }
    return {
      kind: 'on_track',
      label: 'On Track',
      color: '#0284c7',
      bg: 'rgba(2, 132, 199, 0.14)',
    };
  }
  if (stats.answered > 0) {
    return {
      kind: 'in_progress',
      label: 'In Progress',
      color: '#64748b',
      bg: 'rgba(100, 116, 139, 0.14)',
    };
  }
  return {
    kind: 'not_started',
    label: 'Not Started',
    color: '#64748b',
    bg: 'rgba(100, 116, 139, 0.12)',
  };
}

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  shortLabel: string;
  solved: number;
  target: number;
  byArea: Record<ReviewAreaId, number>;
}

export interface DailyTrendSummary {
  points: DailyTrendPoint[];
  todaySolved: number;
  todayTarget: number;
  todayDelta: number;
  avgSolved: number;
  avgTarget: number;
  totalSolvedInWindow: number;
  maxY: number;
  excludedSetCount: number;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function addDays(base: Date, offset: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
}

function parseIsoDate(iso?: string): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

/**
 * Computes a daily series over the last `days` calendar days (ending today)
 * comparing actual problems solved per day (`store.dailySolved`) against the
 * expected daily pace ("supposed to be done per day") derived from topic
 * deadlines (or board exam date fallback when no topic deadlines cover a day).
 * Problem sets listed in `store.excludedTrendSetIds` have their daily solved
 * records omitted from the chart while keeping all set/topic totals intact.
 */
export function computeDailyTrend(
  store: ProgressStore,
  topics: ReviewTopic[],
  sets: ProblemSetDef[],
  area: ReviewAreaId | 'all',
  days = 14,
  now: Date = new Date()
): DailyTrendSummary {
  const windowDays = Math.max(1, Math.round(days));
  const scopedTopics = area === 'all' ? topics : topics.filter((t) => t.area === area);
  const scopeAreas: ReviewAreaId[] = area === 'all' ? ['MSTC', 'HPGE', 'PSAD'] : [area];
  const today = todayKey(now);
  const excludedSetIds = new Set(store.excludedTrendSetIds ?? []);
  const scopedTopicIds = new Set(scopedTopics.map((t) => t.id));
  const areaByTopicId = new Map<string, ReviewAreaId>(topics.map((t) => [t.id, t.area]));

  const setsByArea: Record<ReviewAreaId, ProblemSetDef[]> = {
    MSTC: [],
    HPGE: [],
    PSAD: [],
  };
  let excludedSetCount = 0;
  for (const s of sets) {
    const a = areaByTopicId.get(s.topicId);
    if (!a) continue;
    setsByArea[a].push(s);
    if (scopedTopicIds.has(s.topicId) && excludedSetIds.has(s.id)) {
      excludedSetCount += 1;
    }
  }

  // Precompute per-set tracked sums and untracked legacy answered pools per area
  const hasAnyExcludedInArea: Record<ReviewAreaId, boolean> = {
    MSTC: setsByArea.MSTC.some((s) => excludedSetIds.has(s.id)),
    HPGE: setsByArea.HPGE.some((s) => excludedSetIds.has(s.id)),
    PSAD: setsByArea.PSAD.some((s) => excludedSetIds.has(s.id)),
  };

  const trackedAcrossDaysBySet = new Map<string, number>();
  if (store.dailySolvedBySet && (hasAnyExcludedInArea.MSTC || hasAnyExcludedInArea.HPGE || hasAnyExcludedInArea.PSAD)) {
    for (const perSet of Object.values(store.dailySolvedBySet)) {
      for (const [setId, count] of Object.entries(perSet)) {
        trackedAcrossDaysBySet.set(setId, (trackedAcrossDaysBySet.get(setId) ?? 0) + (Number(count) || 0));
      }
    }
  }

  const untrackedPoolRatioByArea: Record<ReviewAreaId, number> = {
    MSTC: 0,
    HPGE: 0,
    PSAD: 0,
  };
  for (const areaId of ['MSTC', 'HPGE', 'PSAD'] as const) {
    if (!hasAnyExcludedInArea[areaId]) continue;
    let totalPool = 0;
    let excludedPool = 0;
    for (const s of setsByArea[areaId]) {
      const effAnswered = computeEffectiveSetCounts(setProgressFor(store, s)).effectiveAnswered;
      const tracked = trackedAcrossDaysBySet.get(s.id) ?? 0;
      const pool = Math.max(0, effAnswered - tracked);
      totalPool += pool;
      if (excludedSetIds.has(s.id)) excludedPool += pool;
    }
    if (totalPool > 0) {
      untrackedPoolRatioByArea[areaId] = excludedPool / totalPool;
    }
  }

  // Precompute current topic stats + total items/remaining in scope
  let scopeTotalItems = 0;
  let scopeRemaining = 0;
  const topicMeta = scopedTopics.map((topic) => {
    const topicSets = sets.filter((s) => s.topicId === topic.id);
    let totalItems = 0;
    let answered = 0;
    for (const def of topicSets) {
      const s = setProgressFor(store, def);
      const eff = computeEffectiveSetCounts(s);
      totalItems += eff.effectiveTotal;
      answered += eff.effectiveAnswered;
    }
    const remaining = Math.max(0, totalItems - answered);
    scopeTotalItems += totalItems;
    scopeRemaining += remaining;
    const currentStats = computeTopicStats(topic.id, store, now, sets);
    const deadline = store.topicDeadlines[topic.id];
    const startedAt = store.topicStartedAt?.[topic.id] ?? deadline;
    return {
      topic,
      totalItems,
      remaining,
      deadline,
      startedAt,
      currentPerDay: currentStats.todayTarget ?? currentStats.perDay ?? 0,
    };
  });

  const topicDayEntries = Object.entries(store.dailySolvedByTopic ?? {});
  const areaDayEntries = Object.entries(store.dailySolved ?? {});

  const solvedTopicFromDayOnward = (topicId: string, fromDateKey: string): number => {
    let sum = 0;
    for (const [k, perTopic] of topicDayEntries) {
      if (k >= fromDateKey && k <= today) {
        sum += Math.max(0, Number(perTopic?.[topicId] ?? 0) || 0);
      }
    }
    return sum;
  };

  const rawScopeSolvedFromDayOnward = (fromDateKey: string): number => {
    let sum = 0;
    for (const [k, perArea] of areaDayEntries) {
      if (k >= fromDateKey && k <= today) {
        for (const a of scopeAreas) {
          sum += Math.max(0, Number(perArea?.[a] ?? 0) || 0);
        }
      }
    }
    return sum;
  };

  const points: DailyTrendPoint[] = [];
  let maxY = 0;
  let totalSolvedInWindow = 0;
  let targetSum = 0;
  let targetDaysCount = 0;

  for (let i = windowDays - 1; i >= 0; i -= 1) {
    const dateObj = addDays(now, -i);
    const dateKey = todayKey(dateObj);
    const mLabel = MONTH_NAMES[dateObj.getMonth()];
    const dNum = dateObj.getDate();

    const dayLog = store.dailySolved?.[dateKey] ?? {};
    const daySetLog = store.dailySolvedBySet?.[dateKey];
    const filteredAreaVal = (areaId: ReviewAreaId): number => {
      const rawTotal = Number(dayLog[areaId] ?? 0) || 0;
      if (rawTotal <= 0 || !hasAnyExcludedInArea[areaId]) return rawTotal;

      let trackedInArea = 0;
      let trackedExcludedInArea = 0;
      if (daySetLog) {
        for (const s of setsByArea[areaId]) {
          const val = Number(daySetLog[s.id] ?? 0) || 0;
          if (val <= 0) continue;
          trackedInArea += val;
          if (excludedSetIds.has(s.id)) trackedExcludedInArea += val;
        }
      }

      const untrackedOnDay = Math.max(0, rawTotal - trackedInArea);
      const untrackedExcludedOnDay =
        untrackedOnDay > 0 && untrackedPoolRatioByArea[areaId] > 0
          ? Math.round(untrackedOnDay * untrackedPoolRatioByArea[areaId])
          : 0;

      const excludedForArea = Math.min(rawTotal, trackedExcludedInArea + untrackedExcludedOnDay);
      return Math.max(0, rawTotal - excludedForArea);
    };

    const byArea: Record<ReviewAreaId, number> = {
      MSTC: filteredAreaVal('MSTC'),
      HPGE: filteredAreaVal('HPGE'),
      PSAD: filteredAreaVal('PSAD'),
    };
    const solved = scopeAreas.reduce((sum, a) => sum + byArea[a], 0);

    const recordedTarget = dateKey < today ? store.dailyTargets?.[dateKey]?.[area] : undefined;
    let target = 0;

    if (typeof recordedTarget === 'number' && Number.isFinite(recordedTarget) && recordedTarget >= 0) {
      target = Math.round(recordedTarget);
    } else {
      let hasTopicPlan = false;
      for (const meta of topicMeta) {
        if (!meta.deadline) continue;
        if (dateKey === today) {
          target += meta.currentPerDay;
          hasTopicPlan = true;
        } else if (meta.startedAt && dateKey >= meta.startedAt && dateKey <= meta.deadline) {
          hasTopicPlan = true;
          const daysLeftOnDay = daysUntil(meta.deadline, dateObj);
          if (daysLeftOnDay !== null) {
            const startRem = Math.min(
              meta.totalItems,
              meta.remaining + solvedTopicFromDayOnward(meta.topic.id, dateKey)
            );
            target +=
              startRem === 0
                ? 0
                : daysLeftOnDay > 0
                ? Math.ceil(startRem / daysLeftOnDay)
                : startRem;
          }
        }
      }

      if (!hasTopicPlan && store.examDate && dateKey <= store.examDate) {
        const examDays = daysUntil(store.examDate, dateObj);
        const startRem = Math.min(
          scopeTotalItems,
          scopeRemaining + rawScopeSolvedFromDayOnward(dateKey)
        );
        if (examDays !== null && examDays > 0 && startRem > 0) {
          target = Math.ceil(startRem / examDays);
        }
      }
    }

    if (solved > maxY) maxY = solved;
    if (target > maxY) maxY = target;
    totalSolvedInWindow += solved;
    if (target > 0) {
      targetSum += target;
      targetDaysCount += 1;
    }

    points.push({
      dateKey,
      label: `${mLabel} ${dNum}`,
      shortLabel: `${dateObj.getMonth() + 1}/${dNum}`,
      solved,
      target,
      byArea,
    });
  }

  const todayPoint = points[points.length - 1];
  const todaySolved = todayPoint?.solved ?? 0;
  const todayTarget = todayPoint?.target ?? 0;
  const avgSolved = Math.round((totalSolvedInWindow / windowDays) * 10) / 10;
  const avgTarget =
    targetDaysCount > 0 ? Math.round((targetSum / targetDaysCount) * 10) / 10 : todayTarget;

  return {
    points,
    todaySolved,
    todayTarget,
    todayDelta: todaySolved - todayTarget,
    avgSolved,
    avgTarget,
    totalSolvedInWindow,
    maxY: Math.max(4, maxY),
    excludedSetCount,
  };
}

/**
 * Records today's live "Supposed / day" target across every scope (`all`, `MSTC`, `HPGE`, `PSAD`)
 * onto `store.dailyTargets[today]` while leaving past days' recorded snapshots untouched.
 * Returns the exact same `store` reference when no update is needed so React effects stay idle.
 */
export function snapshotDailyTargets(
  store: ProgressStore,
  topics: ReviewTopic[],
  sets: ProblemSetDef[],
  now: Date = new Date()
): ProgressStore {
  const today = todayKey(now);
  const all = computeDailyTrend(store, topics, sets, 'all', 1, now).todayTarget;
  const MSTC = computeDailyTrend(store, topics, sets, 'MSTC', 1, now).todayTarget;
  const HPGE = computeDailyTrend(store, topics, sets, 'HPGE', 1, now).todayTarget;
  const PSAD = computeDailyTrend(store, topics, sets, 'PSAD', 1, now).todayTarget;

  const existing = store.dailyTargets?.[today];
  if (all === 0 && MSTC === 0 && HPGE === 0 && PSAD === 0) {
    if (!existing) return store;
    const nextTargets = { ...(store.dailyTargets ?? {}) };
    delete nextTargets[today];
    if (Object.keys(nextTargets).length === 0) {
      const { dailyTargets: _dropped, ...rest } = store;
      return rest;
    }
    return { ...store, dailyTargets: nextTargets };
  }

  if (
    existing &&
    existing.all === all &&
    existing.MSTC === MSTC &&
    existing.HPGE === HPGE &&
    existing.PSAD === PSAD
  ) {
    return store;
  }

  return {
    ...store,
    dailyTargets: {
      ...(store.dailyTargets ?? {}),
      [today]: { all, MSTC, HPGE, PSAD },
    },
  };
}

export interface TrendPointXY {
  x: number;
  y: number;
}

/**
 * Generates a smooth, semi-curvy SVG cubic Bezier path (`M ... C ...`) through
 * a series of `(x, y)` coordinates using Fritsch-Carlson monotone piecewise
 * cubic interpolation so the curve never overshoots below `minY` or above `maxY`.
 */
export function buildSmoothTrendPath(
  points: readonly TrendPointXY[],
  minY = -Infinity,
  maxY = Infinity
): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (n === 2) {
    const [p0, p1] = points;
    const dx = p1.x - p0.x;
    const c1x = p0.x + dx * 0.35;
    const c2x = p1.x - dx * 0.35;
    return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${c1x.toFixed(1)} ${p0.y.toFixed(1)}, ${c2x.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const clampY = (y: number) => Math.min(maxY, Math.max(minY, y));
  const d: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = Math.max(1e-6, points[i + 1].x - points[i].x);
    d.push((points[i + 1].y - points[i].y) / dx);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (d[i - 1] === 0 || d[i] === 0 || d[i - 1] * d[i] < 0) {
      m[i] = 0;
    } else {
      m[i] = (d[i - 1] + d[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (Math.abs(d[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      m[i] = tau * a * d[i];
      m[i + 1] = tau * b * d[i];
    }
  }

  let path = `M ${points[0].x.toFixed(1)} ${clampY(points[0].y).toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = p1.x - p0.x;
    const c1x = p0.x + dx / 3;
    const c1y = clampY(p0.y + (m[i] * dx) / 3);
    const c2x = p1.x - dx / 3;
    const c2y = clampY(p1.y - (m[i + 1] * dx) / 3);
    const endY = clampY(p1.y);
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${endY.toFixed(1)}`;
  }

  return path;
}

export type DeadlineUrgencyKind = 'overdue' | 'due_today' | 'critical' | 'upcoming';

export interface DeadlineCountdown {
  daysLeft: number;
  urgency: DeadlineUrgencyKind;
  /** Primary short badge label, e.g. "7d left", "Due today", "2d overdue". */
  primaryLabel: string;
  /** Live ticking sub-label counting down hours/minutes/seconds to deadline end-of-day. */
  liveDetail: string;
  /** Formatted deadline calendar label, e.g. "Dec 9". */
  dateLabel: string;
}

export interface UrgentDeadlineTopic {
  topic: ReviewTopic;
  stats: TopicStats;
  deadline: string;
  countdown: DeadlineCountdown;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/**
 * Formats a calendar deadline (`YYYY-MM-DD`) into a day-level countdown badge
 * (`7d left` -> `1d left` -> `Due today` -> `Xd overdue`) plus a live clock
 * countdown (`Xd Xh Xm` or `HH:MM:SS` on the final day) until 23:59:59 local time.
 */
export function formatDeadlineCountdown(
  deadline: string,
  now: Date = new Date()
): DeadlineCountdown | null {
  const daysLeft = daysUntil(deadline, now);
  if (daysLeft === null) return null;
  const targetStart = parseIsoDate(deadline);
  if (!targetStart) return null;

  const dateLabel = `${MONTH_NAMES[targetStart.getMonth()]} ${targetStart.getDate()}`;
  const endOfDeadlineDay = new Date(
    targetStart.getFullYear(),
    targetStart.getMonth(),
    targetStart.getDate(),
    23,
    59,
    59,
    999
  );
  const diffMs = endOfDeadlineDay.getTime() - now.getTime();

  if (daysLeft < 0 || diffMs <= 0) {
    const overdueDays = Math.max(1, Math.abs(daysLeft));
    return {
      daysLeft,
      urgency: 'overdue',
      primaryLabel: `${overdueDays}d overdue`,
      liveDetail: `Past due (${dateLabel})`,
      dateLabel,
    };
  }

  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  if (daysLeft === 0) {
    return {
      daysLeft,
      urgency: 'due_today',
      primaryLabel: 'Due today',
      liveDetail: `${pad2(h)}:${pad2(m)}:${pad2(s)} left today`,
      dateLabel,
    };
  }

  const urgency: DeadlineUrgencyKind = daysLeft <= 2 ? 'critical' : 'upcoming';
  const liveDetail =
    d > 0 ? `${d}d ${pad2(h)}h ${pad2(m)}m left` : `${pad2(h)}:${pad2(m)}:${pad2(s)} left`;

  return {
    daysLeft,
    urgency,
    primaryLabel: `${daysLeft}d left`,
    liveDetail,
    dateLabel,
  };
}

/**
 * Returns incomplete topics whose deadline is within `windowDays` (default 7 days,
 * including overdue and due-today topics), sorted from nearest/most urgent deadline
 * to furthest.
 */
export function getUrgentDeadlineTopics(
  topics: ReviewTopic[],
  statsMap: Record<string, TopicStats>,
  windowDays = 7,
  now: Date = new Date()
): UrgentDeadlineTopic[] {
  const urgent: UrgentDeadlineTopic[] = [];

  for (const topic of topics) {
    const stats = statsMap[topic.id];
    if (!stats || !stats.deadline || stats.isComplete) continue;
    const countdown = formatDeadlineCountdown(stats.deadline, now);
    if (!countdown || countdown.daysLeft > windowDays) continue;
    urgent.push({
      topic,
      stats,
      deadline: stats.deadline,
      countdown,
    });
  }

  urgent.sort((a, b) => {
    if (a.countdown.daysLeft !== b.countdown.daysLeft) {
      return a.countdown.daysLeft - b.countdown.daysLeft;
    }
    const perDayDiff = (b.stats.perDay ?? 0) - (a.stats.perDay ?? 0);
    if (perDayDiff !== 0) return perDayDiff;
    return b.stats.remaining - a.stats.remaining;
  });

  return urgent;
}

/**
 * The deadlines that come after the urgent window, nearest first. The priority
 * bubble falls back to these when nothing is due within `windowDays`, so a quiet
 * week still points at the next thing that lands instead of an empty panel.
 */
export function getUpcomingDeadlines(
  topics: ReviewTopic[],
  statsMap: Record<string, TopicStats>,
  windowDays = 7,
  now: Date = new Date(),
  limit = 5
): UrgentDeadlineTopic[] {
  const upcoming: UrgentDeadlineTopic[] = [];

  for (const topic of topics) {
    const stats = statsMap[topic.id];
    if (!stats || !stats.deadline || stats.isComplete) continue;
    const countdown = formatDeadlineCountdown(stats.deadline, now);
    if (!countdown || countdown.daysLeft <= windowDays) continue;
    upcoming.push({
      topic,
      stats,
      deadline: stats.deadline,
      countdown,
    });
  }

  upcoming.sort((a, b) => {
    if (a.countdown.daysLeft !== b.countdown.daysLeft) {
      return a.countdown.daysLeft - b.countdown.daysLeft;
    }
    const perDayDiff = (b.stats.perDay ?? 0) - (a.stats.perDay ?? 0);
    if (perDayDiff !== 0) return perDayDiff;
    return b.stats.remaining - a.stats.remaining;
  });

  return upcoming.slice(0, Math.max(1, limit));
}

/**
 * True when a topic with a deadline has answered at least today's recommended
 * daily item count (`leftToday === 0`), or is already 100% complete.
 */
export function isTopicDoneForToday(stats: TopicStats): boolean {
  if (stats.totalItems <= 0) return false;
  if (stats.isComplete) return true;
  if (!stats.deadline || stats.leftToday === null) return false;
  const dailyTarget = stats.todayTarget ?? stats.perDay ?? 0;
  return dailyTarget > 0 && stats.leftToday === 0;
}

export interface DueTodayProbsetEntry {
  set: ProblemSetDef;
  setStats: SetStats;
  topic: ReviewTopic;
  topicStats: TopicStats;
  countdown: DeadlineCountdown | null;
}

export interface DueTodayProbsetsSummary {
  entries: DueTodayProbsetEntry[];
  /** Incomplete due-today probsets in scope before Priority Deadlines filtering. */
  totalDueTodayProbsets: number;
  /** Due-today probsets hidden because their parent topic is shown in Priority Deadlines. */
  excludedByPriorityCount: number;
  /** True when the Priority Deadlines bubble currently displays at least one topic. */
  hasPriorityItems: boolean;
  /** Total remaining items due today across scoped topics. */
  totalLeftToday: number;
}

/**
 * Lists incomplete probsets belonging to topics that still have items owed for
 * today (`leftToday > 0`). Any probset whose parent topic is currently shown in
 * the Priority Deadlines bubble is excluded; if the Priority Deadlines bubble
 * has no items shown, all due-today incomplete probsets are returned.
 */
export function getDueTodayProbsets(
  store: ProgressStore,
  topics: readonly ReviewTopic[],
  sets: readonly ProblemSetDef[],
  area: ReviewAreaId | 'all' = 'all',
  now: Date = new Date()
): DueTodayProbsetsSummary {
  const mutableTopics = [...topics];
  const mutableSets = [...sets];
  const allStatsMap: Record<string, TopicStats> = {};
  for (const topic of mutableTopics) {
    allStatsMap[topic.id] = computeTopicStats(topic.id, store, now, mutableSets);
  }

  const urgentPriority = getUrgentDeadlineTopics(mutableTopics, allStatsMap, 7, now);
  const shownPriority =
    urgentPriority.length > 0
      ? urgentPriority
      : getUpcomingDeadlines(mutableTopics, allStatsMap, 7, now);
  const hasPriorityItems = shownPriority.length > 0;
  const priorityTopicIds = hasPriorityItems
    ? new Set(shownPriority.map((item) => item.topic.id))
    : new Set<string>();

  const scopedTopics =
    area === 'all' ? mutableTopics : mutableTopics.filter((t) => t.area === area);
  const entries: DueTodayProbsetEntry[] = [];
  let totalDueTodayProbsets = 0;
  let excludedByPriorityCount = 0;
  let totalLeftToday = 0;

  for (const topic of scopedTopics) {
    const topicStats = allStatsMap[topic.id];
    if (!topicStats || !topicStats.deadline || topicStats.isComplete) continue;
    const leftToday = topicStats.leftToday ?? 0;
    if (leftToday <= 0) continue;

    totalLeftToday += leftToday;
    const countdown = formatDeadlineCountdown(topicStats.deadline, now);
    const topicSets = mutableSets.filter((s) => s.topicId === topic.id);

    for (const set of topicSets) {
      const setStats = computeSetStats(set, store);
      if (setStats.total <= 0 || setStats.remaining <= 0) continue;

      totalDueTodayProbsets += 1;
      if (priorityTopicIds.has(topic.id)) {
        excludedByPriorityCount += 1;
        continue;
      }

      entries.push({
        set,
        setStats,
        topic,
        topicStats,
        countdown,
      });
    }
  }

  entries.sort((a, b) => {
    const aDays = a.countdown?.daysLeft ?? Number.POSITIVE_INFINITY;
    const bDays = b.countdown?.daysLeft ?? Number.POSITIVE_INFINITY;
    if (aDays !== bDays) return aDays - bDays;
    const leftDiff = (b.topicStats.leftToday ?? 0) - (a.topicStats.leftToday ?? 0);
    if (leftDiff !== 0) return leftDiff;
    return b.setStats.remaining - a.setStats.remaining;
  });

  return {
    entries,
    totalDueTodayProbsets,
    excludedByPriorityCount,
    hasPriorityItems,
    totalLeftToday,
  };
}

export interface DifficultyBreakdownCounts {
  hard: number;
  medium: number;
  easy: number;
  total: number;
}

export interface TopicDifficultyInsight {
  topic: ReviewTopic;
  counts: DifficultyBreakdownCounts;
  answered: number;
  totalItems: number;
}

export interface CoveredTopicParentRef {
  topicId: string;
  topicName: string;
  area: ReviewAreaId;
}

export interface CoveredTopicDifficultyInsight {
  key: string;
  label: string;
  counts: DifficultyBreakdownCounts;
  totalLabeledItems: number;
  parentTopics: CoveredTopicParentRef[];
}

export interface DifficultyFocusAnalytics {
  topics: TopicDifficultyInsight[];
  coveredTopics: CoveredTopicDifficultyInsight[];
  totalFlagged: DifficultyBreakdownCounts;
  totalCoveredFlagged: DifficultyBreakdownCounts;
}

const emptyCounts = (): DifficultyBreakdownCounts => ({
  hard: 0,
  medium: 0,
  easy: 0,
  total: 0,
});

/**
 * Aggregates Hard / Medium / Easy counts across both parent Topics and
 * specific Covered Topics labeled via item ranges inside each probset.
 */
export function computeDifficultyFocusAnalytics(
  store: ProgressStore,
  topics: readonly ReviewTopic[],
  sets: readonly ProblemSetDef[],
  area: ReviewAreaId | 'all'
): DifficultyFocusAnalytics {
  const scopedTopics = area === 'all' ? topics : topics.filter((t) => t.area === area);
  const topicInsights: TopicDifficultyInsight[] = [];
  const totalFlagged = emptyCounts();
  const totalCoveredFlagged = emptyCounts();

  const coveredMap = new Map<
    string,
    {
      key: string;
      label: string;
      counts: DifficultyBreakdownCounts;
      totalLabeledItems: number;
      parentTopicMap: Map<string, CoveredTopicParentRef>;
    }
  >();

  for (const topic of scopedTopics) {
    const topicSets = sets.filter((s) => s.topicId === topic.id);
    const counts = emptyCounts();
    let answered = 0;
    let totalItems = 0;

    for (const def of topicSets) {
      const s = setProgressFor(store, def);
      const eff = computeEffectiveSetCounts(s);
      totalItems += eff.effectiveTotal;
      answered += eff.effectiveAnswered;

      for (const [itemStr, lvl] of Object.entries(s.difficulty)) {
        const item = Number(itemStr);
        if (item < 1 || item > s.itemCount) continue;
        if (lvl !== 'hard' && lvl !== 'medium' && lvl !== 'easy') continue;
        counts[lvl] += 1;
        counts.total += 1;
        totalFlagged[lvl] += 1;
        totalFlagged.total += 1;
      }

      const ranges = s.topicRanges ?? [];
      if (ranges.length > 0 && s.itemCount > 0) {
        const seenItemsByKey = new Map<string, Set<number>>();
        for (const r of ranges) {
          const label = r.topicLabel.trim();
          if (!label) continue;
          const key = label.toLowerCase();
          const from = Math.max(1, Math.min(s.itemCount, r.from));
          const to = Math.max(1, Math.min(s.itemCount, r.to));
          if (from > to) continue;

          let bucket = coveredMap.get(key);
          if (!bucket) {
            bucket = {
              key,
              label,
              counts: emptyCounts(),
              totalLabeledItems: 0,
              parentTopicMap: new Map(),
            };
            coveredMap.set(key, bucket);
          }
          if (!bucket.parentTopicMap.has(topic.id)) {
            bucket.parentTopicMap.set(topic.id, {
              topicId: topic.id,
              topicName: topic.name,
              area: topic.area,
            });
          }

          let seenItems = seenItemsByKey.get(key);
          if (!seenItems) {
            seenItems = new Set<number>();
            seenItemsByKey.set(key, seenItems);
          }

          for (let item = from; item <= to; item += 1) {
            if (seenItems.has(item)) continue;
            seenItems.add(item);
            bucket.totalLabeledItems += 1;
            const lvl = s.difficulty[item];
            if (lvl === 'hard' || lvl === 'medium' || lvl === 'easy') {
              bucket.counts[lvl] += 1;
              bucket.counts.total += 1;
              totalCoveredFlagged[lvl] += 1;
              totalCoveredFlagged.total += 1;
            }
          }
        }
      }
    }

    topicInsights.push({
      topic,
      counts,
      answered,
      totalItems,
    });
  }

  const coveredTopics: CoveredTopicDifficultyInsight[] = Array.from(coveredMap.values()).map(
    (b) => ({
      key: b.key,
      label: b.label,
      counts: b.counts,
      totalLabeledItems: b.totalLabeledItems,
      parentTopics: Array.from(b.parentTopicMap.values()),
    })
  );

  return {
    topics: topicInsights,
    coveredTopics,
    totalFlagged,
    totalCoveredFlagged,
  };
}

/**
 * Ranks topic or covered-topic rows by the selected difficulty focus
 * (`hard` | `medium` | `easy`), placing entries with at least one flagged item
 * first and sorting highest count -> total flagged -> name.
 */
export function rankDifficultyInsights<T extends { counts: DifficultyBreakdownCounts }>(
  rows: readonly T[],
  focus: Difficulty,
  getName: (row: T) => string
): T[] {
  return rows
    .filter((row) => row.counts.total > 0)
    .slice()
    .sort((a, b) => {
      const focusDiff = b.counts[focus] - a.counts[focus];
      if (focusDiff !== 0) return focusDiff;
      const totalDiff = b.counts.total - a.counts.total;
      if (totalDiff !== 0) return totalDiff;
      if (focus !== 'hard') {
        const hardDiff = b.counts.hard - a.counts.hard;
        if (hardDiff !== 0) return hardDiff;
      }
      return getName(a).localeCompare(getName(b));
    });
}

/** Pixabay animated flame GIF (#21186, transparent background). */
export const STREAK_FIRE_GIF = '/streak-gifs/flame-fire.gif';

export interface StreakCelebrationGif {
  id: string;
  src: string;
  alt: string;
}

/**
 * Verified transparent-background celebration GIFs displayed when today's daily
 * review streak target is completed.
 */
export const STREAK_CELEBRATION_GIFS: readonly StreakCelebrationGif[] = [
  { id: 'dance-cute', src: '/streak-gifs/dance-cute.gif', alt: 'Happy dance celebration' },
  { id: 'lilo-stitch', src: '/streak-gifs/lilo-stitch.gif', alt: 'Stitch celebration dance' },
  { id: 'nostalgiasedge', src: '/streak-gifs/nostalgiasedge.gif', alt: 'Cheerful streak dance' },
  { id: 'suh-cat', src: '/streak-gifs/suh-cat.gif', alt: 'Cool cat nod celebration' },
  { id: 'pin-dance', src: '/streak-gifs/pin-dance.gif', alt: 'Victory groove celebration' },
  { id: 'pin-cheers', src: '/streak-gifs/pin-cheers.gif', alt: 'Animated cheers celebration' },
  { id: 'funny-sheep', src: '/streak-gifs/funny-sheep.gif', alt: 'Happy dancing sheep celebration' },
];

/**
 * Picks one transparent celebration GIF deterministically for a successful
 * streak day `(dateKey, streakDays)` so it stays steady across checkbox clicks
 * while varying from streak day to streak day.
 */
export function pickStreakCelebrationGif(
  dateKey: string,
  streakDays: number
): StreakCelebrationGif {
  const seed = `${dateKey}:${streakDays}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % STREAK_CELEBRATION_GIFS.length;
  return STREAK_CELEBRATION_GIFS[index];
}

export interface RecoverableStreakGap {
  /** Missed non-Sunday unexempted calendar dates (`YYYY-MM-DD`, ascending) bridging the gap. */
  missedDateKeys: string[];
  /** Consecutive solved days immediately prior to the missed gap. */
  priorStreakDays: number;
  /** Streak days immediately restored if those missed day(s) are marked as rest days. */
  restoredStreakDays: number;
}

export interface DayStreakSummary {
  /** Consecutive streak days (includes today when `finishedToday` is true). */
  streakDays: number;
  /** True when today's planned quota (or exam/practice solve) is completed. */
  finishedToday: boolean;
  /** True when today is Sunday (scheduled rest day: active streaks continue safely even if resting). */
  isRestDay: boolean;
  /** Items solved today across all areas. */
  todaySolved: number;
  /** Today's item target (topic deadlines total, exam-date pace, or 1 if unplanned). */
  todayTarget: number;
  /** Items still remaining before today's flame lights up. */
  leftToday: number;
  /** Randomly chosen (per successful streak day) transparent GIF, or null if not finished today. */
  celebrationGif: StreakCelebrationGif | null;
  /** Short recoverable break (1-3 non-Sunday missed days) directly preceding an earlier active streak. */
  recoverableGap: RecoverableStreakGap | null;
}

function solvedOnCalendarDay(store: ProgressStore, dateKey: string): number {
  const areaDay = store.dailySolved?.[dateKey];
  const areaSum = areaDay
    ? (Number(areaDay.MSTC ?? 0) || 0) +
      (Number(areaDay.HPGE ?? 0) || 0) +
      (Number(areaDay.PSAD ?? 0) || 0)
    : 0;
  const topicDay = store.dailySolvedByTopic?.[dateKey];
  const topicSum = topicDay
    ? Object.values(topicDay).reduce((sum, n) => sum + (Number(n) || 0), 0)
    : 0;
  const setDay = store.dailySolvedBySet?.[dateKey];
  const setSum = setDay
    ? Object.values(setDay).reduce((sum, n) => sum + (Number(n) || 0), 0)
    : 0;
  const rawDay = Math.max(0, Number(store.dailyRawSolved?.[dateKey] ?? 0) || 0);
  return Math.max(areaSum, topicSum, setSum, rawDay);
}

const MAX_RECOVERABLE_GAP_DAYS = 3;

/**
 * Evaluates whether today's review plan is finished (`finishedToday`), counts
 * the consecutive daily streak ending today (or continuing safely across
 * Sundays and user-exempted rest dates), detects any short recoverable gap
 * right behind the break, and selects the day's celebration GIF.
 */
export function computeDayStreak(
  store: ProgressStore,
  topics: readonly ReviewTopic[],
  sets: readonly ProblemSetDef[],
  now: Date = new Date()
): DayStreakSummary {
  const mutableTopics = [...topics];
  const mutableSets = [...sets];
  const today = todayKey(now);
  const isRestDay = now.getDay() === 0;
  const todaySolved = solvedOnCalendarDay(store, today);
  const overall = computeOverall(
    store,
    mutableTopics.map((t) => t.id),
    now,
    mutableSets
  );

  let todayTarget = 0;
  let leftToday = 0;
  let finishedToday = false;

  if (overall.todayTarget > 0) {
    todayTarget = overall.todayTarget;
    leftToday = overall.leftToday;
    finishedToday = leftToday === 0;
  } else {
    const examDays = daysUntil(store.examDate, now);
    if (examDays !== null && examDays >= 1 && overall.remaining + todaySolved > 0) {
      todayTarget = Math.ceil((overall.remaining + todaySolved) / examDays);
      leftToday = Math.max(0, todayTarget - todaySolved);
      finishedToday = leftToday === 0;
    } else {
      todayTarget = 1;
      leftToday = todaySolved > 0 ? 0 : 1;
      finishedToday = todaySolved > 0;
    }
  }

  const exemptedSet = new Set(store.exemptedStreakDates ?? []);

  let pastConsecutive = 0;
  let firstBreakOffset: number | null = null;
  for (let offset = 1; offset <= 730; offset += 1) {
    const pastDate = addDays(now, -offset);
    const dayKey = todayKey(pastDate);
    if (solvedOnCalendarDay(store, dayKey) > 0) {
      pastConsecutive += 1;
    } else if (pastDate.getDay() === 0 || exemptedSet.has(dayKey)) {
      // Sunday (scheduled rest day) or explicitly exempted rest day never breaks the streak.
      continue;
    } else {
      firstBreakOffset = offset;
      break;
    }
  }

  const streakDays = pastConsecutive + (finishedToday ? 1 : 0);

  let recoverableGap: RecoverableStreakGap | null = null;
  if (firstBreakOffset !== null) {
    const missedDateKeys: string[] = [];
    let resumeOffset: number | null = null;

    for (let offset = firstBreakOffset; offset <= 730; offset += 1) {
      const pastDate = addDays(now, -offset);
      const dayKey = todayKey(pastDate);
      if (solvedOnCalendarDay(store, dayKey) > 0) {
        resumeOffset = offset;
        break;
      }
      if (pastDate.getDay() === 0 || exemptedSet.has(dayKey)) {
        continue;
      }
      missedDateKeys.push(dayKey);
      if (missedDateKeys.length > MAX_RECOVERABLE_GAP_DAYS) {
        break;
      }
    }

    if (
      resumeOffset !== null &&
      missedDateKeys.length > 0 &&
      missedDateKeys.length <= MAX_RECOVERABLE_GAP_DAYS
    ) {
      let priorStreakDays = 0;
      for (let offset = resumeOffset; offset <= 730; offset += 1) {
        const pastDate = addDays(now, -offset);
        const dayKey = todayKey(pastDate);
        if (solvedOnCalendarDay(store, dayKey) > 0) {
          priorStreakDays += 1;
        } else if (pastDate.getDay() === 0 || exemptedSet.has(dayKey)) {
          continue;
        } else {
          break;
        }
      }

      if (priorStreakDays >= 1) {
        recoverableGap = {
          missedDateKeys: [...missedDateKeys].sort(),
          priorStreakDays,
          restoredStreakDays: streakDays + priorStreakDays,
        };
      }
    }
  }

  const celebrationGif = finishedToday ? pickStreakCelebrationGif(today, streakDays) : null;

  return {
    streakDays,
    finishedToday,
    isRestDay,
    todaySolved,
    todayTarget,
    leftToday,
    celebrationGif,
    recoverableGap,
  };
}

export interface AreaCardsKnownCounts {
  termsKnown: number;
  formulaKnown: number;
  totalKnown: number;
}

export interface CardsKnownSummary extends AreaCardsKnownCounts {
  byArea: Record<ReviewAreaId, AreaCardsKnownCounts>;
}

/**
 * Maps a Formula Deck or Term Book category id (both synced remote IDs like
 * `geotech` / `hydraulics` / `structural` / `math` / `transport` / `highway` /
 * `ports` and bundled fallback IDs `mstc` / `hpge` / `psad`) to its CE Board
 * Exam area.
 */
export function mapCardsCategoryToArea(cat?: string | null): ReviewAreaId | null {
  const key = (cat ?? '').trim().toLowerCase();
  if (!key) return null;
  if (
    key === 'mstc' ||
    key === 'mste' ||
    key === 'math' ||
    key === 'transport' ||
    key === 'highway' ||
    key === 'ports' ||
    key === 'surveying'
  ) {
    return 'MSTC';
  }
  if (key === 'hpge' || key === 'hge' || key === 'hydraulics' || key === 'geotech') {
    return 'HPGE';
  }
  if (key === 'psad' || key === 'structural') {
    return 'PSAD';
  }
  return null;
}

export interface ComputeCardsKnownOptions {
  deck?: FormulaDeck | null;
  book?: TermBook | null;
  isFallbackDeck?: boolean;
  isFallbackBook?: boolean;
}

/**
 * Aggregates Cards' known Terms and Formula Cards counts (overall or scoped to
 * `MSTC` / `HPGE` / `PSAD`) so Progress Checker's Answered totals stay aligned
 * with Cards mastery without altering problem-set deadlines or remaining pace.
 */
export function computeCardsKnownSummary(
  activity: Partial<Pick<CardsActivity, 'marks' | 'termKnown' | 'mcqActivity' | 'termCardsActivity'>> | null | undefined,
  area: ReviewAreaId | 'all' = 'all',
  options?: ComputeCardsKnownOptions
): CardsKnownSummary {
  const byArea: Record<ReviewAreaId, AreaCardsKnownCounts> = {
    MSTC: { termsKnown: 0, formulaKnown: 0, totalKnown: 0 },
    HPGE: { termsKnown: 0, formulaKnown: 0, totalKnown: 0 },
    PSAD: { termsKnown: 0, formulaKnown: 0, totalKnown: 0 },
  };

  // 1. Terms known
  const rawIndices = Array.isArray(activity?.termKnown)
    ? activity.termKnown
    : [
        ...(Array.isArray(activity?.mcqActivity?.known) ? activity.mcqActivity.known : []),
        ...(Array.isArray(activity?.termCardsActivity?.known) ? activity.termCardsActivity.known : []),
      ];

  const knownTermIndices = new Set<number>();
  for (const raw of rawIndices) {
    const idx = Number(raw);
    if (Number.isInteger(idx) && idx >= 0) {
      knownTermIndices.add(idx);
    }
  }

  let totalTermsKnown = 0;
  const book = options?.book ?? null;
  const useStrictBookBounds = Boolean(book && !options?.isFallbackBook);

  if (book && useStrictBookBounds) {
    for (const idx of knownTermIndices) {
      if (idx < book.items.length) {
        totalTermsKnown += 1;
        const termArea = mapCardsCategoryToArea(book.items[idx]?.cat);
        if (termArea) {
          byArea[termArea].termsKnown += 1;
        }
      }
    }
  } else {
    totalTermsKnown = knownTermIndices.size;
    if (book) {
      for (const idx of knownTermIndices) {
        if (idx < book.items.length) {
          const termArea = mapCardsCategoryToArea(book.items[idx]?.cat);
          if (termArea) {
            byArea[termArea].termsKnown += 1;
          }
        }
      }
    }
  }

  // 2. Formula cards known
  const knownFormulaIds = new Set<string>();
  for (const [cardId, mark] of Object.entries(activity?.marks ?? {})) {
    if (mark === 'known') {
      knownFormulaIds.add(cardId);
    }
  }

  let totalFormulaKnown = 0;
  const deck = options?.deck ?? null;
  const useStrictDeckCards = Boolean(deck && !options?.isFallbackDeck);

  if (deck && useStrictDeckCards) {
    for (const card of deck.cards) {
      if (knownFormulaIds.has(card.id)) {
        totalFormulaKnown += 1;
        const cardArea = mapCardsCategoryToArea(card.cat);
        if (cardArea) {
          byArea[cardArea].formulaKnown += 1;
        }
      }
    }
  } else {
    totalFormulaKnown = knownFormulaIds.size;
    const matchedIds = new Set<string>();
    if (deck) {
      for (const card of deck.cards) {
        if (knownFormulaIds.has(card.id)) {
          matchedIds.add(card.id);
          const cardArea = mapCardsCategoryToArea(card.cat);
          if (cardArea) {
            byArea[cardArea].formulaKnown += 1;
          }
        }
      }
    }
    for (const id of knownFormulaIds) {
      if (matchedIds.has(id)) continue;
      if (id.startsWith('fc-mstc-')) byArea.MSTC.formulaKnown += 1;
      else if (id.startsWith('fc-hpge-')) byArea.HPGE.formulaKnown += 1;
      else if (id.startsWith('fc-psad-')) byArea.PSAD.formulaKnown += 1;
    }
  }

  for (const areaId of ['MSTC', 'HPGE', 'PSAD'] as const) {
    byArea[areaId].totalKnown = byArea[areaId].termsKnown + byArea[areaId].formulaKnown;
  }

  if (area === 'all') {
    return {
      termsKnown: totalTermsKnown,
      formulaKnown: totalFormulaKnown,
      totalKnown: totalTermsKnown + totalFormulaKnown,
      byArea,
    };
  }

  const scoped = byArea[area];
  return {
    termsKnown: scoped.termsKnown,
    formulaKnown: scoped.formulaKnown,
    totalKnown: scoped.totalKnown,
    byArea,
  };
}
