import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  Award,
  Calendar,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Search,
  CheckCircle2,
  Lock,
  Mail,
  UserCheck,
  Flame,
  UserPlus,
  Plus,
  X,
  Megaphone,
  Pin,
  Trash2,
  Eye,
  EyeOff,
  MessageSquare,
  Inbox,
  CornerDownRight,
  Send,
  Heart,
  QrCode,
  Clock,
  Activity,
  BarChart3,
  TrendingUp,
  Radio,
  History,
  Layers,
  PenTool,
  BookOpen,
  Trophy,
  Palette,
  Filter,
  Flag,
  ArrowUpDown,
  Database,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  fetchAllUserDocumentsWithStatus,
  dedupeUsersByEmail,
  fetchExamAttempts,
  registerUserByAdmin,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  fetchAnnouncements,
  fetchAnnouncementsWithStatus,
  fetchUserAdminMessagesWithStatus,
  updateAdminMessage,
  replyToUserAdminMessage,
  deleteAdminMessage,
  formatAnnouncerName,
  fetchAllFeatureInteractionsWithStatus,
  subscribeFeatureInteractions,
  fetchFeatureInteractionsByFeature,
  subscribeFeatureInteractionsByFeature,
  fetchAllUserPresenceWithStatus,
  subscribeUserPresence,
  isUserCurrentlyOnline,
  isUserIdle,
  isAnalyticsExcluded,
  excludeAnalyticsAccounts,
  PRESENCE_IDLE_TIMEOUT_MINUTES,
  UserProfile,
  CloudExamAttempt,
  SystemAnnouncement,
  UserAdminMessage,
  UserPresence,
  FeatureInteraction,
  fetchQuestionReportsWithStatus,
  readLocalQuestionReports,
  checkFirestoreHealth,
  FIREBASE_CONFIG_INFO,
  logFirestoreError,
  type FirestoreDiagnostic,
  QuestionReport,
  listAdminAccounts,
  revokeNonGoogleAdmins,
  AdminAccount,
} from '../services/firebase';
import { describeFirebaseAuthSession, OperationType } from '../data/firestoreDiagnostics';
import { CommunityStatsCards } from './CommunityStatsCards';
import { FeatureAccessSection } from './FeatureAccessSection';
import { AdminQuestionReports } from './AdminQuestionReports';
import { resolvePresenceFeatureDisplay } from '../data/activityDescriptor';
import { errorCode, setTopicUnlocked, watchTopicLock, type TopicLock } from '../data/topicLock';
import {
  watchIndividualTopicLocks,
  setLockedTopicIds,
  toggleTopicLockInList,
  setSubjectTopicsLockInList,
  type TopicLocksState,
} from '../data/topicLocks';
import {
  hasAnyAdminReply,
  normalizeMessageThread,
  sortMessagesByLatestActivity,
} from '../utils/messageThreads';
import {
  inspectUserRecordsForAdmin,
  recoverAndConsolidateUserRecords,
  type UserRecordAuditSummary,
} from '../services/studySync';
import type { TopicSubject } from '../data/topicBanks';
import {
  watchFeatureLock,
  setFeatureUnlocked,
  type FeatureLock,
} from '../data/featureLocks';
import {
  getRequiredAwakeningVersion,
  triggerGlobalAwakeningReset,
} from '../services/arenaProfile';
import {
  fetchMultiplayerSnapshot,
  subscribeMultiplayerSnapshot,
  type MultiplayerSnapshot,
} from '../services/multiplayerAnalytics';
import {
  formatFeatureLabel,
  LIVE_FEATURE_ID,
  mergeFeatureInteractions,
  sortProfileHistory,
  sortRoomHistory,
  summariseMultiplayer,
} from '../data/multiplayerStats';
import {
  PROGRESS_FEATURE_ID,
  summariseProgressCheckerUsage,
} from '../data/progressAnalytics';
import { isRoomStale } from '../data/liveRoom';
import { getRoleById, getSpeciesById } from '../data/arenaCatalog';

interface AdminPanelProps {
  onNavigateToExam?: (subject: 'MSTC' | 'HPGE' | 'PSAD') => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onNavigateToExam }) => {
  const { user, profile, isAdmin, designatedAdminEmail, signIn, openAuthModal } = useAuth();
  const { themeConfig } = useTheme();

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [attemptsList, setAttemptsList] = useState<CloudExamAttempt[]>([]);
  const [announcementsList, setAnnouncementsList] = useState<SystemAnnouncement[]>([]);
  const [messagesList, setMessagesList] = useState<UserAdminMessage[]>([]);
  // Item reports filed from inside a drill or a sitting. Kept separate from the
  // inbox: a report is a defect ticket about the bank, not a message to answer.
  const [questionReportsList, setQuestionReportsList] = useState<QuestionReport[]>([]);
  const [localReportsCount, setLocalReportsCount] = useState<number>(0);
  const [reportsLoadError, setReportsLoadError] = useState<FirestoreDiagnostic | null>(null);
  const [firestoreHealth, setFirestoreHealth] = useState<FirestoreDiagnostic | null>(null);
  const [collectionErrors, setCollectionErrors] = useState<Record<string, FirestoreDiagnostic>>({});
  /**
   * Multiplayer is summarised from its own two collections rather than from the
   * interaction log: a visit is in the log, but an awakening lives on a profile
   * and a match lives on a room. Null until the first load, and null again if
   * the read is refused, so the panel can say which of the two it is.
   */
  const [multiplayer, setMultiplayer] = useState<MultiplayerSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  // Roster ordering. Defaults to who is here now, because "is anybody using
  // this" is the question an admin opens the panel to answer; the other three
  // answer "who joined lately" and "who was last seen".
  const [userSort, setUserSort] = useState<
    'online' | 'active' | 'registered' | 'name'
  >('online');
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState<boolean>(false);
  const [newUserEmail, setNewUserEmail] = useState<string>('');
  // Admin roster cleanup. The list is derived from live data rather than
  // hardcoded, because the accounts that need revoking are whatever the
  // database happens to hold — three of them were promoted outside this UI.
  const [isAdminAuditOpen, setIsAdminAuditOpen] = useState<boolean>(false);
  const [isRevoking, setIsRevoking] = useState<boolean>(false);
  const [revokeReport, setRevokeReport] = useState<
    { removed: AdminAccount[]; failed: { email: string; uid: string; error: string }[] } | null
  >(null);
  const [newUserName, setNewUserName] = useState<string>('');
  const [isAddingUser, setIsAddingUser] = useState<boolean>(false);
  const [addUserSuccess, setAddUserSuccess] = useState<string | null>(null);

  // New announcement states
  const [annTitle, setAnnTitle] = useState<string>('');
  const [annMessage, setAnnMessage] = useState<string>('');
  const [annCategory, setAnnCategory] = useState<'General' | 'Exam Notice' | 'PRC Advisory' | 'Schedule' | 'Tip'>('Exam Notice');
  const [annPriority, setAnnPriority] = useState<'normal' | 'important' | 'urgent'>('important');
  const [annPinned, setAnnPinned] = useState<boolean>(false);
  const [annInCharge, setAnnInCharge] = useState<string>('');
  const [isPostingAnn, setIsPostingAnn] = useState<boolean>(false);
  const [annSuccessMsg, setAnnSuccessMsg] = useState<string | null>(null);

  // New analytics & presence states
  const [interactionsList, setInteractionsList] = useState<FeatureInteraction[]>([]);
  const [liveInteractionsList, setLiveInteractionsList] = useState<FeatureInteraction[]>([]);
  const [progressInteractionsList, setProgressInteractionsList] = useState<FeatureInteraction[]>([]);
  const [presencesList, setPresencesList] = useState<UserPresence[]>([]);
  const [selectedUserForHistory, setSelectedUserForHistory] = useState<string>('all');
  const [selectedFeatureFilter, setSelectedFeatureFilter] = useState<string>('all');
  const [activitySearchTerm, setActivitySearchTerm] = useState<string>('');
  const [progressSearchTerm, setProgressSearchTerm] = useState<string>('');

  // Admin section navigation
  const [adminSection, setAdminSection] = useState<
    'inbox' | 'reports' | 'users' | 'activity' | 'announcements' | 'features' | 'all'
  >('inbox');

  // "By topics" access switch (app_config/topic_exams)
  const [topicLock, setTopicLock] = useState<TopicLock | null>(null);
  const [topicSaving, setTopicSaving] = useState<boolean>(false);
  const [topicError, setTopicError] = useState<string | null>(null);
  const topicUnlocked = topicLock ? topicLock.unlocked : null;

  const [awakeningEpoch, setAwakeningEpoch] = useState<number | null>(null);
  const [resettingAwaken, setResettingAwaken] = useState<boolean>(false);
  const [awakenMessage, setAwakenMessage] = useState<string | null>(null);

  useEffect(() => {
    // Live, so the switch reflects a change made on another device too.
    const unsub = watchTopicLock(setTopicLock);
    void getRequiredAwakeningVersion().then(setAwakeningEpoch);
    return unsub;
  }, []);

  const handleResetAwakenAll = async () => {
    setResettingAwaken(true);
    setAwakenMessage(null);
    setTopicError(null);
    try {
      const nextEpoch = await triggerGlobalAwakeningReset();
      setAwakeningEpoch(nextEpoch);
      setAwakenMessage(
        `Awakening reset to Epoch v${nextEpoch} — all players will re-pick Role & Species and re-awaken on next Guild Arena visit.`
      );
    } catch (err) {
      setTopicError(`Could not update global awakening epoch (${errorCode(err)}).`);
    } finally {
      setResettingAwaken(false);
    }
  };

  useEffect(() => {
    if (user) {
      setTopicError(null);
      setLiveError(null);
      setTopicLocksError(null);
    }
  }, [user]);

  const toggleTopicAccess = async (next: boolean) => {
    if (!user) {
      setTopicError(
        'No active Firebase Auth session (using cached/local profile only). Click "Sign in with Google" or "Email / Password" above to lock or unlock By topics exam.'
      );
      return;
    }
    setTopicSaving(true);
    setTopicError(null);
    try {
      // The write publishes to every watcher, so the switch updates itself.
      await setTopicUnlocked(next);
    } catch (err) {
      // Name the actual cause. A denial here has three very different reasons:
      // the account is not ADMIN, the rule was never deployed, or the write
      // never reached the server at all. Say which account Firestore judged,
      // because the fix depends on it and it is not otherwise visible.
      const code = errorCode(err);
      const who = user?.email || profile?.email || 'this account';
      const uid = user?.uid ? ` (uid ${user.uid})` : '';
      const offline = code === 'unavailable' || code === 'deadline-exceeded';
      setTopicError(
        code === 'write-not-confirmed'
          ? 'Firestore accepted the write but did not keep it, so nothing was saved. The ' +
            'app_config rule is probably missing from the published ruleset.'
          : offline
            ? `Firestore could not be reached from ${who}${uid}, so nothing was saved. ` +
              'Check the connection and try again.'
            : `Firestore refused the write from ${who}${uid}. That address has to be ` +
              `${designatedAdminEmail}, or an admins/${user?.uid ?? '<uid>'} document has to ` +
              `exist, or the app_config rule has not been published (${code}).`
      );
    } finally {
      setTopicSaving(false);
    }
  };

  // Multiplayer access switch (app_config/multiplayer). Separate document, so
  // closing topic drills never touches a room that is already in progress.
  const [liveLock, setLiveLock] = useState<FeatureLock | null>(null);
  const [liveSaving, setLiveSaving] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const liveUnlocked = liveLock ? liveLock.unlocked : null;

  useEffect(() => watchFeatureLock('multiplayer', setLiveLock), []);

  // Individual topic locks inside "Drills by topic" (app_config/topic_locks).
  const [topicLocksState, setTopicLocksState] = useState<TopicLocksState | null>(null);
  const [topicLocksSaving, setTopicLocksSaving] = useState<boolean>(false);
  const [topicLocksError, setTopicLocksError] = useState<string | null>(null);
  const lockedTopicIds = topicLocksState?.lockedTopicIds ?? [];

  // Study record audit & recovery modal (Roster & Inbox)
  const [recoveryTargetUser, setRecoveryTargetUser] = useState<UserProfile | null>(null);
  const [recoveryAudit, setRecoveryAudit] = useState<UserRecordAuditSummary | null>(null);
  const [recoveryLoading, setRecoveryLoading] = useState<boolean>(false);
  const [recoveryApplying, setRecoveryApplying] = useState<boolean>(false);
  const [recoveryResult, setRecoveryResult] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const openRecordRecovery = async (target: UserProfile) => {
    setRecoveryTargetUser(target);
    setRecoveryAudit(null);
    setRecoveryResult(null);
    setRecoveryError(null);
    setRecoveryLoading(true);
    try {
      const summary = await inspectUserRecordsForAdmin(target);
      setRecoveryAudit(summary);
    } catch (err) {
      setRecoveryError(err instanceof Error ? err.message : 'Unable to inspect cloud study records.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const openRecordRecoveryFromMessage = (msg: UserAdminMessage) => {
    const email = (msg.senderEmail || '').trim().toLowerCase();
    const matched = usersList.find(
      (u) =>
        (email && u.email.toLowerCase() === email) ||
        (msg.userId && u.uid === msg.userId)
    );
    const fallbackProfile: UserProfile = matched ?? {
      uid: msg.userId || `lookup_${Date.now()}`,
      email: msg.senderEmail || '',
      displayName: msg.senderName || 'Examinee',
      role: 'user',
      createdAt: msg.createdAt,
      lastLoginAt: msg.createdAt,
    };
    void openRecordRecovery(fallbackProfile);
  };

  const handleConsolidateUserRecords = async () => {
    if (!recoveryTargetUser) return;
    if (!user) {
      setRecoveryError(
        'Active Firebase Auth session required to write changes. Sign in with Google or Email / Password first.'
      );
      return;
    }
    setRecoveryApplying(true);
    setRecoveryError(null);
    setRecoveryResult(null);
    try {
      const res = await recoverAndConsolidateUserRecords(recoveryTargetUser);
      setRecoveryResult(
        `Consolidated onto UID ${res.canonicalUid}: ${res.relinkedAttempts} exam attempt(s) re-linked, ${res.mergedBackupCount} cloud backup(s) merged, ${res.migratedRpgProfiles} Arena profile(s) migrated, ${res.cleanedDuplicateProfiles} duplicate profile doc(s) cleaned.`
      );
      const refreshed = await inspectUserRecordsForAdmin(recoveryTargetUser);
      setRecoveryAudit(refreshed);
      void loadData();
    } catch (err) {
      setRecoveryError(err instanceof Error ? err.message : 'Failed to consolidate records.');
    } finally {
      setRecoveryApplying(false);
    }
  };

  useEffect(() => watchIndividualTopicLocks(setTopicLocksState), []);

  const saveIndividualTopicLocks = async (nextIds: string[]) => {
    if (!user) {
      setTopicLocksError(
        'No active Firebase Auth session (using cached/local profile only). Click "Sign in with Google" or "Email / Password" above to lock or unlock individual topics.'
      );
      return;
    }
    setTopicLocksSaving(true);
    setTopicLocksError(null);
    try {
      await setLockedTopicIds(nextIds);
    } catch (err) {
      const code = errorCode(err);
      const who = user?.email || profile?.email || 'this account';
      const offline = code === 'unavailable' || code === 'deadline-exceeded';
      setTopicLocksError(
        code === 'write-not-confirmed'
          ? 'Firestore did not keep the topic locks write — the app_config rule may not be published.'
          : offline
          ? `Firestore could not be reached from ${who}, so nothing was saved.`
          : `Firestore refused the write from ${who} (${code}). That address must be an admin, or the app_config rule has not been published.`
      );
    } finally {
      setTopicLocksSaving(false);
    }
  };

  const toggleIndividualTopicLock = async (topicId: string) => {
    await saveIndividualTopicLocks(toggleTopicLockInList(lockedTopicIds, topicId));
  };

  const toggleSubjectTopicsLock = async (subject: TopicSubject, shouldLock: boolean) => {
    await saveIndividualTopicLocks(setSubjectTopicsLockInList(lockedTopicIds, subject, shouldLock));
  };

  const unlockAllIndividualTopics = async () => {
    await saveIndividualTopicLocks([]);
  };

  const toggleLiveAccess = async (next: boolean) => {
    if (!user) {
      setLiveError(
        'No active Firebase Auth session (using cached/local profile only). Click "Sign in with Google" or "Email / Password" above to lock or unlock Multiplayer.'
      );
      return;
    }
    setLiveSaving(true);
    setLiveError(null);
    try {
      await setFeatureUnlocked('multiplayer', next);
    } catch (err) {
      const code = errorCode(err);
      const who = user?.email || profile?.email || 'this account';
      const offline = code === 'unavailable' || code === 'deadline-exceeded';
      setLiveError(
        code === 'write-not-confirmed'
          ? 'Firestore did not keep the write — the app_config rule is probably missing from the published ruleset.'
          : offline
          ? `Firestore could not be reached from ${who}, so nothing was saved.`
          : `Firestore refused the write from ${who} (${code}). That address must be an admin, or the app_config rule has not been published.`
      );
    } finally {
      setLiveSaving(false);
    }
  };

  // Inbox reply & filter states
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);
  const [inboxCategoryFilter, setInboxCategoryFilter] = useState<'all' | 'unread' | 'Admin Donation' | 'replied'>('all');
  const [inboxSearch, setInboxSearch] = useState<string>('');

  const loadData = async () => {
    setLoading(true);
    try {
      const healthDiag = await checkFirestoreHealth();
      setFirestoreHealth(healthDiag);

      if (healthDiag.kind === 'not-found') {
        const localReports = readLocalQuestionReports();
        setUsersList([]);
        setAttemptsList([]);
        setAnnouncementsList([]);
        setMessagesList([]);
        setQuestionReportsList(localReports);
        setLocalReportsCount(localReports.length);
        setReportsLoadError(healthDiag);
        setInteractionsList([]);
        setLiveInteractionsList([]);
        setProgressInteractionsList([]);
        setPresencesList([]);
        setMultiplayer({
          rooms: [],
          profiles: [],
          roomsReadable: false,
          profilesReadable: false,
        });
        setCollectionErrors({
          users: healthDiag,
          examAttempts: healthDiag,
          announcements: healthDiag,
          userMessages: healthDiag,
          featureInteractions: healthDiag,
          userPresence: healthDiag,
          questionReports: healthDiag,
        });
        return;
      }

      const [
        usersRes,
        attemptsRes,
        announcementsRes,
        messagesRes,
        interactionsRes,
        liveInteractions,
        progressInteractions,
        presencesRes,
        reportsRes,
        multiplayerSnapshot,
      ] = await Promise.all([
        // Raw, duplicates included: the admin audit has to see the extra
        // documents in order to delete them. Everything drawn below collapses
        // them through `rosterUsers` first.
        fetchAllUserDocumentsWithStatus(),
        fetchExamAttempts(undefined, true)
          .then((items) => ({ items, error: null as FirestoreDiagnostic | null }))
          .catch((err) => ({
            items: [] as CloudExamAttempt[],
            error: logFirestoreError(err, OperationType.LIST, 'examAttempts'),
          })),
        fetchAnnouncementsWithStatus(false),
        fetchUserAdminMessagesWithStatus(),
        fetchAllFeatureInteractionsWithStatus(1000),
        fetchFeatureInteractionsByFeature(LIVE_FEATURE_ID, 5000),
        fetchFeatureInteractionsByFeature(PROGRESS_FEATURE_ID, 5000),
        fetchAllUserPresenceWithStatus(),
        fetchQuestionReportsWithStatus(),
        // Rooms and profiles are admin-only listings; a ruleset that has not
        // been published yet refuses them, and that must not blank the rest of
        // the panel. The snapshot carries the refusal so the panel can name it.
        fetchMultiplayerSnapshot().catch((err) => {
          console.warn('Multiplayer analytics unavailable:', err);
          return null;
        }),
      ]);

      const nextErrors: Record<string, FirestoreDiagnostic> = {};
      if (usersRes.error) nextErrors.users = usersRes.error;
      if (attemptsRes.error) nextErrors.examAttempts = attemptsRes.error;
      if (announcementsRes.error) nextErrors.announcements = announcementsRes.error;
      if (messagesRes.error) nextErrors.userMessages = messagesRes.error;
      if (interactionsRes.error) nextErrors.featureInteractions = interactionsRes.error;
      if (presencesRes.error) nextErrors.userPresence = presencesRes.error;
      if (reportsRes.error) nextErrors.questionReports = reportsRes.error;

      setCollectionErrors(nextErrors);
      setUsersList(usersRes.items);
      setAttemptsList(attemptsRes.items);
      setAnnouncementsList(announcementsRes.items);
      setMessagesList(messagesRes.items);
      setQuestionReportsList(reportsRes.reports);
      setLocalReportsCount(reportsRes.localCount);
      setReportsLoadError(reportsRes.error);
      // Analytics never includes accounts excluded from it. Rows written before
      // this rule existed (or by a stale tab) are dropped here, so the totals
      // describe the examinees only.
      setInteractionsList(excludeAnalyticsAccounts(interactionsRes.items));
      setLiveInteractionsList(excludeAnalyticsAccounts(liveInteractions));
      setProgressInteractionsList(excludeAnalyticsAccounts(progressInteractions));
      setPresencesList(excludeAnalyticsAccounts(presencesRes.items));
      setMultiplayer(multiplayerSnapshot);
    } catch (e) {
      console.error('Error loading admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  const getUserPresence = (uid?: string, email?: string): UserPresence | undefined => {
    if (!uid && !email) return undefined;
    return presencesList.find(
      (p) => (uid && p.userId === uid) || (email && p.email?.toLowerCase() === email?.toLowerCase())
    );
  };

  const isUserOnline = (uid?: string, email?: string): boolean => {
    if (isAnalyticsExcluded(email)) return false;
    const presence = getUserPresence(uid, email);
    return isUserCurrentlyOnline(presence);
  };

  const isUserIdleNow = (uid?: string, email?: string): boolean => {
    if (isAnalyticsExcluded(email)) return false;
    return isUserIdle(getUserPresence(uid, email));
  };

  // One row per address, for anything that draws a person. `usersList` stays
  // raw because the administrator audit below needs to see — and delete — the
  // extra documents a shortcut sign-in left behind.
  const rosterUsers = dedupeUsersByEmail(usersList);

  const onlineUsersCount = rosterUsers.filter((u) => isUserOnline(u.uid, u.email)).length;
  const idleUsersCount = rosterUsers.filter((u) => isUserIdleNow(u.uid, u.email)).length;

  // Feature usage aggregation for admin analytics
  const featureStats = React.useMemo(() => {
    const statsMap: Record<
      string,
      {
        featureId: string;
        featureName: string;
        visitCount: number;
        totalDurationSeconds: number;
        userCount: Set<string>;
      }
    > = {};

    interactionsList.forEach((item) => {
      const fId = item.featureId || 'other';
      const displayName =
        item.featureName && item.featureName !== fId
          ? item.featureName
          : formatFeatureLabel(fId);
      if (!statsMap[fId]) {
        statsMap[fId] = {
          featureId: fId,
          featureName: displayName,
          visitCount: 0,
          totalDurationSeconds: 0,
          userCount: new Set<string>(),
        };
      }
      statsMap[fId].visitCount += 1;
      statsMap[fId].totalDurationSeconds += item.durationSeconds || 0;
      if (item.userId) statsMap[fId].userCount.add(item.userId);
    });

    const list = Object.values(statsMap).map((s) => ({
      featureId: s.featureId,
      featureName: s.featureName,
      visitCount: s.visitCount,
      totalDurationSeconds: s.totalDurationSeconds,
      uniqueUsers: s.userCount.size,
      avgDurationSeconds: s.visitCount > 0 ? Math.round(s.totalDurationSeconds / s.visitCount) : 0,
    }));

    return list.sort((a, b) => b.totalDurationSeconds - a.totalDurationSeconds);
  }, [interactionsList]);

  const totalEngagementSeconds = React.useMemo(() => {
    return interactionsList.reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0);
  }, [interactionsList]);

  const mergedLiveInteractions = React.useMemo(
    () => mergeFeatureInteractions(interactionsList, liveInteractionsList),
    [interactionsList, liveInteractionsList]
  );

  const mergedProgressInteractions = React.useMemo(
    () => mergeFeatureInteractions(interactionsList, progressInteractionsList),
    [interactionsList, progressInteractionsList]
  );

  /**
   * The multiplayer funnel: arrived, awakened, played.
   *
   * The interaction log supplies arrivals, but not awakenings or matches — those
   * live on the profile and the room. When `multiplayer` is null the panel has
   * no numbers to show, which is a different statement from "zero played".
   */
  const multiplayerStats = React.useMemo(
    () =>
      multiplayer
        ? summariseMultiplayer(multiplayer.rooms, multiplayer.profiles, mergedLiveInteractions)
        : null,
    [multiplayer, mergedLiveInteractions]
  );

  /** Examinees sitting in the Multiplayer section right now, from presence. */
  const multiplayerOnlineNow = React.useMemo(
    () =>
      presencesList.filter(
        (p) => p.currentTab === 'live' && isUserCurrentlyOnline(p) && !isAnalyticsExcluded(p.email)
      ).length,
    [presencesList]
  );

  const awakenedHistoryRows = React.useMemo(
    () => (multiplayer ? sortProfileHistory(multiplayer.profiles) : []),
    [multiplayer]
  );

  const roomHistoryRows = React.useMemo(
    () => (multiplayer ? sortRoomHistory(multiplayer.rooms) : []),
    [multiplayer]
  );

  const progressSummary = React.useMemo(
    () =>
      summariseProgressCheckerUsage(mergedProgressInteractions, presencesList, usersList, {
        isPresenceOnline: (p) =>
          isUserCurrentlyOnline({
            isOnline: Boolean(p.isOnline),
            lastSeenAt: p.lastSeenAt ?? '',
          }),
        isEmailExcluded: isAnalyticsExcluded,
      }),
    [mergedProgressInteractions, presencesList, usersList]
  );

  const filteredProgressUsers = React.useMemo(() => {
    const q = progressSearchTerm.trim().toLowerCase();
    if (!q) return progressSummary.users;
    return progressSummary.users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.userId.toLowerCase().includes(q)
    );
  }, [progressSummary.users, progressSearchTerm]);

  const availableFeatureFilterOptions = React.useMemo(() => {
    const known = [
      'setup',
      'live',
      'flashcards',
      'progress',
      'performance',
      'leaderboard',
      'announcements',
      'scratchpad',
      'admin',
      'theme_customizer',
      'contact_admin',
      'exam_results',
      'exam_by_topics',
    ];
    const set = new Set<string>(known);
    for (const row of interactionsList) {
      if (row.featureId) set.add(row.featureId);
    }
    return Array.from(set).map((id) => ({
      id,
      label: formatFeatureLabel(id),
    }));
  }, [interactionsList]);

  const formatDurationDisplay = (seconds: number): string => {
    if (!seconds || seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  const formatShortDuration = (seconds: number): string => {
    if (!seconds || seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m`;
    return `${seconds}s`;
  };

  const formatTimeAgo = (isoDate?: string): string => {
    if (!isoDate) return 'Never';
    const diffSec = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  };

  const selectedRosterEmail = React.useMemo(() => {
    if (selectedUserForHistory === 'all') return '';
    const matched = rosterUsers.find((u) => u.uid === selectedUserForHistory);
    return (matched?.email || '').trim().toLowerCase();
  }, [rosterUsers, selectedUserForHistory]);

  const filteredInteractions = React.useMemo(() => {
    return interactionsList.filter((item) => {
      const itemEmail = (item.userEmail || '').trim().toLowerCase();
      const matchesUser =
        selectedUserForHistory === 'all' ||
        item.userId === selectedUserForHistory ||
        (itemEmail !== '' &&
          (itemEmail === selectedUserForHistory.trim().toLowerCase() ||
            (selectedRosterEmail !== '' && itemEmail === selectedRosterEmail)));
      const matchesFeature =
        selectedFeatureFilter === 'all' || item.featureId === selectedFeatureFilter;
      const q = activitySearchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        (item.userDisplayName || '').toLowerCase().includes(q) ||
        (item.userEmail || '').toLowerCase().includes(q) ||
        (item.featureName || '').toLowerCase().includes(q) ||
        (item.metadata || '').toLowerCase().includes(q);
      return matchesUser && matchesFeature && matchesSearch;
    });
  }, [interactionsList, selectedUserForHistory, selectedRosterEmail, selectedFeatureFilter, activitySearchTerm]);

  const handleUpdateMessageStatus = async (id: string, status: 'read' | 'resolved') => {
    try {
      await updateAdminMessage(id, { status });
      setMessagesList((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status } : m))
      );
    } catch (err) {
      console.error('Failed to update message status:', err);
    }
  };

  const handleSendReply = async (messageId: string) => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    const target = messagesList.find((m) => m.id === messageId);
    if (!target) return;
    setIsSubmittingReply(true);
    try {
      const updated = await replyToUserAdminMessage(target, {
        senderRole: 'admin',
        senderName: profile?.displayName || user?.email || 'Administrator',
        text: trimmed,
      });
      setMessagesList((prev) =>
        sortMessagesByLatestActivity(
          prev.map((m) => (m.id === messageId ? updated : m))
        )
      );
      setReplyingToId(null);
      setReplyText('');
    } catch (err) {
      console.error('Failed to submit reply:', err);
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this message from the inbox?')) return;
    try {
      await deleteAdminMessage(id);
      setMessagesList((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error('Failed to delete message:', err);
    }
  };

  useEffect(() => {
    // Nothing is fetched for a non-admin: the guard is here as well as at the
    // render site so that even a stray mount cannot pull every account's email,
    // role and feature history over the wire.
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    loadData();
    const unsubPresence = subscribeUserPresence((updatedList) => {
      setPresencesList(excludeAnalyticsAccounts(updatedList));
    });
    const unsubInteractions = subscribeFeatureInteractions((updatedList) => {
      setInteractionsList(excludeAnalyticsAccounts(updatedList));
    }, 1000);
    const unsubLiveInteractions = subscribeFeatureInteractionsByFeature(
      LIVE_FEATURE_ID,
      (updatedList) => {
        setLiveInteractionsList(excludeAnalyticsAccounts(updatedList));
      },
      5000
    );
    const unsubProgressInteractions = subscribeFeatureInteractionsByFeature(
      PROGRESS_FEATURE_ID,
      (updatedList) => {
        setProgressInteractionsList(excludeAnalyticsAccounts(updatedList));
      },
      5000
    );
    const unsubMultiplayer = subscribeMultiplayerSnapshot((snapshot) => {
      setMultiplayer(snapshot);
    });
    return () => {
      unsubPresence();
      unsubInteractions();
      unsubLiveInteractions();
      unsubProgressInteractions();
      unsubMultiplayer();
    };
  }, [isAdmin, user?.uid]);

  useEffect(() => {
    if (isAdmin && (adminSection === 'activity' || adminSection === 'all')) {
      void loadData();
    }
  }, [isAdmin, adminSection]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim() || !newUserEmail.includes('@')) return;

    setIsAddingUser(true);
    setAddUserSuccess(null);
    try {
      const created = await registerUserByAdmin(newUserEmail.trim(), newUserName.trim() || undefined);
      setAddUserSuccess(`Successfully added account ${created.email} (${created.role.toUpperCase()})`);
      setNewUserEmail('');
      setNewUserName('');
      await loadData();
      setTimeout(() => {
        setIsAddUserModalOpen(false);
        setAddUserSuccess(null);
      }, 1200);
    } catch (err) {
      console.error('Failed to create user:', err);
    } finally {
      setIsAddingUser(false);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;

    setIsPostingAnn(true);
    setAnnSuccessMsg(null);
    try {
      const inChargeVal = annInCharge.trim();
      const createdId = await createAnnouncement({
        title: annTitle.trim(),
        message: annMessage.trim(),
        category: annCategory,
        priority: annPriority,
        isPinned: annPinned,
        isActive: true,
        authorEmail: designatedAdminEmail,
        authorName: inChargeVal ? `Admin (In Charge: ${inChargeVal})` : 'Admin',
        inCharge: inChargeVal || undefined,
      });

      if (createdId) {
        setAnnSuccessMsg('Official announcement broadcasted to all examinees successfully!');
        setAnnTitle('');
        setAnnMessage('');
        setAnnInCharge('');
        setAnnPinned(false);
        const updated = await fetchAnnouncements(false);
        setAnnAnnouncementsList(updated);
        setTimeout(() => setAnnSuccessMsg(null), 3500);
      }
    } catch (err) {
      console.error('Failed to post announcement:', err);
    } finally {
      setIsPostingAnn(false);
    }
  };

  const setAnnAnnouncementsList = (list: SystemAnnouncement[]) => {
    setAnnouncementsList(list);
  };

  const handleToggleAnnouncement = async (id: string, currentActive: boolean) => {
    try {
      await updateAnnouncement(id, { isActive: !currentActive });
      const updated = await fetchAnnouncements(false);
      setAnnouncementsList(updated);
    } catch (e) {
      console.error('Error toggling announcement:', e);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this announcement?')) return;
    try {
      await deleteAnnouncement(id);
      const updated = await fetchAnnouncements(false);
      setAnnouncementsList(updated);
    } catch (e) {
      console.error('Error deleting announcement:', e);
    }
  };

  const filteredUsers = rosterUsers.filter((u) => {
    const q = searchTerm.toLowerCase();
    if (!q) return true;
    const presence = getUserPresence(u.uid, u.email);
    const featureDisplay = resolvePresenceFeatureDisplay(presence);
    return (
      (u.email || '').toLowerCase().includes(q) ||
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.role || '').toLowerCase().includes(q) ||
      featureDisplay.title.toLowerCase().includes(q) ||
      (featureDisplay.detail || '').toLowerCase().includes(q)
    );
  });

  /*
   * Ordering for the roster.
   *
   * Timestamps are ISO-8601 strings, so a lexicographic compare is a
   * chronological one and needs no Date objects. Presence outranks the stored
   * timestamps for the "online" order because `lastSeenAt` is written by the
   * heartbeat and is fresher than `lastLoginAt`, which only moves on sign-in.
   */
  const lastSeenAt = (u: UserProfile): string =>
    getUserPresence(u.uid, u.email)?.lastSeenAt || u.lastLoginAt || '';
  const presenceRank = (u: UserProfile): number =>
    isUserOnline(u.uid, u.email) ? 2 : isUserIdleNow(u.uid, u.email) ? 1 : 0;

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    if (userSort === 'name') {
      return (a.displayName || a.email || '').localeCompare(
        b.displayName || b.email || '',
        undefined,
        { sensitivity: 'base' }
      );
    }
    if (userSort === 'registered') {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    }
    if (userSort === 'active') {
      return lastSeenAt(b).localeCompare(lastSeenAt(a));
    }
    // 'online': present first, then idle, then everyone else — each group by
    // most recent activity, so the list reads as a live queue.
    const byPresence = presenceRank(b) - presenceRank(a);
    return byPresence !== 0 ? byPresence : lastSeenAt(b).localeCompare(lastSeenAt(a));
  });

  // Calculate statistics
  const totalUsers = rosterUsers.length;
  const adminUsersCount = rosterUsers.filter(
    (u) => u.role === 'admin' || u.email.toLowerCase() === designatedAdminEmail.toLowerCase()
  ).length;
  const standardUsersCount = totalUsers - adminUsersCount;

  // Who actually holds admin, and how each of them got it. `nonGoogle` marks an
  // account minted by one of the local sign-in shortcuts — no Firebase Auth
  // user, no Google identity, just a document whose UID is not a Firebase UID.
  const adminAccounts = listAdminAccounts(usersList);
  const revocableAdmins = adminAccounts.filter((a) => a.action !== 'keep');

  const handleRevokeNonGoogleAdmins = async () => {
    setIsRevoking(true);
    try {
      const result = await revokeNonGoogleAdmins(usersList);
      setRevokeReport(result);
      if (result.removed.length > 0) {
        const gone = new Set(result.removed.map((a) => a.uid));
        const demoted = new Set(result.removed.filter((a) => a.action === 'demote').map((a) => a.uid));
        setUsersList((prev) =>
          prev
            .filter((u) => !gone.has(u.uid) || demoted.has(u.uid))
            .map((u) => (demoted.has(u.uid) ? { ...u, role: 'user' as const } : u))
        );
      }
    } finally {
      setIsRevoking(false);
    }
  };

  const unreadMessagesCount = messagesList.filter((m) => m.status === 'unread').length;
  const donationMessagesCount = messagesList.filter((m) => m.category === 'Admin Donation').length;
  // Only "open" is a backlog. A report already under review is being handled, so
  // counting it too would leave a badge that never clears.
  const openReportCount = questionReportsList.filter((r) => r.status === 'open').length;
  const repliedMessagesCount = messagesList.filter((m) => hasAnyAdminReply(m)).length;

  const filteredMessages = messagesList.filter((m) => {
    const q = inboxSearch.toLowerCase();
    const threadMatch =
      !q ||
      normalizeMessageThread(m).some(
        (entry) =>
          entry.text.toLowerCase().includes(q) ||
          entry.senderName.toLowerCase().includes(q)
      );
    const matchesSearch =
      !q ||
      (m.senderName || '').toLowerCase().includes(q) ||
      (m.senderEmail || '').toLowerCase().includes(q) ||
      (m.subject || '').toLowerCase().includes(q) ||
      (m.message || '').toLowerCase().includes(q) ||
      threadMatch;

    if (!matchesSearch) return false;

    if (inboxCategoryFilter === 'unread') return m.status === 'unread';
    if (inboxCategoryFilter === 'Admin Donation') return m.category === 'Admin Donation';
    if (inboxCategoryFilter === 'replied') return hasAnyAdminReply(m);
    return true;
  });

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto pb-20">
        <div
          className="rounded-3xl p-8 border shadow-2xl text-center space-y-4"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-rose-400" />
          </div>
          <h2 className="font-arnie text-xl font-bold text-white">Administrator access only</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            This area holds every account&apos;s email, role and feature history. Only the
            administrator may open it.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Top Banner */}
      <div
        className="rounded-3xl p-6 sm:p-8 border shadow-2xl relative overflow-hidden"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: themeConfig.border,
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>RBAC System Control • Super Administrator</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-arnie text-white flex items-center space-x-2">
              <span>Admin Management Center</span>
            </h1>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Designated Super Administrator: <strong className="text-emerald-400 font-mono">System Administrator (Verified)</strong>.
              All other Google accounts registered in the database are assigned standard candidate examinee permissions.
            </p>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={() => setIsAddUserModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center space-x-2 shadow-lg transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Candidate Email</span>
            </button>

            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono flex items-center space-x-2 border border-slate-700 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Records</span>
            </button>
          </div>
        </div>

        {/* Current logged in status badge */}
        {(() => {
          const authSession = describeFirebaseAuthSession(user, profile);
          const errorList = Object.entries(collectionErrors);
          const blockingDbError =
            (firestoreHealth && firestoreHealth.kind !== 'connected' ? firestoreHealth : null) ??
            errorList.find(([, d]) => d.kind === 'not-found' || d.kind === 'offline' || d.kind === 'quota-exceeded')?.[1] ??
            errorList[0]?.[1] ??
            null;
          const dbStatusLabel = !firestoreHealth
            ? 'Checking…'
            : blockingDbError
              ? blockingDbError.summary
              : 'Connected';
          const dbStatusTone = !firestoreHealth
            ? 'text-slate-300'
            : !blockingDbError
              ? 'text-emerald-400'
              : blockingDbError.kind === 'permission-denied'
                ? 'text-amber-400'
                : 'text-rose-400';

          return (
            <>
              <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center space-x-3">
                  {profile?.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      className="w-9 h-9 rounded-full ring-2 ring-emerald-500"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                      {profile?.displayName?.[0] || 'A'}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-white">{profile?.displayName || 'Administrator'}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        ADMIN
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">System Administrator Account</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-400">
                  <span>
                    Auth:{' '}
                    <strong className={authSession.isFirebaseAuthenticated ? 'text-white' : 'text-amber-300'}>
                      {authSession.label}
                    </strong>
                  </span>
                  <span>
                    Database:{' '}
                    <strong className="text-cyan-400">
                      Cloud Firestore ({FIREBASE_CONFIG_INFO.databaseId})
                    </strong>
                  </span>
                  <span>
                    Status:{' '}
                    <strong data-testid="admin-db-status" className={dbStatusTone}>
                      {dbStatusLabel}
                    </strong>
                  </span>
                </div>
              </div>

              {blockingDbError && (
                <div
                  data-testid="admin-firestore-diagnostic"
                  className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="font-bold text-rose-500">
                        Cloud Firestore Issue: {blockingDbError.summary}
                      </p>
                      <p
                        className="text-[11.5px] leading-relaxed"
                        style={{ color: themeConfig.textPrimary }}
                      >
                        {blockingDbError.detail}
                      </p>
                      {errorList.length > 0 && (
                        <p
                          className="text-[11px] font-mono"
                          style={{ color: themeConfig.textSecondary }}
                        >
                          Affected collections: {errorList.map(([name]) => name).join(', ')}
                        </p>
                      )}
                      {!authSession.isFirebaseAuthenticated && (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <span
                            className="text-[11px] font-medium"
                            style={{ color: themeConfig.textSecondary }}
                          >
                            Admin-only collections (Question Reports, Admin Inbox) also require an active Firebase Auth sign-in.
                          </span>
                          <button
                            type="button"
                            onClick={() => void signIn()}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                          >
                            Sign in with Google
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* Admin Management Section Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setAdminSection('inbox')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              adminSection === 'inbox'
                ? 'bg-amber-500 text-slate-950 shadow-lg scale-102 font-black'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Admin Inbox</span>
            {messagesList.filter((m) => m.status === 'unread').length > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                adminSection === 'inbox' ? 'bg-slate-950 text-amber-300' : 'bg-amber-500 text-slate-950'
              }`}>
                {messagesList.filter((m) => m.status === 'unread').length} New
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminSection('reports')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              adminSection === 'reports'
                ? 'bg-amber-500 text-slate-950 shadow-lg scale-102 font-black'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Flag className="w-4 h-4 text-rose-400" />
            <span>Question Reports</span>
            {openReportCount > 0 ? (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                adminSection === 'reports' ? 'bg-slate-950 text-rose-300' : 'bg-rose-500 text-slate-950'
              }`}>
                {openReportCount} Open
              </span>
            ) : (
              <span className="text-[10px] opacity-75 font-mono">({questionReportsList.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminSection('users')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              adminSection === 'users'
                ? 'bg-amber-500 text-slate-950 shadow-lg scale-102 font-black'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>User Accounts Roster</span>
            <span className="text-[10px] opacity-75 font-mono">({rosterUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminSection('activity')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              adminSection === 'activity'
                ? 'bg-amber-500 text-slate-950 shadow-lg scale-102 font-black'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Feature Analytics &amp; Presence</span>
            {onlineUsersCount > 0 ? (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-slate-950">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping" />
                {onlineUsersCount} Online
              </span>
            ) : (
              <span className="text-[10px] opacity-75 font-mono">({interactionsList.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminSection('announcements')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              adminSection === 'announcements'
                ? 'bg-amber-500 text-slate-950 shadow-lg scale-102 font-black'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Announcements</span>
            <span className="text-[10px] opacity-75 font-mono">({announcementsList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminSection('features')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              adminSection === 'features'
                ? 'bg-amber-500 text-slate-950 shadow-lg scale-102 font-black'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Feature Access</span>
            <span
              title={`By topics: ${
                topicUnlocked === null ? 'checking' : topicUnlocked ? 'open' : 'locked'
              } · Individual topics locked: ${lockedTopicIds.length} · Multiplayer: ${
                liveUnlocked === null ? 'checking' : liveUnlocked ? 'open' : 'locked'
              }`}
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                topicUnlocked && liveUnlocked && lockedTopicIds.length === 0
                  ? adminSection === 'features'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-emerald-500/20 text-emerald-300'
                  : adminSection === 'features'
                    ? 'bg-slate-950 text-amber-300'
                    : 'bg-slate-800 text-slate-400'
              }`}
            >
              {topicUnlocked === null || liveUnlocked === null
                ? '…'
                : topicUnlocked && liveUnlocked
                ? lockedTopicIds.length > 0
                  ? `${lockedTopicIds.length} topic${lockedTopicIds.length === 1 ? '' : 's'} locked`
                  : 'Open'
                : topicUnlocked === false && liveUnlocked === false
                ? 'Locked'
                : '1 locked'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAdminSection('all')}
            className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              adminSection === 'all'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span>All Sections</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-mono hidden sm:block">
          Reviewee messages appear in real time
        </div>
      </div>

      {/* SECTION 1: Admin Inbox (Examinee Messages & Material Requests & GCash Donations) */}
      {(adminSection === 'inbox' || adminSection === 'all') && (
        <div
          className="rounded-3xl border p-6 shadow-xl space-y-6 animate-in fade-in"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold">
                <Inbox className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-white text-lg">Admin Inbox</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {unreadMessagesCount} Unread
                  </span>
                  {donationMessagesCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 flex items-center gap-1">
                      <Heart className="w-3 h-3 text-rose-400" />
                      {donationMessagesCount} GCash Donation{donationMessagesCount > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Examinee inquiries, Gillesania review question bank requests, GCash donation notes &amp; replies
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Inbox</span>
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={inboxSearch}
                onChange={(e) => setInboxSearch(e.target.value)}
                placeholder="Search messages by sender, email, subject, or message text..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setInboxCategoryFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  inboxCategoryFilter === 'all'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                All ({messagesList.length})
              </button>

              <button
                type="button"
                onClick={() => setInboxCategoryFilter('unread')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  inboxCategoryFilter === 'unread'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-900 text-amber-400 hover:text-amber-300 border border-amber-500/30'
                }`}
              >
                Unread ({unreadMessagesCount})
              </button>

              <button
                type="button"
                onClick={() => setInboxCategoryFilter('Admin Donation')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                  inboxCategoryFilter === 'Admin Donation'
                    ? 'bg-pink-500 text-white font-bold'
                    : 'bg-slate-900 text-pink-300 hover:text-white border border-pink-500/30'
                }`}
              >
                <Heart className="w-3 h-3 text-rose-400" />
                <span>GCash ({donationMessagesCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setInboxCategoryFilter('replied')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  inboxCategoryFilter === 'replied'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-900 text-emerald-400 hover:text-white border border-emerald-500/30'
                }`}
              >
                Replied ({repliedMessagesCount})
              </button>
            </div>
          </div>

          {/* Messages List */}
          {filteredMessages.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs bg-slate-900/40 rounded-2xl border border-slate-800/80">
              <Inbox className="w-8 h-8 text-slate-500 mx-auto mb-2 opacity-60" />
              <p className="font-semibold text-slate-300">
                {collectionErrors.userMessages && messagesList.length === 0
                  ? `Unable to load Admin Inbox (${collectionErrors.userMessages.summary})`
                  : 'No Messages Found'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 max-w-md mx-auto">
                {collectionErrors.userMessages && messagesList.length === 0
                  ? collectionErrors.userMessages.detail
                  : messagesList.length === 0
                    ? 'Messages submitted by examinees appear here in real time.'
                    : 'No messages match your current search or filter criteria.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[580px] overflow-y-auto pr-1">
              {filteredMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 ${
                    msg.status === 'unread'
                      ? 'bg-amber-500/5 border-amber-500/40 shadow-lg'
                      : msg.status === 'resolved'
                      ? 'bg-slate-950/40 border-slate-800/60'
                      : 'bg-slate-900/60 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                          msg.status === 'unread'
                            ? 'bg-amber-500 text-slate-950'
                            : msg.status === 'resolved'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {msg.status.toUpperCase()}
                      </span>

                      {msg.category === 'Admin Donation' ? (
                        <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 flex items-center gap-1">
                          <Heart className="w-3 h-3 text-rose-400" />
                          <span>Admin Donation (GCash)</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                          {msg.category}
                        </span>
                      )}

                      <span className="text-[11px] font-mono text-slate-300">
                        From: <strong className="text-white">{msg.senderName}</strong>
                        {msg.senderEmail && (
                          <span className="text-slate-400 ml-1">({msg.senderEmail})</span>
                        )}
                      </span>
                    </div>

                    <span className="text-[11px] text-slate-500 font-mono">
                      {new Date(msg.createdAt).toLocaleDateString()} {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>{msg.subject}</span>
                    </h4>
                    <div className="space-y-2">
                      {normalizeMessageThread(msg).map((entry, idx) =>
                        entry.senderRole === 'admin' ? (
                          <div
                            key={entry.id}
                            className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-xs text-emerald-300 font-bold gap-2 flex-wrap">
                              <span className="flex items-center gap-1.5">
                                <CornerDownRight className="w-4 h-4 text-emerald-400" />
                                <span>{entry.senderName || 'Administrator'} (Reply)</span>
                              </span>
                              {entry.createdAt && (
                                <span className="text-[10px] font-mono text-emerald-400/80">
                                  {new Date(entry.createdAt).toLocaleString([], {
                                    dateStyle: 'short',
                                    timeStyle: 'short',
                                  })}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-emerald-100 whitespace-pre-line leading-relaxed pl-5 font-sans">
                              {entry.text}
                            </p>
                          </div>
                        ) : (
                          <div
                            key={entry.id}
                            className={`p-3.5 rounded-xl border font-sans space-y-1 ${
                              idx === 0
                                ? 'bg-slate-950/60 border-slate-800/80'
                                : 'bg-cyan-500/10 border-cyan-500/30 ml-3'
                            }`}
                          >
                            {idx > 0 && (
                              <div className="flex items-center justify-between text-[11px] text-cyan-300 font-bold gap-2 flex-wrap">
                                <span className="flex items-center gap-1.5">
                                  <CornerDownRight className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>{entry.senderName} (Follow-up)</span>
                                </span>
                                {entry.createdAt && (
                                  <span className="text-[10px] font-mono text-cyan-300/75">
                                    {new Date(entry.createdAt).toLocaleString([], {
                                      dateStyle: 'short',
                                      timeStyle: 'short',
                                    })}
                                  </span>
                                )}
                              </div>
                            )}
                            <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                              {entry.text}
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  </div>

                  {/* Reply Form */}
                  {replyingToId === msg.id && (
                    <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/40 space-y-3 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <Send className="w-3.5 h-3.5" />
                          <span>Reply to {msg.senderName} ({msg.senderEmail || 'In-App User'}):</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(null);
                            setReplyText('');
                          }}
                          className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Quick snippets */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] text-slate-400 font-mono">Quick replies:</span>
                        <button
                          type="button"
                          onClick={() => setReplyText('Thank you for reaching out! We have noted your request and will incorporate more board exam practice questions soon.')}
                          className="px-2 py-0.5 rounded text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                        >
                          Question Request
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplyText('Thank you for reporting this issue. We have reviewed the problem and verified the solution.')}
                          className="px-2 py-0.5 rounded text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                        >
                          Bug Fix
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplyText('Thank you so much for your voluntary support and GCash donation! It directly helps maintain the platform hosting.')}
                          className="px-2 py-0.5 rounded text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                        >
                          GCash Thanks
                        </button>
                      </div>

                      <textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`Write your reply to ${msg.senderName}...`}
                        className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 resize-none font-sans leading-relaxed"
                      />

                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-[10px] text-slate-500">
                          Examinee will see your reply in their &quot;Replies&quot; tab.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingToId(null);
                              setReplyText('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isSubmittingReply || !replyText.trim()}
                            onClick={() => handleSendReply(msg.id)}
                            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{isSubmittingReply ? 'Sending...' : 'Send Reply'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions Footer */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {replyingToId !== msg.id && (
                        <button
                          type="button"
                          data-testid={`admin-reply-btn-${msg.id}`}
                          onClick={() => {
                            setReplyingToId(msg.id);
                            setReplyText('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                        >
                          <CornerDownRight className="w-3.5 h-3.5" />
                          <span>Reply</span>
                        </button>
                      )}
                      {(msg.senderEmail || msg.userId) && (
                        <button
                          type="button"
                          onClick={() => openRecordRecoveryFromMessage(msg)}
                          className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                          title="Inspect cloud backups, split UIDs, and re-link past exam attempts for this sender"
                        >
                          <Database className="w-3.5 h-3.5" />
                          <span>Check Records</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      {msg.status !== 'read' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateMessageStatus(msg.id, 'read')}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Mark as Read
                        </button>
                      )}
                      {msg.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateMessageStatus(msg.id, 'resolved')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>Mark Resolved</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(msg.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Delete message from inbox"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: User Accounts Directory */}
      {(adminSection === 'users' || adminSection === 'all') && (
        <div className="space-y-6 animate-in fade-in">
          {/* Metrics Row (Community & Examination Participation Statistics) */}
          <CommunityStatsCards
        totalUsers={totalUsers}
        standardUsersCount={standardUsersCount}
        adminUsersCount={adminUsersCount}
        attemptsCount={attemptsList.length}
        loading={loading}
      />

      {/* User Directory Table */}
      <div
        className="rounded-3xl p-6 border shadow-2xl"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-bold font-arnie text-white flex items-center space-x-2">
              <Users className="w-5 h-5 text-indigo-400" />
              <span>Registered Accounts &amp; Email Roster</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Role permissions: The designated Super Administrator possesses administrative privileges. All other accounts are standard users.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <div className="relative">
              <ArrowUpDown className="w-4 h-4 absolute left-3 top-2.5 text-slate-500 pointer-events-none" />
              <select
                value={userSort}
                onChange={(e) => setUserSort(e.target.value as typeof userSort)}
                title="Order the roster"
                aria-label="Order the roster"
                className="pl-9 pr-7 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer appearance-none"
              >
                <option value="online">Online now first</option>
                <option value="active">Recently active</option>
                <option value="registered">Recently registered</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by email, name, or role..."
                className="pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsAddUserModalOpen(true)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-colors cursor-pointer"
              title="Add User"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRevokeReport(null);
                setIsAdminAuditOpen((v) => !v);
              }}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                revocableAdmins.length > 0
                  ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Audit administrator accounts"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isAdminAuditOpen && (
          <div className="mb-5 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white font-arnie">
                  Administrator roster ({adminAccounts.length})
                </h3>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  A real Firebase account has a long alphanumeric UID with no separators. Anything
                  carrying <span className="font-mono">-</span> or{' '}
                  <span className="font-mono">_</span> —{' '}
                  <span className="font-mono">local_…</span>,{' '}
                  <span className="font-mono">manual_…</span>,{' '}
                  <span className="font-mono">admin-…</span>,{' '}
                  <span className="font-mono">google-uid-…</span> — was minted by this app and has no
                  Google identity behind it. Where such a row duplicates an address that also has a
                  real account it is deleted; where it is the only account at that address it is
                  demoted to a standard user instead, keeping its profile, attempts and history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminAuditOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label="Close admin audit"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              {adminAccounts.length === 0 ? (
                <p className="text-xs text-slate-400">No administrator accounts found.</p>
              ) : (
                adminAccounts.map((a) => (
                  <div
                    key={a.uid}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${
                      a.action === 'keep'
                        ? 'border-emerald-500/25 bg-emerald-500/5'
                        : 'border-rose-500/30 bg-rose-500/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white truncate">{a.displayName}</span>
                        {a.action === 'keep' ? (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 font-mono">
                            GOOGLE
                          </span>
                        ) : (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/40 font-mono">
                            NO GOOGLE
                          </span>
                        )}
                        {a.action === 'delete' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600 font-mono">
                            DUPLICATE · WILL BE DELETED
                          </span>
                        )}
                        {a.action === 'demote' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600 font-mono">
                            ONLY ACCOUNT · WILL BE DEMOTED
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                        {a.email} · {a.uid.length > 26 ? `${a.uid.slice(0, 26)}…` : a.uid}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {revokeReport && (
              <div
                className={`mt-3 rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                  revokeReport.failed.length > 0
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Cleaned up {revokeReport.removed.length} non-Google administrator
                  {revokeReport.removed.length === 1 ? '' : 's'}
                  {revokeReport.removed.length > 0
                    ? ` (${revokeReport.removed.filter((a) => a.action === 'delete').length} duplicate${
                        revokeReport.removed.filter((a) => a.action === 'delete').length === 1 ? '' : 's'
                      } deleted, ${revokeReport.removed.filter((a) => a.action === 'demote').length} demoted)`
                    : ''}
                  .
                </div>
                {revokeReport.removed.length > 0 && (
                  <div className="font-mono mt-1 opacity-90">
                    {revokeReport.removed
                      .map((a) => `${a.email} [${a.uid.length > 18 ? `${a.uid.slice(0, 18)}…` : a.uid}]`)
                      .join(', ')}
                  </div>
                )}
                {revokeReport.failed.length > 0 && (
                  <div className="mt-1">
                    <span className="font-bold">Could not clean up:</span>{' '}
                    <span className="font-mono">
                      {revokeReport.failed.map((f) => `${f.email} (${f.error})`).join('; ')}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={isRevoking || revocableAdmins.length === 0}
                onClick={handleRevokeNonGoogleAdmins}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  isRevoking || revocableAdmins.length === 0
                    ? 'bg-slate-800/60 text-slate-500 border-slate-800 cursor-not-allowed'
                    : 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-500/50 cursor-pointer'
                }`}
              >
                {isRevoking
                  ? 'Cleaning up…'
                  : revocableAdmins.length === 0
                  ? 'No non-Google admins to remove'
                  : `Remove ${revocableAdmins.length} non-Google admin account${
                      revocableAdmins.length === 1 ? '' : 's'
                    }`}
              </button>
              <span className="text-[10px] text-slate-500">
                Duplicates are deleted; a sole account is demoted, never deleted.
              </span>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 font-mono uppercase text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Account / Display Name</th>
                <th className="py-3 px-4">Live Status</th>
                <th className="py-3 px-4">Current / Last Feature</th>
                <th className="py-3 px-4">Google Email</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Feature History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-sans">
              {sortedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No matching accounts found.
                  </td>
                </tr>
              ) : (
                sortedUsers.map((u) => {
                  const isUserAdminAccount =
                    u.role === 'admin' || u.email.toLowerCase() === designatedAdminEmail.toLowerCase();
                  const presence = getUserPresence(u.uid, u.email);
                  const isOnline = isUserCurrentlyOnline(presence);
                  const isIdle = isUserIdle(presence);
                  const isTracked = !isAnalyticsExcluded(u.email);
                  const userInteractions = interactionsList.filter(
                    (i) => i.userId === u.uid || (i.userEmail && i.userEmail.toLowerCase() === u.email.toLowerCase())
                  );
                  const userTotalSeconds = userInteractions.reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0);

                  return (
                    <tr
                      key={u.uid || u.email}
                      className={`transition-colors ${
                        isOnline
                          ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                          : isUserAdminAccount
                          ? 'bg-amber-500/5 hover:bg-amber-500/10'
                          : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <td className="py-3.5 px-4 flex items-center space-x-3">
                        {u.photoURL ? (
                          <img
                            src={u.photoURL}
                            alt={u.displayName}
                            className={`w-8 h-8 rounded-full ${isOnline ? 'ring-2 ring-emerald-500' : ''}`}
                          />
                        ) : (
                          <div
                            className={`w-8 h-8 rounded-full font-bold flex items-center justify-center text-xs ${
                              isOnline
                                ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-400'
                                : isUserAdminAccount
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {(u.displayName || u.email || 'U')[0].toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white block">
                              {u.displayName || (isUserAdminAccount ? 'Derrick Darrack (Admin)' : 'Candidate Examinee')}
                            </span>
                            {isOnline && (
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Online right now" />
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-mono ${
                              isUserAdminAccount ? 'text-amber-400' : 'text-slate-400'
                            }`}
                          >
                            UID: {u.uid.substring(0, 18)}...
                            {/* The roster can be ordered by registration date, so
                                the date has to be visible for that order to mean
                                anything. */}
                            <span className="text-slate-500">
                              {' '}
                              · joined {formatTimeAgo(u.createdAt)}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {!isTracked ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-900 text-slate-500 border border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-600 inline-block" />
                            <span>NOT TRACKED</span>
                          </span>
                        ) : isOnline ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                            <span>ONLINE</span>
                          </span>
                        ) : isIdle ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                            <span>IDLE</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-400 border border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500 inline-block" />
                            <span>OFFLINE</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs max-w-[280px]">
                        {(() => {
                          const featureDisplay = resolvePresenceFeatureDisplay(presence);
                          return (
                            <>
                              <span className={`font-semibold block leading-snug ${isOnline ? 'text-emerald-300' : 'text-slate-200'}`}>
                                {featureDisplay.title}
                              </span>
                              {featureDisplay.detail && (
                                <span className="text-[11px] text-amber-300/90 font-medium block mt-0.5 leading-snug break-words">
                                  {featureDisplay.detail}
                                </span>
                              )}
                            </>
                          );
                        })()}
                        <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                          {!isTracked
                            ? 'Excluded from analytics'
                            : isOnline
                              ? 'Active right now'
                              : isIdle
                                ? `Idle for ${Math.max(
                                    1,
                                    Math.floor(
                                      (Date.now() -
                                        new Date(presence?.lastActivityAt || presence?.lastSeenAt || Date.now()).getTime()) /
                                        60000
                                    )
                                  )} min — marked offline`
                                : `Last seen: ${formatTimeAgo(presence?.lastSeenAt || u.lastLoginAt)}`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium">
                        <span className={isUserAdminAccount ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                          {u.email}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {isUserAdminAccount ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            <ShieldCheck className="w-3 h-3" />
                            <span>ADMIN</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <Users className="w-3 h-3" />
                            <span>USER</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserForHistory(u.uid);
                              setAdminSection('activity');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-slate-300 border border-slate-700 transition-all cursor-pointer flex items-center gap-1.5 font-bold text-[11px]"
                            title="View detailed feature interaction history & time spent"
                          >
                            <History className="w-3.5 h-3.5 text-amber-400" />
                            <span>{userTotalSeconds > 0 ? formatShortDuration(userTotalSeconds) : '0s'} ({userInteractions.length})</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`roster-records-${u.uid}`}
                            onClick={() => void openRecordRecovery(u)}
                            className="px-2.5 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 transition-all cursor-pointer flex items-center gap-1 font-bold text-[11px]"
                            title="Inspect study backups, split UIDs, and re-link records"
                          >
                            <Database className="w-3.5 h-3.5" />
                            <span>Records</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}

      {/* SECTION: User Feature Interactions & Presence Analytics (ADMIN ONLY) */}
      {(adminSection === 'activity' || adminSection === 'all') && (
        <div className="space-y-6 animate-in fade-in">
          {/* Top Banner */}
          <div
            className="rounded-3xl p-6 border shadow-2xl relative overflow-hidden"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    REAL-TIME FEATURE &amp; PRESENCE MONITOR
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Admin Only</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black font-arnie text-white">
                  Examinee Feature Usage &amp; Interaction Analytics
                </h2>
                <p className="text-xs text-slate-300 max-w-2xl">
                  Analyze which review features (Exam Simulator, Scratchpad, Formula Cards, Performance Review, etc.) are most visited and used by reviewees, how long they stay on each feature, and whether they are online right now.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={loadData}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                  title="Refresh activity logs and presence data"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh Activity</span>
                </button>
              </div>
            </div>

            <div
              className="absolute -right-8 -bottom-8 w-64 h-64 rounded-full blur-3xl opacity-15 pointer-events-none"
              style={{ backgroundColor: themeConfig.accent }}
            />
          </div>

          {/* 4 Analytics Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Live Online Now */}
            <div
              className="rounded-2xl p-5 border relative overflow-hidden flex flex-col justify-between"
              style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Live Online Examinees
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                    <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                  </span>
                </div>
                <div className="text-3xl font-black font-arnie text-white mt-2 flex items-baseline gap-2">
                  <span>{onlineUsersCount}</span>
                  <span className="text-xs font-sans font-bold text-emerald-400">Online Now</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                {onlineUsersCount > 0
                  ? `${onlineUsersCount} examinee${onlineUsersCount > 1 ? 's' : ''} currently active on the platform`
                  : 'No active examinees connected in the past 2 minutes'}
                {idleUsersCount > 0 && (
                  <>
                    {' '}
                    <span className="text-amber-400/90">
                      · {idleUsersCount} idle {PRESENCE_IDLE_TIMEOUT_MINUTES}+ min, marked offline
                    </span>
                  </>
                )}
                <span className="block mt-1 text-slate-500">Administrator activity is never counted.</span>
              </p>
            </div>

            {/* Card 2: Total Engagement Time */}
            <div
              className="rounded-2xl p-5 border relative overflow-hidden flex flex-col justify-between"
              style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Total Time Spent
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center">
                    <Clock className="w-4 h-4 text-cyan-400" />
                  </span>
                </div>
                <div className="text-3xl font-black font-arnie text-white mt-2">
                  {formatShortDuration(totalEngagementSeconds)}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                Cumulative review session duration logged across all examinees
              </p>
            </div>

            {/* Card 3: Total Feature Interactions */}
            <div
              className="rounded-2xl p-5 border relative overflow-hidden flex flex-col justify-between"
              style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Total Feature Visits
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                  </span>
                </div>
                <div className="text-3xl font-black font-arnie text-white mt-2">
                  {interactionsList.length}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                Recorded feature launches and focus intervals
              </p>
            </div>

            {/* Card 4: Most Popular Feature */}
            <div
              className="rounded-2xl p-5 border relative overflow-hidden flex flex-col justify-between"
              style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    #1 Most Visited Feature
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-300 flex items-center justify-center">
                    <Award className="w-4 h-4 text-purple-400" />
                  </span>
                </div>
                <div className="text-base sm:text-lg font-black font-arnie text-amber-400 mt-2 truncate">
                  {featureStats[0]?.featureName || 'Exam Simulator'}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                {featureStats[0]
                  ? `${featureStats[0].visitCount} visits • ${formatShortDuration(featureStats[0].totalDurationSeconds)}`
                  : 'Awaiting feature interactions'}
              </p>
            </div>
          </div>

          {/* Multiplayer & Guild Arena funnel */}
          <div
            className="rounded-3xl p-6 border shadow-2xl space-y-4"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold font-arnie text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-fuchsia-400" />
                  <span>Multiplayer &amp; Guild Arena</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Three stages, three different counts: who arrived, who awakened an adventurer, and which rooms
                  became real matches.
                </p>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-400 shrink-0">
                {multiplayerOnlineNow} in the section now
              </span>
            </div>

            {!multiplayerStats ? (
              <div className="p-8 text-center text-slate-400 text-xs bg-slate-900/40 rounded-2xl border border-slate-800/80">
                <Trophy className="w-8 h-8 text-slate-500 mx-auto mb-2 opacity-60" />
                <p className="font-semibold text-slate-300">Multiplayer Numbers Unavailable</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Rooms and adventurer profiles are administrator-only listings. Publish the current
                  Firestore rules to let this account read them.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Stage 1: visited */}
                  <div
                    className="rounded-2xl p-4 border"
                    style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        Visited Multiplayer
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-300 flex items-center justify-center">
                        <Radio className="w-4 h-4 text-sky-400" />
                      </span>
                    </div>
                    <div className="text-3xl font-black font-arnie text-white mt-2 flex items-baseline gap-2">
                      <span>{multiplayerStats.visitedUsers}</span>
                      <span className="text-xs font-sans font-bold text-sky-300">examinees</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                      {multiplayerStats.visits} visits ·{' '}
                      {formatShortDuration(multiplayerStats.timeSeconds)} inside the section
                    </p>
                  </div>

                  {/* Stage 2: awakened */}
                  <div
                    className="rounded-2xl p-4 border"
                    style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        Awakened Adventurers
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-fuchsia-500/20 text-fuchsia-300 flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-fuchsia-400" />
                      </span>
                    </div>
                    <div className="text-3xl font-black font-arnie text-white mt-2 flex items-baseline gap-2">
                      <span>{multiplayerStats.awakened}</span>
                      <span className="text-xs font-sans font-bold text-fuchsia-300">awakened</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                      {multiplayerStats.built} picked a role &amp; species ·{' '}
                      {Math.max(0, multiplayerStats.built - multiplayerStats.awakened)} still unawakened of{' '}
                      {multiplayerStats.profiles} profiles
                    </p>
                  </div>

                  {/* Stage 3: matches */}
                  <div
                    className="rounded-2xl p-4 border"
                    style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        Matches Made
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                        <Trophy className="w-4 h-4 text-emerald-400" />
                      </span>
                    </div>
                    <div className="text-3xl font-black font-arnie text-white mt-2 flex items-baseline gap-2">
                      <span>{multiplayerStats.matchesMade}</span>
                      <span className="text-xs font-sans font-bold text-emerald-300">matches</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                      {multiplayerStats.matchesFinished} finished · {multiplayerStats.matchesLive} live ·{' '}
                      {multiplayerStats.lobbiesOpen} lobbies open · {multiplayerStats.hosts} hosts
                      {multiplayerStats.avgMatchSeconds !== null && (
                        <> · avg {formatShortDuration(multiplayerStats.avgMatchSeconds)}</>
                      )}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-800">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-900/80 text-slate-400">
                        <th className="text-left font-bold px-3 py-2">Mode</th>
                        <th className="text-right font-bold px-3 py-2">Rooms opened</th>
                        <th className="text-right font-bold px-3 py-2">Matches started</th>
                        <th className="text-right font-bold px-3 py-2">Finished</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {multiplayerStats.byMode.map((row) => (
                        <tr key={row.mode} className="text-slate-300">
                          <td className="px-3 py-2 font-semibold text-white">
                            {row.mode === 'arena' ? 'Guild Arena' : row.mode === 'coop' ? 'Co-op' : 'Versus'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{row.rooms}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-300">
                            {row.started}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-300">
                            {row.finished}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-[11px] text-slate-500">
                  {multiplayerStats.rooms} rooms ever opened · by paper:{' '}
                  {multiplayerStats.byKind
                    .map(
                      (row) =>
                        `${row.kind === 'drill' ? 'by topics' : row.kind === 'paper' ? 'board sitting' : 'term quiz'} ${row.started}`
                    )
                    .join(' · ')}
                  . A room counts as a match once its paper is drawn and the clock starts; an abandoned lobby never
                  does.
                </p>

                {!user && isAdmin && (
                  <p className="text-[11px] text-amber-400">
                    You are currently using the local admin shortcut without an active Firebase Auth session, so
                    Firestore denies admin-only collection listings (rooms and adventurer profiles). Sign in via
                    Google or email/password to view live multiplayer totals and history.
                  </p>
                )}

                {(!multiplayer?.roomsReadable || !multiplayer?.profilesReadable) && (
                  <p className="text-[11px] text-amber-400">
                    {!multiplayer?.roomsReadable && 'Rooms'}
                    {!multiplayer?.roomsReadable && !multiplayer?.profilesReadable && ' and '}
                    {!multiplayer?.profilesReadable && 'adventurer profiles'} could not be listed, so those
                    figures are missing rather than zero. Ensure you are signed in with Firebase Auth and refresh.
                  </p>
                )}

                {/* Detailed History: Awakened Players & Rooms Created */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pt-2">
                  {/* Awakened Adventurers History */}
                  <div className="rounded-2xl border border-slate-800 overflow-hidden">
                    <div className="bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between border-b border-slate-800">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                        <span>Adventurers &amp; Awakenings ({awakenedHistoryRows.length})</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {multiplayerStats.awakened} awakened
                      </span>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {awakenedHistoryRows.length === 0 ? (
                        <p className="p-4 text-center text-[11px] text-slate-400">
                          No adventurer profiles recorded yet.
                        </p>
                      ) : (
                        <table className="w-full text-[11px]">
                          <thead className="bg-slate-950/70 text-slate-400 font-mono uppercase text-[9.5px]">
                            <tr>
                              <th className="text-left px-3 py-2">Adventurer</th>
                              <th className="text-left px-3 py-2">Build</th>
                              <th className="text-right px-3 py-2">Rank / CP</th>
                              <th className="text-right px-3 py-2">Status</th>
                              <th className="text-right px-3 py-2">Updated</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/80">
                            {awakenedHistoryRows.map((prof) => {
                              const spName = prof.speciesId ? getSpeciesById(prof.speciesId as never).name : '—';
                              const roleName = prof.roleId ? getRoleById(prof.roleId as never).name : '—';
                              return (
                                <tr key={prof.uid} className="text-slate-300 hover:bg-slate-900/40">
                                  <td className="px-3 py-2">
                                    <span className="font-semibold text-white block truncate max-w-[130px]">
                                      {prof.displayName || 'Adventurer'}
                                    </span>
                                    <span className="text-[9.5px] font-mono text-slate-500">
                                      {prof.wins ?? 0}W-{prof.losses ?? 0}L
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-slate-300">
                                    {spName} · {roleName}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                                    <span className="text-amber-300 font-bold">{prof.rankTier || 'F'}</span>
                                    {typeof prof.combatPower === 'number' && (
                                      <span className="text-slate-400"> · {prof.combatPower} CP</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    {prof.hasReceivedBlessing ? (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
                                        Awakened
                                      </span>
                                    ) : prof.hasSelectedBuild ? (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                        Build Set
                                      </span>
                                    ) : (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] bg-slate-800 text-slate-400 border border-slate-700">
                                        Unawakened
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-[10px] text-slate-400 whitespace-nowrap">
                                    {formatTimeAgo(prof.updatedAt)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  {/* Rooms Created History */}
                  <div className="rounded-2xl border border-slate-800 overflow-hidden">
                    <div className="bg-slate-900/80 px-3.5 py-2.5 flex items-center justify-between border-b border-slate-800">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Rooms Created History ({roomHistoryRows.length})</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {multiplayerStats.matchesMade} started
                      </span>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {roomHistoryRows.length === 0 ? (
                        <p className="p-4 text-center text-[11px] text-slate-400">
                          No multiplayer rooms created yet.
                        </p>
                      ) : (
                        <table className="w-full text-[11px]">
                          <thead className="bg-slate-950/70 text-slate-400 font-mono uppercase text-[9.5px]">
                            <tr>
                              <th className="text-left px-3 py-2">Room</th>
                              <th className="text-left px-3 py-2">Host</th>
                              <th className="text-left px-3 py-2">Setup</th>
                              <th className="text-right px-3 py-2">Phase</th>
                              <th className="text-right px-3 py-2">Created</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/80">
                            {roomHistoryRows.map((room) => {
                              const stale = room.phase === 'lobby' && !room.startedAt && isRoomStale(room);
                              return (
                                <tr key={`${room.code}-${room.createdAt}`} className="text-slate-300 hover:bg-slate-900/40">
                                  <td className="px-3 py-2 font-mono">
                                    <span className="font-bold text-white block">{room.code}</span>
                                    <span className="text-[9.5px] text-slate-500">{room.visibility}</span>
                                  </td>
                                  <td className="px-3 py-2">
                                    <span className="font-medium text-white block truncate max-w-[110px]">
                                      {room.hostName || room.hostId.slice(0, 12)}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2">
                                    <span className="block truncate max-w-[150px]">
                                      {room.title || `${room.mode} · ${room.kind}`}
                                    </span>
                                    {typeof room.questionCount === 'number' && room.questionCount > 0 && (
                                      <span className="text-[9.5px] font-mono text-slate-500">
                                        {room.questionCount} items
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    {room.phase === 'finished' ? (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                        Finished
                                      </span>
                                    ) : room.phase === 'live' || room.phase === 'appraisal' ? (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                        {room.phase === 'appraisal' ? 'Appraisal' : 'Live'}
                                      </span>
                                    ) : stale ? (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] bg-slate-800 text-slate-500 border border-slate-700">
                                        Lobby (Stale)
                                      </span>
                                    ) : (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                        Lobby Open
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-[10px] text-slate-400 whitespace-nowrap">
                                    {formatTimeAgo(room.createdAt)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Progress Checker Usage Analytics */}
          <div
            data-admin-progress-analytics="true"
            className="rounded-3xl p-6 border shadow-2xl space-y-4"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold font-arnie text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Progress Checker Usage</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Who used the Progress Checker, how many examinees opened it, total visits, and cumulative review-planning time.
                </p>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-400 shrink-0">
                {progressSummary.activeInSectionNow} in the section now
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Examinees Used
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                    <Users className="w-4 h-4 text-emerald-400" />
                  </span>
                </div>
                <div className="text-3xl font-black font-arnie text-white mt-2 flex items-baseline gap-2">
                  <span>{progressSummary.uniqueUsers}</span>
                  <span className="text-xs font-sans font-bold text-emerald-300">examinees</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                  {rosterUsers.length > 0
                    ? `${Math.round((progressSummary.uniqueUsers / rosterUsers.length) * 100)}% of ${rosterUsers.length} registered examinees`
                    : 'Unique non-admin users'}
                </p>
              </div>

              <div
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Total Visits
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                  </span>
                </div>
                <div className="text-3xl font-black font-arnie text-white mt-2 flex items-baseline gap-2">
                  <span>{progressSummary.totalVisits}</span>
                  <span className="text-xs font-sans font-bold text-amber-300">visits</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                  avg {formatDurationDisplay(progressSummary.avgDurationSeconds)} per visit
                </p>
              </div>

              <div
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: themeConfig.bgCardSubtle, borderColor: themeConfig.border }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Total Time Spent
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center">
                    <Clock className="w-4 h-4 text-cyan-400" />
                  </span>
                </div>
                <div className="text-3xl font-black font-arnie text-white mt-2">
                  {formatShortDuration(progressSummary.totalDurationSeconds)}
                </div>
                <p className="text-[11px] text-slate-400 mt-3 pt-3 border-t border-slate-800/80">
                  {progressSummary.activeInSectionNow > 0
                    ? `${progressSummary.activeInSectionNow} inside Progress Checker right now`
                    : 'Cumulative Progress Checker session time'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 overflow-hidden">
              <div className="bg-slate-900/80 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Users Who Used Progress Checker ({progressSummary.users.length})</span>
                </span>
                {progressSummary.users.length > 0 && (
                  <div className="relative w-full sm:w-56">
                    <Search
                      className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: themeConfig.textMuted }}
                    />
                    <input
                      type="text"
                      value={progressSearchTerm}
                      onChange={(e) => setProgressSearchTerm(e.target.value)}
                      placeholder="Filter examinee..."
                      aria-label="Filter Progress Checker users"
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border text-[11px] placeholder:text-current placeholder:opacity-55 focus:outline-none focus:ring-1 focus:ring-emerald-500/60"
                      style={{
                        backgroundColor: themeConfig.bgCard,
                        borderColor: themeConfig.border,
                        color: themeConfig.textPrimary,
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto">
                {progressSummary.users.length === 0 ? (
                  <p className="p-5 text-center text-[11px] text-slate-400">
                    No examinees have opened the Progress Checker section yet.
                  </p>
                ) : filteredProgressUsers.length === 0 ? (
                  <p className="p-5 text-center text-[11px] text-slate-400">
                    No matching examinees found for &ldquo;{progressSearchTerm}&rdquo;.
                  </p>
                ) : (
                  <table className="w-full text-[11px]">
                    <thead className="bg-slate-950/70 text-slate-400 font-mono uppercase text-[9.5px] sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2">Examinee</th>
                        <th className="text-right px-3 py-2">Visits</th>
                        <th className="text-right px-3 py-2">Time Spent</th>
                        <th className="text-right px-3 py-2">Status</th>
                        <th className="text-right px-3 py-2">Last Used</th>
                        <th className="text-right px-3 py-2">History</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {filteredProgressUsers.map((entry) => (
                        <tr key={entry.key} className="text-slate-300 hover:bg-slate-900/40">
                          <td className="px-3 py-2">
                            <span className="font-semibold text-white block truncate max-w-[180px]">
                              {entry.displayName}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 block truncate max-w-[200px]">
                              {entry.email || entry.userId}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-white">
                            {entry.visits}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            <span className="text-cyan-300 font-semibold block">
                              {formatDurationDisplay(entry.totalDurationSeconds)}
                            </span>
                            {entry.visits > 1 && (
                              <span className="text-[9.5px] text-slate-500">
                                avg {formatDurationDisplay(entry.avgDurationSeconds)}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            {entry.isInProgressNow ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                In Progress Now
                              </span>
                            ) : entry.isOnline ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                Online
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[9.5px] bg-slate-800 text-slate-400 border border-slate-700">
                                Offline
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[10px] text-slate-400 whitespace-nowrap">
                            {entry.lastUsedAt ? formatTimeAgo(entry.lastUsedAt) : 'Active'}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                const rosterMatch = rosterUsers.find(
                                  (u) =>
                                    u.uid === entry.userId ||
                                    (entry.email &&
                                      u.email &&
                                      u.email.trim().toLowerCase() === entry.email.trim().toLowerCase())
                                );
                                setSelectedUserForHistory(
                                  rosterMatch ? rosterMatch.uid : entry.email || entry.userId
                                );
                                setSelectedFeatureFilter(PROGRESS_FEATURE_ID);
                                const el = document.getElementById('detailed-interaction-history');
                                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[10px] font-semibold text-amber-300 cursor-pointer"
                              aria-label={`View Progress Checker log for ${entry.displayName}`}
                            >
                              View log
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>

          {/* Feature Popularity & Time Spent Ranking (Analysis Table) */}
          <div
            className="rounded-3xl p-6 border shadow-2xl space-y-4"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold font-arnie text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-400" />
                  <span>Feature Popularity &amp; Usage Ranking (Most Used to Least Used)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ordered by cumulative time spent. Helps identify which tools reviewees rely on most for their CELE preparation.
                </p>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-400">
                {featureStats.length} Unique Features Tracked
              </span>
            </div>

            {featureStats.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs bg-slate-900/40 rounded-2xl border border-slate-800/80">
                <Activity className="w-8 h-8 text-slate-500 mx-auto mb-2 opacity-60" />
                <p className="font-semibold text-slate-300">No Feature Interactions Recorded Yet</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  When reviewees use the Exam Simulator, Scratchpad, Formula Cards, or other modules, interaction times are logged automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {featureStats.map((stat, idx) => {
                  const maxDuration = featureStats[0]?.totalDurationSeconds || 1;
                  const percent = Math.min(100, Math.round((stat.totalDurationSeconds / maxDuration) * 100));

                  return (
                    <div
                      key={stat.featureId}
                      className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black font-mono shrink-0 ${
                              idx === 0
                                ? 'bg-amber-500 text-slate-950 shadow-md'
                                : idx === 1
                                ? 'bg-slate-300 text-slate-950'
                                : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div>
                            <span className="font-bold text-white text-sm block">
                              {stat.featureName}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              Feature ID: <code className="text-amber-400/90">{stat.featureId}</code>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs font-mono shrink-0 flex-wrap">
                          <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-right">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 block">Visits</span>
                            <span className="font-bold text-white">{stat.visitCount} visits</span>
                          </div>
                          <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-right">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 block">Total Time</span>
                            <span className="font-bold text-cyan-300">{formatDurationDisplay(stat.totalDurationSeconds)}</span>
                          </div>
                          <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-right">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 block">Avg Duration</span>
                            <span className="font-bold text-amber-300">{formatDurationDisplay(stat.avgDurationSeconds)}</span>
                          </div>
                          <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-right">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 block">Users</span>
                            <span className="font-bold text-emerald-400">{stat.uniqueUsers} examinees</span>
                          </div>
                        </div>
                      </div>

                      {/* Relative time progress bar */}
                      <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800/80">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-500 via-amber-500 to-emerald-400 rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Examinee Interaction History Log */}
          <div
            id="detailed-interaction-history"
            className="rounded-3xl p-6 border shadow-2xl space-y-5"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold font-arnie text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-cyan-400" />
                  <span>Detailed Interaction History &amp; Time Log</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chronological audit of which user opened each feature, how long they stayed, and their online status.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                  {filteredInteractions.length} Sessions Matching
                </span>
                {selectedUserForHistory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedUserForHistory('all')}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    Clear User Filter
                  </button>
                )}
              </div>
            </div>

            {/* Filter controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
              {/* Filter by User */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  Filter by Examinee
                </label>
                <select
                  value={selectedUserForHistory}
                  onChange={(e) => setSelectedUserForHistory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="all">All Examinees ({rosterUsers.length})</option>
                  {rosterUsers.map((u) => {
                    const online = isUserOnline(u.uid, u.email);
                    return (
                      <option key={u.uid} value={u.uid}>
                        {online ? '🟢 [ONLINE] ' : '⚪ '}
                        {u.displayName || u.email}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Filter by Feature */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  Filter by Feature
                </label>
                <select
                  value={selectedFeatureFilter}
                  onChange={(e) => setSelectedFeatureFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="all">All Features</option>
                  {availableFeatureFilterOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search text */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  Search Log
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={activitySearchTerm}
                    onChange={(e) => setActivitySearchTerm(e.target.value)}
                    placeholder="Search name, email, exam..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* Interactions Timeline Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/80 text-slate-400 font-mono uppercase text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Examinee</th>
                    <th className="py-3 px-4">Feature Interacted With</th>
                    <th className="py-3 px-4">Duration Spent</th>
                    <th className="py-3 px-4">Session Period</th>
                    <th className="py-3 px-4">Context / Exam Details</th>
                    <th className="py-3 px-4">Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-sans">
                  {filteredInteractions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No activity records found matching the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredInteractions.map((item) => {
                      const isOnline = isUserOnline(item.userId, item.userEmail);

                      return (
                        <tr key={item.id} className="hover:bg-slate-900/50 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                                }`}
                                title={isOnline ? 'Online now' : 'Offline'}
                              />
                              <div>
                                <span className="font-bold text-white block">
                                  {item.userDisplayName || 'Candidate'}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono block">
                                  {item.userEmail || item.userId}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-white text-xs block">
                              {item.featureName && item.featureName !== item.featureId
                                ? item.featureName
                                : formatFeatureLabel(item.featureId)}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {item.featureId}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                              <Clock className="w-3 h-3 text-cyan-400" />
                              <span>{formatDurationDisplay(item.durationSeconds)}</span>
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                            <div>{new Date(item.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                            <div className="text-[10px] text-slate-500">to {new Date(item.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-300">
                            {item.metadata ? (
                              <span className="inline-block max-w-xs px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-amber-300 whitespace-normal break-words leading-snug">
                                {item.metadata}
                              </span>
                            ) : (
                              <span className="text-slate-600 text-[11px] font-mono">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                            {formatTimeAgo(item.createdAt)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Official Broadcast Announcements Section */}
      {(adminSection === 'announcements' || adminSection === 'all') && (
        <div
          className="rounded-3xl p-6 border shadow-2xl space-y-6 animate-in fade-in"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold font-arnie text-white flex items-center space-x-2">
              <Megaphone className="w-5 h-5 text-amber-400" />
              <span>Official Broadcast Announcements Management</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Updates and bulletins posted here sync directly to Cloud Firestore and appear immediately on examinees' Announcements portal and top broadcast bar.
            </p>
          </div>

          <span className="text-xs font-mono px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold self-start sm:self-auto">
            {announcementsList.length} Announcements Stored
          </span>
        </div>

        {/* Success Alert */}
        {annSuccessMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2.5 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{annSuccessMsg}</span>
          </div>
        )}

        {/* Create New Announcement Form */}
        <form onSubmit={handlePostAnnouncement} className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <h3 className="text-xs font-bold text-amber-300 flex items-center gap-1.5 uppercase tracking-wider">
            <Plus className="w-4 h-4" />
            <span>Create &amp; Publish New Announcement</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Announcement Title <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. November 2024 Exam Coverage & Time Limits Finalized"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-sans"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Category
              </label>
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="Exam Notice">Exam Notice</option>
                <option value="PRC Advisory">PRC Advisory</option>
                <option value="Schedule">Schedule</option>
                <option value="Tip">Tip</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Announcer / In-Charge Delegation (Optional)</span>
              </label>
              <span className="text-[10px] font-mono text-amber-400/80">Default: Admin</span>
            </div>
            <input
              type="text"
              placeholder="Leave blank for 'Admin', or enter name of person in charge (e.g. Engr. Alex Santos)..."
              value={annInCharge}
              onChange={(e) => setAnnInCharge(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-sans"
            />
            <p className="text-[10px] text-slate-400">
              All announcements are officially announced by <strong>Admin</strong> unless you specify a designated person in charge above.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Announcement Message Body <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={3}
              required
              placeholder="Enter bulletin text, PRC guidelines, tips, or exam timetable updates..."
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 leading-relaxed font-sans"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-4">
              <div className="flex items-center space-x-2">
                <label className="text-xs text-slate-300 font-medium">Priority:</label>
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as any)}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="normal">Normal Notice</option>
                  <option value="important">Important (Amber)</option>
                  <option value="urgent">Urgent (Red Alert)</option>
                </select>
              </div>

              <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                  className="rounded bg-slate-950 border-slate-800 text-amber-500 focus:ring-0"
                />
                <span className="flex items-center gap-1 text-amber-300 font-semibold">
                  <Pin className="w-3.5 h-3.5" />
                  Pin to Top
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isPostingAnn || !annTitle.trim() || !annMessage.trim()}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{isPostingAnn ? 'Publishing...' : 'Broadcast Announcement'}</span>
              <Megaphone className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Existing Announcements List */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Active Published Announcements ({announcementsList.length})
          </h3>

          {announcementsList.length === 0 ? (
            <p className="text-xs text-slate-500 italic p-4 rounded-xl bg-slate-900/40 border border-slate-800/60">
              No announcements published yet. Post your first bulletin above to notify examinees.
            </p>
          ) : (
            <div className="space-y-2.5">
              {announcementsList.map((ann) => (
                <div
                  key={ann.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    ann.isActive
                      ? ann.isPinned
                        ? 'bg-amber-500/5 border-amber-500/40'
                        : 'bg-slate-900/60 border-slate-800'
                      : 'bg-slate-950/40 border-slate-900 opacity-60'
                  }`}
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2 flex-wrap">
                      {ann.isPinned && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-slate-950 flex items-center gap-1">
                          <Pin className="w-3 h-3" />
                          PINNED
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                        {ann.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ann.priority === 'urgent'
                            ? 'bg-rose-500/20 text-rose-300'
                            : ann.priority === 'important'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {ann.priority?.toUpperCase()}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">
                        Announcer: {formatAnnouncerName(ann)}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {new Date(ann.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold text-white">{ann.title}</h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed line-clamp-2">
                      {ann.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleAnnouncement(ann.id, ann.isActive)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                        ann.isActive
                          ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                      title={ann.isActive ? 'Deactivate announcement' : 'Activate announcement'}
                    >
                      {ann.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{ann.isActive ? 'Active' : 'Hidden'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(ann.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Delete announcement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Add User Modal */}
      {isAddUserModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in"
          onClick={() => setIsAddUserModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border shadow-2xl p-6 relative animate-in zoom-in-95"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">Add / Register Account</h3>
                  <p className="text-xs text-slate-400">Save to Cloud Firestore Roster</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addUserSuccess && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{addUserSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Google Email Address <span className="text-rose-400">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. examinee@gmail.com"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Display / Full Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Engr. Maria Santos"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="text-[11px] text-slate-400 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                • The designated Super Administrator account receives <span className="text-amber-300 font-bold">ADMIN</span> role.
                <br />
                • All candidate email addresses receive <span className="text-emerald-400 font-bold">USER</span> (Examinee) role.
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingUser || !newUserEmail.includes('@')}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isAddingUser ? 'Adding...' : 'Register to Firestore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 5: Question Reports — defective items flagged mid-drill or mid-sitting */}
      {(adminSection === 'reports' || adminSection === 'all') && (
        <div
          className="rounded-3xl border p-6 shadow-xl animate-in fade-in"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <AdminQuestionReports
            reports={questionReportsList}
            onRefresh={loadData}
            reviewerName={profile?.displayName || user?.email || 'Administrator'}
            loadError={reportsLoadError}
            hasFirebaseAuth={Boolean(user?.uid)}
            localCount={localReportsCount}
            onSignInGoogle={() => void signIn()}
          />
        </div>
      )}

      {/* SECTION 6: Feature Access — exam modes the admin can open or close */}
      {(adminSection === 'features' || adminSection === 'all') && (
        <FeatureAccessSection
          unlocked={topicUnlocked}
          saving={topicSaving}
          error={topicError}
          readSource={topicLock?.source ?? null}
          readError={topicLock?.error ?? null}
          onToggle={(next) => void toggleTopicAccess(next)}
          multiplayerUnlocked={liveUnlocked}
          multiplayerSaving={liveSaving}
          multiplayerError={liveError}
          multiplayerReadSource={liveLock?.source ?? null}
          multiplayerReadError={liveLock?.error ?? null}
          onToggleMultiplayer={(next) => void toggleLiveAccess(next)}
          lockedTopicIds={lockedTopicIds}
          topicLocksSaving={topicLocksSaving}
          topicLocksError={topicLocksError}
          topicLocksReadSource={topicLocksState?.source ?? null}
          topicLocksReadError={topicLocksState?.error ?? null}
          onToggleIndividualTopic={(id) => void toggleIndividualTopicLock(id)}
          onToggleSubjectTopics={(sub, shouldLock) => void toggleSubjectTopicsLock(sub, shouldLock)}
          onUnlockAllTopics={() => void unlockAllIndividualTopics()}
          awakeningEpoch={awakeningEpoch}
          resettingAwaken={resettingAwaken}
          awakenMessage={awakenMessage}
          onResetAwakenAll={() => void handleResetAwakenAll()}
          hasFirebaseAuth={Boolean(user)}
          authEmail={user?.email ?? profile?.email ?? null}
          onSignInGoogle={() => void signIn()}
          onOpenAuthModal={() =>
            openAuthModal(
              'Sign in with your Google or email/password admin account to lock or unlock exam features.'
            )
          }
        />
      )}

      {/* Study Record Audit & Recovery Modal */}
      {recoveryTargetUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          data-testid="admin-record-recovery-modal"
          onClick={() => setRecoveryTargetUser(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-bold uppercase tracking-wider">
                  <Database className="w-4 h-4" />
                  <span>Study Record Audit &amp; Recovery</span>
                </div>
                <h3 className="text-lg font-extrabold text-white mt-1">
                  {recoveryTargetUser.displayName || 'Examinee'}
                </h3>
                <p className="text-xs font-mono text-slate-400 break-all">
                  {recoveryTargetUser.email || 'No email on profile'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close record audit modal"
                onClick={() => setRecoveryTargetUser(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user && (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs leading-relaxed">
                <strong>Cached / local admin preview:</strong> No active Firebase Auth session is signed in right now. Cloud study backups require an authenticated Firebase admin session to inspect or consolidate.
              </div>
            )}

            {recoveryLoading ? (
              <div className="py-8 text-center text-xs text-slate-300 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-cyan-400" />
                <span>Scanning Firestore profiles, attempts, Arena profiles, and cloud backups…</span>
              </div>
            ) : recoveryAudit ? (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-300">
                    Canonical UID:{' '}
                    <span className="font-mono text-cyan-300 break-all">{recoveryAudit.canonicalUid}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Split Profile Docs</div>
                      <div className="text-base font-extrabold text-white">{recoveryAudit.staleUids.length}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Cloud Exam Attempts</div>
                      <div className="text-base font-extrabold text-white">{recoveryAudit.totalCloudAttempts}</div>
                      {recoveryAudit.relinkableAttemptsCount > 0 && (
                        <div className="text-[10px] text-amber-300 font-semibold">
                          {recoveryAudit.relinkableAttemptsCount} need re-link
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Cloud Study Backups</div>
                      <div className="text-base font-extrabold text-white">{recoveryAudit.cloudBackupDocs.length}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Arena Profiles</div>
                      <div className="text-base font-extrabold text-white">{recoveryAudit.rpgProfileUids.length}</div>
                    </div>
                  </div>
                </div>

                {recoveryAudit.cloudBackupDocs.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-300">Cloud Backup Documents Found</div>
                    {recoveryAudit.cloudBackupDocs.map((b) => (
                      <div
                        key={b.uid}
                        className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono text-[11px] text-cyan-300 break-all">{b.uid}</div>
                          <div className="text-[10px] text-slate-400">
                            Updated {b.updatedAt ? new Date(b.updatedAt).toLocaleString() : 'Unknown'}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-200 font-semibold">
                          {b.formulaMarksCount} cards · {b.progressSetsCount} probsets · {b.attemptsCount} attempts · {b.drillResultsCount} drills
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300 leading-relaxed">
                    No <span className="font-mono text-cyan-300">userStudyRecords</span> cloud backup exists yet for this account. Prior to v1.29.4, Formula Card marks and Progress Checker sets were stored only in browser localStorage; if the browser storage still holds legacy keys, signing in on that browser now automatically rescues and backs them up to Firestore.
                  </div>
                )}

                {recoveryAudit.staleUids.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-1">
                    <div className="font-bold">Duplicate UIDs detected for this email:</div>
                    <div className="font-mono text-[11px] break-all">
                      {recoveryAudit.staleUids.join(', ')}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {recoveryError && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs">
                {recoveryError}
              </div>
            )}
            {recoveryResult && (
              <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs">
                {recoveryResult}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800 flex-wrap">
              <button
                type="button"
                onClick={() => setRecoveryTargetUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                data-testid="consolidate-records-btn"
                disabled={recoveryApplying || recoveryLoading || !user}
                onClick={() => void handleConsolidateUserRecords()}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${recoveryApplying ? 'animate-spin' : ''}`} />
                <span>
                  {recoveryApplying ? 'Consolidating…' : 'Merge & Re-link All Cloud Records'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
