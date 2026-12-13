import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FolderSync,
  HardDrive,
  Loader2,
  Music,
  Palette,
  RefreshCw,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  Image as ImageIcon,
  AlertCircle,
} from 'lucide-react';
import {
  connectGoogleDrive,
  getDriveAccessToken,
  initDriveAuthListener,
  scanDriveFolderQ,
  syncMinecraftModFromDrive,
  type DriveQScanResult,
} from '../services/googleDriveMods';
import {
  deleteCachedGxMod,
  GX_MOD_UPDATED_EVENT,
  loadCachedGxMod,
  type CachedGxModPackage,
} from '../services/gxModCache';
import { useTheme } from '../context/ThemeContext';

export const MinecraftDrivePanel: React.FC = () => {
  const { themeConfig } = useTheme();
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(() => Boolean(getDriveAccessToken()));
  const [connecting, setConnecting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<DriveQScanResult | null>(null);
  const [cachedMod, setCachedMod] = useState<CachedGxModPackage | null>(null);

  useEffect(() => {
    void loadCachedGxMod('minecraft').then(setCachedMod);
    const unsubAuth = initDriveAuthListener((connected) => {
      setHasDriveToken(connected);
    });
    const onModUpdated = () => {
      void loadCachedGxMod('minecraft').then(setCachedMod);
    };
    window.addEventListener(GX_MOD_UPDATED_EVENT, onModUpdated);
    return () => {
      unsubAuth();
      window.removeEventListener(GX_MOD_UPDATED_EVENT, onModUpdated);
    };
  }, []);

  const runScanAndSync = async (token: string) => {
    setError(null);
    setScanning(true);
    setProgressMsg('Searching Google Drive for folder "q"...');
    try {
      const scan = await scanDriveFolderQ(token);
      setScanResult(scan);
      setScanning(false);

      if (!scan.minecraftTarget) {
        setError('Found folder "q", but no Minecraft Opera GX mod folder or archive was detected inside it.');
        return;
      }

      setSyncing(true);
      const pkg = await syncMinecraftModFromDrive(token, scan.minecraftTarget, (msg) =>
        setProgressMsg(msg)
      );
      setCachedMod(pkg);
      setProgressMsg('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read Google Drive folder "q".');
      setHasDriveToken(Boolean(getDriveAccessToken()));
    } finally {
      setScanning(false);
      setSyncing(false);
    }
  };

  const handleGoogleSignInAndSync = async () => {
    setError(null);
    setConnecting(true);
    try {
      const { accessToken } = await connectGoogleDrive();
      setHasDriveToken(true);
      setConnecting(false);
      await runScanAndSync(accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Drive sign-in was cancelled or failed.');
      setConnecting(false);
    }
  };

  const handleSyncWithExistingToken = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setHasDriveToken(false);
      await handleGoogleSignInAndSync();
      return;
    }
    await runScanAndSync(token);
  };

  const handleClearCache = async () => {
    await deleteCachedGxMod('minecraft');
    setCachedMod(null);
    setProgressMsg('');
  };

  const trackCount = cachedMod
    ? cachedMod.manifest.backgroundMusic.reduce((acc, m) => acc + m.tracks.length, 0)
    : 0;
  const sfxCount = cachedMod
    ? cachedMod.manifest.browserSounds.hover.length +
      cachedMod.manifest.browserSounds.click.length +
      cachedMod.manifest.browserSounds.tabInsert.length +
      cachedMod.manifest.keyboardSounds.letter.length
    : 0;

  return (
    <div
      className="rounded-2xl border p-4 space-y-4"
      style={{
        backgroundColor: themeConfig.bgCardSubtle,
        borderColor: themeConfig.border,
        color: themeConfig.textPrimary,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: themeConfig.accentBadge,
              borderColor: `${themeConfig.accent}55`,
              color: themeConfig.accent,
            }}
          >
            <HardDrive className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-tight">Drive &ldquo;q&rdquo; Opera GX Sync</h3>
            <p className="text-[11px]" style={{ color: themeConfig.textMuted }}>
              Loads Minecraft mod assets first (skipping Cyberpunk &amp; existing themes)
            </p>
          </div>
        </div>
      </div>

      {/* Synced Mod Summary */}
      {cachedMod ? (
        <div
          className="p-3 rounded-xl border space-y-2.5"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: `${themeConfig.accent}55` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: themeConfig.accent }}>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">{cachedMod.manifest.name}</span>
            </div>
            <span className="text-[10px] font-mono" style={{ color: themeConfig.textMuted }}>
              v{cachedMod.manifest.version}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px]" style={{ color: themeConfig.textSecondary }}>
            <div className="p-1.5 rounded border text-center" style={{ borderColor: themeConfig.border }}>
              <ImageIcon className="w-3 h-3 mx-auto mb-0.5" style={{ color: themeConfig.accent }} />
              <div className="font-semibold">
                {cachedMod.manifest.wallpaper.dark?.image || cachedMod.manifest.wallpaper.light?.image
                  ? 'Wallpaper'
                  : 'Default Sky'}
              </div>
            </div>
            <div className="p-1.5 rounded border text-center" style={{ borderColor: themeConfig.border }}>
              <Music className="w-3 h-3 mx-auto mb-0.5" style={{ color: themeConfig.accent }} />
              <div className="font-semibold tabular-nums">{trackCount} Tracks</div>
            </div>
            <div className="p-1.5 rounded border text-center" style={{ borderColor: themeConfig.border }}>
              <Volume2 className="w-3 h-3 mx-auto mb-0.5" style={{ color: themeConfig.accent }} />
              <div className="font-semibold tabular-nums">{sfxCount} SFX</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 text-[10px]" style={{ color: themeConfig.textMuted }}>
            <span className="truncate">Source: {cachedMod.sourceName}</span>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 font-semibold cursor-pointer shrink-0"
            >
              <Trash2 className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className="p-3 rounded-xl border text-xs space-y-1.5"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: themeConfig.textPrimary }}>
            <Sparkles className="w-3.5 h-3.5" style={{ color: themeConfig.accent }} />
            <span>Built-in Overworld Preset Active</span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: themeConfig.textMuted }}>
            Connect your Google Drive to load the exact wallpaper, soundtrack, fonts, and sound effects from your <strong style={{ color: themeConfig.textSecondary }}>q</strong> folder.
          </p>
        </div>
      )}

      {/* Auth / Sync Action */}
      {!hasDriveToken ? (
        <button
          type="button"
          onClick={handleGoogleSignInAndSync}
          disabled={connecting || scanning || syncing}
          className="gsi-material-button w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs border border-slate-300 shadow-sm transition-all cursor-pointer disabled:opacity-60"
        >
          <div className="gsi-material-button-icon w-4 h-4 shrink-0">
            <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
          </div>
          <span className="gsi-material-button-contents">
            {connecting ? 'Connecting Google Drive...' : 'Sign in with Google to Sync Drive "q"'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleSyncWithExistingToken}
          disabled={scanning || syncing}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs shadow-sm transition-all hover:opacity-90 cursor-pointer disabled:opacity-60"
          style={{
            backgroundColor: themeConfig.accent,
            color: themeConfig.accentText,
          }}
        >
          {scanning || syncing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : cachedMod ? (
            <RefreshCw className="w-4 h-4" />
          ) : (
            <FolderSync className="w-4 h-4" />
          )}
          <span>
            {scanning || syncing
              ? 'Syncing Minecraft Mod...'
              : cachedMod
              ? 'Re-sync Minecraft from Drive "q"'
              : 'Scan Drive "q" & Load Minecraft'}
          </span>
        </button>
      )}

      {progressMsg && (
        <div
          className="text-[11px] flex items-center gap-2 px-2.5 py-2 rounded-lg border"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: themeConfig.border,
            color: themeConfig.textSecondary,
          }}
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: themeConfig.accent }} />
          <span className="truncate">{progressMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 text-rose-200 text-[11px] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Discovered Mods Breakdown in Folder q */}
      {scanResult && scanResult.entries.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div
            className="text-[10px] font-semibold uppercase tracking-wider flex items-center justify-between"
            style={{ color: themeConfig.textMuted }}
          >
            <span>Mods in Drive &ldquo;{scanResult.qFolderName}&rdquo;</span>
            <span className="tabular-nums">{scanResult.entries.length} found</span>
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {scanResult.entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: themeConfig.bgCard,
                  borderColor:
                    entry.status === 'priority_target' ? themeConfig.accent : themeConfig.border,
                  opacity: entry.status === 'skipped_existing' ? 0.58 : 1,
                }}
              >
                <span className="truncate font-medium">{entry.name}</span>
                <span
                  className="shrink-0 text-[10px] font-semibold flex items-center gap-1"
                  style={{
                    color:
                      entry.status === 'priority_target'
                        ? themeConfig.accent
                        : entry.status === 'skipped_existing'
                        ? '#f59e0b'
                        : themeConfig.textMuted,
                  }}
                >
                  {entry.status === 'priority_target' && <Palette className="w-3 h-3" />}
                  {entry.status === 'skipped_existing' && <SkipForward className="w-3 h-3" />}
                  <span>
                    {entry.status === 'priority_target'
                      ? 'Active Target'
                      : entry.status === 'skipped_existing'
                      ? 'Skipped'
                      : 'Next Queue'}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
