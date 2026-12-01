import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';

export interface TopicLock {
  unlocked: boolean;
  updatedAt?: string;
  source?: 'firestore' | 'fallback';
  error?: string | null;
}

const DOC_REF = () => doc(db, 'app_config', 'topic_exams');

export function errorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return err instanceof Error ? err.message : 'unknown-error';
}

export function watchTopicLock(cb: (lock: TopicLock) => void): () => void {
  return onSnapshot(
    DOC_REF(),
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
      cb({
        unlocked: true,
        source: 'fallback',
        error: errorCode(err),
      });
    }
  );
}

export async function setTopicUnlocked(unlocked: boolean): Promise<void> {
  await setDoc(
    DOC_REF(),
    {
      unlocked,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
