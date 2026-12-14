import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  SubjectArea,
  ExamMonth,
  TimerMode,
  ExamMode,
  Question,
  ExamAttempt,
  ReferenceSource,
  SUBJECT_CONFIGS,
  PausedExamSession,
} from './types/exam';
import {
  getQuestionsForExam,
  hasExamData,
  firstAvailableSet,
  isWorkedSolutionSet,
} from './data/questionBankManager';
import {
  getStoredAttempts,
  saveAttempt,
  savePausedSession,
  deletePausedSession,
  getSessionKey,
  getExamStorageBase,
} from './utils/storage';
import {
  belongsTo,
  clearLiveSession,
  loadLiveSession,
  resolveLiveQuestions,
  resumeElapsed,
  resumeRemaining,
  type LiveSession,
} from './data/liveSession';
import { Navbar } from './components/Navbar';
import { SubjectSelector } from './components/SubjectSelector';
import { UpdatePrompt } from './components/UpdatePrompt';
import { ChangelogModal } from './components/ChangelogModal';
import {
  LATEST_RELEASE,
  hasUnseenRelease,
  markReleaseSeen,
} from './data/changelog';
import { ExamEngine } from './components/ExamEngine';
import { ResumeSessionModal } from './components/ResumeSessionModal';
import { ExamResults } from './components/ExamResults';
import { PerformanceReview } from './components/PerformanceReview';
import { AdminPanel } from './components/AdminPanel';
import { LeaderboardView } from './components/LeaderboardView';
import { AnnouncementSection } from './components/AnnouncementSection';
import { ThemeModal } from './components/ThemeModal';
import { AuthModal } from './components/AuthModal';
import { InteractiveTourModal } from './components/InteractiveTourModal';
import { CustomCursor } from './components/CustomCursor';
import { ContactAdminModal } from './components/ContactAdminModal';
import { useTheme } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Scene3D } from './components/Scene3D';
import { TerrariumOrb3D } from './components/TerrariumOrb3D';
import { Matilda3D } from './components/Matilda3D';
import { LiveSession as LiveRoomSession } from './components/LiveSession';
import { ParticleSystem3D } from './components/ParticleSystem3D';
import { SubmergedEra3D } from './components/SubmergedEra3D';
import { UnderwaveBackdrop } from './components/UnderwaveBackdrop';
import { CyberdeckBackdrop } from './components/CyberdeckBackdrop';
import { BlockworldBackdrop } from './components/BlockworldBackdrop';
import { CyberdeckAudioPanel } from './components/CyberdeckAudioPanel';
import { CyberdeckAudioProvider } from './context/CyberdeckAudioContext';
import { cyberdeckAudio } from './audio/cyberdeckAudio';
import { MinecraftBackdrop } from './components/MinecraftBackdrop';
import { MinecraftAudioPanel } from './components/MinecraftAudioPanel';
import { MinecraftAudioProvider } from './context/MinecraftAudioContext';
import { minecraftAudio } from './audio/minecraftAudio';
import { useParticleTheme, PARTICLE_COLOR_PRESETS } from './context/ParticleThemeContext';
import { ScratchpadHub } from './components/ScratchpadHub';
import { FormulaCardsHub } from './components/FormulaCardsHub';
import { ProgressChecker } from './components/ProgressChecker';
import { DeadlinePriorityBubble } from './components/progress/DeadlinePriorityBubble';
import { OfflineIndicator } from './components/OfflineIndicator';
import { syncExamScratchpadRecord } from './utils/scratchpadStorage';
import { useUserActivityTracker } from './hooks/useUserActivityTracker';
import {
  Sparkles,
  Sliders,
  ChevronUp,
  ChevronDown,
  Hand,
  Camera,
  Heart,
  Flower2,
  Globe,
  Flame,
  Atom,
} from 'lucide-react';
import { recordExamAttempt } from './services/firebase';
import { isKeyPending, isPublishable, isTopicDrill, summariseScore } from './data/grading';
import { recordDrillResult } from './data/drillResults';
import { removeSavedDrill, saveDrill, type SavedDrill } from './data/savedDrills';
import { loadDifficulty, weightOf } from './data/itemDifficulty';
import { watchTopicLock } from './data/topicLock';
import { watchFeatureLock } from './data/featureLocks';
import { loadAdventurerProfile, recordTrainingPerformance } from './services/arenaProfile';
import {
  flushStudyBackup,
  getKnownAliasUids,
  reconcileUserRecordsOnAuth,
  scheduleStudyBackup,
  STUDY_DATA_DIRTY_EVENT,
} from './services/studySync';

function CustomBgLayer() {
  const [bg, setBg] = useState<string | null>(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ce_custom_bg');
      if (saved) setBg(saved);
    } catch {}
    const handler = () => {
      try {
        const saved = localStorage.getItem('ce_custom_bg');
        setBg(saved);
      } catch {}
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);
  if (!bg) return null;
  return (
    <div
      className="fixed inset-0 z-0"
      style={{
        backgroundImage: `url(${bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    />
  );
}

function MainApp() {
  const [currentTab, setCurrentTab] = useState<
    | 'setup'
    | 'leaderboard'
    | 'announcements'
    | 'performance'
    | 'admin'
    | 'scratchpad'
    | 'flashcards'
    | 'live'
    | 'progress'
  >(() => {
    try {
      const saved = localStorage.getItem('ce_board_current_tab');
      if (
        saved &&
        ['setup', 'leaderboard', 'announcements', 'performance', 'admin', 'scratchpad', 'flashcards', 'live', 'progress'].includes(saved)
      ) {
        return saved as any;
      }
    } catch {}
    return 'setup';
  });

  // Persist active tab so page refresh or re-entry keeps user on CARDS or active section
  useEffect(() => {
    try {
      localStorage.setItem('ce_board_current_tab', currentTab);
    } catch {}
  }, [currentTab]);

  const [selectedScratchpadId, setSelectedScratchpadId] = useState<string | undefined>(undefined);
  const [progressFocusTopicId, setProgressFocusTopicId] = useState<string | null>(null);
  const [progressFocusSetId, setProgressFocusSetId] = useState<string | null>(null);
  const [isTopicModalOpen, setIsTopicModalOpen] = useState<boolean>(false);
  const [subFeatureDetail, setSubFeatureDetail] = useState<string | undefined>(undefined);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [isContactAdminOpen, setIsContactAdminOpen] = useState<boolean>(false);
  const [contactAdminInitialTab, setContactAdminInitialTab] = useState<'message' | 'donation' | 'my_messages'>('message');

  const handleOpenDonation = () => {
    setContactAdminInitialTab('donation');
    setIsContactAdminOpen(true);
  };

  const handleOpenContactAdmin = (tab: 'message' | 'donation' | 'my_messages' = 'message') => {
    setContactAdminInitialTab(tab);
    setIsContactAdminOpen(true);
  };
  const { themeConfig } = useTheme();
  const particleTheme = useParticleTheme();
  const [isParticleRemoteOpen, setIsParticleRemoteOpen] = useState<boolean>(false);
  const { user, profile, openAuthModal, isAdmin, loading: authLoading } = useAuth();
  const activeUser = profile || user;

  /**
   * The admin tab is restored from localStorage, so hiding it in the navbar is
   * not enough: anyone can set `ce_board_current_tab` to 'admin' and land on the
   * panel. Bounce them back once auth has settled -- waiting for `authLoading`
   * keeps a real administrator from being kicked off the tab during the brief
   * window before their cached profile is read.
   */
  useEffect(() => {
    if (!authLoading && !isAdmin && currentTab === 'admin') {
      setCurrentTab('setup');
    }
  }, [authLoading, isAdmin, currentTab]);

  /**
   * "By topics" is admin-gated. The switch lives in Firestore, so follow it
   * live rather than reading once: the admin can open or close the mode while
   * someone already has the page loaded, and that has to take effect without a
   * refresh. The entry stays visible either way -- a locked mode is worth
   * advertising -- so this only decides whether it reads as open or locked.
   *
   * `known` keeps the entry from claiming "Locked" during the first round-trip.
   * Until the flag lands it simply looks normal, and the modal says it is
   * checking rather than guessing.
   */
  const [topicExamState, setTopicExamState] = useState<{ known: boolean; open: boolean }>({
    known: false,
    open: false,
  });
  useEffect(
    () => watchTopicLock((lock) => setTopicExamState({ known: true, open: lock.unlocked })),
    []
  );
  const canOpenTopicExam = isAdmin || topicExamState.open;
  const topicExamLocked = topicExamState.known && !canOpenTopicExam;

  /*
   * Multiplayer has its own switch and its own watcher. `known` keeps the tab
   * from flashing "Locked" before the first read lands, and the fallback in
   * `watchFeatureLock` means a broken ruleset opens the feature rather than
   * locking every learner out of it. Admins are never gated.
   */
  const [liveFeatureState, setLiveFeatureState] = useState<{ known: boolean; open: boolean }>({
    known: false,
    open: false,
  });
  useEffect(
    () => watchFeatureLock('multiplayer', (lock) => setLiveFeatureState({ known: true, open: lock.unlocked })),
    []
  );
  const canOpenMultiplayer = isAdmin || liveFeatureState.open;
  const multiplayerLocked = liveFeatureState.known && !canOpenMultiplayer;

  /**
   * "What's new" — the panel, and the dot that advertises it.
   *
   * The dot compares the newest release with the version the learner last
   * opened, so it clears on the click that opens the panel rather than on some
   * later launch. Reading the flag once on mount is enough: a release cannot
   * arrive mid-session without a new build, and a new build arrives with a
   * reload.
   */
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [hasUnseenChanges, setHasUnseenChanges] = useState(() => hasUnseenRelease());

  const openChangelog = useCallback(() => {
    setChangelogOpen(true);
    setHasUnseenChanges(false);
    if (LATEST_RELEASE) markReleaseSeen(LATEST_RELEASE.version);
  }, []);

  // Selection states
  const [selectedSource, setSelectedSource] = useState<ReferenceSource>('Gillesania');
  const [selectedSubject, setSelectedSubject] = useState<SubjectArea>('MSTC'); // Default MSTC first
  const [selectedYear, setSelectedYear] = useState<number>(2024);
  const [selectedMonth, setSelectedMonth] = useState<ExamMonth>('April');
  const [timerMode, setTimerMode] = useState<TimerMode>('exam_timer');
  const [customMinutes, setCustomMinutes] = useState<number>(300); // 5h for MSTC default
  const [examMode, setExamMode] = useState<ExamMode>('interactive'); // default interactive mode

  // Exam session states
  const [isExamRunning, setIsExamRunning] = useState<boolean>(false);
  const [isExamFinished, setIsExamFinished] = useState<boolean>(false);
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  const [lastUserAnswers, setLastUserAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [lastTimeSpent, setLastTimeSpent] = useState<number>(0);
  const [resumedSession, setResumedSession] = useState<PausedExamSession | null>(null);

  /**
   * A sitting that was interrupted — a refresh, a closed tab, a killed app —
   * recovered from the engine's autosave. Offered as a choice on boot rather
   * than resumed silently, because the learner may have come back for something
   * else entirely. See `data/liveSession.ts`.
   */
  const [interrupted, setInterrupted] = useState<LiveSession | null>(null);
  /** Whether the boot check has run; it must not re-open on every re-render. */
  const [interruptedChecked, setInterruptedChecked] = useState(false);
  /**
   * Where the engine should start when a sitting is recovered. Kept apart from
   * `resumedSession` because only this one can carry a countdown to restore.
   */
  const [resumePoint, setResumePoint] = useState<{
    currentIndex: number;
    userAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>;
    flaggedQuestions: Record<string, boolean>;
    secondsElapsed: number;
    secondsRemaining: number;
  } | null>(null);

  // Stored attempts
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);

  /**
   * Offer back whatever was interrupted. Runs once, and only after auth has
   * settled: the sitting is per account, and a refresh normally keeps the user
   * signed in, so deciding before the profile lands would throw away a paper
   * that was perfectly resumable.
   */
  useEffect(() => {
    if (authLoading || interruptedChecked) return;
    setInterruptedChecked(true);
    const saved = loadLiveSession();
    if (!saved) return;
    // Someone else's sitting on a shared browser is not ours to offer.
    if (!belongsTo(saved, activeUser?.uid, getKnownAliasUids(activeUser?.uid))) {
      clearLiveSession();
      return;
    }
    setInterrupted(saved);
  }, [authLoading, activeUser, interruptedChecked]);

  // Reconcile legacy localStorage keys, alias UIDs, and cloud backups on auth
  // so app updates or re-logins never reset or hide user records and history.
  const reconciledUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading || !activeUser?.uid) return;
    if (reconciledUidRef.current === activeUser.uid) return;
    reconciledUidRef.current = activeUser.uid;
    let cancelled = false;
    void reconcileUserRecordsOnAuth({
      uid: activeUser.uid,
      email: activeUser.email,
      aliasUids: getKnownAliasUids(activeUser.uid),
    }).then((res) => {
      if (cancelled) return;
      if (res.examAttempts.length > 0) {
        setAttempts(res.examAttempts);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authLoading, activeUser?.uid, activeUser?.email]);

  // Schedule cloud backup when study records change and flush before update/unload
  useEffect(() => {
    const uid = activeUser?.uid;
    const email = activeUser?.email;
    const onDirty = () => {
      if (uid) scheduleStudyBackup(uid, email);
    };
    const onFlush = () => {
      void flushStudyBackup();
    };
    window.addEventListener(STUDY_DATA_DIRTY_EVENT, onDirty);
    window.addEventListener('ce-flush-before-update', onFlush);
    window.addEventListener('pagehide', onFlush);
    window.addEventListener('beforeunload', onFlush);
    return () => {
      window.removeEventListener(STUDY_DATA_DIRTY_EVENT, onDirty);
      window.removeEventListener('ce-flush-before-update', onFlush);
      window.removeEventListener('pagehide', onFlush);
      window.removeEventListener('beforeunload', onFlush);
    };
  }, [activeUser?.uid, activeUser?.email]);

  const handleResumeInterrupted = () => {
    if (!interrupted) return;
    if (!activeUser) {
      openAuthModal('Please sign in to resume the examination you left unfinished.');
      return;
    }
    const questions = resolveLiveQuestions(interrupted);
    if (!questions) {
      // The bank changed under the sitting. Resuming would score a different
      // paper, so the only honest option is to let it go.
      clearLiveSession();
      setInterrupted(null);
      return;
    }
    // Restore the identity too, or the report and the leaderboard would label
    // the recovered paper with whatever happened to be selected on the setup
    // screen — the same mistake the drill reporting had.
    setSelectedSubject(interrupted.subject);
    setSelectedYear(interrupted.year);
    setSelectedMonth(interrupted.month);
    setSelectedSource(interrupted.source);
    setTimerMode(interrupted.timerMode);
    setExamMode(interrupted.examMode);
    if (interrupted.timerMode === 'exam_timer') {
      // `totalDurationSeconds` is derived from this, and the restored countdown
      // has to be measured against the same clock the sitting started on.
      setCustomMinutes(Math.max(1, Math.round(interrupted.totalDurationSeconds / 60)));
    }
    setResumedSession(null);
    setResumePoint({
      currentIndex: interrupted.currentIndex,
      userAnswers: interrupted.userAnswers,
      flaggedQuestions: interrupted.flaggedQuestions,
      secondsElapsed: resumeElapsed(interrupted),
      secondsRemaining: resumeRemaining(interrupted),
    });
    setActiveQuestions(questions);
    setIsExamRunning(true);
    setIsExamFinished(false);
    setInterrupted(null);
  };

  const handleDiscardInterrupted = () => {
    clearLiveSession();
    if (interrupted?.kind === 'paper') {
      // Point the setup screen at the paper that was dropped, so "start a new
      // one" means restarting that paper rather than hunting for it again.
      setSelectedSubject(interrupted.subject);
      setSelectedYear(interrupted.year);
      setSelectedMonth(interrupted.month);
      setSelectedSource(interrupted.source);
    }
    setInterrupted(null);
  };

  /**
   * Where the engine starts. A deliberately paused session and a recovered
   * interruption are the same thing to the engine, but only the latter carries
   * a countdown, so the two sources are merged here rather than threaded
   * through as separate props.
   */
  const engineStart = useMemo(
    () =>
      resumePoint ??
      (resumedSession
        ? {
            currentIndex: resumedSession.currentIndex,
            userAnswers: resumedSession.userAnswers,
            flaggedQuestions: resumedSession.flaggedQuestions,
            secondsElapsed: resumedSession.secondsElapsed,
            secondsRemaining: undefined,
          }
        : null),
    [resumePoint, resumedSession]
  );

  /**
   * Whether the recovered sitting can still be rebuilt. Checked here rather
   * than on click so the prompt never offers a Resume button that would fail.
   */
  const interruptedResolvable = useMemo(
    () => (interrupted ? resolveLiveQuestions(interrupted) !== null : false),
    [interrupted]
  );

  useEffect(() => {
    setSubFeatureDetail(undefined);
  }, [currentTab]);

  const isTopicDrillExam = useMemo(
    () => isTopicDrill(activeQuestions),
    [activeQuestions]
  );

  const activeTopicIds = useMemo(
    () =>
      isTopicDrillExam
        ? activeQuestions
            .map((q) => q.topicId)
            .filter((id): id is string => typeof id === 'string' && id.length > 0)
        : [],
    [activeQuestions, isTopicDrillExam]
  );

  // User activity & presence tracking (Admin feature usage analytics)
  useUserActivityTracker({
    user: activeUser,
    currentTab,
    isExamRunning,
    isExamFinished,
    isTopicDrillExam,
    topicIds: activeTopicIds,
    questionCount: activeQuestions.length,
    examDetails: {
      subject: selectedSubject,
      year: selectedYear,
      month: selectedMonth,
      source: selectedSource,
      examMode,
    },
    isThemeModalOpen,
    isContactAdminOpen,
    isTopicModalOpen,
    subFeatureDetail,
  });

  // Load stored attempts, announcements, and register tour & donation listeners on mount
  useEffect(() => {
    setAttempts(getStoredAttempts());

    const handleOpenTour = () => setIsTourOpen(true);
    const handleDonationEvent = () => handleOpenDonation();
    window.addEventListener('open_ce_tour', handleOpenTour);
    window.addEventListener('open-admin-donation', handleDonationEvent);
    return () => {
      window.removeEventListener('open_ce_tour', handleOpenTour);
      window.removeEventListener('open-admin-donation', handleDonationEvent);
    };
  }, []);

  // Sync default timer duration when subject changes
  const handleSubjectChange = (newSub: SubjectArea) => {
    setSelectedSubject(newSub);
    const config = SUBJECT_CONFIGS[newSub];
    setCustomMinutes(config.defaultMinutes);
    // If the current sitting has no data for the newly selected subject, snap to
    // the newest sitting that does.
    if (!hasExamData(newSub, selectedYear, selectedMonth, selectedSource)) {
      const fallback = firstAvailableSet(selectedSource, newSub);
      if (fallback) {
        setSelectedYear(fallback.year);
        setSelectedMonth(fallback.month);
      }
    }
  };

  // Switching review reference changes which sittings exist, so re-snap the
  // year/month selectors onto the newest sitting the new reference covers.
  const handleSourceChange = (newSource: ReferenceSource) => {
    setSelectedSource(newSource);
    if (!hasExamData(selectedSubject, selectedYear, selectedMonth, newSource)) {
      const fallback = firstAvailableSet(newSource, selectedSubject);
      if (fallback) {
        setSelectedYear(fallback.year);
        setSelectedMonth(fallback.month);
      }
    }
  };

  const handleStartExam = () => {
    if (!activeUser) {
      openAuthModal('Please sign in or create an account first to start the examination.');
      return;
    }
    setResumedSession(null);
    // A fresh sitting must not inherit the recovered position.
    setResumePoint(null);
    // Worked-solution papers have no printed choices, so they can only be
    // scored in Interactive Study mode.
    if (isWorkedSolutionSet(selectedSubject, selectedYear, selectedMonth, selectedSource)) {
      setExamMode('interactive');
    }
    const qList = getQuestionsForExam(selectedSubject, selectedYear, selectedMonth, selectedSource);
    setActiveQuestions(qList);
    setIsExamRunning(true);
    setIsExamFinished(false);
  };

  /**
   * By topics: the paper is already drawn, so there is no sitting to look up.
   * Same guards as a normal start — an account is still required for scoring
   * and for the leaderboard to stay meaningful.
   *
   * `saved` means this is a drill being picked up from the parked list rather
   * than a fresh draw. The position, answers, flags and clock come from the
   * record; the entry is dropped from the list because the drill is live again
   * and the engine's autosave covers a crash from here on.
   */
  const handleStartTopicExam = (
    questions: import('./data/topicBanks').TopicQuestion[],
    saved?: SavedDrill
  ) => {
    if (!activeUser) {
      openAuthModal('Please sign in or create an account first to start the examination.');
      return;
    }
    setResumedSession(null);
    if (saved) {
      /*
       * A parked drill's clock is frozen (see `data/savedDrills.ts`), so both
       * figures are restored exactly as they were left — no away time is added
       * and none is subtracted.
       */
      setTimerMode(saved.timerMode);
      if (saved.timerMode === 'exam_timer' && saved.totalDurationSeconds > 0) {
        // `totalDurationSeconds` is derived from this, so the restored
        // countdown has to be measured against the same clock it started on.
        setCustomMinutes(Math.max(1, Math.round(saved.totalDurationSeconds / 60)));
      }
      setResumePoint({
        currentIndex: saved.currentIndex,
        userAnswers: saved.userAnswers,
        flaggedQuestions: saved.flaggedQuestions,
        secondsElapsed: saved.secondsElapsed,
        secondsRemaining: saved.secondsRemaining,
      });
      removeSavedDrill(saved.id, activeUser.uid);
    } else {
      // A fresh draw must not inherit the position of a drill just resumed.
      setResumePoint(null);
    }
    setExamMode('interactive');
    setActiveQuestions(questions);
    setIsExamRunning(true);
    setIsExamFinished(false);
  };

  const handleResumeExam = (session: PausedExamSession) => {
    if (!activeUser) {
      openAuthModal('Please sign in or create an account first to resume your exam session.');
      return;
    }
    const sessionSource = session.source ?? 'Gillesania';
    setSelectedSource(sessionSource);
    setSelectedSubject(session.subject);
    setSelectedYear(session.year);
    setSelectedMonth(session.month);
    setTimerMode(session.timerMode);
    setExamMode('interactive');
    setResumedSession(session);
    // A paused session and a recovered interruption are both "where to start";
    // the one just chosen wins.
    setResumePoint(null);
    const qList = getQuestionsForExam(session.subject, session.year, session.month, sessionSource);
    setActiveQuestions(qList);
    setIsExamRunning(true);
    setIsExamFinished(false);
  };

  const handleSaveAndExitExam = (state: {
    currentIndex: number;
    userAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>;
    flaggedQuestions: Record<string, boolean>;
    secondsElapsed: number;
    secondsRemaining: number;
  }) => {
    /*
     * A drill is parked in its own list, not in the paused-session list: that
     * one is keyed by subject/year/month, which a drill does not have. The draw
     * itself is the paper, so the id list is what gets stored — see
     * `data/savedDrills.ts`.
     */
    if (isTopicDrill(activeQuestions)) {
      saveDrill({
        topicIds: activeQuestions.map((q) => q.topicId).filter((id): id is string => !!id),
        questionIds: activeQuestions.map((q) => q.id),
        currentIndex: state.currentIndex,
        userAnswers: state.userAnswers,
        flaggedQuestions: state.flaggedQuestions,
        secondsElapsed: state.secondsElapsed,
        secondsRemaining: state.secondsRemaining,
        totalQuestions: activeQuestions.length,
        totalDurationSeconds,
        timerMode,
        examMode,
        ownerId: activeUser?.uid,
      });
      // The drill now lives in the parked list; keeping the autosave as well
      // would offer the same drill twice on the next load.
      clearLiveSession();
      setIsExamRunning(false);
      setResumedSession(null);
      setResumePoint(null);
      setCurrentTab('setup');
      return;
    }

    const scratchpadId = getExamStorageBase(selectedSubject, selectedYear, selectedMonth, selectedSource);
    const storageKeyPrefix = `${scratchpadId}_`;

    syncExamScratchpadRecord({
      subject: selectedSubject,
      year: selectedYear,
      month: selectedMonth,
      storageKeyPrefix,
    }).catch((e) => console.warn('Failed to sync scratchpad record on pause in App:', e));

    const sessionToSave: PausedExamSession = {
      id: getSessionKey(selectedSubject, selectedYear, selectedMonth, selectedSource),
      subject: selectedSubject,
      year: selectedYear,
      month: selectedMonth,
      source: selectedSource,
      timerMode: timerMode === 'stopwatch' ? 'stopwatch' : 'no_limit',
      examMode: 'interactive',
      currentIndex: state.currentIndex,
      userAnswers: state.userAnswers,
      flaggedQuestions: state.flaggedQuestions,
      secondsElapsed: state.secondsElapsed,
      savedAt: new Date().toISOString(),
      totalQuestions: activeQuestions.length,
      answeredCount: Object.keys(state.userAnswers).length,
      scratchpadId,
    };
    savePausedSession(sessionToSave);
    // The sitting now lives in the paused list, which is what the setup screen
    // offers. Keeping the autosave too would prompt for the same paper twice.
    clearLiveSession();
    setIsExamRunning(false);
    setResumedSession(null);
    setResumePoint(null);
    setCurrentTab('setup');
  };

  /**
   * Solo practice is the adventurer's training ground. A by-topic drill or a
   * Gillesania paper grows appraisal stats and can earn Skill Points, without
   * touching the wins, streak or solve time that decide Arena rank.
   *
   * Fire-and-forget on purpose: a failed RPG write must never hold up the
   * results screen or the drill ledger, which are the points of the sitting.
   */
  const creditTraining = (correct: number, scorable: number) => {
    const uid = activeUser?.uid;
    if (!uid || correct <= 0 || scorable <= 0) return;
    const name =
      activeUser?.displayName || activeUser?.email?.split('@')[0] || 'Adventurer';
    void loadAdventurerProfile(uid, name)
      .then((adventurer) => recordTrainingPerformance(adventurer, { correct, scorable }))
      .catch((err) => console.warn('Training credit unavailable:', err));
  };

  const handleSubmitExam = (
    userAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>,
    timeSpentSeconds: number
  ) => {
    /*
     * Items whose key has not been encoded are excluded, not marked wrong.
     * `percentage` is null when the whole paper is unkeyed — today that is any
     * Statics drill — and such an attempt must not reach the leaderboards: a
     * recorded 0/176 would rank the learner last for a paper that cannot be
     * passed yet, and would drag down the GWA computed from it.
     *
     * A topic drill is excluded even when every item is keyed. Drills are
     * practice: randomly drawn, short, narrowly scoped, and different for every
     * learner, so ranking one against a board paper is meaningless in both
     * directions. Note that this cannot be inferred from `selectedSubject` /
     * `selectedYear` — those still hold whatever was last picked on the setup
     * screen, which is exactly how drills used to end up filed as "MSTC May"
     * attempts and counted on the leaderboards.
     */
    const topicDrill = isTopicDrill(activeQuestions);
    const summary = summariseScore(activeQuestions, userAnswers);
    const correctCount = summary.correct;
    const ratingPercentage = summary.percentage ?? 0;
    const passedArea = summary.percentage !== null && ratingPercentage >= 50.0;
    const gradable = isPublishable(summary) && !topicDrill;
    const attemptId = `attempt-${Date.now()}`;
    const scratchpadId = getExamStorageBase(selectedSubject, selectedYear, selectedMonth, selectedSource);
    const storageKeyPrefix = `${scratchpadId}_`;

    syncExamScratchpadRecord({
      subject: selectedSubject,
      year: selectedYear,
      month: selectedMonth,
      storageKeyPrefix,
      attemptId,
      ...(gradable
        ? { score: correctCount, totalQuestions: summary.scorable, ratingPercentage }
        : {}),
    }).catch((e) => console.warn('Failed to sync scratchpad record on submit in App:', e));

    const newAttempt: ExamAttempt = {
      id: attemptId,
      attemptIndexInSubject: 1, // Will be computed inside saveAttempt
      subject: selectedSubject,
      year: selectedYear,
      month: selectedMonth,
      source: selectedSource,
      date: new Date().toISOString(),
      timeSpentSeconds,
      timerMode,
      isInteractive: examMode === 'interactive',
      userAnswers,
      score: correctCount,
      totalQuestions: summary.scorable,
      ratingPercentage,
      passedArea,
      scratchpadId,
    };

    /*
     * An ungradable paper is not written to local history or to Firestore.
     * Both feed the GWA, the paired-cycle report and the leaderboards, and a
     * row scored against a placeholder key would follow the learner around
     * long after the real key arrives. The sitting still ends normally — the
     * results screen explains that the score is pending.
     */
    if (gradable) {
      const updatedList = saveAttempt(newAttempt);
      setAttempts(updatedList);

      // If user is authenticated, also sync attempt to Firestore
      if (activeUser) {
        recordExamAttempt({
          userId: activeUser.uid,
          userEmail: activeUser.email || '',
          subject: selectedSubject,
          year: selectedYear,
          month: selectedMonth,
          score: correctCount,
          totalQuestions: summary.scorable,
          ratingPercentage,
          passedArea,
          timeSpentSeconds,
          timerMode,
          completedAt: new Date().toISOString(),
        }).catch((e) => console.warn('Cloud attempt record fallback:', e));

        // Besavilla papers are reference notes, not practice. Gillesania board
        // papers count towards the adventurer's training.
        if (selectedSource !== 'Besavilla') {
          creditTraining(correctCount, summary.scorable);
        }
      }
    } else {
      /*
       * A drill is not written as an attempt — that decision stands, because a
       * drill must never reach the GWA, the paired cycles or the leaderboards.
       * But throwing the result away entirely left the learner's practice
       * invisible, and a board paper only yields a question or two per topic.
       *
       * So the outcome goes to the drill ledger instead: keyed by the topic the
       * bank stamped on the items, never scored against a paper, never ranked.
       * Items without a key are skipped for the same reason they are skipped
       * everywhere else — unknown is not wrong.
       */
      if (topicDrill) {
        /*
         * Each item is folded with the weight it carried *while the learner was
         * sitting it*, read here rather than from component state: the engine's
         * ratings are saved to localStorage on every tap, so this read sees the
         * same map the control was showing. Freezing the weight into the ledger
         * is deliberate — re-rating an item tomorrow must not rewrite what last
         * week's drill meant.
         */
        const ratings = loadDifficulty(activeUser?.uid);

        const perTopic = new Map<
          string,
          { correct: number; scorable: number; weight: number; weightedCorrect: number; easyMisses: number; rated: number }
        >();

        for (const q of activeQuestions) {
          if (!q.topicId || isKeyPending(q)) continue;

          const row =
            perTopic.get(q.topicId) ??
            { correct: 0, scorable: 0, weight: 0, weightedCorrect: 0, easyMisses: 0, rated: 0 };

          const weight = weightOf(ratings, q.id);
          const flag = ratings[q.id];
          const isCorrect = userAnswers[q.id] === q.correctAnswer;

          row.scorable++;
          row.weight += weight;
          if (isCorrect) {
            row.correct++;
            row.weightedCorrect += weight;
          } else if (flag === 'easy') {
            // Marked easy, still missed: a slip, not a gap. Worth its own count.
            row.easyMisses++;
          }
          if (flag) row.rated++;

          perTopic.set(q.topicId, row);
        }

        for (const [topicId, row] of perTopic) {
          recordDrillResult({
            topicId,
            correct: row.correct,
            scorable: row.scorable,
            seconds: timeSpentSeconds,
            weight: row.weight,
            weightedCorrect: row.weightedCorrect,
            easyMisses: row.easyMisses,
            rated: row.rated,
          });
        }

        // A drill is the training ground proper: it grows the adventurer even
        // though it never reaches the GWA, the cycles or the leaderboards.
        creditTraining(correctCount, summary.scorable);
      }

      console.info(
        topicDrill
          ? `Drill not recorded: a by-topics drill is practice and does not count towards the leaderboards.`
          : `Attempt not recorded: ${summary.pending} of ${activeQuestions.length} items have no answer key yet.`
      );
    }

    deletePausedSession(selectedSubject, selectedYear, selectedMonth, selectedSource);
    setResumedSession(null);
    setResumePoint(null);
    setLastUserAnswers(userAnswers);
    setLastTimeSpent(timeSpentSeconds);
    setIsExamRunning(false);
    setIsExamFinished(true);
  };

  const handleRetakeSameArea = () => {
    handleStartExam();
  };

  const handleTakeNextArea = (nextSub: SubjectArea) => {
    handleSubjectChange(nextSub);
    setIsExamFinished(false);
    setCurrentTab('setup');
  };

  const handleViewPerformance = () => {
    setIsExamFinished(false);
    setCurrentTab('performance');
  };

  const handleExitHome = () => {
    setIsExamRunning(false);
    setIsExamFinished(false);
    setResumedSession(null);
    setResumePoint(null);
    setCurrentTab('setup');
  };

  // Compute duration in seconds for timer
  const totalDurationSeconds =
    timerMode === 'exam_timer' ? customMinutes * 60 : 0;

  const isAurora = themeConfig.id === 'aurora_glass';
  const isTerrarium = themeConfig.id === 'terrarium_orb';
  const isMatilda = themeConfig.id === 'matilda_3d';
  const isParticle = themeConfig.id === 'particle_flow';
  const isSubmerged = themeConfig.id === 'submerged_era';
  const isUnderwave = themeConfig.id === 'underwave';
  const isCyberpunk = themeConfig.id === 'cyberdeck_2077';
  const isMinecraft = themeConfig.id === 'minecraft';
  const isMinecraftFireplace = themeConfig.id === 'minecraft_fireplace';
  const isAnyMinecraft = isMinecraft || isMinecraftFireplace;
  const minecraftVariant = isMinecraftFireplace ? 'minecraft_fireplace' : 'minecraft';
  const isBlockworld = themeConfig.id === 'blockworld';
  const is3DTheme =
    isAurora ||
    isTerrarium ||
    isMatilda ||
    isParticle ||
    isSubmerged ||
    isUnderwave ||
    isCyberpunk ||
    isAnyMinecraft ||
    isBlockworld;

  // Cyberdeck & Minecraft mods: tab-insert blip when the user changes views
  const prevTabRef = React.useRef(currentTab);
  useEffect(() => {
    if (prevTabRef.current !== currentTab) {
      if (isCyberpunk) cyberdeckAudio.tab();
      if (isAnyMinecraft) minecraftAudio.tab();
    }
    prevTabRef.current = currentTab;
  }, [currentTab, isCyberpunk, isAnyMinecraft]);

  return (
    <CyberdeckAudioProvider active={isCyberpunk}>
      <MinecraftAudioProvider active={isAnyMinecraft} variant={minecraftVariant}>
      {isSubmerged && (
        <div className="scene-layer opacity-65 pointer-events-none">
          <SubmergedEra3D mode="background" interactive={false} />
        </div>
      )}
      {isUnderwave && <UnderwaveBackdrop />}
      {isCyberpunk && <CyberdeckBackdrop />}
      {isAnyMinecraft && <MinecraftBackdrop variant={minecraftVariant} />}
      {isBlockworld && <BlockworldBackdrop />}
      {isAurora && (
        <div className="scene-layer">
          <Scene3D variant="background" accent={themeConfig.accent} />
        </div>
      )}
      {isTerrarium && (
        <div className="scene-layer opacity-50 pointer-events-none">
          <TerrariumOrb3D mode="background" accent={themeConfig.accent} interactive={false} />
        </div>
      )}
      {isMatilda && (
        <div className="scene-layer opacity-45 pointer-events-none">
          <Matilda3D mode="background" accent={themeConfig.accent} interactive={false} />
        </div>
      )}
      {isParticle && (
        <>
          {/* Dynamic Reactive Background Atmosphere that morphs when 3D particles are manipulated */}
          <div
            className="fixed inset-0 pointer-events-none z-0 transition-all duration-300"
            style={{
              background: `radial-gradient(${Math.round(35 + particleTheme.effectiveTension * 32)}rem ${Math.round(
                25 + particleTheme.effectiveTension * 24
              )}rem at 50% 12%, ${particleTheme.primaryColor}${Math.round(
                Math.min(255, (0.08 + particleTheme.effectiveTension * 0.12) * 255)
              ).toString(16).padStart(2, '0')}, transparent 70%),
              radial-gradient(${Math.round(38 + particleTheme.effectiveTension * 28)}rem ${Math.round(
                28 + particleTheme.effectiveTension * 24
              )}rem at 85% 85%, ${particleTheme.secondaryColor}${Math.round(
                Math.min(255, (0.06 + particleTheme.effectiveTension * 0.10) * 255)
              ).toString(16).padStart(2, '0')}, transparent 70%),
              radial-gradient(40rem 35rem at 15% 75%, ${particleTheme.primaryColor}16, transparent 75%),
              #040714`,
            }}
          />
          <div className="scene-layer opacity-60 pointer-events-none">
            <ParticleSystem3D mode="background" interactive={false} />
          </div>
        </>
      )}
      <div
        className={`min-h-screen flex flex-col transition-colors duration-250 ${is3DTheme ? 'app-above-scene' : ''}`}
        style={{
          backgroundColor: is3DTheme ? 'transparent' : themeConfig.bgPage,
          color: themeConfig.textPrimary,
        }}
      >
        <Navbar
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          activeSubject={selectedSubject}
          onSubjectChange={handleSubjectChange}
          isExamRunning={isExamRunning}
          multiplayerLocked={multiplayerLocked}
          onOpenThemeModal={() => setIsThemeModalOpen(true)}
          onOpenTour={() => setIsTourOpen(true)}
          onOpenContactAdmin={() => handleOpenContactAdmin('message')}
          onOpenChangelog={openChangelog}
          hasUnseenChanges={hasUnseenChanges}
        />

        {/* Offers the new build when the service worker has one waiting, and
            names what changed in it */}
        <UpdatePrompt onOpenChangelog={openChangelog} />

        {/* The full release history, reachable long after the prompt is gone */}
        {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}

        {/* Offers back a sitting interrupted by a refresh or a closed tab */}
        {interrupted && (
          <ResumeSessionModal
            session={interrupted}
            canResume={interruptedResolvable}
            onResume={handleResumeInterrupted}
            onDiscard={handleDiscardInterrupted}
            onLater={() => setInterrupted(null)}
          />
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {/*
            Multiplayer is its own section, not a corner of the exam portal: a
            room is a place with other people in it, and its paper runs on its
            own clock rather than the portal's selected paper.
          */}
          {currentTab === 'live' && (
            <LiveRoomSession
              onExit={() => setCurrentTab('setup')}
              locked={multiplayerLocked}
              onActivityChange={setSubFeatureDetail}
            />
          )}

          {/* VIEW 1: Active Exam Engine */}
          {currentTab !== 'live' && isExamRunning && (
            <ExamEngine
              subject={selectedSubject}
              year={selectedYear}
              month={selectedMonth}
              source={selectedSource}
              questions={activeQuestions}
              timerMode={timerMode}
              totalDurationSeconds={totalDurationSeconds}
              examMode={examMode}
              initialCurrentIndex={engineStart?.currentIndex}
              initialUserAnswers={engineStart?.userAnswers}
              initialFlaggedQuestions={engineStart?.flaggedQuestions}
              initialSecondsElapsed={engineStart?.secondsElapsed}
              initialSecondsRemaining={engineStart?.secondsRemaining}
              ownerId={activeUser?.uid}
              onSubmit={handleSubmitExam}
              onExit={handleExitHome}
              onSaveAndExit={handleSaveAndExitExam}
            />
          )}

          {/* VIEW 2: Exam Results */}
          {currentTab !== 'live' && !isExamRunning && isExamFinished && (
            <ExamResults
              subject={selectedSubject}
              year={selectedYear}
              month={selectedMonth}
              source={selectedSource}
              questions={activeQuestions}
              userAnswers={lastUserAnswers}
              timeSpentSeconds={lastTimeSpent}
              onRetakeSameArea={handleRetakeSameArea}
              onTakeNextArea={handleTakeNextArea}
              onViewPerformance={handleViewPerformance}
              onExitHome={handleExitHome}
              ownerId={activeUser?.uid}
            />
          )}

          {/* VIEW 3: Standard Navigation Views */}
          {currentTab !== 'live' && !isExamRunning && !isExamFinished && (
            <>
              {currentTab === 'setup' && (
                <SubjectSelector
                  onStartTopicExam={handleStartTopicExam}
                  topicExamLocked={topicExamLocked}
                  selectedSubject={selectedSubject}
                  onSubjectChange={handleSubjectChange}
                  selectedSource={selectedSource}
                  onSourceChange={handleSourceChange}
                  selectedYear={selectedYear}
                  onYearChange={setSelectedYear}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  timerMode={timerMode}
                  onTimerModeChange={setTimerMode}
                  customMinutes={customMinutes}
                  onCustomMinutesChange={setCustomMinutes}
                  examMode={examMode}
                  onExamModeChange={setExamMode}
                  onStartExam={handleStartExam}
                  onResumeExam={handleResumeExam}
                  onNavigateToFlashcards={() => setCurrentTab('flashcards')}
                  onOpenTour={() => setIsTourOpen(true)}
                  onOpenDonation={handleOpenDonation}
                  onTopicModalOpenChange={setIsTopicModalOpen}
                />
              )}

              {currentTab === 'leaderboard' && (
                <LeaderboardView
                  onTakeExamArea={(sub) => {
                    handleSubjectChange(sub);
                    setCurrentTab('setup');
                  }}
                />
              )}

              {currentTab === 'announcements' && (
                <AnnouncementSection
                  onNavigateToAdmin={() => setCurrentTab('admin')}
                  onTakeExam={() => setCurrentTab('setup')}
                  onNavigateTab={(tab) => setCurrentTab(tab)}
                  onOpenThemeModal={() => setIsThemeModalOpen(true)}
                  onOpenContactAdmin={() => handleOpenContactAdmin('message')}
                  onOpenDonation={handleOpenDonation}
                />
              )}

              {currentTab === 'performance' && (
                <PerformanceReview
                  attempts={attempts}
                  onAttemptsChange={setAttempts}
                  onTakeExamArea={(sub) => {
                    handleSubjectChange(sub);
                    setCurrentTab('setup');
                  }}
                  onOpenScratchpad={(padId) => {
                    setSelectedScratchpadId(padId);
                    setCurrentTab('scratchpad');
                  }}
                  onOpenDonation={handleOpenDonation}
                  isAdmin={isAdmin}
                  ownerId={activeUser?.uid}
                />
              )}

              {currentTab === 'scratchpad' && (
                <ScratchpadHub
                  onBackToPortal={() => {
                    setSelectedScratchpadId(undefined);
                    setCurrentTab('setup');
                  }}
                  initialOpenPadId={selectedScratchpadId}
                  onOpenDonation={handleOpenDonation}
                  onActivityChange={setSubFeatureDetail}
                />
              )}

              {currentTab === 'flashcards' && (
                <FormulaCardsHub
                  onOpenDonation={handleOpenDonation}
                  onActivityChange={setSubFeatureDetail}
                />
              )}

              {currentTab === 'progress' && (
                <ProgressChecker
                  focusTopicId={progressFocusTopicId}
                  focusSetId={progressFocusSetId}
                  onFocusTopicHandled={() => setProgressFocusTopicId(null)}
                  onFocusSetHandled={() => setProgressFocusSetId(null)}
                  onActivityChange={setSubFeatureDetail}
                />
              )}

              {currentTab === 'admin' && isAdmin && (
                <AdminPanel
                  onNavigateToExam={(sub) => {
                    handleSubjectChange(sub);
                    setCurrentTab('setup');
                  }}
                />
              )}
            </>
          )}
        </main>

        {currentTab !== 'live' && !isExamRunning && !isExamFinished && (
          <DeadlinePriorityBubble
            isOnProgressTab={currentTab === 'progress'}
            onSelectTopic={(topic) => {
              setCurrentTab('progress');
              setProgressFocusTopicId(topic.id);
              setProgressFocusSetId(null);
            }}
            onSelectProbset={(topicId, setId) => {
              setCurrentTab('progress');
              setProgressFocusTopicId(topicId);
              setProgressFocusSetId(setId);
            }}
          />
        )}

        {/* Authentication Modal */}
        <AuthModal />

        {/* Theme & Fonts Customizer Modal */}
        <ThemeModal
          isOpen={isThemeModalOpen}
          onClose={() => setIsThemeModalOpen(false)}
        />

        {/* Message the Administrator Modal */}
        <ContactAdminModal
          isOpen={isContactAdminOpen}
          onClose={() => setIsContactAdminOpen(false)}
          initialTab={contactAdminInitialTab}
        />

        {/* Dynamic & Animated Web Tour / Walkthrough Guide */}
        <InteractiveTourModal
          isOpen={isTourOpen}
          onClose={() => setIsTourOpen(false)}
          onNavigateTab={(tab) => {
            setCurrentTab(tab);
          }}
          onSelectSubject={(sub) => {
            handleSubjectChange(sub);
          }}
          onOpenThemeModal={() => setIsThemeModalOpen(true)}
          onOpenContactAdmin={() => handleOpenContactAdmin('message')}
        />

        {/* Smooth Transparent Negative-Filter Custom Cursor */}
        <CustomCursor />

        {/* Floating Quick Particle Controller for the Theme (Available from any tab or during exams) */}
        {isParticle && (
          <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end">
            {isParticleRemoteOpen ? (
              <div
                className="p-3 rounded-2xl border shadow-2xl backdrop-blur-xl max-w-xs w-72 flex flex-col space-y-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200"
                style={{
                  backgroundColor: 'rgba(10, 16, 38, 0.95)',
                  borderColor: 'rgba(56, 189, 248, 0.4)',
                }}
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <div className="flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="text-xs font-bold text-cyan-200">Particle &amp; BG Remote</span>
                  </div>
                  <button
                    onClick={() => setIsParticleRemoteOpen(false)}
                    className="text-slate-400 hover:text-white text-xs px-1 rounded cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="text-[10px] text-cyan-300/80 bg-cyan-950/40 p-1.5 rounded-lg border border-cyan-500/20">
                  Manipulating particles dynamically changes the background lighting in real-time.
                </div>

                {/* Template quick buttons */}
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'heart', label: 'Heart', icon: <Heart className="w-3 h-3 text-rose-400" /> },
                      { id: 'flower', label: 'Lotus', icon: <Flower2 className="w-3 h-3 text-pink-400" /> },
                      { id: 'saturn', label: 'Saturn', icon: <Globe className="w-3 h-3 text-amber-400" /> },
                      { id: 'buddha', label: 'Buddha', icon: <Atom className="w-3 h-3 text-emerald-400" /> },
                      { id: 'fireworks', label: 'Fireworks', icon: <Flame className="w-3 h-3 text-orange-400" /> },
                      { id: 'galaxy', label: 'Galaxy', icon: <Sparkles className="w-3 h-3 text-cyan-400" /> },
                    ] as const
                  ).map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => particleTheme.setActiveTemplate(tpl.id)}
                      className={`flex items-center justify-center space-x-1 py-1 px-1.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                        particleTheme.activeTemplate === tpl.id
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {tpl.icon}
                      <span>{tpl.label}</span>
                    </button>
                  ))}
                </div>

                {/* Tension slider */}
                <div className="space-y-1 pt-1 border-t border-slate-800">
                  <div className="flex justify-between text-[10px] text-slate-300">
                    <span className="flex items-center space-x-1">
                      <Sliders className="w-3 h-3 text-cyan-400" />
                      <span>Tension / Expansion:</span>
                    </span>
                    <span className="font-mono text-cyan-300 font-bold">
                      {particleTheme.effectiveTension.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="2.6"
                    step="0.05"
                    value={particleTheme.tensionScale}
                    onChange={(e) => {
                      particleTheme.setTensionScale(parseFloat(e.target.value));
                      particleTheme.setAutoPulse(false);
                    }}
                    className="w-full accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400">
                    <button
                      onClick={() => particleTheme.setTensionScale(0.3)}
                      className="hover:text-cyan-300 cursor-pointer"
                    >
                      Pinch (0.3x)
                    </button>
                    <button
                      onClick={() => particleTheme.setTensionScale(1.0)}
                      className="hover:text-cyan-300 cursor-pointer"
                    >
                      Normal (1.0x)
                    </button>
                    <button
                      onClick={() => particleTheme.setTensionScale(2.2)}
                      className="hover:text-cyan-300 cursor-pointer"
                    >
                      Expand (2.2x)
                    </button>
                    <button
                      onClick={() => particleTheme.setAutoPulse(!particleTheme.autoPulse)}
                      className={`font-semibold cursor-pointer ${
                        particleTheme.autoPulse ? 'text-pink-400' : 'hover:text-cyan-300'
                      }`}
                    >
                      Pulse
                    </button>
                  </div>
                </div>

                {/* Color presets & camera */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                  <div className="flex items-center space-x-1">
                    {PARTICLE_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        onClick={() => particleTheme.applyColorPreset(preset)}
                        className="w-4 h-4 rounded-full border border-white/20 transition-transform hover:scale-125 cursor-pointer"
                        style={{
                          background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})`,
                        }}
                        title={preset.name}
                      />
                    ))}
                  </div>

                  <button
                    onClick={() => particleTheme.setIsCameraActive(!particleTheme.isCameraActive)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                      particleTheme.isCameraActive
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'border-cyan-500/40 text-cyan-200 hover:bg-cyan-900/40'
                    }`}
                  >
                    {particleTheme.isCameraActive ? 'Camera ON' : 'Camera Hands'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsParticleRemoteOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-bold border shadow-xl backdrop-blur-md transition-all hover:scale-105 cursor-pointer"
                style={{
                  backgroundColor: 'rgba(10, 16, 38, 0.92)',
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                  color: '#7dd3fc',
                }}
                title="Open 3D Particle & Background Controller"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                <span>Particle &amp; BG Remote</span>
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Offline connectivity indicator */}
      <OfflineIndicator />

      {/* Cyberdeck mod audio controls (music / SFX) */}
      {isCyberpunk && <CyberdeckAudioPanel />}

      {/* Minecraft GX & Minecraft Fireplace GX mod audio & backdrop controls */}
      {isAnyMinecraft && <MinecraftAudioPanel />}
      </MinecraftAudioProvider>
    </CyberdeckAudioProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
