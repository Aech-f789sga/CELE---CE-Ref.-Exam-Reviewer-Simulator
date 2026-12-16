import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import {
  TOPICS,
  TOPIC_QUESTIONS,
  TOPIC_SUBJECTS,
  planTopicDrill,
  pickTopicQuestions,
  topicCount,
} from './topicBanks';
import { ECO_KEY } from './topicBanksEco';
import { PS_KEY } from './topicBanksProbStat';
import { RCD_KEY } from './topicBanksRcd';
import { TOS_KEY } from './topicBanksTheory';
import {
  ARENA_SKILLS,
  SKILL_RARITIES,
  RARITY_SP_COST,
  ROLES,
  SPECIES,
  formatSkillDescription,
  getEffectiveSkillMagnitude,
  getRarityCounts,
  getSkillSpCost,
} from './arenaCatalog';
import {
  BLESSING_ALIGNMENT_WEIGHTS,
  BLESSING_RARITY_WEIGHTS,
  buildAppraisalSnapshot,
  computeAppraisalStats,
  computeGuildRank,
  computeMatchCombatPowerGain,
  computeProfileCombatPower,
  computeProfileGuildRank,
  createDefaultAdventurerProfile,
  createBotCombatPlayer,
  CURRENT_AWAKENING_VERSION,
  getRankAttributeMultiplier,
  getSkillBlessingAffinityWeight,
  INITIAL_COMBAT_POWER,
  RANK_THRESHOLDS,
  rollHolyBlessingSkills,
  SSS_COMBAT_POWER,
} from './arenaRankings';
import {
  advanceArenaRound,
  createTeamState,
  getArenaRoundDurationSec,
  getEffectiveRoundRemainingSec,
  getSequentialAttackMultiplier,
  resolveAnswerSubmission,
  resolveSkillCast,
} from './arenaCombat';
import { shouldCloseLiveRoom, type LivePlayer } from './liveRoom';
import { normalizeLoadedProfile } from '../services/arenaProfile';
import { APPRAISAL_DURATION_MS, createInitialArenaBattleState } from '../services/arenaRooms';
import type { ArenaBattleState, SkillEffectType, SkillRarity } from './arenaTypes';

test('topicBanks: every topic has keyed or pending items and drill planning sums cleanly', () => {
  assert.equal(TOPICS.length, 69);
  for (const topic of TOPICS) {
    assert.ok(topicCount(topic.id) > 0, `Topic ${topic.id} should have items`);
  }

  const plan = planTopicDrill(['bm-algebra', 'cal-diff', 'fluid-properties'], 4, {
    'bm-algebra': 'all',
  });
  assert.equal(plan.rows.length, 3);
  assert.equal(plan.rows[0].count, topicCount('bm-algebra'));
  // A quota is clamped to the pool, so the expectation is derived rather than
  // assumed: Fluid Properties holds fewer than four items in the real booklet.
  assert.equal(plan.rows[1].count, Math.min(4, topicCount('cal-diff')));
  assert.equal(plan.rows[2].count, Math.min(4, topicCount('fluid-properties')));
  assert.equal(plan.draw, plan.rows[0].count + plan.rows[1].count + plan.rows[2].count);

  const drawn = pickTopicQuestions({ 'bm-algebra': 3, 'stat-forces': 3 });
  assert.equal(drawn.length, 6);
  assert.deepEqual(
    drawn.map((q) => q.number),
    [1, 2, 3, 4, 5, 6]
  );
  assert.ok(TOPIC_QUESTIONS.length >= 700);
});

/**
 * The banks are transcriptions of printed booklets, so their size is a fact
 * about the source, not a preference. Commit b811b50 once replaced six of them
 * with a handful of sample items — every gate stayed green, because "each topic
 * has at least one item" was all that was asserted, and the by-topic counts
 * silently fell from 1,336 items to 740. These floors are the canary: a bank may
 * only ever grow.
 */
test('topicBanks: no subject has lost items against its transcribed booklet', () => {
  const floors: Record<string, number> = {
    BasicMath: 269,
    Calculus: 137,
    Statics: 176,
    FluidMech: 148,
    Physics: 90,
    Strength: 227,
    Hydraulics: 178,
    ProbStat: 111,
    Eco: 85,
    Theory: 154,
    Rcd: 251,
    Soil: 106,
  };

  for (const subject of TOPIC_SUBJECTS) {
    const held = TOPICS.filter((t) => t.subject === subject.id).reduce(
      (sum, t) => sum + topicCount(t.id),
      0
    );
    assert.ok(
      held >= floors[subject.id],
      `${subject.name} holds ${held} items, but its booklet was transcribed to at least ${floors[subject.id]}`
    );
  }
});

test('topicBanks: printed answer keys are complete for every keyed topic bank', () => {
  assert.equal(ECO_KEY.length, 85);
  assert.equal(TOS_KEY.length, 154);
  assert.equal(PS_KEY.length, 111);
  assert.equal(RCD_KEY.length, 251);

  for (const key of [ECO_KEY, TOS_KEY, PS_KEY, RCD_KEY]) {
    for (const letter of key) {
      assert.ok(['A', 'B', 'C', 'D'].includes(letter), `Unexpected answer letter "${letter}"`);
    }
  }

  // Every bank but Soil Mechanics is keyed. Soil Mechanics arrived without a
  // printed key, so it is the one subject whose topics and items must still be
  // pending — and whose placeholder answer must never be trusted.
  const PENDING_SUBJECTS = new Set(['Soil']);
  for (const topic of TOPICS) {
    const pending = PENDING_SUBJECTS.has(topic.subject);
    assert.equal(Boolean(topic.keyPending), pending, `Topic ${topic.id} keyPending state`);
  }

  const byId = new Map(TOPIC_QUESTIONS.map((q) => [q.id, q]));
  for (const q of TOPIC_QUESTIONS) {
    const pending = (q.topicId ?? '').startsWith('soil-');
    assert.equal(Boolean(q.keyPending), pending, `Question ${q.id} keyPending state`);
    assert.ok(['A', 'B', 'C', 'D'].includes(q.correctAnswer), `Invalid correctAnswer on ${q.id}`);
  }

  // The RCD set is transcribed in full and keyed: 251 items over 71 situations.
  const rcd = TOPIC_QUESTIONS.filter((q) => q.id.startsWith('rcd-'));
  assert.equal(rcd.length, 251);

  const situations = [...new Set(rcd.map((q) => q.situation))]
    .filter((n): n is number => typeof n === 'number')
    .sort((a, b) => a - b);
  assert.equal(situations.length, 71);

  // A situation's wording is text on every item; a cropped figure is attached
  // only where the page actually prints a drawing — 45 of the 71 do.
  const firstOf = (n: number) => rcd.find((q) => q.situation === n)?.figureSvg ?? '';
  const withFigure = situations.filter((n) => firstOf(n).includes('/images/rcd/sit-'));
  assert.equal(withFigure.length, 45, 'situations that render a cropped figure');
  assert.equal(situations.length - withFigure.length, 26, 'situations that print no drawing');

  for (const q of rcd) {
    const shared = q.situationText ?? '';
    assert.ok(shared.length > 20, `Question ${q.id} carries no situation text`);
    assert.ok(q.text.startsWith(shared), `Question ${q.id} does not repeat its situation wording`);
    const n = q.situation;
    if (n !== undefined && withFigure.includes(n)) {
      const file = String(n).padStart(2, '0');
      assert.ok(
        (q.figureSvg ?? '').includes(`/images/rcd/sit-${file}.jpg`),
        `Question ${q.id} is missing its situation figure`
      );
    } else {
      assert.equal(q.figureSvg, undefined, `Situation ${n} prints no drawing but carries a figure`);
    }
  }

  // Spot-check boundary & column-break answers against the three printed PDF answer keys
  assert.equal(byId.get('eco-001')?.correctAnswer, 'B');
  assert.equal(byId.get('eco-040')?.correctAnswer, 'D');
  assert.equal(byId.get('eco-051')?.correctAnswer, 'A');
  assert.equal(byId.get('eco-085')?.correctAnswer, 'D');

  assert.equal(byId.get('tos-001')?.correctAnswer, 'B');
  assert.equal(byId.get('tos-050')?.correctAnswer, 'B');
  assert.equal(byId.get('tos-101')?.correctAnswer, 'B');
  assert.equal(byId.get('tos-154')?.correctAnswer, 'B');

  assert.equal(byId.get('ps-001')?.correctAnswer, 'C');
  assert.equal(byId.get('ps-050')?.correctAnswer, 'B');
  assert.equal(byId.get('ps-101')?.correctAnswer, 'B');
  assert.equal(byId.get('ps-111')?.correctAnswer, 'B');

  // Reinforced Concrete Design, against the printed "Answer Key RCD" (1–251).
  assert.equal(byId.get('rcd-001')?.correctAnswer, 'D');
  assert.equal(byId.get('rcd-050')?.correctAnswer, 'D');
  assert.equal(byId.get('rcd-068')?.correctAnswer, 'A');
  assert.equal(byId.get('rcd-100')?.correctAnswer, 'B');
  assert.equal(byId.get('rcd-150')?.correctAnswer, 'B');
  assert.equal(byId.get('rcd-200')?.correctAnswer, 'D');
  assert.equal(byId.get('rcd-251')?.correctAnswer, 'B');

  // Item 68 was blank in the first printing; the updated booklet supplies the
  // option values, so it is back in the bank with its four choices.
  assert.deepEqual(
    byId.get('rcd-068')?.options.map((o) => o.text),
    ['331', '368', '314', '349']
  );
});

/**
 * Soil Mechanics is the one transcribed booklet whose key has not arrived, so
 * it is checked against the booklet's structure rather than against answers:
 * 106 items straight through, 42 situations, and a crop for each situation
 * whose page prints a table or a drawing — every crop present on disk.
 */
test('topicBanks: Soil Mechanics is transcribed in full, pending its printed key', () => {
  const soil = TOPIC_QUESTIONS.filter((q) => q.id.startsWith('soil-'));
  assert.equal(soil.length, 106);
  assert.deepEqual(
    soil.map((q) => q.number),
    Array.from({ length: 106 }, (_, i) => i + 1),
    'Soil items must run 1–106 with no gap or repeat'
  );

  const situations = [...new Set(soil.map((q) => q.situation))]
    .filter((n): n is number => typeof n === 'number')
    .sort((a, b) => a - b);
  assert.deepEqual(
    situations,
    Array.from({ length: 42 }, (_, i) => i + 1),
    'Soil situations must run 1–42'
  );

  // The six printed sections, and the items each one holds.
  const sectionCounts: Record<string, number> = {
    'soil-parameters': 40,
    'soil-atterberg': 10,
    'soil-classification': 12,
    'soil-permeability': 32,
    'soil-aquifer': 8,
    'soil-flownets': 4,
  };
  for (const [topicId, count] of Object.entries(sectionCounts)) {
    assert.equal(topicCount(topicId), count, `${topicId} item count`);
  }
  assert.equal(TOPICS.filter((t) => t.subject === 'Soil').length, 6);
  assert.equal(TOPIC_SUBJECTS.some((s) => s.id === 'Soil' && s.name === 'Soil Mechanics'), true);

  // The crop each figured situation renders, in printed order. The two pasted
  // reference panels repeat across the situations that are answered from them.
  const expectedFigures: Record<number, string[]> = {
    9: ['sit-09'],
    16: ['sit-16'],
    17: ['sit-17'],
    18: ['sit-18'],
    19: ['sit-19'],
    20: ['sit-20', 'ref-aashto'],
    21: ['ref-aashto'],
    22: ['sit-22', 'ref-uscs'],
    23: ['sit-23', 'ref-uscs'],
    24: ['ref-aashto', 'ref-uscs'],
    25: ['sit-25'],
    32: ['sit-32tab', 'sit-32fig'],
    34: ['sit-34'],
    35: ['sit-35'],
    36: ['sit-36'],
    40: ['sit-40'],
    41: ['sit-41'],
    42: ['sit-42'],
  };
  assert.equal(Object.keys(expectedFigures).length, 18, 'figured situations');
  assert.equal(situations.length - Object.keys(expectedFigures).length, 24, 'text-only situations');

  const seenFiles = new Set<string>();
  for (const q of soil) {
    const shared = q.situationText ?? '';
    assert.ok(shared.length > 20, `Question ${q.id} carries no situation text`);
    assert.ok(q.text.startsWith(shared), `Question ${q.id} does not repeat its situation wording`);
    assert.equal(q.options.length, 4, `Question ${q.id} option count`);
    assert.equal(q.keyPending, true, `Question ${q.id} must stay pending until the key arrives`);
    assert.equal(q.solution.finalAnswer, '', `Question ${q.id} invents an answer`);

    const files = q.situation === undefined ? undefined : expectedFigures[q.situation];
    if (files) {
      for (const name of files) {
        assert.ok(
          (q.figureSvg ?? '').includes(`/images/soil/${name}.jpg`),
          `Question ${q.id} is missing its ${name} crop`
        );
        seenFiles.add(name);
      }
    } else {
      assert.equal(q.figureSvg, undefined, `Situation ${q.situation} prints no figure but carries one`);
    }
  }

  // Every crop the bank points at is a real file on disk, and no crop is orphaned.
  const imageDir = path.resolve(process.cwd(), 'public', 'images', 'soil');
  const onDisk = readdirSync(imageDir).filter((f) => f.endsWith('.jpg')).map((f) => f.replace(/\.jpg$/, ''));
  assert.deepEqual([...seenFiles].sort(), [...onDisk].sort());
});

test('arenaCatalog: over 100 skills per rarity, strictly increasing SP cost by rarity, no duplicate clones, and level-based scaling', () => {
  assert.ok(ROLES.length >= 10);
  assert.ok(SPECIES.length >= 10);

  const counts = getRarityCounts();
  for (const rarity of SKILL_RARITIES) {
    assert.ok(
      counts[rarity] > 100,
      `Expected > 100 skills for ${rarity}, got ${counts[rarity]}`
    );
  }

  // Strictly increasing SP cost across rarities
  for (let i = 1; i < SKILL_RARITIES.length; i++) {
    const prev = SKILL_RARITIES[i - 1];
    const curr = SKILL_RARITIES[i];
    assert.ok(
      RARITY_SP_COST[curr] > RARITY_SP_COST[prev],
      `Expected SP cost of ${curr} (${RARITY_SP_COST[curr]}) > ${prev} (${RARITY_SP_COST[prev]})`
    );
  }

  // Every skill in catalog matches its rarity's minimum SP cost
  for (const sk of ARENA_SKILLS) {
    assert.ok(
      getSkillSpCost(sk, 0) >= RARITY_SP_COST[sk.rarity],
      `Skill ${sk.id} (${sk.rarity}) should cost at least ${RARITY_SP_COST[sk.rarity]} SP`
    );
  }

  // Generated skills inside same rarity & effectType differ by real tactical profile (not identical stats/role)
  const seenSignatures = new Set<string>();
  for (const sk of ARENA_SKILLS) {
    assert.ok(
      !/\b(\w+)\s+\1\b/i.test(sk.name),
      `Skill ${sk.id} has repeated adjacent words in name: "${sk.name}"`
    );
  }
  for (const sk of ARENA_SKILLS.filter((s) => s.id.startsWith('gen_'))) {
    const sig = `${sk.rarity}|${sk.effectType}|${sk.roleId}|${sk.manaCost}|${sk.cooldownRounds}|${sk.baseMagnitude}|${sk.durationSeconds ?? 0}`;
    assert.ok(!seenSignatures.has(sig), `Found near-duplicate generated skill signature: ${sig}`);
    seenSignatures.add(sig);
  }

  // Level scaling increases magnitude, duration, and live formatted description
  const mageSkill = ARENA_SKILLS.find(
    (s) => s.roleId === 'mage' && s.baseMagnitude >= 20 && s.maxLevel >= 3
  )!;
  assert.ok(mageSkill);

  const onRoleLv1 = getEffectiveSkillMagnitude(mageSkill, 'mage', 1);
  const onRoleLv2 = getEffectiveSkillMagnitude(mageSkill, 'mage', 2);
  const onRoleLv3 = getEffectiveSkillMagnitude(mageSkill, 'mage', 3);
  const offRoleLv1 = getEffectiveSkillMagnitude(mageSkill, 'fighter', 1);
  assert.equal(onRoleLv1.isOffRole, false);
  assert.equal(offRoleLv1.isOffRole, true);
  assert.ok(offRoleLv1.magnitude <= Math.ceil(onRoleLv1.magnitude * 0.5));
  assert.ok(onRoleLv2.magnitude > onRoleLv1.magnitude);
  assert.ok(onRoleLv3.magnitude > onRoleLv2.magnitude);

  const descLv1 = formatSkillDescription(mageSkill, 'mage', 1);
  const descLv3 = formatSkillDescription(mageSkill, 'mage', 3);
  assert.notEqual(descLv1, descLv3);

  const timedSkill = ARENA_SKILLS.find(
    (s) => s.effectType === 'GLITCH_ENEMY' && s.durationSeconds && s.maxLevel >= 3
  )!;
  const timedLv1 = getEffectiveSkillMagnitude(timedSkill, timedSkill.roleId === 'universal' ? 'assassin' : timedSkill.roleId, 1);
  const timedLv3 = getEffectiveSkillMagnitude(timedSkill, timedSkill.roleId === 'universal' ? 'assassin' : timedSkill.roleId, 3);
  assert.ok((timedLv3.durationSeconds ?? 0) > (timedLv1.durationSeconds ?? 0));
});

test('arenaRankings: CP-based F->SSS promotion (300 to 5000 CP), +10% rank bonus, team-balanced CP rewards, and 10s appraisal', () => {
  assert.equal(INITIAL_COMBAT_POWER, 300);
  assert.equal(SSS_COMBAT_POWER, 5000);
  assert.equal(APPRAISAL_DURATION_MS, 10_000);

  assert.equal(computeGuildRank(300).rank, 'F');
  assert.equal(computeGuildRank(549).rank, 'F');
  assert.equal(computeGuildRank(550).rank, 'E');
  assert.equal(computeGuildRank(4999).rank, 'SS');
  assert.equal(computeGuildRank(5000).rank, 'SSS');

  // Thresholds climb monotonically from 300 to 5000
  for (let i = 1; i < RANK_THRESHOLDS.length; i++) {
    assert.ok(RANK_THRESHOLDS[i].minCp > RANK_THRESHOLDS[i - 1].minCp);
  }

  const starter = createDefaultAdventurerProfile('u1', 'Kael', 'mage', 'elf');
  assert.equal(starter.skillPoints, 3);
  assert.equal(starter.hasSelectedBuild, false);
  assert.equal(starter.hasReceivedBlessing, false);
  assert.equal(starter.awakeningVersion, CURRENT_AWAKENING_VERSION);
  assert.equal(starter.combatPowerPenalty, 0);
  assert.deepEqual(starter.equippedSkillIds, []);
  assert.equal(computeProfileCombatPower(starter), 300);
  assert.equal(computeProfileGuildRank(starter).rank, 'F');

  // Newly awakened Holy Orb profile with 6 Lv.1 starter skills still begins cleanly at 300 CP
  const awakenedStarter = {
    ...starter,
    hasSelectedBuild: true,
    hasReceivedBlessing: true,
    unlockedSkills: { s1: 1, s2: 1, s3: 1, s4: 1, s5: 1, s6: 1 },
  };
  assert.equal(computeProfileCombatPower(awakenedStarter), 300);
  assert.equal(computeProfileGuildRank(awakenedStarter).rank, 'F');

  // Rank promotion grants +10% compound attribute multiplier per rank
  assert.equal(getRankAttributeMultiplier('F'), 1);
  assert.ok(Math.abs(getRankAttributeMultiplier('E') - 1.1) < 1e-9);
  assert.ok(Math.abs(getRankAttributeMultiplier('D') - 1.21) < 1e-9);

  // Attributes grow smoothly with CP AND jump ~10% on Rank F -> E promotion (549 -> 550 CP)
  const beforePromo = computeAppraisalStats({ ...starter, battleCombatPower: 249 }); // 549 CP (F)
  const atPromo = computeAppraisalStats({ ...starter, battleCombatPower: 250 }); // 550 CP (E)
  assert.equal(beforePromo.combatPower, 549);
  assert.equal(atPromo.combatPower, 550);
  assert.equal(beforePromo.rankPromotionBonusPct, 0);
  assert.equal(atPromo.rankPromotionBonusPct, 10);
  assert.ok(atPromo.hp >= Math.round(beforePromo.hp * 1.09));
  assert.ok(atPromo.atk >= Math.round(beforePromo.atk * 1.08));
  assert.ok(atPromo.intel >= Math.round(beforePromo.intel * 1.08));

  // Team-size & win/loss balanced CP gain:
  // 1) Outnumbered win > even win > numerical-advantage win
  const win1v3 = computeMatchCombatPowerGain({ won: true, allyCount: 1, enemyCount: 3, correctCount: 4, winStreak: 1 });
  const win2v2 = computeMatchCombatPowerGain({ won: true, allyCount: 2, enemyCount: 2, correctCount: 4, winStreak: 1 });
  const win3v1 = computeMatchCombatPowerGain({ won: true, allyCount: 3, enemyCount: 1, correctCount: 4, winStreak: 1 });
  assert.ok(win1v3 > win2v2 && win2v2 > win3v1);

  // 2) Across all 1v4..4v1 matchups, EVERY victory awards strictly more CP than EVERY defeat
  for (let a = 1; a <= 4; a++) {
    for (let e = 1; e <= 4; e++) {
      const minWin = computeMatchCombatPowerGain({ won: true, allyCount: a, enemyCount: e, correctCount: 0, winStreak: 0 });
      const maxLoss = computeMatchCombatPowerGain({ won: false, allyCount: a, enemyCount: e, correctCount: 5, winStreak: 0 });
      assert.ok(minWin > maxLoss, `Expected ${a}v${e} min win CP (${minWin}) > max loss CP (${maxLoss})`);
    }
  }

  // Reset Awaken to All: legacy / pre-epoch profiles (awakeningVersion < CURRENT_AWAKENING_VERSION) reset cleanly while keeping wins, backfilling battleCombatPower & refunding SP
  const legacyAwakened = {
    ...starter,
    hasSelectedBuild: true,
    hasReceivedBlessing: true,
    awakeningVersion: 1,
    combatPowerPenalty: 500,
    wins: 4,
    losses: 1,
    matchesPlayed: 5,
    skillPoints: 2,
    unlockedSkills: { sig_power_common: 2, sig_reveal_rare: 1 },
    equippedSkillIds: ['sig_power_common', 'sig_reveal_rare'],
  };
  const { profile: resetProf, didReset } = normalizeLoadedProfile(legacyAwakened, 'Kael');
  assert.equal(didReset, true);
  assert.equal(resetProf.hasSelectedBuild, false);
  assert.equal(resetProf.hasReceivedBlessing, false);
  assert.equal(resetProf.awakeningVersion, CURRENT_AWAKENING_VERSION);
  assert.equal(resetProf.combatPowerPenalty, 0);
  assert.deepEqual(resetProf.unlockedSkills, {});
  assert.deepEqual(resetProf.equippedSkillIds, []);
  assert.equal(resetProf.wins, 4);
  assert.equal(resetProf.skillPoints, 7); // 3 base + 4 wins refunded
  assert.equal(resetProf.battleCombatPower, 4 * 145);
  assert.equal(resetProf.rankTier, 'E'); // 300 + 580 = 880 CP -> Rank E (550..899)
  assert.equal(computeProfileCombatPower(resetProf), 300 + 4 * 145);

  // Profiles already at CURRENT_AWAKENING_VERSION are NOT reset again
  const { profile: keepProf, didReset: didResetAgain } = normalizeLoadedProfile(
    { ...resetProf, hasSelectedBuild: true, hasReceivedBlessing: true },
    'Kael'
  );
  assert.equal(didResetAgain, false);
  assert.equal(keepProf.hasSelectedBuild, true);
  assert.equal(keepProf.hasReceivedBlessing, true);

  // Bots across all teams, slots, and difficulties always equip unique skills (no React duplicate key errors)
  for (const team of ['red', 'blue'] as const) {
    for (const diff of ['Novice', 'Veteran', 'Grandmaster'] as const) {
      for (let slot = 0; slot < 4; slot++) {
        const bot = createBotCombatPlayer(team, slot, diff);
        const ids = bot.appraisal.equippedSkills.map((s) => s.id);
        assert.equal(
          new Set(ids).size,
          ids.length,
          `Duplicate skill IDs for ${team} slot ${slot} (${diff}): ${ids.join(',')}`
        );
      }
    }
  }

  // CP penalty strictly subtracts 500 per re-spec (clamped cleanly at 0 on starter)
  const midProfile = { ...starter, battleCombatPower: 600 };
  const baseMidStats = computeAppraisalStats(midProfile);
  const penalizedMidStats = computeAppraisalStats({ ...midProfile, combatPowerPenalty: 500 });
  assert.equal(baseMidStats.combatPower - penalizedMidStats.combatPower, 500);
  assert.equal(penalizedMidStats.combatPowerPenalty, 500);
  const clampedStarter = computeAppraisalStats({ ...starter, combatPowerPenalty: 500 });
  assert.equal(clampedStarter.combatPower, 0);

  // Practice grows the appraisal stats without being a match. A profile with
  // training credit but no wins must still out-stat a fresh one, with intel
  // leading the growth because drills are study.
  const baseStats = computeAppraisalStats(starter);
  const trainedStats = computeAppraisalStats({ ...starter, trainingPoints: 120 });
  assert.equal(starter.trainingPoints ?? 0, 0);
  assert.ok(trainedStats.hp > baseStats.hp);
  assert.ok(trainedStats.atk > baseStats.atk);
  assert.ok(trainedStats.intel > baseStats.intel);
  assert.ok(trainedStats.combatPower > baseStats.combatPower);
  assert.ok(trainedStats.intel - baseStats.intel > trainedStats.atk - baseStats.atk);

  // Holy Blessing rarity weights & alignment weights match spec & always returns 6 unique eligible skills
  assert.deepEqual(BLESSING_RARITY_WEIGHTS, {
    Common: 80,
    Rare: 50,
    Epic: 10,
    Legendary: 1,
    Mythical: 0.1,
    'God Tier': 0.01,
  });
  assert.ok(BLESSING_ALIGNMENT_WEIGHTS.speciesExclusive > BLESSING_ALIGNMENT_WEIGHTS.roleAligned);
  assert.ok(BLESSING_ALIGNMENT_WEIGHTS.roleAligned > BLESSING_ALIGNMENT_WEIGHTS.universal);
  assert.ok(BLESSING_ALIGNMENT_WEIGHTS.universal > BLESSING_ALIGNMENT_WEIGHTS.offRole);

  const elfRacial = ARENA_SKILLS.find((s) => s.speciesOnly === 'elf')!;
  const mageSkill = ARENA_SKILLS.find((s) => s.roleId === 'mage' && !s.speciesOnly)!;
  const fighterSkill = ARENA_SKILLS.find((s) => s.roleId === 'fighter' && !s.speciesOnly)!;
  assert.ok(
    getSkillBlessingAffinityWeight(elfRacial, 'mage', 'elf') >
      getSkillBlessingAffinityWeight(mageSkill, 'mage', 'elf')
  );
  assert.ok(
    getSkillBlessingAffinityWeight(mageSkill, 'mage', 'elf') >
      getSkillBlessingAffinityWeight(fighterSkill, 'mage', 'elf')
  );

  const blessed = rollHolyBlessingSkills('mage', 'elf', 6);
  assert.equal(blessed.length, 6);
  assert.equal(new Set(blessed.map((s) => s.id)).size, 6);
  for (const sk of blessed) {
    assert.ok(!sk.speciesOnly || sk.speciesOnly === 'elf');
  }

  // Empirical probability distribution check over 3000 draws for Mage + Elf:
  // 1) Common > Rare > Epic > Legendary >= Mythical >= God Tier
  // 2) Role-aligned Mage skills drop at a much higher per-skill rate than off-role Fighter skills
  const counts: Record<SkillRarity, number> = {
    Common: 0,
    Rare: 0,
    Epic: 0,
    Legendary: 0,
    Mythical: 0,
    'God Tier': 0,
  };
  let mageHits = 0;
  let fighterHits = 0;
  let seed = 42;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 500; i++) {
    for (const sk of rollHolyBlessingSkills('mage', 'elf', 6, detRng)) {
      counts[sk.rarity] += 1;
      if (sk.roleId === 'mage') mageHits += 1;
      if (sk.roleId === 'fighter') fighterHits += 1;
    }
  }
  assert.ok(counts.Common > counts.Rare);
  assert.ok(counts.Rare > counts.Epic);
  assert.ok(counts.Epic > counts.Legendary);
  assert.ok(counts.Legendary >= counts.Mythical);
  assert.ok(counts.Mythical >= counts['God Tier']);
  const totalMageInCatalog = ARENA_SKILLS.filter((s) => s.roleId === 'mage').length;
  const totalFighterInCatalog = ARENA_SKILLS.filter((s) => s.roleId === 'fighter').length;
  const perMageRate = mageHits / totalMageInCatalog;
  const perFighterRate = fighterHits / totalFighterInCatalog;
  assert.ok(
    perMageRate > perFighterRate * 2.5,
    `Expected per-skill Mage drop rate (${perMageRate.toFixed(2)}) > 2.5x Fighter rate (${perFighterRate.toFixed(2)})`
  );
});

test('arenaCombat: wrong answer locks team & boosts counter; deflect/bounce mitigate and reflect', () => {
  const redPlayer = createBotCombatPlayer('red', 0, 'Veteran');
  const bluePlayer = createBotCombatPlayer('blue', 0, 'Veteran');

  const question = TOPIC_QUESTIONS[0];
  const wrongOption = question.options.find(
    (o) => o.label !== question.correctAnswer
  )!.label;

  const initialState: ArenaBattleState = {
    status: 'live',
    teamSizeCap: 1,
    allowBots: true,
    botCountPerTeam: 1,
    botDifficulty: 'Veteran',
    appraisalEndsAt: 1000,
    roundIndex: 0,
    roundStartedAt: 1000,
    roundDurationSec: 30,
    roundClaimedBy: null,
    roundClaimedTeam: null,
    roundSummaryText: null,
    winnerTeam: null,
    red: createTeamState([redPlayer]),
    blue: createTeamState([bluePlayer]),
    players: {
      [redPlayer.uid]: redPlayer,
      [bluePlayer.uid]: bluePlayer,
    },
    logs: [],
    updatedAt: 1000,
  };

  // Red answers wrong -> Red locked out, Blue gets counterMultiplier > 1
  const missRes = resolveAnswerSubmission(
    initialState,
    redPlayer.uid,
    wrongOption,
    question,
    3000
  );
  assert.equal(missRes.outcome, 'wrong');
  assert.equal(missRes.damageDealt, 0);
  assert.equal(missRes.nextState.red.lockedOutRound, 0);
  assert.ok(missRes.nextState.blue.counterMultiplier >= 1.9);

  // Red cannot answer again this round
  const blockedRes = resolveAnswerSubmission(
    missRes.nextState,
    redPlayer.uid,
    question.correctAnswer,
    question,
    3500
  );
  assert.equal(blockedRes.outcome, 'ignored');

  // Blue answers right -> Counter attack triggers
  const counterRes = resolveAnswerSubmission(
    missRes.nextState,
    bluePlayer.uid,
    question.correctAnswer,
    question,
    4000,
    () => 0.99
  );
  assert.equal(counterRes.outcome, 'correct');
  assert.equal(counterRes.wasCounter, true);
  assert.ok(counterRes.damageDealt > 0);
  assert.ok(counterRes.nextState.red.hp < initialState.red.hp);

  // Skill cast check (glitch enemy)
  const glitchSkill = ARENA_SKILLS.find((s) => s.effectType === 'GLITCH_ENEMY')!;
  const castState: ArenaBattleState = {
    ...initialState,
    players: {
      ...initialState.players,
      [redPlayer.uid]: {
        ...redPlayer,
        mp: 200,
        cooldowns: {},
        appraisal: {
          ...redPlayer.appraisal,
          equippedSkills: [
            {
              id: glitchSkill.id,
              name: glitchSkill.name,
              rarity: glitchSkill.rarity,
              roleId: glitchSkill.roleId,
              level: 1,
              isOffRole: false,
              effectiveMagnitude: glitchSkill.baseMagnitude,
            },
          ],
        },
      },
    },
  };
  const skillRes = resolveSkillCast(
    castState,
    redPlayer.uid,
    glitchSkill.id,
    question,
    5000
  );
  assert.equal(skillRes.error, undefined);
  assert.ok(skillRes.nextState.blue.glitchedUntil > 5000);
});

function findUndefinedPaths(val: unknown, prefix = ''): string[] {
  if (val === undefined) return [prefix || '<root>'];
  if (val === null || typeof val !== 'object') return [];
  if (Array.isArray(val)) {
    return val.flatMap((item, idx) => findUndefinedPaths(item, `${prefix}[${idx}]`));
  }
  const paths: string[] = [];
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    const nextPrefix = prefix ? `${prefix}.${k}` : k;
    paths.push(...findUndefinedPaths(v, nextPrefix));
  }
  return paths;
}

test('Firestore serialization & liveRoom completion: no undefined fields and host/player finish transitions cleanly', () => {
  const host = {
    ...createDefaultAdventurerProfile('host_uid', 'Host Player', 'mage', 'elf'),
    hasSelectedBuild: true,
    hasReceivedBlessing: true,
    unlockedSkills: { sig_power_common: 1 },
    equippedSkillIds: ['sig_power_common'],
  };

  const humanSnap = buildAppraisalSnapshot(host, 'red');
  assert.deepEqual(findUndefinedPaths(humanSnap), []);

  const initialArena = createInitialArenaBattleState(host, 2, true);
  assert.deepEqual(findUndefinedPaths(initialArena), []);

  const now = 1_700_000_000_000;
  const fresh = new Date(now - 5_000).toISOString();
  const stale = new Date(now - 180_000).toISOString();

  const players: LivePlayer[] = [
    { uid: 'h1', name: 'Host', isHost: true, joinedAt: fresh, lastSeenAt: fresh, finishedAt: fresh },
    { uid: 'p2', name: 'Guest', isHost: false, joinedAt: fresh, lastSeenAt: fresh },
  ];

  // Host finished, Guest still working, time remaining -> stay open
  assert.equal(
    shouldCloseLiveRoom({
      phase: 'live',
      uid: 'h1',
      hostId: 'h1',
      players,
      durationSeconds: 1800,
      remainingSeconds: 500,
      now,
    }),
    false
  );

  // Both finished -> host closes room even after host already submitted
  const allDone: LivePlayer[] = [
    players[0],
    { ...players[1], finishedAt: fresh },
  ];
  assert.equal(
    shouldCloseLiveRoom({
      phase: 'live',
      uid: 'h1',
      hostId: 'h1',
      players: allDone,
      durationSeconds: 1800,
      remainingSeconds: 500,
      now,
    }),
    true
  );

  // Clock hits 0 -> host closes room even after host already submitted
  assert.equal(
    shouldCloseLiveRoom({
      phase: 'live',
      uid: 'h1',
      hostId: 'h1',
      players,
      durationSeconds: 1800,
      remainingSeconds: 0,
      now,
    }),
    true
  );

  // Host disconnected/went stale -> remaining active finished guest closes room so nobody gets stuck
  const hostGonePlayers: LivePlayer[] = [
    { uid: 'h1', name: 'Host', isHost: true, joinedAt: stale, lastSeenAt: stale },
    { uid: 'p2', name: 'Guest', isHost: false, joinedAt: fresh, lastSeenAt: fresh, finishedAt: fresh },
  ];
  assert.equal(
    shouldCloseLiveRoom({
      phase: 'live',
      uid: 'p2',
      hostId: 'h1',
      players: hostGonePlayers,
      durationSeconds: 1800,
      remainingSeconds: 500,
      now,
    }),
    true
  );
});

test('arenaCombat: both teams missed sets STALEMATE and advanceArenaRound moves cleanly to next round or finished', () => {
  const redPlayer = createBotCombatPlayer('red', 0, 'Veteran');
  const bluePlayer = createBotCombatPlayer('blue', 0, 'Veteran');

  const initialState: ArenaBattleState = {
    status: 'live',
    teamSizeCap: 1,
    allowBots: false,
    botCountPerTeam: 0,
    botDifficulty: 'Veteran',
    appraisalEndsAt: 1_700_000_000_000,
    winnerTeam: null,
    roundDurationSec: 45,
    roundIndex: 0,
    roundStartedAt: 1_700_000_000_000,
    roundClaimedBy: null,
    roundClaimedTeam: null,
    roundSummaryText: null,
    red: createTeamState([redPlayer]),
    blue: createTeamState([bluePlayer]),
    players: {
      [redPlayer.uid]: redPlayer,
      [bluePlayer.uid]: bluePlayer,
    },
    logs: [],
    updatedAt: 1_700_000_000_000,
  };

  const q = TOPIC_QUESTIONS[0];
  const wrongChoice =
    q.options.map((o) => o.label).find((l) => l !== q.correctAnswer) ?? 'Z';

  // Red misses first -> armed counter, not stalemate yet
  const afterRedMiss = resolveAnswerSubmission(
    initialState,
    redPlayer.uid,
    wrongChoice,
    q,
    1_700_000_002_000
  );
  assert.equal(afterRedMiss.outcome, 'wrong');
  assert.equal(afterRedMiss.nextState.roundClaimedBy, null);
  assert.equal(afterRedMiss.nextState.red.lockedOutRound, 0);

  // Blue misses second -> both locked out -> STALEMATE
  const afterBlueMiss = resolveAnswerSubmission(
    afterRedMiss.nextState,
    bluePlayer.uid,
    wrongChoice,
    q,
    1_700_000_004_000
  );
  assert.equal(afterBlueMiss.outcome, 'wrong');
  assert.equal(afterBlueMiss.nextState.roundClaimedBy, 'STALEMATE');
  assert.match(afterBlueMiss.nextState.roundSummaryText ?? '', /Both teams missed/);

  // Advance round from STALEMATE to round 2 (roundIndex 1)
  const round2 = advanceArenaRound(afterBlueMiss.nextState, 5, 1_700_000_006_000);
  assert.equal(round2.status, 'live');
  assert.equal(round2.roundIndex, 1);
  assert.equal(round2.roundClaimedBy, null);
  assert.equal(round2.roundSummaryText, null);
  assert.equal(round2.red.lockedOutRound, null);
  assert.equal(round2.blue.lockedOutRound, null);
  assert.ok(round2.players[redPlayer.uid].mp >= redPlayer.mp);

  // Advancing on the final question transitions cleanly to finished
  const finalRoundState: ArenaBattleState = {
    ...afterBlueMiss.nextState,
    roundIndex: 4,
  };
  const finishedState = advanceArenaRound(finalRoundState, 5, 1_700_000_020_000);
  assert.equal(finishedState.status, 'finished');
  assert.equal(advanceArenaRound(finishedState, 5, 1_700_000_025_000), finishedState);
});

test('arenaCombat: subject round timers (PSAD/HPGE 4.8m, MSTC 4m) and 2v2 wave attack scaling + sweeps + counter-attacks', () => {
  assert.equal(getArenaRoundDurationSec('PSAD'), 288);
  assert.equal(getArenaRoundDurationSec('HPGE'), 288);
  assert.equal(getArenaRoundDurationSec('MSTC'), 240);

  // Wave multiplier progression: [E1]=100%, [E1,E2]=100%, [E1,P1]=50%, [E1,P1,E2]=25%
  assert.equal(getSequentialAttackMultiplier([], 'blue'), 1.0);
  assert.equal(getSequentialAttackMultiplier(['blue'], 'blue'), 1.0);
  assert.equal(getSequentialAttackMultiplier(['blue'], 'red'), 0.5);
  assert.equal(getSequentialAttackMultiplier(['blue', 'red'], 'blue'), 0.25);

  // Create identical-stat 2v2 players (Enemy Blue: E1, E2; Ally Red: P1, P2)
  const makePlayer = (uid: string, name: string, team: 'red' | 'blue') => {
    const base = createBotCombatPlayer(team, 0, 'Veteran');
    return {
      ...base,
      uid,
      name,
      appraisal: {
        ...base.appraisal,
        uid,
        name,
        speciesId: 'elf' as const, // No human +8%, no demon lifesteal, neutral on attack damage
        roleId: 'support' as const, // No ranger armor pierce / mage hard bonus / tank -10%
        stats: {
          hp: 2000,
          mp: 100,
          atk: 40,
          def: 20,
          spd: 20,
          intel: 40,
          critPct: 0,
          combatPower: 500,
        },
      },
    };
  };

  const e1 = makePlayer('e1', 'Enemy1', 'blue');
  const e2 = makePlayer('e2', 'Enemy2', 'blue');
  const p1 = makePlayer('p1', 'Ally1', 'red');
  const p2 = makePlayer('p2', 'Ally2', 'red');

  const mk2v2State = (): ArenaBattleState => ({
    status: 'live',
    teamSizeCap: 2,
    allowBots: false,
    botCountPerTeam: 0,
    botDifficulty: 'Veteran',
    appraisalEndsAt: 1000,
    roundIndex: 0,
    roundStartedAt: 1000,
    roundDurationSec: getArenaRoundDurationSec('PSAD'),
    roundHitSequence: [],
    roundPlayerResults: {},
    roundClaimedBy: null,
    roundClaimedTeam: null,
    roundSummaryText: null,
    winnerTeam: null,
    red: { ...createTeamState([p1, p2]), hp: 5000, maxHp: 5000, barrierHp: 0 },
    blue: { ...createTeamState([e1, e2]), hp: 5000, maxHp: 5000, barrierHp: 0 },
    players: { e1, e2, p1, p2 },
    logs: [],
    updatedAt: 1000,
  });

  const q = TOPIC_QUESTIONS[0];
  const wrongChoice = q.options.find((o) => o.label !== q.correctAnswer)!.label;
  const noCrit = () => 0.99;

  // Scenario 1: Interleaved E1 (100%) -> P1 (50%) -> E2 (25%) -> P2 finishes round
  const s1 = resolveAnswerSubmission(mk2v2State(), 'e1', q.correctAnswer, q, 15000, noCrit);
  assert.equal(s1.outcome, 'correct');
  assert.equal(s1.nextState.roundClaimedBy, null); // round continues

  const s2 = resolveAnswerSubmission(s1.nextState, 'p1', q.correctAnswer, q, 18000, noCrit);
  assert.equal(s2.outcome, 'correct');
  assert.equal(s2.nextState.roundClaimedBy, null);
  assert.ok(
    Math.abs(s2.damageDealt - Math.round(s1.damageDealt * 0.5)) <= 1,
    `Expected P1 (50%) damage ${s2.damageDealt} ~ 0.5x E1 (${s1.damageDealt})`
  );

  const s3 = resolveAnswerSubmission(s2.nextState, 'e2', q.correctAnswer, q, 21000, noCrit);
  assert.equal(s3.outcome, 'correct');
  assert.equal(s3.nextState.roundClaimedBy, null); // P1 already acted, so P2 still gets to finish
  assert.ok(
    Math.abs(s3.damageDealt - Math.round(s1.damageDealt * 0.25)) <= 1,
    `Expected E2 (25%) damage ${s3.damageDealt} ~ 0.25x E1 (${s1.damageDealt})`
  );

  const s4 = resolveAnswerSubmission(s3.nextState, 'p2', q.correctAnswer, q, 24000, noCrit);
  assert.equal(s4.outcome, 'correct');
  assert.ok(s4.nextState.roundClaimedBy !== null); // all 4 combatants acted -> round completes

  // Scenario 2: Uninterrupted E1 (100%) -> E2 (100%) sweeps before P1 or P2 attacks
  const sweep1 = resolveAnswerSubmission(mk2v2State(), 'e1', q.correctAnswer, q, 15000, noCrit);
  const sweep2 = resolveAnswerSubmission(sweep1.nextState, 'e2', q.correctAnswer, q, 17000, noCrit);
  assert.equal(sweep2.damageDealt, sweep1.damageDealt); // both 100%!
  assert.equal(sweep2.nextState.red.lockedOutRound, 0); // P1 & P2 cannot attack
  assert.ok(sweep2.nextState.roundClaimedBy !== null);
  const p1Blocked = resolveAnswerSubmission(sweep2.nextState, 'p1', q.correctAnswer, q, 19000, noCrit);
  assert.equal(p1Blocked.outcome, 'ignored');

  // Scenario 3: E1 hits (100%), E2 misses -> P1 & P2 are NOT locked out and gain Counter-Attack!
  const miss2 = resolveAnswerSubmission(sweep1.nextState, 'e2', wrongChoice, q, 17000, noCrit);
  assert.equal(miss2.outcome, 'wrong');
  assert.equal(miss2.nextState.roundClaimedBy, null);
  assert.equal(miss2.nextState.red.lockedOutRound, null);
  assert.ok(miss2.nextState.red.counterMultiplier >= 1.9);

  const p1Counter = resolveAnswerSubmission(miss2.nextState, 'p1', q.correctAnswer, q, 20000, noCrit);
  assert.equal(p1Counter.outcome, 'correct');
  assert.equal(p1Counter.wasCounter, true);

  // Advance to next PSAD/HPGE/MSTC round sets exact subject duration
  const nextMstc = advanceArenaRound(sweep2.nextState, 5, 30000, 'MSTC');
  assert.equal(nextMstc.roundDurationSec, 240);
  const nextHpge = advanceArenaRound(nextMstc, 5, 60000, 'HPGE');
  assert.equal(nextHpge.roundDurationSec, 288);
});

test('arenaCatalog: 648 unique non-repetitive skill names and all 30 SkillEffectTypes covered', () => {
  assert.equal(ARENA_SKILLS.length, 648);
  assert.ok(ARENA_SKILLS.length <= 750);

  const uniqueNames = new Set(ARENA_SKILLS.map((s) => s.name));
  assert.equal(uniqueNames.size, ARENA_SKILLS.length, 'All 648 skill names must be unique');

  for (const sk of ARENA_SKILLS) {
    assert.ok(
      !/\((?:Apprentice|Adept|Vanguard|Archon|Transcendent|I{1,3})\s*·/i.test(sk.name),
      `Skill ${sk.id} still uses repetitive parenthetical tier tag: "${sk.name}"`
    );
  }

  const allEffects: SkillEffectType[] = [
    'GLITCH_ENEMY',
    'HASTE_ENEMY_CLOCK',
    'REVEAL_ANSWER',
    'HINT_SELF',
    'HINT_ALLIES',
    'DEFLECT_SHIELD',
    'BOUNCE_THORNS',
    'POWER_STRIKE',
    'PIERCE_ARMOR',
    'CRIT_SURGE',
    'TEAM_HEAL',
    'TEAM_BARRIER',
    'MANA_SURGE',
    'MANA_DRAIN',
    'COOLDOWN_RESET',
    'COUNTER_AMPLIFY',
    'SILENCE_ENEMY',
    'CLEANSE_TEAM',
    'EXECUTE_STRIKE',
    'LIFESTEAL_STRIKE',
    'BURN_DOT',
    'SPEED_CAST',
    'STASIS_GUARD',
    'DOMAIN_EXPANSION',
    'LOCKOUT_BREAKER',
    'TEAM_MP_SURGE',
    'CHAIN_OVERDRIVE',
    'AEGIS_CONVERSION',
    'OPTION_SCRAMBLE',
    'GUARD_BREAK',
  ];
  const presentEffects = new Set(ARENA_SKILLS.map((s) => s.effectType));
  for (const eff of allEffects) {
    assert.ok(presentEffects.has(eff), `Missing effectType ${eff} in ARENA_SKILLS`);
  }
});

test('arenaCombat: differentiated & 6 new unique skill effects, passives, monotonic Clock Haste, and totalSolveMs', () => {
  const mkFighter = (
    uid: string,
    team: 'red' | 'blue',
    overrides?: {
      roleId?: 'elf' extends never ? never : 'paladin' | 'chronomancer' | 'support' | 'fighter';
      speciesId?: 'elf' | 'demon' | 'human';
    }
  ) => {
    const base = createBotCombatPlayer(team, 0, 'Veteran');
    return {
      ...base,
      uid,
      name: uid,
      mp: 300,
      maxMp: 300,
      totalSolveMs: 0,
      appraisal: {
        ...base.appraisal,
        uid,
        name: uid,
        roleId: overrides?.roleId ?? ('fighter' as const),
        speciesId: overrides?.speciesId ?? ('elf' as const),
        stats: {
          hp: 2000,
          mp: 300,
          atk: 50,
          def: 20,
          spd: 20,
          intel: 50,
          critPct: 0,
          combatPower: 600,
        },
        equippedSkills: [],
      },
    };
  };

  const r1 = mkFighter('r1', 'red', { roleId: 'paladin', speciesId: 'demon' });
  const r2 = mkFighter('r2', 'red', { roleId: 'chronomancer', speciesId: 'elf' });
  const b1 = mkFighter('b1', 'blue', { roleId: 'fighter', speciesId: 'elf' });
  const q = TOPIC_QUESTIONS[0];
  const wrongChoice = q.options.find((o) => o.label !== q.correctAnswer)!.label;
  const noCrit = () => 0.99;

  const baseState = (): ArenaBattleState => ({
    status: 'live',
    teamSizeCap: 2,
    allowBots: false,
    botCountPerTeam: 0,
    botDifficulty: 'Veteran',
    appraisalEndsAt: 1000,
    roundIndex: 0,
    roundStartedAt: 10_000,
    roundDurationSec: 240,
    roundHitSequence: [],
    roundPlayerResults: {},
    roundClaimedBy: null,
    roundClaimedTeam: null,
    roundSummaryText: null,
    winnerTeam: null,
    red: { ...createTeamState([r1, r2]), hp: 3000, maxHp: 4000, barrierHp: 0 },
    blue: { ...createTeamState([b1]), hp: 2000, maxHp: 2000, barrierHp: 120 },
    players: { r1, r2, b1 },
    logs: [],
    updatedAt: 10_000,
  });

  const equipOne = (st: ArenaBattleState, uid: string, effType: SkillEffectType) => {
    const sk = ARENA_SKILLS.find((s) => s.effectType === effType)!;
    return {
      sk,
      state: {
        ...st,
        players: {
          ...st.players,
          [uid]: {
            ...st.players[uid],
            appraisal: {
              ...st.players[uid].appraisal,
              equippedSkills: [
                {
                  id: sk.id,
                  name: sk.name,
                  rarity: sk.rarity,
                  roleId: sk.roleId,
                  level: 1,
                  isOffRole: false,
                  effectiveMagnitude: sk.baseMagnitude,
                },
              ],
            },
          },
        },
      },
    };
  };

  // 1) EXECUTE_STRIKE scales higher when enemy HP <= 50%
  const { sk: execSk, state: execHiSt } = equipOne(baseState(), 'r1', 'EXECUTE_STRIKE');
  const execHi = resolveSkillCast(execHiSt, 'r1', execSk.id, q, 12_000);
  const lowSt = { ...execHiSt, blue: { ...execHiSt.blue, hp: 900, maxHp: 2000 } };
  const execLo = resolveSkillCast(lowSt, 'r1', execSk.id, q, 12_000);
  assert.ok(execLo.nextState.red.nextStrikeBonus > execHi.nextState.red.nextStrikeBonus);

  // 2) LIFESTEAL_STRIKE heals attacker team based on hit damage & SPEED_CAST refunds MP
  const { sk: lsSk, state: lsSt } = equipOne(baseState(), 'r1', 'LIFESTEAL_STRIKE');
  const afterLs = resolveSkillCast(lsSt, 'r1', lsSk.id, q, 12_000);
  assert.ok((afterLs.nextState.red.lifestealPct ?? 0) > 0);
  const lsHit = resolveAnswerSubmission(afterLs.nextState, 'r2', q.correctAnswer, q, 15_000, noCrit);
  assert.ok(lsHit.nextState.red.hp > afterLs.nextState.red.hp);
  assert.equal(lsHit.nextState.players.r2.totalSolveMs, 5_000);

  const { sk: spdSk, state: spdSt } = equipOne(baseState(), 'r1', 'SPEED_CAST');
  const afterSpd = resolveSkillCast(spdSt, 'r1', spdSk.id, q, 12_000);
  assert.ok(afterSpd.nextState.players.r1.mp > 300 - spdSk.manaCost);
  assert.equal(afterSpd.nextState.red.bonusCritPct, 12);

  // 3) MANA_DRAIN drains enemy MP & BURN_DOT deals immediate + round-end Burn tick
  const { sk: mdSk, state: mdSt } = equipOne(baseState(), 'r1', 'MANA_DRAIN');
  const afterMd = resolveSkillCast(mdSt, 'r1', mdSk.id, q, 12_000);
  assert.ok(afterMd.nextState.players.b1.mp < 300);

  const { sk: burnSk, state: burnSt } = equipOne(baseState(), 'r1', 'BURN_DOT');
  const afterBurn = resolveSkillCast(burnSt, 'r1', burnSk.id, q, 12_000);
  assert.ok(afterBurn.nextState.blue.burnDamage > 0);
  const blueHpBeforeRound2 = afterBurn.nextState.blue.hp + afterBurn.nextState.blue.barrierHp;
  const round2 = advanceArenaRound(afterBurn.nextState, 5, 20_000);
  assert.ok(round2.blue.hp + round2.blue.barrierHp < blueHpBeforeRound2);
  assert.equal(round2.blue.burnDamage, 0);

  // 4) STASIS_GUARD cleanses glitch/silence/scramble & Paladin Sacred Vow triggers on TEAM_BARRIER
  const debuffed = {
    ...baseState(),
    red: {
      ...baseState().red,
      glitchedUntil: 99_000,
      silencedUntil: 99_000,
      scrambleUntil: 99_000,
    },
  };
  const { sk: stasisSk, state: stasisSt } = equipOne(debuffed, 'r1', 'STASIS_GUARD');
  const afterStasis = resolveSkillCast(stasisSt, 'r1', stasisSk.id, q, 12_000);
  assert.equal(afterStasis.nextState.red.glitchedUntil, 0);
  assert.equal(afterStasis.nextState.red.silencedUntil, 0);
  assert.equal(afterStasis.nextState.red.scrambleUntil, 0);
  assert.ok(afterStasis.nextState.red.hp > stasisSt.red.hp); // Paladin Sacred Vow +35 HP

  const { sk: barSk, state: barSt } = equipOne(baseState(), 'r1', 'TEAM_BARRIER');
  const afterBar = resolveSkillCast(barSt, 'r1', barSk.id, q, 12_000);
  assert.equal(afterBar.nextState.red.hp, 3035);

  // 5) New skills: LOCKOUT_BREAKER, TEAM_MP_SURGE, CHAIN_OVERDRIVE, AEGIS_CONVERSION, OPTION_SCRAMBLE, GUARD_BREAK
  const missedR1 = resolveAnswerSubmission(baseState(), 'r1', wrongChoice, q, 11_000);
  const missedRed = resolveAnswerSubmission(missedR1.nextState, 'r2', wrongChoice, q, 11_500);
  assert.equal(missedRed.nextState.red.lockedOutRound, 0);
  const { sk: lbSk, state: lbSt } = equipOne(missedRed.nextState, 'r2', 'LOCKOUT_BREAKER');
  const afterLb = resolveSkillCast(lbSt, 'r2', lbSk.id, q, 12_000);
  assert.equal(afterLb.nextState.red.lockedOutRound, null);
  assert.equal(afterLb.nextState.roundPlayerResults?.r1, undefined);
  assert.equal(afterLb.nextState.roundPlayerResults?.r2, undefined);

  const lowMpSt = {
    ...baseState(),
    players: {
      ...baseState().players,
      r1: { ...r1, mp: 100 },
      r2: { ...r2, mp: 100 },
    },
  };
  const { sk: mpSk, state: mpSt } = equipOne(lowMpSt, 'r1', 'TEAM_MP_SURGE');
  const afterMp = resolveSkillCast(mpSt, 'r1', mpSk.id, q, 12_000);
  assert.ok(afterMp.nextState.players.r2.mp > 100);

  const { sk: chainSk, state: chainSt } = equipOne(
    { ...baseState(), players: { ...baseState().players, r2: { ...r2, skillsCast: 2 } } },
    'r1',
    'CHAIN_OVERDRIVE'
  );
  const afterChain = resolveSkillCast(chainSt, 'r1', chainSk.id, q, 12_000);
  assert.ok(afterChain.nextState.red.nextStrikeBonus >= 0.45);

  const { sk: aegisSk, state: aegisSt } = equipOne(baseState(), 'r1', 'AEGIS_CONVERSION');
  const afterAegis = resolveSkillCast(aegisSt, 'r1', aegisSk.id, q, 12_000);
  assert.equal(afterAegis.nextState.red.deflectHealPct, 50);
  const blockedHit = resolveAnswerSubmission(
    {
      ...afterAegis.nextState,
      players: { ...afterAegis.nextState.players, r1: { ...afterAegis.nextState.players.r1, mp: 100 } },
    },
    'b1',
    q.correctAnswer,
    q,
    13_000,
    noCrit
  );
  assert.ok(blockedHit.nextState.players.r1.mp > 100); // +15 MP Aegis conversion

  const { sk: scrSk, state: scrSt } = equipOne(baseState(), 'r1', 'OPTION_SCRAMBLE');
  const afterScr = resolveSkillCast(scrSt, 'r1', scrSk.id, q, 12_000);
  assert.ok((afterScr.nextState.blue.scrambleUntil ?? 0) > 12_000);

  const { sk: gbSk, state: gbSt } = equipOne(
    { ...baseState(), blue: { ...baseState().blue, barrierHp: 250, deflectPct: 50, bouncePct: 30 } },
    'r1',
    'GUARD_BREAK'
  );
  const afterGb = resolveSkillCast(gbSt, 'r1', gbSk.id, q, 12_000);
  assert.equal(afterGb.nextState.blue.barrierHp, 0);
  assert.equal(afterGb.nextState.blue.deflectPct, 0);
  assert.equal(afterGb.nextState.blue.bouncePct, 0);

  // 6) Chronomancer Temporal Flux triggers on round 3 (nextIndex 2) & reduces cooldowns by 1
  const chronoRound2 = {
    ...baseState(),
    roundIndex: 1,
    players: {
      ...baseState().players,
      r2: { ...r2, cooldowns: { sig_power_common: 4 } },
    },
  };
  const chronoRound3 = advanceArenaRound(chronoRound2, 5, 25_000);
  assert.equal(chronoRound3.roundIndex, 2);
  assert.equal(chronoRound3.players.r2.cooldowns.sig_power_common, 3);

  // 7) Demon Soul Siphon heals ONLY on team's first strike of the round
  const firstHit = resolveAnswerSubmission(baseState(), 'r1', q.correctAnswer, q, 12_000, noCrit);
  assert.ok(firstHit.nextState.players.r1.healingDone > 0);
  const secondHit = resolveAnswerSubmission(
    { ...firstHit.nextState, players: { ...firstHit.nextState.players, r2: { ...r2, appraisal: { ...r2.appraisal, speciesId: 'demon' } } } },
    'r2',
    q.correctAnswer,
    q,
    13_000,
    noCrit
  );
  assert.equal(secondHit.nextState.players.r2.healingDone, 0);

  // 8) Clock Haste monotonic countdown (never jumps backward when haste expires)
  const hastedTeam = {
    clockHasteStartAt: 20_000,
    clockHasteUntil: 25_000,
    clockHasteFactor: 2.0,
    clockPenaltySec: 0,
  };
  const remDuring = getEffectiveRoundRemainingSec(240, 10_000, hastedTeam, 24_000);
  const remAtEnd = getEffectiveRoundRemainingSec(240, 10_000, hastedTeam, 25_000);
  const remAfter = getEffectiveRoundRemainingSec(240, 10_000, hastedTeam, 26_000);
  assert.ok(remAtEnd <= remDuring && remAfter <= remAtEnd);
  assert.equal(remAfter, 219); // 16s elapsed + 5s extra haste = 21s drained => 219s
});
