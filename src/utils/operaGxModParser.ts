/**
 * Pure parsers & helpers for repo-bundled Opera GX theme mods
 * (e.g. public/XThemes/Minecraft/1.0_0/manifest.json).
 */

export interface OperaGxHsl {
  h: number;
  s: number;
  l: number;
}

export interface ParsedOperaGxWallpaper {
  image?: string;
  imageMobile?: string;
  firstFrame?: string;
  textColor?: string;
  textShadow?: string;
  vignetteStrength?: number;
}

export interface ParsedOperaGxManifest {
  name: string;
  description: string;
  author: string;
  version: string;
  iconPath?: string;
  themeColors: {
    dark?: {
      accentHex: string;
      secondaryHex: string;
      rawAccent: OperaGxHsl;
      rawSecondary: OperaGxHsl;
    };
    light?: {
      accentHex: string;
      secondaryHex: string;
      rawAccent: OperaGxHsl;
      rawSecondary: OperaGxHsl;
    };
  };
  wallpaper: {
    dark?: ParsedOperaGxWallpaper;
    light?: ParsedOperaGxWallpaper;
  };
  backgroundMusic: Array<{
    name: string;
    tracks: string[];
  }>;
  browserSounds: {
    hover: string[];
    click: string[];
    toggleOn: string[];
    toggleOff: string[];
    switchToggle: string[];
    tabInsert: string[];
    tabClose: string[];
  };
  keyboardSounds: {
    letter: string[];
    backspace: string[];
    enter: string[];
    space: string[];
  };
  cursors: Array<{
    name: string;
    preview?: string;
    items: Array<{ type: string; path: string }>;
  }>;
  pageStyles: Array<{
    name: string;
    css: string[];
    matches: string[];
  }>;
  shaders: Array<{
    name: string;
    path: string;
  }>;
  allAssetPaths: string[];
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, Number(s))) / 100;
  const lig = Math.max(0, Math.min(100, Number(l))) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function normalizePath(p: unknown, basePrefix = ''): string | undefined {
  if (typeof p !== 'string' || !p.trim()) return undefined;
  const cleaned = p.replace(/^\.\//, '').replace(/^\/+/, '').trim();
  if (!basePrefix) return cleaned;
  const prefix = basePrefix.replace(/\/+$/, '');
  return `${prefix}/${cleaned}`;
}

function normalizeList(val: unknown, basePrefix = ''): string[] {
  if (!Array.isArray(val)) return [];
  const out: string[] = [];
  for (const item of val) {
    const n = normalizePath(item, basePrefix);
    if (n) out.push(n);
  }
  return out;
}

function parseHslBlock(obj: unknown): OperaGxHsl | null {
  if (!obj || typeof obj !== 'object') return null;
  const rec = obj as Record<string, unknown>;
  if (
    typeof rec.h === 'number' &&
    typeof rec.s === 'number' &&
    typeof rec.l === 'number'
  ) {
    return { h: rec.h, s: rec.s, l: rec.l };
  }
  return null;
}

export function resolveModAssetUrl(themeRoot: string, relPath?: string): string | undefined {
  if (!relPath) return undefined;
  const cleanRoot = themeRoot.replace(/\/+$/, '');
  const cleanPath = relPath.replace(/^\.\//, '').replace(/^\/+/, '');
  if (!cleanPath) return undefined;
  const encodedSegments = cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${cleanRoot}/${encodedSegments}`;
}

export function parseOperaGxManifest(
  raw: Record<string, unknown>,
  basePrefix = ''
): ParsedOperaGxManifest {
  const mod = (raw.mod as Record<string, unknown> | undefined) ?? {};
  const payload = (mod.payload as Record<string, unknown> | undefined) ?? {};
  const icons = (raw.icons as Record<string, unknown> | undefined) ?? {};
  const dev = (raw.developer as Record<string, unknown> | undefined) ?? {};

  const iconRaw = icons['512'] || icons['256'] || icons['128'] || icons['64'] || Object.values(icons)[0];
  const iconPath = normalizePath(iconRaw, basePrefix);

  const assetSet = new Set<string>();
  const trackAsset = (p?: string) => {
    if (p) assetSet.add(p);
    return p;
  };
  trackAsset(iconPath);

  const themeArr = Array.isArray(payload.theme) ? (payload.theme as Array<Record<string, unknown>>) : [];
  const firstTheme = themeArr[0] ?? {};
  const themeColors: ParsedOperaGxManifest['themeColors'] = {};

  for (const mode of ['dark', 'light'] as const) {
    const modeObj = firstTheme[mode] as Record<string, unknown> | undefined;
    if (!modeObj) continue;
    const rawAccent = parseHslBlock(modeObj.gx_accent);
    const rawSecondary = parseHslBlock(modeObj.gx_secondary_base);
    if (rawAccent && rawSecondary) {
      themeColors[mode] = {
        accentHex: hslToHex(rawAccent.h, rawAccent.s, rawAccent.l),
        secondaryHex: hslToHex(rawSecondary.h, rawSecondary.s, rawSecondary.l),
        rawAccent,
        rawSecondary,
      };
    }
  }

  const wpArr = Array.isArray(payload.wallpaper)
    ? (payload.wallpaper as Array<Record<string, unknown>>)
    : [];
  const firstWp = wpArr[0] ?? {};
  const wallpaper: ParsedOperaGxManifest['wallpaper'] = {};

  for (const mode of ['dark', 'light'] as const) {
    const wpObj = firstWp[mode] as Record<string, unknown> | undefined;
    if (!wpObj) continue;
    const ui = (wpObj.ui_settings as Record<string, unknown> | undefined) ?? {};
    wallpaper[mode] = {
      image: trackAsset(normalizePath(wpObj.image, basePrefix)),
      imageMobile: trackAsset(normalizePath(wpObj.image_mobile, basePrefix)),
      firstFrame: trackAsset(normalizePath(wpObj.first_frame, basePrefix)),
      textColor: typeof wpObj.text_color === 'string' ? wpObj.text_color : undefined,
      textShadow: typeof wpObj.text_shadow === 'string' ? wpObj.text_shadow : undefined,
      vignetteStrength:
        typeof ui.vignette_strength === 'number' ? ui.vignette_strength : undefined,
    };
  }

  const bgMusicArr = Array.isArray(payload.background_music)
    ? (payload.background_music as Array<Record<string, unknown>>)
    : [];
  const backgroundMusic = bgMusicArr.map((item) => {
    const tracks = normalizeList(item.tracks, basePrefix);
    tracks.forEach(trackAsset);
    return {
      name: typeof item.name === 'string' ? item.name : 'Theme Music',
      tracks,
    };
  });

  const bsArr = Array.isArray(payload.browser_sounds)
    ? (payload.browser_sounds as Array<Record<string, unknown>>)
    : [];
  const bsSounds = (bsArr[0]?.sounds as Record<string, unknown> | undefined) ?? {};
  const takeBrowserSound = (...keys: string[]) => {
    const out: string[] = [];
    for (const k of keys) {
      for (const p of normalizeList(bsSounds[k], basePrefix)) {
        trackAsset(p);
        out.push(p);
      }
    }
    return out;
  };
  const browserSounds = {
    hover: takeBrowserSound('HOVER', 'HOVER_UP'),
    click: takeBrowserSound('CLICK'),
    toggleOn: takeBrowserSound('FEATURE_SWITCH_ON', 'LIMITER_ON', 'SWITCH_TOGGLE'),
    toggleOff: takeBrowserSound('FEATURE_SWITCH_OFF', 'LIMITER_OFF'),
    switchToggle: takeBrowserSound('SWITCH_TOGGLE'),
    tabInsert: takeBrowserSound('TAB_INSERT'),
    tabClose: takeBrowserSound('TAB_CLOSE'),
  };

  const kbArr = Array.isArray(payload.keyboard_sounds)
    ? (payload.keyboard_sounds as Array<Record<string, unknown>>)
    : [];
  const kbSounds = (kbArr[0]?.sounds as Record<string, unknown> | undefined) ?? {};
  const takeKbSound = (...keys: string[]) => {
    const out: string[] = [];
    for (const k of keys) {
      for (const p of normalizeList(kbSounds[k], basePrefix)) {
        trackAsset(p);
        out.push(p);
      }
    }
    return out;
  };
  const keyboardSounds = {
    letter: takeKbSound('TYPING_LETTER'),
    backspace: takeKbSound('TYPING_BACKSPACE'),
    enter: takeKbSound('TYPING_ENTER'),
    space: takeKbSound('TYPING_SPACE'),
  };

  const cursorsArr = Array.isArray(payload.cursors)
    ? (payload.cursors as Array<Record<string, unknown>>)
    : [];
  const cursors = cursorsArr.map((c) => {
    const preview = trackAsset(normalizePath(c.preview, basePrefix));
    const items = Array.isArray(c.items)
      ? (c.items as Array<Record<string, unknown>>)
          .map((it) => ({
            type: typeof it.type === 'string' ? it.type : '',
            path: trackAsset(normalizePath(it.path, basePrefix)) || '',
          }))
          .filter((it) => it.path.length > 0)
      : [];
    return {
      name: typeof c.name === 'string' ? c.name : 'Cursor',
      preview,
      items,
    };
  });

  const psArr = Array.isArray(payload.page_styles)
    ? (payload.page_styles as Array<Record<string, unknown>>)
    : [];
  const pageStyles = psArr.map((p) => {
    const css = normalizeList(p.css, basePrefix);
    css.forEach(trackAsset);
    return {
      name: typeof p.name === 'string' ? p.name : 'Page Style',
      css,
      matches: Array.isArray(p.matches)
        ? p.matches.filter((m): m is string => typeof m === 'string')
        : [],
    };
  });

  const shadersArr = Array.isArray(payload.shaders)
    ? (payload.shaders as Array<Record<string, unknown>>)
    : [];
  const shaders = shadersArr
    .map((s) => {
      const path = trackAsset(normalizePath(s.path, basePrefix)) || '';
      return {
        name: typeof s.name === 'string' ? s.name : 'Shader',
        path,
      };
    })
    .filter((s) => s.path.length > 0);

  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Minecraft GX',
    description: typeof raw.description === 'string' ? raw.description : '',
    author:
      (typeof raw.author === 'string' && raw.author) ||
      (typeof dev.name === 'string' && dev.name) ||
      'Opera GX Mod',
    version: typeof raw.version === 'string' ? raw.version : '1.0',
    iconPath,
    themeColors,
    wallpaper,
    backgroundMusic,
    browserSounds,
    keyboardSounds,
    cursors,
    pageStyles,
    shaders,
    allAssetPaths: Array.from(assetSet),
  };
}

export interface CssThemeHints {
  fontFamilies: string[];
  fontUrls: string[];
  hexColors: string[];
}

export function extractCssThemeHints(cssText: string): CssThemeHints {
  const fontFamilies = new Set<string>();
  const fontUrls = new Set<string>();
  const hexColors = new Set<string>();

  const ffMatches = cssText.matchAll(/font-family\s*:\s*(['"]?)([^;'"}\n]+)\1/gi);
  for (const m of ffMatches) {
    const val = m[2]?.trim();
    if (val && !val.includes('inherit') && !val.includes('sans-serif')) {
      fontFamilies.add(val);
    }
  }

  const urlMatches = cssText.matchAll(/url\((['"]?)([^)'"\s]+\.(?:ttf|otf|woff2?|svg))\1\)/gi);
  for (const m of urlMatches) {
    const val = m[2]?.replace(/^\.\//, '').trim();
    if (val) fontUrls.add(val);
  }

  const colorMatches = cssText.matchAll(/#[0-9a-fA-F]{6}\b/g);
  for (const m of colorMatches) {
    hexColors.add(m[0].toLowerCase());
  }

  return {
    fontFamilies: Array.from(fontFamilies),
    fontUrls: Array.from(fontUrls),
    hexColors: Array.from(hexColors),
  };
}
