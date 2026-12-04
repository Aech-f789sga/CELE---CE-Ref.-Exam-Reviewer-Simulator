import React, { useEffect, useRef, useState } from 'react';
import { Award, Home, Sparkles, Swords, Trophy } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { playArenaSfx, teamLabel } from '../../data/arenaCombat';
import { computeProfileGuildRank, SSS_COMBAT_POWER } from '../../data/arenaRankings';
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
  const { themeConfig } = useTheme();
  const [rewardInfo, setRewardInfo] = useState<{
    spEarned: number;
    cpEarned: number;
    matchupLabel: string;
    rankPromoted: boolean;
  } | null>(null);
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);
  const recordedRef = useRef(false);

  const me = arenaState.players[profile.uid];
  const winnerTeam =
    arenaState.winnerTeam ??
    (arenaState.red.hp >= arenaState.blue.hp ? 'red' : 'blue');
  const didWin = Boolean(me && me.team === winnerTeam);

  const allCombatants = Object.values(arenaState.players);
  const allyCount = me
    ? Math.max(1, allCombatants.filter((p) => p.team === me.team).length)
    : 1;
  const enemyCount = me
    ? Math.max(1, allCombatants.filter((p) => p.team !== me.team).length)
    : 1;

  useEffect(() => {
    if (recordedRef.current || !me) return;
    recordedRef.current = true;
    playArenaSfx(didWin ? 'victory' : 'deflect', true);

    const avgRoundMs =
      me.correctCount > 0 && (me.totalSolveMs ?? 0) > 0
        ? Math.round((me.totalSolveMs ?? 0) / me.correctCount)
        : 9500;

    void recordArenaMatchOutcome(profile, {
      won: didWin,
      allyCount,
      enemyCount,
      correctCount: me.correctCount,
      avgRoundMs,
    }).then((res) => {
      onProfileUpdated(res.profile);
      setRewardInfo({
        spEarned: res.spEarned,
        cpEarned: res.cpEarned,
        matchupLabel: `${allyCount}v${enemyCount} ${didWin ? 'Victory' : 'Defeat'}`,
        rankPromoted: res.rankPromoted,
      });
    });
  }, [didWin, me, allyCount, enemyCount, profile, onProfileUpdated]);

  const playersSorted = allCombatants.sort(
    (a, b) => b.damageDealt - a.damageDealt
  );
  const rankProgress = computeProfileGuildRank(profile);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Victory / Defeat Banner */}
      <div
        className="themed-card rounded-2xl border p-6 text-center"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: `${themeConfig.accent}66` }}
      >
        <Trophy
          className="mx-auto h-10 w-10"
          style={{ color: didWin ? themeConfig.accent : themeConfig.textMuted }}
        />
        <p className="mt-2 text-xs font-semibold" style={{ color: themeConfig.accent }}>
          {teamLabel(winnerTeam)} Victorious
        </p>
        <h2 className="mt-1 font-guild text-3xl font-extrabold" style={{ color: themeConfig.textPrimary }}>
          {didWin ? 'Victory! Spoils Claimed' : 'Match Complete'}
        </h2>
        <p className="mt-1 font-tech-mono text-xs tabular-nums" style={{ color: themeConfig.textSecondary }}>
          Final Team HP · Crimson Vanguard {arenaState.red.hp}/{arenaState.red.maxHp} ·
          Azure Citadel {arenaState.blue.hp}/{arenaState.blue.maxHp}
        </p>

        {/* Skill Point & Rank Award */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-left">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <Sparkles className="h-4 w-4" />
              Skill Tree Progression
            </p>
            <p className="mt-1 font-tech-mono text-lg font-bold tabular-nums" style={{ color: themeConfig.textPrimary }}>
              {rewardInfo?.spEarned ? '+1 Skill Point Earned' : '+0 Skill Points (Loss)'}
            </p>
            <p className="mt-0.5 text-xs" style={{ color: themeConfig.textSecondary }}>
              Available Balance:{' '}
              <span className="font-tech-mono font-bold text-emerald-400">
                {profile.skillPoints} SP
              </span>
            </p>
          </div>

          <div
            className="rounded-xl border p-3.5 text-left"
            style={{
              borderColor: `${themeConfig.accent}55`,
              backgroundColor: themeConfig.accentBadge,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: themeConfig.accent }}>
                <Award className="h-4 w-4" />
                Guild Rank &amp; Combat Power
              </p>
              {rewardInfo && (
                <span className="font-tech-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                  +{rewardInfo.cpEarned} CP ({rewardInfo.matchupLabel})
                </span>
              )}
            </div>
            <p className="mt-1 font-guild text-lg font-bold" style={{ color: themeConfig.textPrimary }}>
              Rank {rankProgress.rank} · {rankProgress.title}
              {rewardInfo?.rankPromoted ? ' (Promoted! +10% Stats)' : ''}
            </p>
            <p className="mt-0.5 font-tech-mono text-[11px] tabular-nums" style={{ color: themeConfig.textSecondary }}>
              {rankProgress.combatPower.toLocaleString()} CP · +{rankProgress.attributeBonusPct}% Rank Stats ·{' '}
              {rankProgress.nextRank && rankProgress.nextCp
                ? `${rankProgress.nextCp.toLocaleString()} CP for Rank ${rankProgress.nextRank}`
                : `${SSS_COMBAT_POWER.toLocaleString()}+ CP SSS Peak`}
            </p>
            <div
              className="mt-1.5 h-2 w-full overflow-hidden rounded"
              style={{ backgroundColor: themeConfig.bgCardSubtle }}
            >
              <div
                className="h-full transition-all"
                style={{ width: `${rankProgress.progressPct}%`, backgroundColor: themeConfig.accent }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Combatant Standings */}
      <div
        className="themed-card rounded-2xl border p-5"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <h3 className="flex items-center gap-2 font-guild text-base font-bold" style={{ color: themeConfig.textPrimary }}>
          <Swords className="h-4 w-4" style={{ color: themeConfig.accent }} />
          Combatant Damage & Skill Summary
        </h3>

        <div className="mt-3 space-y-2">
          {playersSorted.map((p) => (
            <div
              key={p.uid}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
              style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg border font-guild text-sm font-bold"
                  style={{ borderColor: `${themeConfig.accent}66`, color: themeConfig.accent }}
                >
                  {p.appraisal.rankTier}
                </span>
                <div>
                  <button
                    type="button"
                    onClick={() => setInspected(p.appraisal)}
                    className="font-bold hover:underline cursor-pointer"
                    style={{ color: themeConfig.textPrimary }}
                  >
                    {p.name}
                  </button>
                  <p className="text-[11px]" style={{ color: themeConfig.textMuted }}>
                    {teamLabel(p.team)} · {p.appraisal.roleId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 font-tech-mono tabular-nums" style={{ color: themeConfig.textSecondary }}>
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
          className="flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-opacity hover:opacity-85 cursor-pointer"
          style={{
            borderColor: themeConfig.border,
            backgroundColor: themeConfig.bgCard,
            color: themeConfig.textPrimary,
          }}
        >
          <Home className="h-4 w-4" />
          Back to Multiplayer Hub
        </button>

        <button
          type="button"
          onClick={onOpenSanctum}
          className="flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
          style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
        >
          <Sparkles className="h-4 w-4" />
          Spend Skill Points ({profile.skillPoints} SP)
        </button>
      </div>

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
