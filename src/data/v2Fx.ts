import { AppThemeId } from '../types/theme';

export interface V2Fx {
  glass: boolean;
  blur: number;
  tilt: number;
  sheen: number;
  a: string;
  b: string;
  c: string;
  angle: number;
}

export interface FxPreset {
  id: string;
  name: string;
  hint: string;
  a: string;
  b: string;
  c: string;
  angle: number;
}

export const DEFAULT_FX: V2Fx = {
  glass: true,
  blur: 22,
  tilt: 3.5,
  sheen: 0.45,
  a: '#1e3a8a',
  b: '#0f172a',
  c: '#0e7490',
  angle: 135,
};

export const FX_PRESETS: FxPreset[] = [
  { id: 'aurora', name: 'Aurora', hint: 'Default deep blue-to-teal Fluent glass', a: '#1e3a8a', b: '#0f172a', c: '#0e7490', angle: 135 },
  { id: 'steel', name: 'Slate', hint: 'Cool architectural steel', a: '#334155', b: '#0f172a', c: '#1e293b', angle: 145 },
  { id: 'emerald', name: 'Jade', hint: 'Emerald structural highlight', a: '#065f46', b: '#0f172a', c: '#0284c7', angle: 125 },
  { id: 'amber', name: 'Amber', hint: 'Warm blueprint amber dusk', a: '#92400e', b: '#1e1b4b', c: '#0f172a', angle: 135 },
  { id: 'violet', name: 'Iris', hint: 'Indigo & cyan acrylic wash', a: '#4c1d95', b: '#0f172a', c: '#0369a1', angle: 130 },
];

const FX_KEY = 'ce_board_v2_fx_v1';

export function isFluentTheme(id: AppThemeId | string): boolean {
  return id === 'fluent_dark' || id === 'fluent_light';
}

export function applyV2Fx(fx: V2Fx): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--f-fx-blur', fx.glass ? `${Math.round(fx.blur)}px` : '0px');
  root.style.setProperty('--f-fx-tilt', fx.glass ? `${fx.tilt}` : '0');
  root.style.setProperty('--f-fx-sheen', fx.glass ? `${fx.sheen}` : '0');
  root.style.setProperty(
    '--f-fx-gradient',
    `linear-gradient(${fx.angle}deg, ${fx.a}, ${fx.b} 55%, ${fx.c})`
  );
  root.style.setProperty('--f-fx-a', fx.a);
  root.style.setProperty('--f-fx-b', fx.b);
  root.style.setProperty('--f-fx-c', fx.c);
  root.style.setProperty('--f-fx-angle', `${fx.angle}deg`);
  root.dataset.fluentGlass = fx.glass ? 'true' : 'false';
}

export function loadV2Fx(): V2Fx {
  try {
    const raw = localStorage.getItem(FX_KEY);
    if (!raw) {
      applyV2Fx(DEFAULT_FX);
      return { ...DEFAULT_FX };
    }
    const parsed = JSON.parse(raw) as Partial<V2Fx>;
    const merged: V2Fx = {
      ...DEFAULT_FX,
      ...parsed,
    };
    applyV2Fx(merged);
    return merged;
  } catch {
    applyV2Fx(DEFAULT_FX);
    return { ...DEFAULT_FX };
  }
}

export function saveV2Fx(fx: V2Fx): void {
  applyV2Fx(fx);
  try {
    localStorage.setItem(FX_KEY, JSON.stringify(fx));
  } catch {
    // ignore storage errors
  }
}
