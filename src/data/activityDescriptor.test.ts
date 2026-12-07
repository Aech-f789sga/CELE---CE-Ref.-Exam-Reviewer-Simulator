import test from 'node:test';
import assert from 'node:assert/strict';
import { describeUserActivity, resolvePresenceFeatureDisplay } from './activityDescriptor';

test('describes a Gillesania board sitting with book, month, year, mode, and item count', () => {
  const desc = describeUserActivity({
    currentTab: 'setup',
    isExamRunning: true,
    isExamFinished: false,
    isTopicDrillExam: false,
    questionCount: 75,
    examDetails: {
      subject: 'MSTC',
      year: 2024,
      month: 'April',
      source: 'Gillesania',
      examMode: 'interactive',
    },
  });

  assert.equal(desc.featureId, 'exam_MSTC');
  assert.equal(desc.featureLabel, 'Sitting: MSTC');
  assert.equal(desc.presenceTitle, 'Sitting: MSTC — Gillesania (Apr 2024)');
  assert.equal(desc.detailText, 'Book: Gillesania · April 2024 · Interactive Study · 75 items');
});

test('describes a Besavilla board sitting with Solved Problems mode', () => {
  const desc = describeUserActivity({
    currentTab: 'setup',
    isExamRunning: true,
    isExamFinished: false,
    isTopicDrillExam: false,
    questionCount: 30,
    examDetails: {
      subject: 'PSAD',
      year: 2026,
      month: 'March',
      source: 'Besavilla',
      examMode: 'interactive',
    },
  });

  assert.equal(desc.featureId, 'exam_PSAD');
  assert.equal(desc.presenceTitle, 'Sitting: PSAD — Besavilla (Mar 2026)');
  assert.equal(desc.detailText, 'Book: Besavilla · March 2026 · Solved Problems · 30 items');
});

test('distinguishes By Topics drills from MSTC sittings and lists chosen topics', () => {
  const desc = describeUserActivity({
    currentTab: 'setup',
    isExamRunning: true,
    isExamFinished: false,
    isTopicDrillExam: true,
    topicIds: ['bm-algebra', 'bm-trig', 'bm-algebra'],
    questionCount: 25,
    examDetails: {
      subject: 'MSTC',
      year: 2024,
      month: 'April',
      source: 'Gillesania',
      examMode: 'interactive',
    },
  });

  assert.equal(desc.featureId, 'exam_by_topics');
  assert.equal(desc.featureLabel, 'By Topics Drill');
  assert.equal(desc.presenceTitle, 'By Topics: Algebra, Trigonometry');
  assert.match(desc.detailText ?? '', /Basic Mathematics/);
  assert.match(desc.detailText ?? '', /Algebra, Trigonometry/);
  assert.match(desc.detailText ?? '', /25 items/);
});

test('describes Progress Checker with open probset detail', () => {
  const desc = describeUserActivity({
    currentTab: 'progress',
    isExamRunning: false,
    isExamFinished: false,
    isTopicDrillExam: false,
    subFeatureDetail: 'Probset: "Hibbeler Ch. 2" (PSAD · Statics · 12/40)',
  });

  assert.equal(desc.featureId, 'progress');
  assert.equal(desc.presenceTitle, 'Progress Checker');
  assert.equal(desc.detailText, 'Probset: "Hibbeler Ch. 2" (PSAD · Statics · 12/40)');
});

test('describes Exam Portal when By Topics picker modal is open vs browsing a paper', () => {
  const modalOpen = describeUserActivity({
    currentTab: 'setup',
    isExamRunning: false,
    isExamFinished: false,
    isTopicDrillExam: false,
    isTopicModalOpen: true,
    examDetails: {
      subject: 'MSTC',
      year: 2024,
      month: 'April',
      source: 'Gillesania',
    },
  });
  assert.equal(modalOpen.presenceTitle, 'Exam Portal — By Topics Picker');

  const browsing = describeUserActivity({
    currentTab: 'setup',
    isExamRunning: false,
    isExamFinished: false,
    isTopicDrillExam: false,
    isTopicModalOpen: false,
    examDetails: {
      subject: 'HPGE',
      year: 2023,
      month: 'November',
      source: 'Gillesania',
    },
  });
  assert.equal(browsing.presenceTitle, 'Exam Simulator');
  assert.equal(browsing.detailText, 'Selected: Gillesania · HPGE November 2023');
});

test('resolvePresenceFeatureDisplay enriches legacy Sitting: MSTC records when examDetails exist', () => {
  const withDetails = resolvePresenceFeatureDisplay({
    currentFeature: 'Sitting: MSTC',
    examDetails: { subject: 'MSTC', year: 2024, month: 'April' },
  });
  assert.equal(withDetails.title, 'Sitting: MSTC (Apr 2024)');
  assert.equal(withDetails.detail, 'April 2024');

  const rawLegacy = resolvePresenceFeatureDisplay({
    currentFeature: 'exam_PSAD',
    examDetails: { subject: 'PSAD', year: 2024, month: 'April' },
  });
  assert.equal(rawLegacy.title, 'Sitting: PSAD (Apr 2024)');
  assert.equal(rawLegacy.detail, 'April 2024');

  const withoutDetails = resolvePresenceFeatureDisplay({
    currentFeature: 'Sitting: MSTC',
  });
  assert.equal(withoutDetails.title, 'Sitting: MSTC');
  assert.match(withoutDetails.detail ?? '', /recorded before book\/year details/);
});
