/**
 * Pure parsers & classifiers for Opera GX theme mods stored in Google Drive (`q` folder).
 * Handles manifest.json (schema_version 1 & 2), HSL palette extraction, CSS font/color hints,
 * CRX/ZIP binary extraction, and one-at-a-time mod prioritization (skipping Cyberpunk & existing themes).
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

export type ModDiscoveryStatus = 'priority_target' | 'skipped_existing' | 'queued_later';

export interface ClassifiedDriveMod {
  status: ModDiscoveryStatus;
  reason: string;
}

const EXISTING_THEME_TOKENS = [
  'cyberpunk',
  'cyberdeck',
  '2077',
  'underwave',
  'aelmefcddnelhophneodelaokjogeemi',
  'submerged',
  'particle',
  'matilda',
  'terrarium',
  'aurora',
  'fluent',
  'engineering slate',
  'cobalt blueprint',
  'architectural paper',
  'vellum',
];

/**
 * Classifies a candidate mod folder/archive inside the user's Google Drive `q` folder.
 * Skips Cyberpunk and any already-implemented theme; prioritizes Minecraft first.
 */
export function classifyDriveModEntry(entryName: string): ClassifiedDriveMod {
  const norm = entryName.trim().toLowerCase();
  if (!norm) {
    return { status: 'queued_later', reason: 'Empty entry name' };
  }

  for (const token of EXISTING_THEME_TOKENS) {
    if (norm.includes(token)) {
      return {
        status: 'skipped_existing',
        reason: `Already present on the website (${token})`,
      };
    }
  }

  if (norm.includes('minecraft')) {
    return {
      status: 'priority_target',
      reason: 'Prioritized first (Minecraft Opera GX mod)',
    };
  }

  return {
    status: 'queued_later',
    reason: 'Queued for future one-theme-at-a-time rollout',
  };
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

  // Theme colors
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

  // Wallpaper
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

  // Background music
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

  // Browser sounds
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

  // Keyboard sounds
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

  // Cursors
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

  // Page styles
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

  // Shaders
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

/**
 * Finds the start offset of a ZIP archive inside raw bytes (handles CRX2/CRX3 headers too).
 */
export function findZipStartOffset(bytes: Uint8Array): number {
  if (bytes.length < 4) return -1;
  // Standard ZIP local file header signature: PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return 0;
  }
  // CRX header ("Cr24")
  if (bytes[0] === 0x43 && bytes[1] === 0x72 && bytes[2] === 0x32 && bytes[3] === 0x34) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const version = view.getUint32(4, true);
    if (version === 2 && bytes.length >= 16) {
      const pubLen = view.getUint32(8, true);
      const sigLen = view.getUint32(12, true);
      const off = 16 + pubLen + sigLen;
      if (off < bytes.length) return off;
    } else if (version === 3 && bytes.length >= 12) {
      const headerSize = view.getUint32(8, true);
      const off = 12 + headerSize;
      if (off < bytes.length) return off;
    }
  }
  // Fallback scan for PK\x03\x04
  for (let i = 0; i <= bytes.length - 4; i++) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) {
      return i;
    }
  }
  return -1;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw');
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    const stream = new Blob([copy]).stream().pipeThrough(ds);
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }
  // Node.js fallback for unit testing if DecompressionStream is unavailable
  const { inflateRawSync } = await import('node:zlib');
  return new Uint8Array(inflateRawSync(compressed));
}

/**
 * Pure browser + Node ZIP/CRX archive extractor using End-Of-Central-Directory records.
 */
export async function unzipBrowserArchive(rawBuffer: ArrayBuffer | Uint8Array): Promise<Map<string, Uint8Array>> {
  const fullBytes = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
  const zipOffset = findZipStartOffset(fullBytes);
  if (zipOffset < 0) {
    throw new Error('Archive does not contain a valid ZIP/CRX payload.');
  }

  const bytes = zipOffset === 0 ? fullBytes : fullBytes.subarray(zipOffset);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Locate End of Central Directory (PK\x05\x06) searching backwards from end
  let eocdOffset = -1;
  const minOff = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOff; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('ZIP End-of-Central-Directory signature not found.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const files = new Map<string, Uint8Array>();

  let ptr = cdOffset;
  for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i++) {
    // Central directory header: PK\x01\x02
    if (
      bytes[ptr] !== 0x50 ||
      bytes[ptr + 1] !== 0x4b ||
      bytes[ptr + 2] !== 0x01 ||
      bytes[ptr + 3] !== 0x02
    ) {
      break;
    }

    const compressionMethod = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const fileNameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const nameBytes = bytes.subarray(ptr + 46, ptr + 46 + fileNameLen);
    const fileName = decoder.decode(nameBytes).replace(/\\/g, '/').replace(/^\/+/, '');
    ptr += 46 + fileNameLen + extraLen + commentLen;

    if (!fileName || fileName.endsWith('/')) continue;
    if (localHeaderOffset + 30 > bytes.length) continue;

    const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) continue;

    const slice = bytes.subarray(dataStart, dataEnd);
    if (compressionMethod === 0) {
      files.set(fileName, new Uint8Array(slice));
    } else if (compressionMethod === 8) {
      files.set(fileName, await inflateRawBytes(slice));
    }
  }

  return files;
}
