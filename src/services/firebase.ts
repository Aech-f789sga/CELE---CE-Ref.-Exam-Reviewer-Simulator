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
  getDocFromServer,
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
import { ExamMode, ExamMonth, ReferenceSource, SubjectArea, SUBJECT_CONFIGS, TimerMode } from '../types/exam';
import {
  buildFollowUpPatch,
  sortMessagesByLatestActivity,
  type MessageThreadEntry,
  type ThreadSenderRole,
} from '../utils/messageThreads';
import {
  classifyFirestoreError,
  classifyFirestoreRestProbe,
  OperationType,
  stripUndefinedValuesDeep,
  type FirestoreDiagnostic,
  type FirestoreErrorInfo,
} from '../data/firestoreDiagnostics';

export const DESIGNATED_ADMIN_EMAIL = 'derrickdarrack@gmail.com';
export const PRESENCE_IDLE_TIMEOUT_MINUTES = 15;

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const FIREBASE_CONFIG_INFO = {
  projectId: firebaseConfig.projectId || '',
  databaseId: firestoreDatabaseId?.trim() || '(default)',
  hasExplicitDatabaseId: Boolean(firestoreDatabaseId?.trim()),
};
export const db = firestoreDatabaseId
  ? getFirestore(app, firestoreDatabaseId)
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
    | 'General Message'
    | 'Admin Donation';
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'resolved' | 'replied';
  adminReply?: string;
  repliedAt?: string;
  repliedBy?: string;
  updatedAt?: string;
  thread?: MessageThreadEntry[];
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
  currentFeatureDetail?: string | null;
  examDetails?: {
    subject: SubjectArea;
    year: number;
    month: ExamMonth;
    source?: ReferenceSource;
    examMode?: ExamMode;
    isTopicDrill?: boolean;
    topicIds?: string[];
    topicNames?: string[];
    questionCount?: number;
  } | null;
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

export type { FirestoreDiagnostic } from '../data/firestoreDiagnostics';

function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
  };
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreDiagnostic {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.warn('Firestore Error:', JSON.stringify(errInfo));
  return classifyFirestoreError(error, FIREBASE_CONFIG_INFO);
}

async function probeFirestoreDatabaseViaRest(): Promise<FirestoreDiagnostic | null> {
  if (typeof fetch !== 'function' || !FIREBASE_CONFIG_INFO.projectId || !firebaseConfig.apiKey) {
    return null;
  }
  try {
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG_INFO.projectId)}` +
      `/databases/${encodeURIComponent(FIREBASE_CONFIG_INFO.databaseId)}/documents/app_config/topic_exams` +
      `?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetch(url, { method: 'GET' });
    let message: string | undefined;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      message = body?.error?.message;
    } catch {
      // ignore non-json responses
    }
    return classifyFirestoreRestProbe(res.status, message, FIREBASE_CONFIG_INFO);
  } catch {
    return null;
  }
}

export async function checkFirestoreHealth(): Promise<FirestoreDiagnostic> {
  const restDiag = await probeFirestoreDatabaseViaRest();
  if (restDiag && restDiag.kind === 'not-found') {
    console.warn(
      `Cloud Firestore database "${restDiag.databaseId}" not found for project "${restDiag.projectId}".`
    );
    return restDiag;
  }

  try {
    await getDocFromServer(doc(db, 'app_config', 'topic_exams'));
    return {
      kind: 'connected',
      code: 'ok',
      summary: 'Connected',
      detail: `Connected to Cloud Firestore (${FIREBASE_CONFIG_INFO.projectId} / ${FIREBASE_CONFIG_INFO.databaseId}).`,
      projectId: FIREBASE_CONFIG_INFO.projectId,
      databaseId: FIREBASE_CONFIG_INFO.databaseId,
    };
  } catch (error) {
    const diag = classifyFirestoreError(error, FIREBASE_CONFIG_INFO);
    if (diag.kind === 'offline' && restDiag && restDiag.kind !== 'connected') {
      return restDiag;
    }
    if (diag.kind === 'offline') {
      console.error('Please check your Firebase configuration.', diag.detail);
    }
    return diag;
  }
}

export async function testFirebaseConnection(): Promise<boolean> {
  const diag = await checkFirestoreHealth();
  return diag.kind === 'connected';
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

/**
 * One profile per address, whatever route the person signed in by.
 *
 * A profile document is keyed by UID, but this app has minted several UIDs for
 * the same person over its life: the real Firebase UID, `local_<email>` from
 * the local shortcut, `manual_<email>` from the roster form, and older
 * `admin-…`, `user-uid-…` and `google-uid-…` documents. Signing in again
 * therefore wrote a *second* profile instead of updating the first — and
 * because admin is granted by email as well as by role, every copy appeared in
 * the roster as its own administrator.
 *
 * So before any write, gather the documents that belong to this address, pick
 * the one Firebase Auth itself would address, fold the rest into it and delete
 * them. If the address had admin anywhere, the survivor keeps it.
 *
 * Deletion is best-effort: `users` deletes require admin in the rules, and a
 * learner signing in must still get a working session. Failing to delete a
 * stray copy leaves it behind, but never produces a new one.
 */
function persistAliasUidsLocally(canonicalUid: string, aliases: readonly string[]): void {
  try {
    const safe = sanitizeDocId(canonicalUid);
    const key = `ce_board_alias_uids_v1_${safe}`;
    const raw = localStorage.getItem(key);
    const prev = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(prev) ? prev.filter((v): v is string => typeof v === 'string') : [];
    const merged = Array.from(new Set([...list, ...aliases.filter(Boolean)]));
    localStorage.setItem(key, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
}

async function consolidateProfiles(
  email: string,
  preferredUid: string,
  fallbackRole: 'admin' | 'user'
): Promise<{ uid: string; role: 'admin' | 'user'; createdAt?: string; aliasUids: string[] }> {
  const norm = email.trim().toLowerCase();
  if (!norm) return { uid: preferredUid, role: fallbackRole, aliasUids: [preferredUid] };

  let docs: UserProfile[] = [];
  try {
    const snap = await getDocs(query(collection(db, 'users'), where('email', '==', norm)));
    docs = snap.docs.map((d) => d.data() as UserProfile);
  } catch {
    return { uid: preferredUid, role: fallbackRole, aliasUids: [preferredUid] };
  }
  if (docs.length === 0) return { uid: preferredUid, role: fallbackRole, aliasUids: [preferredUid] };

  const preferred = docs.find((d) => d.uid === preferredUid);
  const canonical =
    (preferred && !isNonGoogleUid(preferred.uid) ? preferred : undefined) ||
    docs.find((d) => !isNonGoogleUid(d.uid)) ||
    preferred ||
    docs[0];

  const role: 'admin' | 'user' =
    docs.some((d) => d.role === 'admin') || fallbackRole === 'admin' ? 'admin' : 'user';
  const createdAt = docs
    .map((d) => d.createdAt)
    .filter((v): v is string => Boolean(v))
    .sort()[0];

  const aliasUids = Array.from(new Set([canonical.uid, preferredUid, ...docs.map((d) => d.uid)]));
  persistAliasUidsLocally(canonical.uid, aliasUids);

  const staleUids = docs.map((d) => d.uid).filter((u) => u && u !== canonical.uid);
  if (staleUids.length > 0) {
    // Best-effort migration of RPG profile & cloud study backup before removing stale user docs
    try {
      const canonicalRpgRef = doc(db, 'rpgProfiles', sanitizeDocId(canonical.uid));
      const canonicalRpgSnap = await getDoc(canonicalRpgRef);
      if (!canonicalRpgSnap.exists()) {
        for (const staleUid of staleUids) {
          const staleRpg = await getDoc(doc(db, 'rpgProfiles', sanitizeDocId(staleUid))).catch(() => null);
          if (staleRpg?.exists()) {
            await setDoc(canonicalRpgRef, { ...staleRpg.data(), uid: sanitizeDocId(canonical.uid) }, { merge: true }).catch(() => undefined);
            break;
          }
        }
      }
    } catch {
      // ignore if unprivileged
    }
  }

  for (const stale of docs) {
    if (stale.uid === canonical.uid) continue;
    await deleteDoc(doc(db, 'admins', stale.uid)).catch(() => undefined);
    await deleteDoc(doc(db, 'users', stale.uid)).catch(() => undefined);
  }

  return { uid: canonical.uid, role, createdAt, aliasUids };
}

export async function syncUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  // Stored lower-cased. Firestore has no case-insensitive query, so a document
  // written as `Derrick@Gmail.com` would be invisible to the duplicate lookup
  // for `derrick@gmail.com` and the next sign-in would create a second profile.
  const email = (fbUser.email || '').trim().toLowerCase();
  const now = new Date().toISOString();

  // Consolidate first: the surviving document may not be the one this UID
  // addresses, because an older copy of this person may already be stored
  // under a shortcut UID.
  const consolidated = await consolidateProfiles(
    email,
    sanitizeDocId(fbUser.uid),
    isUserAdmin(email) ? 'admin' : 'user'
  );
  const uid = consolidated.uid;
  const userRef = doc(db, 'users', uid);
  const role = consolidated.role;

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
      const authUid = sanitizeDocId(fbUser.uid);
      await setDoc(doc(db, 'admins', uid), { email, uid, grantedAt: now }, { merge: true });
      if (authUid && authUid !== uid) {
        await setDoc(doc(db, 'admins', authUid), { email, uid: authUid, grantedAt: now }, { merge: true });
      }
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
  const now = new Date().toISOString();

  // The shortcut's own UID is only a fallback. If this address already has a
  // profile — and especially if it has a real Firebase one — that document is
  // reused, so signing in through the shortcut never adds a second copy of the
  // same person to the roster.
  const consolidated = await consolidateProfiles(
    normEmail,
    sanitizeDocId(`local_${normEmail}`),
    isUserAdmin(normEmail) ? 'admin' : 'user'
  );
  const uid = consolidated.uid;
  const role = consolidated.role;

  const profile: UserProfile = {
    uid,
    email: normEmail,
    displayName: displayName.trim() || normEmail.split('@')[0] || 'Candidate',
    photoURL,
    role,
    createdAt: consolidated.createdAt || now,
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
    userEmail: (attempt.userEmail || '').trim().toLowerCase(),
    isInteractive: attempt.isInteractive ?? false,
  };
  await setDoc(doc(db, 'examAttempts', safeId), docData, { merge: true });
}

export async function fetchExamAttempts(
  userId?: string,
  includeAll = true,
  userEmail?: string,
  aliasUids: readonly string[] = []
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
  if (!includeAll && (userId || userEmail)) {
    const safeUid = userId ? sanitizeDocId(userId) : '';
    const normEmail = (userEmail || '').trim().toLowerCase();
    const uidSet = new Set([userId, safeUid, ...aliasUids].filter(Boolean));
    rows = rows.filter(
      (r) =>
        uidSet.has(r.userId) ||
        (normEmail && r.userEmail.trim().toLowerCase() === normEmail)
    );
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

/**
 * One row per address.
 *
 * The same person can be stored more than once — a real Firebase profile plus
 * one or more documents left by the shortcut sign-ins — and every consumer of
 * this list draws a row per document. That is how one administrator came to be
 * counted as four. The survivor is the account Firebase Auth itself would
 * address, then an administrator, then the oldest profile, so the row that
 * remains is the one carrying the real history.
 *
 * Order of first appearance is preserved, and profiles with no email are passed
 * through untouched rather than silently dropped.
 */
export function dedupeUsersByEmail(users: UserProfile[]): UserProfile[] {
  const rank = (u: UserProfile) => (isNonGoogleUid(u.uid) ? 0 : 4) + (u.role === 'admin' ? 2 : 0);
  const best = new Map<string, UserProfile>();
  const out: UserProfile[] = [];

  for (const u of users) {
    const key = (u.email || '').trim().toLowerCase();
    if (!key) {
      out.push(u);
      continue;
    }
    const current = best.get(key);
    if (!current) {
      best.set(key, u);
      out.push(u);
      continue;
    }
    const better =
      rank(u) > rank(current) ||
      (rank(u) === rank(current) &&
        Boolean(u.createdAt) &&
        (!current.createdAt || (u.createdAt as string) < (current.createdAt as string)));
    if (better) {
      best.set(key, u);
      const at = out.indexOf(current);
      if (at >= 0) out[at] = u;
    }
  }
  return out;
}

/**
 * Every profile document, one per row — duplicates included.
 *
 * Only the admin audit wants this: it has to see the extra documents in order
 * to delete them. Everything that merely draws a roster or a leaderboard should
 * use `fetchAllUsers`, which collapses them first.
 */
export interface AdminCollectionResult<T> {
  items: T[];
  error: FirestoreDiagnostic | null;
}

export async function fetchAllUserDocumentsWithStatus(): Promise<AdminCollectionResult<UserProfile>> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return {
      items: snap.docs.map((d) => d.data() as UserProfile),
      error: null,
    };
  } catch (err) {
    return {
      items: [],
      error: logFirestoreError(err, OperationType.LIST, 'users'),
    };
  }
}

export async function fetchAllUserDocuments(): Promise<UserProfile[]> {
  const res = await fetchAllUserDocumentsWithStatus();
  return res.items;
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  return dedupeUsersByEmail(await fetchAllUserDocuments());
}

/**
 * Is this UID a real Firebase identity, or one this app minted itself?
 *
 * Firebase Auth issues a long alphanumeric UID — 28 characters for the Google
 * and password providers — and never a separator. Every UID this app
 * fabricates carries one instead, because `sanitizeDocId` preserves `-` and `_`
 * and replaces everything else with `_`: `local_…` from the local shortcut,
 * `manual_…` from the roster form, and the older `admin-…`, `user-uid-…` and
 * `google-uid-…` documents that earlier versions left behind. Testing the shape
 * catches all of them — including a document that calls itself `google-uid-…`
 * while having no Google identity behind it at all.
 *
 * The length floor is deliberately loose rather than pinned to 28: a real UID
 * that happened to be a different length must not be mistaken for a fabrication
 * and deleted.
 */
const FIREBASE_UID = /^[A-Za-z0-9]{20,}$/;

export function isNonGoogleUid(uid?: string | null): boolean {
  if (!uid) return true;
  return !FIREBASE_UID.test(uid);
}

/** What cleanup will do to one row of the admin roster. */
export type AdminCleanupAction = 'keep' | 'delete' | 'demote';

export interface AdminAccount {
  uid: string;
  email: string;
  displayName: string;
  /** True when the account was created without Firebase Auth. */
  nonGoogle: boolean;
  /** A real account with the same address exists, so this row is a duplicate
   *  artefact of the shortcut rather than a separate person. */
  duplicate: boolean;
  action: AdminCleanupAction;
}

/**
 * Every account carrying admin rights, annotated with how it got here.
 *
 * Admin is granted two ways — `role === 'admin'` on the profile, and the
 * designated address by email alone — so a roster that only looked at `role`
 * would miss exactly the documents worth cleaning.
 */
export function listAdminAccounts(users: UserProfile[]): AdminAccount[] {
  const norm = (e?: string) => (e || '').trim().toLowerCase();
  const designated = norm(DESIGNATED_ADMIN_EMAIL);
  const realEmails = new Set(
    users.filter((u) => !isNonGoogleUid(u.uid)).map((u) => norm(u.email))
  );

  return users
    .filter((u) => u.role === 'admin' || norm(u.email) === designated)
    .map((u) => {
      const email = norm(u.email);
      const nonGoogle = isNonGoogleUid(u.uid);
      const duplicate = nonGoogle && realEmails.has(email);
      return {
        uid: u.uid,
        email,
        displayName: u.displayName || email.split('@')[0] || 'Candidate',
        nonGoogle,
        duplicate,
        // A duplicate of a real account can go entirely; a shortcut account
        // with no real sibling is demoted instead, so a person never loses
        // their profile and history over a privilege change.
        action: (!nonGoogle ? 'keep' : duplicate ? 'delete' : 'demote') as AdminCleanupAction,
      };
    })
    .sort(
      (a, b) =>
        Number(a.nonGoogle) - Number(b.nonGoogle) ||
        a.email.localeCompare(b.email) ||
        a.uid.localeCompare(b.uid)
    );
}

/**
 * Remove admin from every account that never signed in with Google.
 *
 * Two outcomes, both of which strip the `admins/{uid}` marker first — the
 * security rules treat that document as an independent grant, so demoting a
 * profile while leaving the marker behind would change nothing at all.
 *
 *   delete  the row duplicates a real account at the same address. Keeping it
 *           would leave a second profile for one person and, because admin is
 *           also granted by email, it would keep appearing as an administrator
 *           no matter what its `role` said.
 *   demote  the row is the only account at that address. Role drops to `user`
 *           and the profile, attempts and history survive.
 */
export async function revokeNonGoogleAdmins(users: UserProfile[]): Promise<{
  removed: AdminAccount[];
  failed: { email: string; uid: string; error: string }[];
}> {
  const targets = listAdminAccounts(users).filter((a) => a.action !== 'keep');
  const removed: AdminAccount[] = [];
  const failed: { email: string; uid: string; error: string }[] = [];

  for (const account of targets) {
    try {
      await deleteDoc(doc(db, 'admins', account.uid)).catch(() => undefined);
      if (account.action === 'delete') {
        await deleteDoc(doc(db, 'users', account.uid));
      } else {
        await setDoc(doc(db, 'users', account.uid), { role: 'user' as const }, { merge: true });
      }
      removed.push(account);
    } catch (err) {
      failed.push({
        email: account.email,
        uid: account.uid,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  return { removed, failed };
}

export async function registerUserByAdmin(
  email: string,
  displayName?: string
): Promise<UserProfile> {
  const norm = email.trim().toLowerCase();
  const now = new Date().toISOString();

  // Reuse the existing profile for this address if there is one. Registering
  // somebody who already signed in with Google must update that document, not
  // create a `manual_` twin beside it.
  const consolidated = await consolidateProfiles(
    norm,
    sanitizeDocId(`manual_${norm}`),
    isUserAdmin(norm) ? 'admin' : 'user'
  );
  const uid = consolidated.uid;

  const profile: UserProfile = {
    uid,
    email: norm,
    displayName: displayName?.trim() || norm.split('@')[0] || 'Candidate',
    photoURL: '',
    role: consolidated.role,
    createdAt: consolidated.createdAt || now,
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

export async function fetchAnnouncementsWithStatus(
  activeOnly = false
): Promise<AdminCollectionResult<SystemAnnouncement>> {
  try {
    const snap = await getDocs(collection(db, 'announcements'));
    let list = snap.docs.map((d) => d.data() as SystemAnnouncement);
    if (activeOnly) list = list.filter((a) => a.isActive !== false);
    const sorted = list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return { items: sorted, error: null };
  } catch (err) {
    return {
      items: [],
      error: logFirestoreError(err, OperationType.LIST, 'announcements'),
    };
  }
}

export async function fetchAnnouncements(activeOnly = false): Promise<SystemAnnouncement[]> {
  const res = await fetchAnnouncementsWithStatus(activeOnly);
  return res.items;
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
  const resolvedUid = auth.currentUser?.uid || msg.userId;
  const created = stripUndefinedDeep<UserAdminMessage>({
    ...msg,
    ...(resolvedUid ? { userId: sanitizeDocId(resolvedUid) } : {}),
    id,
    status: 'unread',
    createdAt: new Date().toISOString(),
  });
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
    const filtered = email
      ? list.filter((m) => !m.senderEmail || m.senderEmail === email || m.userId === safeUid)
      : list;
    return sortMessagesByLatestActivity(filtered);
  } catch {
    return [];
  }
}

export async function fetchUserAdminMessagesWithStatus(): Promise<
  AdminCollectionResult<UserAdminMessage>
> {
  try {
    const snap = await getDocs(collection(db, 'userMessages'));
    return {
      items: sortMessagesByLatestActivity(snap.docs.map((d) => d.data() as UserAdminMessage)),
      error: null,
    };
  } catch (err) {
    return {
      items: [],
      error: logFirestoreError(err, OperationType.LIST, 'userMessages'),
    };
  }
}

export async function fetchUserAdminMessages(): Promise<UserAdminMessage[]> {
  const res = await fetchUserAdminMessagesWithStatus();
  return res.items;
}

export async function updateAdminMessage(
  id: string,
  patch: Partial<UserAdminMessage>
): Promise<void> {
  await updateDoc(doc(db, 'userMessages', sanitizeDocId(id)), stripUndefinedDeep(patch));
}

export async function replyToUserAdminMessage(
  msg: UserAdminMessage,
  input: {
    senderRole: ThreadSenderRole;
    senderName: string;
    text: string;
  }
): Promise<UserAdminMessage> {
  const patch = buildFollowUpPatch(msg, input);
  await updateDoc(doc(db, 'userMessages', sanitizeDocId(msg.id)), stripUndefinedDeep(patch));
  return {
    ...msg,
    ...patch,
  };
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

function stripUndefinedDeep<T>(value: T): T {
  return stripUndefinedValuesDeep(value);
}

export async function updateUserPresence(presence: Omit<UserPresence, 'lastSeenAt'>): Promise<void> {
  const userId = sanitizeDocId(presence.userId);
  const now = new Date().toISOString();
  const payload = stripUndefinedDeep<UserPresence>({
    ...presence,
    userId,
    lastSeenAt: now,
    lastActiveAt: now,
    lastActivityAt: now,
  });
  await setDoc(doc(db, 'userPresence', userId), payload, { merge: true });
}

export async function fetchAllUserPresenceWithStatus(): Promise<AdminCollectionResult<UserPresence>> {
  try {
    const snap = await getDocs(collection(db, 'userPresence'));
    return {
      items: snap.docs
        .map((d) => d.data() as UserPresence)
        .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)),
      error: null,
    };
  } catch (err) {
    return {
      items: [],
      error: logFirestoreError(err, OperationType.LIST, 'userPresence'),
    };
  }
}

export async function fetchAllUserPresence(): Promise<UserPresence[]> {
  const res = await fetchAllUserPresenceWithStatus();
  return res.items;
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

export async function upsertFeatureInteraction(interaction: {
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
}): Promise<void> {
  const safeId = sanitizeDocId(interaction.id);
  const safeDuration = Math.max(0, Math.min(86400, Math.round(interaction.durationSeconds)));
  const docData: FeatureInteraction = {
    id: safeId,
    userId: sanitizeDocId(interaction.userId),
    userEmail: (interaction.userEmail || '').slice(0, 120),
    userDisplayName: (interaction.userDisplayName || 'Candidate').slice(0, 120),
    featureId: interaction.featureId.slice(0, 120),
    featureName: (interaction.featureName || interaction.featureId).slice(0, 120),
    ...(interaction.metadata ? { metadata: interaction.metadata.slice(0, 240) } : {}),
    durationSeconds: safeDuration,
    startTime: interaction.startTime,
    endTime: interaction.endTime,
    createdAt: interaction.createdAt,
  };
  await setDoc(doc(db, 'featureInteractions', safeId), docData);
}

export async function fetchAllFeatureInteractionsWithStatus(
  limitCount = 1000
): Promise<AdminCollectionResult<FeatureInteraction>> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'featureInteractions'),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      )
    );
    return {
      items: snap.docs.map((d) => d.data() as FeatureInteraction),
      error: null,
    };
  } catch (err) {
    return {
      items: [],
      error: logFirestoreError(err, OperationType.LIST, 'featureInteractions'),
    };
  }
}

export async function fetchAllFeatureInteractions(limitCount = 1000): Promise<FeatureInteraction[]> {
  const res = await fetchAllFeatureInteractionsWithStatus(limitCount);
  return res.items;
}

export function subscribeFeatureInteractions(
  cb: (list: FeatureInteraction[]) => void,
  limitCount = 1000
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'featureInteractions'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    ),
    (snap) => {
      cb(snap.docs.map((d) => d.data() as FeatureInteraction));
    },
    () => undefined
  );
}

export async function fetchFeatureInteractionsByFeature(
  featureId: string,
  limitCount = 5000
): Promise<FeatureInteraction[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'featureInteractions'),
        where('featureId', '==', featureId),
        limit(limitCount)
      )
    );
    return snap.docs.map((d) => d.data() as FeatureInteraction);
  } catch {
    return [];
  }
}

export function subscribeFeatureInteractionsByFeature(
  featureId: string,
  cb: (list: FeatureInteraction[]) => void,
  limitCount = 5000
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'featureInteractions'),
      where('featureId', '==', featureId),
      limit(limitCount)
    ),
    (snap) => {
      cb(snap.docs.map((d) => d.data() as FeatureInteraction));
    },
    () => undefined
  );
}

export interface SubmittedQuestionReport extends QuestionReport {
  syncTarget: 'cloud' | 'local-only';
  syncError?: string;
}

export interface QuestionReportsFetchResult {
  reports: QuestionReport[];
  remoteCount: number;
  localCount: number;
  error: FirestoreDiagnostic | null;
}

export async function submitQuestionReport(
  report: Omit<QuestionReport, 'id' | 'status' | 'createdAt'>
): Promise<SubmittedQuestionReport> {
  const id = sanitizeDocId(`rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const full = stripUndefinedDeep<QuestionReport>({
    ...report,
    id,
    status: 'open',
    createdAt: new Date().toISOString(),
  });

  try {
    await setDoc(doc(db, 'questionReports', id), full);
    return { ...full, syncTarget: 'cloud' };
  } catch (err) {
    const diag = logFirestoreError(err, OperationType.CREATE, `questionReports/${id}`);
    try {
      const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
      const list: QuestionReport[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify([full, ...list]));
    } catch {
      // ignore
    }
    return { ...full, syncTarget: 'local-only', syncError: diag.summary };
  }
}

export function readLocalQuestionReports(): QuestionReport[] {
  try {
    const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as QuestionReport[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      : [];
  } catch {
    return [];
  }
}

export async function fetchQuestionReportsWithStatus(): Promise<QuestionReportsFetchResult> {
  let remote: QuestionReport[] = [];
  let error: FirestoreDiagnostic | null = null;
  try {
    const snap = await getDocs(collection(db, 'questionReports'));
    remote = snap.docs.map((d) => d.data() as QuestionReport);
  } catch (err) {
    remote = [];
    error = logFirestoreError(err, OperationType.LIST, 'questionReports');
  }

  const local = readLocalQuestionReports();
  const merged = new Map<string, QuestionReport>();
  [...local, ...remote].forEach((r) => merged.set(r.id, r));
  const reports = Array.from(merged.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return {
    reports,
    remoteCount: remote.length,
    localCount: local.length,
    error,
  };
}

export async function fetchQuestionReports(): Promise<QuestionReport[]> {
  const res = await fetchQuestionReportsWithStatus();
  return res.reports;
}

export async function updateQuestionReport(
  id: string,
  patch: { status: QuestionReportStatus; adminNote?: string },
  reviewerName: string
): Promise<void> {
  const fullPatch = stripUndefinedDeep({
    ...patch,
    reviewedBy: reviewerName,
    reviewedAt: new Date().toISOString(),
  });
  try {
    await updateDoc(doc(db, 'questionReports', sanitizeDocId(id)), fullPatch);
  } catch (err) {
    logFirestoreError(err, OperationType.UPDATE, `questionReports/${sanitizeDocId(id)}`);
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
