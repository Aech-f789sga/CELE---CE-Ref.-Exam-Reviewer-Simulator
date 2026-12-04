/**
 * Pure combat math, difficulty scaling, question hints, skill execution,
 * and synthesized Web Audio feedback for Guild Arena battles.
 */
import type { Question, SubjectArea } from '../types/exam';
import { getEffectiveSkillMagnitude, getSkillById } from './arenaCatalog';
import type {
  ArenaBattleState,
  ArenaCombatLogEntry,
  ArenaCombatPlayerState,
  ArenaTeam,
  ArenaTeamState,
  QuestionDifficultyTier,
} from './arenaTypes';

/**
 * Multiplayer per-question durations aligned to CE board exam pacing:
 * - PSAD: 4.8 minutes (288s)
 * - HPGE: 4.8 minutes (288s)
 * - MSTC (MSTEC): 4.0 minutes (240s)
 */
export function getArenaRoundDurationSec(
  subject?: SubjectArea | string | null
): number {
  const normalized = String(subject ?? '').trim().toUpperCase();
  if (normalized === 'PSAD' || normalized === 'HPGE') return 288;
  if (normalized === 'MSTC' || normalized === 'MSTEC') return 240;
  return 240;
}

/**
 * Computes the wave attack multiplier (1.0, 0.5, 0.25, ...) for a correct strike
 * based on how many team alternations occurred before this strike:
 * - Uninterrupted first team (`E1`, or `E1 -> E2`): 100% (`1.0`)
 * - Opposing team replies before first team finishes (`E1 -> P1`): 50% (`0.5`)
 * - First team follows up after opposing reply (`E1 -> P1 -> E2`): 25% (`0.25`)
 */
export function getSequentialAttackMultiplier(
  hitSequence: ArenaTeam[],
  attackingTeam: ArenaTeam
): number {
  const seq = [...hitSequence, attackingTeam];
  let switches = 0;
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] !== seq[i - 1]) {
      switches += 1;
    }
  }
  return Math.pow(0.5, switches);
}

export const DIFFICULTY_BASE_DAMAGE: Record<QuestionDifficultyTier, number> = {
  Easy: 125,
  Moderate: 170,
  Hard: 225,
  Masterwork: 285,
};

export function classifyQuestionDifficulty(q: Question): {
  tier: QuestionDifficultyTier;
  baseDamage: number;
} {
  const stepCount = q.solution?.steps?.length ?? 0;
  const formulaCount = q.solution?.formulas?.length ?? 0;
  const textLen = q.text?.length ?? 0;
  const hasFigure = Boolean(q.figureSvg);
  const subjectBonus = q.subject === 'PSAD' ? 1 : q.subject === 'HPGE' ? 0.5 : 0;

  const score =
    (stepCount >= 5 ? 3 : stepCount >= 3 ? 2 : 1) +
    (formulaCount >= 2 ? 2 : formulaCount >= 1 ? 1 : 0) +
    (textLen > 240 ? 2 : textLen > 120 ? 1 : 0) +
    (hasFigure ? 1 : 0) +
    subjectBonus;

  if (score >= 7.5) return { tier: 'Masterwork', baseDamage: DIFFICULTY_BASE_DAMAGE.Masterwork };
  if (score >= 5.5) return { tier: 'Hard', baseDamage: DIFFICULTY_BASE_DAMAGE.Hard };
  if (score >= 3.5) return { tier: 'Moderate', baseDamage: DIFFICULTY_BASE_DAMAGE.Moderate };
  return { tier: 'Easy', baseDamage: DIFFICULTY_BASE_DAMAGE.Easy };
}

export function createTeamState(members: ArenaCombatPlayerState[]): ArenaTeamState {
  const totalHp =
    members.length > 0
      ? members.reduce((sum, m) => sum + m.appraisal.stats.hp, 0)
      : 900;

  // Passive starting barriers from Tank Mastery & Seraphim Species
  let startingBarrier = 0;
  for (const m of members) {
    if (m.appraisal.roleId === 'tank') startingBarrier += 180;
    if (m.appraisal.speciesId === 'seraphim') startingBarrier += 80;
  }

  return {
    hp: totalHp,
    maxHp: totalHp,
    lockedOutRound: null,
    counterMultiplier: 1.0,
    glitchedUntil: 0,
    clockHasteUntil: 0,
    clockHasteFactor: 1.0,
    clockHasteStartAt: 0,
    clockPenaltySec: 0,
    silencedUntil: 0,
    scrambleUntil: 0,
    deflectPct: 0,
    deflectHealPct: 0,
    bouncePct: 0,
    nextStrikeBonus: 0,
    armorPiercePct: 0,
    bonusCritPct: 0,
    lifestealPct: 0,
    barrierHp: startingBarrier,
    burnDamage: 0,
    allyHintRound: null,
    allyHintText: null,
    allyEliminatedOptions: [],
  };
}

/**
 * Computes effective remaining round seconds without ever jumping backward when Clock Haste expires.
 */
export function getEffectiveRoundRemainingSec(
  roundDurationSec: number,
  roundStartedAt: number,
  teamState: Pick<
    ArenaTeamState,
    'clockHasteUntil' | 'clockHasteFactor' | 'clockHasteStartAt' | 'clockPenaltySec'
  >,
  now = Date.now()
): number {
  const rawElapsedSec = Math.max(0, (now - roundStartedAt) / 1000);
  let activeExtraSec = 0;
  const hasteStart = teamState.clockHasteStartAt ?? 0;
  const hasteEnd = teamState.clockHasteUntil ?? 0;
  const hasteFactor = teamState.clockHasteFactor ?? 1;
  if (hasteFactor > 1 && hasteEnd > hasteStart && now > hasteStart) {
    const windowStart = Math.max(roundStartedAt, hasteStart);
    const windowEnd = Math.min(now, hasteEnd);
    if (windowEnd > windowStart) {
      activeExtraSec = ((windowEnd - windowStart) / 1000) * (hasteFactor - 1);
    }
  }
  const totalElapsedSec =
    rawElapsedSec + (teamState.clockPenaltySec ?? 0) + activeExtraSec;
  return Math.max(0, Math.ceil(roundDurationSec - totalElapsedSec));
}

export function opposingTeam(team: ArenaTeam): ArenaTeam {
  return team === 'red' ? 'blue' : 'red';
}

export function teamLabel(team: ArenaTeam): string {
  return team === 'red' ? 'Crimson Vanguard' : 'Azure Citadel';
}

export function generateQuestionHint(
  question: Question,
  eliminateCount: number
): { hintText: string; eliminatedOptions: string[] } {
  const formulas = question.solution?.formulas?.filter(Boolean) ?? [];
  const summary = question.solution?.summary?.trim();
  const topicTag = question.category || question.subject;

  const hintText =
    formulas.length > 0
      ? `${topicTag}: Consider governing relation — ${formulas[0]}`
      : summary
      ? `${topicTag}: ${summary.slice(0, 140)}${summary.length > 140 ? '…' : ''}`
      : `Focus on ${topicTag} fundamentals and dimensional units before solving.`;

  const wrongLabels = question.options
    .map((o) => o.label)
    .filter((l) => l !== question.correctAnswer);

  // Deterministic slice based on question id hash so reloads agree
  const seed = question.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const rotated = wrongLabels.map(
    (_, idx) => wrongLabels[(idx + seed) % wrongLabels.length]
  );

  return {
    hintText,
    eliminatedOptions: rotated.slice(
      0,
      Math.min(Math.max(1, wrongLabels.length), Math.max(1, eliminateCount))
    ),
  };
}

function makeLog(
  round: number,
  team: ArenaTeam | 'neutral',
  actorName: string,
  kind: ArenaCombatLogEntry['kind'],
  text: string,
  value?: number
): ArenaCombatLogEntry {
  return {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    round,
    team,
    actorName,
    kind,
    text,
    ...(typeof value === 'number' ? { value } : {}),
  };
}

function appendLogs(
  existing: ArenaCombatLogEntry[],
  added: ArenaCombatLogEntry[]
): ArenaCombatLogEntry[] {
  return [...added, ...existing].slice(0, 40);
}

/**
 * Resolves a player's submitted answer inside a shared-question combat round.
 * Returns mutated next battle state + combat feedback summary.
 */
export function resolveAnswerSubmission(
  state: ArenaBattleState,
  actorUid: string,
  chosenLabel: string,
  question: Question,
  now = Date.now(),
  rng: () => number = Math.random
): {
  nextState: ArenaBattleState;
  outcome: 'correct' | 'wrong' | 'ignored';
  damageDealt: number;
  bouncedDamage: number;
  wasCounter: boolean;
  wasCrit: boolean;
} {
  if (state.status !== 'live') {
    return {
      nextState: state,
      outcome: 'ignored',
      damageDealt: 0,
      bouncedDamage: 0,
      wasCounter: false,
      wasCrit: false,
    };
  }
  const actor = state.players[actorUid];
  if (!actor) {
    return {
      nextState: state,
      outcome: 'ignored',
      damageDealt: 0,
      bouncedDamage: 0,
      wasCounter: false,
      wasCrit: false,
    };
  }

  const attackerTeamKey = actor.team;
  const defenderTeamKey = opposingTeam(attackerTeamKey);
  const attackerTeam = { ...state[attackerTeamKey] };
  const defenderTeam = { ...state[defenderTeamKey] };

  const roundResults: Record<string, 'correct' | 'wrong'> = {
    ...(state.roundPlayerResults ?? {}),
  };
  const hitSequence: ArenaTeam[] = [...(state.roundHitSequence ?? [])];

  // Reject if round already ended, attacking team is locked out/swept, or this player already answered this round
  if (
    state.roundClaimedBy !== null ||
    attackerTeam.lockedOutRound === state.roundIndex ||
    roundResults[actorUid] !== undefined
  ) {
    return {
      nextState: state,
      outcome: 'ignored',
      damageDealt: 0,
      bouncedDamage: 0,
      wasCounter: false,
      wasCrit: false,
    };
  }

  const players: Record<string, ArenaCombatPlayerState> = { ...state.players };
  const updatedActor = { ...actor };

  const attackerMembers = Object.values(players).filter(
    (p) => p.team === attackerTeamKey
  );
  const defenderMembers = Object.values(players).filter(
    (p) => p.team === defenderTeamKey
  );

  const isCorrect = chosenLabel === question.correctAnswer;

  if (!isCorrect) {
    // Miss: deals 0 damage, records player's attempt as wrong, and arms opposing team's Counter-Attack!
    roundResults[actorUid] = 'wrong';
    const attackerAllAttempted = attackerMembers.every(
      (m) => roundResults[m.uid] !== undefined
    );
    const attackerAllMissed =
      attackerAllAttempted &&
      attackerMembers.every((m) => roundResults[m.uid] === 'wrong');

    if (attackerAllMissed) {
      attackerTeam.lockedOutRound = state.roundIndex;
    }

    const enemyHasFighter = defenderMembers.some(
      (p) => p.appraisal.roleId === 'fighter'
    );
    const boostedCounter = Math.max(
      defenderTeam.counterMultiplier,
      enemyHasFighter ? 2.15 : 1.9
    );
    defenderTeam.counterMultiplier = Math.round(boostedCounter * 100) / 100;
    updatedActor.wrongCount += 1;
    players[actorUid] = updatedActor;

    const allPlayersAttempted = Object.values(players).every(
      (p) => roundResults[p.uid] !== undefined
    );
    const everyoneMissed =
      allPlayersAttempted &&
      hitSequence.length === 0;

    // Check if the opposing team had already finished all their attacks cleanly before this miss
    const defenderAllAttempted =
      defenderMembers.length > 0 &&
      defenderMembers.every((m) => roundResults[m.uid] !== undefined);
    const defenderHasMiss = defenderMembers.some(
      (m) => roundResults[m.uid] === 'wrong'
    );
    const attackerHasHit = hitSequence.includes(attackerTeamKey);

    const finishedByCleanSweep =
      defenderAllAttempted && !defenderHasMiss && !attackerHasHit;
    if (finishedByCleanSweep) {
      attackerTeam.lockedOutRound = state.roundIndex;
    }

    const shouldEndRound =
      everyoneMissed || allPlayersAttempted || finishedByCleanSweep;

    const logEntry = makeLog(
      state.roundIndex + 1,
      attackerTeamKey,
      actor.name,
      'miss',
      `${actor.name} missed! ${teamLabel(defenderTeamKey)} armed ${boostedCounter}x Counter-Attack!`
    );

    const nextState: ArenaBattleState = {
      ...state,
      [attackerTeamKey]: attackerTeam,
      [defenderTeamKey]: defenderTeam,
      players,
      roundHitSequence: hitSequence,
      roundPlayerResults: roundResults,
      logs: appendLogs(state.logs, [logEntry]),
      roundClaimedBy: everyoneMissed
        ? 'STALEMATE'
        : shouldEndRound
        ? actorUid
        : null,
      roundClaimedTeam: shouldEndRound && !everyoneMissed ? state.roundClaimedTeam : null,
      roundSummaryText: everyoneMissed
        ? 'Both teams missed! Advancing to next duel round…'
        : shouldEndRound
        ? `Round complete! Advancing to next duel round…`
        : `${actor.name} missed — ${teamLabel(defenderTeamKey)} Counter-Attack armed (${boostedCounter}x)!`,
      updatedAt: now,
    };

    return {
      nextState,
      outcome: 'wrong',
      damageDealt: 0,
      bouncedDamage: 0,
      wasCounter: false,
      wasCrit: false,
    };
  }

  // CORRECT STRIKE — scale by wave position (100% / 50% / 25%...)
  const waveMultiplier = getSequentialAttackMultiplier(hitSequence, attackerTeamKey);
  const wavePct = Math.round(waveMultiplier * 1000) / 10;
  roundResults[actorUid] = 'correct';
  hitSequence.push(attackerTeamKey);

  const solveElapsedMs = Math.max(800, now - state.roundStartedAt);
  const diff = classifyQuestionDifficulty(question);
  const stats = actor.appraisal.stats;

  // Stat scaling (ATK + INT + Human/Mage/Assassin/Berserker traits)
  let raw = diff.baseDamage + stats.atk * 1.45 + stats.intel * 1.15;

  if (actor.appraisal.speciesId === 'human') raw *= 1.08;
  if (
    actor.appraisal.roleId === 'mage' &&
    (diff.tier === 'Hard' || diff.tier === 'Masterwork')
  ) {
    raw *= 1.25;
  }
  if (actor.appraisal.roleId === 'assassin' && solveElapsedMs <= 8000) {
    raw *= 1.22;
  }
  if (actor.appraisal.roleId === 'berserker') {
    const missingRatio = Math.max(0, 1 - attackerTeam.hp / Math.max(1, attackerTeam.maxHp));
    raw *= 1 + missingRatio * 0.45;
  }

  // Active strike buffs on team
  if (attackerTeam.nextStrikeBonus > 0) {
    raw *= 1 + attackerTeam.nextStrikeBonus;
  }

  // Counter-attack multiplier if enemy missed earlier in this round
  const wasCounter = attackerTeam.counterMultiplier > 1.01;
  if (wasCounter) {
    raw *= attackerTeam.counterMultiplier;
  }

  // Sequential wave attenuation (100% -> 50% -> 25%)
  raw *= waveMultiplier;

  // Critical hit roll
  const critChance = Math.min(
    95,
    stats.critPct +
      attackerTeam.bonusCritPct +
      (actor.appraisal.roleId === 'assassin' && solveElapsedMs <= 8000 ? 12 : 0) +
      (actor.appraisal.speciesId === 'beastkin' && solveElapsedMs <= 10000 ? 8 : 0)
  );
  const wasCrit = rng() * 100 < critChance;
  if (wasCrit) {
    raw *= 1.45;
  }

  // Target DEF & Armor Pierce
  const avgDef =
    defenderMembers.length > 0
      ? defenderMembers.reduce((s, p) => s + p.appraisal.stats.def, 0) / defenderMembers.length
      : 20;
  const piercePct = Math.min(
    90,
    attackerTeam.armorPiercePct + (actor.appraisal.roleId === 'ranger' ? 20 : 0)
  );
  const effectiveDef = avgDef * (1 - piercePct / 100);
  const defMitigation = Math.min(0.42, effectiveDef / (effectiveDef + 140));
  raw *= 1 - defMitigation;

  // Tank passive & Dwarf counter passive
  if (defenderMembers.some((p) => p.appraisal.roleId === 'tank')) {
    raw *= 0.9;
  }
  if (wasCounter && defenderMembers.some((p) => p.appraisal.speciesId === 'dwarf')) {
    raw *= 0.88;
  }

  // Deflect Ward mitigation (+ Aegis Conversion healing/MP)
  let deflectedAmount = 0;
  let aegisHeal = 0;
  if (defenderTeam.deflectPct > 0) {
    const effectiveDeflect = Math.min(85, defenderTeam.deflectPct * (1 - piercePct / 200));
    deflectedAmount = Math.round(raw * (effectiveDeflect / 100));
    raw -= deflectedAmount;
    defenderTeam.deflectPct = 0;

    if ((defenderTeam.deflectHealPct ?? 0) > 0 && deflectedAmount > 0) {
      aegisHeal = Math.round(deflectedAmount * ((defenderTeam.deflectHealPct ?? 0) / 100));
      defenderTeam.deflectHealPct = 0;
    } else {
      defenderTeam.deflectHealPct = 0;
    }
  }

  let finalDamage = Math.max(Math.round(25 * waveMultiplier), Math.round(raw));

  // Dragonkin burn passive on crit
  if (wasCrit && actor.appraisal.speciesId === 'dragonkin') {
    finalDamage += Math.round(40 * waveMultiplier);
  }

  // Apply Barrier absorption before Team HP
  let hpDamage = finalDamage;
  if (defenderTeam.barrierHp > 0) {
    const absorbed = Math.min(defenderTeam.barrierHp, hpDamage);
    defenderTeam.barrierHp -= absorbed;
    hpDamage -= absorbed;
  }
  defenderTeam.hp = Math.max(0, defenderTeam.hp - hpDamage);

  // Apply Aegis Conversion recovery if defender survived the strike
  if (aegisHeal > 0 && defenderTeam.hp > 0) {
    defenderTeam.hp = Math.min(defenderTeam.maxHp, defenderTeam.hp + aegisHeal);
    for (const defMember of defenderMembers) {
      const existing = players[defMember.uid] ?? defMember;
      players[defMember.uid] = {
        ...existing,
        mp: Math.min(existing.maxMp, existing.mp + 15),
      };
    }
  }

  // Mirror Bounce damage back onto attacking team!
  let bouncedDamage = 0;
  if (defenderTeam.bouncePct > 0) {
    const lichBonus = defenderMembers.some((p) => p.appraisal.speciesId === 'lich') ? 14 : 0;
    const bounceRate = Math.min(90, defenderTeam.bouncePct + lichBonus) / 100;
    bouncedDamage = Math.max(10, Math.round(finalDamage * bounceRate));
    attackerTeam.hp = Math.max(1, attackerTeam.hp - bouncedDamage);
    defenderTeam.bouncePct = 0;
  }

  // Demon Soul Siphon (first-strike of the round) + Lifesteal Strike conversion
  let selfHeal = 0;
  if (actor.appraisal.speciesId === 'demon' && hitSequence.length === 1) {
    selfHeal += 35;
  }
  if ((attackerTeam.lifestealPct ?? 0) > 0) {
    selfHeal += Math.round((finalDamage * Math.min(100, attackerTeam.lifestealPct ?? 0)) / 100);
    attackerTeam.lifestealPct = 0;
  }
  if (selfHeal > 0) {
    attackerTeam.hp = Math.min(attackerTeam.maxHp, attackerTeam.hp + selfHeal);
  }

  // Consume one-shot attacker strike buffs & attacker counter multiplier (keep defender's counter privilege if enemy missed)
  attackerTeam.nextStrikeBonus = 0;
  attackerTeam.armorPiercePct = 0;
  attackerTeam.bonusCritPct = 0;
  attackerTeam.counterMultiplier = 1.0;

  updatedActor.correctCount += 1;
  updatedActor.damageDealt += finalDamage;
  updatedActor.healingDone += selfHeal;
  updatedActor.totalSolveMs =
    (updatedActor.totalSolveMs ?? 0) + Math.min(180_000, solveElapsedMs);
  players[actorUid] = updatedActor;

  const logsToAdd: ArenaCombatLogEntry[] = [
    makeLog(
      state.roundIndex + 1,
      attackerTeamKey,
      actor.name,
      wasCounter ? 'counter' : 'strike',
      `${actor.name} solved (${diff.tier} · ${wavePct}% Strike) for ${finalDamage} ${
        wasCounter ? 'COUNTER ' : ''
      }${wasCrit ? 'CRIT ' : ''}DMG!`,
      finalDamage
    ),
  ];

  if (deflectedAmount > 0) {
    logsToAdd.push(
      makeLog(
        state.roundIndex + 1,
        defenderTeamKey,
        teamLabel(defenderTeamKey),
        'deflect',
        aegisHeal > 0
          ? `${teamLabel(defenderTeamKey)} Aegis absorbed ${deflectedAmount} DMG and converted +${aegisHeal} HP & +15 MP!`
          : `${teamLabel(defenderTeamKey)} Deflect Ward absorbed ${deflectedAmount} DMG!`,
        deflectedAmount
      )
    );
  }
  if (bouncedDamage > 0) {
    logsToAdd.push(
      makeLog(
        state.roundIndex + 1,
        defenderTeamKey,
        teamLabel(defenderTeamKey),
        'bounce',
        `${teamLabel(defenderTeamKey)} Mirror Bounce reflected ${bouncedDamage} DMG back!`,
        bouncedDamage
      )
    );
  }

  // Check clean sweep: all attacking team members solved with 0 misses before opposing team landed any hit
  const attackerAllAttempted =
    attackerMembers.length > 0 &&
    attackerMembers.every((m) => roundResults[m.uid] !== undefined);
  const attackerHasMiss = attackerMembers.some(
    (m) => roundResults[m.uid] === 'wrong'
  );
  const defenderHasHit = hitSequence.includes(defenderTeamKey);
  const isCleanSweep =
    attackerAllAttempted && !attackerHasMiss && !defenderHasHit;

  if (isCleanSweep) {
    defenderTeam.lockedOutRound = state.roundIndex;
  }

  const allPlayersAttempted = Object.values(players).every(
    (p) => roundResults[p.uid] !== undefined
  );
  const finished = defenderTeam.hp <= 0;
  const roundEnded = finished || isCleanSweep || allPlayersAttempted;

  const nextState: ArenaBattleState = {
    ...state,
    status: finished ? 'finished' : state.status,
    winnerTeam: finished ? attackerTeamKey : state.winnerTeam,
    [attackerTeamKey]: attackerTeam,
    [defenderTeamKey]: defenderTeam,
    players,
    roundHitSequence: hitSequence,
    roundPlayerResults: roundResults,
    roundClaimedBy: roundEnded ? actorUid : null,
    roundClaimedTeam: roundEnded ? attackerTeamKey : null,
    roundSummaryText: finished
      ? `${actor.name} landed the finishing ${finalDamage} DMG strike!`
      : isCleanSweep
      ? `${teamLabel(attackerTeamKey)} swept all attacks (${wavePct}%) before ${teamLabel(
          defenderTeamKey
        )} struck — advancing to next duel round…`
      : allPlayersAttempted
      ? `${actor.name} landed ${finalDamage} ${
          wasCounter ? 'Counter-' : ''
        }DMG (${wavePct}%) — all combatants done, advancing…`
      : `${actor.name} landed ${finalDamage} ${
          wasCounter ? 'Counter-' : ''
        }DMG (${wavePct}% · ${diff.tier})${
          bouncedDamage > 0 ? ` · ${bouncedDamage} Bounced!` : ''
        }`,
    logs: appendLogs(state.logs, logsToAdd),
    updatedAt: now,
  };

  return {
    nextState,
    outcome: 'correct',
    damageDealt: finalDamage,
    bouncedDamage,
    wasCounter,
    wasCrit,
  };
}

function applyClockHaste(
  team: ArenaTeamState,
  factor: number,
  durMs: number,
  now: number,
  roundStartedAt: number
): void {
  const prevStart = team.clockHasteStartAt ?? 0;
  const prevEnd = team.clockHasteUntil ?? 0;
  if (team.clockHasteFactor > 1 && prevEnd > prevStart && now > prevStart) {
    const doneStart = Math.max(roundStartedAt, prevStart);
    const doneEnd = Math.min(now, prevEnd);
    if (doneEnd > doneStart) {
      team.clockPenaltySec =
        (team.clockPenaltySec ?? 0) +
        ((doneEnd - doneStart) / 1000) * (team.clockHasteFactor - 1);
    }
  }
  team.clockHasteStartAt = now;
  team.clockHasteUntil = Math.max(prevEnd, now + durMs);
  team.clockHasteFactor = Math.max(team.clockHasteFactor, factor);
}

/**
 * Executes an equipped active skill cast with Mana, Cooldown, and 50% Off-Role enforcement.
 */
export function resolveSkillCast(
  state: ArenaBattleState,
  actorUid: string,
  skillId: string,
  question: Question,
  now = Date.now()
): {
  nextState: ArenaBattleState;
  error?: string;
  personalHint?: { hintText: string; eliminatedOptions: string[] };
  revealedAnswer?: string;
} {
  if (state.status !== 'live') return { nextState: state, error: 'Match is not live.' };
  const actor = state.players[actorUid];
  if (!actor) return { nextState: state, error: 'Player not found.' };

  const skill = getSkillById(skillId);
  if (!skill) return { nextState: state, error: 'Unknown skill.' };

  const casterTeamKey = actor.team;
  const enemyTeamKey = opposingTeam(casterTeamKey);
  const casterTeam = { ...state[casterTeamKey] };
  const enemyTeam = { ...state[enemyTeamKey] };

  if (
    casterTeam.silencedUntil > now &&
    skill.effectType !== 'CLEANSE_TEAM' &&
    skill.effectType !== 'STASIS_GUARD'
  ) {
    return { nextState: state, error: 'Your team is currently Silenced!' };
  }

  const readyRound = actor.cooldowns[skillId] ?? 0;
  if (readyRound > state.roundIndex) {
    return {
      nextState: state,
      error: `Skill on cooldown (${readyRound - state.roundIndex} round left).`,
    };
  }

  const manaCost =
    actor.appraisal.roleId === 'support' &&
    (skill.effectType === 'HINT_ALLIES' ||
      skill.effectType === 'TEAM_HEAL' ||
      skill.effectType === 'TEAM_MP_SURGE')
      ? Math.max(4, Math.round(skill.manaCost * 0.85))
      : skill.manaCost;

  if (actor.mp < manaCost) {
    return { nextState: state, error: `Not enough MP (needs ${manaCost} MP).` };
  }

  const skillSnap = actor.appraisal.equippedSkills.find((s) => s.id === skillId);
  const level = skillSnap?.level ?? 1;
  const eff = getEffectiveSkillMagnitude(skill, actor.appraisal.roleId, level);
  const mag = eff.magnitude;
  const durMs = (eff.durationSeconds ?? 4) * 1000;
  const faeBonusMs = actor.appraisal.speciesId === 'fae' ? 1500 : 0;

  const updatedActor: ArenaCombatPlayerState = {
    ...actor,
    mp: actor.mp - manaCost,
    skillsCast: actor.skillsCast + 1,
    cooldowns: {
      ...actor.cooldowns,
      [skillId]:
        state.roundIndex +
        Math.max(
          1,
          skill.cooldownRounds -
            (actor.appraisal.speciesId === 'elf' &&
            (skill.effectType === 'HINT_SELF' ||
              skill.effectType === 'HINT_ALLIES' ||
              skill.effectType === 'REVEAL_ANSWER')
              ? 1
              : 0)
        ),
    },
  };

  const players: Record<string, ArenaCombatPlayerState> = {
    ...state.players,
    [actorUid]: updatedActor,
  };
  let nextRoundResults: Record<string, 'correct' | 'wrong'> | undefined =
    state.roundPlayerResults ? { ...state.roundPlayerResults } : undefined;

  let logText = `${actor.name} cast ${skill.name}${eff.isOffRole ? ' (50% Off-Role)' : ''}`;
  let personalHint: { hintText: string; eliminatedOptions: string[] } | undefined;
  let revealedAnswer: string | undefined;

  const applyPaladinSacredVow = () => {
    if (actor.appraisal.roleId === 'paladin') {
      casterTeam.hp = Math.min(casterTeam.maxHp, casterTeam.hp + 35);
      updatedActor.healingDone += 35;
      players[actorUid] = updatedActor;
    }
  };

  switch (skill.effectType) {
    case 'GLITCH_ENEMY': {
      const autoResist = Object.values(players).some(
        (p) => p.team === enemyTeamKey && p.appraisal.speciesId === 'automaton'
      );
      const finalDur = Math.round((durMs + faeBonusMs) * (autoResist ? 0.6 : 1));
      enemyTeam.glitchedUntil = Math.max(enemyTeam.glitchedUntil, now + finalDur);
      logText += ` — Glitched enemy question for ${(finalDur / 1000).toFixed(1)}s!`;
      break;
    }
    case 'OPTION_SCRAMBLE': {
      const finalDur = durMs + faeBonusMs;
      enemyTeam.scrambleUntil = Math.max(enemyTeam.scrambleUntil ?? 0, now + finalDur);
      enemyTeam.nextStrikeBonus = Math.round(enemyTeam.nextStrikeBonus * 0.5 * 100) / 100;
      logText += ` — Scrambled enemy options for ${(finalDur / 1000).toFixed(1)}s and halved their Strike buff!`;
      break;
    }
    case 'HASTE_ENEMY_CLOCK': {
      const finalDur = durMs + faeBonusMs;
      applyClockHaste(enemyTeam, 1 + mag / 100, finalDur, now, state.roundStartedAt);
      logText += ` — Accelerated enemy clock (${enemyTeam.clockHasteFactor.toFixed(1)}x)!`;
      break;
    }
    case 'REVEAL_ANSWER': {
      revealedAnswer = question.correctAnswer;
      casterTeam.nextStrikeBonus += mag / 100;
      logText += ` — Invoked Oracle Sight (+${mag}% Strike)!`;
      break;
    }
    case 'HINT_SELF': {
      personalHint = generateQuestionHint(question, mag);
      logText += ` — Gained personal Scholar Hint.`;
      break;
    }
    case 'HINT_ALLIES': {
      const hint = generateQuestionHint(question, mag);
      casterTeam.allyHintRound = state.roundIndex;
      casterTeam.allyHintText = hint.hintText;
      casterTeam.allyEliminatedOptions = hint.eliminatedOptions;
      personalHint = hint;
      logText += ` — Broadcast Hint & eliminated ${hint.eliminatedOptions.length} option(s) for allies!`;
      break;
    }
    case 'DEFLECT_SHIELD': {
      casterTeam.deflectPct = Math.min(85, Math.max(casterTeam.deflectPct, mag));
      applyPaladinSacredVow();
      logText += ` — Armed ${casterTeam.deflectPct}% Damage Deflection!`;
      break;
    }
    case 'STASIS_GUARD': {
      casterTeam.deflectPct = Math.min(85, Math.max(casterTeam.deflectPct, mag));
      const bonusBarrier = Math.round(mag * 1.5);
      casterTeam.barrierHp += bonusBarrier;
      casterTeam.glitchedUntil = 0;
      casterTeam.silencedUntil = 0;
      casterTeam.scrambleUntil = 0;
      applyPaladinSacredVow();
      logText += ` — Stasis Guard: ${casterTeam.deflectPct}% Deflect, +${bonusBarrier} Barrier & Cleansed Glitch/Silence!`;
      break;
    }
    case 'AEGIS_CONVERSION': {
      casterTeam.deflectPct = Math.min(85, Math.max(casterTeam.deflectPct, mag));
      casterTeam.deflectHealPct = 50;
      applyPaladinSacredVow();
      logText += ` — Oathkeeper Aegis: ${casterTeam.deflectPct}% Deflect (converts 50% blocked DMG to HP + MP)!`;
      break;
    }
    case 'BOUNCE_THORNS': {
      casterTeam.bouncePct = Math.min(85, Math.max(casterTeam.bouncePct, mag));
      applyPaladinSacredVow();
      logText += ` — Armed ${casterTeam.bouncePct}% Mirror Damage Bounce!`;
      break;
    }
    case 'TEAM_HEAL': {
      const healMult =
        (actor.appraisal.roleId === 'support' ? 1.2 : 1) *
        (actor.appraisal.speciesId === 'seraphim' ? 1.12 : 1);
      const healAmt = Math.round(mag * healMult);
      casterTeam.hp = Math.min(casterTeam.maxHp, casterTeam.hp + healAmt);
      updatedActor.healingDone += healAmt;
      if (actor.appraisal.roleId === 'cleric') {
        casterTeam.glitchedUntil = 0;
        casterTeam.silencedUntil = 0;
        casterTeam.scrambleUntil = 0;
        casterTeam.barrierHp += Math.round(healAmt * 0.1);
      }
      players[actorUid] = updatedActor;
      logText += ` — Restored +${healAmt} Team HP!`;
      break;
    }
    case 'TEAM_BARRIER': {
      casterTeam.barrierHp += mag;
      applyPaladinSacredVow();
      logText += ` — Raised +${mag} HP Barrier!`;
      break;
    }
    case 'CLEANSE_TEAM': {
      casterTeam.glitchedUntil = 0;
      casterTeam.clockHasteUntil = 0;
      casterTeam.clockHasteStartAt = 0;
      casterTeam.clockHasteFactor = 1.0;
      casterTeam.silencedUntil = 0;
      casterTeam.scrambleUntil = 0;
      casterTeam.hp = Math.min(casterTeam.maxHp, casterTeam.hp + mag);
      updatedActor.healingDone += mag;
      players[actorUid] = updatedActor;
      logText += ` — Cleansed all debuffs & healed +${mag} HP!`;
      break;
    }
    case 'LOCKOUT_BREAKER': {
      const wasLocked = casterTeam.lockedOutRound === state.roundIndex;
      let clearedWrong = 0;
      casterTeam.lockedOutRound = null;
      if (nextRoundResults) {
        for (const member of Object.values(players)) {
          if (member.team === casterTeamKey && nextRoundResults[member.uid] === 'wrong') {
            delete nextRoundResults[member.uid];
            clearedWrong += 1;
          }
        }
      }
      if (wasLocked || clearedWrong > 0) {
        logText += ` — Second Wind! Broke team lockout & restored ${Math.max(1, clearedWrong)} retry attempt(s)!`;
      } else {
        casterTeam.barrierHp += mag;
        casterTeam.nextStrikeBonus += 0.2;
        logText += ` — Guarded +${mag} Barrier HP & +20% Strike!`;
      }
      break;
    }
    case 'MANA_SURGE': {
      updatedActor.mp = Math.min(updatedActor.maxMp, updatedActor.mp + mag);
      players[actorUid] = updatedActor;
      logText += ` — Restored +${mag} MP!`;
      break;
    }
    case 'TEAM_MP_SURGE': {
      let restoredCount = 0;
      for (const [id, p] of Object.entries(players)) {
        if (p.team === casterTeamKey) {
          players[id] = {
            ...p,
            mp: Math.min(p.maxMp, p.mp + mag),
          };
          restoredCount += 1;
        }
      }
      logText += ` — Restored +${mag} MP across ${restoredCount} squadmate(s)!`;
      break;
    }
    case 'COOLDOWN_RESET': {
      for (const key of Object.keys(updatedActor.cooldowns)) {
        if (key !== skillId) {
          updatedActor.cooldowns[key] = Math.max(0, updatedActor.cooldowns[key] - mag);
        }
      }
      players[actorUid] = updatedActor;
      logText += ` — Reduced skill cooldowns by ${mag} round(s)!`;
      break;
    }
    case 'COUNTER_AMPLIFY': {
      casterTeam.counterMultiplier =
        Math.round((casterTeam.counterMultiplier + mag / 100) * 100) / 100;
      logText += ` — Counter-Attack boosted to ${casterTeam.counterMultiplier}x!`;
      break;
    }
    case 'PIERCE_ARMOR': {
      casterTeam.armorPiercePct = Math.min(90, Math.max(casterTeam.armorPiercePct, mag));
      logText += ` — Next hit ignores ${casterTeam.armorPiercePct}% DEF!`;
      break;
    }
    case 'GUARD_BREAK': {
      const wipedBarrier = enemyTeam.barrierHp;
      enemyTeam.barrierHp = 0;
      enemyTeam.deflectPct = 0;
      enemyTeam.deflectHealPct = 0;
      enemyTeam.bouncePct = 0;
      casterTeam.nextStrikeBonus += mag / 100;
      logText += ` — Shattered enemy wards${wipedBarrier > 0 ? ` (-${wipedBarrier} Shield)` : ''} & +${mag}% Strike!`;
      break;
    }
    case 'CRIT_SURGE': {
      casterTeam.bonusCritPct = Math.min(90, casterTeam.bonusCritPct + mag);
      logText += ` — +${mag}% Critical Chance armed!`;
      break;
    }
    case 'SILENCE_ENEMY': {
      enemyTeam.silencedUntil = Math.max(enemyTeam.silencedUntil, now + durMs + faeBonusMs);
      logText += ` — Silenced enemy spells for ${((durMs + faeBonusMs) / 1000).toFixed(1)}s!`;
      break;
    }
    case 'BURN_DOT': {
      const immediateBurn = Math.round(mag * 0.6);
      const persistentDot = Math.round(mag * 0.65);
      let burnHpDmg = immediateBurn;
      if (enemyTeam.barrierHp > 0) {
        const absorbed = Math.min(enemyTeam.barrierHp, burnHpDmg);
        enemyTeam.barrierHp -= absorbed;
        burnHpDmg -= absorbed;
      }
      enemyTeam.hp = Math.max(1, enemyTeam.hp - burnHpDmg);
      enemyTeam.burnDamage += persistentDot;
      updatedActor.damageDealt += immediateBurn;
      players[actorUid] = updatedActor;
      logText += ` — Scorched enemy for ${immediateBurn} DMG + ${persistentDot} Burn DoT at round end!`;
      break;
    }
    case 'MANA_DRAIN': {
      const perEnemyDrain = Math.round(mag * 0.65);
      let totalDrained = 0;
      for (const [id, p] of Object.entries(players)) {
        if (p.team === enemyTeamKey && p.mp > 0) {
          const drained = Math.min(p.mp, perEnemyDrain);
          players[id] = { ...p, mp: p.mp - drained };
          totalDrained += drained;
        }
      }
      const gainedMp = Math.max(Math.round(mag * 0.4), Math.round(totalDrained * 0.65));
      updatedActor.mp = Math.min(updatedActor.maxMp, updatedActor.mp + gainedMp);
      players[actorUid] = updatedActor;
      casterTeam.nextStrikeBonus += 0.15;
      logText += ` — Drained ${totalDrained} enemy MP (+${gainedMp} MP, +15% Strike)!`;
      break;
    }
    case 'DOMAIN_EXPANSION': {
      enemyTeam.glitchedUntil = Math.max(enemyTeam.glitchedUntil, now + durMs);
      applyClockHaste(enemyTeam, 1.8, durMs, now, state.roundStartedAt);
      casterTeam.nextStrikeBonus += mag / 100;
      logText += ` — Expanded Domain (Glitch + Clock Haste + +${mag}% Strike)!`;
      break;
    }
    case 'EXECUTE_STRIKE': {
      const isLowHp = enemyTeam.hp <= enemyTeam.maxHp * 0.5;
      const bonusPct = isLowHp ? mag : Math.max(10, Math.round(mag * 0.35));
      casterTeam.nextStrikeBonus += bonusPct / 100;
      logText += isLowHp
        ? ` — Execution Threshold active! (+${bonusPct}% Strike vs low-HP foe)`
        : ` — Armed +${bonusPct}% Strike (scales to +${mag}% below 50% HP)!`;
      break;
    }
    case 'LIFESTEAL_STRIKE': {
      const stealPct = Math.min(100, mag);
      casterTeam.lifestealPct = Math.min(100, Math.max(casterTeam.lifestealPct ?? 0, stealPct));
      casterTeam.nextStrikeBonus += 0.15;
      logText += ` — Next hit steals ${casterTeam.lifestealPct}% damage as Team HP (+15% Strike)!`;
      break;
    }
    case 'SPEED_CAST': {
      const refund = Math.round(manaCost * 0.35);
      updatedActor.mp = Math.min(updatedActor.maxMp, updatedActor.mp + refund);
      players[actorUid] = updatedActor;
      casterTeam.nextStrikeBonus += mag / 100;
      casterTeam.bonusCritPct = Math.min(90, casterTeam.bonusCritPct + 12);
      logText += ` — Quick-Strike +${mag}%, +12% Crit & refunded +${refund} MP!`;
      break;
    }
    case 'POWER_STRIKE':
    default: {
      casterTeam.nextStrikeBonus += mag / 100;
      logText += ` — Empowered next strike (+${mag}%)!`;
      break;
    }
  }

  const teamTotalCasts = Object.values(players)
    .filter((p) => p.team === casterTeamKey)
    .reduce((s, p) => s + p.skillsCast, 0);
  if (skill.effectType === 'CHAIN_OVERDRIVE') {
    const comboBonus = Math.min(90, teamTotalCasts * 15);
    casterTeam.nextStrikeBonus += (mag + comboBonus) / 100;
    logText = `${actor.name} cast ${skill.name}${eff.isOffRole ? ' (50% Off-Role)' : ''} — Chain Overdrive (+${mag}% + ${comboBonus}% Combo = +${mag + comboBonus}% Strike)!`;
  }

  const logEntry = makeLog(
    state.roundIndex + 1,
    casterTeamKey,
    actor.name,
    'skill',
    logText
  );

  return {
    nextState: {
      ...state,
      [casterTeamKey]: casterTeam,
      [enemyTeamKey]: enemyTeam,
      players,
      ...(nextRoundResults !== undefined ? { roundPlayerResults: nextRoundResults } : {}),
      logs: appendLogs(state.logs, [logEntry]),
      updatedAt: now,
    },
    personalHint,
    revealedAnswer,
  };
}

/**
 * Advances to the next round, ticks Burn DoT, applies Chronomancer Temporal Flux, and regenerates MP.
 */
export function advanceArenaRound(
  state: ArenaBattleState,
  totalQuestions: number,
  now = Date.now(),
  nextQuestionSubject?: SubjectArea | string | null
): ArenaBattleState {
  if (state.status !== 'live') return state;
  const nextIndex = state.roundIndex + 1;
  if (nextIndex >= totalQuestions || state.red.hp <= 0 || state.blue.hp <= 0) {
    const winner: ArenaTeam =
      state.red.hp === state.blue.hp
        ? 'red'
        : state.red.hp > state.blue.hp
        ? 'red'
        : 'blue';
    return {
      ...state,
      status: 'finished',
      winnerTeam: state.winnerTeam ?? winner,
      updatedAt: now,
    };
  }

  // Chronomancer · Temporal Flux triggers on every 3rd round (rounds 3, 6, 9 -> nextIndex 2, 5, 8...)
  const isTemporalFluxRound = (nextIndex + 1) % 3 === 0;
  const players: Record<string, ArenaCombatPlayerState> = {};
  for (const [uid, p] of Object.entries(state.players)) {
    const mpRegen = 18 + (p.appraisal.speciesId === 'automaton' ? 8 : 0);
    let nextCooldowns = p.cooldowns;
    if (isTemporalFluxRound && p.appraisal.roleId === 'chronomancer') {
      nextCooldowns = {};
      for (const [skId, readyRound] of Object.entries(p.cooldowns)) {
        nextCooldowns[skId] = Math.max(0, readyRound - 1);
      }
    }
    players[uid] = {
      ...p,
      mp: Math.min(p.maxMp, p.mp + mpRegen),
      cooldowns: nextCooldowns,
    };
  }

  const transitionLogs: ArenaCombatLogEntry[] = [];
  const tickTeamForNewRound = (teamKey: ArenaTeam, teamState: ArenaTeamState): ArenaTeamState => {
    let nextHp = teamState.hp;
    let nextBarrier = teamState.barrierHp;
    if (teamState.burnDamage > 0) {
      let rem = teamState.burnDamage;
      if (nextBarrier > 0) {
        const absorbed = Math.min(nextBarrier, rem);
        nextBarrier -= absorbed;
        rem -= absorbed;
      }
      nextHp = Math.max(1, nextHp - rem);
      transitionLogs.push(
        makeLog(
          nextIndex + 1,
          teamKey,
          'Burn DoT',
          'skill',
          `${teamLabel(teamKey)} took ${teamState.burnDamage} Burn DoT entering Round ${nextIndex + 1}!`,
          teamState.burnDamage
        )
      );
    }

    return {
      ...teamState,
      hp: nextHp,
      barrierHp: nextBarrier,
      burnDamage: 0,
      lockedOutRound: null,
      counterMultiplier: 1.0,
      clockHasteUntil: 0,
      clockHasteStartAt: 0,
      clockHasteFactor: 1.0,
      clockPenaltySec: 0,
      scrambleUntil: 0,
      allyHintRound: null,
      allyHintText: null,
      allyEliminatedOptions: [],
    };
  };

  const nextRed = tickTeamForNewRound('red', state.red);
  const nextBlue = tickTeamForNewRound('blue', state.blue);

  return {
    ...state,
    roundIndex: nextIndex,
    roundStartedAt: now,
    roundDurationSec: nextQuestionSubject
      ? getArenaRoundDurationSec(nextQuestionSubject)
      : state.roundDurationSec,
    roundHitSequence: [],
    roundPlayerResults: {},
    roundClaimedBy: null,
    roundClaimedTeam: null,
    roundSummaryText: null,
    red: nextRed,
    blue: nextBlue,
    players,
    logs: transitionLogs.length > 0 ? appendLogs(state.logs, transitionLogs) : state.logs,
    updatedAt: now,
  };
}

/* ==========================================================================
   SYNTHESIZED MEDIEVAL-FANTASY AUDIO FEEDBACK (WEB AUDIO API)
   ========================================================================== */

let audioCtx: AudioContext | null = null;

export function playArenaSfx(
  kind: 'strike' | 'counter' | 'miss' | 'deflect' | 'skill' | 'victory',
  enabled = true
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();

    const now = audioCtx.currentTime;
    const playTone = (freq: number, dur: number, type: OscillatorType, gainVal: number, delay = 0) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(gainVal, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    switch (kind) {
      case 'strike':
        playTone(280, 0.12, 'triangle', 0.14);
        playTone(440, 0.18, 'sine', 0.11, 0.05);
        break;
      case 'counter':
        playTone(220, 0.12, 'sawtooth', 0.12);
        playTone(523.25, 0.22, 'triangle', 0.15, 0.06);
        playTone(659.25, 0.24, 'sine', 0.12, 0.12);
        break;
      case 'miss':
        playTone(190, 0.18, 'sawtooth', 0.09);
        playTone(135, 0.24, 'triangle', 0.08, 0.1);
        break;
      case 'deflect':
        playTone(740, 0.14, 'sine', 0.11);
        playTone(987, 0.2, 'triangle', 0.09, 0.05);
        break;
      case 'skill':
        playTone(523.25, 0.12, 'sine', 0.09);
        playTone(783.99, 0.18, 'sine', 0.08, 0.06);
        break;
      case 'victory':
        playTone(523.25, 0.18, 'triangle', 0.12, 0);
        playTone(659.25, 0.18, 'triangle', 0.12, 0.12);
        playTone(783.99, 0.22, 'triangle', 0.13, 0.24);
        playTone(1046.5, 0.36, 'sine', 0.14, 0.36);
        break;
    }
  } catch {
    /* ignore blocked audio context */
  }
}
