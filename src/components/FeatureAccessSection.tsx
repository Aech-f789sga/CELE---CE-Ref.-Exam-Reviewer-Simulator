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
import { useMemo, useState } from 'react';
import { AlertTriangle, Layers, Lock, RotateCcw, Search, Unlock } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  TOPICS,
  TOPIC_SUBJECTS,
  topicCount,
  type TopicSubject,
} from '../data/topicBanks';
import { countLockedTopicsInSubject } from '../data/topicLocks';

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
  /** Individual topic locks inside "Drills by topic". */
  lockedTopicIds?: string[];
  topicLocksSaving?: boolean;
  topicLocksError?: string | null;
  topicLocksReadSource?: 'firestore' | 'fallback' | null;
  topicLocksReadError?: string | null;
  onToggleIndividualTopic?: (topicId: string) => void;
  onToggleSubjectTopics?: (subject: TopicSubject, shouldLock: boolean) => void;
  onUnlockAllTopics?: () => void;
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
  lockedTopicIds = [],
  topicLocksSaving = false,
  topicLocksError = null,
  topicLocksReadSource = null,
  topicLocksReadError = null,
  onToggleIndividualTopic,
  onToggleSubjectTopics,
  onUnlockAllTopics,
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
  const [topicFilter, setTopicFilter] = useState('');
  const lockedSet = useMemo(() => new Set(lockedTopicIds), [lockedTopicIds]);

  const filteredGroups = useMemo(() => {
    const q = topicFilter.trim().toLowerCase();
    return TOPIC_SUBJECTS.map((sub) => {
      const groupTopics = TOPICS.filter((t) => t.subject === sub.id);
      const visibleTopics = q
        ? groupTopics.filter(
            (t) =>
              t.name.toLowerCase().includes(q) ||
              sub.name.toLowerCase().includes(q) ||
              sub.blurb.toLowerCase().includes(q)
          )
        : groupTopics;
      return {
        subject: sub,
        allTopics: groupTopics,
        visibleTopics,
      };
    }).filter((g) => g.visibleTopics.length > 0);
  }, [topicFilter]);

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

      {onToggleIndividualTopic && (
        <div
          data-testid="individual-topic-locks-section"
          className="rounded-2xl border p-4 space-y-4"
          style={{
            borderColor: themeConfig.border,
            backgroundColor: themeConfig.bgCardSubtle,
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                  Lock Individual Topics (Drills by Topic)
                </span>
                <span
                  data-testid="individual-topics-lock-count"
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    lockedTopicIds.length > 0
                      ? 'bg-rose-500/20 text-rose-400'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {lockedTopicIds.length === 0
                    ? `All ${TOPICS.length} open`
                    : `${lockedTopicIds.length} of ${TOPICS.length} locked`}
                </span>
              </div>
              <p className="text-xs mt-1" style={{ color: themeConfig.textSecondary }}>
                Lock specific topics inside Drills by Topic and Multiplayer By-topics drills. Reviewees
                see locked topics disabled and cannot select or resume them; admins keep access to test.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: themeConfig.textMuted }}
                />
                <input
                  type="text"
                  data-testid="admin-topic-search"
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  placeholder="Filter topics or subjects…"
                  className="pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none w-48 sm:w-56"
                  style={{
                    borderColor: themeConfig.border,
                    backgroundColor: themeConfig.bgCard,
                    color: themeConfig.textPrimary,
                  }}
                />
              </div>

              {onUnlockAllTopics && lockedTopicIds.length > 0 && (
                <button
                  type="button"
                  data-testid="unlock-all-topics-btn"
                  disabled={topicLocksSaving}
                  onClick={onUnlockAllTopics}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  style={{
                    borderColor: `${themeConfig.accent}66`,
                    backgroundColor: themeConfig.accentBadge,
                    color: themeConfig.accent,
                  }}
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Unlock all
                </button>
              )}
            </div>
          </div>

          {topicLocksError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-[11px] text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Topic locks: {topicLocksError}</span>
            </div>
          )}

          {filteredGroups.length === 0 ? (
            <p className="text-xs text-center py-4" style={{ color: themeConfig.textMuted }}>
              No topics match “{topicFilter}”.
            </p>
          ) : (
            <div className="space-y-4 max-h-[30rem] overflow-y-auto pr-1">
              {filteredGroups.map(({ subject, allTopics, visibleTopics }) => {
                const lockedInSubject = countLockedTopicsInSubject(lockedTopicIds, subject.id);
                const allSubjectLocked =
                  allTopics.length > 0 && lockedInSubject === allTopics.length;
                return (
                  <div key={subject.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="text-[11px] font-bold uppercase tracking-[0.14em]"
                          style={{ color: themeConfig.textSecondary }}
                        >
                          {subject.name}
                        </span>
                        <span
                          className={`text-[10px] font-tech-mono ${
                            lockedInSubject > 0 ? 'text-rose-400 font-bold' : ''
                          }`}
                          style={lockedInSubject > 0 ? undefined : { color: themeConfig.textMuted }}
                        >
                          {lockedInSubject > 0
                            ? `${lockedInSubject}/${allTopics.length} locked`
                            : `${allTopics.length} open`}
                        </span>
                      </div>

                      {onToggleSubjectTopics && (
                        <button
                          type="button"
                          data-testid={`lock-subject-${subject.id}`}
                          disabled={topicLocksSaving}
                          onClick={() => onToggleSubjectTopics(subject.id, !allSubjectLocked)}
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors hover:brightness-110 disabled:opacity-50 cursor-pointer"
                          style={{
                            borderColor: allSubjectLocked
                              ? `${themeConfig.accent}66`
                              : themeConfig.border,
                            backgroundColor: themeConfig.bgCard,
                            color: allSubjectLocked
                              ? themeConfig.accent
                              : themeConfig.textSecondary,
                          }}
                        >
                          {allSubjectLocked ? (
                            <>
                              <Unlock className="w-3 h-3" />
                              Unlock subject
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              Lock subject
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {visibleTopics.map((topic) => {
                        const isLocked = lockedSet.has(topic.id);
                        const count = topicCount(topic.id);
                        return (
                          <button
                            key={topic.id}
                            type="button"
                            data-testid={`admin-topic-lock-${topic.id}`}
                            aria-pressed={isLocked}
                            disabled={topicLocksSaving}
                            onClick={() => onToggleIndividualTopic(topic.id)}
                            className="flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all hover:brightness-105 disabled:opacity-50 cursor-pointer"
                            style={
                              isLocked
                                ? {
                                    borderColor: 'rgba(244, 63, 94, 0.55)',
                                    backgroundColor: 'rgba(244, 63, 94, 0.12)',
                                    color: themeConfig.textPrimary,
                                  }
                                : {
                                    borderColor: themeConfig.border,
                                    backgroundColor: themeConfig.bgCard,
                                    color: themeConfig.textSecondary,
                                  }
                            }
                            title={
                              isLocked
                                ? `${topic.name} is locked for reviewees — click to unlock`
                                : `${topic.name} is open — click to lock`
                            }
                          >
                            {isLocked ? (
                              <Lock className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                            ) : (
                              <Unlock
                                className="w-3.5 h-3.5 shrink-0 opacity-60"
                                style={{ color: themeConfig.textMuted }}
                              />
                            )}
                            <span className="flex-1 min-w-0 leading-snug break-words">
                              {topic.name}
                            </span>
                            {topic.keyPending && (
                              <span
                                className="shrink-0 rounded px-1 py-0.5 text-[8px] font-black uppercase border"
                                style={{
                                  borderColor: `${themeConfig.accent}55`,
                                  color: themeConfig.accent,
                                }}
                              >
                                no key
                              </span>
                            )}
                            <span className="font-tech-mono text-[10px] opacity-70">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
        All switches apply to everyone else immediately — they are stored in Firestore, not in this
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
      <div
        data-testid="individual-topic-lock-source"
        className={`text-[10px] font-tech-mono ${
          topicLocksReadError ? 'text-rose-400' : ''
        }`}
        style={topicLocksReadError ? undefined : { color: themeConfig.textMuted }}
      >
        individual topics read: {topicLocksReadSource ?? 'pending'}
        {topicLocksReadError ? ` (${topicLocksReadError})` : ''}
        {topicLocksReadSource === 'fallback' && !topicLocksReadError
          ? ' — not confirmed by the server'
          : ''}
      </div>
    </div>
  );
}
