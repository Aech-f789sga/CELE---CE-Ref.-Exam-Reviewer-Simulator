import { useEffect, useRef } from 'react';
import {
  logFeatureInteraction,
  updateUserPresence,
  UserProfile,
} from '../services/firebase';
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
  const lastFeatureRef = useRef<string>('');
  const enterTimeRef = useRef<number>(Date.now());

  const featureName = isThemeModalOpen
    ? 'theme_customizer'
    : isContactAdminOpen
    ? 'contact_admin'
    : isExamRunning
    ? `exam_${examDetails?.subject ?? 'paper'}`
    : isExamFinished
    ? 'exam_results'
    : currentTab;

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
        currentFeature: featureName,
        examDetails: isExamRunning ? examDetails : undefined,
      }).catch(() => undefined);
    };

    sendHeartbeat(true);
    const interval = window.setInterval(() => sendHeartbeat(true), 60_000);

    const onVisibility = () => {
      sendHeartbeat(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user?.uid, user?.email, user?.displayName, user?.photoURL, currentTab, featureName, isExamRunning]);

  useEffect(() => {
    if (!user?.uid) return;
    if (lastFeatureRef.current && lastFeatureRef.current !== featureName) {
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - enterTimeRef.current) / 1000)
      );
      logFeatureInteraction({
        userId: user.uid,
        userEmail: user.email || '',
        userDisplayName: user.displayName || 'Candidate',
        featureId: lastFeatureRef.current,
        featureName: lastFeatureRef.current,
        durationSeconds,
      }).catch(() => undefined);
    }
    lastFeatureRef.current = featureName;
    enterTimeRef.current = Date.now();
  }, [user?.uid, user?.email, user?.displayName, featureName]);
}
