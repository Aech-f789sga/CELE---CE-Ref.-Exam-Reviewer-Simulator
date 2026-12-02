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

export interface RankThreshold {
  rank: GuildRank;
  minScore: number;
  title: string;
  accentHex: string;
}

export const RANK_THRESHOLDS: RankThreshold[] = [
  { rank: 'F', minScore: 0, title: 'Initiate Aspirant', accentHex: '#94a3b8' },
  { rank: 'E', minScore: 90, title: 'Bronze Squire', accentHex: '#a8a29e' },
  { rank: 'D', minScore: 200, title: 'Iron Mercenary', accentHex: '#38bdf8' },
  { rank: 'C', minScore: 360, title: 'Silver Vanguard', accentHex: '#34d399' },
  { rank: 'B', minScore: 560, title: 'Cobalt Tactician', accentHex: '#818cf8' },
  { rank: 'A', minScore: 820, title: 'Crimson Knight', accentHex: '#c084fc' },
  { rank: 'S', minScore: 1150, title: 'Sovereign Paladin', accentHex: '#f59e0b' },
  { rank: 'SS', minScore: 1580, title: 'Grand Archon', accentHex: '#fb7185' },
  { rank: 'SSS', minScore: 2150, title: 'Celestial Paragon', accentHex: '#facc15' },
];

/**
 * Computes Guild Rank score strictly from wins and average solving speed:
 * - Each win awards +100 rating points
 * - Fast average solve time (< 30s) grants up to +450 speed mastery bonus
 * - Win streaks award momentum bonus (+25 per streak win, capped at +200)
 */
export function computeRankScore(
  wins: number,
  avgSolveMs: number,
  winStreak = 0
): number {
  const winPoints = Math.max(0, wins) * 100;
  const avgSec = avgSolveMs > 0 ? avgSolveMs / 1000 : 28;
  const speedBonus =
    wins > 0 ? Math.max(0, Math.round((30 - Math.min(30, avgSec)) * 15)) : 0;
  const streakBonus = Math.min(200, Math.max(0, winStreak) * 25);
  return winPoints + speedBonus + streakBonus;
}

export function computeGuildRank(
  wins: number,
  avgSolveMs: number,
  winStreak = 0
): {
  rank: GuildRank;
  score: number;
  title: string;
  accentHex: string;
  nextRank: GuildRank | null;
  nextScore: number | null;
  progressPct: number;
} {
  const score = computeRankScore(wins, avgSolveMs, winStreak);
  let idx = 0;
  for (let i = RANK_THRESHOLDS.length - 1; i >= 0; i--) {
    if (score >= RANK_THRESHOLDS[i].minScore) {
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
          Math.round(((score - cur.minScore) / (next.minScore - cur.minScore)) * 100)
        )
      )
    : 100;

  return {
    rank: cur.rank,
    score,
    title: cur.title,
    accentHex: cur.accentHex,
    nextRank: next?.rank ?? null,
    nextScore: next?.minScore ?? null,
    progressPct,
  };
}

export function computeAppraisalStats(profile: Pick<
  AdventurerProfile,
  'speciesId' | 'roleId' | 'wins' | 'unlockedSkills' | 'combatPowerPenalty' | 'trainingPoints'
>): AppraisalStats {
  const role = getRoleById(profile.roleId);
  const species = getSpeciesById(profile.speciesId);
  const skillMastery = Math.min(30, Object.keys(profile.unlockedSkills).length);
  const winTier = Math.min(25, profile.wins);
  /*
   * Practice grows the same attributes as a duel, but on a slower curve and
   * weighted toward intellect — a drill is study, not a fight. Twelve training
   * points buy one tier, so a strong ten-item drill is worth less than a win
   * and a hundred drills still cap out where twenty-five wins would.
   */
  const trainingTier = Math.min(25, Math.floor((profile.trainingPoints ?? 0) / 12));

  const hp = 720 + role.statBonuses.hp + species.statBonuses.hp + winTier * 14 + trainingTier * 7;
  const mp = 80 + role.statBonuses.mp + species.statBonuses.mp + skillMastery * 2;
  const atk = 42 + role.statBonuses.atk + species.statBonuses.atk + winTier * 2 + trainingTier;
  const def = 20 + role.statBonuses.def + species.statBonuses.def + winTier + Math.floor(trainingTier / 2);
  const spd = 25 + role.statBonuses.spd + species.statBonuses.spd + Math.floor(winTier / 2) + Math.floor(trainingTier / 3);
  const intel = 25 + role.statBonuses.intel + species.statBonuses.intel + skillMastery + trainingTier * 2;
  const critPct = Math.min(
    65,
    6 + role.statBonuses.critPct + species.statBonuses.critPct + Math.floor(winTier / 3) + Math.floor(trainingTier / 5)
  );

  const rawCombatPower = Math.round(
    hp * 0.45 + mp * 1.1 + atk * 4.8 + def * 3.6 + spd * 3.2 + intel * 4.2 + critPct * 6
  );
  const penalty = Math.max(0, Math.round(profile.combatPowerPenalty ?? 0));
  const combatPower = Math.max(0, rawCombatPower - penalty);

  return {
    hp,
    mp,
    atk,
    def,
    spd,
    intel,
    critPct,
    combatPower,
    ...(penalty > 0 ? { combatPowerPenalty: penalty } : {}),
  };
}

export function buildAppraisalSnapshot(
  profile: AdventurerProfile,
  team: ArenaTeam,
  extras?: { isBot?: boolean; botDifficulty?: BotDifficulty }
): AppraisalSnapshot {
  const rankInfo = computeGuildRank(profile.wins, profile.avgSolveMs, profile.winStreak);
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
    rankScore: rankInfo.score,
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
  // Equip one signature higher-tier skill for Veteran/Grandmaster bots
  const equipped = [...starters];
  if (difficulty !== 'Novice') {
    equipped[3] = role.id === 'mage' ? 'sig_reveal_rare' : 'sig_bounce_common';
  }
  const unlockedSkills: Record<string, number> = {};
  for (const id of equipped) {
    unlockedSkills[id] = difficulty === 'Grandmaster' ? 3 : difficulty === 'Veteran' ? 2 : 1;
  }

  const botProfile: AdventurerProfile = {
    uid,
    displayName: botName,
    speciesId: species.id,
    roleId: role.id,
    hasSelectedBuild: true,
    hasReceivedBlessing: true,
    combatPowerPenalty: 0,
    skillPoints: 0,
    wins,
    losses: difficulty === 'Novice' ? 3 : 2,
    matchesPlayed: wins + 2,
    winStreak: difficulty === 'Grandmaster' ? 4 : 1,
    totalCorrectAnswers: wins * 6,
    totalSolveMs: wins * 6 * avgSolveMs,
    avgSolveMs,
    rankTier: computeGuildRank(wins, avgSolveMs, difficulty === 'Grandmaster' ? 4 : 1).rank,
    unlockedSkills,
    equippedSkillIds: equipped.slice(0, 4),
    updatedAt: new Date().toISOString(),
  };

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
