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
