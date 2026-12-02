import React, { useEffect, useState } from 'react';
import { ArrowRight, Eye, Shield, Swords } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { getRoleById, getSpeciesById } from '../../data/arenaCatalog';
import { RANK_THRESHOLDS } from '../../data/arenaRankings';
import type { AppraisalSnapshot, ArenaBattleState } from '../../data/arenaTypes';
import { enterArenaLiveCombat } from '../../services/arenaRooms';
import { AppraisalModal } from './AppraisalCard';

const BANNERS_IMG = '/src/assets/images/crimson_azure_banners_1796095446280.jpg';

interface ArenaAppraisalIntroProps {
  roomCode: string;
  isHost: boolean;
  arenaState: ArenaBattleState;
}

export const ArenaAppraisalIntro: React.FC<ArenaAppraisalIntroProps> = ({
  roomCode,
  isHost,
  arenaState,
}) => {
  const { themeConfig } = useTheme();
  const [secondsLeft, setSecondsLeft] = useState(6);
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    const tick = () => {
      const rem = Math.max(0, Math.ceil((arenaState.appraisalEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost && !entering) {
        setEntering(true);
        void enterArenaLiveCombat(roomCode).catch(() => setEntering(false));
      }
    };
    tick();
    const timer = window.setInterval(tick, 350);
    return () => window.clearInterval(timer);
  }, [arenaState.appraisalEndsAt, isHost, roomCode, entering]);

  const players = Object.values(arenaState.players);
  const red = players.filter((p) => p.team === 'red');
  const blue = players.filter((p) => p.team === 'blue');

  const renderRoster = (teamList: typeof red, accent: 'red' | 'blue') => (
    <div className="space-y-2.5">
      {teamList.map((p) => {
        const snap = p.appraisal;
        const role = getRoleById(snap.roleId);
        const species = getSpeciesById(snap.speciesId);
        const rankMeta =
          RANK_THRESHOLDS.find((r) => r.rank === snap.rankTier) ?? RANK_THRESHOLDS[0];
        return (
          <button
            key={p.uid}
            type="button"
            onClick={() => setInspected(snap)}
            className="themed-card w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer"
            style={{
              backgroundColor: themeConfig.bgCardSubtle,
              borderColor:
                accent === 'red' ? 'rgba(244, 63, 94, 0.38)' : 'rgba(14, 165, 233, 0.38)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-guild text-lg font-extrabold tabular-nums"
                  style={{
                    borderColor: `${rankMeta.accentHex}70`,
                    color: rankMeta.accentHex,
                    backgroundColor: themeConfig.bgCard,
                  }}
                >
                  {snap.rankTier}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                    {snap.name}
                  </p>
                  <p className="truncate text-xs" style={{ color: themeConfig.textSecondary }}>
                    {species.name} · {role.name} · {rankMeta.title}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-tech-mono text-sm font-bold tabular-nums" style={{ color: themeConfig.accent }}>
                  CP {snap.stats.combatPower}
                </p>
                <p className="font-tech-mono text-[11px] tabular-nums" style={{ color: themeConfig.textMuted }}>
                  {snap.wins}W · {snap.avgSolveSeconds > 0 ? `${snap.avgSolveSeconds}s` : 'Unranked'}
                </p>
              </div>
            </div>

            <div
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-[11px]"
              style={{ borderColor: themeConfig.border, color: themeConfig.textMuted }}
            >
              <span className="font-tech-mono tabular-nums">
                HP {snap.stats.hp} · MP {snap.stats.mp} · ATK {snap.stats.atk} · DEF{' '}
                {snap.stats.def} · SPD {snap.stats.spd} · INT {snap.stats.intel}
              </span>
              <span className="flex items-center gap-1 font-medium" style={{ color: themeConfig.accent }}>
                <Eye className="h-3 w-3" />
                Inspect
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div
        className="themed-card relative overflow-hidden rounded-2xl border p-6 text-center"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: `${themeConfig.accent}66`,
        }}
      >
        <img
          src={BANNERS_IMG}
          alt="Guild Arena Confrontation"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            themeConfig.category === 'light' ? 'opacity-10' : 'opacity-20'
          }`}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="relative space-y-2">
          <p className="text-xs font-semibold" style={{ color: themeConfig.accent }}>
            Pre-Match Guild Appraisal · Inspect Combatant Status
          </p>
          <h2 className="font-guild text-3xl font-extrabold" style={{ color: themeConfig.textPrimary }}>
            Crimson Vanguard vs. Azure Citadel
          </h2>
          <p className="font-tech-mono text-sm tabular-nums" style={{ color: themeConfig.textSecondary }}>
            Round 1 begins in {secondsLeft}s
          </p>
          {isHost && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  if (entering) return;
                  setEntering(true);
                  void enterArenaLiveCombat(roomCode).catch(() => setEntering(false));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
              >
                Begin Duel Now
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div
          className="themed-card rounded-2xl border p-5"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: 'rgba(244, 63, 94, 0.38)',
          }}
        >
          <h3 className="mb-3 flex items-center gap-2 font-guild text-base font-bold text-rose-400">
            <Swords className="h-4 w-4" />
            Crimson Vanguard ({arenaState.red.maxHp} Team HP)
          </h3>
          {renderRoster(red, 'red')}
        </div>

        <div
          className="themed-card rounded-2xl border p-5"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: 'rgba(14, 165, 233, 0.38)',
          }}
        >
          <h3 className="mb-3 flex items-center gap-2 font-guild text-base font-bold text-sky-400">
            <Shield className="h-4 w-4" />
            Azure Citadel ({arenaState.blue.maxHp} Team HP)
          </h3>
          {renderRoster(blue, 'blue')}
        </div>
      </div>

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
