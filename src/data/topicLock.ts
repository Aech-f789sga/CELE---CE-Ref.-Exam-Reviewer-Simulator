/**
 * Back-compat shim.
 *
 * The topic switch now lives with the other feature switches in
 * `featureLocks.ts`. Existing callers keep working through these wrappers,
 * which bind the feature argument once instead of repeating it at every
 * call site.
 */
import { watchFeatureLock, setFeatureUnlocked, errorCode } from './featureLocks';
import type { FeatureLock } from './featureLocks';

export type TopicLock = FeatureLock;
export { errorCode };

export function watchTopicLock(cb: (lock: TopicLock) => void): () => void {
  return watchFeatureLock('topic_exams', cb);
}

export async function setTopicUnlocked(unlocked: boolean): Promise<void> {
  await setFeatureUnlocked('topic_exams', unlocked);
}
