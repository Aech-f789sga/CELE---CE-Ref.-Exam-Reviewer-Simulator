import { useEffect, useMemo, useRef } from 'react';
import {
  updateUserPresence,
  upsertFeatureInteraction,
  UserProfile,
} from '../services/firebase';
import { describeUserActivity } from '../data/activityDescriptor';
import { ExamMode, ExamMonth, ReferenceSource, SubjectArea } from '../types/exam';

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
  isTopicDrillExam?: boolean;
  topicIds?: string[];
  questionCount?: number;
  examDetails?: {
    subject: SubjectArea;
    year: number;
    month: ExamMonth;
    source?: ReferenceSource;
    examMode?: ExamMode;
  };
  isThemeModalOpen?: boolean;
  isContactAdminOpen?: boolean;
  isTopicModalOpen?: boolean;
  subFeatureDetail?: string;
}

export function useUserActivityTracker({
  user,
  currentTab,
  isExamRunning,
  isExamFinished,
  isTopicDrillExam = false,
  topicIds = [],
  questionCount,
  examDetails,
  isThemeModalOpen,
  isContactAdminOpen,
  isTopicModalOpen,
  subFeatureDetail,
}: UseUserActivityTrackerProps): void {
  const activeSessionRef = useRef<{
    id: string;
    featureId: string;
    startMs: number;
    startIso: string;
    lastSentDuration: number;
    lastSentMetadata?: string;
  } | null>(null);

  const topicIdsKey = topicIds.join(',');

  const activity = useMemo(
    () =>
      describeUserActivity({
        currentTab,
        isExamRunning,
        isExamFinished,
        isTopicDrillExam,
        topicIds,
        questionCount,
        examDetails,
        isThemeModalOpen,
        isContactAdminOpen,
        isTopicModalOpen,
        subFeatureDetail,
      }),
    [
      currentTab,
      isExamRunning,
      isExamFinished,
      isTopicDrillExam,
      topicIdsKey,
      questionCount,
      examDetails?.subject,
      examDetails?.year,
      examDetails?.month,
      examDetails?.source,
      examDetails?.examMode,
      isThemeModalOpen,
      isContactAdminOpen,
      isTopicModalOpen,
      subFeatureDetail,
    ]
  );

  const latestMetaRef = useRef<{
    featureLabel: string;
    detailText?: string;
    userEmail: string;
    userDisplayName: string;
  }>({
    featureLabel: activity.featureLabel,
    detailText: activity.detailText,
    userEmail: user?.email || '',
    userDisplayName: user?.displayName || 'Candidate',
  });
  latestMetaRef.current = {
    featureLabel: activity.featureLabel,
    detailText: activity.detailText,
    userEmail: user?.email || '',
    userDisplayName: user?.displayName || 'Candidate',
  };

  useEffect(() => {
    if (!user?.uid) return;

    const sendHeartbeat = (isOnline: boolean) => {
      const presenceExamDetails =
        isExamRunning && examDetails
          ? {
              subject: examDetails.subject,
              year: examDetails.year,
              month: examDetails.month,
              ...(examDetails.source ? { source: examDetails.source } : {}),
              ...(examDetails.examMode ? { examMode: examDetails.examMode } : {}),
              isTopicDrill: isTopicDrillExam,
              ...(activity.resolvedTopicIds?.length ? { topicIds: activity.resolvedTopicIds } : {}),
              ...(activity.resolvedTopicNames?.length ? { topicNames: activity.resolvedTopicNames } : {}),
              ...(typeof questionCount === 'number' && questionCount > 0 ? { questionCount } : {}),
            }
          : null;

      updateUserPresence({
        userId: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Candidate',
        photoURL: user.photoURL || '',
        role: (user as UserProfile).role || 'user',
        isOnline,
        currentTab,
        currentFeature: activity.presenceTitle,
        currentFeatureDetail: activity.detailText ?? null,
        examDetails: presenceExamDetails,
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
    activity.presenceTitle,
    activity.detailText,
    isExamRunning,
    isTopicDrillExam,
    topicIdsKey,
    questionCount,
    examDetails?.subject,
    examDetails?.year,
    examDetails?.month,
    examDetails?.source,
    examDetails?.examMode,
  ]);

  useEffect(() => {
    if (!user?.uid) return;

    const nowMs = Date.now();
    const startIso = new Date(nowMs).toISOString();
    const rand = Math.random().toString(36).slice(2, 6);
    const safeUid = user.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'user';
    const session = {
      id: `act_${safeUid}_${nowMs}_${rand}`,
      featureId: activity.featureId,
      startMs: nowMs,
      startIso,
      lastSentDuration: 0,
      lastSentMetadata: undefined as string | undefined,
    };
    activeSessionRef.current = session;

    const flushSession = (minDuration = 1, forceMetadata = false) => {
      const elapsed = Math.max(
        minDuration,
        Math.round((Date.now() - session.startMs) / 1000)
      );
      const nextMeta = latestMetaRef.current.detailText;
      if (
        !forceMetadata &&
        elapsed < session.lastSentDuration &&
        nextMeta === session.lastSentMetadata
      ) {
        return;
      }
      session.lastSentDuration = Math.max(session.lastSentDuration, elapsed);
      session.lastSentMetadata = nextMeta;
      upsertFeatureInteraction({
        id: session.id,
        userId: user.uid,
        userEmail: latestMetaRef.current.userEmail,
        userDisplayName: latestMetaRef.current.userDisplayName,
        featureId: session.featureId,
        featureName: latestMetaRef.current.featureLabel,
        metadata: nextMeta,
        durationSeconds: session.lastSentDuration,
        startTime: session.startIso,
        endTime: new Date().toISOString(),
        createdAt: session.startIso,
      }).catch(() => undefined);
    };

    // Record visit immediately upon opening the feature so active/unclosed tabs still count cleanly.
    flushSession(1, true);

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
      if (activeSessionRef.current?.id === session.id) {
        activeSessionRef.current = null;
      }
    };
  }, [user?.uid, activity.featureId, activity.sessionKey]);

  // If the sub-context changes within the same session (e.g., opening a different probset
  // inside Progress Checker), update the active interaction's metadata in-place without
  // splitting the session into tiny separate rows.
  useEffect(() => {
    const session = activeSessionRef.current;
    if (!user?.uid || !session || session.featureId !== activity.featureId) return;
    if (activity.detailText === session.lastSentMetadata) return;
    const elapsed = Math.max(
      session.lastSentDuration,
      Math.max(1, Math.round((Date.now() - session.startMs) / 1000))
    );
    session.lastSentDuration = elapsed;
    session.lastSentMetadata = activity.detailText;
    upsertFeatureInteraction({
      id: session.id,
      userId: user.uid,
      userEmail: user.email || '',
      userDisplayName: user.displayName || 'Candidate',
      featureId: session.featureId,
      featureName: activity.featureLabel,
      metadata: activity.detailText,
      durationSeconds: elapsed,
      startTime: session.startIso,
      endTime: new Date().toISOString(),
      createdAt: session.startIso,
    }).catch(() => undefined);
  }, [user?.uid, user?.email, user?.displayName, activity.featureId, activity.featureLabel, activity.detailText]);
}
