import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { ReviewAreaId } from '../../data/progressChecker';
import {
  clampFlipClockDragOffset,
  computeCountdownRemainingSeconds,
  computeFlipClockAlarmState,
  getProbsetFlipClockSeconds,
  splitFlipClockDigits,
  type DragOffset,
} from '../../data/flipClock';
import type { ProgressPalette } from './ProgressCharts';

/**
 * Plays two quick crisp beeps back-to-back (~140ms apart) for one 1-second alarm pulse.
 */
function playDoubleBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const offsets = [0, 0.15];
    offsets.forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore blocked or unavailable audio contexts
  }
}

function FlipDigitTile({
  value,
  finished,
  label,
}: {
  value: string;
  finished: boolean;
  label: string;
}) {
  const [display, setDisplay] = useState(value);
  const [previous, setPrevious] = useState(value);
  const [flipSeq, setFlipSeq] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);

  useEffect(() => {
    if (value !== display) {
      setPrevious(display);
      setDisplay(value);
      setFlipSeq((n) => n + 1);
      setIsFlipping(true);
    }
  }, [value, display]);

  useEffect(() => {
    if (!isFlipping) return;
    const timer = window.setTimeout(() => setIsFlipping(false), 370);
    return () => window.clearTimeout(timer);
  }, [isFlipping, flipSeq]);

  const tileTopBg = finished ? '#2a1215' : '#1b1b1f';
  const tileBottomBg = finished ? '#220e11' : '#131317';
  const digitColor = finished ? '#fecaca' : '#f4f4f5';
  const tileBorder = finished ? 'rgba(248, 113, 113, 0.55)' : 'rgba(255, 255, 255, 0.08)';

  return (
    <div
      aria-label={label}
      className="flip-clock-perspective relative w-[78px] h-[84px] sm:w-[106px] sm:h-[116px] rounded-xl sm:rounded-2xl overflow-hidden select-none shadow-md"
      style={{
        border: `1px solid ${tileBorder}`,
        backgroundColor: tileBottomBg,
      }}
    >
      {/* Static upper half (target value) */}
      <div
        className="absolute inset-x-0 top-0 h-1/2 overflow-hidden"
        style={{ backgroundColor: tileTopBg }}
      >
        <span
          className="flex h-[200%] w-full items-center justify-center font-mono tabular-nums text-[2.4rem] sm:text-[3.4rem] font-extrabold leading-none tracking-tight"
          style={{ color: digitColor }}
        >
          {display}
        </span>
      </div>

      {/* Static lower half (previous value while unfolding, current when settled) */}
      <div
        className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden"
        style={{ backgroundColor: tileBottomBg }}
      >
        <span
          className="flex h-[200%] w-full -translate-y-1/2 items-center justify-center font-mono tabular-nums text-[2.4rem] sm:text-[3.4rem] font-extrabold leading-none tracking-tight"
          style={{ color: digitColor }}
        >
          {isFlipping ? previous : display}
        </span>
      </div>

      {/* Animated falling upper flap (previous digit) */}
      {isFlipping && (
        <div
          key={`top-${flipSeq}`}
          className="flip-clock-flap-top absolute inset-x-0 top-0 h-1/2 overflow-hidden z-10"
          style={{ backgroundColor: tileTopBg }}
        >
          <span
            className="flex h-[200%] w-full items-center justify-center font-mono tabular-nums text-[2.4rem] sm:text-[3.4rem] font-extrabold leading-none tracking-tight"
            style={{ color: digitColor }}
          >
            {previous}
          </span>
        </div>
      )}

      {/* Animated unfolding lower flap (new digit) */}
      {isFlipping && (
        <div
          key={`bot-${flipSeq}`}
          className="flip-clock-flap-bottom absolute inset-x-0 bottom-0 h-1/2 overflow-hidden z-20"
          style={{ backgroundColor: tileBottomBg }}
        >
          <span
            className="flex h-[200%] w-full -translate-y-1/2 items-center justify-center font-mono tabular-nums text-[2.4rem] sm:text-[3.4rem] font-extrabold leading-none tracking-tight"
            style={{ color: digitColor }}
          >
            {display}
          </span>
        </div>
      )}

      {/* Split-flap mechanical center seam + hinge notches */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px z-30"
        style={{ backgroundColor: 'rgba(9, 9, 11, 0.9)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 w-[3px] sm:w-[4px] h-[8px] sm:h-[10px] rounded-r-sm z-30"
        style={{ backgroundColor: '#27272a' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[3px] sm:w-[4px] h-[8px] sm:h-[10px] rounded-l-sm z-30"
        style={{ backgroundColor: '#27272a' }}
      />
    </div>
  );
}

type TimerPhase = 'idle' | 'running' | 'alarm';

export function FlipClockTimer({
  area,
  palette,
}: {
  area: ReviewAreaId;
  palette: ProgressPalette;
}) {
  const presetSeconds = getProbsetFlipClockSeconds(area);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(presetSeconds);
  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [beepBursts, setBeepBursts] = useState<number>(0);

  const [dragOffset, setDragOffset] = useState<DragOffset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const clockRef = useRef<HTMLElement | null>(null);
  const dragOffsetRef = useRef<DragOffset>({ x: 0, y: 0 });
  dragOffsetRef.current = dragOffset;

  const startedAtMsRef = useRef<number>(0);
  const startRemainingRef = useRef<number>(presetSeconds);
  const remainingRef = useRef<number>(presetSeconds);
  remainingRef.current = remainingSeconds;

  useEffect(() => {
    setPhase('idle');
    setRemainingSeconds(presetSeconds);
    setBeepBursts(0);
    startRemainingRef.current = presetSeconds;
  }, [presetSeconds]);

  // Countdown phase
  useEffect(() => {
    if (phase !== 'running') return;
    startedAtMsRef.current = Date.now();
    startRemainingRef.current = remainingRef.current > 0 ? remainingRef.current : presetSeconds;

    const tick = () => {
      const next = computeCountdownRemainingSeconds(
        startRemainingRef.current,
        Date.now() - startedAtMsRef.current
      );
      setRemainingSeconds(next);
      if (next <= 0) {
        setPhase('alarm');
      }
    };

    const timer = window.setInterval(tick, 150);
    return () => window.clearInterval(timer);
  }, [phase, presetSeconds]);

  // 3-second double-beep alarm phase, then auto-restart back to running
  useEffect(() => {
    if (phase !== 'alarm') return;

    const alarmStartMs = Date.now();
    let lastBurst = 0;
    playDoubleBeep();
    setBeepBursts((c) => c + 1);

    const checkAlarm = () => {
      const state = computeFlipClockAlarmState(Date.now() - alarmStartMs);
      if (state.isComplete) {
        startRemainingRef.current = presetSeconds;
        setRemainingSeconds(presetSeconds);
        setPhase('running');
        return;
      }
      if (state.burstIndex > lastBurst) {
        lastBurst = state.burstIndex;
        playDoubleBeep();
        setBeepBursts((c) => c + 1);
      }
    };

    const timer = window.setInterval(checkAlarm, 80);
    return () => window.clearInterval(timer);
  }, [phase, presetSeconds]);

  // Pointer dragging anywhere on the clock body (outside buttons)
  const handlePointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;
    const el = clockRef.current;
    if (!el) return;

    e.preventDefault();
    const rect = el.getBoundingClientRect();
    const currentOffset = dragOffsetRef.current;
    const anchorRect = {
      left: rect.left - currentOffset.x,
      top: rect.top - currentOffset.y,
      width: rect.width,
      height: rect.height,
    };
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startOffsetX = currentOffset.x;
    const startOffsetY = currentOffset.y;

    setIsDragging(true);

    const handleMove = (ev: PointerEvent) => {
      const desired = {
        x: startOffsetX + (ev.clientX - startClientX),
        y: startOffsetY + (ev.clientY - startClientY),
      };
      const clamped = clampFlipClockDragOffset(desired, anchorRect, {
        width: window.innerWidth,
        height: window.innerHeight,
      });
      setDragOffset(clamped);
    };

    const handleEnd = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
  };

  const handleToggleRun = () => {
    if (phase === 'alarm') {
      setPhase('idle');
      return;
    }
    if (phase === 'running') {
      setPhase('idle');
      return;
    }
    if (remainingSeconds <= 0) {
      startRemainingRef.current = presetSeconds;
      setRemainingSeconds(presetSeconds);
    }
    setPhase('running');
  };

  const handleReset = () => {
    setPhase('idle');
    setBeepBursts(0);
    startRemainingRef.current = presetSeconds;
    setRemainingSeconds(presetSeconds);
  };

  const digits = splitFlipClockDigits(remainingSeconds);
  const isActive = phase === 'running' || phase === 'alarm';

  return (
    <aside
      ref={clockRef}
      aria-label={`${area} timer`}
      data-testid="probset-flip-clock"
      data-area={area}
      data-preset-seconds={presetSeconds}
      data-phase={phase}
      data-beep-bursts={beepBursts}
      data-drag-x={Math.round(dragOffset.x)}
      data-drag-y={Math.round(dragOffset.y)}
      onPointerDown={handlePointerDown}
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border p-4 sm:p-5 shadow-xl w-fit select-none"
      style={{
        backgroundColor: palette.card,
        borderColor: digits.isFinished ? 'rgba(239, 68, 68, 0.55)' : palette.border,
        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
        cursor: isDragging ? 'grabbing' : 'grab',
        touchAction: 'none',
        zIndex: isDragging ? 70 : 60,
        position: 'relative',
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
        <span
          className="font-mono text-[0.72rem] sm:text-xs font-bold tracking-widest uppercase"
          style={{ color: palette.muted }}
        >
          {area}
        </span>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3" aria-live="off">
        <FlipDigitTile value={digits.minutes} finished={digits.isFinished} label="Minutes" />
        <FlipDigitTile value={digits.seconds} finished={digits.isFinished} label="Seconds" />
      </div>

      <div className="flex items-center gap-2.5 mt-3 sm:mt-3.5">
        <button
          type="button"
          onClick={handleToggleRun}
          aria-label={isActive ? 'Pause timer' : 'Start timer'}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
          style={{
            backgroundColor: palette.accent,
            color: palette.accentText,
          }}
        >
          {isActive ? <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          <span>{isActive ? 'Pause' : digits.isFinished ? 'Restart' : 'Start'}</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset timer"
          title="Reset"
          className="inline-flex items-center justify-center p-2 rounded-lg border cursor-pointer transition-opacity hover:opacity-80 shrink-0"
          style={{
            borderColor: palette.border,
            backgroundColor: palette.subtle,
            color: palette.text,
          }}
        >
          <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>
    </aside>
  );
}
