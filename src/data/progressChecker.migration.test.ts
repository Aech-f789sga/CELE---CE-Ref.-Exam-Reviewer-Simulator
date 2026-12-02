import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProgress, saveProgress, setItemCount, setsForTopic } from './progressChecker';

/* A private localStorage so this migration test cannot see or alter a real
   browser profile. Node's test runner gives each file its own process. */
const memory = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
    clear: () => memory.clear(),
  },
});

test('a ledger saved with twenty-item sets loads as zero-item sets, once', () => {
  const owner = 'migration-test-admin';
  const def = setsForTopic('algebra')[0];
  memory.set(
    `ce_progress_checker_v1_${owner}`,
    JSON.stringify({
      version: 1,
      sets: {
        [def.id]: { itemCount: 20, answered: [1, 2], difficulty: { 1: 'hard' } },
      },
      topicDeadlines: { algebra: '2026-12-20' },
      topicStartedAt: { algebra: '2026-12-02' },
      areaNotes: { MSTC: 'keep me' },
    })
  );

  const migrated = loadProgress(owner);
  assert.equal(migrated.sets[def.id].itemCount, 0);
  assert.equal(migrated.itemCountsZeroed, true);
  // Only the number changed.
  assert.deepEqual(migrated.sets[def.id].answered, [1, 2]);
  assert.equal(migrated.sets[def.id].difficulty[1], 'hard');
  assert.equal(migrated.topicDeadlines.algebra, '2026-12-20');
  assert.equal(migrated.areaNotes?.MSTC, 'keep me');

  // Once the marker is saved, a count the user chooses is not reset again.
  const chosen = setItemCount(migrated, def, 12);
  saveProgress(owner, chosen);
  assert.equal(loadProgress(owner).sets[def.id].itemCount, 12);
});
