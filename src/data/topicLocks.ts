/**
 * Admin-held per-topic locks for "By topics" drills, stored in `app_config/topic_locks`.
 *
 * Uses one compact document holding `lockedTopicIds: string[]` rather than one
 * listener per topic (63 topics), keeping Firestore reads to a single listener
 * while remaining covered by the existing `app_config/{docId}` rule (`read: true`,
 * `write: isAdmin()`).
 *
 * Missing or unreadable documents fail open (`lockedTopicIds: []`) so a missing
 * rule never silently locks learners out, while exposing `source` and `error`
 * to the Admin Feature Access panel.
 */
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { errorCode } from './featureLocks';
import { TOPICS, type TopicDef, type TopicSubject } from './topicBanks';

const TOPIC_LOCKS_DOC = 'topic_locks';
const VALID_TOPIC_IDS = new Set(TOPICS.map((t) => t.id));

export interface TopicLocksState {
  lockedTopicIds: string[];
  updatedAt?: string;
  source?: 'firestore' | 'fallback';
  error?: string | null;
}

/**
 * Keep only deduplicated, known `TOPICS` IDs in canonical topic order so
 * stale/unknown IDs never inflate the locked badge count.
 */
export function normalizeLockedTopicIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const chosen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (VALID_TOPIC_IDS.has(trimmed)) {
      chosen.add(trimmed);
    }
  }
  return TOPICS.map((t) => t.id).filter((id) => chosen.has(id));
}

export function isTopicLockedForUser(
  topicId: string,
  lockedTopicIds: readonly string[],
  isAdmin: boolean
): boolean {
  if (isAdmin) return false;
  return lockedTopicIds.includes(topicId);
}

export function toggleTopicLockInList(
  lockedTopicIds: readonly string[],
  topicId: string,
  shouldLock?: boolean
): string[] {
  const current = normalizeLockedTopicIds(lockedTopicIds);
  if (!VALID_TOPIC_IDS.has(topicId)) return current;
  const exists = current.includes(topicId);
  const targetLock = shouldLock ?? !exists;
  if (targetLock === exists) return current;
  const next = targetLock
    ? [...current, topicId]
    : current.filter((id) => id !== topicId);
  return normalizeLockedTopicIds(next);
}

export function setSubjectTopicsLockInList(
  lockedTopicIds: readonly string[],
  subject: TopicSubject,
  shouldLock: boolean
): string[] {
  const subjectTopicIds = TOPICS.filter((t) => t.subject === subject).map((t) => t.id);
  const next = new Set(normalizeLockedTopicIds(lockedTopicIds));
  for (const id of subjectTopicIds) {
    if (shouldLock) {
      next.add(id);
    } else {
      next.delete(id);
    }
  }
  return normalizeLockedTopicIds(Array.from(next));
}

export function countLockedTopicsInSubject(
  lockedTopicIds: readonly string[],
  subject: TopicSubject
): number {
  const lockedSet = new Set(lockedTopicIds);
  return TOPICS.filter((t) => t.subject === subject && lockedSet.has(t.id)).length;
}

export function filterUnlockedTopics(
  topics: readonly TopicDef[],
  lockedTopicIds: readonly string[],
  isAdmin: boolean
): TopicDef[] {
  if (isAdmin || lockedTopicIds.length === 0) return [...topics];
  const lockedSet = new Set(lockedTopicIds);
  return topics.filter((t) => !lockedSet.has(t.id));
}

const topicLocksDocRef = () => doc(db, 'app_config', TOPIC_LOCKS_DOC);

export function watchIndividualTopicLocks(
  cb: (state: TopicLocksState) => void
): () => void {
  return onSnapshot(
    topicLocksDocRef(),
    (snap) => {
      if (!snap.exists()) {
        cb({ lockedTopicIds: [], source: 'firestore', error: null });
        return;
      }
      const data = snap.data() as { lockedTopicIds?: unknown; updatedAt?: string };
      cb({
        lockedTopicIds: normalizeLockedTopicIds(data.lockedTopicIds),
        updatedAt: data.updatedAt,
        source: 'firestore',
        error: null,
      });
    },
    (err) => {
      cb({
        lockedTopicIds: [],
        source: 'fallback',
        error: errorCode(err),
      });
    }
  );
}

export async function setLockedTopicIds(lockedTopicIds: readonly string[]): Promise<void> {
  await setDoc(
    topicLocksDocRef(),
    {
      lockedTopicIds: normalizeLockedTopicIds(lockedTopicIds),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
