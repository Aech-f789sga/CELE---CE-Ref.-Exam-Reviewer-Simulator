/**
 * The door to multiplayer: create a room, or join one.
 *
 * Kept as a single screen with two tabs rather than a wizard. The setup form is
 * long but it is one decision per row, and a wizard would hide the shape of what
 * you are about to host behind three Next buttons — a host usually knows they
 * want "a Co-op drill on Statics, 20 items" before they open this.
 *
 * ## What the host cannot choose, and why
 *
 * Unkeyed topics are not offered (see `livePaper.ts`), and a Versus room needs
 * at least two players before it can start. Both are enforced here rather than
 * discovered later, because a room that opens and then cannot produce a score
 * is worse than a button that was never enabled.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  listPublicRooms,
  RoomError,
} from '../services/liveRooms';
import { initArenaState, joinOrSyncArenaPlayer } from '../services/arenaRooms';
import { getRoleById, getSpeciesById } from '../data/arenaCatalog';
import { computeProfileCombatPower } from '../data/arenaRankings';
import type { AdventurerProfile } from '../data/arenaTypes';
import {
  isValidRoomCode,
  roomTitle,
  type LiveRoom,
  type RoomConfig,
  type RoomMode,
  type RoomVisibility,
} from '../data/liveRoom';
import {
  availablePapers,
  expectedItemCount,
  playableTopics,
  termBookReady,
  termDecks,
  topicIsUnkeyed,
} from '../data/livePaper';
import { TOPICS, topicCount } from '../data/topicBanks';
import { watchIndividualTopicLocks } from '../data/topicLocks';
import { ALL_MONTHS, ALL_YEARS } from '../data/questionBankManager';
import { loadTermBook } from '../services/formulaCards';
import type { ExamMonth, ReferenceSource, SubjectArea } from '../types/exam';

interface Props {
  onJoined: (code: string, room: LiveRoom) => void;
  onExit: () => void;
  adventurerProfile?: AdventurerProfile | null;
  onOpenSanctum?: () => void;
}

const SUBJECTS: SubjectArea[] = ['MSTC', 'HPGE', 'PSAD'];
const SOURCES: ReferenceSource[] = ['Gillesania', 'Besavilla'];
const DURATIONS = [
  { label: '15 min', seconds: 15 * 60 },
  { label: '30 min', seconds: 30 * 60 },
  { label: '45 min', seconds: 45 * 60 },
  { label: '60 min', seconds: 60 * 60 },
  { label: 'No clock', seconds: 0 },
];

function defaultConfig(): RoomConfig {
  return {
    kind: 'drill',
    topicIds: [],
    perTopic: 5,
    termCats: [],
    termCount: 15,
    subject: 'MSTC',
    year: 2024,
    month: 'May',
    source: 'Gillesania',
    surprise: false,
    itemCount: 0,
    durationSeconds: 30 * 60,
  };
}

export function LiveHub({ onJoined, onExit, adventurerProfile, onOpenSanctum }: Props) {
  const { user, profile, isAdmin, loading: authLoading } = useAuth();
  const { themeConfig } = useTheme();
  const [tab, setTab] = useState<'create' | 'join'>('create');

  const [mode, setMode] = useState<RoomMode>('arena');
  const [visibility, setVisibility] = useState<RoomVisibility>('private');
  const [config, setConfig] = useState<RoomConfig>(defaultConfig);
  /** Definition decks for the term picker; empty until the book is loaded. */
  const [decks, setDecks] = useState(() => termDecks());
  const [lockedTopicIds, setLockedTopicIds] = useState<string[]>([]);

  useEffect(() => watchIndividualTopicLocks((state) => setLockedTopicIds(state.lockedTopicIds)), []);

  const lockedTopicSet = useMemo(() => new Set(lockedTopicIds), [lockedTopicIds]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [publicRooms, setPublicRooms] = useState<LiveRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  /*
   * Two kinds of session exist in this app, and only one of them has a Firebase
   * `user`. The demo and candidate sign-ins (`authenticateLocalGoogleUser`)
   * mint a synthetic uid and write a profile — to Firestore and to
   * localStorage — without ever calling Firebase Auth, so `user` stays null
   * while `profile` is real. Gating on `user` alone therefore locks those
   * accounts out of multiplayer while every other screen treats them as signed
   * in. `profile.uid` is the identity the rest of the app uses; take it first.
   */
  const uid = user?.uid ?? profile?.uid;
  const name = profile?.displayName || user?.displayName || user?.email || 'Reviewee';

  const topics = useMemo(() => playableTopics(), []);
  const papers = useMemo(() => availablePapers(config.subject, config.source), [config.subject, config.source]);

  const loadPublic = async () => {
    setLoadingRooms(true);
    try {
      setPublicRooms(await listPublicRooms());
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (tab !== 'join') return;
    void loadPublic();
  }, [tab]);

  useEffect(() => {
    if (isAdmin || lockedTopicIds.length === 0) return;
    setConfig((cur) => {
      const nextIds = cur.topicIds.filter((id) => !lockedTopicSet.has(id));
      return nextIds.length === cur.topicIds.length ? cur : { ...cur, topicIds: nextIds };
    });
  }, [isAdmin, lockedTopicIds, lockedTopicSet]);

  const patch = (next: Partial<RoomConfig>) => setConfig((cur) => ({ ...cur, ...next }));

  const toggleTopic = (id: string) => {
    if (!isAdmin && lockedTopicSet.has(id)) return;
    setConfig((cur) => ({
      ...cur,
      topicIds: cur.topicIds.includes(id)
        ? cur.topicIds.filter((t) => t !== id)
        : [...cur.topicIds, id],
    }));
  };

  const toggleTermCat = (id: string) => {
    setConfig((cur) => ({
      ...cur,
      termCats: cur.termCats.includes(id)
        ? cur.termCats.filter((c) => c !== id)
        : [...cur.termCats, id],
    }));
  };

  /*
   * A term room needs the definition book, which lives in the same remote
   * repository as the formula deck. The section usually loads it on its own
   * visit, but a host who goes straight to Multiplayer has never been there, so
   * selecting "Term quiz" pulls it once and fills the deck picker.
   */
  useEffect(() => {
    if (config.kind !== 'paper' || papers.length === 0) return;
    const matches = papers.some((p) => p.year === config.year && p.month === config.month);
    if (!matches) {
      setConfig((cur) => ({ ...cur, year: papers[0].year, month: papers[0].month }));
    }
  }, [config.kind, config.year, config.month, papers]);

  useEffect(() => {
    if (config.kind !== 'terms') return;
    let alive = true;
    void loadTermBook()
      .then(() => {
        if (alive) setDecks(termDecks());
      })
      .catch(() => {
        if (alive) setDecks(termDecks());
      });
    return () => {
      alive = false;
    };
  }, [config.kind]);

  const needsSanctumAwakening = Boolean(
    adventurerProfile &&
      (!adventurerProfile.hasSelectedBuild || !adventurerProfile.hasReceivedBlessing)
  );

  const drawCount = expectedItemCount(config, isAdmin ? [] : lockedTopicIds);
  const canCreate =
    !busy &&
    Boolean(uid) &&
    (mode !== 'arena' || (Boolean(adventurerProfile) && !needsSanctumAwakening)) &&
    (config.kind === 'drill' ? config.surprise || config.topicIds.length > 0 : true) &&
    drawCount > 0;

  const handleCreate = async () => {
    if (!uid || !canCreate) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createRoom({
        config: { ...config, itemCount: drawCount },
        mode,
        visibility,
        host: { uid, name, photoURL: profile?.photoURL },
      });
      const room = await joinRoom(created, { uid, name, photoURL: profile?.photoURL });
      if (mode === 'arena' && adventurerProfile) {
        await initArenaState(created, adventurerProfile);
      }
      onJoined(created, room);
    } catch (e) {
      console.error('Could not create room:', e);
      if (e instanceof RoomError) {
        setError(e.message);
      } else if (e instanceof Error && e.message) {
        setError(`Could not create the room: ${e.message}`);
      } else {
        setError('Could not create the room.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (target: string) => {
    if (!uid) return;
    const normalised = target.trim().toUpperCase();
    if (!isValidRoomCode(normalised)) {
      setError('A room code is four characters, mixing letters and numbers.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const room = await joinRoom(normalised, { uid, name, photoURL: profile?.photoURL });
      if (room.mode === 'arena') {
        if (needsSanctumAwakening) {
          await leaveRoom(normalised, uid, false, room.phase).catch(() => {});
          setError(
            'Complete your Role, Species, and Holy Orb Blessing in Guild Sanctum before entering Guild Arena.'
          );
          onOpenSanctum?.();
          return;
        }
        if (adventurerProfile) {
          const syncRes = await joinOrSyncArenaPlayer(
            normalised,
            adventurerProfile,
            room.hostId === uid
          );
          if (syncRes.error) {
            await leaveRoom(normalised, uid, false, room.phase).catch(() => {});
            setError(syncRes.error);
            return;
          }
        }
      }
      onJoined(normalised, room);
    } catch (e) {
      console.error('Could not join room:', e);
      setError(e instanceof RoomError ? e.message : 'Could not join that room.');
    } finally {
      setBusy(false);
    }
  };

  /*
   * A session takes a moment to restore, and during that moment `user` and
   * `profile` are both null. Rendering the sign-in card then means a signed-in
   * learner sees "Sign in to play" on every reload — which reads as the feature
   * being broken rather than as the page still loading.
   */
  if (authLoading) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center gap-2 text-[12.5px]" style={{ color: themeConfig.textSecondary }}>
        <Loader2 className="h-4 w-4 animate-spin" style={{ color: themeConfig.accent }} />
        Checking your session…
      </div>
    );
  }

  if (!uid) {
    return (
      <div
        className="themed-card mx-auto max-w-md rounded-3xl border p-8 text-center"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <Users className="mx-auto h-9 w-9" style={{ color: themeConfig.textMuted }} />
        <h2 className="mt-3 font-arnie text-lg font-bold" style={{ color: themeConfig.textPrimary }}>
          Sign in to play
        </h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
          A room shows everyone's profile at the end, so players need an account. Sign in and come
          back to this tab.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11.5px] font-semibold transition-colors hover:opacity-90 cursor-pointer"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: themeConfig.border,
            color: themeConfig.textSecondary,
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <div
          className="flex items-center gap-1 rounded-xl border p-1"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          {(['create', 'join'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setError(null);
              }}
              className="rounded-lg px-3.5 py-1.5 text-[11.5px] font-bold capitalize transition-colors cursor-pointer"
              style={
                tab === t
                  ? { backgroundColor: themeConfig.accent, color: themeConfig.accentText }
                  : { color: themeConfig.textSecondary }
              }
            >
              {t === 'create' ? 'Host a room' : 'Join a room'}
            </button>
          ))}
        </div>
      </div>

      {adventurerProfile && onOpenSanctum && (
        <div
          className="themed-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: `${themeConfig.accent}55`,
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl border font-guild text-base font-extrabold"
              style={{
                borderColor: `${themeConfig.accent}77`,
                backgroundColor: themeConfig.accentBadge,
                color: themeConfig.accent,
              }}
            >
              {adventurerProfile.rankTier}
            </span>
            <div>
              <p className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                {adventurerProfile.displayName} ·{' '}
                {needsSanctumAwakening
                  ? 'Unawakened Initiate'
                  : `${getSpeciesById(adventurerProfile.speciesId).name} ${getRoleById(adventurerProfile.roleId).name}`}
              </p>
              <p className="font-tech-mono text-[11px] tabular-nums" style={{ color: themeConfig.textSecondary }}>
                {needsSanctumAwakening ? (
                  <span style={{ color: themeConfig.accent }}>
                    Select Role &amp; Species and touch the Holy Orb to awaken 6 starting skills
                  </span>
                ) : (
                  <>
                    CP{' '}
                    <span className="font-semibold" style={{ color: themeConfig.accent }}>
                      {computeProfileCombatPower(adventurerProfile).toLocaleString()}
                    </span>{' '}
                    · {adventurerProfile.wins}W-{adventurerProfile.losses}L · Skill Points:{' '}
                    <span className="text-emerald-400 font-semibold">{adventurerProfile.skillPoints} SP</span> ·{' '}
                    {Object.keys(adventurerProfile.unlockedSkills).length} Skills Unlocked
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSanctum}
            className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {needsSanctumAwakening
              ? 'Awaken in Guild Sanctum'
              : 'Guild Sanctum & Skill Tree'}
          </button>
        </div>
      )}

      {error && (
        <div
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-[12px]"
          style={{ color: themeConfig.category === 'dark' ? '#fecdd3' : '#be123c' }}
        >
          {error}
        </div>
      )}

      {tab === 'create' ? (
        <div
          className="themed-card space-y-4 rounded-3xl border p-5"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          {/* Mode */}
          <section>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: themeConfig.textMuted }}>
              Mode
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <ModeCard
                active={mode === 'arena'}
                onClick={() => setMode('arena')}
                icon={<Swords className="h-4 w-4" />}
                title="Guild Arena (2-Team RPG)"
              />
              <ModeCard
                active={mode === 'coop'}
                onClick={() => setMode('coop')}
                icon={<Users className="h-4 w-4" />}
                title="Co-op"
              />
              <ModeCard
                active={mode === 'versus'}
                onClick={() => setMode('versus')}
                icon={<Zap className="h-4 w-4" />}
                title="Versus"
              />
            </div>
          </section>

          {/* Visibility */}
          <section>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: themeConfig.textMuted }}>
              Who can join
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <ModeCard
                active={visibility === 'private'}
                onClick={() => setVisibility('private')}
                icon={<Lock className="h-4 w-4" />}
                title="Private"
              />
              <ModeCard
                active={visibility === 'public'}
                onClick={() => setVisibility('public')}
                icon={<Globe className="h-4 w-4" />}
                title="Public"
              />
            </div>
          </section>

          {/* What to sit */}
          <section>
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: themeConfig.textMuted }}>
                What you are sitting
              </h3>
              <button
                type="button"
                onClick={() => patch({ surprise: !config.surprise })}
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                style={
                  config.surprise
                    ? {
                        borderColor: themeConfig.accent,
                        backgroundColor: themeConfig.accentBadge,
                        color: themeConfig.accent,
                      }
                    : {
                        borderColor: themeConfig.border,
                        backgroundColor: themeConfig.bgCardSubtle,
                        color: themeConfig.textSecondary,
                      }
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                Surprise me
              </button>
            </div>

            <div className="mt-2 flex gap-1.5">
              {(['drill', 'paper', 'terms'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => patch({ kind: k })}
                  className="rounded-lg border px-3 py-1.5 text-[11.5px] font-bold transition-colors cursor-pointer"
                  style={
                    config.kind === k
                      ? {
                          borderColor: themeConfig.accent,
                          backgroundColor: themeConfig.accentBadge,
                          color: themeConfig.accent,
                        }
                      : {
                          borderColor: themeConfig.border,
                          backgroundColor: themeConfig.bgCardSubtle,
                          color: themeConfig.textSecondary,
                        }
                  }
                >
                  {k === 'drill' ? 'By topics drill' : k === 'paper' ? 'Board sitting' : 'Term quiz'}
                </button>
              ))}
            </div>

            {config.kind === 'drill' ? (
              <div className="mt-3 space-y-3">
                {config.surprise ? (
                  <p
                    className="rounded-xl border px-3 py-2 text-[11.5px]"
                    style={{
                      borderColor: `${themeConfig.accent}55`,
                      backgroundColor: themeConfig.accentBadge,
                      color: themeConfig.textPrimary,
                    }}
                  >
                    The topics and the items will be drawn at random when you start. Three topics are
                    picked from the keyed banks.
                  </p>
                ) : (
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {topics.map((t) => {
                      const on = config.topicIds.includes(t.id);
                      const isLocked = lockedTopicSet.has(t.id);
                      const lockedForUser = !isAdmin && isLocked;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={lockedForUser}
                          onClick={() => toggleTopic(t.id)}
                          aria-pressed={on}
                          title={lockedForUser ? 'Locked by the admin' : isLocked ? 'Locked for reviewees (admin access)' : undefined}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11.5px] transition-colors ${
                            lockedForUser ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                          style={
                            lockedForUser
                              ? {
                                  borderColor: 'rgba(244, 63, 94, 0.4)',
                                  backgroundColor: 'rgba(244, 63, 94, 0.08)',
                                  color: themeConfig.textMuted,
                                }
                              : on
                                ? {
                                    borderColor: themeConfig.accent,
                                    backgroundColor: themeConfig.accentBadge,
                                    color: themeConfig.accent,
                                  }
                                : {
                                    borderColor: themeConfig.border,
                                    backgroundColor: themeConfig.bgCardSubtle,
                                    color: themeConfig.textPrimary,
                                  }
                          }
                        >
                          <span className="flex items-center gap-1.5 font-medium min-w-0">
                            {isLocked && <Lock className="h-3 w-3 shrink-0 text-rose-400" />}
                            <span className="truncate">{t.name}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {isLocked && (
                              <span className="rounded px-1 py-0.5 text-[8px] font-black uppercase border border-rose-500/45 text-rose-400">
                                Locked
                              </span>
                            )}
                            <span className="font-tech-mono text-[10px]" style={{ color: themeConfig.textMuted }}>
                              {topicCount(t.id)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <label className="flex items-center gap-2 text-[11.5px]" style={{ color: themeConfig.textSecondary }}>
                  Items per topic
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={config.perTopic}
                    onChange={(e) => patch({ perTopic: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })}
                    className="w-16 rounded-lg border px-2 py-1 text-[11.5px] focus:outline-none"
                    style={{
                      backgroundColor: themeConfig.bgCardSubtle,
                      borderColor: themeConfig.border,
                      color: themeConfig.textPrimary,
                    }}
                  />
                </label>
              </div>
            ) : config.kind === 'terms' ? (
              <div className="mt-3 space-y-3">
                {!termBookReady() ? (
                  <p
                    className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11.5px]"
                    style={{ color: themeConfig.textPrimary }}
                  >
                    Downloading the definition book from ce-cards.vercel.app. If this stays here,
                    open Formula Cards once — the term room draws from the same book.
                  </p>
                ) : config.surprise ? (
                  <p
                    className="rounded-xl border px-3 py-2 text-[11.5px]"
                    style={{
                      borderColor: `${themeConfig.accent}55`,
                      backgroundColor: themeConfig.accentBadge,
                      color: themeConfig.textPrimary,
                    }}
                  >
                    Three decks and the items are drawn at random when you start, out of{' '}
                    {decks.length} decks.
                  </p>
                ) : (
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {decks.map((d) => {
                      const on = config.termCats.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleTermCat(d.id)}
                          aria-pressed={on}
                          className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11.5px] transition-colors cursor-pointer"
                          style={
                            on
                              ? {
                                  borderColor: themeConfig.accent,
                                  backgroundColor: themeConfig.accentBadge,
                                  color: themeConfig.accent,
                                }
                              : {
                                  borderColor: themeConfig.border,
                                  backgroundColor: themeConfig.bgCardSubtle,
                                  color: themeConfig.textPrimary,
                                }
                          }
                        >
                          <span className="font-medium">{d.name}</span>
                          <span className="font-tech-mono text-[10px]" style={{ color: themeConfig.textMuted }}>
                            {d.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {termBookReady() && !config.surprise && config.termCats.length === 0 && (
                  <p className="text-[10.5px]" style={{ color: themeConfig.textMuted }}>
                    Nothing selected means every deck. Pick one or more to narrow the draw.
                  </p>
                )}

                <label className="flex items-center gap-2 text-[11.5px]" style={{ color: themeConfig.textSecondary }}>
                  Items in the paper
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={config.termCount}
                    onChange={(e) => patch({ termCount: Math.max(1, Math.min(60, Number(e.target.value) || 1)) })}
                    className="w-16 rounded-lg border px-2 py-1 text-[11.5px] focus:outline-none"
                    style={{
                      backgroundColor: themeConfig.bgCardSubtle,
                      borderColor: themeConfig.border,
                      color: themeConfig.textPrimary,
                    }}
                  />
                </label>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => patch({ subject: s })}
                      className="rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold transition-colors cursor-pointer"
                      style={
                        config.subject === s
                          ? {
                              borderColor: themeConfig.accent,
                              backgroundColor: themeConfig.accentBadge,
                              color: themeConfig.accent,
                            }
                          : {
                              borderColor: themeConfig.border,
                              backgroundColor: themeConfig.bgCardSubtle,
                              color: themeConfig.textSecondary,
                            }
                      }
                    >
                      {s}
                    </button>
                  ))}
                  <span className="mx-1 w-px" style={{ backgroundColor: themeConfig.border }} />
                  {SOURCES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => patch({ source: s })}
                      className="rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer"
                      style={
                        config.source === s
                          ? {
                              borderColor: themeConfig.accent,
                              backgroundColor: themeConfig.accentBadge,
                              color: themeConfig.accent,
                            }
                          : {
                              borderColor: themeConfig.border,
                              backgroundColor: themeConfig.bgCardSubtle,
                              color: themeConfig.textSecondary,
                            }
                      }
                    >
                      {s}
                    </button>
                  ))}
                </div>

                {config.surprise ? (
                  <p
                    className="rounded-xl border px-3 py-2 text-[11.5px]"
                    style={{
                      borderColor: `${themeConfig.accent}55`,
                      backgroundColor: themeConfig.accentBadge,
                      color: themeConfig.textPrimary,
                    }}
                  >
                    A paper from {config.subject} · {config.source} is chosen at random when you start.
                    A sitting is one fixed set of items, so the area is the only thing to randomise.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={config.year}
                      onChange={(e) => patch({ year: Number(e.target.value) })}
                      className="rounded-lg border px-2 py-1.5 text-[11.5px] focus:outline-none"
                      style={{
                        backgroundColor: themeConfig.bgCardSubtle,
                        borderColor: themeConfig.border,
                        color: themeConfig.textPrimary,
                      }}
                    >
                      {ALL_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    <select
                      value={config.month}
                      onChange={(e) => patch({ month: e.target.value as ExamMonth })}
                      className="rounded-lg border px-2 py-1.5 text-[11.5px] focus:outline-none"
                      style={{
                        backgroundColor: themeConfig.bgCardSubtle,
                        borderColor: themeConfig.border,
                        color: themeConfig.textPrimary,
                      }}
                    >
                      {ALL_MONTHS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    {papers.length > 0 && (
                      <span className="self-center text-[10.5px]" style={{ color: themeConfig.textMuted }}>
                        {papers.length} paper{papers.length === 1 ? '' : 's'} available for this area
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Clock */}
          <section>
            <h3 className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: themeConfig.textMuted }}>
              {mode === 'arena' ? 'Per-Question Round Timer' : 'Clock'}
            </h3>
            {mode === 'arena' ? (
              <p
                className="mt-2 rounded-xl border px-3 py-2 text-[11.5px] leading-relaxed"
                style={{
                  borderColor: `${themeConfig.accent}44`,
                  backgroundColor: themeConfig.bgCardSubtle,
                  color: themeConfig.textSecondary,
                }}
              >
                Calibrated automatically per question subject: <strong style={{ color: themeConfig.textPrimary }}>MSTC 4.0 min</strong> (4:00) ·{' '}
                <strong style={{ color: themeConfig.textPrimary }}>HPGE 4.8 min</strong> (4:48) ·{' '}
                <strong style={{ color: themeConfig.textPrimary }}>PSAD 4.8 min</strong> (4:48).
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DURATIONS.map((d) => (
                  <button
                    key={d.seconds}
                    type="button"
                    onClick={() => patch({ durationSeconds: d.seconds })}
                    className="rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer"
                    style={
                      config.durationSeconds === d.seconds
                        ? {
                            borderColor: themeConfig.accent,
                            backgroundColor: themeConfig.accentBadge,
                            color: themeConfig.accent,
                          }
                        : {
                            borderColor: themeConfig.border,
                            backgroundColor: themeConfig.bgCardSubtle,
                            color: themeConfig.textSecondary,
                          }
                    }
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          <div
            className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            style={{ borderColor: themeConfig.border }}
          >
            <p className="text-[11.5px]" style={{ color: themeConfig.textSecondary }}>
              {drawCount > 0 ? (
                <>
                  <strong style={{ color: themeConfig.textPrimary }}>{drawCount}</strong> items ·{' '}
                  {mode === 'coop' ? 'Co-op' : mode === 'arena' ? 'Guild Arena' : 'Versus'} ·{' '}
                  {visibility === 'private' ? 'code only' : 'public'}
                </>
              ) : (
                config.kind === 'paper'
                  ? 'No paper matches that area and date.'
                  : config.kind === 'terms'
                    ? 'Waiting for the definition book or pick at least one deck.'
                    : 'Pick at least one topic to see the paper size.'
              )}
            </p>
            {mode === 'arena' && needsSanctumAwakening && onOpenSanctum ? (
              <button
                type="button"
                onClick={onOpenSanctum}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-bold transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Complete Sanctum Awakening First
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleCreate()}
                disabled={!canCreate}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Open the room
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className="themed-card rounded-3xl border p-5"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <h3 className="flex items-center gap-2 font-arnie text-base font-bold" style={{ color: themeConfig.textPrimary }}>
              <KeyRound className="h-4 w-4" style={{ color: themeConfig.accent }} />
              Join with a code
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 4))}
                placeholder="K7Q2"
                maxLength={4}
                className="w-32 rounded-xl border px-3 py-2 text-center font-tech-mono text-lg font-bold tracking-[0.3em] focus:outline-none"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                  color: themeConfig.textPrimary,
                }}
              />
              <button
                type="button"
                onClick={() => void handleJoin(code)}
                disabled={busy || code.length !== 4}
                className="rounded-xl px-4 py-2 text-[12px] font-bold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Join'}
              </button>
            </div>
            <p className="mt-2 text-[10.5px]" style={{ color: themeConfig.textMuted }}>
              Codes never use 0, O, 1, I, L, 5 or 2, so a code read aloud cannot be mistyped.
            </p>
          </div>

          <div
            className="themed-card rounded-3xl border p-5"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-arnie text-base font-bold" style={{ color: themeConfig.textPrimary }}>
                <Globe className="h-4 w-4 text-cyan-400" />
                Public rooms
              </h3>
              <button
                type="button"
                onClick={() => void loadPublic()}
                disabled={loadingRooms}
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                  color: themeConfig.textSecondary,
                }}
              >
                <RefreshCw className={`h-3 w-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {publicRooms.length === 0 ? (
              <p
                className="mt-3 rounded-xl border px-3 py-6 text-center text-[11.5px]"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                  color: themeConfig.textMuted,
                }}
              >
                {loadingRooms ? 'Looking…' : 'No public rooms waiting right now.'}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {publicRooms.map((room) => (
                  <li
                    key={room.code}
                    className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2"
                    style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
                  >
                    <span
                      className="rounded-lg border px-2 py-0.5 font-tech-mono text-[12px] font-bold tracking-widest"
                      style={{
                        backgroundColor: themeConfig.bgCard,
                        borderColor: themeConfig.border,
                        color: themeConfig.textPrimary,
                      }}
                    >
                      {room.code}
                    </span>
                    <span className="text-[11.5px]" style={{ color: themeConfig.textSecondary }}>
                      {roomTitle(room)}
                    </span>
                    <span className="text-[10.5px]" style={{ color: themeConfig.textMuted }}>
                      hosted by {room.hostName}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleJoin(room.code)}
                      disabled={busy}
                      className="ml-auto rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                      style={{
                        borderColor: `${themeConfig.accent}77`,
                        backgroundColor: themeConfig.accentBadge,
                        color: themeConfig.accent,
                      }}
                    >
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ModeCard({
  active,
  onClick,
  icon,
  title,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
}) {
  const { themeConfig } = useTheme();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="rounded-xl border p-3 text-left transition-colors cursor-pointer"
      style={
        active
          ? { borderColor: themeConfig.accent, backgroundColor: themeConfig.accentBadge }
          : { borderColor: themeConfig.border, backgroundColor: themeConfig.bgCardSubtle }
      }
    >
      <span
        className="flex items-center gap-1.5 text-[12px] font-bold"
        style={{ color: active ? themeConfig.accent : themeConfig.textPrimary }}
      >
        {icon}
        {title}
      </span>
    </button>
  );
}

/** Re-exported so the lobby can name a topic without importing the bank twice. */
export function topicName(topicId: string): string {
  return TOPICS.find((t) => t.id === topicId)?.name ?? topicId;
}

/** True when the topic is in the bank but has no printed key. */
export { topicIsUnkeyed };
