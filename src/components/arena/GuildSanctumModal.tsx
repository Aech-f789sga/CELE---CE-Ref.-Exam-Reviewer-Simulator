import React, { useMemo, useState } from 'react';
import {
  Check,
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
  getEffectiveSkillMagnitude,
  getRarityCounts,
  getRoleById,
  getSpeciesById,
  RARITY_COLORS,
  ROLES,
  SKILL_RARITIES,
  SPECIES,
} from '../../data/arenaCatalog';
import { buildAppraisalSnapshot } from '../../data/arenaRankings';
import type {
  AdventurerProfile,
  RoleId,
  SkillBranch,
  SkillRarity,
  SpeciesId,
} from '../../data/arenaTypes';
import {
  changeRoleAndSpecies,
  toggleEquipSkill,
  unlockOrUpgradeSkill,
} from '../../services/arenaProfile';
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
  const [tab, setTab] = useState<'skills' | 'build' | 'appraisal'>('skills');
  const [rarityFilter, setRarityFilter] = useState<'All' | SkillRarity>('Common');
  const [branchFilter, setBranchFilter] = useState<'All' | SkillBranch>('All');
  const [roleAffinityOnly, setRoleAffinityOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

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
      if (
        q &&
        !skill.name.toLowerCase().includes(q) &&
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

  const handleSelectRole = async (roleId: RoleId) => {
    if (busy || roleId === profile.roleId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await changeRoleAndSpecies(profile, roleId, profile.speciesId);
      onProfileUpdated(next);
      setFeedback({
        kind: 'ok',
        text: `Switched Role to ${getRoleById(roleId).name}. Starter role skills unlocked.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectSpecies = async (speciesId: SpeciesId) => {
    if (busy || speciesId === profile.speciesId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await changeRoleAndSpecies(profile, profile.roleId, speciesId);
      onProfileUpdated(next);
      setFeedback({
        kind: 'ok',
        text: `Chosen Species: ${getSpeciesById(speciesId).name}. Racial arts ready.`,
      });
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Guild Sanctum and Skill Tree"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="font-guild text-xl font-bold text-white">
              Guild Sanctum & Skill Tree
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {activeSpecies.name} · {activeRole.name} · Rank{' '}
              <span className="font-tech-mono font-bold text-amber-300">
                {profile.rankTier}
              </span>{' '}
              · Skill Points:{' '}
              <span className="font-tech-mono font-bold tabular-nums text-emerald-300">
                {profile.skillPoints} SP
              </span>{' '}
              (+1 SP per match win)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
              {(
                [
                  { id: 'skills', label: `Skill Tree (${ARENA_SKILLS.length})` },
                  { id: 'build', label: 'Role & Species' },
                  { id: 'appraisal', label: 'My Appraisal' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    tab === t.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Sanctum"
              className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`border-b px-6 py-2 text-xs ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'appraisal' && <AppraisalCard snapshot={appraisalSnapshot} />}

          {tab === 'build' && (
            <div className="space-y-6">
              <section>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-guild text-base font-bold text-white">
                    Choose Primary Role (10 Classes)
                  </h3>
                  <p className="text-xs text-amber-300">
                    Main role skills deal 100% power · Off-role skills are reduced by 50%
                  </p>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  {ROLES.map((r) => {
                    const selected = r.id === profile.roleId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => void handleSelectRole(r.id)}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-sm text-white">{r.name}</span>
                          {selected && <Check className="h-4 w-4 text-amber-400" />}
                        </div>
                        <p className="text-[11px] text-amber-300/90">{r.epithet}</p>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                          {r.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="border-t border-slate-800 pt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-guild text-base font-bold text-white">
                    Choose Species (10 Races)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Each species grants innate stat bonuses, a passive, and 2 exclusive racial skills
                  </p>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  {SPECIES.map((s) => {
                    const selected = s.id === profile.speciesId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => void handleSelectSpecies(s.id)}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-sky-400 bg-sky-500/10'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-sm text-white">{s.name}</span>
                          {selected && <UserCheck className="h-4 w-4 text-sky-400" />}
                        </div>
                        <p className="text-[11px] text-sky-300/90">{s.passiveName}</p>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                          {s.passiveDescription}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {tab === 'skills' && (
            <div className="space-y-4">
              {/* Active 4-Skill Bar Summary */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Swords className="h-3.5 w-3.5 text-amber-400" />
                    Active 4-Skill Battle Bar ({profile.equippedSkillIds.length}/4 Equipped)
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Unlocked Skills:{' '}
                    <span className="font-tech-mono tabular-nums text-white">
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
                          <p className="truncate font-semibold text-white">
                            {idx + 1}. {sk.name}
                          </p>
                          <p className="truncate font-tech-mono text-[10.5px] text-slate-400">
                            {sk.manaCost} MP · Lv.{lvl}
                            {eff.isOffRole ? ' · 50% Penalty' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleEquip(id)}
                          className="shrink-0 text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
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
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setRarityFilter('All')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      rarityFilter === 'All'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All ({ARENA_SKILLS.length})
                  </button>
                  {SKILL_RARITIES.map((rarity) => (
                    <button
                      key={rarity}
                      type="button"
                      onClick={() => setRarityFilter(rarity)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        rarityFilter === rarity
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {rarity} ({rarityCounts[rarity]})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search 648 skills (glitch, hint, deflect)..."
                      className="w-64 rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
                    />
                  </div>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value as 'All' | SkillBranch)}
                    className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none"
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
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      roleAffinityOnly
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    {activeRole.name} 100% Only
                  </button>
                </div>
              </div>

              {/* Skill Grid */}
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredSkills.slice(0, 120).map((skill) => {
                  const unlockedLevel = profile.unlockedSkills[skill.id] ?? 0;
                  const equipped = profile.equippedSkillIds.includes(skill.id);
                  const eff = getEffectiveSkillMagnitude(
                    skill,
                    profile.roleId,
                    Math.max(1, unlockedLevel)
                  );
                  const c = RARITY_COLORS[skill.rarity];
                  const wrongSpecies =
                    Boolean(skill.speciesOnly) && skill.speciesOnly !== profile.speciesId;
                  const missingPrereq =
                    Boolean(skill.prereqSkillId) &&
                    !profile.unlockedSkills[skill.prereqSkillId!];

                  return (
                    <div
                      key={skill.id}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 ${c.border} bg-slate-950/70`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className={`text-[11px] font-semibold ${c.text}`}>
                              {skill.rarity} · {skill.branch}
                            </p>
                            <h4 className="mt-0.5 text-sm font-bold text-white">
                              {skill.name}
                            </h4>
                          </div>
                          <span className="font-tech-mono text-xs tabular-nums text-sky-300 shrink-0">
                            {skill.manaCost} MP
                          </span>
                        </div>

                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                          {skill.description}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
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
                              <span className="inline-flex items-center gap-1 font-medium text-rose-300">
                                <ShieldAlert className="h-3 w-3" />
                                50% Off-Role ({eff.magnitude})
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                        <span className="font-tech-mono text-[11px] tabular-nums text-slate-400">
                          {unlockedLevel > 0
                            ? `Lv.${unlockedLevel}/${skill.maxLevel}`
                            : `Cost: ${skill.spCost} SP`}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {unlockedLevel > 0 && !wrongSpecies && (
                            <button
                              type="button"
                              onClick={() => void handleEquip(skill.id)}
                              disabled={busy}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                equipped
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-600'
                              }`}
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
                                profile.skillPoints < skill.spCost
                              }
                              className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                            >
                              {wrongSpecies || missingPrereq ? (
                                <Lock className="h-3 w-3" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              {unlockedLevel > 0 ? `Upgrade (${skill.spCost} SP)` : `Unlock (${skill.spCost} SP)`}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredSkills.length > 120 && (
                <p className="text-center text-xs text-slate-400">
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
