import React from 'react';
import { Eye, Shield, Sparkles, Swords, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  getRoleById,
  getSpeciesById,
  RARITY_COLORS,
} from '../../data/arenaCatalog';
import { computeGuildRank, RANK_THRESHOLDS, SSS_COMBAT_POWER } from '../../data/arenaRankings';
import type { AppraisalSnapshot } from '../../data/arenaTypes';

const CREST_IMG = '/src/assets/images/appraisal_scroll_crest_1796095445609.jpg';

interface AppraisalCardProps {
  snapshot: AppraisalSnapshot;
  compact?: boolean;
  onInspect?: (snapshot: AppraisalSnapshot) => void;
  onClose?: () => void;
}

interface AppraisedAttributesListProps {
  snapshot: AppraisalSnapshot;
  trackBackgroundColor?: string;
}

export const AppraisedAttributesList: React.FC<AppraisedAttributesListProps> = ({
  snapshot,
  trackBackgroundColor,
}) => {
  const { themeConfig } = useTheme();
  const rankMeta =
    RANK_THRESHOLDS.find((r) => r.rank === snapshot.rankTier) ?? RANK_THRESHOLDS[0];
  const trackBg = trackBackgroundColor ?? themeConfig.bgCardSubtle;

  const statRows: { label: string; value: number; max: number; suffix?: string }[] = [
    { label: 'HP', value: snapshot.stats.hp, max: 2600 },
    { label: 'MP', value: snapshot.stats.mp, max: 460 },
    { label: 'ATK', value: snapshot.stats.atk, max: 190 },
    { label: 'DEF', value: snapshot.stats.def, max: 140 },
    { label: 'SPD', value: snapshot.stats.spd, max: 130 },
    { label: 'INT', value: snapshot.stats.intel, max: 160 },
    { label: 'CRIT', value: snapshot.stats.critPct, max: 75, suffix: '%' },
  ];

  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: themeConfig.textSecondary }}>
        <Swords className="h-3.5 w-3.5" style={{ color: themeConfig.accent }} />
        Appraised Attributes
      </h4>
      <div className="space-y-1.5">
        {statRows.map((row) => {
          const pct = Math.min(100, Math.round((row.value / row.max) * 100));
          return (
            <div key={row.label} className="flex items-center gap-2 text-xs">
              <span className="w-10 font-tech-mono text-[11px]" style={{ color: themeConfig.textMuted }}>
                {row.label}
              </span>
              <div
                className="h-2 flex-1 overflow-hidden rounded"
                style={{ backgroundColor: trackBg }}
              >
                <div
                  className="h-full rounded transition-all"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: rankMeta.accentHex,
                  }}
                />
              </div>
              <span className="w-12 text-right font-tech-mono text-[11px] tabular-nums" style={{ color: themeConfig.textPrimary }}>
                {row.value}
                {row.suffix ?? ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AppraisalCard: React.FC<AppraisalCardProps> = ({
  snapshot,
  compact = false,
  onInspect,
  onClose,
}) => {
  const { themeConfig } = useTheme();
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
        className="themed-card group w-full rounded-xl border p-3 text-left transition-colors cursor-pointer"
        style={{
          backgroundColor: themeConfig.bgCardSubtle,
          borderColor: isRed ? 'rgba(244, 63, 94, 0.35)' : 'rgba(14, 165, 233, 0.35)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-guild text-sm font-bold tabular-nums"
              style={{
                borderColor: `${rankMeta.accentHex}66`,
                color: rankMeta.accentHex,
                backgroundColor: themeConfig.bgCard,
              }}
            >
              {snapshot.rankTier}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold" style={{ color: themeConfig.textPrimary }}>
                {snapshot.name}
              </p>
              <p className="truncate text-[11px]" style={{ color: themeConfig.textSecondary }}>
                {species.name} · {role.name} ·{' '}
                <span className="font-tech-mono tabular-nums" style={{ color: themeConfig.accent }}>
                  CP {snapshot.stats.combatPower}
                </span>
              </p>
            </div>
          </div>
          <span
            className="flex items-center gap-1 text-[11px] font-medium shrink-0"
            style={{ color: themeConfig.textMuted }}
          >
            <Eye className="h-3.5 w-3.5" />
            Appraise
          </span>
        </div>
      </button>
    );
  }

  const rankInfo = computeGuildRank(snapshot.stats.combatPower);
  const rankBonusPct = snapshot.stats.rankPromotionBonusPct ?? rankInfo.attributeBonusPct;

  return (
    <div
      className="themed-card rounded-2xl border p-5"
      style={{
        backgroundColor: themeConfig.bgCard,
        borderColor: themeConfig.border,
        color: themeConfig.textPrimary,
      }}
    >
      <div
        className="flex flex-wrap items-start justify-between gap-4 border-b pb-4"
        style={{ borderColor: themeConfig.border }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div
            className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border bg-slate-950"
            style={{ borderColor: `${themeConfig.accent}66` }}
          >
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
              className="preserve-light-text absolute inset-0 flex items-center justify-center bg-slate-950/60 font-guild text-xl font-extrabold tabular-nums"
              style={{ color: rankMeta.accentHex }}
            >
              {snapshot.rankTier}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium" style={{ color: themeConfig.accent }}>
              Isekai Appraisal · {rankMeta.title}
            </p>
            <h3 className="truncate font-guild text-xl font-bold" style={{ color: themeConfig.textPrimary }}>
              {snapshot.name}
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: themeConfig.textSecondary }}>
              {species.name} · {role.name} ({role.epithet}) ·{' '}
              <span className={isRed ? 'text-rose-400' : 'text-sky-400'}>
                {isRed ? 'Crimson Vanguard' : 'Azure Citadel'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-nowrap items-start gap-3">
          <div className="text-right whitespace-nowrap">
            <p className="text-[11px]" style={{ color: themeConfig.textMuted }}>
              Combat Power
            </p>
            <p className="font-tech-mono text-2xl font-bold tabular-nums" style={{ color: themeConfig.accent }}>
              {snapshot.stats.combatPower.toLocaleString()}
            </p>
            {Boolean(snapshot.stats.combatPowerPenalty) && (
              <p className="font-tech-mono text-[10.5px] tabular-nums text-rose-400">
                (-{snapshot.stats.combatPowerPenalty} CP re-spec penalty)
              </p>
            )}
            <p className="mt-0.5 font-tech-mono text-[11px] tabular-nums" style={{ color: themeConfig.textMuted }}>
              {snapshot.wins}W-{snapshot.losses}L · {snapshot.winRatePct}% WR ·{' '}
              {snapshot.avgSolveSeconds > 0 ? `${snapshot.avgSolveSeconds}s avg` : 'New'}
            </p>
            {(snapshot.trainingPoints ?? 0) > 0 && (
              <p
                title="Credit from by-topic drills and Gillesania papers. Raises HP, ATK, DEF, SPD, INT and crit without affecting Arena match CP."
                className="mt-0.5 font-tech-mono text-[10.5px] tabular-nums text-emerald-500"
              >
                {snapshot.trainingPoints} TP · training ground
              </p>
            )}
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close appraisal"
              className="shrink-0 rounded-lg border p-1.5 transition-opacity hover:opacity-85 cursor-pointer"
              style={{
                backgroundColor: themeConfig.bgCardSubtle,
                borderColor: themeConfig.border,
                color: themeConfig.textSecondary,
              }}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Rank Promotion Progress & +10% Multiplier */}
      <div
        className="mt-3.5 rounded-xl border px-3.5 py-2.5"
        style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <span className="font-semibold" style={{ color: themeConfig.textPrimary }}>
            Rank {rankInfo.rank} ·{' '}
            <span className="font-tech-mono text-emerald-400">
              +{rankBonusPct}% All Attributes
            </span>
          </span>
          <span className="font-tech-mono tabular-nums" style={{ color: themeConfig.textSecondary }}>
            {rankInfo.nextRank && rankInfo.nextCp
              ? `${rankInfo.combatPower.toLocaleString()} / ${rankInfo.nextCp.toLocaleString()} CP to Rank ${rankInfo.nextRank} (+10% stats)`
              : `${rankInfo.combatPower.toLocaleString()} / ${SSS_COMBAT_POWER.toLocaleString()} CP · Peak SSS`}
          </span>
        </div>
        <div
          className="mt-1.5 h-1.5 w-full overflow-hidden rounded"
          style={{ backgroundColor: themeConfig.bgCard }}
        >
          <div
            className="h-full rounded transition-all"
            style={{ width: `${rankInfo.progressPct}%`, backgroundColor: rankMeta.accentHex }}
          />
        </div>
      </div>

      {/* Attributes */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <AppraisedAttributesList snapshot={snapshot} />

        <div className="space-y-3">
          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: themeConfig.textSecondary }}>
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              Racial Trait & Role Mastery
            </h4>
            <div className="mt-2 space-y-2 text-xs">
              <div
                className="rounded-lg border p-2.5"
                style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
              >
                <p className="font-semibold" style={{ color: themeConfig.textPrimary }}>
                  {species.name} · {species.passiveName}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                  {species.passiveDescription}
                </p>
              </div>
              <div
                className="rounded-lg border p-2.5"
                style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
              >
                <p className="font-semibold" style={{ color: themeConfig.textPrimary }}>
                  {role.name} · {role.masteryName}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                  {role.masteryDescription}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equipped Active Skills */}
      <div className="mt-4 border-t pt-4" style={{ borderColor: themeConfig.border }}>
        <h4 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: themeConfig.textSecondary }}>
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
                  <span className="truncate font-semibold" style={{ color: themeConfig.textPrimary }}>
                    {sk.name}
                  </span>
                  <span className={`font-tech-mono text-[11px] tabular-nums ${colors.text}`}>
                    Lv.{sk.level}
                  </span>
                </div>
                <p className="mt-1 text-[11px]" style={{ color: themeConfig.textSecondary }}>
                  {sk.rarity} ·{' '}
                  {sk.roleId === 'universal' ? 'Universal' : `${sk.roleId} art`}
                  {sk.isOffRole && (
                    <span className="text-rose-400"> · 50% Off-Role Penalty</span>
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
  const { themeConfig } = useTheme();
  if (!snapshot) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Appraisal of ${snapshot.name}`}
    >
      <div
        className="themed-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: themeConfig.border,
          color: themeConfig.textPrimary,
        }}
      >
        <AppraisalCard snapshot={snapshot} onClose={onClose} />
      </div>
    </div>
  );
};
