/**
 * Guild Rankings (F -> SSS), Isekai Appraisal calculations, and AI Guild Bots.
 */
import {
  ARENA_SKILLS,
  getEffectiveSkillMagnitude,
  getRoleById,
  getSkillById,
  getSpeciesById,
  ROLES,
  SKILL_RARITIES,
  SPECIES,
} from './arenaCatalog';
import type {
  AdventurerProfile,
  AppraisalSnapshot,
  AppraisalStats,
  ArenaCombatPlayerState,
  ArenaTeam,
  BotDifficulty,
  GuildRank,
  RoleId,
  SkillDefinition,
  SkillRarity,
  SpeciesId,
} from './arenaTypes';

export const GUILD_RANKS: GuildRank[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export const INITIAL_COMBAT_POWER = 300;
export const SSS_COMBAT_POWER = 5000;
export const RANK_PROMOTION_STEP_BONUS = 0.1;

export interface RankThreshold {
  rank: GuildRank;
  /** Minimum Combat Power required to reach this Guild Rank (300 initial -> 5,000 SSS). */
  minCp: number;
  title: string;
  accentHex: string;
}

export const RANK_THRESHOLDS: RankThreshold[] = [
  { rank: 'F', minCp: 300, title: 'Initiate Aspirant', accentHex: '#94a3b8' },
  { rank: 'E', minCp: 550, title: 'Bronze Squire', accentHex: '#a8a29e' },
  { rank: 'D', minCp: 900, title: 'Iron Mercenary', accentHex: '#38bdf8' },
  { rank: 'C', minCp: 1350, title: 'Silver Vanguard', accentHex: '#34d399' },
  { rank: 'B', minCp: 1900, title: 'Cobalt Tactician', accentHex: '#818cf8' },
  { rank: 'A', minCp: 2550, title: 'Crimson Knight', accentHex: '#c084fc' },
  { rank: 'S', minCp: 3300, title: 'Sovereign Paladin', accentHex: '#f59e0b' },
  { rank: 'SS', minCp: 4100, title: 'Grand Archon', accentHex: '#fb7185' },
  { rank: 'SSS', minCp: 5000, title: 'Celestial Paragon', accentHex: '#facc15' },
];

export function getRankIndex(rank: GuildRank): number {
  const idx = GUILD_RANKS.indexOf(rank);
  return idx >= 0 ? idx : 0;
}

/**
 * Each Guild Rank promotion grants a compound +10% bonus to all core attributes
 * (F: 1.00x, E: 1.10x, D: 1.21x, ..., SSS: 1.10^8 ≈ 2.14x).
 */
export function getRankAttributeMultiplier(rank: GuildRank): number {
  const idx = getRankIndex(rank);
  return Math.pow(1 + RANK_PROMOTION_STEP_BONUS, idx);
}

/**
 * Balances Combat Power gained after a Guild Arena match based on:
 * - Team size odds (allyCount vs enemyCount)
 * - Match outcome (winning teams strictly earn more CP than losing teams in all matchups)
 * - Match performance (correct answers, win streak)
 */
export function computeMatchCombatPowerGain(params: {
  won: boolean;
  allyCount: number;
  enemyCount: number;
  correctCount?: number;
  winStreak?: number;
}): number {
  const ally = Math.max(1, Math.floor(params.allyCount));
  const enemy = Math.max(1, Math.floor(params.enemyCount));
  const correct = Math.max(0, Math.floor(params.correctCount ?? 0));
  const streak = Math.max(0, Math.floor(params.winStreak ?? 0));

  const oddsRatio = enemy / ally;
  // Fighting outnumbered boosts gain up to 1.85x; having a numerical advantage scales down to 0.45x
  const oddsMultiplier =
    oddsRatio >= 1
      ? Math.min(1.85, 1 + (oddsRatio - 1) * 0.45)
      : Math.max(0.45, Math.pow(oddsRatio, 0.7));

  if (params.won) {
    // Min possible win CP (even 4v1 stomp): ~63 CP > max possible loss CP (~49 CP)
    const baseWin = 140;
    const perfBonus = Math.min(40, correct * 5);
    const streakBonus = Math.min(35, streak * 5);
    return Math.round(baseWin * oddsMultiplier + perfBonus + streakBonus);
  }

  // Participation CP on defeat (small underdog consolation, strictly less than any victory)
  const baseLoss = 22;
  const effortBonus = Math.min(8, correct * 2);
  return Math.round(baseLoss * oddsMultiplier + effortBonus);
}

export function resolveBattleCombatPower(
  profile: Pick<AdventurerProfile, 'battleCombatPower' | 'wins' | 'winStreak'>
): number {
  if (
    typeof profile.battleCombatPower === 'number' &&
    Number.isFinite(profile.battleCombatPower) &&
    (profile.battleCombatPower > 0 || (profile.wins ?? 0) === 0)
  ) {
    return Math.max(0, Math.round(profile.battleCombatPower));
  }
  return (
    Math.max(0, profile.wins ?? 0) * 145 +
    Math.min(200, Math.max(0, profile.winStreak ?? 0) * 15)
  );
}

export function computeProfileCombatPower(
  profile: Pick<
    AdventurerProfile,
    | 'battleCombatPower'
    | 'wins'
    | 'winStreak'
    | 'unlockedSkills'
    | 'trainingPoints'
    | 'combatPowerPenalty'
    | 'hasReceivedBlessing'
  >
): number {
  const battleCp = resolveBattleCombatPower(profile);

  const unlockedEntries = Object.values(profile.unlockedSkills ?? {});
  const totalLevels = unlockedEntries.reduce((sum, lvl) => sum + Math.max(1, lvl), 0);
  // Holy Orb grants 6 Lv.1 starter skills (6 levels) with 0 extra CP so newly awakened players start cleanly at 300 CP
  const baselineStarterLevels = profile.hasReceivedBlessing ? 6 : 0;
  const upgradeLevels = Math.max(0, totalLevels - baselineStarterLevels);
  const skillCp = upgradeLevels * 35;

  const trainingCp = Math.min(700, Math.round(Math.max(0, profile.trainingPoints ?? 0) * 1.5));
  const penalty = Math.max(0, Math.round(profile.combatPowerPenalty ?? 0));

  return Math.max(0, INITIAL_COMBAT_POWER + battleCp + skillCp + trainingCp - penalty);
}

/**
 * Resolves Guild Rank (F -> SSS) from Combat Power (300 initial -> 5,000 SSS).
 */
export function computeGuildRank(combatPower: number): {
  rank: GuildRank;
  combatPower: number;
  title: string;
  accentHex: string;
  rankIndex: number;
  attributeMultiplier: number;
  attributeBonusPct: number;
  nextRank: GuildRank | null;
  nextCp: number | null;
  progressPct: number;
} {
  const cp = Math.max(0, Math.round(combatPower));
  let idx = 0;
  for (let i = RANK_THRESHOLDS.length - 1; i >= 0; i--) {
    if (cp >= RANK_THRESHOLDS[i].minCp) {
      idx = i;
      break;
    }
  }
  const cur = RANK_THRESHOLDS[idx];
  const next = RANK_THRESHOLDS[idx + 1] ?? null;
  const progressPct = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((cp - cur.minCp) / (next.minCp - cur.minCp)) * 100)
        )
      )
    : 100;
  const attributeMultiplier = getRankAttributeMultiplier(cur.rank);

  return {
    rank: cur.rank,
    combatPower: cp,
    title: cur.title,
    accentHex: cur.accentHex,
    rankIndex: idx,
    attributeMultiplier,
    attributeBonusPct: Math.round((attributeMultiplier - 1) * 100),
    nextRank: next?.rank ?? null,
    nextCp: next?.minCp ?? null,
    progressPct,
  };
}

export function computeProfileGuildRank(
  profile: Pick<
    AdventurerProfile,
    | 'battleCombatPower'
    | 'wins'
    | 'winStreak'
    | 'unlockedSkills'
    | 'trainingPoints'
    | 'combatPowerPenalty'
    | 'hasReceivedBlessing'
  >
) {
  return computeGuildRank(computeProfileCombatPower(profile));
}

export function computeAppraisalStats(
  profile: Pick<
    AdventurerProfile,
    | 'speciesId'
    | 'roleId'
    | 'wins'
    | 'winStreak'
    | 'battleCombatPower'
    | 'unlockedSkills'
    | 'combatPowerPenalty'
    | 'trainingPoints'
    | 'hasReceivedBlessing'
  >
): AppraisalStats {
  const role = getRoleById(profile.roleId);
  const species = getSpeciesById(profile.speciesId);
  const combatPower = computeProfileCombatPower(profile);
  const rankInfo = computeGuildRank(combatPower);
  const rankMultiplier = rankInfo.attributeMultiplier;
  const cpRatio = Math.max(
    0,
    Math.min(1.5, (combatPower - INITIAL_COMBAT_POWER) / (SSS_COMBAT_POWER - INITIAL_COMBAT_POWER))
  );

  /*
   * Practice grows attributes on a study-weighted curve (leading with INT)
   * alongside CP scaling and the +10% compound multiplier per rank promotion.
   */
  const trainingTier = Math.min(25, Math.floor((profile.trainingPoints ?? 0) / 12));

  const baseHp = 580 + role.statBonuses.hp + species.statBonuses.hp + Math.round(cpRatio * 420) + trainingTier * 4;
  const baseMp = 75 + role.statBonuses.mp + species.statBonuses.mp + Math.round(cpRatio * 95) + trainingTier;
  const baseAtk = 34 + role.statBonuses.atk + species.statBonuses.atk + Math.round(cpRatio * 36) + trainingTier;
  const baseDef = 20 + role.statBonuses.def + species.statBonuses.def + Math.round(cpRatio * 26) + Math.floor(trainingTier / 2);
  const baseSpd = 22 + role.statBonuses.spd + species.statBonuses.spd + Math.round(cpRatio * 24) + Math.floor(trainingTier / 3);
  const baseIntel = 22 + role.statBonuses.intel + species.statBonuses.intel + Math.round(cpRatio * 34) + trainingTier * 3;
  const baseCrit = 6 + role.statBonuses.critPct + species.statBonuses.critPct + Math.round(cpRatio * 14) + Math.floor(trainingTier / 5);

  const hp = Math.round(baseHp * rankMultiplier);
  const mp = Math.round(baseMp * rankMultiplier);
  const atk = Math.round(baseAtk * rankMultiplier);
  const def = Math.round(baseDef * rankMultiplier);
  const spd = Math.round(baseSpd * rankMultiplier);
  const intel = Math.round(baseIntel * rankMultiplier);
  const critPct = Math.min(75, Math.round(baseCrit * rankMultiplier));

  const penalty = Math.max(0, Math.round(profile.combatPowerPenalty ?? 0));

  return {
    hp,
    mp,
    atk,
    def,
    spd,
    intel,
    critPct,
    combatPower,
    rankMultiplier,
    rankPromotionBonusPct: rankInfo.attributeBonusPct,
    ...(penalty > 0 ? { combatPowerPenalty: penalty } : {}),
  };
}

export function buildAppraisalSnapshot(
  profile: AdventurerProfile,
  team: ArenaTeam,
  extras?: { isBot?: boolean; botDifficulty?: BotDifficulty }
): AppraisalSnapshot {
  const rankInfo = computeProfileGuildRank(profile);
  const stats = computeAppraisalStats(profile);
  const winRatePct =
    profile.matchesPlayed > 0
      ? Math.round((profile.wins / profile.matchesPlayed) * 100)
      : 0;

  const equippedSkills = profile.equippedSkillIds
    .slice(0, 4)
    .map((id) => {
      const skill = getSkillById(id);
      if (!skill) return null;
      const level = profile.unlockedSkills[id] ?? 1;
      const eff = getEffectiveSkillMagnitude(skill, profile.roleId, level);
      return {
        id: skill.id,
        name: skill.name,
        rarity: skill.rarity,
        roleId: skill.roleId,
        level,
        isOffRole: eff.isOffRole,
        effectiveMagnitude: eff.magnitude,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    uid: profile.uid,
    name: profile.displayName,
    ...(extras?.isBot !== undefined ? { isBot: extras.isBot } : {}),
    ...(extras?.botDifficulty !== undefined ? { botDifficulty: extras.botDifficulty } : {}),
    team,
    speciesId: profile.speciesId,
    roleId: profile.roleId,
    rankTier: rankInfo.rank,
    rankScore: rankInfo.combatPower,
    title: rankInfo.title,
    wins: profile.wins,
    losses: profile.losses,
    trainingPoints: profile.trainingPoints ?? 0,
    winRatePct,
    avgSolveSeconds:
      profile.avgSolveMs > 0 ? Math.round((profile.avgSolveMs / 1000) * 10) / 10 : 0,
    winStreak: profile.winStreak,
    stats,
    equippedSkills,
  };
}

export function getStarterSkillIds(roleId: RoleId, speciesId: SpeciesId): string[] {
  const role = getRoleById(roleId);
  const species = getSpeciesById(speciesId);
  const starter = [
    ...role.starterSkillIds,
    species.exclusiveSkillIds[0],
    'sig_deflect_common',
  ];
  return Array.from(new Set(starter)).slice(0, 4);
}

export const CURRENT_AWAKENING_VERSION = 2;

/**
 * Rarity probability weights for the Holy Awakening Orb blessing:
 * Common 80, Rare 50, Epic 10, Legendary 1, Mythical 0.1, God Tier 0.01.
 */
export const BLESSING_RARITY_WEIGHTS: Record<SkillRarity, number> = {
  Common: 80,
  Rare: 50,
  Epic: 10,
  Legendary: 1,
  Mythical: 0.1,
  'God Tier': 0.01,
};

/**
 * Role & Species alignment multipliers applied inside each rarity pool during the Holy Orb Blessing.
 * Skills matching the player's Species or Primary Role appear significantly more often.
 */
export const BLESSING_ALIGNMENT_WEIGHTS = {
  speciesExclusive: 6.0,
  roleAligned: 4.5,
  universal: 2.0,
  offRole: 1.0,
} as const;

export function getSkillBlessingAffinityWeight(
  skill: SkillDefinition,
  roleId: RoleId,
  speciesId: SpeciesId
): number {
  if (skill.speciesOnly) {
    if (skill.speciesOnly !== speciesId) return 0;
    return skill.roleId === roleId
      ? BLESSING_ALIGNMENT_WEIGHTS.speciesExclusive + 2.0
      : BLESSING_ALIGNMENT_WEIGHTS.speciesExclusive;
  }
  if (skill.roleId === roleId) return BLESSING_ALIGNMENT_WEIGHTS.roleAligned;
  if (skill.roleId === 'universal') return BLESSING_ALIGNMENT_WEIGHTS.universal;
  return BLESSING_ALIGNMENT_WEIGHTS.offRole;
}

export function rollHolyBlessingSkills(
  roleId: RoleId,
  speciesId: SpeciesId,
  count = 6,
  rng: () => number = Math.random
): SkillDefinition[] {
  const eligible = ARENA_SKILLS.filter(
    (s) => !s.speciesOnly || s.speciesOnly === speciesId
  );

  const buckets: Record<SkillRarity, SkillDefinition[]> = {
    Common: [],
    Rare: [],
    Epic: [],
    Legendary: [],
    Mythical: [],
    'God Tier': [],
  };
  for (const s of eligible) {
    buckets[s.rarity].push(s);
  }

  const chosen: SkillDefinition[] = [];
  for (let i = 0; i < count; i++) {
    const activeRarities = SKILL_RARITIES.filter((r) => buckets[r].length > 0);
    if (activeRarities.length === 0) break;

    const totalRarityWeight = activeRarities.reduce(
      (sum, r) => sum + BLESSING_RARITY_WEIGHTS[r],
      0
    );
    let rarityCursor = Math.max(0, Math.min(0.999999999, rng())) * totalRarityWeight;
    let pickedRarity = activeRarities[activeRarities.length - 1];
    for (const r of activeRarities) {
      rarityCursor -= BLESSING_RARITY_WEIGHTS[r];
      if (rarityCursor <= 0) {
        pickedRarity = r;
        break;
      }
    }

    const pool = buckets[pickedRarity];
    const totalAffinityWeight = pool.reduce(
      (sum, s) => sum + getSkillBlessingAffinityWeight(s, roleId, speciesId),
      0
    );

    let pickedIdx = pool.length - 1;
    if (totalAffinityWeight > 0) {
      let skillCursor = Math.max(0, Math.min(0.999999999, rng())) * totalAffinityWeight;
      for (let j = 0; j < pool.length; j++) {
        skillCursor -= getSkillBlessingAffinityWeight(pool[j], roleId, speciesId);
        if (skillCursor <= 0) {
          pickedIdx = j;
          break;
        }
      }
    } else {
      pickedIdx = Math.min(pool.length - 1, Math.floor(Math.max(0, rng()) * pool.length));
    }

    const [picked] = pool.splice(pickedIdx, 1);
    if (picked) chosen.push(picked);
  }

  return chosen;
}

export function sortSkillsByRarityDesc(skills: SkillDefinition[]): SkillDefinition[] {
  const order = new Map<SkillRarity, number>(SKILL_RARITIES.map((r, i) => [r, i]));
  return [...skills].sort((a, b) => (order.get(b.rarity) ?? 0) - (order.get(a.rarity) ?? 0));
}

export function createDefaultAdventurerProfile(
  uid: string,
  displayName: string,
  roleId: RoleId = 'fighter',
  speciesId: SpeciesId = 'human'
): AdventurerProfile {
  return {
    uid,
    displayName: displayName || 'Adventurer',
    speciesId,
    roleId,
    hasSelectedBuild: false,
    hasReceivedBlessing: false,
    awakeningVersion: CURRENT_AWAKENING_VERSION,
    combatPowerPenalty: 0,
    // Players start with 3 free Skill Points; first 6 skills come from the Holy Orb Blessing
    skillPoints: 3,
    battleCombatPower: 0,
    trainingPoints: 0,
    wins: 0,
    losses: 0,
    matchesPlayed: 0,
    winStreak: 0,
    totalCorrectAnswers: 0,
    totalSolveMs: 0,
    avgSolveMs: 0,
    rankTier: 'F',
    unlockedSkills: {},
    equippedSkillIds: [],
    updatedAt: new Date().toISOString(),
  };
}

const BOT_NAMES = [
  'Sir Aldric',
  'Lyra Gale',
  'Kaelen Thorne',
  'Vespera Ash',
  'Bram Stonehelm',
  'Isolde Dawn',
  'Draven Voss',
  'Seraphina Vale',
];

export function createBotCombatPlayer(
  team: ArenaTeam,
  slotIndex: number,
  difficulty: BotDifficulty
): ArenaCombatPlayerState {
  const role = ROLES[(slotIndex * 3 + (team === 'blue' ? 2 : 0)) % ROLES.length];
  const species = SPECIES[(slotIndex * 2 + (team === 'blue' ? 4 : 1)) % SPECIES.length];
  const nameIdx = (slotIndex + (team === 'blue' ? 4 : 0)) % BOT_NAMES.length;
  const botName = `${BOT_NAMES[nameIdx]} [AI]`;
  const uid = `bot_${team}_${slotIndex + 1}`;

  const wins =
    difficulty === 'Grandmaster' ? 16 + slotIndex * 2 : difficulty === 'Veteran' ? 7 + slotIndex : 2;
  const avgSolveMs =
    difficulty === 'Grandmaster' ? 7200 : difficulty === 'Veteran' ? 12400 : 18500;

  const starters = getStarterSkillIds(role.id, species.id);
  // Equip one signature higher-tier skill for Veteran/Grandmaster bots without duplicating an existing starter
  const equipped = [...starters];
  if (difficulty !== 'Novice') {
    const sigCandidates =
      role.id === 'mage'
        ? ['sig_reveal_rare', 'sig_hint_rare', 'sig_bounce_common']
        : ['sig_bounce_common', 'sig_reveal_rare', 'sig_hint_rare'];
    const replacement = sigCandidates.find((id) => !equipped.slice(0, 3).includes(id));
    if (replacement) {
      equipped[3] = replacement;
    }
  }
  const uniqueEquipped = Array.from(new Set(equipped)).slice(0, 4);
  const unlockedSkills: Record<string, number> = {};
  for (const id of uniqueEquipped) {
    unlockedSkills[id] = difficulty === 'Grandmaster' ? 3 : difficulty === 'Veteran' ? 2 : 1;
  }

  const botBattleCp =
    difficulty === 'Grandmaster'
      ? 4550 + slotIndex * 180
      : difficulty === 'Veteran'
        ? 1120 + slotIndex * 140
        : 80 + slotIndex * 40;

  const botProfile: AdventurerProfile = {
    uid,
    displayName: botName,
    speciesId: species.id,
    roleId: role.id,
    hasSelectedBuild: true,
    hasReceivedBlessing: true,
    combatPowerPenalty: 0,
    skillPoints: 0,
    battleCombatPower: botBattleCp,
    trainingPoints: 0,
    wins,
    losses: difficulty === 'Novice' ? 3 : 2,
    matchesPlayed: wins + 2,
    winStreak: difficulty === 'Grandmaster' ? 4 : 1,
    totalCorrectAnswers: wins * 6,
    totalSolveMs: wins * 6 * avgSolveMs,
    avgSolveMs,
    rankTier: 'F',
    unlockedSkills,
    equippedSkillIds: uniqueEquipped,
    updatedAt: new Date().toISOString(),
  };
  botProfile.rankTier = computeProfileGuildRank(botProfile).rank;

  const appraisal = buildAppraisalSnapshot(botProfile, team, {
    isBot: true,
    botDifficulty: difficulty,
  });

  return {
    uid,
    name: botName,
    team,
    isHost: false,
    isBot: true,
    botDifficulty: difficulty,
    mp: appraisal.stats.mp,
    maxMp: appraisal.stats.mp,
    cooldowns: {},
    damageDealt: 0,
    damageBounced: 0,
    healingDone: 0,
    correctCount: 0,
    wrongCount: 0,
    skillsCast: 0,
    ready: true,
    appraisal,
  };
}
