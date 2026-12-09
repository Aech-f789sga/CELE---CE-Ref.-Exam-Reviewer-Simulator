import type { ReviewAreaId } from './progressChecker';

/**
 * PRC CE Board Exam standard per-item timing derived from total exam hours and item count:
 * - MSTC: 5 hours / 75 items = 4.0 min/item (240 s -> 04:00)
 * - HPGE: 4 hours / 50 items = 4.8 min/item (288 s -> 04:48)
 * - PSAD: 6 hours / 75 items = 4.8 min/item (288 s -> 04:48)
 */
export const PRC_AREA_ITEM_SECONDS: Record<ReviewAreaId, number> = {
  MSTC: Math.round((5 * 3600) / 75), // 240s = 4m 00s
  HPGE: Math.round((4 * 3600) / 50), // 288s = 4m 48s
  PSAD: Math.round((6 * 3600) / 75), // 288s = 4m 48s
};

export function getProbsetFlipClockSeconds(area?: ReviewAreaId | null): number {
  if (!area) return PRC_AREA_ITEM_SECONDS.MSTC;
  return PRC_AREA_ITEM_SECONDS[area] ?? PRC_AREA_ITEM_SECONDS.MSTC;
}

export interface FlipClockDigits {
  minutes: string;
  seconds: string;
  totalSeconds: number;
  isFinished: boolean;
}

export function splitFlipClockDigits(rawSeconds: number): FlipClockDigits {
  const safeSeconds = Number.isFinite(rawSeconds) ? Math.max(0, Math.floor(rawSeconds)) : 0;
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return {
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
    totalSeconds: safeSeconds,
    isFinished: safeSeconds === 0,
  };
}

export function computeCountdownRemainingSeconds(
  startRemainingSeconds: number,
  elapsedMs: number
): number {
  const startMs = Math.max(0, startRemainingSeconds) * 1000;
  const elapsed = Math.max(0, elapsedMs);
  const leftMs = Math.max(0, startMs - elapsed);
  return Math.ceil(leftMs / 1000);
}

export const FLIP_CLOCK_ALARM_SECONDS = 3;
export const FLIP_CLOCK_ALARM_INTERVAL_MS = 1000;
export const FLIP_CLOCK_ALARM_DURATION_MS =
  FLIP_CLOCK_ALARM_SECONDS * FLIP_CLOCK_ALARM_INTERVAL_MS;

export interface FlipClockAlarmState {
  /** Zero-based index of the current 1-second double-beep burst (0, 1, 2 while ringing). */
  burstIndex: number;
  /** True once the full 3-second alarm window has elapsed and the clock should auto-restart. */
  isComplete: boolean;
}

export function computeFlipClockAlarmState(
  alarmElapsedMs: number,
  durationMs: number = FLIP_CLOCK_ALARM_DURATION_MS,
  intervalMs: number = FLIP_CLOCK_ALARM_INTERVAL_MS
): FlipClockAlarmState {
  const safeElapsed = Math.max(0, alarmElapsedMs);
  const safeInterval = Math.max(1, intervalMs);
  const safeDuration = Math.max(safeInterval, durationMs);
  const isComplete = safeElapsed >= safeDuration;
  const maxBurst = Math.floor((safeDuration - 1) / safeInterval);
  const burstIndex = isComplete
    ? maxBurst + 1
    : Math.min(maxBurst, Math.floor(safeElapsed / safeInterval));
  return {
    burstIndex,
    isComplete,
  };
}

export interface DragOffset {
  x: number;
  y: number;
}

/**
 * Clamps a requested drag offset so the clock stays comfortably inside the viewport
 * relative to its un-translated anchor rect.
 */
export function clampFlipClockDragOffset(
  desired: DragOffset,
  anchorRect: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
  marginPx: number = 8
): DragOffset {
  const minX = marginPx - anchorRect.left;
  const maxX = Math.max(minX, viewport.width - marginPx - (anchorRect.left + anchorRect.width));
  const minY = marginPx - anchorRect.top;
  const maxY = Math.max(minY, viewport.height - marginPx - (anchorRect.top + anchorRect.height));
  return {
    x: Math.min(maxX, Math.max(minX, desired.x)),
    y: Math.min(maxY, Math.max(minY, desired.y)),
  };
}
