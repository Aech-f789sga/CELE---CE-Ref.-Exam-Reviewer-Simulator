import {
  getMinecraftModConfig,
  resolveMinecraftModAssetUrl,
  type MinecraftModVariant,
} from '../data/minecraftMod';

export type MinecraftAudioSettings = {
  music: boolean;
  sfx: boolean;
  hover: boolean;
  typing: boolean;
  volume: number;
};

const STORAGE_KEY = 'ce_minecraft_audio';

export const DEFAULT_MINECRAFT_AUDIO: MinecraftAudioSettings = {
  music: true,
  sfx: true,
  hover: true,
  typing: true,
  volume: 0.42,
};

export function loadMinecraftAudioSettings(): MinecraftAudioSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MINECRAFT_AUDIO };
    const parsed = JSON.parse(raw);
    return {
      music: typeof parsed.music === 'boolean' ? parsed.music : DEFAULT_MINECRAFT_AUDIO.music,
      sfx: typeof parsed.sfx === 'boolean' ? parsed.sfx : DEFAULT_MINECRAFT_AUDIO.sfx,
      hover: typeof parsed.hover === 'boolean' ? parsed.hover : DEFAULT_MINECRAFT_AUDIO.hover,
      typing: typeof parsed.typing === 'boolean' ? parsed.typing : DEFAULT_MINECRAFT_AUDIO.typing,
      volume:
        typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
          ? parsed.volume
          : DEFAULT_MINECRAFT_AUDIO.volume,
    };
  } catch {
    return { ...DEFAULT_MINECRAFT_AUDIO };
  }
}

type Listener = (s: MinecraftAudioSettings) => void;

const OVERWORLD_CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0],  // G6
];

const FIREPLACE_CHORDS = [
  [174.61, 261.63, 329.63, 440.0], // Fmaj7
  [146.83, 220.0, 293.66, 349.23], // Dm7
  [196.0, 293.66, 349.23, 440.0],  // G9sus4
  [130.81, 196.0, 261.63, 329.63], // Cmaj7
];

class MinecraftAudioEngine {
  settings: MinecraftAudioSettings = { ...DEFAULT_MINECRAFT_AUDIO };
  unlocked = false;
  blocked = false;
  hasModMusic = false;
  hasModSfx = false;
  variant: MinecraftModVariant = 'minecraft';
  modName = getMinecraftModConfig('minecraft').manifest.name;

  private listeners = new Set<Listener>();
  private modMusicEls: HTMLAudioElement[] = [];
  private sfxPool = new Map<string, HTMLAudioElement[]>();
  private sfxIndex = new Map<string, number>();
  private lastHoverAt = 0;
  private lastKeyAt = 0;
  private initialized = false;
  private loadedVariant: MinecraftModVariant | null = null;
  private active = false;

  // Web Audio fallback / procedural ambient synthesizer
  private ctx: AudioContext | null = null;
  private synthTimer: number | null = null;
  private chordIndex = 0;

  init() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.settings = loadMinecraftAudioSettings();
    this.loadStaticRepoMod(this.variant);
  }

  setVariant(nextVariant: MinecraftModVariant) {
    if (this.variant === nextVariant && this.loadedVariant === nextVariant) return;
    const wasActive = this.active;
    this.pauseMusic();
    this.variant = nextVariant;
    if (typeof window !== 'undefined') {
      this.init();
      this.loadStaticRepoMod(nextVariant);
      if (wasActive && this.settings.music && this.unlocked) {
        this.playMusic();
      }
    } else {
      this.modName = getMinecraftModConfig(nextVariant).manifest.name;
    }
  }

  private loadStaticRepoMod(targetVariant: MinecraftModVariant) {
    this.modMusicEls.forEach((el) => {
      el.pause();
      el.src = '';
    });
    this.modMusicEls = [];
    this.sfxPool.clear();
    this.sfxIndex.clear();
    this.loadedVariant = targetVariant;

    const { manifest } = getMinecraftModConfig(targetVariant);
    this.modName = manifest.name;

    const tracks = manifest.backgroundMusic.flatMap((m) => m.tracks);
    for (const relPath of tracks) {
      const url = resolveMinecraftModAssetUrl(targetVariant, relPath);
      if (!url) continue;
      const el = new Audio(url);
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.musicVolume;
      this.modMusicEls.push(el);
    }
    this.hasModMusic = this.modMusicEls.length > 0;

    const addPool = (key: string, paths: string[], maxCopies = 2) => {
      const els: HTMLAudioElement[] = [];
      for (const p of paths.slice(0, 8)) {
        const url = resolveMinecraftModAssetUrl(targetVariant, p);
        if (!url) continue;
        const copies = paths.length > 1 ? 1 : maxCopies;
        for (let i = 0; i < copies; i++) {
          const el = new Audio(url);
          el.preload = 'auto';
          el.volume = this.sfxVolume;
          els.push(el);
        }
      }
      if (els.length > 0) this.sfxPool.set(key, els);
    };

    const bs = manifest.browserSounds;
    const ks = manifest.keyboardSounds;
    addPool('hover', bs.hover, 2);
    addPool('click', bs.click, 2);
    addPool('toggleOn', bs.toggleOn.length ? bs.toggleOn : bs.switchToggle, 2);
    addPool('toggleOff', bs.toggleOff.length ? bs.toggleOff : bs.switchToggle, 2);
    addPool('tab', bs.tabInsert.length ? bs.tabInsert : bs.click, 2);
    addPool('close', bs.tabClose.length ? bs.tabClose : bs.click, 2);
    addPool('backspace', ks.backspace, 2);
    addPool('enter', ks.enter.length ? ks.enter : ks.space, 2);
    addPool('keys', ks.letter, 2);

    this.hasModSfx = this.sfxPool.size > 0;
    this.emit();
  }

  private get musicVolume() {
    return Math.min(1, this.settings.volume * 0.65);
  }

  private get sfxVolume() {
    return Math.min(1, this.settings.volume * 0.85);
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn({ ...this.settings }));
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  private update(patch: Partial<MinecraftAudioSettings>) {
    this.settings = { ...this.settings, ...patch };
    this.modMusicEls.forEach((el) => (el.volume = this.musicVolume));
    this.sfxPool.forEach((pool) => pool.forEach((el) => (el.volume = this.sfxVolume)));
    this.persist();
    this.emit();

    if ('music' in patch) {
      if (this.settings.music && this.active) this.playMusic();
      else this.pauseMusic();
    }
    if ('sfx' in patch && patch.sfx) {
      this.playSlot('toggleOn');
    } else if ('sfx' in patch && !patch.sfx) {
      this.playSlot('toggleOff', true);
    }
  }

  setMusic(on: boolean) {
    if (on) this.playSlot('toggleOn');
    this.update({ music: on });
  }

  setSfx(on: boolean) {
    this.update({ sfx: on });
  }

  setHover(on: boolean) {
    this.update({ hover: on });
    if (on) this.playSlot('toggleOn');
  }

  setTyping(on: boolean) {
    this.update({ typing: on });
    if (on) this.playSlot('toggleOn');
  }

  setVolume(v: number) {
    this.update({ volume: Math.max(0, Math.min(1, v)) });
  }

  setActive(active: boolean) {
    this.active = active;
    if (!active) {
      this.stopAll();
    }
  }

  unlock() {
    this.init();
    this.unlocked = true;
    this.blocked = false;
    if (this.active && this.settings.music) {
      this.playMusic();
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        this.ctx = new Ctor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playSynthNote(freq: number, duration = 1.6, gainLevel = 0.045, type: OscillatorType = 'triangle') {
    const ctx = this.ensureAudioContext();
    if (!ctx || this.settings.volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = Math.max(0.001, gainLevel * this.musicVolume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private startAmbientSynth() {
    if (this.synthTimer !== null || typeof window === 'undefined') return;
    const playStep = () => {
      if (!this.active || !this.settings.music) return;
      const chords = this.variant === 'minecraft_fireplace' ? FIREPLACE_CHORDS : OVERWORLD_CHORDS;
      const chord = chords[this.chordIndex % chords.length];
      this.chordIndex++;
      chord.forEach((freq, idx) => {
        window.setTimeout(() => {
          if (!this.active || !this.settings.music) return;
          this.playSynthNote(freq, 2.6, 0.032, idx === 0 ? 'sine' : 'triangle');
        }, idx * 420);
      });
    };
    playStep();
    this.synthTimer = window.setInterval(playStep, 4800);
  }

  private stopAmbientSynth() {
    if (this.synthTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private playMusic() {
    this.init();
    if (this.modMusicEls.length > 0) {
      this.stopAmbientSynth();
      this.modMusicEls.forEach((el) => {
        el.volume = this.musicVolume;
        const p = el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            this.blocked = true;
            this.emit();
          });
        }
      });
    } else {
      const ctx = this.ensureAudioContext();
      if (ctx && ctx.state === 'suspended') {
        this.blocked = true;
        this.emit();
      } else {
        this.blocked = false;
      }
      this.startAmbientSynth();
    }
  }

  private pauseMusic() {
    this.modMusicEls.forEach((el) => el.pause());
    this.stopAmbientSynth();
  }

  private playSynthClick(pitch: number, duration = 0.045, gainPeak = 0.07) {
    const ctx = this.ensureAudioContext();
    if (!ctx || this.settings.volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(80, pitch * 0.58), now + duration);

    const vol = Math.max(0.001, gainPeak * this.sfxVolume);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playSlot(name: string, force = false) {
    if (!this.settings.sfx && !force) return;
    const pool = this.sfxPool.get(name);
    if (pool && pool.length > 0) {
      const idx = (this.sfxIndex.get(name) ?? 0) % pool.length;
      this.sfxIndex.set(name, idx + 1);
      const el = pool[idx];
      el.volume = this.sfxVolume;
      try {
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      } catch {
        // fallback below
      }
    }

    switch (name) {
      case 'hover':
        this.playSynthClick(620, 0.025, 0.025);
        break;
      case 'click':
        this.playSynthClick(460, 0.045, 0.06);
        break;
      case 'tab':
        this.playSynthClick(740, 0.06, 0.05);
        break;
      case 'close':
        this.playSynthClick(340, 0.05, 0.05);
        break;
      case 'toggleOn':
        this.playSynthClick(820, 0.05, 0.055);
        break;
      case 'toggleOff':
        this.playSynthClick(390, 0.05, 0.045);
        break;
      case 'backspace':
        this.playSynthClick(260, 0.04, 0.05);
        break;
      case 'enter':
        this.playSynthClick(560, 0.05, 0.06);
        break;
      default:
        this.playSynthClick(420 + Math.random() * 140, 0.032, 0.04);
        break;
    }
  }

  hover() {
    if (!this.settings.sfx || !this.settings.hover) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 95) return;
    this.lastHoverAt = now;
    this.playSlot('hover');
  }

  click() {
    this.playSlot('click');
  }

  tab() {
    this.playSlot('tab');
  }

  closeTab() {
    this.playSlot('close');
  }

  key(key: string) {
    if (!this.settings.sfx || !this.settings.typing) return;
    const now = performance.now();
    if (now - this.lastKeyAt < 30) return;
    this.lastKeyAt = now;
    if (key === 'Backspace') return this.playSlot('backspace');
    if (key === 'Enter' || key === ' ') return this.playSlot('enter');
    this.playSlot('keys');
  }

  stopAll() {
    this.pauseMusic();
  }

  get isPlayingMusic() {
    if (this.modMusicEls.length > 0) {
      return this.modMusicEls.some((el) => !el.paused);
    }
    return this.synthTimer !== null;
  }
}

export const minecraftAudio = new MinecraftAudioEngine();
