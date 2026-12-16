import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AREA_ACCENTS,
  STREAK_CELEBRATION_GIFS,
  buildSmoothTrendPath,
  classifyTopicStatus,
  computeCardsKnownSummary,
  computeDailyTrend,
  computeDayStreak,
  computeDifficultyFocusAnalytics,
  formatDeadlineCountdown,
  getDueTodayProbsets,
  getUpcomingDeadlines,
  getUrgentDeadlineTopics,
  isTopicDoneForToday,
  mapCardsCategoryToArea,
  pickStreakCelebrationGif,
  rankDifficultyInsights,
  snapshotDailyTargets,
} from './progressDashboard';
import {
  addSet,
  addTopic,
  computeOverall,
  emptyStore,
  exemptStreakDates,
  resolveCurriculum,
  setExamDate,
  setItemCount,
  setItemDifficulty,
  setTopicDeadline,
  setsForTopic,
  toggleAnswered,
  toggleProbsetTrendExcluded,
  unexemptStreakDate,
  upsertSetTopicRange,
  type TopicStats,
} from './progressChecker';

function makeStats(overrides: Partial<TopicStats> = {}): TopicStats {
  return {
    topicId: 'algebra',
    totalItems: 20,
    rawTotalItems: 20,
    answered: 0,
    remaining: 20,
    percent: 0,
    deadline: undefined,
    daysLeft: null,
    perDay: null,
    solvedToday: 0,
    todayTarget: null,
    leftToday: null,
    expectedByNow: null,
    paceDelta: null,
    difficulties: { easy: 0, medium: 0, hard: 0 },
    isComplete: false,
    isOverdue: false,
    ...overrides,
  };
}

test('AREA_ACCENTS enforces MSTC light yellow, HPGE light blue, and PSAD light green', () => {
  assert.equal(AREA_ACCENTS.MSTC.bg, '#fef08a');
  assert.equal(AREA_ACCENTS.HPGE.bg, '#bae6fd');
  assert.equal(AREA_ACCENTS.PSAD.bg, '#bbf7d0');
});

test('classifyTopicStatus distinguishes done, overdue, behind, on track, in progress, and not started', () => {
  assert.equal(classifyTopicStatus(makeStats({ isComplete: true, answered: 20, remaining: 0, percent: 100 })).kind, 'done');
  assert.equal(classifyTopicStatus(makeStats({ isOverdue: true, deadline: '2026-11-01', daysLeft: -2 })).kind, 'overdue');
  assert.equal(classifyTopicStatus(makeStats({ deadline: '2026-12-20', daysLeft: 10, paceDelta: -3 })).kind, 'behind');
  assert.equal(classifyTopicStatus(makeStats({ deadline: '2026-12-20', daysLeft: 10, paceDelta: 2 })).kind, 'on_track');
  assert.equal(classifyTopicStatus(makeStats({ answered: 5, remaining: 15, percent: 25 })).kind, 'in_progress');
  assert.equal(classifyTopicStatus(makeStats()).kind, 'not_started');
});

test('computeDailyTrend tracks solved problems per day against topic deadline daily target', () => {
  const day1 = new Date(2026, 11, 1);
  const day2 = new Date(2026, 11, 2);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const hpgeSet = setsForTopic('ut-hpge', curriculum.sets)[0];

  store = setItemCount(store, mstcSet, 20, day1);
  store = setItemCount(store, hpgeSet, 10, day1);
  // 10-day window starting day1 -> planned 2/day for MSTC
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-11', day1);

  // Solve 3 MSTC items on day1 and 4 MSTC + 2 HPGE items on day2
  store = toggleAnswered(store, mstcSet, 1, day1);
  store = toggleAnswered(store, mstcSet, 2, day1);
  store = toggleAnswered(store, mstcSet, 3, day1);

  store = toggleAnswered(store, mstcSet, 4, day2);
  store = toggleAnswered(store, mstcSet, 5, day2);
  store = toggleAnswered(store, mstcSet, 6, day2);
  store = toggleAnswered(store, mstcSet, 7, day2);
  store = toggleAnswered(store, hpgeSet, 1, day2);
  store = toggleAnswered(store, hpgeSet, 2, day2);

  const allTrend = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day2);
  assert.equal(allTrend.points.length, 7);
  assert.equal(allTrend.points[5].dateKey, '2026-12-01');
  assert.equal(allTrend.points[5].solved, 3);
  assert.equal(allTrend.points[5].target, 2);
  assert.equal(allTrend.points[6].dateKey, '2026-12-02');
  assert.equal(allTrend.todaySolved, 6);
  // 13 remaining in MSTC / 9 days left = ceil(13/9) = 2
  assert.equal(allTrend.todayTarget, 2);
  assert.equal(allTrend.todayDelta, 4);

  const mstcOnly = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'MSTC', 7, day2);
  assert.equal(mstcOnly.todaySolved, 4);
  assert.equal(mstcOnly.todayTarget, 2);
});

test('computeDailyTrend falls back to exam date pace when no topic deadlines are set', () => {
  const now = new Date(2026, 11, 2);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const psadSet = setsForTopic('ut-psad', curriculum.sets)[0];

  store = setItemCount(store, psadSet, 40, now);
  store = setExamDate(store, '2026-12-12'); // 10 days away -> 4/day

  const trend = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 5, now);
  assert.equal(trend.todayTarget, 4);
  assert.equal(trend.todaySolved, 0);
  assert.equal(trend.todayDelta, -4);
});

test('formatDeadlineCountdown counts down days and live hours/minutes/seconds', () => {
  const morning = new Date(2026, 11, 2, 10, 0, 0);
  const sevenDays = formatDeadlineCountdown('2026-12-09', morning);
  assert.ok(sevenDays);
  assert.equal(sevenDays.daysLeft, 7);
  assert.equal(sevenDays.urgency, 'upcoming');
  assert.equal(sevenDays.primaryLabel, '7d left');
  assert.equal(sevenDays.liveDetail, '7d 13h 59m left');
  assert.equal(sevenDays.dateLabel, 'Dec 9');

  const dueToday = formatDeadlineCountdown('2026-12-02', new Date(2026, 11, 2, 22, 30, 15));
  assert.ok(dueToday);
  assert.equal(dueToday.daysLeft, 0);
  assert.equal(dueToday.urgency, 'due_today');
  assert.equal(dueToday.primaryLabel, 'Due today');
  assert.equal(dueToday.liveDetail, '01:29:44 left today');

  const overdue = formatDeadlineCountdown('2026-11-30', morning);
  assert.ok(overdue);
  assert.equal(overdue.urgency, 'overdue');
  assert.equal(overdue.primaryLabel, '2d overdue');
});

test('getUrgentDeadlineTopics filters <=7d incomplete topics and sorts nearest deadline first', () => {
  const now = new Date(2026, 11, 2, 9, 0, 0);
  const topics = [
    { id: 't-far', name: 'Surveying', area: 'MSTC' as const },
    { id: 't-six', name: 'Algebra', area: 'MSTC' as const },
    { id: 't-done', name: 'Hydraulics', area: 'HPGE' as const },
    { id: 't-one', name: 'Statics', area: 'PSAD' as const },
    { id: 't-overdue', name: 'Steel', area: 'PSAD' as const },
  ];
  const statsMap: Record<string, TopicStats> = {
    't-far': makeStats({ topicId: 't-far', deadline: '2026-12-10', daysLeft: 8, perDay: 3 }),
    't-six': makeStats({ topicId: 't-six', deadline: '2026-12-08', daysLeft: 6, perDay: 4 }),
    't-done': makeStats({ topicId: 't-done', deadline: '2026-12-03', daysLeft: 1, isComplete: true, remaining: 0, answered: 20 }),
    't-one': makeStats({ topicId: 't-one', deadline: '2026-12-03', daysLeft: 1, perDay: 10 }),
    't-overdue': makeStats({ topicId: 't-overdue', deadline: '2026-12-01', daysLeft: -1, isOverdue: true, perDay: 20 }),
  };

  const urgent = getUrgentDeadlineTopics(topics, statsMap, 7, now);
  assert.deepEqual(
    urgent.map((u) => u.topic.id),
    ['t-overdue', 't-one', 't-six']
  );
  assert.equal(urgent[0].countdown.primaryLabel, '1d overdue');
  assert.equal(urgent[1].countdown.primaryLabel, '1d left');
  assert.equal(urgent[2].countdown.primaryLabel, '6d left');
});

test('getUpcomingDeadlines falls back to the nearest deadlines after the window', () => {
  const now = new Date(2026, 11, 2, 9, 0, 0);
  const topics = [
    { id: 'm-far', name: 'Algebra', area: 'MSTC' as const },
    { id: 'm-near', name: 'Surveying', area: 'MSTC' as const },
    { id: 'h-near', name: 'Hydraulics', area: 'HPGE' as const },
    { id: 'h-far', name: 'Geotechnical', area: 'HPGE' as const },
    { id: 'p-week', name: 'Statics', area: 'PSAD' as const },
    { id: 'p-done', name: 'Steel', area: 'PSAD' as const },
  ];
  const statsMap: Record<string, TopicStats> = {
    'm-far': makeStats({ topicId: 'm-far', deadline: '2026-12-20' }),
    'm-near': makeStats({ topicId: 'm-near', deadline: '2026-12-12' }),
    'h-near': makeStats({ topicId: 'h-near', deadline: '2026-12-10' }),
    'h-far': makeStats({ topicId: 'h-far', deadline: '2026-12-30' }),
    'p-week': makeStats({ topicId: 'p-week', deadline: '2026-12-05' }),
    'p-done': makeStats({ topicId: 'p-done', deadline: '2026-12-24', isComplete: true, remaining: 0 }),
  };

  // Everything beyond the 7-day window, nearest first; the topic inside the
  // window and the finished one are left out.
  const upcoming = getUpcomingDeadlines(topics, statsMap, 7, now);
  assert.deepEqual(
    upcoming.map((u) => u.topic.id),
    ['h-near', 'm-near', 'm-far', 'h-far']
  );
  assert.equal(upcoming[0].countdown.primaryLabel, '8d left');

  // The list is capped so the panel stays readable.
  assert.equal(getUpcomingDeadlines(topics, statsMap, 7, now, 2).length, 2);

  // With every deadline inside the window the fallback is empty.
  const inside: Record<string, TopicStats> = {
    'm-far': makeStats({ topicId: 'm-far', deadline: '2026-12-05' }),
    'm-near': makeStats({ topicId: 'm-near', deadline: '2026-12-06' }),
    'h-near': makeStats({ topicId: 'h-near', deadline: '2026-12-07' }),
    'h-far': makeStats({ topicId: 'h-far', deadline: '2026-12-08' }),
    'p-week': makeStats({ topicId: 'p-week', deadline: '2026-12-05' }),
    'p-done': makeStats({ topicId: 'p-done', deadline: '2026-12-04' }),
  };
  assert.deepEqual(getUpcomingDeadlines(topics, inside, 7, now), []);
});

test('buildSmoothTrendPath emits cubic Bezier curves clamped strictly within chart bounds', () => {
  assert.equal(buildSmoothTrendPath([]), '');
  assert.equal(buildSmoothTrendPath([{ x: 10, y: 120 }]), 'M 10.0 120.0');

  // Spike surrounded by baseline zeros (y=140 is chart zero, y=20 is peak)
  const pts = [
    { x: 40, y: 140 },
    { x: 80, y: 140 },
    { x: 120, y: 20 },
    { x: 160, y: 140 },
    { x: 200, y: 90 },
  ];
  const path = buildSmoothTrendPath(pts, 12, 140);
  assert.ok(path.startsWith('M 40.0 140.0 C '));
  const yMatches = [...path.matchAll(/([0-9]+(?:\.[0-9]+)?)/g)].map((m) => Number(m[1]));
  // Every odd-indexed coordinate after M is a Y coordinate and must stay within [12, 140]
  for (let idx = 1; idx < yMatches.length; idx += 2) {
    assert.ok(yMatches[idx] >= 12 && yMatches[idx] <= 140, `y=${yMatches[idx]} out of [12, 140]`);
  }
});

test('isTopicDoneForToday marks topics whose daily quota is answered today as done for the day', () => {
  assert.equal(
    isTopicDoneForToday(makeStats({ totalItems: 0, remaining: 0, deadline: '2026-12-09', todayTarget: 0, leftToday: 0 })),
    false
  );
  assert.equal(
    isTopicDoneForToday(makeStats({ totalItems: 40, remaining: 40, deadline: undefined, todayTarget: null, leftToday: null })),
    false
  );
  assert.equal(
    isTopicDoneForToday(makeStats({ totalItems: 40, answered: 5, remaining: 35, deadline: '2026-12-09', todayTarget: 8, solvedToday: 5, leftToday: 3 })),
    false
  );
  assert.equal(
    isTopicDoneForToday(makeStats({ totalItems: 40, answered: 8, remaining: 32, deadline: '2026-12-09', todayTarget: 8, solvedToday: 8, leftToday: 0 })),
    true
  );
  assert.equal(
    isTopicDoneForToday(makeStats({ totalItems: 40, answered: 40, remaining: 0, isComplete: true, deadline: '2026-12-09', todayTarget: 8, leftToday: 0 })),
    true
  );
});

test('computeDifficultyFocusAnalytics ranks Topics and Covered Subtopics across Hard, Medium, and Easy', () => {
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, true); // static curriculum: algebra, calculus, fluid...
  const algebraSet = setsForTopic('algebra', curriculum.sets)[0];
  const calculusSet = setsForTopic('calculus', curriculum.sets)[0];
  const fluidSet = setsForTopic('fluid', curriculum.sets)[0];

  store = setItemCount(store, algebraSet, 40);
  store = setItemCount(store, calculusSet, 30);
  store = setItemCount(store, fluidSet, 20);

  // Specific topics covered inside probsets
  store = upsertSetTopicRange(store, algebraSet, 1, 20, 'Quadratics');
  store = upsertSetTopicRange(store, algebraSet, 21, 40, 'Logarithms');
  store = upsertSetTopicRange(store, calculusSet, 1, 15, 'Limits');
  // Reuse "Quadratics" inside another set to verify case-insensitive cross-set aggregation
  store = upsertSetTopicRange(store, calculusSet, 16, 30, 'quadratics');
  store = upsertSetTopicRange(store, fluidSet, 1, 20, 'Bernoulli');

  // Flag items:
  // Algebra: 3 Hard (1,2,3 in Quadratics), 1 Medium (4 in Quadratics), 4 Easy (21..24 in Logarithms)
  store = setItemDifficulty(store, algebraSet, 1, 'hard');
  store = setItemDifficulty(store, algebraSet, 2, 'hard');
  store = setItemDifficulty(store, algebraSet, 3, 'hard');
  store = setItemDifficulty(store, algebraSet, 4, 'medium');
  for (let i = 21; i <= 24; i += 1) store = setItemDifficulty(store, algebraSet, i, 'easy');

  // Calculus: 1 Hard (16 in quadratics), 3 Medium (1,2,3 in Limits)
  store = setItemDifficulty(store, calculusSet, 16, 'hard');
  store = setItemDifficulty(store, calculusSet, 1, 'medium');
  store = setItemDifficulty(store, calculusSet, 2, 'medium');
  store = setItemDifficulty(store, calculusSet, 3, 'medium');

  // Fluid (HPGE): 5 Easy (1..5 in Bernoulli)
  for (let i = 1; i <= 5; i += 1) store = setItemDifficulty(store, fluidSet, i, 'easy');

  const all = computeDifficultyFocusAnalytics(store, curriculum.topics, curriculum.sets, 'all');
  assert.deepEqual(all.totalFlagged, { hard: 4, medium: 4, easy: 9, total: 17 });
  assert.deepEqual(all.totalCoveredFlagged, { hard: 4, medium: 4, easy: 9, total: 17 });

  // Most Hard Topic = algebra (3H); Most Easy Topic = fluid (5E)
  const topicsByHard = rankDifficultyInsights(all.topics, 'hard', (r) => r.topic.name);
  assert.equal(topicsByHard[0].topic.id, 'algebra');
  assert.equal(topicsByHard[0].counts.hard, 3);

  const topicsByEasy = rankDifficultyInsights(all.topics, 'easy', (r) => r.topic.name);
  assert.equal(topicsByEasy[0].topic.id, 'fluid');
  assert.equal(topicsByEasy[0].counts.easy, 5);

  const topicsByMedium = rankDifficultyInsights(all.topics, 'medium', (r) => r.topic.name);
  assert.equal(topicsByMedium[0].topic.id, 'calculus');
  assert.equal(topicsByMedium[0].counts.medium, 3);

  // Most Hard Covered Topic = Quadratics (3 + 1 = 4 Hard across Algebra + Calculus!)
  const coveredByHard = rankDifficultyInsights(all.coveredTopics, 'hard', (r) => r.label);
  assert.equal(coveredByHard[0].label, 'Quadratics');
  assert.equal(coveredByHard[0].counts.hard, 4);
  assert.equal(coveredByHard[0].parentTopics.length, 2);

  // Most Easy Covered Topic = Bernoulli (5 Easy), followed by Logarithms (4 Easy)
  const coveredByEasy = rankDifficultyInsights(all.coveredTopics, 'easy', (r) => r.label);
  assert.deepEqual(
    coveredByEasy.slice(0, 2).map((c) => [c.label, c.counts.easy]),
    [
      ['Bernoulli', 5],
      ['Logarithms', 4],
    ]
  );

  // Area filter narrows down to MSTC cleanly
  const mstcOnly = computeDifficultyFocusAnalytics(store, curriculum.topics, curriculum.sets, 'MSTC');
  const mstcEasy = rankDifficultyInsights(mstcOnly.coveredTopics, 'easy', (r) => r.label);
  assert.equal(mstcEasy[0].label, 'Logarithms');
  assert.equal(mstcEasy[0].counts.easy, 4);
});

test('computeDailyTrend adjusts daily targets when probset ranges specify custom targetCount', () => {
  const day1 = new Date(2026, 11, 1);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  store = setItemCount(store, mstcSet, 100, day1);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-11', day1); // 10 days -> initially 10/day
  assert.equal(computeDailyTrend(store, curriculum.topics, curriculum.sets, 'MSTC', 5, day1).todayTarget, 10);

  // Scoped down to 20 + 10 = 30 items -> 3/day
  store = upsertSetTopicRange(store, mstcSet, 1, 60, 'Algebra', 20);
  store = upsertSetTopicRange(store, mstcSet, 61, 100, 'Trig', 10);
  const trend = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'MSTC', 5, day1);
  assert.equal(trend.todayTarget, 3);
  assert.equal(trend.points[4].target, 3);
});

test('getDueTodayProbsets lists incomplete due-today probsets and excludes topics shown in Priority Deadlines', () => {
  const yesterday = new Date(2026, 11, 4, 9, 0, 0); // 2026-12-04
  const now = new Date(2026, 11, 5, 9, 0, 0); // 2026-12-05
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);

  // Use MSTC (due in 3 days -> shown in 7-day priority bubble),
  // HPGE (due in 15 days -> NOT shown in priority bubble when MSTC is urgent),
  // PSAD (due in 20 days, with 2 probsets: 1 fully answered yesterday, 1 incomplete).
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const hpgeSet = setsForTopic('ut-hpge', curriculum.sets)[0];
  const psadSet1 = setsForTopic('ut-psad', curriculum.sets)[0];
  const addedPsad = addSet(store, curriculum, 'ut-psad');
  store = addedPsad.store;
  const psadSet2 = addedPsad.set;

  store = setItemCount(store, mstcSet, 30, now);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-08', now); // 3d left -> urgent (in bubble)

  store = setItemCount(store, hpgeSet, 30, now);
  store = setTopicDeadline(store, 'ut-hpge', '2026-12-20', now); // 15d left -> NOT in bubble

  store = setItemCount(store, psadSet1, 5, yesterday);
  for (let i = 1; i <= 5; i += 1) {
    store = toggleAnswered(store, psadSet1, i, yesterday); // 5/5 complete yesterday -> omitted
  }
  store = setItemCount(store, psadSet2, 40, now);
  store = setTopicDeadline(store, 'ut-psad', '2026-12-25', now); // 20d left -> NOT in bubble (2/day owed today)

  curriculum = resolveCurriculum(store, false);

  const summary = getDueTodayProbsets(store, curriculum.topics, curriculum.sets, 'all', now);
  assert.equal(summary.hasPriorityItems, true);
  assert.equal(summary.excludedByPriorityCount, 1); // mstcSet excluded
  assert.deepEqual(
    summary.entries.map((e) => e.set.id),
    [hpgeSet.id, psadSet2.id]
  );

  // Once HPGE answers its daily quota (2 items for 30 / 15 = 2/day), it disappears from Due Today
  store = toggleAnswered(store, hpgeSet, 1, now);
  store = toggleAnswered(store, hpgeSet, 2, now);
  curriculum = resolveCurriculum(store, false);
  const afterHpgeQuota = getDueTodayProbsets(store, curriculum.topics, curriculum.sets, 'all', now);
  assert.deepEqual(
    afterHpgeQuota.entries.map((e) => e.set.id),
    [psadSet2.id]
  );

  // Filtering by MSTC shows empty entries with excludedByPriorityCount === 1
  const mstcOnly = getDueTodayProbsets(store, curriculum.topics, curriculum.sets, 'MSTC', now);
  assert.equal(mstcOnly.entries.length, 0);
  assert.equal(mstcOnly.excludedByPriorityCount, 1);
  assert.equal(mstcOnly.totalLeftToday, 10);
});

test('getDueTodayProbsets includes beyond-limit upcoming topics when no <=7d urgent topics exist', () => {
  const now = new Date(2026, 11, 5, 9, 0, 0);
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);

  // Add 4 extra topics with >7d deadlines so total topics with deadlines = 7
  // (upcoming fallback limit is 5, so 2 farthest topics are NOT in Priority Deadlines bubble)
  for (let idx = 0; idx < 4; idx += 1) {
    const added = addTopic(store, curriculum, 'MSTC');
    store = added.store;
    curriculum = resolveCurriculum(store, false);
    const addedSet = addSet(store, curriculum, added.topic.id);
    store = addedSet.store;
    curriculum = resolveCurriculum(store, false);
  }

  const allTopics = curriculum.topics;
  allTopics.forEach((topic, idx) => {
    const set = setsForTopic(topic.id, curriculum.sets)[0];
    store = setItemCount(store, set, 40, now);
    const dueDate = new Date(2026, 11, 15 + idx); // Dec 15..Dec 21 (all > 7d away)
    const iso = `2026-12-${String(dueDate.getDate()).padStart(2, '0')}`;
    store = setTopicDeadline(store, topic.id, iso, now);
  });

  curriculum = resolveCurriculum(store, false);
  const summary = getDueTodayProbsets(store, curriculum.topics, curriculum.sets, 'all', now);
  assert.equal(summary.hasPriorityItems, true);
  assert.equal(summary.excludedByPriorityCount, 5);
  assert.equal(summary.entries.length, 2);
});

test('computeDayStreak stays gray until today plan finishes, then lights up and picks a celebration gif', () => {
  const day1 = new Date(2026, 11, 3, 9, 0, 0); // 2026-12-03
  const day2 = new Date(2026, 11, 4, 9, 0, 0); // 2026-12-04
  const day3 = new Date(2026, 11, 5, 9, 0, 0); // 2026-12-05 (today)

  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  // Fresh ledger: 0 streak, unfinished -> gray flame & no celebration gif
  const fresh = computeDayStreak(store, curriculum.topics, curriculum.sets, day3);
  assert.equal(fresh.streakDays, 0);
  assert.equal(fresh.finishedToday, false);
  assert.equal(fresh.celebrationGif, null);

  // Set 30 items with a 10-day deadline starting day3 (3/day owed today) and prior activity on day1 & day2
  store = setItemCount(store, mstcSet, 30, day1);
  store = toggleAnswered(store, mstcSet, 1, day1);
  store = toggleAnswered(store, mstcSet, 2, day2);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-15', day3); // 28 remaining / 10 days -> ceil(28/10) = 3/day today
  curriculum = resolveCurriculum(store, false);

  // Solve 2 items today -> 1 left today -> still NOT finished (flame stays gray, 2 prior streak days kept)
  store = toggleAnswered(store, mstcSet, 3, day3);
  store = toggleAnswered(store, mstcSet, 4, day3);
  const partialToday = computeDayStreak(store, curriculum.topics, curriculum.sets, day3);
  assert.equal(partialToday.finishedToday, false);
  assert.equal(partialToday.streakDays, 2);
  assert.equal(partialToday.todaySolved, 2);
  assert.equal(partialToday.leftToday, 1);
  assert.equal(partialToday.celebrationGif, null);

  // Solve 3rd item today -> 0 left today -> flame lights up & streak advances to 3 + picks a transparent GIF
  store = toggleAnswered(store, mstcSet, 5, day3);
  const doneToday = computeDayStreak(store, curriculum.topics, curriculum.sets, day3);
  assert.equal(doneToday.finishedToday, true);
  assert.equal(doneToday.streakDays, 3);
  assert.equal(doneToday.leftToday, 0);
  assert.ok(doneToday.celebrationGif);
  assert.ok(STREAK_CELEBRATION_GIFS.some((g) => g.id === doneToday.celebrationGif!.id));

  // Un-ticking an item reverts today back to gray / unfinished
  store = toggleAnswered(store, mstcSet, 5, day3);
  const unticked = computeDayStreak(store, curriculum.topics, curriculum.sets, day3);
  assert.equal(unticked.finishedToday, false);
  assert.equal(unticked.streakDays, 2);
  assert.equal(unticked.celebrationGif, null);

  // Deterministic celebration picker varies across streak days
  const pickA = pickStreakCelebrationGif('2026-12-05', 3);
  const pickB = pickStreakCelebrationGif('2026-12-06', 4);
  assert.equal(pickA.id, pickStreakCelebrationGif('2026-12-05', 3).id);
  assert.ok(pickB.src.endsWith('.gif'));
});

test('computeDayStreak treats Sunday as a scheduled rest day so missing Sunday continues active streaks', () => {
  const fri = new Date(2026, 11, 11, 9, 0, 0); // 2026-12-11 (Friday)
  const sat = new Date(2026, 11, 12, 9, 0, 0); // 2026-12-12 (Saturday)
  const sun = new Date(2026, 11, 13, 9, 0, 0); // 2026-12-13 (Sunday — rest day)
  const mon = new Date(2026, 11, 14, 9, 0, 0); // 2026-12-14 (Monday)

  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  store = setItemCount(store, mstcSet, 20, fri);
  store = toggleAnswered(store, mstcSet, 1, fri);
  store = toggleAnswered(store, mstcSet, 2, sat);

  // On Sunday with 0 solves: isRestDay is true and the 2-day Fri+Sat streak remains intact
  const restingSunday = computeDayStreak(store, curriculum.topics, curriculum.sets, sun);
  assert.equal(restingSunday.isRestDay, true);
  assert.equal(restingSunday.finishedToday, false);
  assert.equal(restingSunday.streakDays, 2);

  // On Monday morning after resting on Sunday: streak still continues at 2 before Monday solves
  const mondayStart = computeDayStreak(store, curriculum.topics, curriculum.sets, mon);
  assert.equal(mondayStart.isRestDay, false);
  assert.equal(mondayStart.finishedToday, false);
  assert.equal(mondayStart.streakDays, 2);

  // Finishing Monday advances the bridged streak from 2 to 3
  store = toggleAnswered(store, mstcSet, 3, mon);
  const mondayDone = computeDayStreak(store, curriculum.topics, curriculum.sets, mon);
  assert.equal(mondayDone.finishedToday, true);
  assert.equal(mondayDone.streakDays, 3);

  // Studying on Sunday still earns +1 when completed
  let sundayStudyStore = emptyStore();
  sundayStudyStore = setItemCount(sundayStudyStore, mstcSet, 20, fri);
  sundayStudyStore = toggleAnswered(sundayStudyStore, mstcSet, 1, fri);
  sundayStudyStore = toggleAnswered(sundayStudyStore, mstcSet, 2, sat);
  sundayStudyStore = toggleAnswered(sundayStudyStore, mstcSet, 3, sun);
  const studiedSunday = computeDayStreak(sundayStudyStore, curriculum.topics, curriculum.sets, sun);
  assert.equal(studiedSunday.isRestDay, true);
  assert.equal(studiedSunday.finishedToday, true);
  assert.equal(studiedSunday.streakDays, 3);
  const mondayAfterStudiedSunday = computeDayStreak(sundayStudyStore, curriculum.topics, curriculum.sets, mon);
  assert.equal(mondayAfterStudiedSunday.streakDays, 3);

  // Missing a regular weekday (Saturday) before Sunday still breaks the streak
  let brokenSatStore = emptyStore();
  brokenSatStore = setItemCount(brokenSatStore, mstcSet, 20, fri);
  brokenSatStore = toggleAnswered(brokenSatStore, mstcSet, 1, fri);
  const sundayAfterMissedSat = computeDayStreak(brokenSatStore, curriculum.topics, curriculum.sets, sun);
  assert.equal(sundayAfterMissedSat.isRestDay, true);
  assert.equal(sundayAfterMissedSat.streakDays, 0);
  const mondayAfterMissedSat = computeDayStreak(brokenSatStore, curriculum.topics, curriculum.sets, mon);
  assert.equal(mondayAfterMissedSat.streakDays, 0);
});

test('computeDayStreak preserves Sunday-bridged streak with per-set logs, bonus raw solves beyond range targets, and shows Sunday records when studied', () => {
  const fri = new Date(2026, 11, 11, 9, 0, 0); // 2026-12-11 (Friday)
  const sat = new Date(2026, 11, 12, 9, 0, 0); // 2026-12-12 (Saturday)
  const sun = new Date(2026, 11, 13, 9, 0, 0); // 2026-12-13 (Sunday)
  const mon = new Date(2026, 11, 14, 9, 0, 0); // 2026-12-14 (Monday)

  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  // 1. Simulate Saturday having only dailySolvedBySet (e.g., clearing another set on Saturday zeroed dailySolved / dailySolvedByTopic)
  store = {
    ...store,
    dailySolved: { '2026-12-11': { MSTC: 2 } },
    dailySolvedByTopic: { '2026-12-11': { 'ut-mstc': 2 } },
    dailySolvedBySet: {
      '2026-12-11': { [mstcSet.id]: 2 },
      '2026-12-12': { [mstcSet.id]: 1 },
    },
  };
  const monFromSetLog = computeDayStreak(store, curriculum.topics, curriculum.sets, mon);
  assert.equal(monFromSetLog.streakDays, 2);

  // 2. Solving bonus items past a custom topicRanges targetCount (effectiveAnswered delta = 0) still credits dailyRawSolved for streaks
  let rangeStore = emptyStore();
  rangeStore = setItemCount(rangeStore, mstcSet, 10, fri);
  rangeStore = upsertSetTopicRange(rangeStore, mstcSet, 1, 10, 'Algebra', 2);
  // Solve 2 items on Fri (reaches targetCount 2)
  rangeStore = toggleAnswered(rangeStore, mstcSet, 1, fri);
  rangeStore = toggleAnswered(rangeStore, mstcSet, 2, fri);
  // Solve bonus item on Sat via toggleAnswered and another on Sun? No, rest Sun -> solve Mon via setItemDifficulty
  rangeStore = toggleAnswered(rangeStore, mstcSet, 3, sat);
  assert.equal(rangeStore.dailyRawSolved?.['2026-12-12'], 1);

  const monAfterBonusSat = computeDayStreak(rangeStore, curriculum.topics, curriculum.sets, mon);
  assert.equal(monAfterBonusSat.streakDays, 2);

  // Bonus solve on Monday via setItemDifficulty also counts for Monday's raw activity
  rangeStore = setItemDifficulty(rangeStore, mstcSet, 4, 'hard', mon);
  assert.equal(rangeStore.dailyRawSolved?.['2026-12-14'], 1);

  // 3. Partial + full Sunday study records on Sunday chart AND counts toward streak on Sunday/Monday
  let sunRecordStore = emptyStore();
  sunRecordStore = setItemCount(sunRecordStore, mstcSet, 20, fri);
  sunRecordStore = setTopicDeadline(sunRecordStore, 'ut-mstc', '2026-12-22', sun); // 18 remaining / 10 days = 2/day target on Sun
  sunRecordStore = toggleAnswered(sunRecordStore, mstcSet, 1, fri);
  sunRecordStore = toggleAnswered(sunRecordStore, mstcSet, 2, sat);
  sunRecordStore = toggleAnswered(sunRecordStore, mstcSet, 3, sun); // 1 of 2 solved on Sunday

  const partialSun = computeDayStreak(sunRecordStore, curriculum.topics, curriculum.sets, sun);
  assert.equal(partialSun.isRestDay, true);
  assert.equal(partialSun.todaySolved, 1);
  assert.equal(partialSun.leftToday, 1);
  assert.equal(partialSun.finishedToday, false);
  assert.equal(partialSun.streakDays, 2);

  // Sunday solve still appears in dailySolved, dailySolvedBySet, and Solved vs Target / Day chart
  assert.equal(sunRecordStore.dailySolved?.['2026-12-13']?.MSTC, 1);
  assert.equal(sunRecordStore.dailySolvedBySet?.['2026-12-13']?.[mstcSet.id], 1);
  const sunTrend = computeDailyTrend(sunRecordStore, curriculum.topics, curriculum.sets, 'all', 5, mon);
  const sunPoint = sunTrend.points.find((p) => p.dateKey === '2026-12-13');
  assert.ok(sunPoint);
  assert.equal(sunPoint.solved, 1);

  // Even 1+ solve on Sunday counts +1 when moving to Monday (pastConsecutive checks solvedOnCalendarDay > 0)
  const monAfterSunStudy = computeDayStreak(sunRecordStore, curriculum.topics, curriculum.sets, mon);
  assert.equal(monAfterSunStudy.streakDays, 3);
});

test('computeDayStreak detects short recoverable gaps (e.g. missed Saturday before Sunday) and restores streak cleanly when exempted', () => {
  // Reproduces Dec 2..Dec 11 solved (10 days), Dec 12 Sat missed, Dec 13 Sun solved, Dec 14 Mon partial
  const mon = new Date(2026, 11, 14, 9, 0, 0); // Monday Dec 14, 2026

  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  const solvedDates: Date[] = [];
  for (let day = 2; day <= 11; day += 1) {
    solvedDates.push(new Date(2026, 11, day, 9, 0, 0));
  }
  solvedDates.push(new Date(2026, 11, 13, 9, 0, 0)); // Sunday Dec 13

  store = setItemCount(store, mstcSet, 100, solvedDates[0]);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-23', mon); // 10 days from Mon -> target > 1/day
  let itemNum = 1;
  for (const d of solvedDates) {
    store = toggleAnswered(store, mstcSet, itemNum, d);
    itemNum += 1;
  }
  // Partial solve on Monday (1 item while daily target is much higher -> finishedToday false)
  store = toggleAnswered(store, mstcSet, itemNum, mon);

  const beforeRestore = computeDayStreak(store, curriculum.topics, curriculum.sets, mon);
  assert.equal(beforeRestore.finishedToday, false);
  assert.equal(beforeRestore.streakDays, 1); // Only Dec 13 Sunday before Dec 12 Saturday break
  assert.deepEqual(beforeRestore.recoverableGap, {
    missedDateKeys: ['2026-12-12'],
    priorStreakDays: 10,
    restoredStreakDays: 11,
  });

  // Exempting Sat Dec 12 restores the 11-day streak without touching daily solved charts
  store = exemptStreakDates(store, beforeRestore.recoverableGap!.missedDateKeys);
  const afterRestore = computeDayStreak(store, curriculum.topics, curriculum.sets, mon);
  assert.equal(afterRestore.streakDays, 11);
  assert.equal(afterRestore.recoverableGap, null);

  const trend = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 14, mon);
  const satPoint = trend.points.find((p) => p.dateKey === '2026-12-12');
  const sunPoint = trend.points.find((p) => p.dateKey === '2026-12-13');
  assert.equal(satPoint?.solved, 0);
  assert.equal(sunPoint?.solved, 1);

  // Removing the exemption reverts back cleanly
  const unexempted = unexemptStreakDate(store, '2026-12-12');
  assert.equal(unexempted.exemptedStreakDates, undefined);
  assert.equal(computeDayStreak(unexempted, curriculum.topics, curriculum.sets, mon).streakDays, 1);

  // Gaps longer than 3 missed non-Sunday days do NOT offer automatic recovery
  let longGapStore = emptyStore();
  const dec5 = new Date(2026, 11, 5, 9, 0, 0); // Sat Dec 5 solved; Dec 7, 8, 9, 10 (4 non-Sunday days) missed
  longGapStore = setItemCount(longGapStore, mstcSet, 20, dec5);
  longGapStore = toggleAnswered(longGapStore, mstcSet, 1, dec5);
  longGapStore = toggleAnswered(longGapStore, mstcSet, 2, new Date(2026, 11, 11, 9, 0, 0));
  const longGapSummary = computeDayStreak(longGapStore, curriculum.topics, curriculum.sets, new Date(2026, 11, 12, 9, 0, 0));
  assert.equal(longGapSummary.streakDays, 1);
  assert.equal(longGapSummary.recoverableGap, null);
});

test('computeDailyTrend hides excluded probsets and restores their full history when re-included without altering overall totals', () => {
  const day1 = new Date(2026, 11, 4, 10, 0, 0); // 2026-12-04
  const day2 = new Date(2026, 11, 5, 10, 0, 0); // 2026-12-05 (today)

  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const preSolvedSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const added = addSet(store, curriculum, 'ut-mstc');
  store = added.store;
  const activeSet = added.set;
  curriculum = resolveCurriculum(store, false);

  // User already finished 50 items in preSolvedSet before using Progress Checker (40 logged day1, 10 day2)
  // and solves 3 items in activeSet on day2.
  store = setItemCount(store, preSolvedSet, 50, day1);
  store = setItemCount(store, activeSet, 10, day1);
  for (let i = 1; i <= 40; i += 1) store = toggleAnswered(store, preSolvedSet, i, day1);
  for (let i = 41; i <= 50; i += 1) store = toggleAnswered(store, preSolvedSet, i, day2);
  for (let i = 1; i <= 3; i += 1) store = toggleAnswered(store, activeSet, i, day2);

  // Baseline trend includes all solves: day1 = 40, day2 = 13
  const before = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day2);
  assert.equal(before.excludedSetCount, 0);
  assert.equal(before.todaySolved, 13);
  assert.equal(before.totalSolvedInWindow, 53);
  assert.equal(before.points[before.points.length - 2].byArea.MSTC, 40);
  assert.equal(before.points[before.points.length - 1].byArea.MSTC, 13);

  // Remove preSolvedSet from trend line -> its 40 (day1) and 10 (day2) disappear; activeSet's 3 remains!
  store = toggleProbsetTrendExcluded(store, preSolvedSet.id);
  const hidden = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day2);
  assert.equal(hidden.excludedSetCount, 1);
  assert.equal(hidden.todaySolved, 3);
  assert.equal(hidden.totalSolvedInWindow, 3);
  assert.equal(hidden.points[hidden.points.length - 2].byArea.MSTC, 0);
  assert.equal(hidden.points[hidden.points.length - 1].byArea.MSTC, 3);

  // Overall answered & total items STILL include preSolvedSet (53/60)
  const overall = computeOverall(
    store,
    curriculum.topics.map((t) => t.id),
    day2,
    curriculum.sets
  );
  assert.equal(overall.answered, 53);
  assert.equal(overall.totalItems, 60);

  // Re-include preSolvedSet -> exact historical & today records reappear on the trend line
  store = toggleProbsetTrendExcluded(store, preSolvedSet.id);
  const restored = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day2);
  assert.equal(restored.excludedSetCount, 0);
  assert.equal(restored.todaySolved, 13);
  assert.equal(restored.totalSolvedInWindow, 53);
  assert.equal(restored.points[restored.points.length - 2].byArea.MSTC, 40);
  assert.equal(restored.points[restored.points.length - 1].byArea.MSTC, 13);
});

test('computeDailyTrend excludes legacy pre-solved probsets that predate dailySolvedBySet tracking', () => {
  const day1 = new Date(2026, 11, 4, 10, 0, 0);
  const day2 = new Date(2026, 11, 5, 10, 0, 0);
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const legacySet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const added = addSet(store, curriculum, 'ut-mstc');
  store = added.store;
  const newSet = added.set;
  curriculum = resolveCurriculum(store, false);

  // Simulate legacy ledger: legacySet was marked answered before dailySolvedBySet existed
  store = setItemCount(store, legacySet, 25, day1);
  store = {
    ...store,
    sets: {
      ...store.sets,
      [legacySet.id]: {
        itemCount: 25,
        answered: Array.from({ length: 25 }, (_, i) => i + 1),
        difficulty: {},
      },
    },
    dailySolved: {
      '2026-12-04': { MSTC: 25 },
    },
  };

  // New solves today on newSet ARE tracked in dailySolvedBySet
  store = setItemCount(store, newSet, 10, day2);
  store = toggleAnswered(store, newSet, 1, day2);
  store = toggleAnswered(store, newSet, 2, day2);

  // Exclude legacySet -> legacy 25 on day1 disappears cleanly while newSet's 2 on day2 stays!
  store = toggleProbsetTrendExcluded(store, legacySet.id);
  const hidden = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'MSTC', 7, day2);
  assert.equal(hidden.points[hidden.points.length - 2].byArea.MSTC, 0);
  assert.equal(hidden.points[hidden.points.length - 1].byArea.MSTC, 2);
  assert.equal(hidden.totalSolvedInWindow, 2);

  // Re-include legacySet -> day1 25 returns
  store = toggleProbsetTrendExcluded(store, legacySet.id);
  const restored = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'MSTC', 7, day2);
  assert.equal(restored.points[restored.points.length - 2].byArea.MSTC, 25);
  assert.equal(restored.totalSolvedInWindow, 27);
});

test('computeDailyTrend keeps yesterday supposed-per-day target consistent when user solved pre-existing items before setting deadline', () => {
  const preDay = new Date(2026, 11, 4, 10, 0, 0); // 2026-12-04
  const day1 = new Date(2026, 11, 5, 10, 0, 0); // 2026-12-05 ("yesterday")
  const day2 = new Date(2026, 11, 6, 10, 0, 0); // 2026-12-06 ("today")

  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  // User already solved 40 of 100 items on preDay before setting a 10-day deadline on day1.
  store = setItemCount(store, mstcSet, 100, preDay);
  for (let i = 1; i <= 40; i += 1) {
    store = toggleAnswered(store, mstcSet, i, preDay);
  }
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-15', day1); // 60 remaining / 10 days = 6/day

  // On day1, live supposed target is 6, and user solves all 6 required problems.
  assert.equal(computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day1).todayTarget, 6);
  for (let i = 41; i <= 46; i += 1) {
    store = toggleAnswered(store, mstcSet, i, day1);
  }
  const day1Live = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day1);
  assert.equal(day1Live.todayTarget, 6);
  assert.equal(day1Live.todaySolved, 6);
  assert.equal(day1Live.todayDelta, 0);

  // Even WITHOUT dailyTargets snapshots saved, moving to day2 (and solving 2 more today)
  // must keep day1's target at 6 (not retroactively inflate to 10 = ceil(100/10)).
  store = toggleAnswered(store, mstcSet, 47, day2);
  store = toggleAnswered(store, mstcSet, 48, day2);

  const day2Trend = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day2);
  const yesterdayPoint = day2Trend.points[day2Trend.points.length - 2];
  const todayPoint = day2Trend.points[day2Trend.points.length - 1];
  assert.equal(yesterdayPoint.dateKey, '2026-12-05');
  assert.equal(yesterdayPoint.solved, 6);
  assert.equal(yesterdayPoint.target, 6);
  assert.equal(todayPoint.dateKey, '2026-12-06');
  // 52 remaining + 2 solved today = 54 at start of day2 / 9 days left = 6/day
  assert.equal(todayPoint.target, 6);
});

test('snapshotDailyTargets locks yesterday target across item additions and deadline changes on subsequent days', () => {
  const day1 = new Date(2026, 11, 5, 14, 0, 0); // 2026-12-05
  const day2 = new Date(2026, 11, 6, 9, 0, 0); // 2026-12-06

  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  store = setItemCount(store, mstcSet, 50, day1);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-15', day1); // 50 / 10 days = 5/day
  store = snapshotDailyTargets(store, curriculum.topics, curriculum.sets, day1);
  assert.deepEqual(store.dailyTargets?.['2026-12-05'], { all: 5, MSTC: 5, HPGE: 0, PSAD: 0 });

  // User solves all 5 items required on day1; snapshotting again is idempotent (same reference).
  for (let i = 1; i <= 5; i += 1) {
    store = toggleAnswered(store, mstcSet, i, day1);
  }
  const afterDay1Solves = snapshotDailyTargets(store, curriculum.topics, curriculum.sets, day1);
  assert.equal(afterDay1Solves, store);

  // Next day (day2), user expands the probset from 50 -> 140 items and shortens deadline to Dec 11 (5 days left).
  store = setItemCount(store, mstcSet, 140, day2); // 135 remaining / 5 days = 27/day today
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-11', day2);
  store = snapshotDailyTargets(store, curriculum.topics, curriculum.sets, day2);

  // Yesterday's snapshot must stay locked at 5 (so 5 solved yesterday still meets yesterday's 5 target).
  const trend = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'all', 7, day2);
  const yesterdayPoint = trend.points[trend.points.length - 2];
  const todayPoint = trend.points[trend.points.length - 1];
  assert.equal(yesterdayPoint.solved, 5);
  assert.equal(yesterdayPoint.target, 5);
  assert.equal(todayPoint.target, 27);
  assert.deepEqual(store.dailyTargets?.['2026-12-05'], { all: 5, MSTC: 5, HPGE: 0, PSAD: 0 });
  assert.deepEqual(store.dailyTargets?.['2026-12-06'], { all: 27, MSTC: 27, HPGE: 0, PSAD: 0 });
});

test('computeDailyTrend keeps examDate fallback target stable during solves and across days', () => {
  const day1 = new Date(2026, 11, 5, 10, 0, 0);
  const day2 = new Date(2026, 11, 6, 10, 0, 0);

  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const hpgeSet = setsForTopic('ut-hpge', curriculum.sets)[0];

  store = setItemCount(store, hpgeSet, 50, day1);
  store = setExamDate(store, '2026-12-15'); // 10 days from day1 -> 5/day
  store = snapshotDailyTargets(store, curriculum.topics, curriculum.sets, day1);

  for (let i = 1; i <= 5; i += 1) {
    store = toggleAnswered(store, hpgeSet, i, day1);
  }

  // Solving all 5 items on day1 must NOT shrink day1's live target below 5 mid-day.
  const midDay1 = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'HPGE', 5, day1);
  assert.equal(midDay1.todaySolved, 5);
  assert.equal(midDay1.todayTarget, 5);
  assert.equal(midDay1.todayDelta, 0);

  // On day2 (45 remaining / 9 days left = 5/day), day1 stays 5 target / 5 solved.
  const onDay2 = computeDailyTrend(store, curriculum.topics, curriculum.sets, 'HPGE', 5, day2);
  assert.equal(onDay2.points[onDay2.points.length - 2].solved, 5);
  assert.equal(onDay2.points[onDay2.points.length - 2].target, 5);
  assert.equal(onDay2.todayTarget, 5);
});

test('computeCardsKnownSummary aggregates Cards known terms and formulas globally and by CE area', () => {
  assert.equal(mapCardsCategoryToArea('math'), 'MSTC');
  assert.equal(mapCardsCategoryToArea('transport'), 'MSTC');
  assert.equal(mapCardsCategoryToArea('highway'), 'MSTC');
  assert.equal(mapCardsCategoryToArea('ports'), 'MSTC');
  assert.equal(mapCardsCategoryToArea('geotech'), 'HPGE');
  assert.equal(mapCardsCategoryToArea('hydraulics'), 'HPGE');
  assert.equal(mapCardsCategoryToArea('structural'), 'PSAD');
  assert.equal(mapCardsCategoryToArea('MSTC'), 'MSTC');
  assert.equal(mapCardsCategoryToArea('unknown-cat'), null);

  const deck = {
    categories: {
      math: { name: 'Math', short: 'Math', blurb: '' },
      geotech: { name: 'Geotech', short: 'Geotech', blurb: '' },
      structural: { name: 'Structural', short: 'Structural', blurb: '' },
    },
    cards: [
      { id: 'c1', title: 'Trig', section: 'Trig', cat: 'math', img: '' },
      { id: 'c2', title: 'Void Ratio', section: 'Soil', cat: 'geotech', img: '' },
      { id: 'c3', title: 'Darcy', section: 'Hydraulics', cat: 'hydraulics', img: '' },
      { id: 'c4', title: 'Beams', section: 'RC', cat: 'structural', img: '' },
      { id: 'c5', title: 'Columns', section: 'RC', cat: 'structural', img: '' },
    ],
  };

  const book = {
    cats: [],
    items: [
      { i: 0, t: 'Prime Coat', d: '...', cat: 'highway', sec: 'Hwy' },
      { i: 1, t: 'Dolphin', d: '...', cat: 'ports', sec: 'Ports' },
      { i: 2, t: 'Porosity', d: '...', cat: 'geotech', sec: 'Soil' },
      { i: 3, t: 'Shear Wall', d: '...', cat: 'structural', sec: 'Struct' },
      { i: 4, t: 'Sight Distance', d: '...', cat: 'transport', sec: 'Transpo' },
    ],
  };

  const activity = {
    marks: {
      c1: 'known' as const,
      c2: 'known' as const,
      c3: 'review' as const, // review must NOT count as known
      c4: 'known' as const,
      'stale-removed-id': 'known' as const, // ignored when real synced deck is present
    },
    termKnown: [0, 1, 2, 2], // deduplicates index 2; 3 known terms
  };

  const allSummary = computeCardsKnownSummary(activity, 'all', { deck, book });
  assert.equal(allSummary.termsKnown, 3);
  assert.equal(allSummary.formulaKnown, 3);
  assert.equal(allSummary.totalKnown, 6);
  assert.deepEqual(allSummary.byArea.MSTC, { termsKnown: 2, formulaKnown: 1, totalKnown: 3 });
  assert.deepEqual(allSummary.byArea.HPGE, { termsKnown: 1, formulaKnown: 1, totalKnown: 2 });
  assert.deepEqual(allSummary.byArea.PSAD, { termsKnown: 0, formulaKnown: 1, totalKnown: 1 });

  const mstcSummary = computeCardsKnownSummary(activity, 'MSTC', { deck, book });
  assert.equal(mstcSummary.termsKnown, 2);
  assert.equal(mstcSummary.formulaKnown, 1);
  assert.equal(mstcSummary.totalKnown, 3);

  // When deck/book are not yet fetched or offline fallback is smaller than synced indices,
  // all-area totals still preserve synced counts without truncation
  const offlineFallbackSummary = computeCardsKnownSummary(
    {
      marks: { 'p001-00': 'known', 'p002-00': 'known', 'p003-00': 'review' },
      mcqActivity: {
        cat: 'all',
        order: [0, 1, 800],
        pos: 0,
        score: { right: 2, wrong: 0 },
        missed: [],
        known: [0, 800],
      },
    },
    'all',
    { deck, book, isFallbackDeck: true, isFallbackBook: true }
  );
  assert.equal(offlineFallbackSummary.termsKnown, 2);
  assert.equal(offlineFallbackSummary.formulaKnown, 2);
  assert.equal(offlineFallbackSummary.totalKnown, 4);
});







