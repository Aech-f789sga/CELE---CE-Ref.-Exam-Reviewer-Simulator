let sharedCtx: AudioContext | null = null;
const SOUND_PREF_KEY = 'ce_board_gx_sound_enabled';

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => undefined);
  }
  return sharedCtx;
}

export function isGxSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setGxSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

export type GxSoundName =
  | 'click'
  | 'flip'
  | 'correct'
  | 'wrong'
  | 'complete'
  | 'hover'
  | 'tick'
  | 'success';

export function playGxSound(type: GxSoundName = 'click'): void {
  if (!isGxSoundEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const playTone = (
      freq: number,
      startOffset: number,
      duration: number,
      wave: OscillatorType = 'sine',
      gainVal = 0.06
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    switch (type) {
      case 'correct':
      case 'success':
        playTone(523.25, 0, 0.1, 'triangle', 0.07);
        playTone(659.25, 0.07, 0.14, 'triangle', 0.07);
        break;
      case 'wrong':
        playTone(220, 0, 0.12, 'sawtooth', 0.04);
        playTone(174.61, 0.09, 0.16, 'sawtooth', 0.035);
        break;
      case 'complete':
        playTone(523.25, 0, 0.1, 'triangle', 0.07);
        playTone(659.25, 0.08, 0.1, 'triangle', 0.07);
        playTone(783.99, 0.16, 0.2, 'triangle', 0.08);
        break;
      case 'flip':
        playTone(380, 0, 0.06, 'sine', 0.04);
        break;
      case 'hover':
        playTone(480, 0, 0.03, 'sine', 0.02);
        break;
      case 'tick':
        playTone(620, 0, 0.035, 'square', 0.025);
        break;
      case 'click':
      default:
        playTone(440, 0, 0.045, 'sine', 0.035);
        break;
    }
  } catch {
    // ignore WebAudio failures
  }
}
