import { useEffect, useRef } from 'react';
import {
  updateUserPresence,
  upsertFeatureInteraction,
  UserProfile,
} from '../services/firebase';
import { formatFeatureLabel } from '../data/multiplayerStats';
import { ExamMonth, SubjectArea } from '../types/exam';

interface TrackerUserLike {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  role?: 'admin' | 'user';
}

interface UseUserActivityTrackerProps {
  user: TrackerUserLike | UserProfile | null;
  currentTab: string;
  isExamRunning: boolean;
  isExamFinished: boolean;
  examDetails?: {
    subject: SubjectArea;
    year: number;
    month: ExamMonth;
  };
  isThemeModalOpen?: boolean;
  isContactAdminOpen?: boolean;
}

export function useUserActivityTracker({
  user,
  currentTab,
  isExamRunning,
  isExamFinished,
  examDetails,
  isThemeModalOpen,
  isContactAdminOpen,
}: UseUserActivityTrackerProps): void {
  const activeSessionRef = useRef<{
    id: string;
    featureId: string;
    startMs: number;
    startIso: string;
    lastSentDuration: number;
  } | null>(null);

  const featureName = isThemeModalOpen
    ? 'theme_customizer'
    : isContactAdminOpen
    ? 'contact_admin'
    : isExamRunning
    ? `exam_${examDetails?.subject ?? 'paper'}`
    : isExamFinished
    ? 'exam_results'
    : currentTab;

  const featureDisplayName = formatFeatureLabel(featureName);
  const metadataText =
    isExamRunning && examDetails
      ? `${examDetails.subject} ${examDetails.month} ${examDetails.year}`
      : undefined;

  useEffect(() => {
    if (!user?.uid) return;

    const sendHeartbeat = (isOnline: boolean) => {
      updateUserPresence({
        userId: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Candidate',
        photoURL: user.photoURL || '',
        role: (user as UserProfile).role || 'user',
        isOnline,
        currentTab,
        currentFeature: featureDisplayName,
        examDetails: isExamRunning ? examDetails : undefined,
      }).catch(() => undefined);
    };

    sendHeartbeat(document.visibilityState !== 'hidden');
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        sendHeartbeat(true);
      }
    }, 30_000);

    const onVisibility = () => {
      sendHeartbeat(document.visibilityState === 'visible');
    };
    const onPageHide = () => {
      sendHeartbeat(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [
    user?.uid,
    user?.email,
    user?.displayName,
    user?.photoURL,
    currentTab,
    featureDisplayName,
    isExamRunning,
    examDetails?.subject,
    examDetails?.year,
    examDetails?.month,
  ]);

  useEffect(() => {
    if (!user?.uid) return;

    const nowMs = Date.now();
    const startIso = new Date(nowMs).toISOString();
    const rand = Math.random().toString(36).slice(2, 6);
    const safeUid = user.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'user';
    const session = {
      id: `act_${safeUid}_${nowMs}_${rand}`,
      featureId: featureName,
      startMs: nowMs,
      startIso,
      lastSentDuration: 0,
    };
    activeSessionRef.current = session;

    const flushSession = (minDuration = 1) => {
      const elapsed = Math.max(
        minDuration,
        Math.round((Date.now() - session.startMs) / 1000)
      );
      if (elapsed < session.lastSentDuration) return;
      session.lastSentDuration = elapsed;
      upsertFeatureInteraction({
        id: session.id,
        userId: user.uid,
        userEmail: user.email || '',
        userDisplayName: user.displayName || 'Candidate',
        featureId: session.featureId,
        featureName: formatFeatureLabel(session.featureId),
        metadata: metadataText,
        durationSeconds: elapsed,
        startTime: session.startIso,
        endTime: new Date().toISOString(),
        createdAt: session.startIso,
      }).catch(() => undefined);
    };

    // Record visit immediately upon opening the feature so active/unclosed tabs still count cleanly.
    flushSession(1);

    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        flushSession(1);
      }
    }, 30_000);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushSession(1);
      }
    };
    const onPageHide = () => flushSession(1);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      flushSession(1);
    };
  }, [user?.uid, user?.email, user?.displayName, featureName, metadataText]);
}
