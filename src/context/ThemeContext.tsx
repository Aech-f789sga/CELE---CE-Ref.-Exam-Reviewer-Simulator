import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  AppThemeId,
  FontFamilyId,
  FontSizeId,
  ThemeConfig,
  THEME_CONFIGS,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
} from '../types/theme';
import { GX_MOD_UPDATED_EVENT, loadCachedGxMod, resolveCachedModAsset } from '../services/gxModCache';

interface ThemeContextType {
  themeId: AppThemeId;
  fontId: FontFamilyId;
  fontSizeId: FontSizeId;
  fontScale: number;
  isHighContrastFigures: boolean;
  textOutlineMode: boolean; // Enables crisp contrast edge outline on problem text & headings
  themeConfig: ThemeConfig;
  setThemeId: (id: AppThemeId) => void;
  setFontId: (id: FontFamilyId) => void;
  setFontSizeId: (id: FontSizeId) => void;
  setFontScale: (scale: number | ((prev: number) => number)) => void;
  increaseFontScale: () => void;
  decreaseFontScale: () => void;
  resetFontScale: () => void;
  setIsHighContrastFigures: (val: boolean) => void;
  setTextOutlineMode: (val: boolean) => void;
  resetToDefaults: () => void;
}

const STORAGE_KEY_THEME = 'ce_board_theme_id';
const STORAGE_KEY_FONT = 'ce_board_font_id';
const STORAGE_KEY_FONT_SIZE = 'ce_board_font_size_id';
const STORAGE_KEY_FONT_SCALE = 'ce_board_font_scale';

/**
 * One-off move onto Vellum Drafting Sheet.
 *
 * Everyone lands on the new default once, whatever they had saved. The product's
 * look changed; nobody's choice was wrong. The flag is the whole point: a user
 * who then picks another theme must keep it, so this can never run twice. It is
 * deliberately a separate key from the theme id, because clearing the id is what
 * performs the reset.
 */
const THEME_MIGRATION_KEY = 'ce_board_theme_migrated_vellum';

function migrateToVellumOnce(): void {
  try {
    if (localStorage.getItem(THEME_MIGRATION_KEY)) return;
    localStorage.removeItem(STORAGE_KEY_THEME);
    // The remembered page colour belongs to the theme being cleared; leaving it
    // would paint the old background for one frame on the next load.
    localStorage.removeItem('ce_board_theme_bg');
    localStorage.setItem(THEME_MIGRATION_KEY, '1');
  } catch {
    // Private mode or a blocked quota: the default still applies for this
    // session, and the migration retries on the next load.
  }
}

const STORAGE_KEY_FIGURE_CONTRAST = 'ce_board_fig_contrast';
const STORAGE_KEY_TEXT_OUTLINE = 'ce_board_text_outline';

// Runs once per load, before the provider reads the saved id.
migrateToVellumOnce();

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * The theme a fresh install starts on, and where "reset to defaults" returns.
 * Defined once so the two cannot drift apart.
 */
export const DEFAULT_THEME_ID: AppThemeId = 'warm_paper';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeId, setThemeIdState] = useState<AppThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_THEME) as AppThemeId;
    return saved && THEME_CONFIGS[saved] ? saved : DEFAULT_THEME_ID;
  });

  const [fontId, setFontIdState] = useState<FontFamilyId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_FONT) as FontFamilyId;
    return saved && FONT_OPTIONS.some((f) => f.id === saved) ? saved : 'arial';
  });

  const [fontSizeId, setFontSizeIdState] = useState<FontSizeId>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_FONT_SIZE) as FontSizeId;
    return saved && FONT_SIZE_OPTIONS.some((s) => s.id === saved) ? saved : 'medium';
  });

  const [fontScale, setFontScaleState] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_FONT_SCALE);
    if (saved) {
      const parsed = Number(saved);
      if (!isNaN(parsed) && parsed >= 75 && parsed <= 150) return parsed;
    }
    const savedSize = localStorage.getItem(STORAGE_KEY_FONT_SIZE) as FontSizeId;
    const match = FONT_SIZE_OPTIONS.find((s) => s.id === savedSize);
    return match ? match.scalePercent : 100;
  });

  const [isHighContrastFigures, setIsHighContrastFiguresState] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_FIGURE_CONTRAST);
    return saved !== null ? saved === 'true' : true;
  });

  const [textOutlineMode, setTextOutlineModeState] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_TEXT_OUTLINE);
    return saved !== null ? saved === 'true' : true; // Default ON so changing themes always guarantees contrast
  });

  const themeConfig = THEME_CONFIGS[themeId] || THEME_CONFIGS[DEFAULT_THEME_ID];

  const setThemeId = (id: AppThemeId) => {
    setThemeIdState(id);
    localStorage.setItem(STORAGE_KEY_THEME, id);
  };

  const setFontId = (id: FontFamilyId) => {
    setFontIdState(id);
    localStorage.setItem(STORAGE_KEY_FONT, id);
  };

  const setFontSizeId = (id: FontSizeId) => {
    setFontSizeIdState(id);
    localStorage.setItem(STORAGE_KEY_FONT_SIZE, id);
    const sizeObj = FONT_SIZE_OPTIONS.find((s) => s.id === id);
    if (sizeObj) {
      setFontScaleState(sizeObj.scalePercent);
      localStorage.setItem(STORAGE_KEY_FONT_SCALE, String(sizeObj.scalePercent));
    }
  };

  const setFontScale = (scale: number | ((prev: number) => number)) => {
    setFontScaleState((prev) => {
      const next = typeof scale === 'function' ? scale(prev) : scale;
      const clamped = Math.min(140, Math.max(80, Math.round(next)));
      localStorage.setItem(STORAGE_KEY_FONT_SCALE, String(clamped));
      // Sync matching preset id if exact match
      const matchingPreset = FONT_SIZE_OPTIONS.find((s) => s.scalePercent === clamped);
      if (matchingPreset) {
        setFontSizeIdState(matchingPreset.id);
        localStorage.setItem(STORAGE_KEY_FONT_SIZE, matchingPreset.id);
      }
      return clamped;
    });
  };

  const increaseFontScale = () => {
    setFontScale((prev) => Math.min(140, prev + 5));
  };

  const decreaseFontScale = () => {
    setFontScale((prev) => Math.max(80, prev - 5));
  };

  const resetFontScale = () => {
    setFontScale(100);
    setFontSizeIdState('medium');
    localStorage.setItem(STORAGE_KEY_FONT_SIZE, 'medium');
  };

  const setIsHighContrastFigures = (val: boolean) => {
    setIsHighContrastFiguresState(val);
    localStorage.setItem(STORAGE_KEY_FIGURE_CONTRAST, String(val));
  };

  const setTextOutlineMode = (val: boolean) => {
    setTextOutlineModeState(val);
    localStorage.setItem(STORAGE_KEY_TEXT_OUTLINE, String(val));
  };

  const resetToDefaults = () => {
    setThemeId(DEFAULT_THEME_ID);
    setFontId('arial');
    setFontSizeId('medium');
    setFontScale(100);
    setIsHighContrastFigures(true);
    setTextOutlineMode(true);
  };

  // Sync CSS variables to root document
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;

    const fontObj = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];

    // Set font family and scaling variables
    root.style.setProperty('--app-font-family', fontObj.familyCss);
    root.style.setProperty('--app-font-scale', `${fontScale}%`);
    root.style.fontSize = `${fontScale}%`;

    // Set theme colors
    root.style.setProperty('--app-bg-page', themeConfig.bgPage);
    root.style.setProperty('--app-bg-card', themeConfig.bgCard);
    root.style.setProperty('--app-bg-card-subtle', themeConfig.bgCardSubtle);
    root.style.setProperty('--app-border', themeConfig.border);
    root.style.setProperty('--app-text-primary', themeConfig.textPrimary);
    root.style.setProperty('--app-text-secondary', themeConfig.textSecondary);
    root.style.setProperty('--app-text-muted', themeConfig.textMuted);
    root.style.setProperty('--app-accent', themeConfig.accent);
    root.style.setProperty('--app-accent-hover', themeConfig.accentHover);
    root.style.setProperty('--app-accent-text', themeConfig.accentText);
    root.style.setProperty('--app-accent-badge', themeConfig.accentBadge);
    root.style.setProperty('--app-grid-line', themeConfig.gridStyle);

    // Remembered for the inline bootstrap in index.html: it repaints the page
    // colour before React mounts, so a returning user on a non-default theme
    // does not see a flash of the default one.
    try {
      localStorage.setItem('ce_board_theme_bg', themeConfig.bgPage);
    } catch {}

    // Apply font family and font size to body
    body.style.fontFamily = fontObj.familyCss;
    body.style.fontSize = `${fontScale}%`;
    body.style.backgroundColor = themeConfig.bgPage;
    body.style.color = themeConfig.textPrimary;

    // Apply or remove dark class
    if (themeConfig.category === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }

    // Apply or remove text-outline-contrast attribute to html root
    if (textOutlineMode) {
      root.setAttribute('data-contrast-outline', 'true');
    } else {
      root.removeAttribute('data-contrast-outline');
    }

    // Set theme attribute
    root.setAttribute('data-theme', themeConfig.id);
  }, [themeConfig, fontId, fontSizeId, fontScale, textOutlineMode]);

  // Apply custom font/accent tokens from synced Drive "q" Minecraft Opera GX mod if available
  useEffect(() => {
    let fontUrls: string[] = [];
    let styleEl: HTMLStyleElement | null = null;
    let cancelled = false;

    const cleanup = () => {
      fontUrls.forEach((u) => URL.revokeObjectURL(u));
      fontUrls = [];
      if (styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl);
        styleEl = null;
      }
      document.documentElement.style.removeProperty('--mc-mod-font');
    };

    if (themeConfig.id !== 'minecraft') {
      cleanup();
      return;
    }

    const applySyncedMod = async () => {
      cleanup();
      const pkg = await loadCachedGxMod('minecraft');
      if (cancelled || !pkg) return;

      const root = document.documentElement;
      const modAccent = pkg.manifest.themeColors.dark?.accentHex;
      if (modAccent) {
        root.style.setProperty('--app-accent', modAccent);
      }

      // Register any TTF/OTF/WOFF2 font bundled inside the Drive mod
      const fontAssetEntry = Object.entries(pkg.assets).find(([path]) =>
        /\.(ttf|otf|woff2?)$/i.test(path)
      );
      const cssFontUrl = pkg.cssHints.fontUrls
        .map((u) => resolveCachedModAsset(pkg, u))
        .find(Boolean);
      const fontBlob = cssFontUrl?.blob || fontAssetEntry?.[1].blob;

      if (fontBlob) {
        const blobUrl = URL.createObjectURL(fontBlob);
        fontUrls.push(blobUrl);
        styleEl = document.createElement('style');
        styleEl.setAttribute('data-mc-mod-font', 'true');
        styleEl.textContent = `@font-face { font-family: "MinecraftModCustom"; src: url("${blobUrl}"); font-display: swap; }`;
        document.head.appendChild(styleEl);
        root.style.setProperty('--mc-mod-font', '"MinecraftModCustom", "Pixelify Sans", sans-serif');
      }
    };

    void applySyncedMod();
    const onUpdated = () => {
      void applySyncedMod();
    };
    window.addEventListener(GX_MOD_UPDATED_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(GX_MOD_UPDATED_EVENT, onUpdated);
      cleanup();
    };
  }, [themeConfig.id]);

  return (
    <ThemeContext.Provider
      value={{
        themeId,
        fontId,
        fontSizeId,
        fontScale,
        isHighContrastFigures,
        textOutlineMode,
        themeConfig,
        setThemeId,
        setFontId,
        setFontSizeId,
        setFontScale,
        increaseFontScale,
        decreaseFontScale,
        resetFontScale,
        setIsHighContrastFigures,
        setTextOutlineMode,
        resetToDefaults,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
