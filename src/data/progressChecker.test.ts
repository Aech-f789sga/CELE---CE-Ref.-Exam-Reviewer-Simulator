import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROBLEM_SETS,
  REVIEW_TOPICS,
  computeOverall,
  computeSetStats,
  computeTopicStats,
  daysUntil,
  emptyStore,
  setAreaNote,
  setExamDate,
  setSetNote,
  setItemCount,
  setItemDifficulty,
  setProgressFor,
  setTopicDeadline,
  setsForTopic,
  toggleAnswered,
} from './progressChecker';

const defFor = (topicId: string) => setsForTopic(topicId)[0];

test('taxonomy covers every topic and area from the handout', () => {
  assert.equal(REVIEW_TOPICS.length, 20);
  for (const topic of REVIEW_TOPICS) {
    assert.ok(setsForTopic(topic.id).length > 0, `topic ${topic.id} has no problem set`);
  }
  assert.equal(PROBLEM_SETS.filter((s) => s.code).length, 11);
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
  store = setTopicDeadline(store, 'algebra', '2026-12-11', start);

  const fresh = computeTopicStats('algebra', store, now);
  assert.equal(fresh.expectedByNow, Math.round(fresh.totalItems * 0.5));
  assert.equal(fresh.paceDelta, -fresh.expectedByNow); // nothing done yet

  // Every set has to be worked, not just the first: a topic is only finished
  // when all of its problem sets are.
  for (const d of setsForTopic('algebra')) {
    for (let i = 1; i <= d.defaultItems; i += 1) store = toggleAnswered(store, d, i);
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
