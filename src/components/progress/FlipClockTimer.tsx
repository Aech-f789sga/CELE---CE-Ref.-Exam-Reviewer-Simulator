import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { ReviewAreaId } from '../../data/progressChecker';
import {
  computeCountdownRemainingSeconds,
  getProbsetFlipClockSeconds,
  splitFlipClockDigits,
} from '../../data/flipClock';
import type { ProgressPalette } from './ProgressCharts';

function playFinishChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.3);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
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
  const tileBorder = finished ? 'rgba(248, 113, 113, 0.48)' : 'rgba(255, 255, 255, 0.08)';

  return (
    <div
      aria-label={label}
      className="flip-clock-perspective relative w-[68px] h-[72px] sm:w-[74px] sm:h-[80px] rounded-xl overflow-hidden select-none shadow-md"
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
          className="flex h-[200%] w-full items-center justify-center font-mono tabular-nums text-[2rem] sm:text-[2.25rem] font-extrabold leading-none tracking-tight"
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
          className="flex h-[200%] w-full -translate-y-1/2 items-center justify-center font-mono tabular-nums text-[2rem] sm:text-[2.25rem] font-extrabold leading-none tracking-tight"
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
            className="flex h-[200%] w-full items-center justify-center font-mono tabular-nums text-[2rem] sm:text-[2.25rem] font-extrabold leading-none tracking-tight"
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
            className="flex h-[200%] w-full -translate-y-1/2 items-center justify-center font-mono tabular-nums text-[2rem] sm:text-[2.25rem] font-extrabold leading-none tracking-tight"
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
        className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[7px] rounded-r-sm z-30"
        style={{ backgroundColor: '#27272a' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-[7px] rounded-l-sm z-30"
        style={{ backgroundColor: '#27272a' }}
      />
    </div>
  );
}

export function FlipClockTimer({
  area,
  palette,
}: {
  area: ReviewAreaId;
  palette: ProgressPalette;
}) {
  const presetSeconds = getProbsetFlipClockSeconds(area);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(presetSeconds);
  const [running, setRunning] = useState(false);

  const startedAtMsRef = useRef<number>(0);
  const startRemainingRef = useRef<number>(presetSeconds);
  const chimePlayedRef = useRef<boolean>(false);

  useEffect(() => {
    setRunning(false);
    setRemainingSeconds(presetSeconds);
    startRemainingRef.current = presetSeconds;
    chimePlayedRef.current = false;
  }, [presetSeconds]);

  useEffect(() => {
    if (!running) return;
    startedAtMsRef.current = Date.now();
    startRemainingRef.current = remainingSeconds;

    const tick = () => {
      const next = computeCountdownRemainingSeconds(
        startRemainingRef.current,
        Date.now() - startedAtMsRef.current
      );
      setRemainingSeconds(next);
      if (next <= 0) {
        setRunning(false);
        if (!chimePlayedRef.current) {
          chimePlayedRef.current = true;
          playFinishChime();
        }
      }
    };

    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [running]);

  const handleToggleRun = () => {
    if (remainingSeconds <= 0) {
      chimePlayedRef.current = false;
      startRemainingRef.current = presetSeconds;
      setRemainingSeconds(presetSeconds);
      setRunning(true);
      return;
    }
    setRunning((prev) => !prev);
  };

  const handleReset = () => {
    setRunning(false);
    chimePlayedRef.current = false;
    startRemainingRef.current = presetSeconds;
    setRemainingSeconds(presetSeconds);
  };

  const digits = splitFlipClockDigits(remainingSeconds);

  return (
    <aside
      aria-label={`${area} timer`}
      data-testid="probset-flip-clock"
      data-area={area}
      data-preset-seconds={presetSeconds}
      className="rounded-2xl border p-3.5 shadow-xl w-fit"
      style={{
        backgroundColor: palette.card,
        borderColor: digits.isFinished ? 'rgba(239, 68, 68, 0.5)' : palette.border,
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className="font-mono text-[0.7rem] font-bold tracking-widest uppercase"
          style={{ color: palette.muted }}
        >
          {area}
        </span>
      </div>

      <div className="flex items-center gap-2" aria-live="off">
        <FlipDigitTile value={digits.minutes} finished={digits.isFinished} label="Minutes" />
        <FlipDigitTile value={digits.seconds} finished={digits.isFinished} label="Seconds" />
      </div>

      <div className="flex items-center gap-2 mt-2.5">
        <button
          type="button"
          onClick={handleToggleRun}
          aria-label={running ? 'Pause timer' : 'Start timer'}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap"
          style={{
            backgroundColor: palette.accent,
            color: palette.accentText,
          }}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{running ? 'Pause' : digits.isFinished ? 'Restart' : 'Start'}</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset timer"
          title="Reset"
          className="inline-flex items-center justify-center p-1.5 rounded-lg border cursor-pointer transition-opacity hover:opacity-80 shrink-0"
          style={{
            borderColor: palette.border,
            backgroundColor: palette.subtle,
            color: palette.text,
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
