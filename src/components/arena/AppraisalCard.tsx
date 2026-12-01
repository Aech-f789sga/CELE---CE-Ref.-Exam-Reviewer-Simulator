import React from 'react';
import { Eye, Shield, Sparkles, Swords, X } from 'lucide-react';
import {
  getRoleById,
  getSpeciesById,
  RARITY_COLORS,
} from '../../data/arenaCatalog';
import { RANK_THRESHOLDS } from '../../data/arenaRankings';
import type { AppraisalSnapshot } from '../../data/arenaTypes';

const CREST_IMG = '/src/assets/images/appraisal_scroll_crest_1796095445609.jpg';

interface AppraisalCardProps {
  snapshot: AppraisalSnapshot;
  compact?: boolean;
  onInspect?: (snapshot: AppraisalSnapshot) => void;
}

export const AppraisalCard: React.FC<AppraisalCardProps> = ({
  snapshot,
  compact = false,
  onInspect,
}) => {
  const role = getRoleById(snapshot.roleId);
  const species = getSpeciesById(snapshot.speciesId);
  const rankMeta =
    RANK_THRESHOLDS.find((r) => r.rank === snapshot.rankTier) ?? RANK_THRESHOLDS[0];
  const isRed = snapshot.team === 'red';

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => onInspect?.(snapshot)}
        className={`group w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
          isRed
            ? 'border-rose-500/30 bg-slate-950/60 hover:border-rose-400/60'
            : 'border-sky-500/30 bg-slate-950/60 hover:border-sky-400/60'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-guild text-sm font-bold tabular-nums"
              style={{
                borderColor: `${rankMeta.accentHex}66`,
                color: rankMeta.accentHex,
                backgroundColor: 'rgba(15, 23, 42, 0.9)',
              }}
            >
              {snapshot.rankTier}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-slate-100">
                {snapshot.name}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {species.name} · {role.name} ·{' '}
                <span className="font-tech-mono tabular-nums text-amber-300">
                  CP {snapshot.stats.combatPower}
                </span>
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 group-hover:text-amber-300 shrink-0">
            <Eye className="h-3.5 w-3.5" />
            Appraise
          </span>
        </div>
      </button>
    );
  }

  const statRows: { label: string; value: number; max: number; suffix?: string }[] = [
    { label: 'HP', value: snapshot.stats.hp, max: 1400 },
    { label: 'MP', value: snapshot.stats.mp, max: 320 },
    { label: 'ATK', value: snapshot.stats.atk, max: 130 },
    { label: 'DEF', value: snapshot.stats.def, max: 100 },
    { label: 'SPD', value: snapshot.stats.spd, max: 100 },
    { label: 'INT', value: snapshot.stats.intel, max: 110 },
    { label: 'CRIT', value: snapshot.stats.critPct, max: 65, suffix: '%' },
  ];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/95 p-5 text-slate-100">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-amber-500/40 bg-slate-950">
            <img
              src={CREST_IMG}
              alt="Guild Appraisal Crest"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-85"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <span
              className="absolute inset-0 flex items-center justify-center bg-slate-950/55 font-guild text-xl font-extrabold tabular-nums"
              style={{ color: rankMeta.accentHex }}
            >
              {snapshot.rankTier}
            </span>
          </div>
          <div>
            <p className="text-[11px] font-medium text-amber-300">
              Isekai Appraisal · {rankMeta.title}
            </p>
            <h3 className="font-guild text-xl font-bold text-white">{snapshot.name}</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {species.name} · {role.name} ({role.epithet}) ·{' '}
              <span className={isRed ? 'text-rose-300' : 'text-sky-300'}>
                {isRed ? 'Crimson Vanguard' : 'Azure Citadel'}
              </span>
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[11px] text-slate-400">Combat Power</p>
          <p className="font-tech-mono text-2xl font-bold tabular-nums text-amber-300">
            {snapshot.stats.combatPower}
          </p>
          {Boolean(snapshot.stats.combatPowerPenalty) && (
            <p className="font-tech-mono text-[10.5px] tabular-nums text-rose-300">
              (-{snapshot.stats.combatPowerPenalty} CP re-spec penalty)
            </p>
          )}
          <p className="mt-0.5 font-tech-mono text-[11px] tabular-nums text-slate-400">
            {snapshot.wins}W-{snapshot.losses}L · {snapshot.winRatePct}% WR ·{' '}
            {snapshot.avgSolveSeconds > 0 ? `${snapshot.avgSolveSeconds}s avg` : 'New'}
          </p>
          {(snapshot.trainingPoints ?? 0) > 0 && (
            <p
              title="Credit from by-topic drills and Gillesania papers. Raises HP, ATK, DEF, SPD, INT and crit without affecting Arena rank."
              className="mt-0.5 font-tech-mono text-[10.5px] tabular-nums text-emerald-400/90"
            >
              {snapshot.trainingPoints} TP · training ground
            </p>
          )}
        </div>
      </div>

      {/* Attributes */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Swords className="h-3.5 w-3.5 text-amber-400" />
            Appraised Attributes
          </h4>
          <div className="space-y-1.5">
            {statRows.map((row) => {
              const pct = Math.min(100, Math.round((row.value / row.max) * 100));
              return (
                <div key={row.label} className="flex items-center gap-2 text-xs">
                  <span className="w-10 font-tech-mono text-[11px] text-slate-400">
                    {row.label}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full rounded transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: rankMeta.accentHex,
                      }}
                    />
                  </div>
                  <span className="w-12 text-right font-tech-mono text-[11px] tabular-nums text-slate-200">
                    {row.value}
                    {row.suffix ?? ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Racial Trait & Role Mastery
            </h4>
            <div className="mt-2 space-y-2 text-xs text-slate-300">
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                <p className="font-semibold text-slate-100">
                  {species.name} · {species.passiveName}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-400">
                  {species.passiveDescription}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                <p className="font-semibold text-slate-100">
                  {role.name} · {role.masteryName}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-400">
                  {role.masteryDescription}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equipped Active Skills */}
      <div className="mt-4 border-t border-slate-800 pt-4">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
          <Shield className="h-3.5 w-3.5 text-emerald-400" />
          Equipped Active Skills ({snapshot.equippedSkills.length}/4)
        </h4>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {snapshot.equippedSkills.map((sk) => {
            const colors = RARITY_COLORS[sk.rarity];
            return (
              <div
                key={sk.id}
                className={`rounded-lg border p-2.5 text-xs ${colors.border} ${colors.bg}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-100">{sk.name}</span>
                  <span className={`font-tech-mono text-[11px] tabular-nums ${colors.text}`}>
                    Lv.{sk.level}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {sk.rarity} ·{' '}
                  {sk.roleId === 'universal' ? 'Universal' : `${sk.roleId} art`}
                  {sk.isOffRole && (
                    <span className="text-rose-300"> · 50% Off-Role Penalty</span>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface AppraisalModalProps {
  snapshot: AppraisalSnapshot | null;
  onClose: () => void;
}

export const AppraisalModal: React.FC<AppraisalModalProps> = ({ snapshot, onClose }) => {
  if (!snapshot) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Appraisal of ${snapshot.name}`}
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close appraisal"
          className="absolute right-4 top-4 rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
        <AppraisalCard snapshot={snapshot} />
      </div>
    </div>
  );
};
