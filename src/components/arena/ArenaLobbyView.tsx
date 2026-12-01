import React, { useState } from 'react';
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
import { buildLivePaper, expectedItemCount } from '../../data/livePaper';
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
import { leaveRoom } from '../../services/liveRooms';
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
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);

  const isHost = room.hostId === profile.uid;
  const playersList = Object.values(arenaState.players);
  const redPlayers = playersList.filter((p) => p.team === 'red');
  const bluePlayers = playersList.filter((p) => p.team === 'blue');
  const me = arenaState.players[profile.uid];
  const drawCount = expectedItemCount(room.config);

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
    await joinOrSyncArenaPlayer(room.code, profile, isHost, team);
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
      const paper = buildLivePaper(room.config);
      if (paper.length === 0) {
        setError('This question configuration yielded 0 items.');
        return;
      }
      await beginArenaAppraisalPhase(
        room.code,
        paper.map((q) => q.id)
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start Arena duel.');
    } finally {
      setStarting(false);
    }
  };

  const handleLeave = async () => {
    await leaveRoom(room.code, profile.uid, isHost, room.phase);
    onLeave();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
        <img
          src={BANNERS_IMG}
          alt="Crimson Vanguard vs Azure Citadel Banners"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-amber-300">
              Guild Arena Lobby · {room.visibility === 'public' ? 'Public' : 'Private'} ·{' '}
              {drawCount} Shared Questions
            </p>
            <div className="mt-1 flex items-center gap-2.5">
              <h2 className="font-guild text-2xl font-bold text-white">
                Room {room.code}
              </h2>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="rounded-lg border border-slate-700 bg-slate-950/80 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                title="Copy room code"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              First team to answer correctly strikes enemy HP. Wrong answers lock your team and
              grant the enemy an Empowered Counter-Attack.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSanctum}
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Sanctum & Skill Tree ({profile.skillPoints} SP)
            </button>
          </div>
        </div>
      </div>

      {/* Host Arena Match Settings */}
      {isHost && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-300">Team Format:</span>
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
              {[1, 2, 3, 4].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => void handleLobbyConfig({ teamSizeCap: cap })}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    arenaState.teamSizeCap === cap
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cap}v{cap}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => void handleLobbyConfig({ allowBots: !arenaState.allowBots })}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                arenaState.allowBots
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400'
              }`}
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
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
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
        <div className="rounded-2xl border border-rose-500/35 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-2 font-guild text-base font-bold text-rose-300">
                <Swords className="h-4 w-4" />
                Crimson Vanguard
              </h3>
              <p className="font-tech-mono text-xs tabular-nums text-slate-400">
                {redPlayers.length}/{arenaState.teamSizeCap} Combatants · Team HP{' '}
                {arenaState.red.maxHp}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSwitchTeam('red')}
              disabled={me?.team === 'red'}
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-45 cursor-pointer"
            >
              {me?.team === 'red' ? 'Your Team' : 'Join Crimson'}
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {redPlayers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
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
        <div className="rounded-2xl border border-sky-500/35 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-2 font-guild text-base font-bold text-sky-300">
                <Shield className="h-4 w-4" />
                Azure Citadel
              </h3>
              <p className="font-tech-mono text-xs tabular-nums text-slate-400">
                {bluePlayers.length}/{arenaState.teamSizeCap} Combatants · Team HP{' '}
                {arenaState.blue.maxHp}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSwitchTeam('blue')}
              disabled={me?.team === 'blue'}
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45 cursor-pointer"
            >
              {me?.team === 'blue' ? 'Your Team' : 'Join Azure'}
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {bluePlayers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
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
        <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-4">
        <button
          type="button"
          onClick={() => void handleLeave()}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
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
                me.ready
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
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
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Start Match
            </button>
          ) : (
            <span className="text-xs text-slate-400">
              Waiting for {room.hostName} to start the match…
            </span>
          )}
        </div>
      </div>

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
