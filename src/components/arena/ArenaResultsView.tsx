import React, { useEffect, useRef, useState } from 'react';
import { Award, Home, Sparkles, Swords, Trophy } from 'lucide-react';
import { playArenaSfx, teamLabel } from '../../data/arenaCombat';
import { computeGuildRank } from '../../data/arenaRankings';
import type {
  AdventurerProfile,
  AppraisalSnapshot,
  ArenaBattleState,
} from '../../data/arenaTypes';
import { recordArenaMatchOutcome } from '../../services/arenaProfile';
import { AppraisalModal } from './AppraisalCard';

interface ArenaResultsViewProps {
  arenaState: ArenaBattleState;
  profile: AdventurerProfile;
  onProfileUpdated: (next: AdventurerProfile) => void;
  onOpenSanctum: () => void;
  onExit: () => void;
}

export const ArenaResultsView: React.FC<ArenaResultsViewProps> = ({
  arenaState,
  profile,
  onProfileUpdated,
  onOpenSanctum,
  onExit,
}) => {
  const [rewardInfo, setRewardInfo] = useState<{
    spEarned: number;
    rankPromoted: boolean;
  } | null>(null);
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);
  const recordedRef = useRef(false);

  const me = arenaState.players[profile.uid];
  const winnerTeam =
    arenaState.winnerTeam ??
    (arenaState.red.hp >= arenaState.blue.hp ? 'red' : 'blue');
  const didWin = Boolean(me && me.team === winnerTeam);

  useEffect(() => {
    if (recordedRef.current || !me) return;
    recordedRef.current = true;
    playArenaSfx(didWin ? 'victory' : 'deflect', true);

    void recordArenaMatchOutcome(profile, {
      won: didWin,
      correctCount: me.correctCount,
      avgRoundMs: 9500,
    }).then((res) => {
      onProfileUpdated(res.profile);
      setRewardInfo({
        spEarned: res.spEarned,
        rankPromoted: res.rankPromoted,
      });
    });
  }, [didWin, me, profile, onProfileUpdated]);

  const playersSorted = Object.values(arenaState.players).sort(
    (a, b) => b.damageDealt - a.damageDealt
  );
  const rankProgress = computeGuildRank(
    profile.wins,
    profile.avgSolveMs,
    profile.winStreak
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Victory / Defeat Banner */}
      <div className="rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center">
        <Trophy
          className={`mx-auto h-10 w-10 ${
            didWin ? 'text-amber-400' : 'text-slate-400'
          }`}
        />
        <p className="mt-2 text-xs font-semibold text-amber-300">
          {teamLabel(winnerTeam)} Victorious
        </p>
        <h2 className="mt-1 font-guild text-3xl font-extrabold text-white">
          {didWin ? 'Victory! Spoils Claimed' : 'Match Complete'}
        </h2>
        <p className="mt-1 font-tech-mono text-xs tabular-nums text-slate-400">
          Final Team HP · Crimson Vanguard {arenaState.red.hp}/{arenaState.red.maxHp} ·
          Azure Citadel {arenaState.blue.hp}/{arenaState.blue.maxHp}
        </p>

        {/* Skill Point & Rank Award */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5 text-left">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-4 w-4" />
              Skill Tree Progression
            </p>
            <p className="mt-1 font-tech-mono text-lg font-bold tabular-nums text-white">
              {rewardInfo?.spEarned ? '+1 Skill Point Earned' : '+0 Skill Points (Loss)'}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Available Balance:{' '}
              <span className="font-tech-mono font-bold text-emerald-300">
                {profile.skillPoints} SP
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 p-3.5 text-left">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Award className="h-4 w-4" />
              Guild Rank Standing
            </p>
            <p className="mt-1 font-guild text-lg font-bold text-white">
              Rank {rankProgress.rank} · {rankProgress.title}
              {rewardInfo?.rankPromoted ? ' (Promoted!)' : ''}
            </p>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${rankProgress.progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Combatant Standings */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
        <h3 className="flex items-center gap-2 font-guild text-base font-bold text-white">
          <Swords className="h-4 w-4 text-amber-400" />
          Combatant Damage & Skill Summary
        </h3>

        <div className="mt-3 space-y-2">
          {playersSorted.map((p) => (
            <div
              key={p.uid}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 font-guild text-sm font-bold text-amber-300">
                  {p.appraisal.rankTier}
                </span>
                <div>
                  <button
                    type="button"
                    onClick={() => setInspected(p.appraisal)}
                    className="font-bold text-white hover:text-amber-300 cursor-pointer"
                  >
                    {p.name}
                  </button>
                  <p className="text-[11px] text-slate-400">
                    {teamLabel(p.team)} · {p.appraisal.roleId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 font-tech-mono tabular-nums text-slate-300">
                <span>{p.damageDealt} DMG</span>
                <span>{p.healingDone} HEAL</span>
                <span>{p.correctCount} Hits</span>
                <span>{p.skillsCast} Skills</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
        >
          <Home className="h-4 w-4" />
          Back to Multiplayer Hub
        </button>

        <button
          type="button"
          onClick={onOpenSanctum}
          className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          Spend Skill Points ({profile.skillPoints} SP)
        </button>
      </div>

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
