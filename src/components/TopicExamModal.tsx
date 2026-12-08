/**
 * "By topics" — the third exam type, as a modal launched from Step 1.
 *
 * Two things make this different from picking a past paper:
 *
 *   - the unit is a **topic**, not a sitting, so the learner chooses which
 *     ground to cover and how many items to sit;
 *   - the paper is **drawn at random** from the chosen topics each time, so the
 *     same drill is not the same questions twice.
 *
 * The size of the drill is a *quota* per topic rather than one number for the
 * whole paper: a learner may want all of Algebra but only a dozen Trigonometry
 * items. One default covers every chosen topic, and any topic can be pinned to
 * its own count — or to "All", meaning everything the bank holds for it.
 *
 * Access: locked by default. `watchTopicLock()` follows the admin's switch in
 * `app_config/topic_exams`; the admin always sees the entry, everyone else sees
 * it only once it has been unlocked — and if the admin closes the mode while
 * this is already open, the body swaps to a "not open yet" notice rather than
 * letting a drill start. As noted in topicLock.ts this gates visibility, not
 * secrecy — the items ship in the bundle.
 *
 * ## The ledger pane
 *
 * Once the drills are open the modal is two panes: the setup on the left and a
 * ledger on the right, itself split into two columns — drills parked for later,
 * and drills already sat. They live here rather than on the setup screen
 * because a parked drill belongs to this mode and nowhere else: it has no
 * subject, year or month to file it under, so the paused-paper list cannot hold
 * it (see `data/savedDrills.ts`).
 *
 * Resuming does not delete the record here. `handleStartTopicExam` in App drops
 * it after the account check passes, so a signed-out visitor who is refused a
 * start still finds their drill where they left it.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Shuffle,
  Lock,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  BookmarkCheck,
  History,
  Play,
  Info,
} from 'lucide-react';
import {
  TOPICS,
  TOPIC_SUBJECTS,
  TOPIC_QUESTIONS,
  topicCount,
  topicDefById,
  pickTopicQuestions,
  planTopicDrill,
  type TopicQuestion,
  type TopicQuota,
} from '../data/topicBanks';
import {
  getSavedDrills,
  onSavedDrillsChanged,
  removeSavedDrill,
  resolveSavedDrill,
  savedDrillAnswered,
  savedDrillFullLabel,
  savedDrillLabel,
  type SavedDrill,
} from '../data/savedDrills';
import { getDrillResults } from '../data/drillResults';
import { loadDifficulty, tallyDifficulty, weightOf, type DifficultyMap } from '../data/itemDifficulty';
import { watchTopicLock } from '../data/topicLock';
import { watchIndividualTopicLocks } from '../data/topicLocks';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

/**
 * Which body the modal shows. Pure so the three-way choice — and the way it
 * moves when the admin flips the switch — can be tested without a DOM.
 *
 * `checking` exists because claiming "locked" before the first read lands would
 * be a claim we cannot back, and it would flicker away a moment later. The
 * admin never waits on it: they are allowed regardless of the flag.
 */
export function topicAccessView(args: {
  checked: boolean;
  isAdmin: boolean;
  unlocked: boolean;
}): 'checking' | 'locked' | 'ready' {
  if (!args.checked && !args.isAdmin) return 'checking';
  if (!args.isAdmin && !args.unlocked) return 'locked';
  return 'ready';
}

/** "a" / "a and b" / "a, b and c" — for naming the unkeyed subjects in prose. */
function joinWords(words: string[], last = 'and'): string {
  if (words.length === 0) return '';
  if (words.length === 1) return words[0];
  return `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`;
}

/**
 * How long ago something was saved, in the smallest unit that still says
 * something useful. A parked drill is read at a glance — "2h ago" is the whole
 * question ("is this the one from this morning?"), and an exact timestamp is
 * noise in a column this narrow. The tooltip carries the full date.
 */
function agoLabel(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 'earlier';
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/** Full timestamp for a tooltip, where there is room for it. */
function exactLabel(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 'Unknown time';
  return new Date(t).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * The right-hand ledger: what is parked, and what has been sat.
 *
 * Two columns because they answer two different questions — "what can I go
 * back to?" and "how did the last ones go?" — and a learner scanning for one
 * should not have to read past the other. Both are capped: the store holds at
 * most a dozen parked drills, and the history is the newest slice of a ledger
 * that can hold hundreds.
 */
function DrillLedgerPanel({
  ownerId,
  onResume,
  lockedTopicIds = [],
  isAdmin = false,
}: {
  ownerId?: string;
  onResume: (drill: SavedDrill) => void;
  lockedTopicIds?: string[];
  isAdmin?: boolean;
}) {
  const { themeConfig } = useTheme();
  const isLight = themeConfig.category === 'light';
  const [parked, setParked] = useState<SavedDrill[]>(() => getSavedDrills(ownerId));
  const [history, setHistory] = useState(() => getDrillResults());
  const lockedSet = useMemo(() => new Set(lockedTopicIds), [lockedTopicIds]);
  /**
   * Which parked drill is waiting on a "really discard?" tap. A parked drill is
   * the answers to a paper the learner already sat — one stray click on a 3 mm
   * × should not be able to throw that away, and this panel is too small for a
   * modal on top of a modal.
   */
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setParked(getSavedDrills(ownerId));
      setHistory(getDrillResults());
    };
    refresh();
    const off = onSavedDrillsChanged(refresh);
    // The drill ledger fires its own event when a drill is submitted.
    window.addEventListener('ce_board_drills_updated', refresh);
    return () => {
      off();
      window.removeEventListener('ce_board_drills_updated', refresh);
    };
  }, [ownerId]);

  /** Newest first, capped — the panel is a glance, not an archive. */
  const recent = useMemo(() => [...history].reverse().slice(0, 12), [history]);

  return (
    <div className="space-y-3">
      <div>
        <div
          className="text-[10px] font-bold uppercase tracking-[0.18em]"
          style={{ color: themeConfig.accent }}
        >
          Your drills
        </div>
        <p className="mt-0.5 text-[10px] leading-relaxed" style={{ color: themeConfig.textMuted }}>
          Pick up where you stopped, or look back at what you have already sat.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {/* ------------------------------------------------ unfinished */}
        <section className="min-w-0">
          <header className="mb-1.5 flex items-center gap-1.5">
            <BookmarkCheck className="h-3 w-3 shrink-0" style={{ color: themeConfig.accent }} />
            <span
              className="text-[10px] font-bold uppercase tracking-[0.1em]"
              style={{ color: themeConfig.textSecondary }}
            >
              Unfinished
            </span>
            {parked.length > 0 && (
              <span
                className="ml-auto rounded px-1 font-tech-mono text-[9px] font-bold"
                style={{
                  backgroundColor: `${themeConfig.accent}22`,
                  color: themeConfig.accent,
                }}
              >
                {parked.length}
              </span>
            )}
          </header>

          {parked.length === 0 ? (
            <p
              className="rounded-lg border border-dashed px-2 py-3 text-center text-[10px] leading-relaxed"
              style={{ borderColor: themeConfig.border, color: themeConfig.textMuted }}
            >
              Nothing parked. Choose{' '}
              <span style={{ color: themeConfig.textSecondary }}>Continue Later</span> when you
              leave a drill and it waits here.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {parked.map((drill) => {
                const answered = savedDrillAnswered(drill);
                const pct = drill.totalQuestions
                  ? Math.round((answered / drill.totalQuestions) * 100)
                  : 0;
                const lockedParked = !isAdmin && drill.topicIds.some((id) => lockedSet.has(id));
                return (
                  <li
                    key={drill.id}
                    className={`relative rounded-lg border transition-colors ${
                      lockedParked ? 'opacity-65' : 'hover:brightness-105'
                    }`}
                    style={{
                      borderColor: lockedParked ? 'rgba(244, 63, 94, 0.45)' : `${themeConfig.accent}55`,
                      backgroundColor: lockedParked ? 'rgba(244, 63, 94, 0.08)' : `${themeConfig.accent}14`,
                    }}
                  >
                    <button
                      type="button"
                      disabled={lockedParked}
                      onClick={() => {
                        if (!lockedParked) onResume(drill);
                      }}
                      title={
                        lockedParked
                          ? `Includes a topic currently locked by admin (${savedDrillFullLabel(drill)})`
                          : `Resume ${savedDrillFullLabel(drill)} — saved ${exactLabel(drill.savedAt)}`
                      }
                      className={`block w-full px-2 py-1.5 pr-6 text-left ${
                        lockedParked ? 'cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <span
                        className="flex items-center gap-1 truncate text-[11px] font-semibold"
                        style={{ color: themeConfig.textPrimary }}
                      >
                        {lockedParked && <Lock className="h-3 w-3 shrink-0 text-rose-400" />}
                        <span className="truncate">{savedDrillLabel(drill)}</span>
                      </span>
                      <span
                        className="mt-0.5 flex items-center justify-between gap-1 font-tech-mono text-[9px]"
                        style={{ color: lockedParked ? '#fb7185' : themeConfig.accent }}
                      >
                        <span>
                          {lockedParked ? 'Topic locked' : `${answered}/${drill.totalQuestions}`}
                        </span>
                        <span>{agoLabel(drill.savedAt)}</span>
                      </span>
                      <span
                        className="mt-1 block h-1 overflow-hidden rounded-full"
                        style={{ backgroundColor: themeConfig.bgCardSubtle }}
                      >
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${Math.max(3, pct)}%`,
                            backgroundColor: lockedParked ? '#fb7185' : themeConfig.accent,
                          }}
                        />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(drill.id)}
                      title="Discard this parked drill"
                      aria-label={`Discard ${savedDrillFullLabel(drill)}`}
                      className="absolute right-1 top-1 rounded p-0.5 transition-colors hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer"
                      style={{ color: themeConfig.textMuted }}
                    >
                      <X className="h-3 w-3" />
                    </button>

                    {confirming === drill.id && (
                      <div
                        className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg px-1 border"
                        style={{
                          backgroundColor: themeConfig.bgCard,
                          borderColor: themeConfig.border,
                        }}
                      >
                        <span
                          className="text-[9px] font-semibold"
                          style={{ color: themeConfig.textPrimary }}
                        >
                          Discard {answered} answer{answered === 1 ? '' : 's'}?
                        </span>
                        <span className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setParked(removeSavedDrill(drill.id, ownerId));
                              setConfirming(null);
                            }}
                            className="preserve-light-text rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-white transition-colors hover:bg-rose-400 cursor-pointer"
                          >
                            Discard
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirming(null)}
                            className="rounded border px-1.5 py-0.5 text-[9px] font-semibold transition-colors hover:brightness-110 cursor-pointer"
                            style={{
                              backgroundColor: themeConfig.bgCardSubtle,
                              borderColor: themeConfig.border,
                              color: themeConfig.textPrimary,
                            }}
                          >
                            Keep
                          </button>
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* --------------------------------------------------- history */}
        <section className="min-w-0">
          <header className="mb-1.5 flex items-center gap-1.5">
            <History className="h-3 w-3 shrink-0" style={{ color: themeConfig.textSecondary }} />
            <span
              className="text-[10px] font-bold uppercase tracking-[0.1em]"
              style={{ color: themeConfig.textSecondary }}
            >
              History
            </span>
            {recent.length > 0 && (
              <span
                className="ml-auto font-tech-mono text-[9px]"
                style={{ color: themeConfig.textMuted }}
              >
                {recent.length}
              </span>
            )}
          </header>

          {recent.length === 0 ? (
            <p
              className="rounded-lg border border-dashed px-2 py-3 text-center text-[10px] leading-relaxed"
              style={{ borderColor: themeConfig.border, color: themeConfig.textMuted }}
            >
              No drills finished yet. A submitted drill lands here with its score.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map((row) => {
                const pct = row.scorable
                  ? Math.round((row.correct / row.scorable) * 100)
                  : 0;
                const name = topicDefById(row.topicId)?.name ?? row.topicId;
                return (
                  <li
                    key={row.id}
                    className="rounded-lg border px-2 py-1.5"
                    style={{
                      borderColor: themeConfig.border,
                      backgroundColor: themeConfig.bgCard,
                    }}
                    title={`${name} — ${row.correct} of ${row.scorable} — ${exactLabel(row.at)}`}
                  >
                    <div
                      className="truncate text-[11px] font-semibold"
                      style={{ color: themeConfig.textPrimary }}
                    >
                      {name}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1 font-tech-mono text-[9px]">
                      <span style={{ color: themeConfig.textMuted }}>
                        {row.correct}/{row.scorable}
                      </span>
                      <span
                        className={
                          pct >= 50
                            ? isLight
                              ? 'text-emerald-700 font-bold'
                              : 'text-emerald-400'
                            : isLight
                              ? 'text-rose-700 font-bold'
                              : 'text-rose-400'
                        }
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="text-[9px]" style={{ color: themeConfig.textMuted }}>
                      {agoLabel(row.at)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {parked.length > 0 && (
        <p
          className="flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] leading-relaxed"
          style={{
            borderColor: themeConfig.border,
            backgroundColor: themeConfig.bgCard,
            color: themeConfig.textMuted,
          }}
        >
          <Play className="mt-0.5 h-2.5 w-2.5 shrink-0" style={{ color: themeConfig.accent }} />
          <span>
            A parked drill keeps its answers, flags and clock exactly as you left them — the timer
            does not run while it waits.
          </span>
        </p>
      )}
    </div>
  );
}

interface Props {
  onClose: () => void;
  /** `saved` means the drill is being picked up from the parked list. */
  onStart: (questions: TopicQuestion[], saved?: SavedDrill) => void;
}

/**
 * One quota: a typed count with −/+ steppers, plus an "All" toggle.
 *
 * The field is deliberately forgiving while it has focus. A half-typed or
 * out-of-range number is kept on screen and simply not committed, so clearing
 * the box to retype it does not snap it to 1, and typing past the ceiling does
 * not rewrite what you are typing. Blur is where out-of-range input is corrected.
 */
function QuotaControl({
  value,
  max,
  onChange,
  label,
  inputId,
  allAsText = false,
}: {
  value: TopicQuota;
  max: number;
  onChange: (v: TopicQuota) => void;
  label: string;
  inputId?: string;
  /** Show the word "All" instead of a number when everything is selected. */
  allAsText?: boolean;
}) {
  const { themeConfig } = useTheme();
  const ceiling = Math.max(1, max);
  const isAll = value === 'all';
  const shown = isAll ? ceiling : Math.min(Math.max(1, value), ceiling);
  const [draft, setDraft] = useState(String(shown));

  // Keep the field in step when the value changes from outside this control
  // (the All toggle, a default change, a reset). While the learner is typing an
  // out-of-range value nothing is committed, so this does not fire and fight them.
  useEffect(() => {
    setDraft(String(shown));
  }, [shown]);

  const commit = (v: number) => {
    onChange(Math.min(ceiling, Math.max(1, Math.trunc(v))));
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`One fewer item — ${label}`}
        disabled={!isAll && shown <= 1}
        onClick={() => commit(shown - 1)}
        className="grid h-7 w-7 place-items-center rounded-lg border transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
        style={{
          borderColor: themeConfig.border,
          backgroundColor: themeConfig.bgCardSubtle,
          color: themeConfig.textSecondary,
        }}
      >
        <Minus className="h-3 w-3" />
      </button>

      {isAll && allAsText ? (
        <span
          className="w-12 text-center font-tech-mono text-sm font-bold"
          style={{ color: themeConfig.accent }}
        >
          All
        </span>
      ) : (
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          max={ceiling}
          value={draft}
          disabled={isAll}
          aria-label={label}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const v = Number(raw);
            if (raw.trim() !== '' && Number.isFinite(v) && v >= 1 && v <= ceiling) commit(v);
          }}
          onBlur={() => {
            const v = Number(draft);
            const next = draft.trim() === '' || !Number.isFinite(v) ? shown : v;
            commit(next);
            setDraft(String(Math.min(ceiling, Math.max(1, Math.trunc(next)))));
          }}
          className="w-12 rounded-lg border py-1 text-center font-tech-mono text-sm outline-none transition-colors disabled:opacity-60"
          style={{
            borderColor: themeConfig.border,
            backgroundColor: themeConfig.bgCardSubtle,
            color: themeConfig.textPrimary,
          }}
        />
      )}

      <button
        type="button"
        aria-label={`One more item — ${label}`}
        disabled={!isAll && shown >= ceiling}
        onClick={() => commit(shown + 1)}
        className="grid h-7 w-7 place-items-center rounded-lg border transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
        style={{
          borderColor: themeConfig.border,
          backgroundColor: themeConfig.bgCardSubtle,
          color: themeConfig.textSecondary,
        }}
      >
        <Plus className="h-3 w-3" />
      </button>

      <button
        type="button"
        aria-pressed={isAll}
        aria-label={`Include every item — ${label}`}
        title={`Every item this topic holds`}
        onClick={() => onChange(isAll ? Math.min(10, ceiling) : 'all')}
        className="h-7 rounded-lg border px-2 text-[10px] font-bold uppercase tracking-wider transition-colors hover:brightness-110 cursor-pointer"
        style={
          isAll
            ? {
                borderColor: themeConfig.accent,
                backgroundColor: `${themeConfig.accent}22`,
                color: themeConfig.accent,
              }
            : {
                borderColor: themeConfig.border,
                color: themeConfig.textMuted,
              }
        }
      >
        All
      </button>
    </div>
  );
}

export function TopicExamModal({ onClose, onStart }: Props) {
  const { isAdmin, user, profile } = useAuth();
  const { themeConfig } = useTheme();
  const isLight = themeConfig.category === 'light';
  /** Whose difficulty ratings steer the draw. */
  const ownerId = profile?.uid || user?.uid;
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [checked, setChecked] = useState(false);
  const [lockedTopicIds, setLockedTopicIds] = useState<string[]>([]);
  /**
   * Nothing is picked on open. Pre-selecting a topic quietly turns "choose what
   * you want to drill" into "confirm our guess", and a learner who starts
   * without reading the grid then gets a paper they never asked for — the
   * footer says "Pick at least one topic" and Start stays disabled until they
   * actually choose.
   */
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  /** Applies to every chosen topic that has no entry in `overrides`. */
  const [defaultQuota, setDefaultQuota] = useState<TopicQuota>(10);
  /** Topics pinned away from the default. `'all'` means the whole topic. */
  const [overrides, setOverrides] = useState<Record<string, TopicQuota>>({});

  useEffect(
    () =>
      watchTopicLock((lock) => {
        setUnlocked(lock.unlocked);
        setChecked(true);
      }),
    []
  );

  useEffect(() => watchIndividualTopicLocks((state) => setLockedTopicIds(state.lockedTopicIds)), []);

  const lockedSet = useMemo(() => new Set(lockedTopicIds), [lockedTopicIds]);

  // If the admin locks a topic while a reviewee already has it selected, clear
  // it immediately so Start cannot launch a locked topic.
  useEffect(() => {
    if (isAdmin || lockedTopicIds.length === 0) return;
    setPicked((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (lockedSet.has(id)) changed = true;
        else next.add(id);
      }
      return changed ? next : prev;
    });
  }, [isAdmin, lockedTopicIds, lockedSet]);

  const view = topicAccessView({ checked, isAdmin, unlocked });
  const chosen = useMemo(() => TOPICS.filter((t) => picked.has(t.id)), [picked]);

  /**
   * The subjects whose chosen topics print no key yet, in the order the hub
   * lists them. Derived rather than hard-coded: a second unkeyed booklet then
   * reads correctly without touching the notice's wording.
   */
  const pendingSubjects = useMemo(() => {
    const ids = new Set(chosen.filter((t) => t.keyPending).map((t) => t.subject));
    return TOPIC_SUBJECTS.filter((s) => ids.has(s.id)).map((s) => s.name);
  }, [chosen]);

  /**
   * The same list, but for the whole bank rather than the current selection —
   * so the "keys are coming" note is visible before the learner has picked
   * anything, which is when it is actually useful. Derived from the flag the
   * engine scores on, so encoding a key retires the note with no second edit.
   */
  const pendingBankSubjects = useMemo(() => {
    const ids = new Set(TOPICS.filter((t) => t.keyPending).map((t) => t.subject));
    return TOPIC_SUBJECTS.filter((s) => ids.has(s.id)).map((s) => s.name);
  }, []);
  const { rows, draw, available: total } = planTopicDrill(
    chosen.map((t) => t.id),
    defaultQuota,
    overrides
  );
  // The default control steps within the richest topic in the bank, so it stays
  // usable before anything is picked; each row still clamps to its own ceiling.
  const widest = TOPICS.reduce((a, t) => Math.max(a, topicCount(t.id)), 0);

  /**
   * The learner's own easy/mid/hard ratings, read once when the modal opens.
   * They are what makes a drill adaptive: the draw is weighted by them, so the
   * items marked hard keep coming back and the easy ones step aside.
   */
  const [flags] = useState<DifficultyMap>(() => loadDifficulty(ownerId));

  /** Ratings across the chosen topics only, so the note describes this drill. */
  const rated = useMemo(
    () =>
      tallyDifficulty(
        flags,
        TOPIC_QUESTIONS.filter((q) => picked.has(q.topicId)).map((q) => q.id)
      ),
    [flags, picked]
  );
  const ratedTotal = rated.easy + rated.mid + rated.hard;

  const toggle = (id: string) => {
    if (!isAdmin && lockedSet.has(id)) return;
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetTopic = (id: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const start = () => {
    const quotas: Record<string, TopicQuota> = {};
    for (const r of rows) quotas[r.topicId] = r.quota;
    // Weighted by the learner's own ratings: hard items lean in, easy lean out.
    const qs = pickTopicQuestions(quotas, Math.random, (q) => weightOf(flags, q.id));
    if (qs.length) onStart(qs);
  };

  /**
   * Pick a parked drill back up.
   *
   * The record is *not* deleted here — `handleStartTopicExam` drops it once the
   * account check has passed. Removing it first would throw the drill away for
   * a signed-out visitor, who is refused by the start handler and sent to the
   * auth modal instead.
   *
   * If the draw no longer resolves (an item was renumbered or removed since it
   * was parked) the record is dropped rather than resumed: resuming a
   * *different* draw would silently mis-score every answer already given.
   */
  const resumeParked = (drill: SavedDrill) => {
    const qs = resolveSavedDrill(drill);
    if (!qs) {
      removeSavedDrill(drill.id, ownerId);
      return;
    }
    onStart(qs, drill);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="themed-card w-full max-w-6xl max-h-[88vh] overflow-auto rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: themeConfig.border,
          color: themeConfig.textPrimary,
        }}
      >
        <div
          className="flex items-start justify-between gap-4 p-5 border-b"
          style={{ borderColor: themeConfig.border }}
        >
          <div>
            <div
              className="text-[10px] font-bold uppercase tracking-[0.18em]"
              style={{ color: themeConfig.accent }}
            >
              By topics
            </div>
            <h2
              className="text-lg font-bold leading-tight"
              style={{ color: themeConfig.textPrimary }}
            >
              Drill by subject matter
            </h2>
            <p className="text-xs mt-1" style={{ color: themeConfig.textMuted }}>
              More topics will be added in the future.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg transition-colors hover:brightness-110 cursor-pointer"
            style={{ color: themeConfig.textMuted }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/*
         * Two panes once the drills are open: the setup on the left, the ledger
         * on the right. The ledger is deliberately its own bordered column
         * rather than a strip under the setup — it answers a different question
         * ("what can I go back to?") and sharing a column would make one read
         * like part of the other. Below `lg` it stacks underneath instead.
         */}
        <div className={view === 'ready' ? 'grid lg:grid-cols-[minmax(0,1fr)_24rem]' : ''}>
          <div className="min-w-0">
            {view === 'checking' ? (
              // The admin's flag has not landed yet. Saying "locked" here would be
              // a claim we cannot back, and it would flicker away a moment later.
              <div className="p-6 text-sm" style={{ color: themeConfig.textMuted }}>
                Checking access…
              </div>
            ) : view === 'locked' ? (
              <div
                className="p-6 flex items-start gap-3 text-sm"
                style={{ color: themeConfig.textSecondary }}
              >
                <Lock className="w-5 h-5 shrink-0 mt-0.5" style={{ color: themeConfig.accent }} />
                <div>
                  <div className="font-semibold" style={{ color: themeConfig.textPrimary }}>
                    Locked by the admin
                  </div>
                  <p className="mt-1" style={{ color: themeConfig.textMuted }}>
                    By-topic drills have not been opened yet. When the admin unlocks them this window
                    opens on its own — there is no need to reload.
                  </p>
                </div>
              </div>
            ) : (
            <>
            <div className="p-5 space-y-4">
              {/*
               * Shown before anything is picked, because that is when the choice
               * is actually being made: a learner who starts a keyless drill and
               * only then reads the warning has already spent the draw. Wording
               * is careful about what does *not* happen — an unkeyed sitting
               * records no score (drillResults drops scorable === 0 rows), so
               * promising a backfilled history would be a lie.
               *
               * It steps aside once a keyless topic is picked: the amber note by
               * the Start button says the same thing about *this* drill, and two
               * notices side by side read as two separate problems.
               */}
              {pendingBankSubjects.length > 0 && pendingSubjects.length === 0 && (
                <div
                  className={
                    'flex items-start gap-2.5 rounded-xl border px-3 py-2.5 ' +
                    (isLight
                      ? 'border-sky-500/35 bg-sky-500/10'
                      : 'border-sky-500/25 bg-sky-500/[0.08]')
                  }
                >
                  <Info
                    className={
                      'mt-0.5 h-3.5 w-3.5 shrink-0 ' +
                      (isLight ? 'text-sky-700' : 'text-sky-300')
                    }
                  />
                  <p
                    className={
                      'text-[10px] leading-relaxed ' +
                      (isLight ? 'text-sky-900' : 'text-sky-100/90')
                    }
                  >
                    <strong
                      className={'font-bold ' + (isLight ? 'text-sky-950' : 'text-sky-200')}
                    >
                      Answer keys coming soon.
                    </strong>{' '}
                    {pendingBankSubjects.length === 1
                      ? `${pendingBankSubjects[0]} is open to drill now, but its answer key has not been encoded yet.`
                      : `${joinWords(pendingBankSubjects)} are open to drill now, but their answer keys have not been encoded yet.`}{' '}
                    Nothing from {joinWords(pendingBankSubjects, 'or')} is marked right or wrong
                    until then, and a sitting with no key does not record a score. The{' '}
                    {pendingBankSubjects.length === 1 ? 'key is' : 'keys are'} being prepared and
                    will be published soon — you can still drill, rate items and park a session in
                    the meantime.
                  </p>
                </div>
              )}
              {TOPIC_SUBJECTS.map((sub) => {
                const list = TOPICS.filter((t) => t.subject === sub.id);
                return (
                  <div key={sub.id}>
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span
                        className="text-[11px] font-bold uppercase tracking-[0.14em]"
                        style={{ color: themeConfig.textSecondary }}
                      >
                        {sub.name}
                      </span>
                      <span
                        className="text-[10px] font-tech-mono"
                        style={{ color: themeConfig.textMuted }}
                      >
                        {sub.blurb}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {list.map((t) => {
                        const n = topicCount(t.id);
                        const on = picked.has(t.id);
                        const empty = n === 0;
                        const isTopicLocked = lockedSet.has(t.id);
                        const lockedForUser = !isAdmin && isTopicLocked;
                        const disabled = empty || lockedForUser;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            disabled={disabled}
                            data-topic-locked={isTopicLocked ? 'true' : undefined}
                            onClick={() => toggle(t.id)}
                            className={
                              'flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ' +
                              (disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer hover:brightness-105')
                            }
                            style={
                              lockedForUser
                                ? {
                                    borderColor: 'rgba(244, 63, 94, 0.4)',
                                    backgroundColor: 'rgba(244, 63, 94, 0.08)',
                                    color: themeConfig.textMuted,
                                  }
                                : empty
                                  ? {
                                      borderColor: themeConfig.border,
                                      backgroundColor: themeConfig.bgCardSubtle,
                                      color: themeConfig.textMuted,
                                    }
                                  : on
                                    ? {
                                        borderColor: themeConfig.accent,
                                        backgroundColor: `${themeConfig.accent}1f`,
                                        color: themeConfig.textPrimary,
                                      }
                                    : isTopicLocked
                                      ? {
                                          borderColor: 'rgba(244, 63, 94, 0.45)',
                                          backgroundColor: themeConfig.bgCardSubtle,
                                          color: themeConfig.textSecondary,
                                        }
                                      : {
                                          borderColor: themeConfig.border,
                                          backgroundColor: themeConfig.bgCardSubtle,
                                          color: themeConfig.textSecondary,
                                        }
                            }
                            title={
                              lockedForUser
                                ? 'Locked by the admin'
                                : isTopicLocked
                                  ? `Locked for reviewees (admin access) — ${n} items available`
                                  : empty
                                    ? 'No items transcribed yet'
                                    : `${n} items available${t.keyPending ? ' — answer key coming soon, so they will not be scored yet' : ''}`
                            }
                          >
                            {lockedForUser ? (
                              <Lock className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                            ) : on && !empty ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: themeConfig.accent }}
                              />
                            ) : isTopicLocked ? (
                              <Lock className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                            ) : (
                              <span className="w-3.5 h-3.5 rounded-full border border-current shrink-0 opacity-60" />
                            )}
                            {/*
                             * Wraps rather than truncates. The booklet headings
                             * are long ("Newton's Law of Universal
                             * Gravitation") and a chip reading "Newton's Law
                             * of ..." tells the learner nothing — three of them
                             * would be indistinguishable. A second line costs a
                             * few pixels and keeps the name whole.
                             */}
                            <span className="flex-1 min-w-0 leading-snug break-words">
                              {t.name}
                            </span>
                            {isTopicLocked && (
                              <span className="shrink-0 rounded px-1 py-0.5 text-[8px] font-black uppercase tracking-wider border border-rose-500/45 text-rose-400">
                                Locked
                              </span>
                            )}
                            {t.keyPending && (
                              <span
                                className="shrink-0 rounded px-1 py-0.5 text-[8px] font-black uppercase tracking-wider border"
                                style={{
                                  borderColor: `${themeConfig.accent}66`,
                                  color: themeConfig.accent,
                                }}
                                title="Answer key coming soon — items open, but nothing is scored yet"
                              >
                                no key
                              </span>
                            )}
                            <span className="font-tech-mono text-[10px] opacity-70">{n}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="px-5 pb-5 space-y-3 border-t pt-4"
              style={{ borderColor: themeConfig.border }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div
                    className="text-xs font-semibold"
                    style={{ color: themeConfig.textPrimary }}
                  >
                    Items per topic
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: themeConfig.textMuted }}>
                    Applies to every chosen topic unless overridden below.
                  </p>
                </div>
                <QuotaControl
                  inputId="per-topic-default"
                  value={defaultQuota}
                  max={widest}
                  onChange={setDefaultQuota}
                  label="default items per topic"
                  allAsText
                />
              </div>

              {rows.length > 0 && (
                <div
                  className="rounded-xl border p-2 space-y-1"
                  style={{
                    borderColor: themeConfig.border,
                    backgroundColor: themeConfig.bgCardSubtle,
                  }}
                >
                  <div className="flex items-baseline justify-between px-1 pb-0.5">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.14em]"
                      style={{ color: themeConfig.textMuted }}
                    >
                      Per topic
                    </span>
                    <span className="text-[10px]" style={{ color: themeConfig.textMuted }}>
                      step away from the default
                    </span>
                  </div>
                  {rows.map((r) => (
                    <div key={r.topicId} className="flex items-center gap-2 px-1 py-0.5">
                      <span
                        className="flex-1 min-w-0 truncate text-xs"
                        style={{ color: themeConfig.textPrimary }}
                      >
                        {r.name}
                      </span>
                      <QuotaControl
                        value={r.quota}
                        max={r.available}
                        onChange={(v) =>
                          setOverrides((prev) => ({ ...prev, [r.topicId]: v }))
                        }
                        label={`items for ${r.name}`}
                      />
                      <span
                        className="w-14 shrink-0 text-right font-tech-mono text-[10px]"
                        style={{ color: themeConfig.textMuted }}
                        title={`${r.available} items in this topic`}
                      >
                        of {r.available}
                      </span>
                      <button
                        type="button"
                        onClick={() => resetTopic(r.topicId)}
                        disabled={!r.overridden}
                        title="Follow the default again"
                        aria-label={`Reset ${r.name} to the default`}
                        className={
                          'shrink-0 rounded-md p-1 transition-colors hover:brightness-125 cursor-pointer ' +
                          (r.overridden ? '' : 'invisible')
                        }
                        style={{ color: themeConfig.textMuted }}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {ratedTotal > 0 && (
                <p
                  className="rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed"
                  style={{
                    borderColor: themeConfig.border,
                    backgroundColor: themeConfig.bgCardSubtle,
                    color: themeConfig.textSecondary,
                  }}
                >
                  <strong className="font-bold" style={{ color: themeConfig.textPrimary }}>
                    {ratedTotal}
                  </strong>{' '}
                  of the items you picked are rated — {rated.hard} hard, {rated.mid} mid,{' '}
                  {rated.easy} easy. Hard items are drawn twice as often as mid, easy half as
                  often.
                </p>
              )}

              {chosen.some((t) => t.keyPending) && (
                <p
                  className="rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed"
                  style={{
                    borderColor: `${themeConfig.accent}4d`,
                    backgroundColor: `${themeConfig.accent}18`,
                    color: themeConfig.textPrimary,
                  }}
                >
                  {pendingSubjects.length === 1
                    ? `The answer key for ${pendingSubjects[0]} has not been encoded yet.`
                    : `The answer keys for ${joinWords(pendingSubjects)} have not been encoded yet.`}{' '}
                  The items open normally and your answers are kept, but nothing from{' '}
                  {joinWords(pendingSubjects, 'or')} is marked right or wrong — your report will say
                  the score is pending until the key is published. That is in progress and will land
                  soon.
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px]" style={{ color: themeConfig.textSecondary }}>
                  {chosen.length === 0
                    ? 'Pick at least one topic'
                    : `${chosen.length} topic${chosen.length > 1 ? 's' : ''} · ${draw} of ${total} items drawn`}
                </span>
                <button
                  type="button"
                  onClick={start}
                  disabled={!checked || chosen.length === 0 || draw === 0}
                  className="flex items-center gap-1.5 rounded-xl hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 text-xs font-bold transition-all cursor-pointer"
                  style={{
                    backgroundColor: themeConfig.accent,
                    color: themeConfig.accentText,
                  }}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Start by topics
                </button>
              </div>
            </div>
            </>
            )}
          </div>

          {view === 'ready' && (
            <aside
              className="min-w-0 border-t p-4 lg:border-t-0 lg:border-l"
              style={{
                borderColor: themeConfig.border,
                backgroundColor: themeConfig.bgCardSubtle,
              }}
            >
              <DrillLedgerPanel
                ownerId={ownerId}
                onResume={resumeParked}
                lockedTopicIds={lockedTopicIds}
                isAdmin={isAdmin}
              />
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
