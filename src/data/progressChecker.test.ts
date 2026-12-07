import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROBLEM_SETS,
  REVIEW_AREAS,
  REVIEW_TOPICS,
  addSet,
  addTopic,
  clearSetProgress,
  collectKnownCoveredTopics,
  computeEffectiveSetCounts,
  computeOverall,
  computeRangeProgress,
  computeSetStats,
  computeTopicStats,
  daysUntil,
  deleteSet,
  deleteTopic,
  emptyStore,
  findCoveredTopicForItem,
  findFirstUnansweredItem,
  isProbsetExcludedFromTrend,
  loadProgress,
  loadSetScrollTop,
  markAllSetAnswered,
  moveSet,
  moveTopic,
  nextUnlabeledRangeStart,
  removeSetTopicRange,
  renameSet,
  renameTopic,
  resolveCurriculum,
  saveProgress,
  saveSetScrollTop,
  setAreaNote,
  setExamDate,
  setSetNote,
  setItemCount,
  setItemDifficulty,
  setProbsetTrendExcluded,
  setProgressFor,
  setTopicDeadline,
  setTopicRangeTarget,
  setsForTopic,
  solvedOn,
  toggleAnswered,
  toggleProbsetTrendExcluded,
  topicsForArea,
  upsertSetTopicRange,
} from './progressChecker';

/* A set with a known size, for the mechanics tests. The shipped sets start at
   zero; these tests need a paper with items on it to tick. */
const defFor = (topicId: string) => ({ ...setsForTopic(topicId)[0], defaultItems: 20 });

test('taxonomy covers every topic and area from the handout', () => {
  assert.equal(REVIEW_TOPICS.length, 20);
  for (const topic of REVIEW_TOPICS) {
    assert.ok(setsForTopic(topic.id).length > 0, `topic ${topic.id} has no problem set`);
  }
  assert.equal(PROBLEM_SETS.length, 22);
  // Every shipped set, administrator's included, starts with no items.
  assert.ok(PROBLEM_SETS.every((s) => s.defaultItems === 0));
});

test('a fresh topic totals the default item counts of its sets', () => {
  const store = emptyStore();
  const stats = computeTopicStats('algebra', store);
  const expected = setsForTopic('algebra').reduce((n, d) => n + d.defaultItems, 0);
  assert.equal(stats.totalItems, expected);
  assert.equal(stats.answered, 0);
  assert.equal(stats.remaining, expected);
  assert.equal(stats.percent, 0);
});

test('ticking an item is idempotent and counts once', () => {
  const def = defFor('algebra');
  let store = emptyStore();
  store = toggleAnswered(store, def, 3);
  store = toggleAnswered(store, def, 3); // untick
  assert.deepEqual(setProgressFor(store, def).answered, []);
  store = toggleAnswered(store, def, 3);
  store = toggleAnswered(store, def, 7);
  assert.deepEqual(setProgressFor(store, def).answered, [3, 7]);
  assert.equal(computeTopicStats('algebra', store).answered, 2);
});

test('shrinking a set drops ticks past the new count instead of inflating totals', () => {
  const def = defFor('algebra');
  let store = emptyStore();
  store = toggleAnswered(store, def, 18);
  store = toggleAnswered(store, def, 4);
  store = setItemCount(store, def, 10);
  assert.deepEqual(setProgressFor(store, def).answered, [4]);
  assert.equal(setProgressFor(store, def).itemCount, 10);
  assert.ok(computeTopicStats('algebra', store).answered <= computeTopicStats('algebra', store).totalItems);
});

test('flagging a difficulty also counts the item as worked; clearing it does not undo that', () => {
  const def = defFor('algebra');
  let store = emptyStore();
  store = setItemDifficulty(store, def, 5, 'hard');
  assert.deepEqual(setProgressFor(store, def).answered, [5]);
  assert.equal(setProgressFor(store, def).difficulty[5], 'hard');

  store = setItemDifficulty(store, def, 5, null);
  assert.equal(setProgressFor(store, def).difficulty[5], undefined);
  assert.deepEqual(setProgressFor(store, def).answered, [5]);

  assert.equal(computeTopicStats('algebra', store).difficulties.hard, 0);
});

test('recommended per day divides what is left by the days left', () => {
  const now = new Date(2026, 11, 1); // 1 Dec 2026, local
  const def = defFor('algebra');
  let store = emptyStore();
  store = setTopicDeadline(store, 'algebra', '2026-12-11', now); // 10 days
  store = toggleAnswered(store, def, 1); // one of N done

  const stats = computeTopicStats('algebra', store, now);
  assert.equal(stats.daysLeft, 10);
  assert.equal(stats.remaining, stats.totalItems - 1);
  assert.equal(stats.perDay, Math.ceil(stats.remaining / 10));
});

test('an overdue topic asks for everything today rather than dividing by zero', () => {
  const now = new Date(2026, 11, 20);
  let store = emptyStore();
  store = setItemCount(store, defFor('algebra'), 20);
  store = setTopicDeadline(store, 'algebra', '2026-12-10', new Date(2026, 11, 1));

  const stats = computeTopicStats('algebra', store, now);
  assert.equal(stats.isOverdue, true);
  assert.equal(stats.perDay, stats.remaining);
});

test('pace is measured from the day the deadline was set', () => {
  const start = new Date(2026, 11, 1);
  const now = new Date(2026, 11, 6); // five of ten days gone
  const def = defFor('algebra');
  let store = emptyStore();
  store = setItemCount(store, def, 20);
  store = setTopicDeadline(store, 'algebra', '2026-12-11', start);

  const fresh = computeTopicStats('algebra', store, now);
  assert.equal(fresh.expectedByNow, Math.round(fresh.totalItems * 0.5));
  assert.equal(fresh.paceDelta, -fresh.expectedByNow); // nothing done yet

  // Every set has to be worked, not just the first: a topic is only finished
  // when all of its problem sets are.
  for (const d of setsForTopic('algebra')) {
    store = setItemCount(store, d, 20);
    for (let i = 1; i <= 20; i += 1) store = toggleAnswered(store, d, i);
  }
  const done = computeTopicStats('algebra', store, now);
  assert.equal(done.answered, done.totalItems);
  assert.equal(done.paceDelta, done.totalItems - done.expectedByNow!);
  assert.equal(done.isComplete, true);
  assert.equal(done.perDay, 0);
});

test('clearing a deadline removes the plan and its start date', () => {
  let store = emptyStore();
  store = setTopicDeadline(store, 'algebra', '2026-12-11', new Date(2026, 11, 1));
  store = setTopicDeadline(store, 'algebra', null);
  assert.equal(store.topicDeadlines.algebra, undefined);
  assert.equal(store.topicStartedAt.algebra, undefined);
  assert.equal(computeTopicStats('algebra', store).perDay, null);
});

test('daysUntil is inclusive of the deadline day and negative once passed', () => {
  const now = new Date(2026, 11, 1);
  assert.equal(daysUntil('2026-12-01', now), 0);
  assert.equal(daysUntil('2026-12-11', now), 10);
  assert.equal(daysUntil('2026-11-30', now), -1);
  assert.equal(daysUntil(undefined, now), null);
});

test('a set card reports its own count, share and difficulty split', () => {
  const def = defFor('algebra');
  let store = emptyStore();
  for (let i = 1; i <= 5; i += 1) store = toggleAnswered(store, def, i);
  store = setItemDifficulty(store, def, 1, 'hard');
  store = setItemDifficulty(store, def, 2, 'easy');

  const stats = computeSetStats(def, store);
  assert.equal(stats.total, def.defaultItems);
  assert.equal(stats.answered, 5);
  assert.equal(stats.remaining, def.defaultItems - 5);
  assert.equal(stats.percent, Math.round((5 / def.defaultItems) * 100));
  assert.equal(stats.difficulties.hard, 1);
  assert.equal(stats.difficulties.easy, 1);
  assert.equal(stats.difficulties.medium, 0);
});

test('overall totals sum the areas and count completed topics', () => {
  const store = emptyStore();
  const overall = computeOverall(store);
  const byHand = REVIEW_TOPICS.reduce(
    (n, t) => n + setsForTopic(t.id).reduce((m, d) => m + d.defaultItems, 0),
    0
  );
  assert.equal(overall.totalItems, byHand);
  assert.equal(overall.answered, 0);
  assert.equal(overall.topicsComplete, 0);
  assert.equal(overall.topicsTotal, REVIEW_TOPICS.length);
});

test('the board exam date is stored, replaced and cleared', () => {
  const now = new Date(2026, 11, 2);
  let store = emptyStore();
  assert.equal(store.examDate, undefined);

  store = setExamDate(store, '2027-04-12');
  assert.equal(store.examDate, '2027-04-12');
  assert.equal(daysUntil(store.examDate, now), 131);

  store = setExamDate(store, '2027-04-19');
  assert.equal(store.examDate, '2027-04-19');

  store = setExamDate(store, null);
  assert.equal(store.examDate, undefined);
  // Clearing the date must not disturb the rest of the ledger.
  assert.equal(store.topicDeadlines.algebra, undefined);
});

test('notes are kept per area and per set, and a cleared note stops existing', () => {
  let store = emptyStore();
  store = setAreaNote(store, 'MSTC', 'Weak on surveying.');
  store = setSetNote(store, 'algebra-intro', 'Redo the odd items.');

  assert.equal(store.areaNotes?.MSTC, 'Weak on surveying.');
  assert.equal(store.setNotes?.['algebra-intro'], 'Redo the odd items.');
  // Notes live on their own keys, not on the item ledger.
  assert.deepEqual(store.sets, {});

  store = setAreaNote(store, 'MSTC', '   ');
  assert.equal(store.areaNotes?.MSTC, undefined);
  assert.equal(store.setNotes?.['algebra-intro'], 'Redo the odd items.');
});

/*
 * Curriculum: the administrator keeps the written tables, a reviewee starts
 * from one placeholder topic per area and builds their own list from there.
 */

test('a fresh reviewee gets one Topic per area, each with one Probset', () => {
  const curriculum = resolveCurriculum(emptyStore(), false);
  assert.equal(curriculum.topics.length, REVIEW_AREAS.length);
  for (const area of REVIEW_AREAS) {
    const topics = topicsForArea(area.id, curriculum.topics);
    assert.equal(topics.length, 1);
    assert.equal(topics[0].name, 'Topic');
    const sets = setsForTopic(topics[0].id, curriculum.sets);
    assert.equal(sets.length, 1);
    assert.equal(sets[0].label, 'Probset');
    // Nothing is assumed about the handout's size.
    assert.equal(sets[0].defaultItems, 0);
  }
});

test('the administrator keeps the written names until they edit them', () => {
  const curriculum = resolveCurriculum(emptyStore(), true);
  assert.equal(curriculum.topics.length, REVIEW_TOPICS.length);
  assert.equal(curriculum.sets.length, PROBLEM_SETS.length);
  assert.equal(curriculum.topics.find((t) => t.id === 'algebra')?.name, 'Algebra');
});

test('renaming one topic leaves the rest alone, and an empty name is ignored', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const other = curriculum.topics.find((t) => t.id !== 'ut-mstc')?.name;

  store = renameTopic(store, curriculum, 'ut-mstc', '  Algebra  ');
  curriculum = resolveCurriculum(store, false);
  assert.equal(curriculum.topics.find((t) => t.id === 'ut-mstc')?.name, 'Algebra');
  assert.equal(curriculum.topics.find((t) => t.id !== 'ut-mstc')?.name, other);

  const untouched = store;
  store = renameTopic(store, curriculum, 'ut-mstc', '   ');
  assert.equal(store, untouched);
});

test('a set can be renamed without touching its topic', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const set = setsForTopic('ut-hpge', curriculum.sets)[0];

  store = renameSet(store, curriculum, set.id, 'Fluid drills');
  curriculum = resolveCurriculum(store, false);
  assert.equal(setsForTopic('ut-hpge', curriculum.sets)[0].label, 'Fluid drills');
  assert.equal(curriculum.topics.find((t) => t.id === 'ut-hpge')?.name, 'Topic');
});

test('a topic can be added to one area, with a unique id and no items assumed', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);

  const first = addTopic(store, curriculum, 'PSAD');
  store = first.store;
  curriculum = resolveCurriculum(store, false);
  assert.equal(first.topic.name, 'Topic');
  assert.equal(first.topic.area, 'PSAD');
  assert.equal(topicsForArea('PSAD', curriculum.topics).length, 2);
  assert.equal(topicsForArea('MSTC', curriculum.topics).length, 1);

  const second = addTopic(store, curriculum, 'PSAD');
  store = second.store;
  curriculum = resolveCurriculum(store, false);
  assert.notEqual(first.topic.id, second.topic.id);
  assert.equal(topicsForArea('PSAD', curriculum.topics).length, 3);
  // Appended, not inserted at the top.
  assert.equal(topicsForArea('PSAD', curriculum.topics).at(-1)?.id, second.topic.id);
});

test('a set can be added to a topic and starts at zero items', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const topicId = 'ut-mstc';

  const added = addSet(store, curriculum, topicId);
  store = added.store;
  curriculum = resolveCurriculum(store, false);
  assert.equal(added.set.defaultItems, 0);
  assert.equal(added.set.label, 'Probset');
  assert.equal(setsForTopic(topicId, curriculum.sets).length, 2);
  assert.equal(setsForTopic(topicId, curriculum.sets).at(-1)?.id, added.set.id);
  assert.equal(setsForTopic('ut-hpge', curriculum.sets).length, 1);
});

test('topics reorder inside their area and refuse to cross areas', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const added = addTopic(store, curriculum, 'MSTC');
  store = added.store;
  curriculum = resolveCurriculum(store, false);

  const order = topicsForArea('MSTC', curriculum.topics).map((t) => t.id);
  store = moveTopic(store, curriculum, added.topic.id, order[0]);
  curriculum = resolveCurriculum(store, false);
  assert.deepEqual(
    topicsForArea('MSTC', curriculum.topics).map((t) => t.id),
    [added.topic.id, order[0]]
  );

  const before = store;
  store = moveTopic(store, curriculum, added.topic.id, 'ut-hpge');
  assert.equal(store, before);
});

test('sets reorder inside their topic and refuse to cross topics', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const added = addSet(store, curriculum, 'ut-mstc');
  store = added.store;
  curriculum = resolveCurriculum(store, false);

  const order = setsForTopic('ut-mstc', curriculum.sets).map((s) => s.id);
  store = moveSet(store, curriculum, added.set.id, order[0]);
  curriculum = resolveCurriculum(store, false);
  assert.deepEqual(
    setsForTopic('ut-mstc', curriculum.sets).map((s) => s.id),
    [added.set.id, order[0]]
  );

  const otherSet = setsForTopic('ut-hpge', curriculum.sets)[0].id;
  const before = store;
  store = moveSet(store, curriculum, added.set.id, otherSet);
  assert.equal(store, before);
});

test('a set with no items entered yet reports zero, not a divide-by-zero', () => {
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  const set = setsForTopic('ut-mstc', curriculum.sets)[0];

  let stats = computeTopicStats('ut-mstc', store, undefined, curriculum.sets);
  assert.equal(stats.totalItems, 0);
  assert.equal(stats.answered, 0);
  assert.equal(stats.percent, 0);
  assert.equal(stats.isComplete, false);

  store = setItemCount(store, set, 12);
  stats = computeTopicStats('ut-mstc', store, undefined, curriculum.sets);
  assert.equal(stats.totalItems, 12);

  store = setItemCount(store, set, 0);
  stats = computeTopicStats('ut-mstc', store, undefined, curriculum.sets);
  assert.equal(stats.totalItems, 0);
});

test('a reviewee who already has progress keeps the taxonomy their ticks point at', () => {
  let store = emptyStore();
  store = toggleAnswered(store, PROBLEM_SETS[0], 1);
  const curriculum = resolveCurriculum(store, false);
  assert.equal(curriculum.topics.length, REVIEW_TOPICS.length);
  assert.equal(curriculum.topics.find((t) => t.id === 'algebra')?.name, 'Algebra');
});

test('total per day adds the suggested pace across the whole custom curriculum', () => {
  const now = new Date(2026, 11, 2);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const topicIds = curriculum.topics.map((t) => t.id);

  store = setItemCount(store, setsForTopic('ut-mstc', curriculum.sets)[0], 10);
  store = setItemCount(store, setsForTopic('ut-hpge', curriculum.sets)[0], 20);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-04', now);
  store = setTopicDeadline(store, 'ut-hpge', '2026-12-04', now);

  const overall = computeOverall(store, topicIds, now, curriculum.sets);
  assert.equal(overall.topicsTotal, 3);
  // Two days left: 10/2 + 20/2, and the third topic has no deadline.
  assert.equal(overall.dueToday, 15);
});

test('dailySolved logs net solved items per area per day across ticks, unticks, and clear', () => {
  const now = new Date(2026, 11, 2);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];

  store = setItemCount(store, mstcSet, 10, now);
  store = toggleAnswered(store, mstcSet, 1, now);
  store = toggleAnswered(store, mstcSet, 2, now);
  store = setItemDifficulty(store, mstcSet, 3, 'hard', now);
  assert.equal(store.dailySolved?.['2026-12-02']?.MSTC, 3);

  store = toggleAnswered(store, mstcSet, 2, now);
  assert.equal(store.dailySolved?.['2026-12-02']?.MSTC, 2);
});

test('solvedOn totals the day net solves and can be narrowed to areas', () => {
  const now = new Date(2026, 11, 3);
  const store = {
    ...emptyStore(),
    dailySolved: { '2026-12-03': { MSTC: 4, HPGE: 3 }, '2026-12-02': { PSAD: 9 } },
  };

  assert.equal(solvedOn(store, now), 7);
  assert.equal(solvedOn(store, now, ['HPGE']), 3);
  assert.equal(solvedOn(store, now, ['PSAD']), 0);
  // A day with no log is zero, not yesterday's number.
  assert.equal(solvedOn(store, new Date(2026, 11, 4)), 0);
});

test('deleteTopic removes the topic, its sets, notes, and deadlines without resurrecting on reload', () => {
  const memory = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
      clear: () => memory.clear(),
    },
  });

  try {
    const now = new Date(2026, 11, 3);
    let store = emptyStore();
    let curriculum = resolveCurriculum(store, false);
    const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
    store = setItemCount(store, mstcSet, 10, now);
    store = toggleAnswered(store, mstcSet, 1, now);
    store = setSetNote(store, mstcSet.id, 'Keep track of trig identities');
    store = setTopicDeadline(store, 'ut-mstc', '2026-12-10', now);

    store = deleteTopic(store, curriculum, 'ut-mstc');
    curriculum = resolveCurriculum(store, false);
    assert.equal(curriculum.topics.some((t) => t.id === 'ut-mstc'), false);
    assert.equal(curriculum.sets.some((s) => s.id === mstcSet.id), false);
    assert.equal(store.sets[mstcSet.id], undefined);
    assert.equal(store.setNotes?.[mstcSet.id], undefined);
    assert.equal(store.topicDeadlines['ut-mstc'], undefined);
    assert.equal(store.topicStartedAt['ut-mstc'], undefined);
    // Daily solved history stays preserved for analytics continuity
    assert.equal(store.dailySolved?.['2026-12-03']?.MSTC, 1);

    // Deleting every remaining topic persists cleanly across reload
    for (const remainingTopic of [...curriculum.topics]) {
      store = deleteTopic(store, resolveCurriculum(store, false), remainingTopic.id);
    }
    saveProgress('delete-test-user', store);
    const reloaded = loadProgress('delete-test-user');
    assert.deepEqual(resolveCurriculum(reloaded, false).topics, []);
    assert.deepEqual(resolveCurriculum(reloaded, false).sets, []);
  } finally {
    if (prevStorage !== undefined) {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prevStorage });
    }
  }
});

test('leftToday counts unanswered items remaining for today per topic and overall', () => {
  const now = new Date(2026, 11, 3);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const hpgeSet = setsForTopic('ut-hpge', curriculum.sets)[0];
  const topicIds = curriculum.topics.map((t) => t.id);

  // 58 items with 8 days left => 8/day target, 8 left today (not 58)
  store = setItemCount(store, mstcSet, 58, now);
  store = setItemCount(store, hpgeSet, 20, now); // no deadline set on HPGE
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-11', now);

  let topicStats = computeTopicStats('ut-mstc', store, now, curriculum.sets);
  assert.equal(topicStats.todayTarget, 8);
  assert.equal(topicStats.leftToday, 8);
  assert.equal(topicStats.remaining, 58);

  // Solve 3 items today in MSTC => still 8/day target, 5 left for today
  store = toggleAnswered(store, mstcSet, 1, now);
  store = toggleAnswered(store, mstcSet, 2, now);
  store = toggleAnswered(store, mstcSet, 3, now);
  topicStats = computeTopicStats('ut-mstc', store, now, curriculum.sets);
  assert.equal(topicStats.todayTarget, 8);
  assert.equal(topicStats.leftToday, 5);
  assert.equal(topicStats.remaining, 55);

  // Solving an un-deadlined topic does not subtract from MSTC's 5 left today
  store = toggleAnswered(store, hpgeSet, 1, now);
  store = toggleAnswered(store, hpgeSet, 2, now);
  let overall = computeOverall(store, topicIds, now, curriculum.sets);
  assert.equal(overall.todayTarget, 8);
  assert.equal(overall.leftToday, 5);

  // Unticking 1 item solved today raises leftToday back to 6
  store = toggleAnswered(store, mstcSet, 3, now);
  topicStats = computeTopicStats('ut-mstc', store, now, curriculum.sets);
  assert.equal(topicStats.leftToday, 6);

  // Solving remaining 6 items clears today's target (0 left)
  for (let i = 3; i <= 8; i += 1) {
    store = toggleAnswered(store, mstcSet, i, now);
  }
  topicStats = computeTopicStats('ut-mstc', store, now, curriculum.sets);
  assert.equal(topicStats.leftToday, 0);
  overall = computeOverall(store, topicIds, now, curriculum.sets);
  assert.equal(overall.leftToday, 0);
});

test('leftToday stays accurate when dailySolved has legacy or deleted-topic counts from today', () => {
  const now = new Date(2026, 11, 3);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const hpgeSet = setsForTopic('ut-hpge', curriculum.sets)[0];
  const topicIds = curriculum.topics.map((t) => t.id);

  // Two planned topics needing 8 + 5 = 13 items today, none solved in those topics yet
  store = setItemCount(store, mstcSet, 58, now);
  store = setItemCount(store, hpgeSet, 25, now);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-11', now);
  store = setTopicDeadline(store, 'ut-hpge', '2026-12-08', now);

  // Simulate legacy solves recorded only in dailySolved earlier today (before dailySolvedByTopic)
  store = {
    ...store,
    dailySolved: { '2026-12-03': { MSTC: 80, HPGE: 12 } },
  };

  const overall = computeOverall(store, topicIds, now, curriculum.sets);
  assert.equal(overall.todayTarget, 13);
  assert.equal(overall.leftToday, 13);
});

test('unanswered items from yesterday increase todayTarget today so topic still finishes on deadline', () => {
  const yesterday = new Date(2026, 11, 2);
  const today = new Date(2026, 11, 3);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const topicIds = curriculum.topics.map((t) => t.id);

  // 40 items set on Dec 2 due Dec 6 (4 days left on Dec 2 => 10/day).
  // Answer only 4 on Dec 2 (leaving 6 scheduled items unanswered from yesterday).
  store = setItemCount(store, mstcSet, 40, yesterday);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-06', yesterday);
  for (let i = 1; i <= 4; i += 1) {
    store = toggleAnswered(store, mstcSet, i, yesterday);
  }

  // On Dec 3, 36 items remain with 3 days left -> pace bumps up cleanly to 12/day (not stuck at 10)
  let todayStats = computeTopicStats('ut-mstc', store, today, curriculum.sets);
  assert.equal(todayStats.daysLeft, 3);
  assert.equal(todayStats.todayTarget, 12);
  assert.equal(todayStats.leftToday, 12);
  assert.equal(computeOverall(store, topicIds, today, curriculum.sets).leftToday, 12);

  // Answering all 12 items today brings leftToday down to 0 ("finished for the day") while 24 remain
  for (let i = 5; i <= 16; i += 1) {
    store = toggleAnswered(store, mstcSet, i, today);
  }
  todayStats = computeTopicStats('ut-mstc', store, today, curriculum.sets);
  assert.equal(todayStats.leftToday, 0);
  assert.equal(todayStats.remaining, 24);
  assert.equal(computeOverall(store, topicIds, today, curriculum.sets).leftToday, 0);
});

test('fresh reviewee keeps seed curriculum after setting deadlines, item counts, or examDate', () => {
  const now = new Date(2026, 11, 4);
  let store = emptyStore();
  let curriculum = resolveCurriculum(store, false);
  assert.equal(curriculum.topics[0]?.id, 'ut-mstc');

  store = setExamDate(store, '2026-12-20');
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-07', now);
  const seedSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  store = setItemCount(store, seedSet, 16, now);
  store = toggleAnswered(store, seedSet, 1, now);

  curriculum = resolveCurriculum(store, false);
  assert.equal(curriculum.topics[0]?.id, 'ut-mstc');
  assert.equal(curriculum.sets[0]?.id, 'us-mstc');
  assert.equal(computeTopicStats('ut-mstc', store, now, curriculum.sets).deadline, '2026-12-07');
});

test('findFirstUnansweredItem points to the next open item or null when empty/complete', () => {
  assert.equal(findFirstUnansweredItem(0, []), null);
  assert.equal(findFirstUnansweredItem(100, []), 1);
  const firstFifty = Array.from({ length: 50 }, (_, i) => i + 1);
  assert.equal(findFirstUnansweredItem(100, firstFifty), 51);
  assert.equal(findFirstUnansweredItem(50, firstFifty), null);
  assert.equal(
    findFirstUnansweredItem(60, [1, 2, 3, 5, 6]),
    4
  );
});

test('loadSetScrollTop and saveSetScrollTop persist and clear scroll offset per set and owner', () => {
  const memory = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
      clear: () => memory.clear(),
    },
  });

  try {
    assert.equal(loadSetScrollTop('u1', 'us-mstc'), null);
    saveSetScrollTop('u1', 'us-mstc', 1742.4);
    assert.equal(loadSetScrollTop('u1', 'us-mstc'), 1742);
    assert.equal(loadSetScrollTop('u2', 'us-mstc'), null);

    saveSetScrollTop('u1', 'us-mstc', 0);
    assert.equal(loadSetScrollTop('u1', 'us-mstc'), 0);

    saveSetScrollTop('u1', 'us-mstc', null);
    assert.equal(loadSetScrollTop('u1', 'us-mstc'), null);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: prevStorage,
    });
  }
});

test('upsertSetTopicRange labels item ranges cleanly, splits overlaps, merges adjacent same labels, and survives clear/save', () => {
  const memory = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
      clear: () => memory.clear(),
    },
  });

  try {
    let store = emptyStore();
    const def = defFor('algebra');
    store = setItemCount(store, def, 50);

    // Label 1-40 as Matrices (reversing bounds 40..1 swaps cleanly)
    store = upsertSetTopicRange(store, def, 40, 1, 'Matrices');
    assert.equal(nextUnlabeledRangeStart(50, setProgressFor(store, def).topicRanges), 41);

    // Override middle 15-25 as Determinants -> splits Matrices into 1-14 and 26-40
    store = upsertSetTopicRange(store, def, 15, 25, 'Determinants');
    const ranges = setProgressFor(store, def).topicRanges ?? [];
    assert.deepEqual(
      ranges.map((r) => [r.from, r.to, r.topicLabel]),
      [
        [1, 14, 'Matrices'],
        [15, 25, 'Determinants'],
        [26, 40, 'Matrices'],
      ]
    );
    assert.equal(findCoveredTopicForItem(ranges, 14), 'Matrices');
    assert.equal(findCoveredTopicForItem(ranges, 20), 'Determinants');
    assert.equal(findCoveredTopicForItem(ranges, 30), 'Matrices');
    assert.equal(findCoveredTopicForItem(ranges, 45), null);

    // Re-labeling 15-25 back to Matrices merges 1-40 cleanly
    store = upsertSetTopicRange(store, def, 15, 25, 'matrices');
    assert.deepEqual(
      (setProgressFor(store, def).topicRanges ?? []).map((r) => [r.from, r.to]),
      [[1, 40]]
    );

    // Add second label 41-50 and verify collectKnownCoveredTopics + save/load round-trip
    store = upsertSetTopicRange(store, def, 41, 50, 'Logarithms');
    assert.deepEqual(collectKnownCoveredTopics(store), ['Logarithms', 'Matrices']);

    saveProgress('u-ranges', store);
    const reloaded = loadProgress('u-ranges');
    assert.equal(setProgressFor(reloaded, def).topicRanges?.length, 2);

    // clearSetProgress preserves topicRanges while resetting answers/difficulty
    store = toggleAnswered(store, def, 3);
    store = setItemDifficulty(store, def, 3, 'hard');
    store = clearSetProgress(store, def);
    assert.equal(setProgressFor(store, def).answered.length, 0);
    assert.equal(setProgressFor(store, def).topicRanges?.length, 2);

    // Shrinking itemCount clips ranges and drops ones beyond new itemCount
    store = setItemCount(store, def, 30);
    assert.deepEqual(
      (setProgressFor(store, def).topicRanges ?? []).map((r) => [r.from, r.to, r.topicLabel]),
      [[1, 30, 'Matrices']]
    );

    // Removing a range deletes it cleanly
    const rid = setProgressFor(store, def).topicRanges![0].id;
    store = removeSetTopicRange(store, def, rid);
    assert.equal(setProgressFor(store, def).topicRanges, undefined);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: prevStorage,
    });
  }
});

test('custom range targetCount adjusts set/topic totals, daily pace, capping, and unanswered jump', () => {
  const now = new Date(2026, 11, 1);
  let store = emptyStore();
  const curriculum = resolveCurriculum(store, false);
  const mstcSet = setsForTopic('ut-mstc', curriculum.sets)[0];
  const topicIds = curriculum.topics.map((t) => t.id);

  // 50 items over 10 days => initially 5/day
  store = setItemCount(store, mstcSet, 50, now);
  store = setTopicDeadline(store, 'ut-mstc', '2026-12-11', now);
  assert.equal(computeTopicStats('ut-mstc', store, now, curriculum.sets).perDay, 5);
  assert.equal(computeTopicStats('ut-mstc', store, now, curriculum.sets).todayTarget, 5);

  // Set custom targets: 10 of 30 in Matrices, 10 of 20 in Vectors -> effective total = 20, pace drops to 2/day
  store = upsertSetTopicRange(store, mstcSet, 1, 30, 'Matrices', 10);
  store = upsertSetTopicRange(store, mstcSet, 31, 50, 'Vectors', 10);

  let setStats = computeSetStats(mstcSet, store);
  assert.equal(setStats.rawTotal, 50);
  assert.equal(setStats.total, 20);
  assert.equal(setStats.remaining, 20);
  assert.equal(setStats.hasCustomTargets, true);

  let topicStats = computeTopicStats('ut-mstc', store, now, curriculum.sets);
  assert.equal(topicStats.totalItems, 20);
  assert.equal(topicStats.rawTotalItems, 50);
  assert.equal(topicStats.perDay, 2);
  assert.equal(topicStats.todayTarget, 2);
  assert.equal(topicStats.leftToday, 2);
  assert.equal(computeOverall(store, topicIds, now, curriculum.sets).todayTarget, 2);

  // Editing range target inline adjusts daily recommendation cleanly
  const matricesRange = setProgressFor(store, mstcSet).topicRanges![0];
  store = setTopicRangeTarget(store, mstcSet, matricesRange.id, 20);
  assert.equal(computeTopicStats('ut-mstc', store, now, curriculum.sets).totalItems, 30);
  assert.equal(computeTopicStats('ut-mstc', store, now, curriculum.sets).perDay, 3);

  // Reset back to 10 for Matrices, then solve 12 items inside Matrices (1..12)
  store = setTopicRangeTarget(store, mstcSet, matricesRange.id, 10);
  for (let i = 1; i <= 12; i += 1) {
    store = toggleAnswered(store, mstcSet, i, now);
  }

  // Matrices reached its 10-item quota (extra 2 do NOT reduce Vectors's 10 remaining items)
  setStats = computeSetStats(mstcSet, store);
  assert.equal(setStats.answered, 10);
  assert.equal(setStats.rawAnswered, 12);
  assert.equal(setStats.remaining, 10);
  assert.equal(setStats.percent, 50);

  const curSet = setProgressFor(store, mstcSet);
  const rp0 = computeRangeProgress(curSet, curSet.topicRanges![0]);
  assert.equal(rp0.isComplete, true);
  assert.equal(rp0.target, 10);
  assert.equal(rp0.answered, 12);

  // findFirstUnansweredItem skips satisfied Matrices (1..30) and points straight to item 31 (Vectors)
  assert.equal(findFirstUnansweredItem(curSet.itemCount, curSet.answered, curSet.topicRanges), 31);

  // Marking all done records only the remaining effective delta (+10 -> 20 total solved today), not +38
  store = markAllSetAnswered(store, mstcSet, now);
  topicStats = computeTopicStats('ut-mstc', store, now, curriculum.sets);
  assert.equal(topicStats.isComplete, true);
  assert.equal(topicStats.remaining, 0);
  assert.equal(topicStats.solvedToday, 20);
  assert.equal(topicStats.leftToday, 0);
});

test('dailySolvedBySet and excludedTrendSetIds persist across save/load and clean up on topic deletion', () => {
  const prevStorage = (globalThis as { localStorage?: unknown }).localStorage;
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
      clear: () => memory.clear(),
    },
  });

  try {
    const day1 = new Date(2026, 11, 5, 10, 0, 0);
    let store = emptyStore();
    let curriculum = resolveCurriculum(store, false);
    const set1 = setsForTopic('ut-mstc', curriculum.sets)[0];
    const addedSet = addSet(store, curriculum, 'ut-mstc');
    store = addedSet.store;
    const set2 = addedSet.set;
    curriculum = resolveCurriculum(store, false);

    store = setItemCount(store, set1, 40, day1);
    store = setItemCount(store, set2, 10, day1);
    store = markAllSetAnswered(store, set1, day1);
    store = toggleAnswered(store, set2, 1, day1);
    store = toggleAnswered(store, set2, 2, day1);

    assert.equal(store.dailySolvedBySet?.['2026-12-05']?.[set1.id], 40);
    assert.equal(store.dailySolvedBySet?.['2026-12-05']?.[set2.id], 2);

    assert.equal(isProbsetExcludedFromTrend(store, set1.id), false);
    store = toggleProbsetTrendExcluded(store, set1.id);
    assert.equal(isProbsetExcludedFromTrend(store, set1.id), true);

    saveProgress('u-trend-excl', store);
    const reloaded = loadProgress('u-trend-excl');
    assert.equal(isProbsetExcludedFromTrend(reloaded, set1.id), true);
    assert.equal(reloaded.dailySolvedBySet?.['2026-12-05']?.[set1.id], 40);

    // Re-including drops the excludedTrendSetIds key cleanly
    const reincluded = setProbsetTrendExcluded(reloaded, set1.id, false);
    assert.equal(isProbsetExcludedFromTrend(reincluded, set1.id), false);
    assert.equal(reincluded.excludedTrendSetIds, undefined);

    // Deleting the parent topic removes its excluded set IDs
    const deleted = deleteTopic(toggleProbsetTrendExcluded(reloaded, set2.id), curriculum, 'ut-mstc');
    assert.equal(isProbsetExcludedFromTrend(deleted, set1.id), false);
    assert.equal(isProbsetExcludedFromTrend(deleted, set2.id), false);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: prevStorage,
    });
  }
});

test('deleteSet removes only the target probset, cleans its records, and keeps sibling sets and topic intact', () => {
  const prevStorage = (globalThis as { localStorage?: unknown }).localStorage;
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
      clear: () => memory.clear(),
    },
  });

  try {
    const day1 = new Date(2026, 11, 6, 9, 30, 0);
    let store = emptyStore();
    let curriculum = resolveCurriculum(store, false);
    const firstSet = setsForTopic('ut-mstc', curriculum.sets)[0];
    const added = addSet(store, curriculum, 'ut-mstc');
    store = added.store;
    const secondSet = added.set;
    curriculum = resolveCurriculum(store, false);

    store = setItemCount(store, firstSet, 20, day1);
    store = setItemCount(store, secondSet, 15, day1);
    store = toggleAnswered(store, firstSet, 1, day1);
    store = toggleAnswered(store, secondSet, 1, day1);
    store = setSetNote(store, secondSet.id, 'Pre-solved handout');
    store = toggleProbsetTrendExcluded(store, secondSet.id);

    // Unknown ID should return identical store
    assert.equal(deleteSet(store, curriculum, 'missing-set-id'), store);

    const afterDelete = deleteSet(store, curriculum, secondSet.id);
    const nextCurriculum = resolveCurriculum(afterDelete, false);

    // Parent topic & sibling set stay intact
    assert.equal(nextCurriculum.topics.some((t) => t.id === 'ut-mstc'), true);
    assert.equal(nextCurriculum.sets.some((s) => s.id === firstSet.id), true);
    assert.equal(nextCurriculum.sets.some((s) => s.id === secondSet.id), false);

    // Deleted set progress, note, trend exclusion, and daily per-set entry are removed
    assert.equal(secondSet.id in afterDelete.sets, false);
    assert.equal(secondSet.id in (afterDelete.setNotes ?? {}), false);
    assert.equal(isProbsetExcludedFromTrend(afterDelete, secondSet.id), false);
    assert.equal(afterDelete.dailySolvedBySet?.['2026-12-06']?.[secondSet.id], undefined);
    // Sibling daily log stays
    assert.equal(afterDelete.dailySolvedBySet?.['2026-12-06']?.[firstSet.id], 1);

    // Persists across save/load
    saveProgress('u-delete-set', afterDelete);
    const reloaded = loadProgress('u-delete-set');
    const reloadedCurriculum = resolveCurriculum(reloaded, false);
    assert.equal(reloadedCurriculum.sets.some((s) => s.id === secondSet.id), false);
    assert.equal(reloadedCurriculum.sets.some((s) => s.id === firstSet.id), true);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: prevStorage,
    });
  }
});
