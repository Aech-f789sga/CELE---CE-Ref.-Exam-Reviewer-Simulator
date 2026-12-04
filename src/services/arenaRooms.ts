/**
 * Firestore real-time synchronization & atomic transactions for Guild Arena rooms.
 */
import {
  doc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Question, SubjectArea } from '../types/exam';
import {
  advanceArenaRound,
  createTeamState,
  getArenaRoundDurationSec,
  resolveAnswerSubmission,
  resolveSkillCast,
} from '../data/arenaCombat';
import { buildAppraisalSnapshot, createBotCombatPlayer } from '../data/arenaRankings';
import type {
  AdventurerProfile,
  ArenaBattleState,
  ArenaCombatPlayerState,
  ArenaTeam,
  BotDifficulty,
} from '../data/arenaTypes';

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
    },
  };
  console.error('Firestore Error:', JSON.stringify(payload));
}

function arenaDocRef(code: string) {
  return doc(db, 'liveRooms', code.trim().toUpperCase(), 'arenaState', 'current');
}

export function createInitialArenaBattleState(
  hostProfile: AdventurerProfile,
  teamSizeCap = 2,
  allowBots = true
): ArenaBattleState {
  const appraisal = buildAppraisalSnapshot(hostProfile, 'red');
  const hostCombatPlayer: ArenaCombatPlayerState = {
    uid: hostProfile.uid,
    name: hostProfile.displayName,
    team: 'red',
    isHost: true,
    isBot: false,
    mp: appraisal.stats.mp,
    maxMp: appraisal.stats.mp,
    cooldowns: {},
    damageDealt: 0,
    damageBounced: 0,
    healingDone: 0,
    correctCount: 0,
    wrongCount: 0,
    skillsCast: 0,
    totalSolveMs: 0,
    ready: true,
    appraisal,
  };

  const bot = allowBots ? createBotCombatPlayer('blue', 0, 'Veteran') : null;
  const players: Record<string, ArenaCombatPlayerState> = {
    [hostProfile.uid]: hostCombatPlayer,
    ...(bot ? { [bot.uid]: bot } : {}),
  };

  const redMembers = Object.values(players).filter((p) => p.team === 'red');
  const blueMembers = Object.values(players).filter((p) => p.team === 'blue');

  return {
    status: 'lobby',
    teamSizeCap,
    allowBots,
    botCountPerTeam: allowBots ? 1 : 0,
    botDifficulty: 'Veteran',
    appraisalEndsAt: 0,
    roundIndex: 0,
    roundStartedAt: 0,
    roundDurationSec: 240,
    roundHitSequence: [],
    roundPlayerResults: {},
    roundClaimedBy: null,
    roundClaimedTeam: null,
    roundSummaryText: null,
    winnerTeam: null,
    red: createTeamState(redMembers),
    blue: createTeamState(blueMembers),
    players,
    logs: [],
    updatedAt: Date.now(),
  };
}

export async function initArenaState(
  code: string,
  hostProfile: AdventurerProfile
): Promise<void> {
  const state = createInitialArenaBattleState(hostProfile);
  const path = `liveRooms/${code.toUpperCase()}/arenaState/current`;
  try {
    await setDoc(arenaDocRef(code), state);
  } catch (err) {
    logFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}

export function subscribeArenaState(
  code: string | null | undefined,
  onData: (state: ArenaBattleState | null) => void
): Unsubscribe {
  if (!code) {
    onData(null);
    return () => undefined;
  }
  const normalized = code.trim().toUpperCase();
  const path = `liveRooms/${normalized}/arenaState/current`;
  return onSnapshot(
    arenaDocRef(normalized),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ArenaBattleState) : null);
    },
    (err) => {
      logFirestoreError(err, OperationType.GET, path);
    }
  );
}

export async function joinOrSyncArenaPlayer(
  code: string,
  profile: AdventurerProfile,
  isHost: boolean,
  preferredTeam?: ArenaTeam
): Promise<{ switched: boolean; error?: string }> {
  const ref = arenaDocRef(code);
  const path = `liveRooms/${code.toUpperCase()}/arenaState/current`;
  let outcome: { switched: boolean; error?: string } = { switched: true };

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as ArenaBattleState;
      const existing = cur.players[profile.uid];

      const redHumans = Object.values(cur.players).filter(
        (p) => p.team === 'red' && !p.isBot
      ).length;
      const blueHumans = Object.values(cur.players).filter(
        (p) => p.team === 'blue' && !p.isBot
      ).length;

      if (cur.status === 'lobby') {
        if (preferredTeam && existing?.team !== preferredTeam) {
          const targetCount = preferredTeam === 'red' ? redHumans : blueHumans;
          if (targetCount >= cur.teamSizeCap) {
            outcome = { switched: false, error: 'That team is already full.' };
            return;
          }
        } else if (!existing && redHumans >= cur.teamSizeCap && blueHumans >= cur.teamSizeCap) {
          outcome = { switched: false, error: 'Both teams in this Arena room are full.' };
          return;
        }
      }

      const assignedTeam: ArenaTeam =
        preferredTeam ??
        existing?.team ??
        (blueHumans < cur.teamSizeCap && (blueHumans < redHumans || redHumans >= cur.teamSizeCap)
          ? 'blue'
          : 'red');

      const appraisal = buildAppraisalSnapshot(profile, assignedTeam);
      const nextPlayer: ArenaCombatPlayerState = {
        uid: profile.uid,
        name: profile.displayName,
        team: assignedTeam,
        isHost,
        isBot: false,
        mp: existing ? Math.min(appraisal.stats.mp, existing.mp) : appraisal.stats.mp,
        maxMp: appraisal.stats.mp,
        cooldowns: existing?.cooldowns ?? {},
        damageDealt: existing?.damageDealt ?? 0,
        damageBounced: existing?.damageBounced ?? 0,
        healingDone: existing?.healingDone ?? 0,
        correctCount: existing?.correctCount ?? 0,
        wrongCount: existing?.wrongCount ?? 0,
        skillsCast: existing?.skillsCast ?? 0,
        totalSolveMs: existing?.totalSolveMs ?? 0,
        ready: existing?.ready ?? true,
        appraisal,
      };

      // Rebuild lobby bots & team HP pools cleanly when in lobby so joining players replace excess bots and update team HP
      let nextPlayers: Record<string, ArenaCombatPlayerState> = {
        ...cur.players,
        [profile.uid]: nextPlayer,
      };
      let nextRed = cur.red;
      let nextBlue = cur.blue;

      if (cur.status === 'lobby') {
        const humanOnly: Record<string, ArenaCombatPlayerState> = {};
        for (const [id, p] of Object.entries(nextPlayers)) {
          if (!p.isBot) humanOnly[id] = p;
        }
        nextPlayers = humanOnly;

        if (cur.allowBots) {
          const redCount = Object.values(nextPlayers).filter((p) => p.team === 'red').length;
          const blueCount = Object.values(nextPlayers).filter((p) => p.team === 'blue').length;
          const redBotsNeeded = Math.max(0, cur.teamSizeCap - redCount);
          const blueBotsNeeded = Math.max(0, cur.teamSizeCap - blueCount);

          for (let i = 0; i < redBotsNeeded; i++) {
            const bot = createBotCombatPlayer('red', i, cur.botDifficulty);
            nextPlayers[bot.uid] = bot;
          }
          for (let i = 0; i < blueBotsNeeded; i++) {
            const bot = createBotCombatPlayer('blue', i, cur.botDifficulty);
            nextPlayers[bot.uid] = bot;
          }
        }

        const redMembers = Object.values(nextPlayers).filter((p) => p.team === 'red');
        const blueMembers = Object.values(nextPlayers).filter((p) => p.team === 'blue');
        nextRed = createTeamState(redMembers);
        nextBlue = createTeamState(blueMembers);
      }

      tx.set(ref, {
        ...cur,
        red: nextRed,
        blue: nextBlue,
        players: nextPlayers,
        updatedAt: Date.now(),
      });
    });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, path);
    return { switched: false, error: 'Could not update your Arena team.' };
  }
  return outcome;
}

export async function leaveArenaLobbyPlayer(code: string, uid: string): Promise<void> {
  const ref = arenaDocRef(code);
  const path = `liveRooms/${code.toUpperCase()}/arenaState/current`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as ArenaBattleState;
      if (cur.status !== 'lobby' || !cur.players[uid]) return;

      const nextPlayers: Record<string, ArenaCombatPlayerState> = {};
      for (const [id, p] of Object.entries(cur.players)) {
        if (!p.isBot && id !== uid) nextPlayers[id] = p;
      }

      if (cur.allowBots) {
        const redCount = Object.values(nextPlayers).filter((p) => p.team === 'red').length;
        const blueCount = Object.values(nextPlayers).filter((p) => p.team === 'blue').length;
        const redBotsNeeded = Math.max(0, cur.teamSizeCap - redCount);
        const blueBotsNeeded = Math.max(0, cur.teamSizeCap - blueCount);

        for (let i = 0; i < redBotsNeeded; i++) {
          const bot = createBotCombatPlayer('red', i, cur.botDifficulty);
          nextPlayers[bot.uid] = bot;
        }
        for (let i = 0; i < blueBotsNeeded; i++) {
          const bot = createBotCombatPlayer('blue', i, cur.botDifficulty);
          nextPlayers[bot.uid] = bot;
        }
      }

      const redMembers = Object.values(nextPlayers).filter((p) => p.team === 'red');
      const blueMembers = Object.values(nextPlayers).filter((p) => p.team === 'blue');
      tx.set(ref, {
        ...cur,
        red: createTeamState(redMembers),
        blue: createTeamState(blueMembers),
        players: nextPlayers,
        updatedAt: Date.now(),
      });
    });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function configureArenaLobby(
  code: string,
  config: {
    teamSizeCap: number;
    allowBots: boolean;
    botDifficulty: BotDifficulty;
  }
): Promise<void> {
  const ref = arenaDocRef(code);
  const path = `liveRooms/${code.toUpperCase()}/arenaState/current`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as ArenaBattleState;

      // Keep only human players first, then auto-fill remaining team slots up to teamSizeCap with bots if allowBots is true
      const nextPlayers: Record<string, ArenaCombatPlayerState> = {};
      for (const [uid, p] of Object.entries(cur.players)) {
        if (!p.isBot) nextPlayers[uid] = p;
      }

      if (config.allowBots) {
        const redCount = Object.values(nextPlayers).filter((p) => p.team === 'red').length;
        const blueCount = Object.values(nextPlayers).filter((p) => p.team === 'blue').length;

        const redBotsNeeded = Math.max(0, config.teamSizeCap - redCount);
        const blueBotsNeeded = Math.max(0, config.teamSizeCap - blueCount);

        for (let i = 0; i < redBotsNeeded; i++) {
          const bot = createBotCombatPlayer('red', i, config.botDifficulty);
          nextPlayers[bot.uid] = bot;
        }
        for (let i = 0; i < blueBotsNeeded; i++) {
          const bot = createBotCombatPlayer('blue', i, config.botDifficulty);
          nextPlayers[bot.uid] = bot;
        }
      }

      const redMembers = Object.values(nextPlayers).filter((p) => p.team === 'red');
      const blueMembers = Object.values(nextPlayers).filter((p) => p.team === 'blue');

      tx.set(ref, {
        ...cur,
        teamSizeCap: config.teamSizeCap,
        allowBots: config.allowBots,
        botDifficulty: config.botDifficulty,
        red: createTeamState(redMembers),
        blue: createTeamState(blueMembers),
        players: nextPlayers,
        updatedAt: Date.now(),
      });
    });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function togglePlayerReady(code: string, uid: string): Promise<void> {
  const ref = arenaDocRef(code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data() as ArenaBattleState;
      const p = cur.players[uid];
      if (!p) return;
      tx.set(ref, {
        ...cur,
        players: {
          ...cur.players,
          [uid]: { ...p, ready: !p.ready },
        },
        updatedAt: Date.now(),
      });
    });
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `liveRooms/${code}/arenaState/current`);
  }
}

export const APPRAISAL_DURATION_MS = 10_000;

export async function beginArenaAppraisalPhase(
  code: string,
  questionIds: string[],
  firstQuestionSubject?: SubjectArea | string | null
): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const now = Date.now();
  const appraisalDurationMs = APPRAISAL_DURATION_MS;
  const firstRoundDurationSec = getArenaRoundDurationSec(firstQuestionSubject);

  await runTransaction(db, async (tx) => {
    const ref = arenaDocRef(normalized);
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const cur = snap.data() as ArenaBattleState;

    const redMembers = Object.values(cur.players).filter((p) => p.team === 'red');
    const blueMembers = Object.values(cur.players).filter((p) => p.team === 'blue');

    const resetPlayers: Record<string, ArenaCombatPlayerState> = {};
    for (const [uid, p] of Object.entries(cur.players)) {
      resetPlayers[uid] = {
        ...p,
        mp: p.maxMp,
        cooldowns: {},
        damageDealt: 0,
        damageBounced: 0,
        healingDone: 0,
        correctCount: 0,
        wrongCount: 0,
        skillsCast: 0,
        totalSolveMs: 0,
      };
    }

    tx.set(ref, {
      ...cur,
      status: 'appraisal',
      appraisalEndsAt: now + appraisalDurationMs,
      roundIndex: 0,
      roundStartedAt: now + appraisalDurationMs,
      roundDurationSec: firstRoundDurationSec,
      roundHitSequence: [],
      roundPlayerResults: {},
      roundClaimedBy: null,
      roundClaimedTeam: null,
      roundSummaryText: null,
      winnerTeam: null,
      red: createTeamState(redMembers),
      blue: createTeamState(blueMembers),
      players: resetPlayers,
      logs: [
        {
          id: `sys_${now}`,
          at: now,
          round: 1,
          team: 'neutral',
          actorName: 'Arena Arbiter',
          kind: 'system',
          text: 'Guild Appraisal Complete — Teams entering Shared-Question Combat!',
        },
      ],
      updatedAt: now,
    });
  });

  await updateDoc(doc(db, 'liveRooms', normalized), {
    phase: 'appraisal',
    questionIds,
    startedAt: new Date(now).toISOString(),
  });
}

export async function enterArenaLiveCombat(code: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const ref = arenaDocRef(normalized);
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const cur = snap.data() as ArenaBattleState;
    if (cur.status !== 'appraisal') return;
    tx.set(ref, {
      ...cur,
      status: 'live',
      roundIndex: 0,
      roundStartedAt: now,
      updatedAt: now,
    });
  });

  await updateDoc(doc(db, 'liveRooms', normalized), {
    phase: 'live',
  });
}

export async function submitArenaAnswer(
  code: string,
  actorUid: string,
  chosenLabel: string,
  question: Question
): Promise<{
  outcome: 'correct' | 'wrong' | 'ignored';
  damageDealt: number;
  bouncedDamage: number;
  wasCounter: boolean;
  wasCrit: boolean;
}> {
  const normalized = code.trim().toUpperCase();
  const ref = arenaDocRef(normalized);
  let result = {
    outcome: 'ignored' as 'correct' | 'wrong' | 'ignored',
    damageDealt: 0,
    bouncedDamage: 0,
    wasCounter: false,
    wasCrit: false,
  };
  let matchFinished = false;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const cur = snap.data() as ArenaBattleState;
    const resolved = resolveAnswerSubmission(cur, actorUid, chosenLabel, question, Date.now());
    result = {
      outcome: resolved.outcome,
      damageDealt: resolved.damageDealt,
      bouncedDamage: resolved.bouncedDamage,
      wasCounter: resolved.wasCounter,
      wasCrit: resolved.wasCrit,
    };
    if (resolved.outcome === 'ignored') return;
    matchFinished = resolved.nextState.status === 'finished';
    tx.set(ref, resolved.nextState);
  });

  if (matchFinished) {
    await updateDoc(doc(db, 'liveRooms', normalized), {
      phase: 'finished',
      finishedAt: new Date().toISOString(),
    }).catch(() => undefined);
  }

  return result;
}

export async function castArenaSkill(
  code: string,
  actorUid: string,
  skillId: string,
  question: Question
): Promise<{
  error?: string;
  personalHint?: { hintText: string; eliminatedOptions: string[] };
  revealedAnswer?: string;
}> {
  const normalized = code.trim().toUpperCase();
  const ref = arenaDocRef(normalized);
  let output: {
    error?: string;
    personalHint?: { hintText: string; eliminatedOptions: string[] };
    revealedAnswer?: string;
  } = {};

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      output = { error: 'Arena state missing.' };
      return;
    }
    const cur = snap.data() as ArenaBattleState;
    const res = resolveSkillCast(cur, actorUid, skillId, question, Date.now());
    if (res.error) {
      output = { error: res.error };
      return;
    }
    tx.set(ref, res.nextState);
    output = {
      personalHint: res.personalHint,
      revealedAnswer: res.revealedAnswer,
    };
  });

  return output;
}

export async function advanceArenaRoundTx(
  code: string,
  totalQuestions: number,
  expectedRoundIndex?: number,
  nextQuestionSubject?: SubjectArea | string | null
): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const ref = arenaDocRef(normalized);
  let matchFinished = false;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const cur = snap.data() as ArenaBattleState;
    if (cur.status !== 'live') return;
    if (
      typeof expectedRoundIndex === 'number' &&
      cur.roundIndex !== expectedRoundIndex
    ) {
      return;
    }
    const next = advanceArenaRound(
      cur,
      totalQuestions,
      Date.now(),
      nextQuestionSubject
    );
    matchFinished = next.status === 'finished';
    tx.set(ref, next);
  });

  if (matchFinished) {
    await updateDoc(doc(db, 'liveRooms', normalized), {
      phase: 'finished',
      finishedAt: new Date().toISOString(),
    }).catch(() => undefined);
  }
}
