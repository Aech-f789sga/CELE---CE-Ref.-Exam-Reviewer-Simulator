/**
 * Admin-held switches for whole features, stored in `app_config`.
 *
 * One document per feature rather than a bag of booleans, so adding a third
 * switch does not migrate an existing document and the Firestore rules can be
 * written against one predictable path. The topic-exams document keeps its
 * original name — it already exists in production and carries real data.
 *
 * A missing document means open. An unreadable document also means open, but
 * says so: a learner must not be locked out because a rule was never deployed,
 * while an admin needs to see that the switch was not actually confirmed.
 */
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';

export type LockableFeature = 'topic_exams' | 'multiplayer';

const DOC_ID: Record<LockableFeature, string> = {
  topic_exams: 'topic_exams',
  multiplayer: 'multiplayer',
};

export interface FeatureLock {
  unlocked: boolean;
  updatedAt?: string;
  source?: 'firestore' | 'fallback';
  error?: string | null;
}

export function errorCode(err: unknown): string {
  if (
    err &&
    typeof err === 'object' &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
  ) {
    return (err as { code: string }).code;
  }
  return err instanceof Error ? err.message : 'unknown-error';
}

const docRef = (feature: LockableFeature) => doc(db, 'app_config', DOC_ID[feature]);

export function watchFeatureLock(
  feature: LockableFeature,
  cb: (lock: FeatureLock) => void
): () => void {
  return onSnapshot(
    docRef(feature),
    (snap) => {
      if (!snap.exists()) {
        cb({ unlocked: true, source: 'firestore', error: null });
        return;
      }
      const data = snap.data() as { unlocked?: boolean; updatedAt?: string };
      cb({
        unlocked: data.unlocked !== false,
        updatedAt: data.updatedAt,
        source: 'firestore',
        error: null,
      });
    },
    (err) => {
      cb({ unlocked: true, source: 'fallback', error: errorCode(err) });
    }
  );
}

export async function setFeatureUnlocked(
  feature: LockableFeature,
  unlocked: boolean
): Promise<void> {
  await setDoc(
    docRef(feature),
    {
      unlocked,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
