import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countLockedTopicsInSubject,
  filterUnlockedTopics,
  isTopicLockedForUser,
  normalizeLockedTopicIds,
  setSubjectTopicsLockInList,
  toggleTopicLockInList,
} from './topicLocks';
import { TOPICS } from './topicBanks';

test('normalizeLockedTopicIds deduplicates, drops unknown IDs, and keeps canonical order', () => {
  const result = normalizeLockedTopicIds([
    'cal-diff',
    'unknown-topic-id',
    'bm-algebra',
    'cal-diff',
    42,
    '',
  ]);
  assert.deepEqual(result, ['bm-algebra', 'cal-diff']);
});

test('toggleTopicLockInList toggles or sets individual topic locks cleanly', () => {
  const step1 = toggleTopicLockInList([], 'bm-algebra');
  assert.deepEqual(step1, ['bm-algebra']);

  const step2 = toggleTopicLockInList(step1, 'rcd-load', true);
  assert.deepEqual(step2, ['bm-algebra', 'rcd-load']);

  const step3 = toggleTopicLockInList(step2, 'bm-algebra');
  assert.deepEqual(step3, ['rcd-load']);

  // Unknown topic IDs are ignored
  assert.deepEqual(toggleTopicLockInList(step3, 'not-real', true), ['rcd-load']);
});

test('setSubjectTopicsLockInList locks and unlocks all topics in a subject', () => {
  const lockedBasic = setSubjectTopicsLockInList([], 'BasicMath', true);
  assert.deepEqual(lockedBasic, ['bm-algebra', 'bm-trig', 'bm-geometry']);
  assert.equal(countLockedTopicsInSubject(lockedBasic, 'BasicMath'), 3);

  const plusRcd = setSubjectTopicsLockInList(lockedBasic, 'Rcd', true);
  assert.equal(countLockedTopicsInSubject(plusRcd, 'Rcd'), 6);

  const unlockedBasic = setSubjectTopicsLockInList(plusRcd, 'BasicMath', false);
  assert.equal(countLockedTopicsInSubject(unlockedBasic, 'BasicMath'), 0);
  assert.equal(countLockedTopicsInSubject(unlockedBasic, 'Rcd'), 6);
});

test('isTopicLockedForUser and filterUnlockedTopics exempt admins while enforcing for examinees', () => {
  const locked = ['bm-algebra', 'cal-diff'];
  assert.equal(isTopicLockedForUser('bm-algebra', locked, false), true);
  assert.equal(isTopicLockedForUser('bm-trig', locked, false), false);
  assert.equal(isTopicLockedForUser('bm-algebra', locked, true), false);

  const examineeVisible = filterUnlockedTopics(TOPICS, locked, false);
  assert.equal(examineeVisible.length, TOPICS.length - 2);
  assert.equal(examineeVisible.some((t) => t.id === 'bm-algebra'), false);

  const adminVisible = filterUnlockedTopics(TOPICS, locked, true);
  assert.equal(adminVisible.length, TOPICS.length);
});
