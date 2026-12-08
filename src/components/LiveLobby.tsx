/**
 * The waiting room.
 *
 * Everything here is about *agreement*: who is here, what they are about to
 * sit, and when it starts. The host is the only one who can start, and the
 * paper is drawn at that moment rather than when the room was created — so a
 * host who spends two minutes choosing topics still gets a fresh draw, and a
 * "surprise" room is not decided before everyone has arrived.
 */
import { useEffect, useState } from 'react';
import { Check, Copy, Loader2, LogOut, Play, Users, Wifi } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { startRoom } from '../services/liveRooms';
import { buildLivePaper, expectedItemCount, termDecks } from '../data/livePaper';
import { watchIndividualTopicLocks } from '../data/topicLocks';
import { isPlayerStale, roomTitle, type LivePlayer, type LiveRoom } from '../data/liveRoom';
import { topicName } from './LiveHub';

interface Props {
  room: LiveRoom;
  players: LivePlayer[];
  uid: string;
  onLeave: () => void;
}

export function LiveLobby({ room, players, uid, onLeave }: Props) {
  const { isAdmin } = useAuth();
  const { themeConfig } = useTheme();
  const [starting, setStarting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedTopicIds, setLockedTopicIds] = useState<string[]>([]);

  useEffect(() => watchIndividualTopicLocks((state) => setLockedTopicIds(state.lockedTopicIds)), []);
  const excludedTopicIds = isAdmin ? [] : lockedTopicIds;

  const isHost = room.hostId === uid;
  const draw = expectedItemCount(room.config, excludedTopicIds);
  const activePlayers = players.filter((p) => !isPlayerStale(p));
  const canStart = isHost && activePlayers.length >= (room.mode === 'versus' ? 2 : 1);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked; the code is on screen anyway */
    }
  };

  const handleStart = async () => {
    if (!canStart || starting) return;
    setStarting(true);
    setError(null);
    try {
      const paper = buildLivePaper(room.config, Math.random, excludedTopicIds);
      if (paper.length === 0) {
        setError('That configuration draws no items (or selected topics are currently locked). Try another topic or paper.');
        return;
      }
      await startRoom(room.code, paper.map((q) => q.id), room.config.durationSeconds);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the room.');
    } finally {
      setStarting(false);
    }
  };

  const handleLeave = () => {
    onLeave();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div
        className="themed-card rounded-3xl border p-6"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: themeConfig.textMuted }}>
              {room.visibility === 'public' ? 'Public room' : 'Private room'}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className="font-tech-mono text-3xl font-black tracking-[0.28em]"
                style={{ color: themeConfig.textPrimary }}
              >
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => void copyCode()}
                title="Copy the code"
                className="rounded-lg border p-1.5 transition-colors hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                  color: themeConfig.textSecondary,
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="mt-1 text-[11.5px]" style={{ color: themeConfig.textSecondary }}>
              {copied ? 'Copied — send it to whoever is joining.' : 'Share this code to let others in.'}
            </p>
          </div>

          <div className="text-right">
            <p className="font-arnie text-base font-bold" style={{ color: themeConfig.textPrimary }}>
              {roomTitle(room)}
            </p>
            <p className="mt-0.5 text-[11.5px]" style={{ color: themeConfig.textSecondary }}>
              {draw} items ·{' '}
              {room.config.durationSeconds > 0
                ? `${Math.round(room.config.durationSeconds / 60)} min`
                : 'no clock'}
            </p>
            <p className="mt-0.5 text-[11px]" style={{ color: themeConfig.textMuted }}>
              {room.config.kind === 'drill'
                ? room.config.surprise
                  ? 'Topics drawn at random'
                  : room.config.topicIds.map(topicName).join(' · ')
                : room.config.kind === 'terms'
                  ? room.config.surprise
                    ? 'Definition decks drawn at random'
                    : room.config.termCats.length === 0
                      ? 'Every definition deck'
                      : room.config.termCats
                          .map((id) => termDecks().find((d) => d.id === id)?.name ?? id)
                          .join(' · ')
                  : `${room.config.subject} · ${room.config.month} ${room.config.year} · ${room.config.source}`}
            </p>
          </div>
        </div>

        {room.mode === 'coop' && (
          <p
            className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[11.5px] leading-relaxed"
            style={{ color: themeConfig.textPrimary }}
          >
            Co-op: you all share one paper. Split up across the items — whoever gets there first
            answers it, and if two of you disagree the choice with the most picks wins.
          </p>
        )}
        {room.mode === 'versus' && (
          <p
            className="mt-4 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-2 text-[11.5px] leading-relaxed"
            style={{ color: themeConfig.textPrimary }}
          >
            Versus: same paper, your own score. You will see which items your opponent has answered
            as you go, but never what they picked.
          </p>
        )}
      </div>

      <div
        className="themed-card rounded-3xl border p-6"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <h3 className="flex items-center gap-2 font-arnie text-base font-bold" style={{ color: themeConfig.textPrimary }}>
          <Users className="h-4 w-4 text-emerald-400" />
          Players
          <span
            className="rounded-full border px-2 py-0.5 font-tech-mono text-[10px]"
            style={{
              backgroundColor: themeConfig.bgCardSubtle,
              borderColor: themeConfig.border,
              color: themeConfig.textSecondary,
            }}
          >
            {activePlayers.length}
          </span>
        </h3>

        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {players.map((p) => {
            const stale = isPlayerStale(p);
            return (
              <li
                key={p.uid}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${stale ? 'opacity-60' : ''}`}
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                }}
              >
                {p.photoURL ? (
                  <img src={p.photoURL} alt="" className="h-8 w-8 rounded-full object-cover" />
                ) : (
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-bold"
                    style={{
                      backgroundColor: themeConfig.bgCard,
                      borderColor: themeConfig.border,
                      color: themeConfig.textPrimary,
                    }}
                  >
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold" style={{ color: themeConfig.textPrimary }}>
                  {p.name}
                  {p.uid === uid && <span className="ml-1 text-[10px]" style={{ color: themeConfig.textMuted }}>(you)</span>}
                </span>
                {p.isHost && (
                  <span
                    className="rounded border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider"
                    style={{
                      borderColor: `${themeConfig.accent}66`,
                      backgroundColor: themeConfig.accentBadge,
                      color: themeConfig.accent,
                    }}
                  >
                    host
                  </span>
                )}
                {stale ? (
                  <span className="text-[9.5px] uppercase tracking-wider" style={{ color: themeConfig.textMuted }}>away</span>
                ) : (
                  <Wifi className="h-3 w-3 text-emerald-500/80" />
                )}
              </li>
            );
          })}
        </ul>

        {error && (
          <p
            className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11.5px]"
            style={{ color: themeConfig.category === 'dark' ? '#fecdd3' : '#be123c' }}
          >
            {error}
          </p>
        )}

        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4"
          style={{ borderColor: themeConfig.border }}
        >
          <button
            type="button"
            onClick={() => void handleLeave()}
            className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: themeConfig.bgCardSubtle,
              borderColor: themeConfig.border,
              color: themeConfig.textSecondary,
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            {isHost ? 'Close the room' : 'Leave'}
          </button>

          {isHost ? (
            <div className="flex items-center gap-2">
              {room.mode === 'versus' && activePlayers.length < 2 && (
                <span className="text-[11px]" style={{ color: themeConfig.textMuted }}>
                  Versus needs one more player.
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleStart()}
                disabled={!canStart || starting}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
              >
                {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Start
              </button>
            </div>
          ) : (
            <span className="text-[11.5px]" style={{ color: themeConfig.textMuted }}>
              Waiting for {room.hostName} to start…
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
