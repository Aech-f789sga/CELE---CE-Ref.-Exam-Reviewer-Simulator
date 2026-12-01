import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  getRoleById,
  getSkillById,
  getSpeciesById,
} from '../data/arenaCatalog';
import {
  computeGuildRank,
  createDefaultAdventurerProfile,
  getStarterSkillIds,
} from '../data/arenaRankings';
import type { AdventurerProfile, RoleId, SpeciesId } from '../data/arenaTypes';

const LOCAL_PROFILE_PREFIX = 'ce_board_rpg_profile_v1';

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

export async function loadAdventurerProfile(
  uid: string,
  displayName: string
): Promise<AdventurerProfile> {
  const safeUid = sanitizeUid(uid);
  const local = loadLocalProfile(safeUid);
  const path = `rpgProfiles/${safeUid}`;

  try {
    const snap = await getDoc(doc(db, 'rpgProfiles', safeUid));
    if (snap.exists()) {
      const remote = snap.data() as AdventurerProfile;
      const merged: AdventurerProfile = {
        ...remote,
        displayName: displayName || remote.displayName || 'Adventurer',
        rankTier: computeGuildRank(remote.wins, remote.avgSolveMs, remote.winStreak).rank,
      };
      saveLocalProfile(merged);
      return merged;
    }
  } catch (err) {
    logFirestoreError(err, OperationType.GET, path);
  }

  if (local) {
    return {
      ...local,
      displayName: displayName || local.displayName || 'Adventurer',
      rankTier: computeGuildRank(local.wins, local.avgSolveMs, local.winStreak).rank,
    };
  }

  const fresh = createDefaultAdventurerProfile(safeUid, displayName);
  await saveAdventurerProfile(fresh);
  return fresh;
}

export async function saveAdventurerProfile(
  profile: AdventurerProfile
): Promise<AdventurerProfile> {
  const safeUid = sanitizeUid(profile.uid);
  const rankTier = computeGuildRank(profile.wins, profile.avgSolveMs, profile.winStreak).rank;
  const next: AdventurerProfile = {
    ...profile,
    uid: safeUid,
    rankTier,
    updatedAt: new Date().toISOString(),
  };

  saveLocalProfile(next);

  const path = `rpgProfiles/${safeUid}`;
  try {
    await setDoc(doc(db, 'rpgProfiles', safeUid), next, { merge: true });
  } catch (err) {
    logFirestoreError(err, OperationType.WRITE, path);
  }

  return next;
}

export async function changeRoleAndSpecies(
  profile: AdventurerProfile,
  roleId: RoleId,
  speciesId: SpeciesId
): Promise<AdventurerProfile> {
  getRoleById(roleId);
  getSpeciesById(speciesId);
  const starters = getStarterSkillIds(roleId, speciesId);
  const unlocked = { ...profile.unlockedSkills };
  for (const id of starters) {
    if (!unlocked[id]) unlocked[id] = 1;
  }

  // Keep valid unlocked non-foreign-species equipped skills, fill remaining slots with starters
  const kept = profile.equippedSkillIds.filter((id) => {
    const s = getSkillById(id);
    if (!s || !unlocked[id]) return false;
    if (s.speciesOnly && s.speciesOnly !== speciesId) return false;
    return true;
  });
  const mergedEquipped = Array.from(new Set([...kept, ...starters])).slice(0, 4);

  return saveAdventurerProfile({
    ...profile,
    roleId,
    speciesId,
    unlockedSkills: unlocked,
    equippedSkillIds: mergedEquipped,
  });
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
  if (profile.skillPoints < skill.spCost) {
    return {
      profile,
      error: `Requires ${skill.spCost} Skill Point(s). Win Arena matches to earn +1 SP per win!`,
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
    skillPoints: profile.skillPoints - skill.spCost,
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
    correctCount: number;
    avgRoundMs: number;
  }
): Promise<{ profile: AdventurerProfile; spEarned: number; rankPromoted: boolean }> {
  const prevRank = profile.rankTier;
  const spEarned = outcome.won ? 1 : 0;
  const nextWins = profile.wins + (outcome.won ? 1 : 0);
  const nextLosses = profile.losses + (outcome.won ? 0 : 1);
  const nextStreak = outcome.won ? profile.winStreak + 1 : 0;
  const nextTotalCorrect = profile.totalCorrectAnswers + Math.max(0, outcome.correctCount);
  const nextTotalMs =
    profile.totalSolveMs +
    Math.max(0, outcome.correctCount) * Math.max(1500, outcome.avgRoundMs);
  const nextAvgMs =
    nextTotalCorrect > 0 ? Math.round(nextTotalMs / nextTotalCorrect) : profile.avgSolveMs;

  const updated = await saveAdventurerProfile({
    ...profile,
    skillPoints: profile.skillPoints + spEarned,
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
    rankPromoted: updated.rankTier !== prevRank,
  };
}
