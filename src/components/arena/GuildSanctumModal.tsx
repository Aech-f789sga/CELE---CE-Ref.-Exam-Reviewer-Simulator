import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Hand,
  Lock,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ARENA_SKILLS,
  formatSkillDescription,
  getEffectiveSkillMagnitude,
  getRarityCounts,
  getRoleById,
  getSkillSpCost,
  getSpeciesById,
  RARITY_COLORS,
  ROLES,
  SKILL_RARITIES,
  SPECIES,
} from '../../data/arenaCatalog';
import { playArenaSfx } from '../../data/arenaCombat';
import {
  BLESSING_ALIGNMENT_WEIGHTS,
  BLESSING_RARITY_WEIGHTS,
  buildAppraisalSnapshot,
  computeProfileCombatPower,
  computeProfileGuildRank,
} from '../../data/arenaRankings';
import type {
  AdventurerProfile,
  RoleId,
  SkillBranch,
  SkillDefinition,
  SkillRarity,
  SpeciesId,
} from '../../data/arenaTypes';
import {
  changeRoleAndSpecies,
  confirmInitialBuild,
  performHolyBlessing,
  RESPEC_CP_PENALTY,
  RESPEC_SP_COST,
  toggleEquipSkill,
  unlockOrUpgradeSkill,
} from '../../services/arenaProfile';
import { useTheme } from '../../context/ThemeContext';
import { AppraisalCard } from './AppraisalCard';

interface GuildSanctumModalProps {
  isOpen: boolean;
  profile: AdventurerProfile;
  onProfileUpdated: (next: AdventurerProfile) => void;
  onClose: () => void;
}

const BRANCH_FILTERS: ('All' | SkillBranch)[] = [
  'All',
  'Offense',
  'Arcane & Sabotage',
  'Defense & Reflection',
  'Support & Wisdom',
  'Chronomancy',
  'Racial Arts',
];

export const GuildSanctumModal: React.FC<GuildSanctumModalProps> = ({
  isOpen,
  profile,
  onProfileUpdated,
  onClose,
}) => {
  const { themeConfig } = useTheme();
  const [tab, setTab] = useState<'skills' | 'build' | 'appraisal'>('skills');
  const [rarityFilter, setRarityFilter] = useState<'All' | SkillRarity>('Common');
  const [branchFilter, setBranchFilter] = useState<'All' | SkillBranch>('All');
  const [roleAffinityOnly, setRoleAffinityOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [draftRoleId, setDraftRoleId] = useState<RoleId>(profile.roleId);
  const [draftSpeciesId, setDraftSpeciesId] = useState<SpeciesId>(profile.speciesId);
  const [blessedReveal, setBlessedReveal] = useState<SkillDefinition[] | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftRoleId(profile.roleId);
      setDraftSpeciesId(profile.speciesId);
      setFeedback(null);
      if (!profile.hasSelectedBuild || !profile.hasReceivedBlessing) {
        setTab('build');
      }
    } else {
      setBlessedReveal(null);
    }
  }, [isOpen, profile.roleId, profile.speciesId, profile.hasSelectedBuild, profile.hasReceivedBlessing]);

  const needsInitialBuild = !profile.hasSelectedBuild;
  const needsBlessing = Boolean(profile.hasSelectedBuild) && !profile.hasReceivedBlessing;
  const isOnboardingLocked = needsInitialBuild || needsBlessing || blessedReveal !== null;

  const rarityCounts = useMemo(() => getRarityCounts(), []);
  const activeRole = getRoleById(profile.roleId);
  const activeSpecies = getSpeciesById(profile.speciesId);

  const filteredSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ARENA_SKILLS.filter((skill) => {
      if (rarityFilter !== 'All' && skill.rarity !== rarityFilter) return false;
      if (branchFilter !== 'All' && skill.branch !== branchFilter) return false;
      if (
        roleAffinityOnly &&
        skill.roleId !== profile.roleId &&
        skill.roleId !== 'universal'
      ) {
        return false;
      }
      const liveDesc = formatSkillDescription(
        skill,
        profile.roleId,
        Math.max(1, profile.unlockedSkills[skill.id] ?? 1)
      );
      if (
        q &&
        !skill.name.toLowerCase().includes(q) &&
        !liveDesc.toLowerCase().includes(q) &&
        !skill.description.toLowerCase().includes(q) &&
        !skill.effectType.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      const aUnlocked = profile.unlockedSkills[a.id] ? 1 : 0;
      const bUnlocked = profile.unlockedSkills[b.id] ? 1 : 0;
      if (bUnlocked !== aUnlocked) return bUnlocked - aUnlocked;
      const aMatch = a.roleId === profile.roleId || a.roleId === 'universal' ? 1 : 0;
      const bMatch = b.roleId === profile.roleId || b.roleId === 'universal' ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [rarityFilter, branchFilter, roleAffinityOnly, searchQuery, profile]);

  const appraisalSnapshot = useMemo(
    () => buildAppraisalSnapshot(profile, 'red'),
    [profile]
  );

  if (!isOpen) return null;

  const handleConfirmInitialBuild = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await confirmInitialBuild(profile, draftRoleId, draftSpeciesId);
      onProfileUpdated(next);
      playArenaSfx('skill', true);
      setFeedback({
        kind: 'ok',
        text: `Registered as ${getSpeciesById(draftSpeciesId).name} ${getRoleById(draftRoleId).name}. Now touch the Holy Orb to awaken your 6 starting skills!`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleInvokeHolyOrb = async () => {
    if (busy || profile.hasReceivedBlessing) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { profile: updated, blessedSkills } = await performHolyBlessing(profile);
      onProfileUpdated(updated);
      setBlessedReveal(blessedSkills);
      playArenaSfx('victory', true);
      setFeedback({
        kind: 'ok',
        text: 'Holy Blessing received! Your 6 starting skills have been inscribed in your grimoire.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRespec = async () => {
    if (busy) return;
    if (draftRoleId === profile.roleId && draftSpeciesId === profile.speciesId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await changeRoleAndSpecies(profile, draftRoleId, draftSpeciesId);
      if (res.error) {
        setFeedback({ kind: 'err', text: res.error });
      } else {
        onProfileUpdated(res.profile);
        playArenaSfx('skill', true);
        setFeedback({
          kind: 'ok',
          text: `Switched to ${getSpeciesById(draftSpeciesId).name} ${getRoleById(draftRoleId).name} (-${RESPEC_SP_COST} SP, -${RESPEC_CP_PENALTY} Combat Power).`,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (skillId: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await unlockOrUpgradeSkill(profile, skillId);
      if (res.error) {
        setFeedback({ kind: 'err', text: res.error });
      } else {
        onProfileUpdated(res.profile);
        playArenaSfx('skill', true);
        setFeedback({ kind: 'ok', text: 'Skill upgraded and saved to your grimoire.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEquip = async (skillId: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await toggleEquipSkill(profile, skillId);
      if (res.error) {
        setFeedback({ kind: 'err', text: res.error });
      } else {
        onProfileUpdated(res.profile);
      }
    } finally {
      setBusy(false);
    }
  };

  const buildChanged =
    draftRoleId !== profile.roleId || draftSpeciesId !== profile.speciesId;
  const canAffordRespec = profile.skillPoints >= RESPEC_SP_COST;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Guild Sanctum and Skill Tree"
    >
      <div
        className="themed-card flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: themeConfig.border,
          color: themeConfig.textPrimary,
        }}
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-b px-6 py-4"
          style={{ borderColor: themeConfig.border }}
        >
          <div>
            <h2 className="font-guild text-xl font-bold" style={{ color: themeConfig.textPrimary }}>
              Guild Sanctum & Skill Tree
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: themeConfig.textSecondary }}>
              {needsInitialBuild ? (
                'Step 1 of 2 · Choose your starting Role & Species (free first selection)'
              ) : needsBlessing || blessedReveal ? (
                'Step 2 of 2 · Holy Orb Awakening Ritual'
              ) : (
                <>
                  {activeSpecies.name} · {activeRole.name} · Rank{' '}
                  <span className="font-tech-mono font-bold" style={{ color: themeConfig.accent }}>
                    {profile.rankTier}
                  </span>{' '}
                  ·{' '}
                  <span className="font-tech-mono font-bold tabular-nums" style={{ color: themeConfig.textPrimary }}>
                    {computeProfileCombatPower(profile).toLocaleString()} CP
                  </span>{' '}
                  <span className="font-tech-mono text-emerald-400">
                    (+{computeProfileGuildRank(profile).attributeBonusPct}% stats)
                  </span>{' '}
                  · Skill Points:{' '}
                  <span className="font-tech-mono font-bold tabular-nums text-emerald-400">
                    {profile.skillPoints} SP
                  </span>{' '}
                  (+1 SP per match win)
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isOnboardingLocked && (
              <div
                className="flex items-center gap-1 rounded-lg border p-1"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                }}
              >
                {(
                  [
                    { id: 'skills', label: `Skill Tree (${ARENA_SKILLS.length})` },
                    { id: 'build', label: 'Role & Species' },
                    { id: 'appraisal', label: 'My Appraisal' },
                  ] as const
                ).map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className="whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: themeConfig.accent, color: themeConfig.accentText }
                          : { color: themeConfig.textMuted }
                      }
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Sanctum"
              className="rounded-lg border p-2 transition-opacity hover:opacity-85 cursor-pointer"
              style={{
                backgroundColor: themeConfig.bgCardSubtle,
                borderColor: themeConfig.border,
                color: themeConfig.textSecondary,
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`border-b px-6 py-2 text-xs ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* STEP 2: HOLY AWAKENING ORB & 6-SKILL BLESSING REVEAL */}
          {(needsBlessing || blessedReveal !== null) && !needsInitialBuild && (
            <div className="mx-auto max-w-4xl space-y-6">
              {blessedReveal === null ? (
                <div
                  className="themed-card rounded-2xl border p-8 text-center"
                  style={{
                    backgroundColor: themeConfig.bgCardSubtle,
                    borderColor: `${themeConfig.accent}66`,
                  }}
                >
                  <p
                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                    style={{ color: themeConfig.accent }}
                  >
                    Sanctum Awakening Ritual · {activeSpecies.name} {activeRole.name}
                  </p>
                  <h3 className="mt-2 font-guild text-2xl font-bold" style={{ color: themeConfig.textPrimary }}>
                    Place Your Hand on the Holy Orb
                  </h3>
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                    Touch the Sanctum Orb below to receive a Holy Blessing. Destiny will
                    awaken your first <strong style={{ color: themeConfig.textPrimary }}>6 random skills</strong>{' '}
                    weighted by rarity tier.
                  </p>

                  {/* Interactive Holy Orb */}
                  <div className="my-7 flex justify-center">
                    <button
                      type="button"
                      onClick={() => void handleInvokeHolyOrb()}
                      disabled={busy}
                      aria-label="Place your hand on the Holy Orb to receive 6 starting skills"
                      className="preserve-light-text group relative flex h-44 w-44 flex-col items-center justify-center rounded-full border-2 border-amber-300/80 bg-slate-900 bg-gradient-to-b from-sky-500/45 via-indigo-600/55 to-amber-500/45 shadow-[0_0_50px_rgba(251,191,36,0.28)] transition-transform duration-200 hover:scale-105 hover:border-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60 cursor-pointer motion-reduce:hover:scale-100"
                    >
                      <svg
                        viewBox="0 0 160 160"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        aria-hidden="true"
                      >
                        <defs>
                          <radialGradient id="holyOrbGlow" cx="40%" cy="35%" r="60%">
                            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
                            <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.2" />
                          </radialGradient>
                        </defs>
                        <circle cx="80" cy="80" r="72" fill="url(#holyOrbGlow)" />
                        <circle
                          cx="80"
                          cy="80"
                          r="62"
                          fill="none"
                          stroke="#fde047"
                          strokeOpacity="0.45"
                          strokeWidth="1.5"
                          strokeDasharray="6 6"
                        />
                        <circle
                          cx="60"
                          cy="52"
                          r="12"
                          fill="#ffffff"
                          fillOpacity="0.35"
                        />
                      </svg>
                      <Hand className="preserve-light-text relative h-9 w-9 text-amber-200 transition-transform group-hover:-translate-y-0.5" />
                      <span className="preserve-light-text relative mt-2 font-guild text-sm font-bold text-white">
                        {busy ? 'Blessing…' : 'Touch Holy Orb'}
                      </span>
                      <span className="preserve-light-text relative mt-0.5 text-[10.5px] text-amber-200">
                        Awaken 6 Skills
                      </span>
                    </button>
                  </div>

                  {/* Drop Probability Table */}
                  <div
                    className="mx-auto max-w-2xl space-y-3 rounded-xl border p-4"
                    style={{
                      backgroundColor: themeConfig.bgCard,
                      borderColor: themeConfig.border,
                    }}
                  >
                    <div>
                      <p
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: themeConfig.textMuted }}
                      >
                        Holy Blessing Rarity Probability Weights
                      </p>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {SKILL_RARITIES.map((r) => {
                          const c = RARITY_COLORS[r];
                          return (
                            <div
                              key={r}
                              className={`rounded-lg border px-2 py-2 ${c.border} ${c.bg}`}
                            >
                              <p className={`text-[11px] font-bold ${c.text}`}>{r}</p>
                              <p
                                className="mt-0.5 font-tech-mono text-xs font-bold tabular-nums"
                                style={{ color: themeConfig.textPrimary }}
                              >
                                {BLESSING_RARITY_WEIGHTS[r]}%
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="border-t pt-3" style={{ borderColor: themeConfig.border }}>
                      <p
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: themeConfig.textMuted }}
                      >
                        Role &amp; Species Affinity Resonance
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-2">
                          <p className="truncate text-[11px] font-semibold text-sky-400">
                            {activeSpecies.name} Exclusive
                          </p>
                          <p
                            className="mt-0.5 font-tech-mono text-xs font-bold tabular-nums"
                            style={{ color: themeConfig.textPrimary }}
                          >
                            {BLESSING_ALIGNMENT_WEIGHTS.speciesExclusive}x Rate
                          </p>
                        </div>
                        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-2">
                          <p className="truncate text-[11px] font-semibold text-amber-400">
                            {activeRole.name} Role
                          </p>
                          <p
                            className="mt-0.5 font-tech-mono text-xs font-bold tabular-nums"
                            style={{ color: themeConfig.textPrimary }}
                          >
                            {BLESSING_ALIGNMENT_WEIGHTS.roleAligned}x Rate
                          </p>
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2">
                          <p className="truncate text-[11px] font-semibold text-emerald-400">
                            Universal Arts
                          </p>
                          <p
                            className="mt-0.5 font-tech-mono text-xs font-bold tabular-nums"
                            style={{ color: themeConfig.textPrimary }}
                          >
                            {BLESSING_ALIGNMENT_WEIGHTS.universal}x Rate
                          </p>
                        </div>
                        <div
                          className="rounded-lg border px-2.5 py-2"
                          style={{
                            borderColor: themeConfig.border,
                            backgroundColor: themeConfig.bgCardSubtle,
                          }}
                        >
                          <p
                            className="truncate text-[11px] font-semibold"
                            style={{ color: themeConfig.textSecondary }}
                          >
                            Off-Role Skills
                          </p>
                          <p
                            className="mt-0.5 font-tech-mono text-xs font-bold tabular-nums"
                            style={{ color: themeConfig.textMuted }}
                          >
                            {BLESSING_ALIGNMENT_WEIGHTS.offRole}x Base
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="themed-card space-y-5 rounded-2xl border p-6"
                  style={{
                    backgroundColor: themeConfig.bgCardSubtle,
                    borderColor: `${themeConfig.accent}66`,
                  }}
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
                    style={{ borderColor: themeConfig.border }}
                  >
                    <div>
                      <p
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: themeConfig.accent }}
                      >
                        Holy Blessing Bestowed
                      </p>
                      <h3 className="mt-0.5 font-guild text-xl font-bold" style={{ color: themeConfig.textPrimary }}>
                        Your 6 Awakened Starting Skills
                      </h3>
                      <p className="mt-0.5 text-xs" style={{ color: themeConfig.textSecondary }}>
                        Your 4 highest-tier skills are automatically equipped on your active
                        battle bar. You also start with{' '}
                        <span className="font-tech-mono font-bold text-emerald-400">
                          {profile.skillPoints} SP
                        </span>{' '}
                        to upgrade or unlock more.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBlessedReveal(null);
                        setTab('skills');
                      }}
                      className="flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
                    >
                      <Sparkles className="h-4 w-4" />
                      Enter Guild Sanctum & Skill Tree
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {blessedReveal.map((sk) => {
                      const c = RARITY_COLORS[sk.rarity];
                      const isEquipped = profile.equippedSkillIds.includes(sk.id);
                      const alignLabel = sk.speciesOnly
                        ? `${activeSpecies.name} Exclusive`
                        : sk.roleId === profile.roleId
                        ? `${activeRole.name} Aligned · 100%`
                        : sk.roleId === 'universal'
                        ? 'Universal · 100%'
                        : `${getRoleById(sk.roleId).name} (Off-Role · 50%)`;
                      return (
                        <div
                          key={sk.id}
                          className={`rounded-xl border p-4 ${c.border} ${c.bg}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className={`text-[11px] font-bold ${c.text}`}>
                                {sk.rarity} · {sk.branch}
                              </p>
                              <h4 className="mt-0.5 text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                                {sk.name}
                              </h4>
                            </div>
                            {isEquipped && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                                Equipped
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] font-medium" style={{ color: themeConfig.accent }}>
                            {alignLabel}
                          </p>
                          <p className="mt-2 text-xs leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                            {formatSkillDescription(sk, profile.roleId, 1)}
                          </p>
                          <p
                            className="mt-2 font-tech-mono text-[11px] tabular-nums"
                            style={{ color: themeConfig.textMuted }}
                          >
                            {sk.manaCost} MP · CD {sk.cooldownRounds}r · Lv.1/{sk.maxLevel}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* APPRAISAL TAB */}
          {!isOnboardingLocked && tab === 'appraisal' && (
            <AppraisalCard snapshot={appraisalSnapshot} />
          )}

          {/* ROLE & SPECIES SELECTION (Initial Step 1 OR Re-spec Tab) */}
          {(needsInitialBuild || (!isOnboardingLocked && tab === 'build')) && (
            <div className="space-y-6">
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                  needsInitialBuild ? '' : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                }`}
                style={
                  needsInitialBuild
                    ? {
                        borderColor: `${themeConfig.accent}66`,
                        backgroundColor: themeConfig.accentBadge,
                        color: themeConfig.textPrimary,
                      }
                    : undefined
                }
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    style={{ color: needsInitialBuild ? themeConfig.accent : '#fb7185' }}
                  />
                  <p>
                    {needsInitialBuild ? (
                      <>
                        <strong>First-Time Registration:</strong> Pick your Primary Role and
                        Species below for free. Changing Role or Species afterward costs{' '}
                        <strong>{RESPEC_SP_COST} SP</strong> and reduces Combat Power by{' '}
                        <strong>{RESPEC_CP_PENALTY}</strong>.
                      </>
                    ) : (
                      <>
                        <strong>Guild Re-Spec Penalty:</strong> Switching your Role and/or
                        Species costs{' '}
                        <span className="font-tech-mono font-bold tabular-nums">
                          {RESPEC_SP_COST} SP
                        </span>{' '}
                        and permanently reduces Combat Power by{' '}
                        <span className="font-tech-mono font-bold tabular-nums">
                          {RESPEC_CP_PENALTY} CP
                        </span>
                        .
                      </>
                    )}
                  </p>
                </div>

                {needsInitialBuild ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmInitialBuild()}
                    className="shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
                  >
                    Confirm Role & Species (Free)
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !buildChanged || !canAffordRespec}
                    onClick={() => void handleConfirmRespec()}
                    className="preserve-light-text shrink-0 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    {!buildChanged
                      ? 'Select New Role or Species'
                      : !canAffordRespec
                      ? `Needs ${RESPEC_SP_COST} SP (Have ${profile.skillPoints})`
                      : `Switch Build (${RESPEC_SP_COST} SP · -${RESPEC_CP_PENALTY} CP)`}
                  </button>
                )}
              </div>

              <section>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-guild text-base font-bold" style={{ color: themeConfig.textPrimary }}>
                    Choose Primary Role (10 Classes)
                  </h3>
                  <p className="text-xs" style={{ color: themeConfig.accent }}>
                    Main role skills deal 100% power · Off-role skills are reduced by 50%
                  </p>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  {ROLES.map((r) => {
                    const selected = r.id === draftRoleId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setDraftRoleId(r.id)}
                        aria-pressed={selected}
                        className="rounded-xl border p-3 text-left transition-colors cursor-pointer"
                        style={
                          selected
                            ? {
                                borderColor: themeConfig.accent,
                                backgroundColor: themeConfig.accentBadge,
                              }
                            : {
                                borderColor: themeConfig.border,
                                backgroundColor: themeConfig.bgCardSubtle,
                              }
                        }
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-sm" style={{ color: themeConfig.textPrimary }}>
                            {r.name}
                          </span>
                          {selected && <Check className="h-4 w-4" style={{ color: themeConfig.accent }} />}
                        </div>
                        <p className="text-[11px]" style={{ color: themeConfig.accent }}>
                          {r.epithet}
                        </p>
                        <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                          {r.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="border-t pt-5" style={{ borderColor: themeConfig.border }}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-guild text-base font-bold" style={{ color: themeConfig.textPrimary }}>
                    Choose Species (10 Races)
                  </h3>
                  <p className="text-xs" style={{ color: themeConfig.textSecondary }}>
                    Each species grants innate stat bonuses, a passive, and 2 exclusive racial skills
                  </p>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  {SPECIES.map((s) => {
                    const selected = s.id === draftSpeciesId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setDraftSpeciesId(s.id)}
                        aria-pressed={selected}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          selected ? 'border-sky-400 bg-sky-500/15' : ''
                        }`}
                        style={
                          selected
                            ? undefined
                            : {
                                borderColor: themeConfig.border,
                                backgroundColor: themeConfig.bgCardSubtle,
                              }
                        }
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-sm" style={{ color: themeConfig.textPrimary }}>
                            {s.name}
                          </span>
                          {selected && <UserCheck className="h-4 w-4 text-sky-400" />}
                        </div>
                        <p className="text-[11px] text-sky-400">{s.passiveName}</p>
                        <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                          {s.passiveDescription}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* SKILL TREE TAB */}
          {!isOnboardingLocked && tab === 'skills' && (
            <div className="space-y-4">
              {/* Active 4-Skill Bar Summary */}
              <div
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: themeConfig.textPrimary }}>
                    <Swords className="h-3.5 w-3.5" style={{ color: themeConfig.accent }} />
                    Active 4-Skill Battle Bar ({profile.equippedSkillIds.length}/4 Equipped)
                  </h3>
                  <span className="text-[11px]" style={{ color: themeConfig.textSecondary }}>
                    Unlocked Skills:{' '}
                    <span className="font-tech-mono tabular-nums font-semibold" style={{ color: themeConfig.textPrimary }}>
                      {Object.keys(profile.unlockedSkills).length}/{ARENA_SKILLS.length}
                    </span>
                  </span>
                </div>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {profile.equippedSkillIds.map((id, idx) => {
                    const sk = ARENA_SKILLS.find((x) => x.id === id);
                    if (!sk) return null;
                    const lvl = profile.unlockedSkills[id] ?? 1;
                    const eff = getEffectiveSkillMagnitude(sk, profile.roleId, lvl);
                    const c = RARITY_COLORS[sk.rarity];
                    return (
                      <div
                        key={id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${c.border} ${c.bg}`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold" style={{ color: themeConfig.textPrimary }}>
                            {idx + 1}. {sk.name}
                          </p>
                          <p className="truncate font-tech-mono text-[10.5px]" style={{ color: themeConfig.textSecondary }}>
                            {sk.manaCost} MP · Lv.{lvl}
                            {eff.isOffRole ? ' · 50% Penalty' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleEquip(id)}
                          className="shrink-0 text-[11px] font-semibold hover:underline cursor-pointer"
                          style={{ color: themeConfig.textMuted }}
                        >
                          Unequip
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="flex flex-wrap items-center gap-1 rounded-lg border p-1"
                  style={{
                    backgroundColor: themeConfig.bgCardSubtle,
                    borderColor: themeConfig.border,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setRarityFilter('All')}
                    className="rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer"
                    style={
                      rarityFilter === 'All'
                        ? { backgroundColor: themeConfig.accent, color: themeConfig.accentText }
                        : { color: themeConfig.textMuted }
                    }
                  >
                    All ({ARENA_SKILLS.length})
                  </button>
                  {SKILL_RARITIES.map((rarity) => (
                    <button
                      key={rarity}
                      type="button"
                      onClick={() => setRarityFilter(rarity)}
                      className="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer"
                      style={
                        rarityFilter === rarity
                          ? { backgroundColor: themeConfig.accent, color: themeConfig.accentText }
                          : { color: themeConfig.textMuted }
                      }
                    >
                      {rarity} ({rarityCounts[rarity]})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5"
                      style={{ color: themeConfig.textMuted }}
                    />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search skills (glitch, hint, deflect)..."
                      className="w-64 rounded-lg border py-1.5 pl-8 pr-3 text-xs focus:outline-none"
                      style={{
                        backgroundColor: themeConfig.bgCardSubtle,
                        borderColor: themeConfig.border,
                        color: themeConfig.textPrimary,
                      }}
                    />
                  </div>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value as 'All' | SkillBranch)}
                    className="rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                    style={{
                      backgroundColor: themeConfig.bgCardSubtle,
                      borderColor: themeConfig.border,
                      color: themeConfig.textPrimary,
                    }}
                  >
                    {BRANCH_FILTERS.map((b) => (
                      <option key={b} value={b}>
                        {b === 'All' ? 'All Branches' : b}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setRoleAffinityOnly((v) => !v)}
                    className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                    style={
                      roleAffinityOnly
                        ? {
                            borderColor: themeConfig.accent,
                            backgroundColor: themeConfig.accentBadge,
                            color: themeConfig.accent,
                          }
                        : {
                            borderColor: themeConfig.border,
                            backgroundColor: themeConfig.bgCardSubtle,
                            color: themeConfig.textMuted,
                          }
                    }
                  >
                    {activeRole.name} 100% Only
                  </button>
                </div>
              </div>

              {/* Skill Grid */}
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredSkills.slice(0, 120).map((skill) => {
                  const unlockedLevel = profile.unlockedSkills[skill.id] ?? 0;
                  const displayLevel = Math.max(1, unlockedLevel);
                  const equipped = profile.equippedSkillIds.includes(skill.id);
                  const eff = getEffectiveSkillMagnitude(
                    skill,
                    profile.roleId,
                    displayLevel
                  );
                  const nextGain = (() => {
                    for (let lv = displayLevel + 1; lv <= skill.maxLevel; lv++) {
                      const cand = getEffectiveSkillMagnitude(skill, profile.roleId, lv);
                      const magUp = cand.magnitude > eff.magnitude;
                      const durUp =
                        cand.durationSeconds !== undefined &&
                        eff.durationSeconds !== undefined &&
                        cand.durationSeconds > eff.durationSeconds;
                      if (magUp || durUp) {
                        return { level: lv, eff: cand };
                      }
                    }
                    return null;
                  })();
                  const spCost = getSkillSpCost(skill, unlockedLevel);
                  const c = RARITY_COLORS[skill.rarity];
                  const wrongSpecies =
                    Boolean(skill.speciesOnly) && skill.speciesOnly !== profile.speciesId;
                  const missingPrereq =
                    Boolean(skill.prereqSkillId) &&
                    !profile.unlockedSkills[skill.prereqSkillId!];

                  return (
                    <div
                      key={skill.id}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 ${c.border}`}
                      style={{ backgroundColor: themeConfig.bgCardSubtle }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className={`text-[11px] font-semibold ${c.text}`}>
                              {skill.rarity} · {skill.branch}
                            </p>
                            <h4 className="mt-0.5 text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                              {skill.name}
                            </h4>
                          </div>
                          <span className="font-tech-mono text-xs tabular-nums text-sky-400 shrink-0">
                            {skill.manaCost} MP
                          </span>
                        </div>

                        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                          {formatSkillDescription(skill, profile.roleId, displayLevel)}
                        </p>

                        {displayLevel < skill.maxLevel && nextGain ? (
                          <p className="mt-1 font-tech-mono text-[10.5px] tabular-nums text-emerald-400">
                            At Lv.{nextGain.level}: Power {eff.magnitude} →{' '}
                            {nextGain.eff.magnitude}
                            {nextGain.eff.durationSeconds !== undefined &&
                            eff.durationSeconds !== undefined
                              ? ` · ${eff.durationSeconds}s → ${nextGain.eff.durationSeconds}s`
                              : ''}
                          </p>
                        ) : displayLevel < skill.maxLevel && eff.isOffRole ? (
                          <p className="mt-1 text-[10.5px]" style={{ color: themeConfig.textMuted }}>
                            50% off-role penalty caps discrete rank at {eff.magnitude} (match Role
                            for higher ranks).
                          </p>
                        ) : null}

                        <div
                          className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]"
                          style={{ color: themeConfig.textMuted }}
                        >
                          <span className="font-tech-mono tabular-nums">
                            CD {skill.cooldownRounds}r
                          </span>
                          <span>·</span>
                          <span>
                            {skill.speciesOnly
                              ? `${getSpeciesById(skill.speciesOnly).name} Only`
                              : skill.roleId === 'universal'
                              ? 'Universal Art'
                              : `Role: ${getRoleById(skill.roleId).name}`}
                          </span>
                          {eff.isOffRole && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                                <ShieldAlert className="h-3 w-3" />
                                50% Off-Role ({eff.magnitude})
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div
                        className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5"
                        style={{ borderColor: themeConfig.border }}
                      >
                        <span
                          className="font-tech-mono text-[11px] tabular-nums"
                          style={{ color: themeConfig.textMuted }}
                        >
                          {unlockedLevel > 0
                            ? `Lv.${unlockedLevel}/${skill.maxLevel}`
                            : `Unlock: ${spCost} SP`}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {unlockedLevel > 0 && !wrongSpecies && (
                            <button
                              type="button"
                              onClick={() => void handleEquip(skill.id)}
                              disabled={busy}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                equipped
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                                  : ''
                              }`}
                              style={
                                equipped
                                  ? undefined
                                  : {
                                      borderColor: themeConfig.border,
                                      backgroundColor: themeConfig.bgCard,
                                      color: themeConfig.textPrimary,
                                    }
                              }
                            >
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          )}

                          {unlockedLevel < skill.maxLevel && (
                            <button
                              type="button"
                              onClick={() => void handleUnlock(skill.id)}
                              disabled={
                                busy ||
                                wrongSpecies ||
                                missingPrereq ||
                                profile.skillPoints < spCost
                              }
                              className="flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                              style={{
                                backgroundColor: themeConfig.accent,
                                color: themeConfig.accentText,
                              }}
                            >
                              {wrongSpecies || missingPrereq ? (
                                <Lock className="h-3 w-3" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              {unlockedLevel > 0
                                ? `Upgrade (${spCost} SP)`
                                : `Unlock (${spCost} SP)`}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredSkills.length > 120 && (
                <p className="text-center text-xs" style={{ color: themeConfig.textMuted }}>
                  Showing first 120 of {filteredSkills.length} matching skills — narrow by
                  Rarity, Branch, or search keyword to view others.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
