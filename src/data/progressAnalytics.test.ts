import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROGRESS_FEATURE_ID,
  summariseProgressCheckerUsage,
} from './progressAnalytics';

test('summariseProgressCheckerUsage filters to progress feature and aggregates who and how many used it', () => {
  const nowMs = Date.parse('2026-12-05T10:00:00.000Z');
  const interactions = [
    {
      id: 'i1',
      userId: 'u1',
      userEmail: 'ana@example.com',
      userDisplayName: 'Ana Reyes',
      featureId: PROGRESS_FEATURE_ID,
      durationSeconds: 120,
      startTime: '2026-12-04T08:00:00.000Z',
      endTime: '2026-12-04T08:02:00.000Z',
    },
    {
      id: 'i2',
      userId: 'u1-alt',
      userEmail: 'ANA@example.com',
      userDisplayName: 'Ana Reyes',
      featureId: PROGRESS_FEATURE_ID,
      durationSeconds: 180,
      startTime: '2026-12-05T09:50:00.000Z',
      endTime: '2026-12-05T09:53:00.000Z',
    },
    {
      id: 'i3',
      userId: 'u2',
      userEmail: 'ben@example.com',
      userDisplayName: 'Ben Cruz',
      featureId: PROGRESS_FEATURE_ID,
      durationSeconds: 60,
      startTime: '2026-12-05T09:00:00.000Z',
      endTime: '2026-12-05T09:01:00.000Z',
    },
    {
      id: 'i4',
      userId: 'u3',
      userEmail: 'cara@example.com',
      userDisplayName: 'Cara Lim',
      featureId: 'live',
      durationSeconds: 500,
      startTime: '2026-12-05T09:40:00.000Z',
      endTime: '2026-12-05T09:48:00.000Z',
    },
  ];

  const presences = [
    {
      userId: 'u2',
      email: 'ben@example.com',
      displayName: 'Ben Cruz',
      isOnline: true,
      currentTab: 'progress',
      lastSeenAt: '2026-12-05T09:59:30.000Z',
    },
  ];

  const summary = summariseProgressCheckerUsage(interactions, presences, [], { nowMs });
  assert.equal(summary.uniqueUsers, 2);
  assert.equal(summary.totalVisits, 3);
  assert.equal(summary.totalDurationSeconds, 360);
  assert.equal(summary.avgDurationSeconds, 120);
  assert.equal(summary.activeInSectionNow, 1);

  // Live user in Progress Checker sorts first even though Ana used it slightly later in interaction log
  assert.equal(summary.users[0].email, 'ben@example.com');
  assert.equal(summary.users[0].isInProgressNow, true);
  assert.equal(summary.users[0].visits, 1);

  assert.equal(summary.users[1].email.toLowerCase(), 'ana@example.com');
  assert.equal(summary.users[1].visits, 2);
  assert.equal(summary.users[1].totalDurationSeconds, 300);
  assert.equal(summary.users[1].avgDurationSeconds, 150);
  assert.equal(summary.users[1].firstUsedAt, '2026-12-04T08:00:00.000Z');
  assert.equal(summary.users[1].lastUsedAt, '2026-12-05T09:53:00.000Z');
});

test('summariseProgressCheckerUsage respects exclusions and includes active presence even before interaction flush', () => {
  const nowMs = Date.parse('2026-12-05T10:00:00.000Z');
  const presences = [
    {
      userId: 'u4',
      email: 'dan@example.com',
      displayName: 'Dan Santos',
      isOnline: true,
      currentTab: 'progress',
      lastSeenAt: '2026-12-05T09:59:50.000Z',
    },
    {
      userId: 'admin-1',
      email: 'admin@example.com',
      displayName: 'Admin',
      isOnline: true,
      currentTab: 'progress',
      lastSeenAt: '2026-12-05T09:59:55.000Z',
    },
  ];

  const summary = summariseProgressCheckerUsage([], presences, [], {
    nowMs,
    isEmailExcluded: (email) => email?.toLowerCase() === 'admin@example.com',
  });

  assert.equal(summary.uniqueUsers, 1);
  assert.equal(summary.activeInSectionNow, 1);
  assert.equal(summary.users[0].displayName, 'Dan Santos');
  assert.equal(summary.users[0].isInProgressNow, true);
  assert.equal(summary.users[0].visits, 0);
});
