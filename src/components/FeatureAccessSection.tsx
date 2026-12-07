/**
 * The admin's switch for the "By topics" exam.
 *
 * Presentational on purpose: the lock state lives in `AdminPanel` so the
 * section tab can show an Open/Locked badge without opening the section. This
 * component only renders the switch and reports intent.
 *
 * The wording matters here. The flag gates *visibility*, not secrecy — the
 * topic items ship inside the bundle — so the footnote says so rather than
 * implying the questions are protected. An admin who reads "locked" and assumes
 * the content is hidden would be wrong, and that is worth one line of copy.
 */
import { AlertTriangle, Layers, RotateCcw, Users } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface Props {
  /** null while the first read is in flight. */
  unlocked: boolean | null;
  saving: boolean;
  error: string | null;
  /** Where the current value came from, so a silent fallback is visible. */
  readSource?: 'firestore' | 'fallback' | null;
  /** Firebase error code from the read, e.g. `permission-denied`. */
  readError?: string | null;
  onToggle: (next: boolean) => void;
  /** The same set of fields for the multiplayer switch. */
  multiplayerUnlocked: boolean | null;
  multiplayerSaving: boolean;
  multiplayerError: string | null;
  multiplayerReadSource?: 'firestore' | 'fallback' | null;
  multiplayerReadError?: string | null;
  onToggleMultiplayer: (next: boolean) => void;
  awakeningEpoch?: number | null;
  resettingAwaken?: boolean;
  awakenMessage?: string | null;
  onResetAwakenAll?: () => void;
  /** True only when Firebase Auth has a live signed-in user (not a cached/local shortcut). */
  hasFirebaseAuth?: boolean;
  authEmail?: string | null;
  onSignInGoogle?: () => void;
  onOpenAuthModal?: () => void;
}

export function FeatureAccessSection({
  unlocked,
  saving,
  error,
  readSource = null,
  readError = null,
  onToggle,
  multiplayerUnlocked,
  multiplayerSaving,
  multiplayerError,
  multiplayerReadSource = null,
  multiplayerReadError = null,
  onToggleMultiplayer,
  awakeningEpoch = null,
  resettingAwaken = false,
  awakenMessage = null,
  onResetAwakenAll,
  hasFirebaseAuth = true,
  authEmail = null,
  onSignInGoogle,
  onOpenAuthModal,
}: Props) {
  const { themeConfig } = useTheme();
  const busy = saving || unlocked === null;
  const liveBusy = multiplayerSaving || multiplayerUnlocked === null;

  return (
    <div
      className="themed-card rounded-3xl border p-6 shadow-xl space-y-5 animate-in fade-in"
      style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
    >
      <div
        className="flex items-center space-x-3 pb-4 border-b"
        style={{ borderColor: themeConfig.border }}
      >
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{
            backgroundColor: themeConfig.accentBadge,
            color: themeConfig.accent,
          }}
        >
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-lg" style={{ color: themeConfig.textPrimary }}>
            Feature Access
          </h3>
          <p className="text-xs" style={{ color: themeConfig.textMuted }}>
            Exam modes you can open or close for everyone else.
          </p>
        </div>
      </div>

      {!hasFirebaseAuth && (
        <div
          data-testid="feature-access-auth-warning"
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-start gap-2.5 flex-1 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-bold" style={{ color: themeConfig.textPrimary }}>
                Sign in with Firebase Auth to lock or unlock features
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                You are currently using a cached/local admin profile{authEmail ? ` (${authEmail})` : ''} without
                an active Firebase Auth session, so Firestore will refuse writes to Feature Access.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onSignInGoogle && (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
            {onOpenAuthModal && (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="px-3 py-1.5 rounded-xl border font-semibold text-xs transition-colors cursor-pointer"
                style={{
                  borderColor: themeConfig.border,
                  backgroundColor: themeConfig.bgCard,
                  color: themeConfig.textPrimary,
                }}
              >
                Email / Password
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-4"
        style={{
          borderColor: themeConfig.border,
          backgroundColor: themeConfig.bgCardSubtle,
        }}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
              By topics exam
            </span>
            <span
              data-testid="topic-status"
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                unlocked ? 'bg-emerald-500/20 text-emerald-400' : ''
              }`}
              style={
                unlocked
                  ? undefined
                  : {
                      backgroundColor: themeConfig.bgCard,
                      color: themeConfig.textMuted,
                    }
              }
            >
              {unlocked === null ? 'Checking…' : unlocked ? 'Open to everyone' : 'Admin only'}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: themeConfig.textSecondary }}>
            Topic drills across Algebra, Trigonometry, Geometry, Calculus, Statics and Fluid
            Mechanics. While this is off, reviewees still see the entry but it shows as locked;
            unlocking takes effect on their screens straight away, with no reload.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={unlocked === true}
          aria-label="Allow reviewees to open the By topics exam"
          disabled={busy}
          onClick={() => onToggle(unlocked !== true)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            unlocked ? 'bg-emerald-500 border-emerald-400' : ''
          }`}
          style={
            unlocked
              ? undefined
              : {
                  backgroundColor: themeConfig.bgCard,
                  borderColor: themeConfig.border,
                }
          }
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              unlocked ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Multiplayer. Same switch, separate document — closing topic drills
          must never close a room someone is already sitting in. */}
      <div
        className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-4"
        style={{
          borderColor: themeConfig.border,
          backgroundColor: themeConfig.bgCardSubtle,
        }}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
              Multiplayer
            </span>
            <span
              data-testid="multiplayer-status"
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                multiplayerUnlocked ? 'bg-emerald-500/20 text-emerald-400' : ''
              }`}
              style={
                multiplayerUnlocked
                  ? undefined
                  : {
                      backgroundColor: themeConfig.bgCard,
                      color: themeConfig.textMuted,
                    }
              }
            >
              {multiplayerUnlocked === null
                ? 'Checking…'
                : multiplayerUnlocked
                ? 'Open to everyone'
                : 'Admin only'}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: themeConfig.textSecondary }}>
            Create and join live rooms for co-op, versus and Guild Arena papers. While this is off,
            reviewees still see the tab but it is marked locked and cannot be opened; admins keep
            access. A room already in progress is not evicted — no new rooms or joins are accepted.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={multiplayerUnlocked === true}
          aria-label="Allow reviewees to use Multiplayer"
          disabled={liveBusy}
          onClick={() => onToggleMultiplayer(multiplayerUnlocked !== true)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            multiplayerUnlocked ? 'bg-emerald-500 border-emerald-400' : ''
          }`}
          style={
            multiplayerUnlocked
              ? undefined
              : {
                  backgroundColor: themeConfig.bgCard,
                  borderColor: themeConfig.border,
                }
          }
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              multiplayerUnlocked ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {onResetAwakenAll && (
        <div
          className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-4"
          style={{
            borderColor: themeConfig.border,
            backgroundColor: themeConfig.bgCardSubtle,
          }}
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                Guild Arena Global Awakening Reset
              </span>
              {awakeningEpoch !== null && (
                <span
                  className="px-2 py-0.5 rounded-md border text-[10px] font-tech-mono font-bold"
                  style={{
                    backgroundColor: themeConfig.accentBadge,
                    borderColor: `${themeConfig.accent}55`,
                    color: themeConfig.accent,
                  }}
                >
                  Epoch v{awakeningEpoch}
                </span>
              )}
            </div>
            <p className="text-xs mt-1" style={{ color: themeConfig.textSecondary }}>
              Resets Role, Species, and Holy Orb Blessing status for all adventurers so everyone
              re-awakens with updated Role &amp; Species skill probabilities while preserving wins
              and Skill Points.
            </p>
            {awakenMessage && (
              <p className="mt-1.5 text-[11px] font-medium text-emerald-400">{awakenMessage}</p>
            )}
          </div>

          <button
            type="button"
            disabled={resettingAwaken}
            onClick={onResetAwakenAll}
            className="inline-flex items-center gap-1.5 shrink-0 rounded-xl border px-4 py-2 text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            style={{
              borderColor: `${themeConfig.accent}66`,
              backgroundColor: themeConfig.accentBadge,
              color: themeConfig.accent,
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {resettingAwaken ? 'Resetting…' : 'Reset Awaken for All'}
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-[11px] text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>By topics: {error}</span>
        </div>
      )}

      {multiplayerError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-[11px] text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Multiplayer: {multiplayerError}</span>
        </div>
      )}

      <p className="text-[11px]" style={{ color: themeConfig.textMuted }}>
        Both switches apply to everyone else immediately — they are stored in Firestore, not in this
        browser. They gate visibility only: the topic items ship inside the app bundle, and room
        creation needs no server privilege.
      </p>

      {/* Diagnostic. "Locked" and "denied" look identical from the outside and
          need different fixes, so say which one this is. */}
      <div
        data-testid="topic-lock-source"
        className={`text-[10px] font-tech-mono ${readError ? 'text-rose-400' : ''}`}
        style={readError ? undefined : { color: themeConfig.textMuted }}
      >
        read: {readSource ?? 'pending'}
        {readError ? ` (${readError})` : ''}
        {readSource === 'fallback' && !readError ? ' — not confirmed by the server' : ''}
      </div>
      <div
        data-testid="multiplayer-lock-source"
        className={`text-[10px] font-tech-mono ${
          multiplayerReadError ? 'text-rose-400' : ''
        }`}
        style={multiplayerReadError ? undefined : { color: themeConfig.textMuted }}
      >
        multiplayer read: {multiplayerReadSource ?? 'pending'}
        {multiplayerReadError ? ` (${multiplayerReadError})` : ''}
        {multiplayerReadSource === 'fallback' && !multiplayerReadError
          ? ' — not confirmed by the server'
          : ''}
      </div>
    </div>
  );
}
