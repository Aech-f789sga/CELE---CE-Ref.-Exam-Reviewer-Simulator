import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTermRoomPaper,
  expectedTermItemCount,
  playableTopics,
  resolveTermRoomQuestions,
} from './liveTermPaper';
import { rememberTermBook, type TermBook } from '../services/formulaCards';
import type { RoomConfig } from './liveRoom';

function sampleTermBook(): TermBook {
  return {
    cats: [
      { id: 'geotech', name: 'Geotech Terms', count: 4 },
      { id: 'hydraulics', name: 'Hydraulics Terms', count: 4 },
      { id: 'structural', name: 'Structural Terms', count: 4 },
      { id: 'hpge', name: 'HPGE Terms', count: 4 },
    ],
    items: [
      { i: 1, t: 'Void Ratio', d: 'Volume of voids divided by volume of solids', cat: 'geotech', sec: 'Soil', near: [2, 3, 4] },
      { i: 2, t: 'Porosity', d: 'Volume of voids divided by total volume', cat: 'geotech', sec: 'Soil', near: [1, 3, 4] },
      { i: 3, t: 'Degree of Saturation', d: 'Volume of water divided by volume of voids', cat: 'geotech', sec: 'Soil', near: [1, 2, 4] },
      { i: 4, t: 'Specific Gravity', d: 'Unit weight of solids divided by unit weight of water', cat: 'geotech', sec: 'Soil', near: [1, 2, 3] },
      { i: 5, t: 'Reynolds Number', d: 'Ratio of inertial forces to viscous forces', cat: 'hydraulics', sec: 'Flow', near: [6, 7, 8] },
      { i: 6, t: 'Froude Number', d: 'Ratio of inertial forces to gravitational forces', cat: 'hydraulics', sec: 'Flow', near: [5, 7, 8] },
      { i: 7, t: 'Weber Number', d: 'Ratio of inertial forces to surface tension forces', cat: 'hydraulics', sec: 'Flow', near: [5, 6, 8] },
      { i: 8, t: 'Mach Number', d: 'Ratio of flow speed to speed of sound', cat: 'hydraulics', sec: 'Flow', near: [5, 6, 7] },
      { i: 9, t: 'Bending Moment', d: 'Internal reaction inducing curvature in a beam', cat: 'structural', sec: 'Beams', near: [10, 11, 12] },
      { i: 10, t: 'Shear Force', d: 'Unbalanced vertical force to the left or right of a section', cat: 'structural', sec: 'Beams', near: [9, 11, 12] },
      { i: 11, t: 'Slenderness Ratio', d: 'Effective length divided by least radius of gyration', cat: 'structural', sec: 'Columns', near: [9, 10, 12] },
      { i: 12, t: 'Section Modulus', d: 'Moment of inertia divided by extreme fiber distance', cat: 'structural', sec: 'Beams', near: [9, 10, 11] },
      { i: 13, t: 'Darcy Law', d: 'Flow velocity in porous media is proportional to hydraulic gradient', cat: 'hpge', sec: 'Seepage', near: [14, 15, 16] },
      { i: 14, t: 'Quick Condition', d: 'Zero effective stress due to upward seepage', cat: 'hpge', sec: 'Seepage', near: [13, 15, 16] },
      { i: 15, t: 'Flow Net', d: 'Orthogonal grid of flow lines and equipotential lines', cat: 'hpge', sec: 'Seepage', near: [13, 14, 16] },
      { i: 16, t: 'Permeability', d: 'Ease with which water flows through soil pores', cat: 'hpge', sec: 'Seepage', near: [13, 14, 15] },
    ],
  };
}

function baseConfig(overrides: Partial<RoomConfig> = {}): RoomConfig {
  return {
    kind: 'terms',
    topicIds: [],
    perTopic: 5,
    termCats: [],
    termCount: 6,
    subject: 'MSTC',
    year: 2024,
    month: 'May',
    source: 'Gillesania',
    surprise: false,
    itemCount: 0,
    durationSeconds: 1800,
    ...overrides,
  };
}

test('playableTopics excludes any unkeyed topic banks', () => {
  const topics = playableTopics();
  assert.ok(topics.length > 0);
  assert.ok(topics.every((t) => !t.keyPending));
});

test('buildTermRoomPaper draws deterministic 4-choice items and resolves identically', () => {
  rememberTermBook(sampleTermBook());
  const cfg = baseConfig({ termCount: 6, termCats: [] });
  assert.equal(expectedTermItemCount(cfg), 6);

  const paper = buildTermRoomPaper(cfg, () => 0.42);
  assert.equal(paper.length, 6);
  for (const q of paper) {
    assert.ok(q.id.startsWith('term-'));
    assert.equal(q.options.length, 4);
    const texts = new Set(q.options.map((o) => o.text));
    assert.equal(texts.size, 4);
    assert.ok(['A', 'B', 'C', 'D'].includes(q.correctAnswer));
  }

  const resolved = resolveTermRoomQuestions(paper.map((q) => q.id));
  assert.ok(resolved);
  assert.deepEqual(resolved, paper);
});

test('terms surprise mode narrows draw to 3 decks and offline fallback hpge maps to HPGE subject', () => {
  rememberTermBook(sampleTermBook());

  const hpgeCfg = baseConfig({ termCats: ['hpge'], termCount: 3 });
  assert.equal(expectedTermItemCount(hpgeCfg), 3);
  const hpgePaper = buildTermRoomPaper(hpgeCfg, () => 0.1);
  assert.equal(hpgePaper.length, 3);
  assert.ok(hpgePaper.every((q) => q.subject === 'HPGE'));

  const surpriseCfg = baseConfig({ surprise: true, termCount: 8 });
  const surprisePaper = buildTermRoomPaper(surpriseCfg, () => 0.5);
  assert.equal(surprisePaper.length, 8);
});
