import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAliasUidCandidates,
  buildSafeCloudBackupPayload,
  isMeaningfulProgressStore,
  mergeCardsActivity,
  mergeDrillResults,
  mergeExamAttempts,
  mergeProgressStores,
  parseLegacyFormulaMarks,
  PHOTO_LOCAL_ONLY_PLACEHOLDER,
} from './recordRecovery';
import type { ProgressStore } from '../data/progressChecker';
import type { CardsActivity } from './cardsStorage';

describe('recordRecovery', () => {
  it('builds deduplicated alias UID candidates from email and stale UIDs', () => {
    const aliases = buildAliasUidCandidates('realFirebaseUid1234567890', 'Marisol@Gmail.com', [
      'user-uid-marisol',
    ]);
    assert.ok(aliases.includes('realFirebaseUid1234567890'));
    assert.ok(aliases.includes('local_marisol@gmail.com'));
    assert.ok(aliases.includes('local_marisol_gmail_com'));
    assert.ok(aliases.includes('manual_marisol_gmail_com'));
    assert.ok(aliases.includes('user-uid-marisol'));
    assert.equal(new Set(aliases).size, aliases.length);
  });

  it('parses legacy formula card marks and engineering status map without losing marks', () => {
    const marks = parseLegacyFormulaMarks(
      JSON.stringify({ 'fc-mstc-1': 'known', 'fc-hpge-4': 'review', bad: 'nope' }),
      JSON.stringify({ 'fc-psad-2': 'learning', 'fc-mstc-1': 'learning' })
    );
    assert.deepEqual(marks, {
      'fc-mstc-1': 'known',
      'fc-hpge-4': 'review',
      'fc-psad-2': 'review',
    });
  });

  it('merges CardsActivity non-destructively so neither legacy nor new marks are lost', () => {
    const primary: Partial<CardsActivity> = {
      activeTab: 'quiz',
      marks: { 'fc-1': 'known' },
      mcqActivity: {
        cat: 'all',
        order: [1, 2, 3],
        pos: 1,
        score: { right: 1, wrong: 0 },
        missed: [],
        updatedAt: '2026-12-07T01:00:00.000Z',
      },
    };
    const legacy: Partial<CardsActivity> = {
      activeTab: 'deck',
      marks: { 'fc-1': 'review', 'fc-2': 'known', 'fc-3': 'review' },
      deckActivity: { cat: 'MSTC', filter: 'review', index: 4, cardId: 'fc-3' },
    };

    const merged = mergeCardsActivity(primary, legacy);
    assert.equal(merged.marks['fc-1'], 'known');
    assert.equal(merged.marks['fc-2'], 'known');
    assert.equal(merged.marks['fc-3'], 'review');
    assert.equal(merged.deckActivity.cardId, 'fc-3');
    assert.equal(merged.mcqActivity?.pos, 1);
  });

  it('merges ProgressStores non-destructively without overwriting existing sets, notes, or daily streaks', () => {
    const local: ProgressStore = {
      version: 1,
      sets: {
        'us-mstc': { itemCount: 20, answered: [1, 2, 5], difficulty: { 5: 'hard' } },
      },
      topicDeadlines: { 'ut-mstc': '2026-12-20' },
      topicStartedAt: { 'ut-mstc': '2026-12-03' },
      areaNotes: {
        MSTC: '<p>Diagram</p><img src="data:image/png;base64,AAA" />',
      },
      dailySolved: { '2026-12-06': { MSTC: 3 } },
      dailySolvedBySet: { '2026-12-06': { 'us-mstc': 3 } },
      dailyRawSolved: { '2026-12-06': 4 },
      exemptedStreakDates: ['2026-12-12'],
      dailyTargets: { '2026-12-06': { all: 8, MSTC: 5, HPGE: 3 } },
      itemCountsZeroed: true,
    };
    const cloud: ProgressStore = {
      version: 1,
      sets: {
        'us-mstc': { itemCount: 30, answered: [2, 3, 4], difficulty: { 3: 'easy' } },
        'us-hpge': { itemCount: 15, answered: [1], difficulty: {} },
      },
      topicDeadlines: { 'ut-hpge': '2026-12-25' },
      topicStartedAt: { 'ut-mstc': '2026-12-01' },
      examDate: '2027-04-20',
      areaNotes: {
        MSTC: `<p>Diagram</p><p><em>${PHOTO_LOCAL_ONLY_PLACEHOLDER}</em></p>`,
        HPGE: '<p>Bernoulli formulas</p>',
      },
      dailySolved: { '2026-12-06': { MSTC: 5 }, '2026-12-05': { HPGE: 2 } },
      dailySolvedBySet: { '2026-12-06': { 'us-mstc': 5 }, '2026-12-05': { 'us-hpge': 2 } },
      dailyRawSolved: { '2026-12-06': 2, '2026-12-05': 2 },
      exemptedStreakDates: ['2026-12-09', '2026-12-12'],
      dailyTargets: {
        '2026-12-06': { all: 12, MSTC: 6, PSAD: 6 },
        '2026-12-05': { all: 10, MSTC: 10 },
      },
      itemCountsZeroed: true,
    };

    const merged = mergeProgressStores(local, cloud);
    assert.equal(merged.sets['us-mstc'].itemCount, 30);
    assert.deepEqual(merged.sets['us-mstc'].answered, [1, 2, 3, 4, 5]);
    assert.equal(merged.sets['us-mstc'].difficulty[5], 'hard');
    assert.equal(merged.sets['us-mstc'].difficulty[3], 'easy');
    assert.ok(merged.sets['us-hpge']);
    assert.equal(merged.topicStartedAt['ut-mstc'], '2026-12-01');
    assert.equal(merged.examDate, '2027-04-20');
    assert.ok(merged.areaNotes?.MSTC?.includes('data:image/png;base64,AAA'));
    assert.equal(merged.areaNotes?.HPGE, '<p>Bernoulli formulas</p>');
    assert.equal(merged.dailySolved?.['2026-12-06']?.MSTC, 5);
    assert.equal(merged.dailySolved?.['2026-12-05']?.HPGE, 2);
    assert.equal(merged.dailySolvedBySet?.['2026-12-06']?.['us-mstc'], 5);
    assert.equal(merged.dailyRawSolved?.['2026-12-06'], 4);
    assert.equal(merged.dailyRawSolved?.['2026-12-05'], 2);
    assert.deepEqual(merged.exemptedStreakDates, ['2026-12-09', '2026-12-12']);
    assert.deepEqual(merged.dailyTargets?.['2026-12-06'], {
      all: 8,
      MSTC: 5,
      HPGE: 3,
      PSAD: 6,
    });
    assert.deepEqual(merged.dailyTargets?.['2026-12-05'], { all: 10, MSTC: 10 });

    assert.equal(
      isMeaningfulProgressStore({
        version: 1,
        sets: {},
        topicDeadlines: {},
        topicStartedAt: {},
        dailySolvedBySet: { '2026-12-12': { 'us-mstc': 1 } },
      }),
      true
    );
    assert.equal(
      isMeaningfulProgressStore({
        version: 1,
        sets: {},
        topicDeadlines: {},
        topicStartedAt: {},
        dailyRawSolved: { '2026-12-12': 1 },
      }),
      true
    );
    assert.equal(
      isMeaningfulProgressStore({
        version: 1,
        sets: {},
        topicDeadlines: {},
        topicStartedAt: {},
        exemptedStreakDates: ['2026-12-12'],
      }),
      true
    );
  });

  it('deduplicates drills and attempts safely', () => {
    const drills = mergeDrillResults(
      [{ id: 'd1', topicId: 'algebra', correct: 4, scorable: 5, seconds: 60, at: '2026-12-02T10:00:00Z' }],
      [
        { id: 'd1', topicId: 'algebra', correct: 4, scorable: 5, seconds: 60, at: '2026-12-02T10:00:00Z' },
        { id: 'd2', topicId: 'trig', correct: 3, scorable: 5, seconds: 80, at: '2026-12-01T10:00:00Z' },
      ]
    );
    assert.equal(drills.length, 2);
    assert.equal(drills[0].id, 'd2');

    const attempts = mergeExamAttempts(
      [
        {
          id: 'att-1',
          attemptIndexInSubject: 1,
          subject: 'MSTC',
          year: 2024,
          month: 'April',
          date: '2026-12-02T12:00:00Z',
          timeSpentSeconds: 300,
          timerMode: 'exam_timer',
          isInteractive: true,
          userAnswers: { q1: 'A' },
          score: 50,
          totalQuestions: 75,
          ratingPercentage: 66.67,
          passedArea: true,
        },
      ],
      [
        {
          id: 'sample-1',
          attemptIndexInSubject: 1,
          subject: 'MSTC',
          year: 2023,
          month: 'November',
          date: '2026-12-01T12:00:00Z',
          timeSpentSeconds: 100,
          timerMode: 'exam_timer',
          isInteractive: false,
          userAnswers: {},
          score: 10,
          totalQuestions: 75,
          ratingPercentage: 13,
          passedArea: false,
        },
      ]
    );
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].id, 'att-1');
  });

  it('strips oversized embedded note images from cloud backup payload while flagging local-only media', () => {
    const hugeBase64 = 'A'.repeat(20_000);
    const payload = buildSafeCloudBackupPayload(
      {
        userId: 'uid_123',
        userEmail: 'Marisol@gmail.com',
        version: 1,
        updatedAt: '2026-12-07T00:00:00Z',
        progressStore: {
          version: 1,
          sets: {},
          topicDeadlines: {},
          topicStartedAt: {},
          areaNotes: {
            MSTC: `<p>Note</p><img src="data:image/png;base64,${hugeBase64}" />`,
          },
        },
      },
      10_000
    );

    assert.equal(payload.mediaOmittedLocalOnly, true);
    assert.ok(payload.progressStore?.areaNotes?.MSTC?.includes(PHOTO_LOCAL_ONLY_PLACEHOLDER));
    assert.ok(!payload.progressStore?.areaNotes?.MSTC?.includes(hugeBase64));
  });
});
