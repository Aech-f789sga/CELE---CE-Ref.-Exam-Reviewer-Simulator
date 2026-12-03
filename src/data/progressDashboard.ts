/**
 * Pure dashboard computations for the Progress Checker.
 *
 * Keeps area color tokens (MSTC light yellow, HPGE light blue, PSAD light green),
 * topic status classification, and daily solved-vs-target trend math pure and
 * unit-testable without DOM.
 */

import {
  computeTopicStats,
  daysUntil,
  setProgressFor,
  todayKey,
  type ProblemSetDef,
  type ProgressStore,
  type ReviewAreaId,
  type ReviewTopic,
  type TopicStats,
} from './progressChecker';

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

  // Precompute current topic stats + total remaining in scope
  let scopeRemaining = 0;
  const topicMeta = scopedTopics.map((topic) => {
    const topicSets = sets.filter((s) => s.topicId === topic.id);
    let totalItems = 0;
    let answered = 0;
    for (const def of topicSets) {
      const s = setProgressFor(store, def);
      totalItems += s.itemCount;
      answered += s.answered.filter((n) => n >= 1 && n <= s.itemCount).length;
    }
    scopeRemaining += Math.max(0, totalItems - answered);
    const currentStats = computeTopicStats(topic.id, store, now, sets);
    const deadline = store.topicDeadlines[topic.id];
    const startedAt = store.topicStartedAt?.[topic.id] ?? deadline;
    let plannedDaily = 0;
    if (deadline && totalItems > 0) {
      const startDate = parseIsoDate(startedAt);
      const span = startDate ? Math.max(1, daysUntil(deadline, startDate) ?? 1) : 1;
      plannedDaily = Math.ceil(totalItems / span);
    }
    return {
      topic,
      deadline,
      startedAt,
      plannedDaily,
      currentPerDay: currentStats.todayTarget ?? currentStats.perDay ?? 0,
    };
  });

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
    const byArea: Record<ReviewAreaId, number> = {
      MSTC: Number(dayLog.MSTC ?? 0) || 0,
      HPGE: Number(dayLog.HPGE ?? 0) || 0,
      PSAD: Number(dayLog.PSAD ?? 0) || 0,
    };
    const solved = scopeAreas.reduce((sum, a) => sum + byArea[a], 0);

    let target = 0;
    let hasTopicPlan = false;
    for (const meta of topicMeta) {
      if (!meta.deadline) continue;
      if (dateKey === today) {
        target += meta.currentPerDay;
        hasTopicPlan = true;
      } else if (meta.startedAt && dateKey >= meta.startedAt && dateKey <= meta.deadline) {
        target += meta.plannedDaily;
        hasTopicPlan = true;
      }
    }

    if (!hasTopicPlan && store.examDate && dateKey <= store.examDate && scopeRemaining > 0) {
      const examDays = daysUntil(store.examDate, dateObj);
      if (examDays !== null && examDays > 0) {
        target = Math.ceil(scopeRemaining / examDays);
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

