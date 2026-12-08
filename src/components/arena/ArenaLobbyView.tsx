import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Loader2,
  LogOut,
  Play,
  Shield,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { buildLivePaper, expectedItemCount } from '../../data/livePaper';
import { watchIndividualTopicLocks } from '../../data/topicLocks';
import type { LiveRoom } from '../../data/liveRoom';
import type {
  AdventurerProfile,
  AppraisalSnapshot,
  ArenaBattleState,
  ArenaTeam,
  BotDifficulty,
} from '../../data/arenaTypes';
import {
  beginArenaAppraisalPhase,
  configureArenaLobby,
  joinOrSyncArenaPlayer,
  togglePlayerReady,
} from '../../services/arenaRooms';
import { AppraisalCard, AppraisalModal } from './AppraisalCard';

const BANNERS_IMG = '/src/assets/images/crimson_azure_banners_1796095446280.jpg';

interface ArenaLobbyViewProps {
  room: LiveRoom;
  arenaState: ArenaBattleState;
  profile: AdventurerProfile;
  onOpenSanctum: () => void;
  onLeave: () => void;
}

export const ArenaLobbyView: React.FC<ArenaLobbyViewProps> = ({
  room,
  arenaState,
  profile,
  onOpenSanctum,
  onLeave,
}) => {
  const { isAdmin } = useAuth();
  const { themeConfig } = useTheme();
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);
  const [lockedTopicIds, setLockedTopicIds] = useState<string[]>([]);

  useEffect(() => watchIndividualTopicLocks((state) => setLockedTopicIds(state.lockedTopicIds)), []);
  const excludedTopicIds = isAdmin ? [] : lockedTopicIds;

  const isHost = room.hostId === profile.uid;
  const playersList = Object.values(arenaState.players);
  const redPlayers = playersList.filter((p) => p.team === 'red');
  const bluePlayers = playersList.filter((p) => p.team === 'blue');
  const me = arenaState.players[profile.uid];
  const drawCount = expectedItemCount(room.config, excludedTopicIds);

  const redHumans = redPlayers.filter((p) => !p.isBot).length;
  const blueHumans = bluePlayers.filter((p) => !p.isBot).length;
  const redFull = redHumans >= arenaState.teamSizeCap;
  const blueFull = blueHumans >= arenaState.teamSizeCap;

  const canStart = isHost && redPlayers.length >= 1 && bluePlayers.length >= 1;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  const handleSwitchTeam = async (team: ArenaTeam) => {
    setError(null);
    const res = await joinOrSyncArenaPlayer(room.code, profile, isHost, team);
    if (res.error) setError(res.error);
  };

  const handleLobbyConfig = async (
    patch: Partial<{ teamSizeCap: number; allowBots: boolean; botDifficulty: BotDifficulty }>
  ) => {
    if (!isHost) return;
    await configureArenaLobby(room.code, {
      teamSizeCap: patch.teamSizeCap ?? arenaState.teamSizeCap,
      allowBots: patch.allowBots ?? arenaState.allowBots,
      botDifficulty: patch.botDifficulty ?? arenaState.botDifficulty,
    });
  };

  const handleStart = async () => {
    if (!canStart || starting) return;
    setStarting(true);
    setError(null);
    try {
      const paper = buildLivePaper(room.config, Math.random, excludedTopicIds);
      if (paper.length === 0) {
        setError('This question configuration yielded 0 items (or selected topics are currently locked).');
        return;
      }
      await beginArenaAppraisalPhase(
        room.code,
        paper.map((q) => q.id),
        paper[0]?.subject
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start Arena duel.');
    } finally {
      setStarting(false);
    }
  };

  const handleLeave = () => {
    onLeave();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header Banner */}
      <div
        className="themed-card relative overflow-hidden rounded-2xl border p-6"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <img
          src={BANNERS_IMG}
          alt="Crimson Vanguard vs Azure Citadel Banners"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            themeConfig.category === 'light' ? 'opacity-10' : 'opacity-20'
          }`}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium" style={{ color: themeConfig.accent }}>
              Guild Arena Lobby · {room.visibility === 'public' ? 'Public' : 'Private'} ·{' '}
              {drawCount} Shared Questions
            </p>
            <div className="mt-1 flex items-center gap-2.5">
              <h2 className="font-guild text-2xl font-bold" style={{ color: themeConfig.textPrimary }}>
                Room {room.code}
              </h2>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="rounded-lg border p-1.5 transition-opacity hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                  color: themeConfig.textSecondary,
                }}
                title="Copy room code"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1 text-xs" style={{ color: themeConfig.textSecondary }}>
              Answer first for 100% strikes — enemy replies hit for 50%, and interrupted follow-ups
              hit for 25%. Finishing all team strikes before opponents hit skips their turn unless a
              teammate misses and grants a Counter-Attack. (MSTC: 4m · HPGE/PSAD: 4.8m)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSanctum}
              className="flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                borderColor: `${themeConfig.accent}66`,
                backgroundColor: themeConfig.accentBadge,
                color: themeConfig.accent,
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Sanctum & Skill Tree ({profile.skillPoints} SP)
            </button>
          </div>
        </div>
      </div>

      {/* Host Arena Match Settings */}
      {isHost && (
        <div
          className="themed-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-3.5"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold" style={{ color: themeConfig.textSecondary }}>
              Team Format:
            </span>
            <div
              className="flex items-center gap-1 rounded-lg border p-1"
              style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
            >
              {[1, 2, 3, 4].map((cap) => {
                const active = arenaState.teamSizeCap === cap;
                return (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => void handleLobbyConfig({ teamSizeCap: cap })}
                    className="rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer"
                    style={
                      active
                        ? { backgroundColor: themeConfig.accent, color: themeConfig.accentText }
                        : { color: themeConfig.textSecondary }
                    }
                  >
                    {cap}v{cap}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => void handleLobbyConfig({ allowBots: !arenaState.allowBots })}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                arenaState.allowBots
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : ''
              }`}
              style={
                arenaState.allowBots
                  ? undefined
                  : {
                      borderColor: themeConfig.border,
                      backgroundColor: themeConfig.bgCardSubtle,
                      color: themeConfig.textSecondary,
                    }
              }
            >
              <Bot className="h-3.5 w-3.5" />
              AI Guild Bots: {arenaState.allowBots ? 'Enabled' : 'Off'}
            </button>

            {arenaState.allowBots && (
              <select
                value={arenaState.botDifficulty}
                onChange={(e) =>
                  void handleLobbyConfig({ botDifficulty: e.target.value as BotDifficulty })
                }
                className="rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                style={{
                  borderColor: themeConfig.border,
                  backgroundColor: themeConfig.bgCardSubtle,
                  color: themeConfig.textPrimary,
                }}
              >
                <option value="Novice">Bots: Novice</option>
                <option value="Veteran">Bots: Veteran</option>
                <option value="Grandmaster">Bots: Grandmaster</option>
              </select>
            )}
          </div>
        </div>
      )}

      {/* Two Teams Roster */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Crimson Vanguard */}
        <div
          className="themed-card rounded-2xl border p-5"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: 'rgba(244, 63, 94, 0.38)',
          }}
        >
          <div
            className="flex items-center justify-between gap-2 border-b pb-3"
            style={{ borderColor: themeConfig.border }}
          >
            <div>
              <h3 className="flex items-center gap-2 font-guild text-base font-bold text-rose-400">
                <Swords className="h-4 w-4" />
                Crimson Vanguard
              </h3>
              <p className="font-tech-mono text-xs tabular-nums" style={{ color: themeConfig.textMuted }}>
                {redPlayers.length}/{arenaState.teamSizeCap} Combatants · Team HP{' '}
                {arenaState.red.maxHp}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSwitchTeam('red')}
              disabled={me?.team === 'red' || redFull}
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {me?.team === 'red' ? 'Your Team' : redFull ? 'Team Full' : 'Join Crimson'}
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {redPlayers.length === 0 ? (
              <p className="py-6 text-center text-xs" style={{ color: themeConfig.textMuted }}>
                Waiting for Crimson Vanguard fighters…
              </p>
            ) : (
              redPlayers.map((p) => (
                <AppraisalCard
                  key={p.uid}
                  snapshot={p.appraisal}
                  compact
                  onInspect={(snap) => setInspected(snap)}
                />
              ))
            )}
          </div>
        </div>

        {/* Azure Citadel */}
        <div
          className="themed-card rounded-2xl border p-5"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: 'rgba(14, 165, 233, 0.38)',
          }}
        >
          <div
            className="flex items-center justify-between gap-2 border-b pb-3"
            style={{ borderColor: themeConfig.border }}
          >
            <div>
              <h3 className="flex items-center gap-2 font-guild text-base font-bold text-sky-400">
                <Shield className="h-4 w-4" />
                Azure Citadel
              </h3>
              <p className="font-tech-mono text-xs tabular-nums" style={{ color: themeConfig.textMuted }}>
                {bluePlayers.length}/{arenaState.teamSizeCap} Combatants · Team HP{' '}
                {arenaState.blue.maxHp}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSwitchTeam('blue')}
              disabled={me?.team === 'blue' || blueFull}
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {me?.team === 'blue' ? 'Your Team' : blueFull ? 'Team Full' : 'Join Azure'}
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {bluePlayers.length === 0 ? (
              <p className="py-6 text-center text-xs" style={{ color: themeConfig.textMuted }}>
                Waiting for Azure Citadel challengers…
              </p>
            ) : (
              bluePlayers.map((p) => (
                <AppraisalCard
                  key={p.uid}
                  snapshot={p.appraisal}
                  compact
                  onInspect={(snap) => setInspected(snap)}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </p>
      )}

      {/* Footer Actions */}
      <div
        className="themed-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <button
          type="button"
          onClick={() => void handleLeave()}
          className="flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85 cursor-pointer"
          style={{
            borderColor: themeConfig.border,
            backgroundColor: themeConfig.bgCardSubtle,
            color: themeConfig.textSecondary,
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          {isHost ? 'Close Room' : 'Leave Room'}
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {me && (
            <button
              type="button"
              onClick={() => void togglePlayerReady(room.code, profile.uid)}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                me.ready ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300' : ''
              }`}
              style={
                me.ready
                  ? undefined
                  : {
                      borderColor: themeConfig.border,
                      backgroundColor: themeConfig.bgCardSubtle,
                      color: themeConfig.textSecondary,
                    }
              }
            >
              <Users className="h-3.5 w-3.5" />
              {me.ready ? 'Ready' : 'Mark Ready'}
            </button>
          )}

          {isHost ? (
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={!canStart || starting}
              className="flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Start Match
            </button>
          ) : (
            <span className="text-xs" style={{ color: themeConfig.textMuted }}>
              Waiting for {room.hostName} to start the match…
            </span>
          )}
        </div>
      </div>

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
