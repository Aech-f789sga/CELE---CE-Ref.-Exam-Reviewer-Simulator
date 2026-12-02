import { useState } from 'react';
import type { ReviewAreaId } from '../../data/progressChecker';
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
  const points = trend.points;
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : points[points.length - 1] ?? null;

  const width = 680;
  const height = 184;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxY = Math.max(4, Math.ceil(trend.maxY * 1.15));
  const stepX = points.length > 0 ? plotW / points.length : plotW;
  const barW = Math.min(24, Math.max(10, stepX * 0.54));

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

  const deltaColor =
    trend.todayDelta >= 0 ? '#16a34a' : '#f43f5e';

  return (
    <div
      data-themed-card="true"
      className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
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

      <div className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Daily solved problems versus supposed daily target"
        >
          {/* Horizontal gridlines & Y ticks */}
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
                  fontSize="10"
                  fontFamily="monospace"
                  fill={palette.muted}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Daily solved bars */}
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
                {(idx === 0 || idx === points.length - 1 || idx % 3 === 0) && (
                  <text
                    x={cx}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="10"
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

          {/* Supposed-to-be-done per day target line */}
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
