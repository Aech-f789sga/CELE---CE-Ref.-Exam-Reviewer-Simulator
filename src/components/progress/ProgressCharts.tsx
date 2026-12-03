import { useEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { DIFFICULTIES, type Difficulty, type ReviewAreaId } from '../../data/progressChecker';
import { AREA_ACCENTS, type DailyTrendSummary } from '../../data/progressDashboard';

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

/**
 * Restored full-width Board Exam banner card with days-to-go readout,
 * clearing pace, and target exam date input.
 */
export function BoardExamBanner({
  examDate,
  examDays,
  remainingItems,
  clearingPace,
  palette,
  onChange,
}: {
  examDate?: string;
  examDays: number | null;
  remainingItems: number;
  clearingPace: number | null;
  palette: ProgressPalette;
  onChange: (date: string | null) => void;
}) {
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
          <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
            {answered} answered · {remaining} left
          </p>
          <p className="text-xs font-tech-mono tabular-nums" style={{ color: palette.muted }}>
            {topicsComplete}/{topicsTotal} topics finished
          </p>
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
            {flaggedTotal > 0 &&
              DIFFICULTIES.map((lvl) => {
                const val = difficulties[lvl];
                if (val <= 0) return null;
                const len = (val / flaggedTotal) * circ;
                const el = (
                  <circle
                    key={lvl}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={diffColors[lvl]}
                    strokeWidth={stroke}
                    strokeDasharray={`${Math.max(0, len - 1)} ${circ}`}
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
          {DIFFICULTIES.map((lvl) => {
            const pct = flaggedTotal > 0 ? Math.round((difficulties[lvl] / flaggedTotal) * 100) : 0;
            return (
              <div key={lvl} className="flex items-center gap-2 text-xs">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: diffColors[lvl] }} />
                <span className="w-14 shrink-0" style={{ color: palette.muted }}>
                  {diffLabels[lvl]}
                </span>
                <div className="flex-1 min-w-0">
                  <DualToneBar percent={pct} color={diffColors[lvl]} trackColor={palette.track} height={4} />
                </div>
                <span className="w-8 text-right font-tech-mono tabular-nums shrink-0" style={{ color: palette.muted }}>
                  {pct}%
                </span>
              </div>
            );
          })}
          {totalItems > 0 && (
            <div
              className="flex items-center justify-between gap-2 pt-1.5 text-xs border-t"
              style={{ borderColor: palette.border }}
              title={`${unflaggedTotal} of ${totalItems} problems have no difficulty marked`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0" style={{ color: palette.muted }}>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ border: `1px solid ${palette.muted}` }}
                />
                Unflagged
              </span>
              <span className="font-tech-mono tabular-nums shrink-0" style={{ color: palette.text }}>
                {unflaggedTotal}
              </span>
            </div>
          )}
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

  const targetPoints = points
    .map((pt, idx) => `${(padLeft + idx * stepX + stepX / 2).toFixed(1)},${yFor(pt.target).toFixed(1)}`)
    .join(' ');

  const areaFill = (id: ReviewAreaId) =>
    palette.isDark ? AREA_ACCENTS[id].barDark : AREA_ACCENTS[id].bg;
  const areaStroke = (id: ReviewAreaId) =>
    palette.isDark ? AREA_ACCENTS[id].barDark : AREA_ACCENTS[id].barLight;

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
            Last {points.length} days · actual solved vs supposed daily pace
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
          aria-label="Daily solved problems versus supposed daily target"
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
            const cx = padLeft + idx * stepX + stepX / 2;
            const x = cx - barW / 2;
            const isHovered = hoveredIdx === idx;
            const areasOrder: ReviewAreaId[] =
              area === 'all' ? ['MSTC', 'HPGE', 'PSAD'] : [area];

            let stackTop = yFor(0);
            const segments = areasOrder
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
                    rx={2}
                    fill={areaFill(seg.aId)}
                    stroke={areaStroke(seg.aId)}
                    strokeWidth={1}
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

          {points.some((p) => p.target > 0) && (
            <>
              <polyline
                fill="none"
                stroke={palette.text}
                strokeWidth={2}
                strokeDasharray="5 4"
                points={targetPoints}
                opacity={0.85}
                pointerEvents="none"
              />
              {points.map((pt, idx) => {
                const cx = padLeft + idx * stepX + stepX / 2;
                const cy = yFor(pt.target);
                return (
                  <circle
                    key={`t-${pt.dateKey}`}
                    cx={cx}
                    cy={cy}
                    r={hoveredIdx === idx ? 4 : 2.8}
                    fill={palette.card}
                    stroke={palette.text}
                    strokeWidth={1.8}
                    pointerEvents="none"
                  />
                );
              })}
            </>
          )}
        </svg>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs"
        style={{ borderColor: palette.border }}
      >
        <div className="flex flex-wrap items-center gap-3" style={{ color: palette.muted }}>
          {(area === 'all' ? (['MSTC', 'HPGE', 'PSAD'] as const) : ([area] as const)).map((aId) => (
            <span key={aId} className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-2.5 rounded-xs border"
                style={{
                  backgroundColor: areaFill(aId),
                  borderColor: areaStroke(aId),
                }}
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
            ? `${activePoint.label}: ${activePoint.solved} solved · ${activePoint.target} target`
            : 'Tick items to log daily solves'}
        </span>
      </div>
    </div>
  );
}
