import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AREA_ACCENTS,
  classifyTopicStatus,
  computeDailyTrend,
} from './progressDashboard';
import {
  emptyStore,
  resolveCurriculum,
  setExamDate,
  setItemCount,
  setTopicDeadline,
  setsForTopic,
  toggleAnswered,
  type TopicStats,
} from './progressChecker';

function makeStats(overrides: Partial<TopicStats> = {}): TopicStats {
  return {
    topicId: 'algebra',
    totalItems: 20,
    answered: 0,
    remaining: 20,
    percent: 0,
    deadline: undefined,
    daysLeft: null,
    perDay: null,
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
