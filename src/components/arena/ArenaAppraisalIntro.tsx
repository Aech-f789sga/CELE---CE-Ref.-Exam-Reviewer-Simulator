import React, { useEffect, useState } from 'react';
import { ArrowRight, Eye, Shield, Swords } from 'lucide-react';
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
            className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
              accent === 'red'
                ? 'border-rose-500/35 bg-slate-950/80 hover:border-rose-400'
                : 'border-sky-500/35 bg-slate-950/80 hover:border-sky-400'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-guild text-lg font-extrabold tabular-nums"
                  style={{
                    borderColor: `${rankMeta.accentHex}70`,
                    color: rankMeta.accentHex,
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  }}
                >
                  {snap.rankTier}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{snap.name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {species.name} · {role.name} · {rankMeta.title}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-tech-mono text-sm font-bold tabular-nums text-amber-300">
                  CP {snap.stats.combatPower}
                </p>
                <p className="font-tech-mono text-[11px] tabular-nums text-slate-400">
                  {snap.wins}W · {snap.avgSolveSeconds > 0 ? `${snap.avgSolveSeconds}s` : 'Unranked'}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
              <span className="font-tech-mono tabular-nums">
                HP {snap.stats.hp} · MP {snap.stats.mp} · ATK {snap.stats.atk} · DEF{' '}
                {snap.stats.def} · SPD {snap.stats.spd} · INT {snap.stats.intel}
              </span>
              <span className="flex items-center gap-1 font-medium text-amber-300">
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
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center">
        <img
          src={BANNERS_IMG}
          alt="Guild Arena Confrontation"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="relative space-y-2">
          <p className="text-xs font-semibold text-amber-300">
            Pre-Match Guild Appraisal · Inspect Combatant Status
          </p>
          <h2 className="font-guild text-3xl font-extrabold text-white">
            Crimson Vanguard vs. Azure Citadel
          </h2>
          <p className="font-tech-mono text-sm tabular-nums text-slate-300">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Begin Duel Now
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-rose-500/35 bg-slate-900/85 p-5">
          <h3 className="mb-3 flex items-center gap-2 font-guild text-base font-bold text-rose-300">
            <Swords className="h-4 w-4" />
            Crimson Vanguard ({arenaState.red.maxHp} Team HP)
          </h3>
          {renderRoster(red, 'red')}
        </div>

        <div className="rounded-2xl border border-sky-500/35 bg-slate-900/85 p-5">
          <h3 className="mb-3 flex items-center gap-2 font-guild text-base font-bold text-sky-300">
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
