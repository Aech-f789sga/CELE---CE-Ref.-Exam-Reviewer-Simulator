import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  getRoleById,
  getSkillById,
  getSkillSpCost,
  getSpeciesById,
} from '../data/arenaCatalog';
import {
  computeMatchCombatPowerGain,
  computeProfileGuildRank,
  createDefaultAdventurerProfile,
  CURRENT_AWAKENING_VERSION,
  getRankIndex,
  resolveBattleCombatPower,
  rollHolyBlessingSkills,
  sortSkillsByRarityDesc,
} from '../data/arenaRankings';
import type {
  AdventurerProfile,
  RoleId,
  SkillDefinition,
  SpeciesId,
} from '../data/arenaTypes';

export const RESPEC_SP_COST = 50;
export const RESPEC_CP_PENALTY = 500;
export { CURRENT_AWAKENING_VERSION };

const LOCAL_PROFILE_PREFIX = 'ce_board_rpg_profile_v1';
const AWAKEN_CONFIG_REF = () => doc(db, 'app_config', 'arena_awaken');

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function logFirestoreError(error: unknown, operationType: OperationType, path: string): void {
  const payload = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
    },
  };
  console.error('Firestore Error:', JSON.stringify(payload));
}

function sanitizeUid(uid: string): string {
  return uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'guest';
}

function storageKey(uid: string): string {
  return `${LOCAL_PROFILE_PREFIX}:${sanitizeUid(uid)}`;
}

function saveLocalProfile(profile: AdventurerProfile): void {
  try {
    localStorage.setItem(storageKey(profile.uid), JSON.stringify(profile));
  } catch {
    /* ignore storage quota */
  }
}

function loadLocalProfile(uid: string): AdventurerProfile | null {
  try {
    const raw = localStorage.getItem(storageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdventurerProfile;
    if (!parsed || typeof parsed !== 'object' || !parsed.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function normalizeLoadedProfile(
  raw: AdventurerProfile,
  displayName: string,
  requiredAwakeningVersion = CURRENT_AWAKENING_VERSION
): { profile: AdventurerProfile; didReset: boolean } {
  const targetVersion = Math.max(CURRENT_AWAKENING_VERSION, requiredAwakeningVersion);
  const currentVersion =
    typeof raw.awakeningVersion === 'number' && Number.isFinite(raw.awakeningVersion)
      ? raw.awakeningVersion
      : 1;
  const battleCombatPower = resolveBattleCombatPower(raw);

  if (currentVersion < targetVersion) {
    const refundedSp = Math.max(
      3 + Math.max(0, raw.wins ?? 0),
      raw.skillPoints ?? 3,
      3
    );
    const resetDraft: AdventurerProfile = {
      ...raw,
      displayName: displayName || raw.displayName || 'Adventurer',
      hasSelectedBuild: false,
      hasReceivedBlessing: false,
      awakeningVersion: targetVersion,
      combatPowerPenalty: 0,
      battleCombatPower,
      skillPoints: refundedSp,
      unlockedSkills: {},
      equippedSkillIds: [],
      rankTier: raw.rankTier ?? 'F',
    };
    resetDraft.rankTier = computeProfileGuildRank(resetDraft).rank;
    return {
      didReset: true,
      profile: resetDraft,
    };
  }

  const normalizedDraft: AdventurerProfile = {
    ...raw,
    displayName: displayName || raw.displayName || 'Adventurer',
    hasSelectedBuild: Boolean(raw.hasSelectedBuild),
    hasReceivedBlessing: Boolean(raw.hasReceivedBlessing),
    awakeningVersion: currentVersion,
    combatPowerPenalty: Math.max(0, raw.combatPowerPenalty ?? 0),
    battleCombatPower,
    unlockedSkills: raw.unlockedSkills ?? {},
    equippedSkillIds: raw.equippedSkillIds ?? [],
    rankTier: raw.rankTier ?? 'F',
  };
  normalizedDraft.rankTier = computeProfileGuildRank(normalizedDraft).rank;

  return {
    didReset: false,
    profile: normalizedDraft,
  };
}

export async function getRequiredAwakeningVersion(): Promise<number> {
  try {
    const snap = await getDoc(AWAKEN_CONFIG_REF());
    if (snap.exists()) {
      const data = snap.data() as { minAwakeningVersion?: number };
      if (
        typeof data.minAwakeningVersion === 'number' &&
        Number.isFinite(data.minAwakeningVersion)
      ) {
        return Math.max(CURRENT_AWAKENING_VERSION, Math.floor(data.minAwakeningVersion));
      }
    }
  } catch {
    /* fallback to bundled epoch */
  }
  return CURRENT_AWAKENING_VERSION;
}

export async function triggerGlobalAwakeningReset(): Promise<number> {
  const current = await getRequiredAwakeningVersion();
  const nextVersion = current + 1;
  await setDoc(
    AWAKEN_CONFIG_REF(),
    {
      minAwakeningVersion: nextVersion,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return nextVersion;
}

export async function loadAdventurerProfile(
  uid: string,
  displayName: string
): Promise<AdventurerProfile> {
  const safeUid = sanitizeUid(uid);
  const local = loadLocalProfile(safeUid);
  const path = `rpgProfiles/${safeUid}`;

  const [requiredVersion, remoteSnap] = await Promise.all([
    getRequiredAwakeningVersion(),
    getDoc(doc(db, 'rpgProfiles', safeUid)).catch((err) => {
      logFirestoreError(err, OperationType.GET, path);
      return null;
    }),
  ]);

  if (remoteSnap && remoteSnap.exists()) {
    const remote = remoteSnap.data() as AdventurerProfile;
    const { profile: merged, didReset } = normalizeLoadedProfile(
      remote,
      displayName,
      requiredVersion
    );
    if (didReset) {
      return saveAdventurerProfile(merged);
    }
    saveLocalProfile(merged);
    return merged;
  }

  if (local) {
    const { profile: merged, didReset } = normalizeLoadedProfile(
      local,
      displayName,
      requiredVersion
    );
    if (didReset) {
      return saveAdventurerProfile(merged);
    }
    return merged;
  }

  const fresh = {
    ...createDefaultAdventurerProfile(safeUid, displayName),
    awakeningVersion: requiredVersion,
  };
  await saveAdventurerProfile(fresh);
  return fresh;
}

export async function saveAdventurerProfile(
  profile: AdventurerProfile
): Promise<AdventurerProfile> {
  const safeUid = sanitizeUid(profile.uid);
  const battleCombatPower = resolveBattleCombatPower(profile);
  const draft: AdventurerProfile = {
    uid: safeUid,
    displayName: (profile.displayName || 'Adventurer').trim().slice(0, 120) || 'Adventurer',
    speciesId: profile.speciesId,
    roleId: profile.roleId,
    hasSelectedBuild: Boolean(profile.hasSelectedBuild),
    hasReceivedBlessing: Boolean(profile.hasReceivedBlessing),
    awakeningVersion: Math.max(
      CURRENT_AWAKENING_VERSION,
      Math.floor(profile.awakeningVersion ?? CURRENT_AWAKENING_VERSION)
    ),
    combatPowerPenalty: Math.max(0, Math.round(profile.combatPowerPenalty ?? 0)),
    skillPoints: Math.max(0, Math.min(10000, Math.round(profile.skillPoints ?? 0))),
    battleCombatPower,
    trainingPoints: Math.max(0, Math.min(1000000, Math.round(profile.trainingPoints ?? 0))),
    wins: Math.max(0, Math.round(profile.wins ?? 0)),
    losses: Math.max(0, Math.round(profile.losses ?? 0)),
    matchesPlayed: Math.max(0, Math.round(profile.matchesPlayed ?? 0)),
    winStreak: Math.max(0, Math.round(profile.winStreak ?? 0)),
    totalCorrectAnswers: Math.max(0, Math.round(profile.totalCorrectAnswers ?? 0)),
    totalSolveMs: Math.max(0, Math.round(profile.totalSolveMs ?? 0)),
    avgSolveMs: Math.max(0, Math.round(profile.avgSolveMs ?? 0)),
    rankTier: profile.rankTier ?? 'F',
    unlockedSkills: { ...(profile.unlockedSkills ?? {}) },
    equippedSkillIds: Array.from(new Set(profile.equippedSkillIds ?? [])).slice(0, 4),
    updatedAt: new Date().toISOString(),
  };
  const next: AdventurerProfile = {
    ...draft,
    rankTier: computeProfileGuildRank(draft).rank,
  };

  saveLocalProfile(next);

  const path = `rpgProfiles/${safeUid}`;
  try {
    await setDoc(doc(db, 'rpgProfiles', safeUid), next);
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, path);
  }

  return next;
}

/**
 * First-time free Role + Species confirmation for new adventurers.
 * Does not grant skills yet; Step 2 (Holy Orb Blessing) determines the first 6 skills.
 */
export async function confirmInitialBuild(
  profile: AdventurerProfile,
  roleId: RoleId,
  speciesId: SpeciesId
): Promise<AdventurerProfile> {
  getRoleById(roleId);
  getSpeciesById(speciesId);
  return saveAdventurerProfile({
    ...profile,
    roleId,
    speciesId,
    hasSelectedBuild: true,
    hasReceivedBlessing: Boolean(profile.hasReceivedBlessing),
    awakeningVersion: Math.max(
      CURRENT_AWAKENING_VERSION,
      profile.awakeningVersion ?? CURRENT_AWAKENING_VERSION
    ),
    combatPowerPenalty: Math.max(0, profile.combatPowerPenalty ?? 0),
  });
}

/**
 * Invokes the Holy Blessing Orb once for a new adventurer, granting 6 random
 * eligible skills weighted by rarity probability and Role/Species alignment.
 */
export async function performHolyBlessing(
  profile: AdventurerProfile,
  rng: () => number = Math.random
): Promise<{ profile: AdventurerProfile; blessedSkills: SkillDefinition[] }> {
  if (profile.hasReceivedBlessing) {
    const existing = Object.keys(profile.unlockedSkills)
      .map((id) => getSkillById(id))
      .filter((s): s is SkillDefinition => Boolean(s));
    return { profile, blessedSkills: existing.slice(0, 6) };
  }

  const blessedSkills = rollHolyBlessingSkills(
    profile.roleId,
    profile.speciesId,
    6,
    rng
  );
  const unlocked = { ...profile.unlockedSkills };
  for (const sk of blessedSkills) {
    if (!unlocked[sk.id]) unlocked[sk.id] = 1;
  }

  const ranked = sortSkillsByRarityDesc(blessedSkills);
  const topFour = ranked.map((s) => s.id).slice(0, 4);
  const mergedEquipped = Array.from(
    new Set([...profile.equippedSkillIds, ...topFour])
  ).slice(0, 4);

  const saved = await saveAdventurerProfile({
    ...profile,
    hasSelectedBuild: true,
    hasReceivedBlessing: true,
    awakeningVersion: Math.max(
      CURRENT_AWAKENING_VERSION,
      profile.awakeningVersion ?? CURRENT_AWAKENING_VERSION
    ),
    unlockedSkills: unlocked,
    equippedSkillIds: mergedEquipped,
  });

  return { profile: saved, blessedSkills };
}

/**
 * Switches Role and/or Species after initial registration.
 * Costs 50 SP and permanently reduces Combat Power by 500.
 */
export async function changeRoleAndSpecies(
  profile: AdventurerProfile,
  roleId: RoleId,
  speciesId: SpeciesId
): Promise<{ profile: AdventurerProfile; error?: string }> {
  getRoleById(roleId);
  getSpeciesById(speciesId);

  if (!profile.hasSelectedBuild) {
    const initial = await confirmInitialBuild(profile, roleId, speciesId);
    return { profile: initial };
  }

  if (roleId === profile.roleId && speciesId === profile.speciesId) {
    return { profile };
  }

  if (profile.skillPoints < RESPEC_SP_COST) {
    return {
      profile,
      error: `Switching Role or Species requires ${RESPEC_SP_COST} SP and reduces Combat Power by ${RESPEC_CP_PENALTY}.`,
    };
  }

  // Keep valid unlocked non-foreign-species equipped skills; refill from other unlocked skills if needed
  const validEquipped = profile.equippedSkillIds.filter((id) => {
    const s = getSkillById(id);
    if (!s || !profile.unlockedSkills[id]) return false;
    if (s.speciesOnly && s.speciesOnly !== speciesId) return false;
    return true;
  });

  const eligibleUnlocked = Object.keys(profile.unlockedSkills).filter((id) => {
    const s = getSkillById(id);
    return Boolean(s) && (!s!.speciesOnly || s!.speciesOnly === speciesId);
  });

  const mergedEquipped = Array.from(
    new Set([...validEquipped, ...eligibleUnlocked])
  ).slice(0, 4);

  const saved = await saveAdventurerProfile({
    ...profile,
    roleId,
    speciesId,
    skillPoints: profile.skillPoints - RESPEC_SP_COST,
    combatPowerPenalty: (profile.combatPowerPenalty ?? 0) + RESPEC_CP_PENALTY,
    equippedSkillIds: mergedEquipped,
  });

  return { profile: saved };
}

export async function unlockOrUpgradeSkill(
  profile: AdventurerProfile,
  skillId: string
): Promise<{ profile: AdventurerProfile; error?: string }> {
  const skill = getSkillById(skillId);
  if (!skill) return { profile, error: 'Skill does not exist.' };
  if (skill.speciesOnly && skill.speciesOnly !== profile.speciesId) {
    return {
      profile,
      error: `Only ${getSpeciesById(skill.speciesOnly).name} adventurers can learn this racial art.`,
    };
  }
  if (skill.prereqSkillId && !profile.unlockedSkills[skill.prereqSkillId]) {
    const prereq = getSkillById(skill.prereqSkillId);
    return {
      profile,
      error: `Requires ${prereq?.name ?? skill.prereqSkillId} unlocked first.`,
    };
  }

  const currentLvl = profile.unlockedSkills[skillId] ?? 0;
  if (currentLvl >= skill.maxLevel) {
    return { profile, error: 'Skill is already at maximum rank.' };
  }
  const spCost = getSkillSpCost(skill, currentLvl);
  if (profile.skillPoints < spCost) {
    return {
      profile,
      error: `Requires ${spCost} Skill Point(s). Win Arena matches to earn +1 SP per win!`,
    };
  }

  const nextUnlocked = {
    ...profile.unlockedSkills,
    [skillId]: currentLvl + 1,
  };
  const nextEquipped =
    currentLvl === 0 && profile.equippedSkillIds.length < 4
      ? [...profile.equippedSkillIds, skillId]
      : profile.equippedSkillIds;

  const updated = await saveAdventurerProfile({
    ...profile,
    skillPoints: profile.skillPoints - spCost,
    unlockedSkills: nextUnlocked,
    equippedSkillIds: nextEquipped,
  });

  return { profile: updated };
}

export async function toggleEquipSkill(
  profile: AdventurerProfile,
  skillId: string
): Promise<{ profile: AdventurerProfile; error?: string }> {
  if (!profile.unlockedSkills[skillId]) {
    return { profile, error: 'Unlock this skill in the Skill Tree first.' };
  }
  const skill = getSkillById(skillId);
  if (skill?.speciesOnly && skill.speciesOnly !== profile.speciesId) {
    return { profile, error: 'Cannot equip an exclusive skill from another species.' };
  }

  const already = profile.equippedSkillIds.includes(skillId);
  if (already) {
    if (profile.equippedSkillIds.length <= 1) {
      return { profile, error: 'Keep at least 1 active skill equipped.' };
    }
    const updated = await saveAdventurerProfile({
      ...profile,
      equippedSkillIds: profile.equippedSkillIds.filter((id) => id !== skillId),
    });
    return { profile: updated };
  }

  const nextEquipped =
    profile.equippedSkillIds.length >= 4
      ? [...profile.equippedSkillIds.slice(1), skillId]
      : [...profile.equippedSkillIds, skillId];

  const updated = await saveAdventurerProfile({
    ...profile,
    equippedSkillIds: nextEquipped,
  });
  return { profile: updated };
}

export async function recordArenaMatchOutcome(
  profile: AdventurerProfile,
  outcome: {
    won: boolean;
    allyCount?: number;
    enemyCount?: number;
    correctCount: number;
    avgRoundMs: number;
  }
): Promise<{
  profile: AdventurerProfile;
  spEarned: number;
  cpEarned: number;
  rankPromoted: boolean;
}> {
  const prevRank = computeProfileGuildRank(profile).rank;
  const spEarned = outcome.won ? 1 : 0;
  const nextWins = profile.wins + (outcome.won ? 1 : 0);
  const nextLosses = profile.losses + (outcome.won ? 0 : 1);
  const nextStreak = outcome.won ? profile.winStreak + 1 : 0;
  const cpEarned = computeMatchCombatPowerGain({
    won: outcome.won,
    allyCount: outcome.allyCount ?? 1,
    enemyCount: outcome.enemyCount ?? 1,
    correctCount: outcome.correctCount,
    winStreak: nextStreak,
  });
  const nextBattleCp = resolveBattleCombatPower(profile) + cpEarned;
  const nextTotalCorrect = profile.totalCorrectAnswers + Math.max(0, outcome.correctCount);
  const nextTotalMs =
    profile.totalSolveMs +
    Math.max(0, outcome.correctCount) * Math.max(1500, outcome.avgRoundMs);
  const nextAvgMs =
    nextTotalCorrect > 0 ? Math.round(nextTotalMs / nextTotalCorrect) : profile.avgSolveMs;

  const updated = await saveAdventurerProfile({
    ...profile,
    skillPoints: profile.skillPoints + spEarned,
    battleCombatPower: nextBattleCp,
    wins: nextWins,
    losses: nextLosses,
    matchesPlayed: profile.matchesPlayed + 1,
    winStreak: nextStreak,
    totalCorrectAnswers: nextTotalCorrect,
    totalSolveMs: nextTotalMs,
    avgSolveMs: nextAvgMs,
  });

  return {
    profile: updated,
    spEarned,
    cpEarned,
    rankPromoted: getRankIndex(updated.rankTier) > getRankIndex(prevRank),
  };
}

/**
 * Credit a solo sitting as training, not as a duel.
 *
 * By-topic drills and Gillesania papers are the practice ground: they grow the
 * adventurer's appraisal stats and can earn Skill Points, but they never touch
 * wins, losses, streak or avgSolveMs — the three inputs to PvP rank. A learner
 * who drills alone must not climb the Arena ladder by doing so.
 *
 * Credit follows performance on two axes: correct answers give a base amount,
 * and clearing 70% accuracy adds a quarter again. Skill Points need both volume
 * and accuracy — one per ten correct, plus one at 80% accuracy, capped at three
 * so a long paper cannot bank a whole skill tree in a sitting.
 */
export async function recordTrainingPerformance(
  profile: AdventurerProfile,
  performance: { correct: number; scorable: number }
): Promise<{ profile: AdventurerProfile; trainingEarned: number; spEarned: number }> {
  const correct = Math.max(0, Math.floor(performance.correct));
  const scorable = Math.max(0, Math.floor(performance.scorable));
  const accuracy = scorable > 0 ? correct / scorable : 0;

  const trainingEarned = correct + (accuracy >= 0.7 ? Math.round(correct * 0.25) : 0);
  const spEarned = Math.min(3, Math.floor(correct / 10) + (accuracy >= 0.8 ? 1 : 0));

  const updated = await saveAdventurerProfile({
    ...profile,
    trainingPoints: (profile.trainingPoints ?? 0) + trainingEarned,
    skillPoints: profile.skillPoints + spEarned,
  });

  return { profile: updated, trainingEarned, spEarned };
}
