import React, { useEffect, useState } from 'react';
import { ArrowRight, Eye, Shield, Swords } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { getRoleById, getSpeciesById, RARITY_COLORS } from '../../data/arenaCatalog';
import { computeGuildRank, RANK_THRESHOLDS } from '../../data/arenaRankings';
import type { AppraisalSnapshot, ArenaBattleState } from '../../data/arenaTypes';
import { APPRAISAL_DURATION_MS, enterArenaLiveCombat } from '../../services/arenaRooms';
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
  const [remainingMs, setRemainingMs] = useState(() =>
    arenaState.appraisalEndsAt > 0
      ? Math.max(0, arenaState.appraisalEndsAt - Date.now())
      : APPRAISAL_DURATION_MS
  );
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const remMs =
        arenaState.appraisalEndsAt > 0
          ? Math.max(0, arenaState.appraisalEndsAt - now)
          : APPRAISAL_DURATION_MS;
      setRemainingMs(remMs);
      const shouldEnter =
        arenaState.appraisalEndsAt > 0 &&
        !entering &&
        (isHost ? remMs === 0 : now > arenaState.appraisalEndsAt + 2500);
      if (shouldEnter) {
        setEntering(true);
        void enterArenaLiveCombat(roomCode).catch(() => setEntering(false));
      }
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [arenaState.appraisalEndsAt, isHost, roomCode, entering]);

  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const countdownPct = Math.min(
    100,
    Math.max(0, Math.round((remainingMs / APPRAISAL_DURATION_MS) * 100))
  );

  const players = Object.values(arenaState.players);
  const red = players.filter((p) => p.team === 'red');
  const blue = players.filter((p) => p.team === 'blue');

  const renderRoster = (teamList: typeof red, accent: 'red' | 'blue') => (
    <div className="space-y-3">
      {teamList.map((p) => {
        const snap = p.appraisal;
        const role = getRoleById(snap.roleId);
        const species = getSpeciesById(snap.speciesId);
        const rankMeta =
          RANK_THRESHOLDS.find((r) => r.rank === snap.rankTier) ?? RANK_THRESHOLDS[0];
        const rankInfo = computeGuildRank(snap.stats.combatPower);
        const bonusPct = snap.stats.rankPromotionBonusPct ?? rankInfo.attributeBonusPct;
        const actorBadge = p.isBot ? 'AI' : p.isHost ? 'Host' : 'Player';

        const attrCells: { label: string; value: string }[] = [
          { label: 'HP', value: String(snap.stats.hp) },
          { label: 'MP', value: String(snap.stats.mp) },
          { label: 'ATK', value: String(snap.stats.atk) },
          { label: 'DEF', value: String(snap.stats.def) },
          { label: 'SPD', value: String(snap.stats.spd) },
          { label: 'INT', value: String(snap.stats.intel) },
          { label: 'CRIT', value: `${snap.stats.critPct}%` },
        ];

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
            <div className="flex items-start justify-between gap-3">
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
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                      {snap.name}
                    </p>
                    <span
                      className="shrink-0 rounded border px-1.5 py-0.5 font-tech-mono text-[10px] font-semibold"
                      style={{
                        borderColor: themeConfig.border,
                        backgroundColor: themeConfig.bgCard,
                        color: p.isBot ? '#fbbf24' : themeConfig.accent,
                      }}
                    >
                      {actorBadge}
                    </span>
                  </div>
                  <p className="truncate text-xs" style={{ color: themeConfig.textSecondary }}>
                    {species.name} · {role.name} · {rankMeta.title}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-tech-mono text-sm font-bold tabular-nums" style={{ color: themeConfig.accent }}>
                  CP {snap.stats.combatPower.toLocaleString()}
                </p>
                <p className="font-tech-mono text-[10.5px] tabular-nums text-emerald-400">
                  +{bonusPct}% Rank Stats · {snap.wins}W-{snap.losses}L
                </p>
              </div>
            </div>

            {/* Full 7-Attribute Appraisal Readout */}
            <div className="mt-2.5 grid grid-cols-7 gap-1">
              {attrCells.map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-md border px-1 py-1 text-center"
                  style={{ borderColor: themeConfig.border, backgroundColor: themeConfig.bgCard }}
                >
                  <p className="font-tech-mono text-[9.5px]" style={{ color: themeConfig.textMuted }}>
                    {cell.label}
                  </p>
                  <p className="font-tech-mono text-[11px] font-bold tabular-nums" style={{ color: themeConfig.textPrimary }}>
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Equipped Skills + Inspect */}
            <div
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-[10.5px]"
              style={{ borderColor: themeConfig.border }}
            >
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                {snap.equippedSkills.map((sk) => {
                  const colors = RARITY_COLORS[sk.rarity];
                  return (
                    <span
                      key={sk.id}
                      className={`truncate rounded border px-1.5 py-0.5 font-medium ${colors.border} ${colors.bg} ${colors.text}`}
                    >
                      {sk.name}
                    </span>
                  );
                })}
              </div>
              <span className="flex items-center gap-1 font-medium shrink-0" style={{ color: themeConfig.accent }}>
                <Eye className="h-3 w-3" />
                Full Appraisal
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
        <div className="relative space-y-2.5">
          <p className="text-xs font-semibold" style={{ color: themeConfig.accent }}>
            10-Second Pre-Match Guild Appraisal · Users, Players &amp; AI Attributes
          </p>
          <h2 className="font-guild text-3xl font-extrabold" style={{ color: themeConfig.textPrimary }}>
            Crimson Vanguard vs. Azure Citadel
          </h2>
          <p className="font-tech-mono text-sm font-bold tabular-nums" style={{ color: themeConfig.textSecondary }}>
            Match starts in {secondsLeft}s
          </p>
          <div
            className="mx-auto h-2 w-full max-w-md overflow-hidden rounded-full border"
            style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
          >
            <div
              className="h-full transition-all duration-200"
              style={{ width: `${countdownPct}%`, backgroundColor: themeConfig.accent }}
            />
          </div>
          {isHost && (
            <div className="pt-1">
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
                Skip Appraisal &amp; Start Now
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
            Crimson Vanguard ({red.length} · {arenaState.red.maxHp} Team HP)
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
            Azure Citadel ({blue.length} · {arenaState.blue.maxHp} Team HP)
          </h3>
          {renderRoster(blue, 'blue')}
        </div>
      </div>

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
