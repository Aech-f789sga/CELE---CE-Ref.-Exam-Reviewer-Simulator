import { useEffect, useRef, useState } from 'react';
import { CalendarDays, RotateCcw } from 'lucide-react';
import { DIFFICULTIES, type Difficulty, type ReviewAreaId } from '../../data/progressChecker';
import {
  AREA_ACCENTS,
  STREAK_FIRE_GIF,
  buildSmoothTrendPath,
  rankDifficultyInsights,
  type CardsKnownSummary,
  type DailyTrendSummary,
  type DayStreakSummary,
  type DifficultyBreakdownCounts,
  type DifficultyFocusAnalytics,
} from '../../data/progressDashboard';

export interface ProgressPalette {
  text: string;
  muted: string;
  card: string;
  subtle: string;
  border: string;
  accent: string;
  accentText: string;
  track: string;
  isDark: boolean;
}

export function DualToneBar({
  percent,
  color,
  trackColor,
  height = 8,
}: {
  percent: number;
  color: string;
  trackColor?: string;
  height?: number;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      className="w-full rounded-full overflow-hidden"
      style={{
        height,
        backgroundColor: trackColor ?? `${color}28`,
      }}
    >
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{
          width: `${clamped}%`,
          backgroundColor: color,
        }}
      />
    </div>
  );
}

function formatExamDisplay(iso?: string): string {
  if (!iso) return 'Not set';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return 'Not set';
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortGapDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString(undefined, { weekday: 'short' });
  return `${weekday} ${m}/${d}`;
}

function formatLongGapDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatGapDateList(dateKeys: readonly string[]): string {
  const labels = dateKeys.map(formatLongGapDate);
  if (labels.length <= 1) return labels[0] ?? '';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

/**
 * Restored full-width Board Exam banner card with days-to-go readout,
 * clearing pace, and target exam date input.
 */
export function BoardExamBanner({
  examDate,
  examDays,
  remainingItems,
  clearingPace,
  streak,
  palette,
  onChange,
  onRestoreStreakDates,
}: {
  examDate?: string;
  examDays: number | null;
  remainingItems: number;
  clearingPace: number | null;
  streak?: DayStreakSummary;
  palette: ProgressPalette;
  onChange: (date: string | null) => void;
  onRestoreStreakDates?: (dateKeys: string[]) => void;
}) {
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [dismissedSignature, setDismissedSignature] = useState<string | null>(null);
  const restoreWrapRef = useRef<HTMLDivElement | null>(null);

  const gap = streak?.recoverableGap ?? null;
  const gapSignature = gap ? `${gap.missedDateKeys.join(',')}:${gap.restoredStreakDays}` : null;

  useEffect(() => {
    setRestoreOpen(false);
  }, [gapSignature]);

  useEffect(() => {
    if (!restoreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (restoreWrapRef.current && !restoreWrapRef.current.contains(event.target as Node)) {
        setRestoreOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRestoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [restoreOpen]);

  const activeColor =
    examDays === null
      ? palette.accent
      : examDays < 0
      ? '#f43f5e'
      : examDays <= 30
      ? '#f43f5e'
      : '#10b981';

  return (
    <div
      data-themed-card="true"
      className="rounded-2xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-4"
      style={{ backgroundColor: palette.card, borderColor: palette.border }}
    >
      <div className="flex flex-wrap items-center gap-4 sm:gap-5">
        <div className="flex items-center gap-3">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: examDays !== null && examDays >= 0 ? 'rgba(16, 185, 129, 0.14)' : `${palette.accent}18`,
              color: activeColor,
            }}
            aria-hidden
          >
            <CalendarDays className="w-5 h-5" />
          </span>

          <div>
            <p
              className="text-[0.68rem] font-bold uppercase tracking-wider"
              style={{ color: palette.muted }}
            >
              Board Exam
            </p>
            <div className="flex items-baseline gap-1.5">
              {examDays === null ? (
                <span className="text-base font-bold" style={{ color: palette.text }}>
                  Set target date
                </span>
              ) : (
                <>
                  <span
                    className="font-tech-mono tabular-nums text-2xl font-bold leading-none"
                    style={{ color: activeColor }}
                  >
                    {Math.abs(examDays)}
                  </span>
                  <span className="text-sm font-bold" style={{ color: palette.muted }}>
                    {examDays > 0 ? 'days to go' : examDays === 0 ? 'exam day' : 'days ago'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {streak && (() => {
          const streakLit = streak.finishedToday || (streak.isRestDay && streak.streakDays > 0);
          return (
            <div
              data-testid="board-exam-streak"
              className="flex items-center gap-2.5 sm:pl-5 sm:border-l"
              style={{ borderColor: palette.border }}
            >
              <img
                src={STREAK_FIRE_GIF}
                alt={
                  streak.finishedToday
                    ? 'Lit streak flame'
                    : streakLit
                    ? 'Protected Sunday rest-day streak flame'
                    : 'Unfinished day streak flame'
                }
                data-testid="streak-fire-gif"
                data-streak-lit={streakLit ? 'true' : 'false'}
                className="w-9 h-9 object-contain shrink-0 select-none transition-all duration-300"
                style={{
                  backgroundColor: 'transparent',
                  filter: streakLit ? 'none' : 'grayscale(1) opacity(0.62)',
                }}
              />
              <div className="min-w-0">
                <p
                  className="text-[0.68rem] font-bold uppercase tracking-wider"
                  style={{ color: palette.muted }}
                >
                  Day Streak
                </p>
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span
                    className="font-tech-mono tabular-nums text-2xl font-bold leading-none"
                    style={{ color: streakLit ? '#f97316' : palette.muted }}
                  >
                    {streak.streakDays}
                  </span>
                  <span className="text-sm font-bold" style={{ color: palette.muted }}>
                    {streak.streakDays === 1 ? 'day' : 'days'}
                  </span>
                  <span
                    className="text-xs font-semibold whitespace-nowrap"
                    style={{
                      color: streak.finishedToday
                        ? '#10b981'
                        : streak.isRestDay && streak.streakDays > 0
                        ? '#f59e0b'
                        : palette.muted,
                    }}
                  >
                    ·{' '}
                    {streak.finishedToday
                      ? 'Finished today!'
                      : streak.isRestDay
                      ? streak.todaySolved > 0
                        ? streak.streakDays > 0
                          ? `${streak.todaySolved} solved · Sunday rest day (streak safe)`
                          : `${streak.todaySolved} solved · Sunday rest day`
                        : streak.streakDays > 0
                        ? 'Sunday rest day (streak safe)'
                        : 'Sunday rest day'
                      : streak.todaySolved > 0
                      ? `${streak.leftToday} left today`
                      : 'Finish today to light'}
                  </span>
                </div>
              </div>
              {streak.finishedToday && streak.celebrationGif && (
                <img
                  src={streak.celebrationGif.src}
                  alt={streak.celebrationGif.alt}
                  title={streak.celebrationGif.alt}
                  data-testid="streak-celebration-gif"
                  className="w-11 h-11 object-contain shrink-0 select-none"
                  style={{ backgroundColor: 'transparent' }}
                />
              )}
              {gap && onRestoreStreakDates && dismissedSignature !== gapSignature && (
                <div ref={restoreWrapRef} className="relative ml-1">
                  <button
                    type="button"
                    data-testid="streak-restore-trigger"
                    aria-expanded={restoreOpen}
                    onClick={() => setRestoreOpen((open) => !open)}
                    className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      borderColor: 'rgba(245, 158, 11, 0.4)',
                      color: palette.isDark ? '#fbbf24' : '#b45309',
                    }}
                  >
                    <RotateCcw className="w-3 h-3 shrink-0" aria-hidden />
                    <span>
                      {gap.missedDateKeys.length === 1
                        ? `${formatShortGapDate(gap.missedDateKeys[0])} missed · Restore ${gap.restoredStreakDays}d`
                        : `${gap.missedDateKeys.length}d gap · Restore ${gap.restoredStreakDays}d`}
                    </span>
                  </button>
                  {restoreOpen && (
                    <div
                      role="dialog"
                      aria-label="Restore paused streak"
                      data-testid="streak-restore-popover"
                      className="absolute left-0 top-full mt-2 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border p-3.5 shadow-lg space-y-2.5"
                      style={{
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                        color: palette.text,
                      }}
                    >
                      <p className="text-xs font-bold" style={{ color: palette.text }}>
                        Restore {gap.restoredStreakDays}-day streak?
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: palette.muted }}>
                        Sundays rest automatically. Your streak paused on{' '}
                        <span className="font-semibold" style={{ color: palette.text }}>
                          {formatGapDateList(gap.missedDateKeys)}
                        </span>{' '}
                        (0 logged solves). Mark{' '}
                        {gap.missedDateKeys.length === 1 ? 'it' : 'those dates'} as a rest day to
                        reconnect your {gap.priorStreakDays}-day run?
                      </p>
                      <div className="flex items-center justify-end gap-2 pt-0.5">
                        <button
                          type="button"
                          data-testid="streak-restore-dismiss"
                          onClick={() => {
                            setRestoreOpen(false);
                            setDismissedSignature(gapSignature);
                          }}
                          className="rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors hover:opacity-80"
                          style={{
                            borderColor: palette.border,
                            color: palette.muted,
                            backgroundColor: palette.subtle,
                          }}
                        >
                          Dismiss
                        </button>
                        <button
                          type="button"
                          data-testid="streak-restore-confirm"
                          onClick={() => {
                            onRestoreStreakDates(gap.missedDateKeys);
                            setRestoreOpen(false);
                          }}
                          className="rounded-md px-2.5 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                          style={{ backgroundColor: '#ea580c' }}
                        >
                          Restore {gap.restoredStreakDays}d streak
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      <div className="flex flex-wrap items-center gap-3 ml-auto">
        {examDate && (
          <div className="text-right">
            <p className="text-xs font-bold" style={{ color: palette.text }}>
              {formatExamDisplay(examDate)}
            </p>
            <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
              {clearingPace !== null
                ? `${clearingPace}/day clears all ${remainingItems}`
                : remainingItems === 0
                ? 'All items solved'
                : `${remainingItems} remaining`}
            </p>
          </div>
        )}
        <input
          type="date"
          value={examDate ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          className="px-3 py-1.5 rounded-lg border font-mono text-xs"
          style={{
            borderColor: palette.border,
            backgroundColor: palette.subtle,
            color: palette.text,
          }}
          aria-label="Board exam date"
        />
      </div>
    </div>
  );
}

/**
 * Restored 3-ring overview cards: Progress, Difficulty, and Pace.
 */
export function RingAnalyticsRow({
  areaLabel,
  answered,
  remaining,
  percent,
  topicsComplete,
  topicsTotal,
  totalItems,
  difficulties,
  onTrackCount,
  behindCount,
  noDeadlineCount,
  accentColor,
  palette,
  cardsKnown,
}: {
  areaLabel: string;
  answered: number;
  remaining: number;
  percent: number;
  topicsComplete: number;
  topicsTotal: number;
  totalItems: number;
  difficulties: Record<Difficulty, number>;
  onTrackCount: number;
  behindCount: number;
  noDeadlineCount: number;
  accentColor: string;
  palette: ProgressPalette;
  cardsKnown?: Pick<CardsKnownSummary, 'termsKnown' | 'formulaKnown' | 'totalKnown'>;
}) {
  const size = 92;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;

  const flaggedTotal = difficulties.easy + difficulties.medium + difficulties.hard;
  // Everything on the paper that has not been rated yet. The three difficulty
  // rows split the flagged items, so this is the remainder of the whole set
  // rather than another slice of the same denominator.
  const unflaggedTotal = Math.max(0, totalItems - flaggedTotal);
  const plannedTotal = onTrackCount + behindCount;

  const diffColors: Record<Difficulty, string> = {
    easy: '#10b981',
    medium: '#f59e0b',
    hard: '#f43f5e',
  };
  const diffLabels: Record<Difficulty, string> = {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  };
  const unflaggedColor = palette.isDark ? '#64748b' : '#94a3b8';
  const diffSegments = [
    ...DIFFICULTIES.map((lvl) => ({
      key: lvl,
      label: diffLabels[lvl],
      value: difficulties[lvl],
      color: diffColors[lvl],
    })),
    {
      key: 'unflagged' as const,
      label: 'Unflagged',
      value: unflaggedTotal,
      color: unflaggedColor,
    },
  ];
  const nonEmptyDiffSlices = diffSegments.filter((s) => s.value > 0).length;

  let diffOffset = 0;
  const paceSlices = [
    { value: onTrackCount, color: '#10b981' },
    { value: behindCount, color: '#f43f5e' },
  ];
  let paceOffset = 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {/* Ring 1: Area / Overall progress */}
      <div
        data-themed-card="true"
        className="rounded-2xl border p-4 flex items-center gap-4"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
      >
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={palette.track}
              strokeWidth={stroke}
            />
            {percent > 0 && (
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={accentColor}
                strokeWidth={stroke}
                strokeDasharray={`${(Math.min(100, percent) / 100) * circ} ${circ}`}
                strokeLinecap="round"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-tech-mono tabular-nums text-lg font-bold leading-none" style={{ color: palette.text }}>
              {percent}%
            </span>
            <span className="text-[0.68rem] mt-0.5" style={{ color: palette.muted }}>
              done
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-1">
          <p className="text-sm font-bold" style={{ color: palette.text }}>
            {areaLabel}
          </p>
          {cardsKnown && cardsKnown.totalKnown > 0 ? (
            <>
              <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
                {answered + cardsKnown.totalKnown} answered ({answered} probsets · {cardsKnown.totalKnown}{' '}
                {cardsKnown.totalKnown === 1 ? 'card' : 'cards'})
              </p>
              <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
                {remaining} left · {topicsComplete}/{topicsTotal} topics finished
              </p>
              <p className="text-[11px] font-tech-mono tabular-nums" style={{ color: palette.muted }}>
                {cardsKnown.termsKnown} {cardsKnown.termsKnown === 1 ? 'term' : 'terms'} ·{' '}
                {cardsKnown.formulaKnown} {cardsKnown.formulaKnown === 1 ? 'formula' : 'formulas'} known
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
                {answered} answered · {remaining} left
              </p>
              <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
                {topicsComplete}/{topicsTotal} topics finished
              </p>
            </>
          )}
        </div>
      </div>

      {/* Ring 2: Difficulty */}
      <div
        data-themed-card="true"
        className="rounded-2xl border p-4 flex items-center gap-4"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
      >
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={palette.track}
              strokeWidth={stroke}
            />
            {totalItems > 0 &&
              diffSegments.map((seg) => {
                if (seg.value <= 0) return null;
                const len = (seg.value / totalItems) * circ;
                const dashLen = nonEmptyDiffSlices > 1 ? Math.max(0.5, len - 1) : len;
                const el = (
                  <circle
                    key={seg.key}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={stroke}
                    strokeDasharray={`${dashLen} ${circ}`}
                    strokeDashoffset={-diffOffset}
                  />
                );
                diffOffset += len;
                return el;
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-tech-mono tabular-nums text-lg font-bold leading-none" style={{ color: palette.text }}>
              {flaggedTotal}
            </span>
            <span className="text-[0.68rem] mt-0.5" style={{ color: palette.muted }}>
              flagged
            </span>
            {totalItems > 0 && (
              <span className="text-[0.6rem] leading-none mt-0.5" style={{ color: palette.muted }}>
                of {totalItems}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="text-sm font-bold" style={{ color: palette.text }}>
            Difficulty
          </p>
          {diffSegments.map((seg) => {
            const pct = totalItems > 0 ? Math.round((seg.value / totalItems) * 100) : 0;
            return (
              <div
                key={seg.key}
                className="flex items-center gap-2 text-xs"
                title={`${seg.label}: ${seg.value} of ${totalItems} items (${pct}%)`}
              >
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                <span className="w-[4.25rem] shrink-0" style={{ color: palette.muted }}>
                  {seg.label}
                </span>
                <div className="flex-1 min-w-0">
                  <DualToneBar percent={pct} color={seg.color} trackColor={palette.track} height={4} />
                </div>
                <span className="w-9 text-right font-tech-mono tabular-nums shrink-0" style={{ color: palette.text }}>
                  {seg.value}
                </span>
                <span className="w-8 text-right font-tech-mono tabular-nums shrink-0" style={{ color: palette.muted }}>
                  {pct}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ring 3: Pace */}
      <div
        data-themed-card="true"
        className="rounded-2xl border p-4 flex items-center gap-4"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
      >
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={palette.track}
              strokeWidth={stroke}
            />
            {plannedTotal > 0 &&
              paceSlices.map((slice, i) => {
                if (slice.value <= 0) return null;
                const len = (slice.value / plannedTotal) * circ;
                const el = (
                  <circle
                    key={i}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={stroke}
                    strokeDasharray={`${Math.max(0, len - 1)} ${circ}`}
                    strokeDashoffset={-paceOffset}
                  />
                );
                paceOffset += len;
                return el;
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-tech-mono tabular-nums text-lg font-bold leading-none" style={{ color: palette.text }}>
              {plannedTotal}
            </span>
            <span className="text-[0.68rem] mt-0.5" style={{ color: palette.muted }}>
              planned
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="text-sm font-bold" style={{ color: palette.text }}>
            Pace
          </p>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5" style={{ color: palette.muted }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#10b981' }} />
              On track
            </span>
            <span className="font-tech-mono tabular-nums" style={{ color: palette.text }}>
              {onTrackCount}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5" style={{ color: palette.muted }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#f43f5e' }} />
              Behind
            </span>
            <span className="font-tech-mono tabular-nums" style={{ color: palette.text }}>
              {behindCount}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5" style={{ color: palette.muted }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: palette.track }} />
              No deadline
            </span>
            <span className="font-tech-mono tabular-nums" style={{ color: palette.text }}>
              {noDeadlineCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Minimal daily trend chart comparing actual solved problems per day against
 * the supposed-to-be-done daily target.
 */
export function DailyTrendChartCard({
  trend,
  area,
  palette,
}: {
  trend: DailyTrendSummary;
  area: ReviewAreaId | 'all';
  palette: ProgressPalette;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(960);

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 120) setMeasuredWidth(w);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const points = trend.points;
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : points[points.length - 1] ?? null;

  const width = measuredWidth;
  const height = 164;
  const padLeft = 32;
  const padRight = 14;
  const padTop = 12;
  const padBottom = 24;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;
  const maxY = Math.max(4, Math.ceil(trend.maxY * 1.15));
  const stepX = points.length > 0 ? plotW / points.length : plotW;
  const barW = Math.min(28, Math.max(10, stepX * 0.44));

  const yFor = (val: number) => padTop + plotH - (Math.min(maxY, Math.max(0, val)) / maxY) * plotH;
  const yTicks = [0, Math.round(maxY / 2), maxY];
  const minY = padTop;
  const baselineY = padTop + plotH;

  const areasToPlot: ReviewAreaId[] = area === 'all' ? ['MSTC', 'HPGE', 'PSAD'] : [area];
  const xFor = (idx: number) => padLeft + idx * stepX + stepX / 2;

  const targetPath = buildSmoothTrendPath(
    points.map((pt, idx) => ({ x: xFor(idx), y: yFor(pt.target) })),
    minY,
    baselineY
  );

  const areaFill = (id: ReviewAreaId) =>
    palette.isDark ? AREA_ACCENTS[id].barDark : AREA_ACCENTS[id].bg;
  const areaStroke = (id: ReviewAreaId) => {
    if (id === 'MSTC') return palette.isDark ? '#fde047' : '#ca8a04';
    if (id === 'HPGE') return palette.isDark ? '#7dd3fc' : '#0284c7';
    return palette.isDark ? '#86efac' : '#16a34a';
  };

  const areaPaths = areasToPlot.map((aId) => ({
    id: aId,
    stroke: areaStroke(aId),
    path: buildSmoothTrendPath(
      points.map((pt, idx) => ({ x: xFor(idx), y: yFor(pt.byArea[aId]) })),
      minY,
      baselineY
    ),
  }));

  const deltaLabel =
    trend.todayTarget > 0
      ? trend.todayDelta >= 0
        ? `+${trend.todayDelta} ahead`
        : `${Math.abs(trend.todayDelta)} behind`
      : null;

  const deltaColor = trend.todayDelta >= 0 ? '#16a34a' : '#f43f5e';
  const showEveryN = width >= 760 ? 2 : 3;

  return (
    <div
      data-themed-card="true"
      className="rounded-2xl border p-4 flex flex-col justify-between gap-2.5"
      style={{ backgroundColor: palette.card, borderColor: palette.border }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold" style={{ color: palette.text }}>
            Solved vs Target / Day
          </h2>
          <p className="text-xs" style={{ color: palette.muted }}>
            Last {points.length} days · MSTC, HPGE &amp; PSAD trends vs supposed daily pace
            {trend.excludedSetCount > 0
              ? ` · ${trend.excludedSetCount} probset${trend.excludedSetCount === 1 ? '' : 's'} hidden from trend`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-tech-mono tabular-nums">
          <span style={{ color: palette.text }}>
            Today: <strong>{trend.todaySolved}</strong> / {trend.todayTarget || 0}
          </span>
          {deltaLabel && (
            <span className="font-bold" style={{ color: deltaColor }}>
              {deltaLabel}
            </span>
          )}
          <span style={{ color: palette.muted }}>
            Avg: {trend.avgSolved}/day
          </span>
        </div>
      </div>

      <div ref={chartWrapRef} className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="w-full h-[164px] overflow-visible select-none block"
          role="img"
          aria-label="Daily solved problems per area versus supposed daily target"
        >
          {yTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={palette.border}
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="11"
                  fontFamily="monospace"
                  fill={palette.muted}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {points.map((pt, idx) => {
            const cx = xFor(idx);
            const x = cx - barW / 2;
            const isHovered = hoveredIdx === idx;

            let stackTop = yFor(0);
            const segments = areasToPlot
              .map((aId) => {
                const count = pt.byArea[aId];
                if (count <= 0) return null;
                const segH = Math.max(2, (count / maxY) * plotH);
                const y = stackTop - segH;
                stackTop = y;
                return { aId, y, segH };
              })
              .filter(Boolean) as { aId: ReviewAreaId; y: number; segH: number }[];

            return (
              <g
                key={pt.dateKey}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={padLeft + idx * stepX}
                  y={padTop}
                  width={stepX}
                  height={plotH}
                  fill={isHovered ? `${palette.border}55` : 'transparent'}
                  rx={4}
                />
                {segments.map((seg) => (
                  <rect
                    key={seg.aId}
                    x={x}
                    y={seg.y}
                    width={barW}
                    height={seg.segH}
                    rx={2.5}
                    fill={areaFill(seg.aId)}
                    fillOpacity={palette.isDark ? 0.85 : 0.96}
                    stroke={areaStroke(seg.aId)}
                    strokeOpacity={palette.isDark ? 0.45 : 0.35}
                    strokeWidth={0.75}
                  />
                ))}
                {(idx === 0 || idx === points.length - 1 || idx % showEveryN === 0) && (
                  <text
                    x={cx}
                    y={height - 5}
                    textAnchor="middle"
                    fontSize="11"
                    fontFamily="monospace"
                    fill={idx === points.length - 1 ? palette.text : palette.muted}
                    fontWeight={idx === points.length - 1 ? '700' : '400'}
                  >
                    {idx === points.length - 1 ? 'Today' : pt.shortLabel}
                  </text>
                )}
              </g>
            );
          })}

          {/* Semi-curvy per-area trend lines */}
          {areaPaths.map(({ id, stroke, path }) => (
            <g key={`trend-${id}`} pointerEvents="none">
              <path
                d={path}
                fill="none"
                stroke={palette.card}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.78}
              />
              <path
                data-trend-area={id}
                d={path}
                fill="none"
                stroke={stroke}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((pt, idx) => {
                const val = pt.byArea[id];
                const showDot = hoveredIdx === idx || val > 0;
                if (!showDot) return null;
                return (
                  <circle
                    key={`pt-${id}-${pt.dateKey}`}
                    cx={xFor(idx)}
                    cy={yFor(val)}
                    r={hoveredIdx === idx ? 4 : 2.6}
                    fill={palette.card}
                    stroke={stroke}
                    strokeWidth={1.8}
                  />
                );
              })}
            </g>
          ))}

          {/* Semi-curvy supposed/day target trend line */}
          {points.some((p) => p.target > 0) && (
            <g pointerEvents="none">
              <path
                d={targetPath}
                fill="none"
                stroke={palette.card}
                strokeWidth={3.8}
                strokeLinecap="round"
                opacity={0.8}
              />
              <path
                data-trend-target="true"
                d={targetPath}
                fill="none"
                stroke={palette.text}
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeLinecap="round"
                opacity={0.9}
              />
              {points.map((pt, idx) => (
                <circle
                  key={`t-${pt.dateKey}`}
                  cx={xFor(idx)}
                  cy={yFor(pt.target)}
                  r={hoveredIdx === idx ? 4 : 2.6}
                  fill={palette.card}
                  stroke={palette.text}
                  strokeWidth={1.8}
                />
              ))}
            </g>
          )}
        </svg>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs"
        style={{ borderColor: palette.border }}
      >
        <div className="flex flex-wrap items-center gap-3" style={{ color: palette.muted }}>
          {areasToPlot.map((aId) => (
            <span key={aId} className="inline-flex items-center gap-1.5">
              <span
                className="w-4 h-0.5 rounded-full inline-block"
                style={{ backgroundColor: areaStroke(aId) }}
              />
              <span>{aId}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-4 border-t-2 border-dashed inline-block"
              style={{ borderColor: palette.text }}
            />
            <span>Supposed / day</span>
          </span>
        </div>

        <span className="font-tech-mono tabular-nums" style={{ color: palette.text }}>
          {activePoint
            ? area === 'all'
              ? `${activePoint.label}: MSTC ${activePoint.byArea.MSTC} · HPGE ${activePoint.byArea.HPGE} · PSAD ${activePoint.byArea.PSAD} · Target ${activePoint.target}`
              : `${activePoint.label}: ${activePoint.solved} solved · Target ${activePoint.target}`
            : 'Tick items to log daily solves'}
        </span>
      </div>
    </div>
  );
}

const FOCUS_DIFFICULTIES: readonly { key: Difficulty; label: string; color: string; tint: string }[] = [
  { key: 'hard', label: 'Hard', color: '#f43f5e', tint: 'rgba(244, 63, 94, 0.14)' },
  { key: 'medium', label: 'Medium', color: '#f59e0b', tint: 'rgba(245, 158, 11, 0.15)' },
  { key: 'easy', label: 'Easy', color: '#10b981', tint: 'rgba(16, 185, 129, 0.14)' },
];

function DifficultyStackedBar({
  counts,
  scaleMax,
  trackColor,
}: {
  counts: DifficultyBreakdownCounts;
  scaleMax: number;
  trackColor: string;
}) {
  const denom = Math.max(1, scaleMax);
  const totalWidthPct = Math.min(100, Math.round((counts.total / denom) * 1000) / 10);
  const segments: { key: Difficulty; value: number; color: string }[] = [
    { key: 'hard', value: counts.hard, color: '#f43f5e' },
    { key: 'medium', value: counts.medium, color: '#f59e0b' },
    { key: 'easy', value: counts.easy, color: '#10b981' },
  ];

  return (
    <div
      className="w-full h-2 rounded-full overflow-hidden"
      style={{ backgroundColor: trackColor }}
    >
      <div
        className="h-full flex rounded-full overflow-hidden transition-all duration-300"
        style={{ width: `${totalWidthPct}%` }}
      >
        {segments.map((seg) => {
          if (seg.value <= 0) return null;
          const pctOfFlagged = (seg.value / Math.max(1, counts.total)) * 100;
          return (
            <div
              key={seg.key}
              style={{
                width: `${pctOfFlagged}%`,
                minWidth: '4px',
                backgroundColor: seg.color,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * Ranks Topics and Specific Covered Topics (tagged via item ranges inside probsets)
 * by how many items were flagged Hard, Medium, or Easy.
 */
export function DifficultyFocusCard({
  analytics,
  area,
  palette,
  onSelectTopic,
}: {
  analytics: DifficultyFocusAnalytics;
  area: ReviewAreaId | 'all';
  palette: ProgressPalette;
  onSelectTopic?: (topicId: string) => void;
}) {
  const [focus, setFocus] = useState<Difficulty>('hard');

  const activeMeta = FOCUS_DIFFICULTIES.find((d) => d.key === focus) ?? FOCUS_DIFFICULTIES[0];
  const rankedTopics = rankDifficultyInsights(analytics.topics, focus, (r) => r.topic.name);
  const rankedCovered = rankDifficultyInsights(analytics.coveredTopics, focus, (r) => r.label);

  const maxTopicTotal = Math.max(1, ...rankedTopics.map((r) => r.counts.total));
  const maxCoveredTotal = Math.max(1, ...rankedCovered.map((r) => r.counts.total));

  const mostHardTopic = rankDifficultyInsights(analytics.topics, 'hard', (r) => r.topic.name).find(
    (r) => r.counts.hard > 0
  );
  const mostEasyTopic = rankDifficultyInsights(analytics.topics, 'easy', (r) => r.topic.name).find(
    (r) => r.counts.easy > 0
  );
  const mostHardCovered = rankDifficultyInsights(
    analytics.coveredTopics,
    'hard',
    (r) => r.label
  ).find((r) => r.counts.hard > 0);
  const mostEasyCovered = rankDifficultyInsights(
    analytics.coveredTopics,
    'easy',
    (r) => r.label
  ).find((r) => r.counts.easy > 0);

  return (
    <div
      data-themed-card="true"
      data-difficulty-analytics="true"
      className="rounded-2xl border p-4 space-y-3.5"
      style={{ backgroundColor: palette.card, borderColor: palette.border }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold" style={{ color: palette.text }}>
            Difficulty Breakdown (Hard – Easy)
          </h2>
          <p className="text-xs" style={{ color: palette.muted }}>
            Ranked by {activeMeta.label} flags across {area === 'all' ? 'all areas' : area} topics and probset subtopics
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl border p-1"
          style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
          role="group"
          aria-label="Sort difficulty breakdown by"
        >
          {FOCUS_DIFFICULTIES.map((opt) => {
            const active = focus === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFocus(opt.key)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? opt.tint : 'transparent',
                  color: active ? opt.color : palette.muted,
                }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: opt.color }} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {analytics.totalFlagged.total > 0 && (
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border px-3 py-2 text-xs"
          style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
        >
          <span className="font-tech-mono tabular-nums font-bold" style={{ color: palette.text }}>
            <span style={{ color: '#f43f5e' }}>{analytics.totalFlagged.hard} Hard</span>
            {' · '}
            <span style={{ color: '#f59e0b' }}>{analytics.totalFlagged.medium} Medium</span>
            {' · '}
            <span style={{ color: '#10b981' }}>{analytics.totalFlagged.easy} Easy</span>
          </span>

          {(mostHardTopic || mostHardCovered) && (
            <span style={{ color: palette.muted }}>
              Most Hard:{' '}
              <strong style={{ color: '#f43f5e' }}>
                {mostHardCovered
                  ? `${mostHardCovered.label} (${mostHardCovered.counts.hard})`
                  : `${mostHardTopic!.topic.name} (${mostHardTopic!.counts.hard})`}
              </strong>
            </span>
          )}

          {(mostEasyTopic || mostEasyCovered) && (
            <span style={{ color: palette.muted }}>
              Most Easy:{' '}
              <strong style={{ color: '#10b981' }}>
                {mostEasyCovered
                  ? `${mostEasyCovered.label} (${mostEasyCovered.counts.easy})`
                  : `${mostEasyTopic!.topic.name} (${mostEasyTopic!.counts.easy})`}
              </strong>
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Column 1: Parent Topics */}
        <div
          data-difficulty-panel="topics"
          className="rounded-xl border p-3 space-y-2.5"
          style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
              Topics
            </h3>
            <span className="font-tech-mono tabular-nums text-[0.7rem]" style={{ color: palette.muted }}>
              {rankedTopics.length} flagged
            </span>
          </div>

          {rankedTopics.length === 0 ? (
            <p className="text-xs py-4 text-center" style={{ color: palette.muted }}>
              Rate items Hard, Medium, or Easy inside any probset to rank topics here.
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {rankedTopics.map((row, idx) => {
                const areaAccent = AREA_ACCENTS[row.topic.area];
                return (
                  <div key={row.topic.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="font-tech-mono tabular-nums text-[0.7rem] w-5 shrink-0"
                          style={{ color: palette.muted }}
                        >
                          #{idx + 1}
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded text-[0.65rem] font-bold shrink-0"
                          style={{ backgroundColor: areaAccent.bg, color: areaAccent.ink }}
                        >
                          {row.topic.area}
                        </span>
                        {onSelectTopic ? (
                          <button
                            type="button"
                            onClick={() => onSelectTopic(row.topic.id)}
                            title={`Jump to ${row.topic.name}`}
                            className="font-bold truncate hover:underline cursor-pointer text-left"
                            style={{ color: palette.text }}
                          >
                            {row.topic.name}
                          </button>
                        ) : (
                          <span className="font-bold truncate" style={{ color: palette.text }}>
                            {row.topic.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-tech-mono tabular-nums text-[0.7rem]">
                        <span style={{ color: palette.muted }}>
                          {row.counts.hard}H · {row.counts.medium}M · {row.counts.easy}E
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded font-bold"
                          style={{ backgroundColor: activeMeta.tint, color: activeMeta.color }}
                        >
                          {row.counts[focus]} {activeMeta.label}
                        </span>
                      </div>
                    </div>

                    <DifficultyStackedBar
                      counts={row.counts}
                      scaleMax={maxTopicTotal}
                      trackColor={palette.track}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Specific Topics Covered Inside Probsets */}
        <div
          data-difficulty-panel="covered-topics"
          className="rounded-xl border p-3 space-y-2.5"
          style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
              Specific Topics (Covered in Probsets)
            </h3>
            <span className="font-tech-mono tabular-nums text-[0.7rem]" style={{ color: palette.muted }}>
              {rankedCovered.length} flagged
            </span>
          </div>

          {rankedCovered.length === 0 ? (
            <p className="text-xs py-4 text-center" style={{ color: palette.muted }}>
              {analytics.coveredTopics.length === 0
                ? 'Open a probset and tag item ranges (e.g. 1–20) with their specific covered topic.'
                : 'Covered topic ranges are saved — rate items Hard, Medium, or Easy to rank them here.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {rankedCovered.map((row, idx) => {
                const parentPreview = row.parentTopics.slice(0, 2);
                const extraParents = Math.max(0, row.parentTopics.length - parentPreview.length);
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="font-tech-mono tabular-nums text-[0.7rem] w-5 shrink-0"
                          style={{ color: palette.muted }}
                        >
                          #{idx + 1}
                        </span>
                        <span className="font-bold truncate" style={{ color: palette.text }}>
                          {row.label}
                        </span>
                        {parentPreview.map((p) => (
                          <span
                            key={p.topicId}
                            className="px-1.5 py-0.5 rounded text-[0.65rem] font-semibold truncate max-w-[110px] shrink-0"
                            style={{
                              backgroundColor: AREA_ACCENTS[p.area].bg,
                              color: AREA_ACCENTS[p.area].ink,
                            }}
                            title={p.topicName}
                          >
                            {p.topicName}
                          </span>
                        ))}
                        {extraParents > 0 && (
                          <span className="text-[0.65rem] shrink-0" style={{ color: palette.muted }}>
                            +{extraParents}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-tech-mono tabular-nums text-[0.7rem]">
                        <span style={{ color: palette.muted }}>
                          {row.counts.hard}H · {row.counts.medium}M · {row.counts.easy}E
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded font-bold"
                          style={{ backgroundColor: activeMeta.tint, color: activeMeta.color }}
                        >
                          {row.counts[focus]} {activeMeta.label}
                        </span>
                      </div>
                    </div>

                    <DifficultyStackedBar
                      counts={row.counts}
                      scaleMax={maxCoveredTotal}
                      trackColor={palette.track}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

