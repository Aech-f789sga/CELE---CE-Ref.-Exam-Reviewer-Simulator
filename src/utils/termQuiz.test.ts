import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TermItem } from '../services/formulaCards';
import {
  buildTermMcqOptions,
  filterTermPool,
  getTermFilterEmptyMessage,
  getTermStatus,
  optionKey,
  pruneFilteredQueue,
} from './termQuiz';

const makeItems = (): TermItem[] => [
  { i: 0, t: 'Dolphin', d: 'Marine pile cluster', cat: 'ports', sec: 'Mooring', near: [1, 2, 3, 4] },
  { i: 1, t: 'Dolphins', d: 'Plural twin of dolphin', cat: 'ports', sec: 'Mooring', near: [0, 2, 3] },
  { i: 2, t: 'Flow Net', d: 'Orthogonal equipotential and flow lines', cat: 'ports', sec: 'Seepage', near: [3, 4] },
  { i: 3, t: 'Flow Nets', d: 'Plural twin of flow net', cat: 'ports', sec: 'Seepage', near: [2, 4] },
  { i: 4, t: 'Breakwater', d: 'Coastal wave barrier', cat: 'ports', sec: 'Harbor', near: [5] },
  { i: 5, t: 'Jetty', d: 'Channel training structure', cat: 'ports', sec: 'Harbor', near: [4] },
  { i: 6, t: 'Atterberg Limits', d: 'Moisture bounds for fine soil', cat: 'geotech', sec: 'Soil', near: [0] },
];

describe('termQuiz helpers adapted from ce-cards.vercel.app', () => {
  it('optionKey normalizes plural and singular twins identically', () => {
    assert.equal(optionKey('Dolphin'), optionKey('Dolphins'));
    assert.equal(optionKey('Flow Net'), optionKey('Flow Nets'));
    assert.equal(optionKey('Stresses'), optionKey('Stress'));
    assert.equal(optionKey('Eddies'), optionKey('Eddy'));
    assert.notEqual(optionKey('Glass'), optionKey('Glas'));
  });

  it('buildTermMcqOptions never pairs plural twins and prefers same-category fallbacks', () => {
    const items = makeItems();
    for (let run = 0; run < 20; run += 1) {
      const opts = buildTermMcqOptions(items, 0);
      assert.equal(opts.length, 4);
      assert.ok(opts.includes('Dolphin'));
      assert.ok(!opts.includes('Dolphins'), 'Should exclude plural twin "Dolphins"');
      const keys = opts.map(optionKey);
      assert.equal(new Set(keys).size, 4, 'All 4 options should have unique canonical keys');
      // Same category ('ports') has 4 distinct keys: Dolphin, Flow Net(s), Breakwater, Jetty
      assert.ok(!opts.includes('Atterberg Limits'), 'Should draw fallback from same category before other decks');
    }
  });

  it('filters term pool by All / Unseen / Review / Known', () => {
    const items = makeItems();
    const known = new Set<number>([0, 6]);
    const review = new Set<number>([2]);

    assert.equal(getTermStatus(0, known, review), 'known');
    assert.equal(getTermStatus(2, known, review), 'review');
    assert.equal(getTermStatus(4, known, review), 'unseen');

    assert.deepEqual(filterTermPool(items, 'all', 'all', known, review), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(filterTermPool(items, 'all', 'known', known, review), [0, 6]);
    assert.deepEqual(filterTermPool(items, 'all', 'review', known, review), [2]);
    assert.deepEqual(filterTermPool(items, 'all', 'unseen', known, review), [1, 3, 4, 5]);
    assert.deepEqual(filterTermPool(items, 'ports', 'known', known, review), [0]);
  });

  it('prunes answered or re-classified terms from filtered queues until empty', () => {
    const known = new Set<number>([0]);
    const review = new Set<number>([2, 4]);

    // Clearing card 2 out of review -> only card 4 remains
    known.add(2);
    review.delete(2);
    const step1 = pruneFilteredQueue([2, 4], 0, 'review', known, review, true);
    assert.deepEqual(step1, { queue: [4], pos: 0 });

    // Clearing card 4 out of review -> queue drains cleanly to empty
    known.add(4);
    review.delete(4);
    const step2 = pruneFilteredQueue(step1.queue, step1.pos, 'review', known, review, true);
    assert.deepEqual(step2, { queue: [], pos: 0 });
    assert.match(getTermFilterEmptyMessage('review'), /Nothing left in the review pile/i);
  });
});
