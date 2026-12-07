/**
 * Multiplayer numbers for the administrator's activity panel.
 *
 * The rest of the panel describes single-player features: how many people
 * opened Formula Cards, how long they stayed. Multiplayer is a funnel rather
 * than a page view — someone has to arrive, then awaken a fighter, then
 * actually get a match going — so it gets its own three-stage summary instead
 * of one row in the popularity table.
 *
 * The three stages are deliberately not the same denominator:
 *
 *   visited ... examinees with a logged `live` interaction, i.e. they opened
 *               the section. Read from `featureInteractions`, which the tracker
 *               already writes on every tab change.
 *   awakened .. adventurer profiles that finished the Guild Arena onboarding
 *               (`hasReceivedBlessing`), read from `rpgProfiles`. A profile
 *               with a role and species but no blessing is "started", not
 *               "awakened", and is reported separately.
 *   matches ... rooms whose `startedAt` is set. A room that was opened and
 *               abandoned never became a match; it is a lobby, and stale ones
 *               are dropped so an abandoned tab does not look like interest.
 *
 * Everything here is pure: the panel does one Firestore read of rooms and one
 * of profiles, and this turns them into numbers without touching the network.
 */
import {
  isRoomStale,
  roomTitle,
  type RoomConfig,
  type RoomMode,
  type RoomPhase,
  type RoomVisibility,
} from './liveRoom';

/** The tab id the activity tracker logs while the Multiplayer section is open. */
export const LIVE_FEATURE_ID = 'live';

const MODES: RoomMode[] = ['versus', 'coop', 'arena'];
const KINDS: RoomConfig['kind'][] = ['drill', 'paper', 'terms'];

/** The slice of a `liveRooms` document this summary and history table need. */
export interface MultiplayerRoomRow {
  code: string;
  hostId: string;
  hostName?: string;
  mode: RoomMode;
  phase: RoomPhase;
  kind: RoomConfig['kind'];
  visibility: RoomVisibility;
  questionCount?: number;
  title?: string;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}

/** The slice of an `rpgProfiles` document this summary and history table need. */
export interface MultiplayerProfileRow {
  uid: string;
  displayName?: string;
  speciesId?: string;
  roleId?: string;
  rankTier?: string;
  combatPower?: number;
  wins?: number;
  losses?: number;
  updatedAt?: string;
  hasSelectedBuild?: boolean;
  hasReceivedBlessing?: boolean;
}

const FEATURE_LABELS: Record<string, string> = {
  setup: 'Exam Simulator',
  live: 'Multiplayer & Guild Arena',
  flashcards: 'Formula Cards & Quizzes',
  progress: 'Progress Checker',
  performance: 'Performance Review',
  leaderboard: 'Examinee Leaderboard',
  announcements: 'Official Announcements',
  scratchpad: 'Scratchpad Hub',
  admin: 'Admin Panel',
  theme_customizer: 'Theme Customizer',
  contact_admin: 'Message Admin & Support',
  exam_results: 'Exam Results',
  exam_by_topics: 'By Topics Drill',
};

export function formatFeatureLabel(featureId: string): string {
  if (!featureId) return 'Unknown Feature';
  if (FEATURE_LABELS[featureId]) return FEATURE_LABELS[featureId];
  if (featureId.startsWith('exam_')) {
    return `Sitting: ${featureId.slice('exam_'.length).toUpperCase()}`;
  }
  return featureId
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function sortRoomHistory(rooms: MultiplayerRoomRow[]): MultiplayerRoomRow[] {
  return [...rooms].sort((a, b) => {
    const aMs = Date.parse(a.createdAt || '') || 0;
    const bMs = Date.parse(b.createdAt || '') || 0;
    return bMs - aMs;
  });
}

export function sortProfileHistory(profiles: MultiplayerProfileRow[]): MultiplayerProfileRow[] {
  return [...profiles].sort((a, b) => {
    const aStage = a.hasReceivedBlessing ? 2 : a.hasSelectedBuild ? 1 : 0;
    const bStage = b.hasReceivedBlessing ? 2 : b.hasSelectedBuild ? 1 : 0;
    if (bStage !== aStage) return bStage - aStage;
    const aMs = Date.parse(a.updatedAt || '') || 0;
    const bMs = Date.parse(b.updatedAt || '') || 0;
    return bMs - aMs;
  });
}

/** Re-export roomTitle helper for constructing fallback room titles in analytics rows. */
export { roomTitle };

/** The slice of a `featureInteractions` document this summary needs. */
export interface MultiplayerVisitRow {
  id?: string;
  userId: string;
  userEmail?: string;
  featureId: string;
  durationSeconds: number;
  endTime?: string;
}

/**
 * Merges feature interaction lists by document `id` without double-counting,
 * preferring whichever copy recorded the longer active duration or later endTime.
 */
export function mergeFeatureInteractions<
  T extends { id?: string; durationSeconds?: number; endTime?: string }
>(...lists: ReadonlyArray<ReadonlyArray<T>>): T[] {
  const byId = new Map<string, T>();
  const unkeyed: T[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (!item) continue;
      if (!item.id) {
        unkeyed.push(item);
        continue;
      }
      const prev = byId.get(item.id);
      if (!prev) {
        byId.set(item.id, item);
        continue;
      }
      const prevDur = Number(prev.durationSeconds) || 0;
      const nextDur = Number(item.durationSeconds) || 0;
      const prevEnd = Date.parse(prev.endTime || '') || 0;
      const nextEnd = Date.parse(item.endTime || '') || 0;
      if (nextDur > prevDur || (nextDur === prevDur && nextEnd > prevEnd)) {
        byId.set(item.id, item);
      }
    }
  }
  return [...byId.values(), ...unkeyed];
}

export interface MultiplayerModeRow {
  mode: RoomMode;
  rooms: number;
  started: number;
  finished: number;
}

export interface MultiplayerKindRow {
  kind: RoomConfig['kind'];
  rooms: number;
  started: number;
}

export interface MultiplayerStats {
  /** Distinct examinees who opened the section. */
  visitedUsers: number;
  /** Times the section was opened, however briefly. */
  visits: number;
  /** Time spent inside it, summed over those visits. */
  timeSeconds: number;
  /** Adventurer profiles that exist at all. */
  profiles: number;
  /** Picked a role and species. */
  built: number;
  /** Touched the Holy Orb — the Guild Arena's own idea of "awakened". */
  awakened: number;
  /** Rooms ever opened, including ones nobody played. */
  rooms: number;
  /** Distinct hosts — how many people actually ran something. */
  hosts: number;
  /** Rooms that reached `startedAt`: a real match. */
  matchesMade: number;
  /** Of those, the ones that reached the results screen. */
  matchesFinished: number;
  /** Currently mid-match. */
  matchesLive: number;
  /** Lobbies still open and fresh enough to join. */
  lobbiesOpen: number;
  /** Mean wall-clock length of finished matches, in seconds. */
  avgMatchSeconds: number | null;
  byMode: MultiplayerModeRow[];
  byKind: MultiplayerKindRow[];
}

export function summariseMultiplayer(
  rooms: MultiplayerRoomRow[],
  profiles: MultiplayerProfileRow[],
  interactions: MultiplayerVisitRow[],
  now: number = Date.now()
): MultiplayerStats {
  const visitors = new Set<string>();
  let visits = 0;
  let timeSeconds = 0;

  for (const interaction of interactions) {
    if (interaction.featureId !== LIVE_FEATURE_ID) continue;
    const emailKey = (interaction.userEmail || '').trim().toLowerCase();
    const visitorKey = emailKey || interaction.userId;
    if (visitorKey) visitors.add(visitorKey);
    visits += 1;
    const seconds = Number(interaction.durationSeconds);
    if (Number.isFinite(seconds) && seconds > 0) timeSeconds += seconds;
  }

  let built = 0;
  let awakened = 0;
  for (const profile of profiles) {
    if (profile.hasSelectedBuild) built += 1;
    if (profile.hasReceivedBlessing) awakened += 1;
  }

  const hosts = new Set<string>();
  const byMode: MultiplayerModeRow[] = MODES.map((mode) => ({
    mode,
    rooms: 0,
    started: 0,
    finished: 0,
  }));
  const byKind: MultiplayerKindRow[] = KINDS.map((kind) => ({ kind, rooms: 0, started: 0 }));

  let matchesMade = 0;
  let matchesFinished = 0;
  let matchesLive = 0;
  let lobbiesOpen = 0;
  let lengthSum = 0;
  let lengthCount = 0;

  for (const room of rooms) {
    if (room.hostId) hosts.add(room.hostId);

    const modeRow = byMode.find((row) => row.mode === room.mode);
    if (modeRow) modeRow.rooms += 1;
    const kindRow = byKind.find((row) => row.kind === room.kind);
    if (kindRow) kindRow.rooms += 1;

    if (!room.startedAt) {
      // A room that never started is a lobby. Stale ones are abandoned tabs and
      // must not be reported as an open match waiting for players.
      if (room.phase === 'lobby' && !isRoomStale(room, now)) lobbiesOpen += 1;
      continue;
    }

    matchesMade += 1;
    if (modeRow) modeRow.started += 1;
    if (kindRow) kindRow.started += 1;
    if (room.phase === 'live') matchesLive += 1;

    if (!room.finishedAt) continue;
    matchesFinished += 1;
    if (modeRow) modeRow.finished += 1;
    const startedMs = Date.parse(room.startedAt);
    const finishedMs = Date.parse(room.finishedAt);
    if (!Number.isNaN(startedMs) && !Number.isNaN(finishedMs) && finishedMs > startedMs) {
      lengthSum += finishedMs - startedMs;
      lengthCount += 1;
    }
  }

  return {
    visitedUsers: visitors.size,
    visits,
    timeSeconds,
    profiles: profiles.length,
    built,
    awakened,
    rooms: rooms.length,
    hosts: hosts.size,
    matchesMade,
    matchesFinished,
    matchesLive,
    lobbiesOpen,
    avgMatchSeconds: lengthCount > 0 ? Math.round(lengthSum / lengthCount / 1000) : null,
    byMode,
    byKind,
  };
}
