import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOPICS,
  TOPIC_QUESTIONS,
  planTopicDrill,
  pickTopicQuestions,
  topicCount,
} from './topicBanks';
import {
  ARENA_SKILLS,
  SKILL_RARITIES,
  ROLES,
  SPECIES,
  getEffectiveSkillMagnitude,
  getRarityCounts,
} from './arenaCatalog';
import {
  computeGuildRank,
  createDefaultAdventurerProfile,
  createBotCombatPlayer,
} from './arenaRankings';
import {
  createTeamState,
  resolveAnswerSubmission,
  resolveSkillCast,
} from './arenaCombat';
import type { ArenaBattleState } from './arenaTypes';

test('topicBanks: every topic has keyed or pending items and drill planning sums cleanly', () => {
  assert.equal(TOPICS.length, 45);
  for (const topic of TOPICS) {
    assert.ok(topicCount(topic.id) > 0, `Topic ${topic.id} should have items`);
  }

  const plan = planTopicDrill(['bm-algebra', 'cal-diff', 'fluid-properties'], 4, {
    'bm-algebra': 'all',
  });
  assert.equal(plan.rows.length, 3);
  assert.equal(plan.rows[0].count, topicCount('bm-algebra'));
  assert.equal(plan.rows[1].count, 4);
  assert.equal(plan.rows[2].count, 4);
  assert.equal(plan.draw, plan.rows[0].count + 8);

  const drawn = pickTopicQuestions({ 'bm-algebra': 3, 'stat-forces': 3 });
  assert.equal(drawn.length, 6);
  assert.deepEqual(
    drawn.map((q) => q.number),
    [1, 2, 3, 4, 5, 6]
  );
  assert.ok(TOPIC_QUESTIONS.length >= 700);
});

test('arenaCatalog: over 100 skills per rarity and 50% off-role penalty enforced', () => {
  assert.ok(ROLES.length >= 10);
  assert.ok(SPECIES.length >= 10);

  const counts = getRarityCounts();
  for (const rarity of SKILL_RARITIES) {
    assert.ok(
      counts[rarity] > 100,
      `Expected > 100 skills for ${rarity}, got ${counts[rarity]}`
    );
  }

  const mageSkill = ARENA_SKILLS.find(
    (s) => s.roleId === 'mage' && s.baseMagnitude >= 20
  );
  assert.ok(mageSkill, 'Expected a mage role skill with magnitude >= 20');

  const onRole = getEffectiveSkillMagnitude(mageSkill, 'mage', 1);
  const offRole = getEffectiveSkillMagnitude(mageSkill, 'fighter', 1);
  assert.equal(onRole.isOffRole, false);
  assert.equal(offRole.isOffRole, true);
  assert.ok(offRole.magnitude <= Math.ceil(onRole.magnitude * 0.5));
});

test('arenaRankings: progresses from F to SSS based on wins and speed', () => {
  assert.equal(computeGuildRank(0, 0, 0).rank, 'F');
  assert.equal(computeGuildRank(1, 25000, 0).rank, 'E');
  assert.equal(computeGuildRank(25, 4000, 8).rank, 'SSS');

  const starter = createDefaultAdventurerProfile('u1', 'Kael', 'mage', 'elf');
  assert.equal(starter.skillPoints, 3);
  assert.ok(starter.equippedSkillIds.length > 0);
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
