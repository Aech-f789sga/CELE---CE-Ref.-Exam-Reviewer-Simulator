/**
 * Pure analytics aggregation for the Progress Checker module.
 *
 * Reads the existing `featureInteractions`, `userPresence`, and `users`
 * streams from AdminPanel and produces deduplicated per-examinee usage rows
 * plus live section counts without touching the DOM or Firebase SDK directly.
 */

export const PROGRESS_FEATURE_ID = 'progress';

export interface ProgressInteractionLike {
  id: string;
  userId: string;
  userEmail?: string;
  userDisplayName?: string;
  featureId: string;
  featureName?: string;
  durationSeconds: number;
  startTime?: string;
  endTime?: string;
  createdAt?: string;
}

export interface ProgressPresenceLike {
  userId: string;
  email?: string;
  userEmail?: string;
  displayName?: string;
  isOnline?: boolean;
  currentTab?: string;
  lastSeenAt?: string;
}

export interface ProgressUserLike {
  uid: string;
  email?: string;
  displayName?: string;
  role?: 'admin' | 'user';
}

export interface ProgressCheckerUserUsage {
  /** Canonical dedupe key (lowercase email when available, otherwise userId). */
  key: string;
  /** Primary userId (latest seen) for history filtering and presence matching. */
  userId: string;
  displayName: string;
  email: string;
  visits: number;
  totalDurationSeconds: number;
  avgDurationSeconds: number;
  firstUsedAt: string;
  lastUsedAt: string;
  isOnline: boolean;
  isInProgressNow: boolean;
}

export interface ProgressCheckerAnalyticsSummary {
  uniqueUsers: number;
  totalVisits: number;
  totalDurationSeconds: number;
  avgDurationSeconds: number;
  activeInSectionNow: number;
  users: ProgressCheckerUserUsage[];
}

export interface SummariseProgressUsageOptions {
  nowMs?: number;
  isPresenceOnline?: (presence: ProgressPresenceLike) => boolean;
  isEmailExcluded?: (email?: string | null) => boolean;
}

const DEFAULT_IDLE_MINUTES = 2;

function defaultIsPresenceOnline(presence: ProgressPresenceLike, nowMs: number): boolean {
  if (!presence.lastSeenAt) return Boolean(presence.isOnline);
  const last = Date.parse(presence.lastSeenAt);
  if (Number.isNaN(last)) return Boolean(presence.isOnline);
  const mins = (nowMs - last) / 60_000;
  return mins <= DEFAULT_IDLE_MINUTES;
}

function pickPreferredName(candidates: Array<string | undefined | null>, email: string): string {
  for (const raw of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (trimmed && trimmed.toLowerCase() !== 'candidate') {
      return trimmed;
    }
  }
  if (email.includes('@')) {
    return email.split('@')[0];
  }
  return 'Candidate';
}

function parseMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function summariseProgressCheckerUsage(
  interactions: readonly ProgressInteractionLike[],
  presences: readonly ProgressPresenceLike[] = [],
  rosterUsers: readonly ProgressUserLike[] = [],
  options: SummariseProgressUsageOptions = {}
): ProgressCheckerAnalyticsSummary {
  const nowMs = options.nowMs ?? Date.now();
  const isOnlineFn =
    options.isPresenceOnline ?? ((p: ProgressPresenceLike) => defaultIsPresenceOnline(p, nowMs));
  const isExcludedFn = options.isEmailExcluded ?? (() => false);

  const userByUid = new Map<string, ProgressUserLike>();
  const userByEmail = new Map<string, ProgressUserLike>();
  for (const u of rosterUsers) {
    if (u.uid) userByUid.set(u.uid, u);
    const em = (u.email || '').trim().toLowerCase();
    if (em && !userByEmail.has(em)) userByEmail.set(em, u);
  }

  const presenceByUid = new Map<string, ProgressPresenceLike>();
  const presenceByEmail = new Map<string, ProgressPresenceLike>();
  for (const p of presences) {
    const pEmail = (p.email || p.userEmail || '').trim().toLowerCase();
    if (isExcludedFn(pEmail)) continue;
    if (p.userId) {
      const prev = presenceByUid.get(p.userId);
      if (!prev || parseMs(p.lastSeenAt) >= parseMs(prev.lastSeenAt)) {
        presenceByUid.set(p.userId, p);
      }
    }
    if (pEmail) {
      const prev = presenceByEmail.get(pEmail);
      if (!prev || parseMs(p.lastSeenAt) >= parseMs(prev.lastSeenAt)) {
        presenceByEmail.set(pEmail, p);
      }
    }
  }

  const map = new Map<
    string,
    {
      key: string;
      userId: string;
      email: string;
      names: Array<string | undefined>;
      visits: number;
      totalDurationSeconds: number;
      firstUsedMs: number;
      firstUsedAt: string;
      lastUsedMs: number;
      lastUsedAt: string;
      isOnline: boolean;
      isInProgressNow: boolean;
    }
  >();

  let totalVisits = 0;
  let totalDurationSeconds = 0;

  for (const item of interactions) {
    if (item.featureId !== PROGRESS_FEATURE_ID) continue;

    const uid = item.userId || '';
    const userMeta = uid ? userByUid.get(uid) : undefined;
    const presenceMeta = uid ? presenceByUid.get(uid) : undefined;
    const resolvedEmail = (
      item.userEmail ||
      userMeta?.email ||
      presenceMeta?.email ||
      presenceMeta?.userEmail ||
      ''
    ).trim();
    const emailLower = resolvedEmail.toLowerCase();
    if (isExcludedFn(emailLower)) continue;

    const canonicalKey = emailLower || uid;
    if (!canonicalKey) continue;

    const duration = Number.isFinite(Number(item.durationSeconds))
      ? Math.max(0, Math.round(Number(item.durationSeconds)))
      : 0;
    const startIso = item.startTime || item.createdAt || item.endTime || '';
    const endIso = item.endTime || item.createdAt || item.startTime || '';
    const startMs = parseMs(startIso);
    const endMs = parseMs(endIso);

    totalVisits += 1;
    totalDurationSeconds += duration;

    let bucket = map.get(canonicalKey);
    if (!bucket) {
      const rosterByEm = emailLower ? userByEmail.get(emailLower) : undefined;
      const presByEm = emailLower ? presenceByEmail.get(emailLower) : undefined;
      bucket = {
        key: canonicalKey,
        userId: uid || rosterByEm?.uid || presByEm?.userId || canonicalKey,
        email: resolvedEmail || rosterByEm?.email || '',
        names: [
          rosterByEm?.displayName,
          userMeta?.displayName,
          presByEm?.displayName,
          presenceMeta?.displayName,
          item.userDisplayName,
        ],
        visits: 0,
        totalDurationSeconds: 0,
        firstUsedMs: startMs,
        firstUsedAt: startIso,
        lastUsedMs: endMs,
        lastUsedAt: endIso,
        isOnline: false,
        isInProgressNow: false,
      };
      map.set(canonicalKey, bucket);
    } else {
      bucket.names.push(item.userDisplayName);
      if (!bucket.email && resolvedEmail) bucket.email = resolvedEmail;
    }

    bucket.visits += 1;
    bucket.totalDurationSeconds += duration;
    if (startMs > 0 && (bucket.firstUsedMs === 0 || startMs < bucket.firstUsedMs)) {
      bucket.firstUsedMs = startMs;
      bucket.firstUsedAt = startIso;
    }
    if (endMs >= bucket.lastUsedMs) {
      bucket.lastUsedMs = endMs;
      bucket.lastUsedAt = endIso;
      if (uid) bucket.userId = uid;
    }
  }

  // Merge live presence (marks online / currently in Progress Checker, and ensures
  // someone currently inside Progress Checker shows up even before their first flush finishes).
  for (const p of presences) {
    const pEmail = (p.email || p.userEmail || userByUid.get(p.userId)?.email || '').trim();
    const emailLower = pEmail.toLowerCase();
    if (isExcludedFn(emailLower)) continue;
    const key = emailLower || p.userId;
    if (!key) continue;

    const online = isOnlineFn(p);
    const inProgress = online && p.currentTab === PROGRESS_FEATURE_ID;
    let bucket = map.get(key);

    if (!bucket && inProgress) {
      const roster = (emailLower ? userByEmail.get(emailLower) : undefined) ?? userByUid.get(p.userId);
      const seenIso = p.lastSeenAt || '';
      const seenMs = parseMs(seenIso);
      bucket = {
        key,
        userId: p.userId || roster?.uid || key,
        email: pEmail || roster?.email || '',
        names: [roster?.displayName, p.displayName],
        visits: 0,
        totalDurationSeconds: 0,
        firstUsedMs: seenMs,
        firstUsedAt: seenIso,
        lastUsedMs: seenMs,
        lastUsedAt: seenIso,
        isOnline: true,
        isInProgressNow: true,
      };
      map.set(key, bucket);
    }

    if (bucket) {
      if (online) bucket.isOnline = true;
      if (inProgress) bucket.isInProgressNow = true;
      if (p.displayName) bucket.names.unshift(p.displayName);
      if (!bucket.email && pEmail) bucket.email = pEmail;
    }
  }

  const users: ProgressCheckerUserUsage[] = Array.from(map.values()).map((b) => ({
    key: b.key,
    userId: b.userId,
    displayName: pickPreferredName(b.names, b.email),
    email: b.email,
    visits: b.visits,
    totalDurationSeconds: b.totalDurationSeconds,
    avgDurationSeconds: b.visits > 0 ? Math.round(b.totalDurationSeconds / b.visits) : 0,
    firstUsedAt: b.firstUsedAt,
    lastUsedAt: b.lastUsedAt,
    isOnline: b.isOnline,
    isInProgressNow: b.isInProgressNow,
  }));

  users.sort((a, b) => {
    if (a.isInProgressNow !== b.isInProgressNow) return a.isInProgressNow ? -1 : 1;
    const lastDiff = parseMs(b.lastUsedAt) - parseMs(a.lastUsedAt);
    if (lastDiff !== 0) return lastDiff;
    if (b.totalDurationSeconds !== a.totalDurationSeconds) {
      return b.totalDurationSeconds - a.totalDurationSeconds;
    }
    if (b.visits !== a.visits) return b.visits - a.visits;
    return a.displayName.localeCompare(b.displayName);
  });

  const activeInSectionNow = users.filter((u) => u.isInProgressNow).length;
  const avgDurationSeconds = totalVisits > 0 ? Math.round(totalDurationSeconds / totalVisits) : 0;

  return {
    uniqueUsers: users.length,
    totalVisits,
    totalDurationSeconds,
    avgDurationSeconds,
    activeInSectionNow,
    users,
  };
}
