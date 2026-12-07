import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFeatureLabel,
  mergeFeatureInteractions,
  sortProfileHistory,
  sortRoomHistory,
  summariseMultiplayer,
  type MultiplayerProfileRow,
  type MultiplayerRoomRow,
  type MultiplayerVisitRow,
} from './multiplayerStats';

const NOW = new Date(2026, 11, 3, 12, 0, 0).getTime();
const iso = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000).toISOString();

function room(overrides: Partial<MultiplayerRoomRow> = {}): MultiplayerRoomRow {
  return {
    code: 'ABCD',
    hostId: 'host-1',
    mode: 'versus',
    phase: 'lobby',
    kind: 'drill',
    visibility: 'private',
    createdAt: iso(30),
    ...overrides,
  };
}

test('visits count the live tab only, and people once', () => {
  const interactions: MultiplayerVisitRow[] = [
    { userId: 'u1', featureId: 'live', durationSeconds: 600 },
    { userId: 'u1', featureId: 'live', durationSeconds: 300 },
    { userId: 'u2', featureId: 'live', durationSeconds: 60 },
    { userId: 'u3', featureId: 'flashcards', durationSeconds: 900 },
    { userId: 'u4', featureId: 'progress', durationSeconds: 120 },
  ];

  const stats = summariseMultiplayer([], [], interactions, NOW);
  assert.equal(stats.visitedUsers, 2);
  assert.equal(stats.visits, 3);
  assert.equal(stats.timeSeconds, 960);
});

test('awakening needs the blessing, not just a build', () => {
  const profiles: MultiplayerProfileRow[] = [
    { uid: 'a', hasSelectedBuild: true, hasReceivedBlessing: true },
    { uid: 'b', hasSelectedBuild: true, hasReceivedBlessing: true },
    { uid: 'c', hasSelectedBuild: true },
    { uid: 'd' },
  ];

  const stats = summariseMultiplayer([], profiles, [], NOW);
  assert.equal(stats.profiles, 4);
  assert.equal(stats.built, 3);
  assert.equal(stats.awakened, 2);
});

test('a match is a room that started, and finishing is not the same as starting', () => {
  const rooms: MultiplayerRoomRow[] = [
    // Started, still running.
    room({ code: 'A1', phase: 'live', startedAt: iso(10) }),
    // Started and finished, 20 minutes long.
    room({ code: 'A2', phase: 'finished', startedAt: iso(50), finishedAt: iso(30) }),
    // Opened but never started: a lobby, not a match. Fresh enough to join.
    room({ code: 'A3', phase: 'lobby', createdAt: iso(5) }),
    // Host walked away from the lobby long ago.
    room({ code: 'A4', phase: 'lobby', createdAt: iso(60 * 24) }),
  ];

  const stats = summariseMultiplayer(rooms, [], [], NOW);
  assert.equal(stats.rooms, 4);
  assert.equal(stats.matchesMade, 2);
  assert.equal(stats.matchesFinished, 1);
  assert.equal(stats.matchesLive, 1);
  // Only the fresh lobby counts; the day-old one is an abandoned tab.
  assert.equal(stats.lobbiesOpen, 1);
  assert.equal(stats.avgMatchSeconds, 1200);
  assert.equal(stats.hosts, 1);
});

test('mode and paper breakdowns add up to the totals', () => {
  const rooms: MultiplayerRoomRow[] = [
    room({ code: 'V1', mode: 'versus', kind: 'drill', startedAt: iso(5) }),
    room({ code: 'V2', mode: 'versus', kind: 'paper' }),
    room({ code: 'C1', mode: 'coop', kind: 'paper', startedAt: iso(90), finishedAt: iso(80) }),
    room({ code: 'G1', mode: 'arena', kind: 'terms', startedAt: iso(120), finishedAt: iso(110) }),
  ];

  const stats = summariseMultiplayer(rooms, [], [], NOW);

  assert.deepEqual(
    stats.byMode.map((r) => [r.mode, r.rooms, r.started, r.finished]),
    [
      ['versus', 2, 1, 0],
      ['coop', 1, 1, 1],
      ['arena', 1, 1, 1],
    ]
  );
  assert.deepEqual(
    stats.byKind.map((r) => [r.kind, r.rooms, r.started]),
    [
      ['drill', 1, 1],
      ['paper', 2, 1],
      ['terms', 1, 1],
    ]
  );
  assert.equal(
    stats.byMode.reduce((sum, r) => sum + r.started, 0),
    stats.matchesMade
  );
  assert.equal(
    stats.byKind.reduce((sum, r) => sum + r.rooms, 0),
    stats.rooms
  );
});

test('an empty platform reports zeroes rather than nulls', () => {
  const stats = summariseMultiplayer([], [], [], NOW);
  assert.equal(stats.visitedUsers, 0);
  assert.equal(stats.matchesMade, 0);
  assert.equal(stats.avgMatchSeconds, null);
  assert.equal(stats.byMode.length, 3);
  assert.equal(stats.byKind.length, 3);
});

test('sortRoomHistory orders newest rooms first', () => {
  const sorted = sortRoomHistory([
    room({ code: 'OLD1', createdAt: iso(120) }),
    room({ code: 'NEW1', createdAt: iso(2) }),
    room({ code: 'MID1', createdAt: iso(30) }),
  ]);
  assert.deepEqual(sorted.map((r) => r.code), ['NEW1', 'MID1', 'OLD1']);
});

test('sortProfileHistory ranks awakened profiles first, then newest update', () => {
  const sorted = sortProfileHistory([
    { uid: 'u1', hasSelectedBuild: true, hasReceivedBlessing: false, updatedAt: iso(1) },
    { uid: 'u2', hasSelectedBuild: true, hasReceivedBlessing: true, updatedAt: iso(15) },
    { uid: 'u3', hasSelectedBuild: true, hasReceivedBlessing: true, updatedAt: iso(5) },
    { uid: 'u4', hasSelectedBuild: false, hasReceivedBlessing: false, updatedAt: iso(2) },
  ]);
  assert.deepEqual(sorted.map((p) => p.uid), ['u3', 'u2', 'u1', 'u4']);
});

test('formatFeatureLabel returns human-readable names for tracked tabs', () => {
  assert.equal(formatFeatureLabel('live'), 'Multiplayer & Guild Arena');
  assert.equal(formatFeatureLabel('setup'), 'Exam Simulator');
  assert.equal(formatFeatureLabel('exam_MSTC'), 'Sitting: MSTC');
});

test('summariseMultiplayer deduplicates multiple UIDs belonging to the same email', () => {
  const interactions: MultiplayerVisitRow[] = [
    { id: 'v1', userId: 'local_juan', userEmail: 'Juan@Example.com', featureId: 'live', durationSeconds: 120 },
    { id: 'v2', userId: 'google_juan', userEmail: 'juan@example.com', featureId: 'live', durationSeconds: 180 },
    { id: 'v3', userId: 'u_maria', userEmail: 'maria@example.com', featureId: 'live', durationSeconds: 60 },
  ];

  const stats = summariseMultiplayer([], [], interactions, NOW);
  assert.equal(stats.visitedUsers, 2);
  assert.equal(stats.visits, 3);
  assert.equal(stats.timeSeconds, 360);
});

test('mergeFeatureInteractions deduplicates overlapping global and live streams without losing older visits or duration', () => {
  const recentGlobal: MultiplayerVisitRow[] = [
    { id: 'v_new', userId: 'u2', userEmail: 'b@example.com', featureId: 'live', durationSeconds: 90, endTime: iso(1) },
    { id: 'other1', userId: 'u9', featureId: 'setup', durationSeconds: 400, endTime: iso(0) },
  ];
  const allLiveScoped: MultiplayerVisitRow[] = [
    { id: 'v_old', userId: 'u1', userEmail: 'a@example.com', featureId: 'live', durationSeconds: 200, endTime: iso(500) },
    // Older snapshot of v_new with shorter duration
    { id: 'v_new', userId: 'u2', userEmail: 'b@example.com', featureId: 'live', durationSeconds: 10, endTime: iso(2) },
  ];

  const merged = mergeFeatureInteractions(recentGlobal, allLiveScoped);
  const stats = summariseMultiplayer([], [], merged, NOW);
  assert.equal(stats.visitedUsers, 2);
  assert.equal(stats.visits, 2);
  assert.equal(stats.timeSeconds, 290);
});

