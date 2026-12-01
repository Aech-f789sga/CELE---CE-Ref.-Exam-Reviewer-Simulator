import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ExamMonth, ReferenceSource, SubjectArea, SUBJECT_CONFIGS, TimerMode } from '../types/exam';

export const DESIGNATED_ADMIN_EMAIL = 'derrickdarrack@gmail.com';
export const PRESENCE_IDLE_TIMEOUT_MINUTES = 15;

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const LOCAL_AUTH_PROFILE_KEY = 'ce_board_auth_profile';
const ANALYTICS_EXCLUDED_KEY = 'ce_board_analytics_excluded_emails_v1';
const LOCAL_REPORTS_KEY = 'ce_board_question_reports_local_v1';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'admin' | 'user';
  isDemo?: boolean;
  createdAt: string;
  lastLoginAt: string;
  lastUsernameChangeAt?: string;
  lastUsernameChangedAt?: string;
  isManuallyRegistered?: boolean;
}

export interface CloudExamAttempt {
  id?: string;
  userId: string;
  userEmail: string;
  userDisplayName?: string;
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  source?: ReferenceSource;
  score: number;
  totalQuestions: number;
  ratingPercentage: number;
  passedArea: boolean;
  timeSpentSeconds: number;
  timerMode: TimerMode | string;
  isInteractive?: boolean;
  completedAt: string;
}

export interface SystemAnnouncement {
  id: string;
  title: string;
  message: string;
  category: 'General' | 'Exam Notice' | 'PRC Advisory' | 'Schedule' | 'Tip';
  priority: 'normal' | 'important' | 'urgent';
  isPinned: boolean;
  isActive: boolean;
  authorEmail: string;
  authorName?: string;
  announcerName?: string;
  inCharge?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserAdminMessage {
  id: string;
  userId?: string;
  senderName: string;
  senderEmail?: string;
  category:
    | 'Question Bank Request'
    | 'Bug Report'
    | 'Feature Suggestion'
    | 'Account / Access'
    | 'General Inquiry'
    | 'Admin Donation';
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'resolved' | 'replied';
  adminReply?: string;
  repliedAt?: string;
  repliedBy?: string;
  createdAt: string;
}

export interface UserPresence {
  userId: string;
  email?: string;
  userEmail?: string;
  displayName: string;
  photoURL?: string;
  role?: 'admin' | 'user';
  isOnline: boolean;
  currentTab?: string;
  currentFeature?: string;
  examDetails?: {
    subject: SubjectArea;
    year: number;
    month: ExamMonth;
  };
  lastSeenAt: string;
  lastActiveAt?: string;
  lastActivityAt?: string;
}

export interface FeatureInteraction {
  id: string;
  userId: string;
  userEmail?: string;
  userDisplayName?: string;
  featureId: string;
  featureName?: string;
  metadata?: string;
  durationSeconds: number;
  startTime: string;
  endTime: string;
  createdAt: string;
}

export const QUESTION_REPORT_REASONS = [
  'Wrong answer key',
  'Typo or broken formula',
  'Missing or wrong figure',
  'Unreadable solution scan',
  'Other issue',
] as const;

export type QuestionReportReason = (typeof QUESTION_REPORT_REASONS)[number];

export type QuestionReportStatus = 'open' | 'reviewing' | 'fixed' | 'dismissed';

export interface QuestionReport {
  id: string;
  questionId: string;
  itemNumber: number;
  questionText: string;
  options: { label: string; text: string }[];
  correctAnswer: string;
  figureCaption?: string;
  pageNumber?: number;
  category?: string;
  mode: 'by-topic' | 'by-area';
  subject: string;
  year?: number;
  month?: string;
  source?: string;
  topicId?: string;
  topicName?: string;
  reason: QuestionReportReason;
  note: string;
  reporterId?: string;
  reporterName: string;
  reporterEmail?: string | null;
  status: QuestionReportStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface OverallLeaderboardEntry {
  userId: string;
  userEmail: string;
  displayName: string;
  overallRating: number;
  averageOverallRating: number;
  totalCompletedAttempts: number;
  passedExam: boolean;
  subjectBreakdown: Record<
    SubjectArea,
    { ratingPercentage: number; score: number; totalQuestions: number }
  >;
}

export interface AreaLeaderboardEntry {
  userId: string;
  userEmail: string;
  displayName: string;
  highestRating: number;
  highestScore: number;
  totalQuestions: number;
  totalAreaAttempts: number;
  averageRating: number;
  bestTimeSpentSeconds: number;
  passedArea: boolean;
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export function isUserAdmin(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === DESIGNATED_ADMIN_EMAIL.toLowerCase();
}

export function isAnalyticsExcluded(email?: string | null): boolean {
  if (!email) return false;
  const norm = email.trim().toLowerCase();
  if (norm === DESIGNATED_ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const raw = localStorage.getItem(ANALYTICS_EXCLUDED_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(norm);
  } catch {
    return false;
  }
}

export function excludeAnalyticsAccounts<
  T extends { email?: string; userEmail?: string; userId?: string }
>(items: T[]): T[] {
  return items.filter((item) => {
    const email = item.email || item.userEmail;
    return !isAnalyticsExcluded(email);
  });
}

export async function testFirebaseConnection(): Promise<boolean> {
  try {
    await getDoc(doc(db, 'app_config', 'topic_exams'));
    return true;
  } catch {
    return false;
  }
}

export function getUsernameChangeCooldown(lastChangedAt?: string): {
  canChange: boolean;
  daysRemaining: number;
  hoursRemaining: number;
  nextAllowedDate?: Date;
  formattedRemaining: string;
} {
  if (!lastChangedAt) {
    return { canChange: true, daysRemaining: 0, hoursRemaining: 0, formattedRemaining: 'Ready' };
  }
  const last = new Date(lastChangedAt).getTime();
  if (Number.isNaN(last)) {
    return { canChange: true, daysRemaining: 0, hoursRemaining: 0, formattedRemaining: 'Ready' };
  }
  const cooldownMs = 7 * 24 * 60 * 60 * 1000;
  const nextAt = last + cooldownMs;
  const remainingMs = nextAt - Date.now();
  if (remainingMs <= 0) {
    return { canChange: true, daysRemaining: 0, hoursRemaining: 0, formattedRemaining: 'Ready' };
  }
  const daysRemaining = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
  const hoursRemaining = Math.ceil((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return {
    canChange: false,
    daysRemaining,
    hoursRemaining,
    nextAllowedDate: new Date(nextAt),
    formattedRemaining: `${daysRemaining}d ${hoursRemaining}h`,
  };
}

export async function syncUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const email = fbUser.email || '';
  const uid = sanitizeDocId(fbUser.uid);
  const userRef = doc(db, 'users', uid);
  const now = new Date().toISOString();
  const role: 'admin' | 'user' = isUserAdmin(email) ? 'admin' : 'user';

  let existing: Partial<UserProfile> | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) existing = snap.data() as UserProfile;
  } catch {
    // ignore read error
  }

  const existingChangedAt = existing?.lastUsernameChangedAt || existing?.lastUsernameChangeAt;
  const profile: UserProfile = {
    uid,
    email,
    displayName: existing?.displayName || fbUser.displayName || email.split('@')[0] || 'Candidate',
    photoURL: fbUser.photoURL || existing?.photoURL || '',
    role: existing?.role === 'admin' || role === 'admin' ? 'admin' : 'user',
    createdAt: existing?.createdAt || now,
    lastLoginAt: now,
    ...(existingChangedAt
      ? { lastUsernameChangeAt: existingChangedAt, lastUsernameChangedAt: existingChangedAt }
      : {}),
  };

  try {
    await setDoc(userRef, profile, { merge: true });
    if (profile.role === 'admin') {
      await setDoc(doc(db, 'admins', uid), { email, uid, grantedAt: now }, { merge: true });
    }
  } catch (err) {
    console.warn('Could not persist user profile to Firestore:', err);
  }

  try {
    localStorage.setItem(LOCAL_AUTH_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
}

export async function loginWithGoogle(): Promise<{
  profile?: UserProfile;
  errorCode?: string;
  error?: string;
}> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await syncUserProfile(cred.user);
    return { profile };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err
        ? String((err as { code?: unknown }).code)
        : 'auth/popup-error';
    const message = err instanceof Error ? err.message : 'Google Sign-In failed.';
    return { errorCode: code, error: message };
  }
}

export async function logoutUser(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_AUTH_PROFILE_KEY);
  } catch {
    // ignore
  }
  await signOut(auth);
}

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<{ success: boolean; user?: FirebaseUser; profile?: UserProfile; error?: string }> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const profile = await syncUserProfile(cred.user);
    return { success: true, user: cred.user, profile };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sign-in failed.';
    return { success: false, error: msg };
  }
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  displayName?: string
): Promise<{ success: boolean; user?: FirebaseUser; profile?: UserProfile; error?: string }> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName?.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => undefined);
    }
    const profile = await syncUserProfile(cred.user);
    return { success: true, user: cred.user, profile };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Registration failed.';
    return { success: false, error: msg };
  }
}

export async function authenticateLocalGoogleUser(
  email: string,
  displayName: string,
  photoURL = ''
): Promise<UserProfile> {
  const normEmail = email.trim().toLowerCase();
  const uid = sanitizeDocId(`local_${normEmail}`);
  const now = new Date().toISOString();
  const role: 'admin' | 'user' = isUserAdmin(normEmail) ? 'admin' : 'user';

  const profile: UserProfile = {
    uid,
    email: normEmail,
    displayName: displayName.trim() || normEmail.split('@')[0] || 'Candidate',
    photoURL,
    role,
    createdAt: now,
    lastLoginAt: now,
  };

  try {
    await setDoc(doc(db, 'users', uid), profile, { merge: true });
  } catch {
    // Local profile still works offline/unprivileged
  }

  try {
    localStorage.setItem(LOCAL_AUTH_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
}

export async function updateUsernameWithWeeklyLimit(
  uid: string,
  newName: string
): Promise<{ success: boolean; error?: string; profile?: UserProfile; nextAllowedDate?: Date }> {
  const trimmed = newName.trim();
  if (!trimmed || trimmed.length < 2) {
    return { success: false, error: 'Username must be at least 2 characters.' };
  }

  const safeUid = sanitizeDocId(uid);
  const userRef = doc(db, 'users', safeUid);
  let current: UserProfile | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) current = snap.data() as UserProfile;
  } catch {
    // fallback to localStorage
  }
  if (!current) {
    try {
      const cached = localStorage.getItem(LOCAL_AUTH_PROFILE_KEY);
      if (cached) current = JSON.parse(cached) as UserProfile;
    } catch {
      // ignore
    }
  }

  const cooldown = getUsernameChangeCooldown(
    current?.lastUsernameChangedAt || current?.lastUsernameChangeAt
  );
  if (!cooldown.canChange && current?.role !== 'admin') {
    return {
      success: false,
      error: `Username can only be changed once a week. Try again in ${cooldown.formattedRemaining}.`,
      nextAllowedDate: cooldown.nextAllowedDate,
    };
  }

  const now = new Date().toISOString();
  const updated: UserProfile = {
    uid: safeUid,
    email: current?.email || '',
    displayName: trimmed,
    photoURL: current?.photoURL || '',
    role: current?.role || 'user',
    createdAt: current?.createdAt || now,
    lastLoginAt: now,
    lastUsernameChangeAt: now,
    lastUsernameChangedAt: now,
  };

  try {
    await setDoc(userRef, updated, { merge: true });
  } catch {
    // ignore if offline
  }
  try {
    localStorage.setItem(LOCAL_AUTH_PROFILE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return { success: true, profile: updated };
}

export async function recordExamAttempt(attempt: {
  id?: string;
  userId: string;
  userEmail?: string;
  userDisplayName?: string;
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  source?: ReferenceSource;
  score: number;
  totalQuestions: number;
  ratingPercentage: number;
  passedArea: boolean;
  timeSpentSeconds: number;
  timerMode: TimerMode | string;
  isInteractive?: boolean;
  completedAt: string;
}): Promise<void> {
  const safeId = sanitizeDocId(
    attempt.id || `att_${attempt.userId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  const docData: CloudExamAttempt = {
    ...attempt,
    id: safeId,
    userId: sanitizeDocId(attempt.userId),
    userEmail: attempt.userEmail || '',
    isInteractive: attempt.isInteractive ?? false,
  };
  await setDoc(doc(db, 'examAttempts', safeId), docData, { merge: true });
}

export async function fetchExamAttempts(
  userId?: string,
  includeAll = true
): Promise<CloudExamAttempt[]> {
  const snap = await getDocs(collection(db, 'examAttempts'));
  let rows = snap.docs.map((d) => {
    const data = d.data() as CloudExamAttempt;
    return {
      ...data,
      id: data.id || d.id,
      userEmail: data.userEmail || '',
    };
  });
  if (!includeAll && userId) {
    const safeUid = sanitizeDocId(userId);
    rows = rows.filter((r) => r.userId === safeUid || r.userId === userId);
  }
  return rows.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
}

export async function fetchAllAttemptsForLeaderboard(): Promise<CloudExamAttempt[]> {
  try {
    return await fetchExamAttempts(undefined, true);
  } catch {
    return [];
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch {
    return [];
  }
}

/**
 * Was this account created by a real sign-in, or by one of the local shortcuts?
 *
 * Only `loginWithGoogle` / `loginWithEmailPassword` hand out a genuine Firebase
 * UID — 28 characters of base62 that never begin with a word. The two
 * non-Google paths mint their own: `authenticateLocalGoogleUser` uses
 * `local_<email>` and `registerUserByAdmin` uses `manual_<email>`. So the
 * prefix is the discriminator, and it is the only one that survives the fact
 * that a fabricated profile carries a perfectly ordinary `email` field.
 */
export function isNonGoogleUid(uid?: string | null): boolean {
  if (!uid) return false;
  return uid.startsWith('local_') || uid.startsWith('manual_');
}

export interface AdminAccount {
  uid: string;
  email: string;
  displayName: string;
  /** True when the account was created without Firebase Auth. */
  nonGoogle: boolean;
  /** The designated super administrator is never revoked — revoking it would
   *  leave nobody able to reach the panel. */
  protectedAccount: boolean;
}

/** Every account carrying admin rights, annotated with how it got here. */
export function listAdminAccounts(users: UserProfile[]): AdminAccount[] {
  return users
    .filter(
      (u) =>
        u.role === 'admin' ||
        (u.email || '').trim().toLowerCase() === DESIGNATED_ADMIN_EMAIL.toLowerCase()
    )
    .map((u) => ({
      uid: u.uid,
      email: (u.email || '').trim().toLowerCase(),
      displayName: u.displayName || (u.email || '').split('@')[0] || 'Candidate',
      nonGoogle: isNonGoogleUid(u.uid),
      protectedAccount:
        (u.email || '').trim().toLowerCase() === DESIGNATED_ADMIN_EMAIL.toLowerCase(),
    }))
    .sort((a, b) => Number(a.nonGoogle) - Number(b.nonGoogle) || a.email.localeCompare(b.email));
}

/**
 * Strip admin rights from every account that never signed in with Google.
 *
 * Demotes rather than deletes. A revoked account keeps its profile, its
 * attempts and its history; it simply stops being an administrator. The
 * `admins/{uid}` marker is removed too, because the security rules treat that
 * document as proof of admin on its own — demoting the profile while leaving
 * the marker would change nothing at all.
 */
export async function revokeNonGoogleAdmins(
  users: UserProfile[]
): Promise<{ revoked: AdminAccount[]; failed: { email: string; error: string }[] }> {
  const targets = listAdminAccounts(users).filter((a) => a.nonGoogle && !a.protectedAccount);
  const revoked: AdminAccount[] = [];
  const failed: { email: string; error: string }[] = [];

  for (const account of targets) {
    try {
      await setDoc(
        doc(db, 'users', account.uid),
        { role: 'user' as const },
        { merge: true }
      );
      // The marker document is a second, independent grant of admin in
      // firestore.rules; removing only the profile role would leave it intact.
      await deleteDoc(doc(db, 'admins', account.uid)).catch(() => undefined);
      revoked.push(account);
    } catch (err) {
      failed.push({
        email: account.email,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  return { revoked, failed };
}

export async function registerUserByAdmin(
  email: string,
  displayName?: string
): Promise<UserProfile> {
  const norm = email.trim().toLowerCase();
  const uid = sanitizeDocId(`manual_${norm}`);
  const now = new Date().toISOString();
  const profile: UserProfile = {
    uid,
    email: norm,
    displayName: displayName?.trim() || norm.split('@')[0] || 'Candidate',
    photoURL: '',
    role: isUserAdmin(norm) ? 'admin' : 'user',
    createdAt: now,
    lastLoginAt: now,
    isManuallyRegistered: true,
  };
  await setDoc(doc(db, 'users', uid), profile, { merge: true });
  return profile;
}

export function computeLeaderboards(
  attempts: CloudExamAttempt[],
  users: UserProfile[]
): {
  overall: OverallLeaderboardEntry[];
  perArea: Record<SubjectArea, AreaLeaderboardEntry[]>;
} {
  const userMap = new Map<string, UserProfile>();
  users.forEach((u) => {
    userMap.set(u.uid, u);
    if (u.email) userMap.set(u.email.toLowerCase(), u);
  });

  const byUser = new Map<string, CloudExamAttempt[]>();
  attempts.forEach((att) => {
    const key = att.userId || att.userEmail || 'anon';
    const arr = byUser.get(key) ?? [];
    arr.push(att);
    byUser.set(key, arr);
  });

  const overall: OverallLeaderboardEntry[] = [];
  const perArea: Record<SubjectArea, AreaLeaderboardEntry[]> = {
    MSTC: [],
    HPGE: [],
    PSAD: [],
  };

  const areas: SubjectArea[] = ['MSTC', 'HPGE', 'PSAD'];

  byUser.forEach((userAttempts, uid) => {
    const first = userAttempts[0];
    const profile =
      userMap.get(uid) ||
      (first.userEmail ? userMap.get(first.userEmail.toLowerCase()) : undefined);
    const displayName =
      profile?.displayName || first.userDisplayName || first.userEmail?.split('@')[0] || 'Candidate';
    const userEmail = profile?.email || first.userEmail || '';

    const bestPerArea: Partial<Record<SubjectArea, CloudExamAttempt>> = {};

    areas.forEach((area) => {
      const areaAttempts = userAttempts.filter((a) => a.subject === area);
      if (areaAttempts.length === 0) return;

      const sorted = [...areaAttempts].sort((a, b) => {
        if (b.ratingPercentage !== a.ratingPercentage) {
          return b.ratingPercentage - a.ratingPercentage;
        }
        return (a.timeSpentSeconds || 999999) - (b.timeSpentSeconds || 999999);
      });
      const best = sorted[0];
      bestPerArea[area] = best;

      const avg =
        Math.round(
          (areaAttempts.reduce((acc, a) => acc + a.ratingPercentage, 0) / areaAttempts.length) * 100
        ) / 100;

      perArea[area].push({
        userId: uid,
        userEmail,
        displayName,
        highestRating: best.ratingPercentage,
        highestScore: best.score,
        totalQuestions: best.totalQuestions,
        totalAreaAttempts: areaAttempts.length,
        averageRating: avg,
        bestTimeSpentSeconds: best.timeSpentSeconds || 0,
        passedArea: best.ratingPercentage >= 50,
      });
    });

    if (bestPerArea.MSTC && bestPerArea.HPGE && bestPerArea.PSAD) {
      const m = bestPerArea.MSTC;
      const h = bestPerArea.HPGE;
      const p = bestPerArea.PSAD;

      const gwa =
        Math.round(
          (m.ratingPercentage * SUBJECT_CONFIGS.MSTC.weight +
            h.ratingPercentage * SUBJECT_CONFIGS.HPGE.weight +
            p.ratingPercentage * SUBJECT_CONFIGS.PSAD.weight) *
            100
        ) / 100;

      const avgAll =
        Math.round(
          (userAttempts.reduce((sum, a) => sum + a.ratingPercentage, 0) / userAttempts.length) * 100
        ) / 100;

      const passedExam =
        gwa >= 70 &&
        m.ratingPercentage >= 50 &&
        h.ratingPercentage >= 50 &&
        p.ratingPercentage >= 50;

      overall.push({
        userId: uid,
        userEmail,
        displayName,
        overallRating: gwa,
        averageOverallRating: avgAll,
        totalCompletedAttempts: userAttempts.length,
        passedExam,
        subjectBreakdown: {
          MSTC: {
            ratingPercentage: m.ratingPercentage,
            score: m.score,
            totalQuestions: m.totalQuestions,
          },
          HPGE: {
            ratingPercentage: h.ratingPercentage,
            score: h.score,
            totalQuestions: h.totalQuestions,
          },
          PSAD: {
            ratingPercentage: p.ratingPercentage,
            score: p.score,
            totalQuestions: p.totalQuestions,
          },
        },
      });
    }
  });

  overall.sort((a, b) => b.overallRating - a.overallRating);
  areas.forEach((area) => {
    perArea[area].sort((a, b) => {
      if (b.highestRating !== a.highestRating) return b.highestRating - a.highestRating;
      return a.bestTimeSpentSeconds - b.bestTimeSpentSeconds;
    });
  });

  return { overall, perArea };
}

export function formatAnnouncerName(ann: Partial<SystemAnnouncement>): string {
  return ann.announcerName || ann.authorName || ann.authorEmail?.split('@')[0] || 'Administrator';
}

export async function fetchAnnouncements(activeOnly = false): Promise<SystemAnnouncement[]> {
  try {
    const snap = await getDocs(collection(db, 'announcements'));
    let list = snap.docs.map((d) => d.data() as SystemAnnouncement);
    if (activeOnly) list = list.filter((a) => a.isActive !== false);
    return list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  } catch {
    return [];
  }
}

export function subscribeAnnouncements(
  cb: (announcements: SystemAnnouncement[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'announcements'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SystemAnnouncement)
        .filter((a) => a.isActive !== false)
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
      cb(list);
    },
    () => cb([])
  );
}

export async function createAnnouncement(
  ann: Omit<SystemAnnouncement, 'id' | 'createdAt'>
): Promise<SystemAnnouncement> {
  const id = sanitizeDocId(`ann_${Date.now()}`);
  const created: SystemAnnouncement = {
    ...ann,
    id,
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'announcements', id), created);
  return created;
}

export async function updateAnnouncement(
  id: string,
  patch: Partial<SystemAnnouncement>
): Promise<void> {
  await updateDoc(doc(db, 'announcements', sanitizeDocId(id)), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await deleteDoc(doc(db, 'announcements', sanitizeDocId(id)));
}

export async function sendMessageToAdmin(msg: {
  senderName: string;
  senderEmail?: string;
  category: UserAdminMessage['category'];
  subject: string;
  message: string;
  userId?: string;
}): Promise<UserAdminMessage> {
  const id = sanitizeDocId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const created: UserAdminMessage = {
    ...msg,
    id,
    status: 'unread',
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'userMessages', id), created);
  return created;
}

export async function fetchUserMessagesBySender(
  uid: string,
  email?: string
): Promise<UserAdminMessage[]> {
  try {
    const safeUid = sanitizeDocId(uid);
    const snap = await getDocs(
      query(collection(db, 'userMessages'), where('userId', '==', safeUid))
    );
    const list = snap.docs.map((d) => d.data() as UserAdminMessage);
    if (email) {
      return list.filter((m) => !m.senderEmail || m.senderEmail === email || m.userId === safeUid);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

export async function fetchUserAdminMessages(): Promise<UserAdminMessage[]> {
  try {
    const snap = await getDocs(collection(db, 'userMessages'));
    return snap.docs
      .map((d) => d.data() as UserAdminMessage)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return [];
  }
}

export async function updateAdminMessage(
  id: string,
  patch: Partial<UserAdminMessage>
): Promise<void> {
  await updateDoc(doc(db, 'userMessages', sanitizeDocId(id)), patch);
}

export async function deleteAdminMessage(id: string): Promise<void> {
  await deleteDoc(doc(db, 'userMessages', sanitizeDocId(id)));
}

export function resolvePresenceState(
  p?: Pick<UserPresence, 'isOnline' | 'lastSeenAt'> | null
): 'online' | 'idle' | 'offline' {
  if (!p) return 'offline';
  const last = Date.parse(p.lastSeenAt);
  if (Number.isNaN(last)) return 'offline';
  const mins = (Date.now() - last) / 60_000;
  if (mins > PRESENCE_IDLE_TIMEOUT_MINUTES) return 'offline';
  return p.isOnline ? 'online' : 'idle';
}

export function isUserCurrentlyOnline(
  p?: Pick<UserPresence, 'isOnline' | 'lastSeenAt'> | null
): boolean {
  return resolvePresenceState(p) !== 'offline';
}

export function isUserIdle(
  p?: Pick<UserPresence, 'isOnline' | 'lastSeenAt'> | null
): boolean {
  return resolvePresenceState(p) === 'idle';
}

export async function updateUserPresence(presence: Omit<UserPresence, 'lastSeenAt'>): Promise<void> {
  const userId = sanitizeDocId(presence.userId);
  const now = new Date().toISOString();
  const payload: UserPresence = {
    ...presence,
    userId,
    lastSeenAt: now,
    lastActiveAt: now,
    lastActivityAt: now,
  };
  await setDoc(doc(db, 'userPresence', userId), payload, { merge: true });
}

export async function fetchAllUserPresence(): Promise<UserPresence[]> {
  try {
    const snap = await getDocs(collection(db, 'userPresence'));
    return snap.docs
      .map((d) => d.data() as UserPresence)
      .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt));
  } catch {
    return [];
  }
}

export function subscribeUserPresence(cb: (list: UserPresence[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'userPresence'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as UserPresence)
        .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt));
      cb(list);
    },
    () => cb([])
  );
}

export async function logFeatureInteraction(
  interaction: Omit<FeatureInteraction, 'id' | 'createdAt' | 'startTime' | 'endTime'> & {
    startTime?: string;
    endTime?: string;
  }
): Promise<void> {
  const id = sanitizeDocId(`act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const nowMs = Date.now();
  const endIso = new Date(nowMs).toISOString();
  const startIso = new Date(nowMs - (interaction.durationSeconds || 0) * 1000).toISOString();
  const docData: FeatureInteraction = {
    ...interaction,
    id,
    userId: sanitizeDocId(interaction.userId),
    startTime: interaction.startTime || startIso,
    endTime: interaction.endTime || endIso,
    createdAt: endIso,
  };
  await setDoc(doc(db, 'featureInteractions', id), docData);
}

export async function fetchAllFeatureInteractions(limitCount = 250): Promise<FeatureInteraction[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'featureInteractions'),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      )
    );
    return snap.docs.map((d) => d.data() as FeatureInteraction);
  } catch {
    return [];
  }
}

export async function submitQuestionReport(
  report: Omit<QuestionReport, 'id' | 'status' | 'createdAt'>
): Promise<QuestionReport> {
  const id = sanitizeDocId(`rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const full: QuestionReport = {
    ...report,
    id,
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'questionReports', id), full);
  } catch {
    try {
      const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
      const list: QuestionReport[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify([full, ...list]));
    } catch {
      // ignore
    }
  }
  return full;
}

export async function fetchQuestionReports(): Promise<QuestionReport[]> {
  let remote: QuestionReport[] = [];
  try {
    const snap = await getDocs(collection(db, 'questionReports'));
    remote = snap.docs.map((d) => d.data() as QuestionReport);
  } catch {
    remote = [];
  }

  let local: QuestionReport[] = [];
  try {
    const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
    if (raw) local = JSON.parse(raw) as QuestionReport[];
  } catch {
    local = [];
  }

  const merged = new Map<string, QuestionReport>();
  [...local, ...remote].forEach((r) => merged.set(r.id, r));
  return Array.from(merged.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function updateQuestionReport(
  id: string,
  patch: { status: QuestionReportStatus; adminNote?: string },
  reviewerName: string
): Promise<void> {
  const fullPatch = {
    ...patch,
    reviewedBy: reviewerName,
    reviewedAt: new Date().toISOString(),
  };
  try {
    await updateDoc(doc(db, 'questionReports', sanitizeDocId(id)), fullPatch);
  } catch {
    try {
      const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
      if (raw) {
        const list = (JSON.parse(raw) as QuestionReport[]).map((r) =>
          r.id === id ? { ...r, ...fullPatch } : r
        );
        localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(list));
      }
    } catch {
      // ignore
    }
  }
}
