import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, type CloudExamAttempt, type UserProfile, isNonGoogleUid } from './firebase';
import {
  loadCardsActivity,
  saveCardsActivity,
  type CardsActivity,
} from '../utils/cardsStorage';
import {
  loadProgress,
  PROGRESS_UPDATED_EVENT,
  saveProgress,
  type ProgressStore,
} from '../data/progressChecker';
import { getDrillResults, type DrillResult } from '../data/drillResults';
import { getSavedDrills, type SavedDrill } from '../data/savedDrills';
import { loadDifficulty, saveDifficulty, type DifficultyMap } from '../data/itemDifficulty';
import { getAllPausedSessions, getStoredAttempts } from '../utils/storage';
import { isSampleAttempt } from '../data/sampleAttempts';
import type { ExamAttempt, PausedExamSession } from '../types/exam';
import {
  buildAliasUidCandidates,
  buildSafeCloudBackupPayload,
  cloudAttemptToExamAttempt,
  isMeaningfulCardsActivity,
  isMeaningfulProgressStore,
  LEGACY_CARD_MARKS_KEY,
  LEGACY_ENG_CARD_STATUS_KEY,
  mergeCardsActivity,
  mergeDrillResults,
  mergeExamAttempts,
  mergeItemDifficulty,
  mergePausedSessions,
  mergeProgressStores,
  mergeSavedDrills,
  parseLegacyFormulaMarks,
  sanitizeUidKey,
  UNNAMESPACED_CARDS_ACTIVITY_KEY,
  type CloudStudyRecord,
} from '../utils/recordRecovery';
import type { AdventurerProfile } from '../data/arenaTypes';

export const STUDY_RECORDS_RESTORED_EVENT = 'ce-study-records-restored';
export const STUDY_DATA_DIRTY_EVENT = 'ce-study-data-dirty';

const LEGACY_CLAIMED_EMAIL_KEY = 'ce_board_legacy_claimed_email_v1';
const EXTRA_ALIASES_PREFIX = 'ce_board_alias_uids_v1_';
const ATTEMPTS_STORAGE_KEY = 'ce_board_exam_attempts_v1';
const PAUSED_SESSIONS_STORAGE_KEY = 'ce_board_paused_sessions_v1';
const DRILLS_STORAGE_KEY = 'ce_board_drill_results_v1';
const SAVED_DRILLS_KEY_BASE = 'ce_board_saved_drills_v1';
const PROGRESS_KEY_PREFIX = 'ce_progress_checker_v1';
const CARDS_KEY_PREFIX = 'ce_board_cards_activity_v1';
const DIFFICULTY_KEY_PREFIX = 'ce_board_item_difficulty_v1';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleStudySyncError(error: unknown, operationType: OperationType, path: string): void {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
  console.warn('StudySync Firestore notice:', JSON.stringify(errInfo));
}

function readJsonRaw<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonRaw(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function saveKnownAliasUids(uid: string, aliases: readonly string[]): void {
  if (!uid) return;
  const safe = sanitizeUidKey(uid);
  const prev = getKnownAliasUids(uid);
  const merged = Array.from(new Set([...prev, ...aliases.filter(Boolean)]));
  writeJsonRaw(`${EXTRA_ALIASES_PREFIX}${safe}`, merged);
}

export function getKnownAliasUids(uid?: string | null): string[] {
  if (!uid) return [];
  const safe = sanitizeUidKey(uid);
  const raw = readJsonRaw<unknown>(`${EXTRA_ALIASES_PREFIX}${safe}`);
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
}

function canClaimLegacyKeys(email?: string | null): boolean {
  const norm = (email || '').trim().toLowerCase();
  try {
    const claimed = (localStorage.getItem(LEGACY_CLAIMED_EMAIL_KEY) || '').trim().toLowerCase();
    if (!claimed) return true;
    return Boolean(norm && claimed === norm);
  } catch {
    return false;
  }
}

function markLegacyKeysClaimed(email?: string | null): void {
  const norm = (email || '').trim().toLowerCase();
  if (!norm) return;
  try {
    if (!localStorage.getItem(LEGACY_CLAIMED_EMAIL_KEY)) {
      localStorage.setItem(LEGACY_CLAIMED_EMAIL_KEY, norm);
    }
  } catch {
    // ignore
  }
}

export function notifyStudyDataDirty(uid?: string | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(STUDY_DATA_DIRTY_EVENT, { detail: { uid: uid || null } }));
}

export function migrateLocalStudyRecordsToCanonical(
  canonicalUid: string,
  email?: string | null,
  extraAliases: readonly string[] = []
): { migrated: boolean; aliasUids: string[] } {
  if (!canonicalUid || typeof localStorage === 'undefined') {
    return { migrated: false, aliasUids: [] };
  }

  const knownAliases = getKnownAliasUids(canonicalUid);
  const aliasUids = buildAliasUidCandidates(canonicalUid, email, [...knownAliases, ...extraAliases]);
  if (extraAliases.length > 0) {
    saveKnownAliasUids(canonicalUid, aliasUids);
  }

  let migrated = false;
  const allowLegacy = canClaimLegacyKeys(email);
  let legacyHadData = false;

  // 1. Formula Cards & Term Quiz migration
  let cards = loadCardsActivity(canonicalUid);
  const beforeMarksCount = Object.keys(cards.marks || {}).length;

  for (const alias of aliasUids) {
    if (alias === canonicalUid) continue;
    const rawAlias = readJsonRaw<Partial<CardsActivity>>(`${CARDS_KEY_PREFIX}_${alias}`);
    if (rawAlias) {
      cards = mergeCardsActivity(cards, rawAlias);
      migrated = true;
    }
  }

  if (allowLegacy) {
    const unnamespaced = readJsonRaw<Partial<CardsActivity>>(UNNAMESPACED_CARDS_ACTIVITY_KEY);
    if (unnamespaced && isMeaningfulCardsActivity(unnamespaced as CardsActivity)) {
      cards = mergeCardsActivity(cards, unnamespaced);
      migrated = true;
      legacyHadData = true;
    }

    const legacyMarks = parseLegacyFormulaMarks(
      localStorage.getItem(LEGACY_CARD_MARKS_KEY),
      localStorage.getItem(LEGACY_ENG_CARD_STATUS_KEY)
    );
    if (Object.keys(legacyMarks).length > 0) {
      cards = mergeCardsActivity(cards, { marks: legacyMarks });
      migrated = true;
      legacyHadData = true;
    }
  }

  if (migrated || Object.keys(cards.marks || {}).length > beforeMarksCount) {
    saveCardsActivity(cards, canonicalUid);
  }

  // 2. Progress Checker migration
  let progress = loadProgress(canonicalUid);
  let progressChanged = false;
  for (const alias of aliasUids) {
    if (alias === canonicalUid) continue;
    const raw = readJsonRaw<ProgressStore>(`${PROGRESS_KEY_PREFIX}_${alias}`);
    if (raw && raw.version === 1 && isMeaningfulProgressStore(raw)) {
      progress = mergeProgressStores(progress, loadProgress(alias));
      progressChanged = true;
    }
  }
  if (allowLegacy) {
    const guestRaw = readJsonRaw<ProgressStore>(`${PROGRESS_KEY_PREFIX}_guest`);
    if (guestRaw && guestRaw.version === 1 && isMeaningfulProgressStore(guestRaw)) {
      progress = mergeProgressStores(progress, loadProgress('guest'));
      progressChanged = true;
      legacyHadData = true;
    }
  }
  if (progressChanged) {
    saveProgress(canonicalUid, progress);
    migrated = true;
  }

  // 3. Saved Drills migration
  let savedDrills = getSavedDrills(canonicalUid);
  let drillsChanged = false;
  for (const alias of aliasUids) {
    if (alias === canonicalUid) continue;
    const aliasDrills = getSavedDrills(alias);
    if (aliasDrills.length > 0) {
      savedDrills = mergeSavedDrills(savedDrills, aliasDrills);
      drillsChanged = true;
    }
  }
  if (allowLegacy) {
    const unnamespacedDrills = getSavedDrills(undefined);
    if (unnamespacedDrills.length > 0) {
      savedDrills = mergeSavedDrills(savedDrills, unnamespacedDrills);
      drillsChanged = true;
      legacyHadData = true;
    }
  }
  if (drillsChanged) {
    writeJsonRaw(`${SAVED_DRILLS_KEY_BASE}_${canonicalUid}`, savedDrills);
    migrated = true;
  }

  // 4. Item Difficulty migration
  let difficulty = loadDifficulty(canonicalUid);
  let diffChanged = false;
  for (const alias of aliasUids) {
    if (alias === canonicalUid) continue;
    const aliasDiff = loadDifficulty(alias);
    if (Object.keys(aliasDiff).length > 0) {
      difficulty = mergeItemDifficulty(difficulty, aliasDiff);
      diffChanged = true;
    }
  }
  if (allowLegacy) {
    const unnamespacedDiff = loadDifficulty(undefined);
    if (Object.keys(unnamespacedDiff).length > 0) {
      difficulty = mergeItemDifficulty(difficulty, unnamespacedDiff);
      diffChanged = true;
      legacyHadData = true;
    }
  }
  if (diffChanged) {
    saveDifficulty(difficulty, canonicalUid);
    migrated = true;
  }

  if (legacyHadData) {
    markLegacyKeysClaimed(email);
  }

  return { migrated, aliasUids };
}

export function collectLocalStudyRecord(
  uid: string,
  email?: string | null,
  aliasUids: readonly string[] = []
): CloudStudyRecord {
  const cardsActivity = loadCardsActivity(uid);
  const progressStore = loadProgress(uid);
  const drillResults = getDrillResults();
  const savedDrills = getSavedDrills(uid);
  const itemDifficulty = loadDifficulty(uid);
  const pausedSessions = getAllPausedSessions();
  const examAttempts = getStoredAttempts().filter((a) => !isSampleAttempt(a));
  const engCardStatusMap =
    readJsonRaw<Record<string, 'unseen' | 'known' | 'learning'>>(LEGACY_ENG_CARD_STATUS_KEY) ?? undefined;

  return {
    userId: sanitizeUidKey(uid),
    ...(email ? { userEmail: email.trim().toLowerCase() } : {}),
    version: 1,
    updatedAt: new Date().toISOString(),
    cardsActivity,
    progressStore,
    drillResults,
    savedDrills,
    itemDifficulty,
    pausedSessions,
    examAttempts,
    ...(engCardStatusMap ? { engCardStatusMap } : {}),
    aliasUids: Array.from(new Set([uid, ...aliasUids, ...getKnownAliasUids(uid)])).slice(0, 30),
  };
}

export function applyCloudStudyRecordLocally(
  uid: string,
  cloud: CloudStudyRecord,
  cloudAttempts: readonly CloudExamAttempt[] = []
): {
  examAttempts: ExamAttempt[];
  didRestore: boolean;
} {
  let didRestore = false;

  if (cloud.aliasUids && cloud.aliasUids.length > 0) {
    saveKnownAliasUids(uid, cloud.aliasUids);
  }

  if (cloud.cardsActivity) {
    const mergedCards = mergeCardsActivity(loadCardsActivity(uid), cloud.cardsActivity);
    saveCardsActivity(mergedCards, uid);
    didRestore = true;
  }

  if (cloud.engCardStatusMap) {
    const localEng =
      readJsonRaw<Record<string, 'unseen' | 'known' | 'learning'>>(LEGACY_ENG_CARD_STATUS_KEY) ?? {};
    writeJsonRaw(LEGACY_ENG_CARD_STATUS_KEY, { ...cloud.engCardStatusMap, ...localEng });
  }

  if (cloud.progressStore) {
    const mergedProgress = mergeProgressStores(loadProgress(uid), cloud.progressStore);
    saveProgress(uid, mergedProgress);
    didRestore = true;
  }

  if (Array.isArray(cloud.drillResults) && cloud.drillResults.length > 0) {
    const mergedDrills = mergeDrillResults(getDrillResults(), cloud.drillResults);
    writeJsonRaw(DRILLS_STORAGE_KEY, mergedDrills);
    didRestore = true;
  }

  if (Array.isArray(cloud.savedDrills) && cloud.savedDrills.length > 0) {
    const mergedSaved = mergeSavedDrills(getSavedDrills(uid), cloud.savedDrills);
    writeJsonRaw(`${SAVED_DRILLS_KEY_BASE}_${uid}`, mergedSaved);
    didRestore = true;
  }

  if (cloud.itemDifficulty && Object.keys(cloud.itemDifficulty).length > 0) {
    const mergedDiff = mergeItemDifficulty(loadDifficulty(uid), cloud.itemDifficulty);
    saveDifficulty(mergedDiff, uid);
    didRestore = true;
  }

  if (Array.isArray(cloud.pausedSessions) && cloud.pausedSessions.length > 0) {
    const mergedPaused = mergePausedSessions(getAllPausedSessions(), cloud.pausedSessions);
    writeJsonRaw(PAUSED_SESSIONS_STORAGE_KEY, mergedPaused);
    didRestore = true;
  }

  const convertedCloudAttempts = cloudAttempts.map(cloudAttemptToExamAttempt);
  const backupAttempts = Array.isArray(cloud.examAttempts) ? cloud.examAttempts : [];
  const mergedAttempts = mergeExamAttempts(
    getStoredAttempts(),
    mergeExamAttempts(backupAttempts, convertedCloudAttempts)
  );
  if (mergedAttempts.length > 0) {
    writeJsonRaw(ATTEMPTS_STORAGE_KEY, mergedAttempts);
    didRestore = true;
  }

  if (didRestore && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STUDY_RECORDS_RESTORED_EVENT, { detail: { uid } }));
    window.dispatchEvent(new CustomEvent('ce_board_drills_updated'));
    window.dispatchEvent(
      new CustomEvent(PROGRESS_UPDATED_EVENT, { detail: { ownerId: uid, store: loadProgress(uid) } })
    );
  }

  return { examAttempts: mergedAttempts, didRestore };
}

function canWriteCloudStudyRecord(targetUid: string): boolean {
  const current = auth.currentUser;
  if (!current) return false;
  const safeTarget = sanitizeUidKey(targetUid);
  const safeAuth = sanitizeUidKey(current.uid);
  if (current.uid === targetUid || safeAuth === safeTarget) return true;
  return (current.email || '').trim().toLowerCase() === 'derrickdarrack@gmail.com';
}

export async function loadCloudStudyRecord(uid: string): Promise<CloudStudyRecord | null> {
  if (!uid || !auth.currentUser) return null;
  const safeUid = sanitizeUidKey(uid);
  const path = `userStudyRecords/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'userStudyRecords', safeUid));
    if (!snap.exists()) return null;
    return snap.data() as CloudStudyRecord;
  } catch (error) {
    handleStudySyncError(error, OperationType.GET, path);
    return null;
  }
}

export async function saveCloudStudyRecord(
  uid: string,
  email?: string | null,
  aliasUids: readonly string[] = []
): Promise<boolean> {
  if (!uid || !canWriteCloudStudyRecord(uid)) return false;
  const safeUid = sanitizeUidKey(uid);
  const path = `userStudyRecords/${safeUid}`;
  try {
    const rawRecord = collectLocalStudyRecord(uid, email, aliasUids);
    const payload = buildSafeCloudBackupPayload(rawRecord);
    await setDoc(doc(db, 'userStudyRecords', safeUid), payload, { merge: true });
    return true;
  } catch (error) {
    handleStudySyncError(error, OperationType.WRITE, path);
    return false;
  }
}

let syncTimer: number | null = null;
let pendingSyncTarget: { uid: string; email?: string | null } | null = null;

export function scheduleStudyBackup(uid?: string | null, email?: string | null): void {
  if (!uid || !canWriteCloudStudyRecord(uid)) return;
  pendingSyncTarget = { uid, email };
  if (syncTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(syncTimer);
  }
  if (typeof window !== 'undefined') {
    syncTimer = window.setTimeout(() => {
      syncTimer = null;
      const target = pendingSyncTarget;
      pendingSyncTarget = null;
      if (target) {
        void saveCloudStudyRecord(target.uid, target.email, getKnownAliasUids(target.uid));
      }
    }, 1500);
  }
}

export async function flushStudyBackup(): Promise<void> {
  if (syncTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  const target = pendingSyncTarget;
  pendingSyncTarget = null;
  if (target) {
    await saveCloudStudyRecord(target.uid, target.email, getKnownAliasUids(target.uid));
  }
}

export async function reconcileUserRecordsOnAuth(args: {
  uid: string;
  email?: string | null;
  aliasUids?: readonly string[];
}): Promise<{ examAttempts: ExamAttempt[]; restoredFromCloud: boolean }> {
  const { uid, email, aliasUids = [] } = args;
  const { aliasUids: allAliases } = migrateLocalStudyRecordsToCanonical(uid, email, aliasUids);

  const cloudRecord = canWriteCloudStudyRecord(uid) ? await loadCloudStudyRecord(uid) : null;

  // Also check any alias cloud backups if primary doesn't exist yet
  let mergedCloud = cloudRecord;
  if (!mergedCloud && canWriteCloudStudyRecord(uid)) {
    for (const alias of allAliases) {
      if (alias === uid) continue;
      const alt = await loadCloudStudyRecord(alias);
      if (alt) {
        mergedCloud = alt;
        break;
      }
    }
  }

  // Fetch all Firestore examAttempts belonging to this user's UID, alias UIDs, or email
  let cloudAttempts: CloudExamAttempt[] = [];
  try {
    const snap = await getDocs(collection(db, 'examAttempts'));
    const normEmail = (email || '').trim().toLowerCase();
    const aliasSet = new Set([uid, sanitizeUidKey(uid), ...allAliases]);
    cloudAttempts = snap.docs
      .map((d) => ({ ...(d.data() as CloudExamAttempt), id: (d.data() as CloudExamAttempt).id || d.id }))
      .filter(
        (r) =>
          aliasSet.has(r.userId) ||
          (normEmail && (r.userEmail || '').trim().toLowerCase() === normEmail)
      );
  } catch {
    cloudAttempts = [];
  }

  const baseRecord: CloudStudyRecord = mergedCloud ?? {
    userId: sanitizeUidKey(uid),
    ...(email ? { userEmail: email.trim().toLowerCase() } : {}),
    version: 1,
    updatedAt: new Date().toISOString(),
  };

  const { examAttempts, didRestore } = applyCloudStudyRecordLocally(uid, baseRecord, cloudAttempts);

  // Persist unified local state back to cloud backup so future updates/devices never lose anything
  if (canWriteCloudStudyRecord(uid)) {
    const localCards = loadCardsActivity(uid);
    const localProgress = loadProgress(uid);
    const hasAnythingWorthBackingUp =
      isMeaningfulCardsActivity(localCards) ||
      isMeaningfulProgressStore(localProgress) ||
      getDrillResults().length > 0 ||
      getSavedDrills(uid).length > 0 ||
      examAttempts.length > 0;
    if (hasAnythingWorthBackingUp) {
      void saveCloudStudyRecord(uid, email, allAliases);
    }
  }

  return {
    examAttempts,
    restoredFromCloud: didRestore && Boolean(mergedCloud || cloudAttempts.length > 0),
  };
}

export interface UserRecordAuditSummary {
  email: string;
  canonicalUid: string;
  profiles: UserProfile[];
  staleUids: string[];
  totalCloudAttempts: number;
  relinkableAttemptsCount: number;
  cloudBackupDocs: { uid: string; updatedAt: string; formulaMarksCount: number; progressSetsCount: number; attemptsCount: number; drillResultsCount: number }[];
  rpgProfileUids: string[];
  messagesCount: number;
}

export async function inspectUserRecordsForAdmin(
  targetUser: UserProfile
): Promise<UserRecordAuditSummary> {
  const normEmail = (targetUser.email || '').trim().toLowerCase();
  let matchingProfiles: UserProfile[] = [];
  if (normEmail) {
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('email', '==', normEmail)));
      matchingProfiles = snap.docs.map((d) => d.data() as UserProfile);
    } catch {
      matchingProfiles = [targetUser];
    }
  }
  if (matchingProfiles.length === 0) matchingProfiles = [targetUser];

  const canonicalProfile =
    matchingProfiles.find((p) => !isNonGoogleUid(p.uid)) ||
    matchingProfiles.find((p) => p.uid === targetUser.uid) ||
    matchingProfiles[0];
  const canonicalUid = canonicalProfile.uid;
  const candidateUids = Array.from(
    new Set([
      canonicalUid,
      targetUser.uid,
      ...matchingProfiles.map((p) => p.uid),
      ...buildAliasUidCandidates(canonicalUid, normEmail),
    ])
  );
  const staleUids = matchingProfiles.map((p) => p.uid).filter((u) => u !== canonicalUid);

  // Inspect examAttempts
  let matchingAttempts: CloudExamAttempt[] = [];
  try {
    const snap = await getDocs(collection(db, 'examAttempts'));
    const uidSet = new Set(candidateUids);
    matchingAttempts = snap.docs
      .map((d) => ({ ...(d.data() as CloudExamAttempt), id: (d.data() as CloudExamAttempt).id || d.id }))
      .filter(
        (r) =>
          uidSet.has(r.userId) ||
          (normEmail && (r.userEmail || '').trim().toLowerCase() === normEmail)
      );
  } catch {
    matchingAttempts = [];
  }

  const relinkableAttemptsCount = matchingAttempts.filter((a) => a.userId !== canonicalUid).length;

  // Inspect userStudyRecords backups
  const cloudBackupDocs: UserRecordAuditSummary['cloudBackupDocs'] = [];
  for (const uid of candidateUids) {
    const rec = await loadCloudStudyRecord(uid);
    if (rec) {
      cloudBackupDocs.push({
        uid: rec.userId || uid,
        updatedAt: rec.updatedAt || '',
        formulaMarksCount: Object.keys(rec.cardsActivity?.marks || {}).length,
        progressSetsCount: Object.keys(rec.progressStore?.sets || {}).length,
        attemptsCount: rec.examAttempts?.length ?? 0,
        drillResultsCount: rec.drillResults?.length ?? 0,
      });
    }
  }

  // Inspect rpgProfiles
  const rpgProfileUids: string[] = [];
  for (const uid of candidateUids) {
    try {
      const snap = await getDoc(doc(db, 'rpgProfiles', sanitizeUidKey(uid)));
      if (snap.exists()) rpgProfileUids.push(uid);
    } catch {
      // ignore
    }
  }

  // Inspect userMessages
  let messagesCount = 0;
  try {
    const snap = await getDocs(collection(db, 'userMessages'));
    messagesCount = snap.docs.filter((d) => {
      const data = d.data() as { userId?: string; senderEmail?: string };
      return (
        candidateUids.includes(data.userId || '') ||
        (normEmail && (data.senderEmail || '').trim().toLowerCase() === normEmail)
      );
    }).length;
  } catch {
    messagesCount = 0;
  }

  return {
    email: normEmail || targetUser.email,
    canonicalUid,
    profiles: matchingProfiles,
    staleUids,
    totalCloudAttempts: matchingAttempts.length,
    relinkableAttemptsCount,
    cloudBackupDocs,
    rpgProfileUids,
    messagesCount,
  };
}

export async function recoverAndConsolidateUserRecords(targetUser: UserProfile): Promise<{
  canonicalUid: string;
  relinkedAttempts: number;
  mergedBackupCount: number;
  migratedRpgProfiles: number;
  cleanedDuplicateProfiles: number;
  hasCloudStudyBackup: boolean;
}> {
  const audit = await inspectUserRecordsForAdmin(targetUser);
  const { canonicalUid, email: normEmail } = audit;
  const candidateUids = Array.from(
    new Set([canonicalUid, ...audit.profiles.map((p) => p.uid), ...buildAliasUidCandidates(canonicalUid, normEmail)])
  );

  // 1. Re-link orphaned examAttempts onto canonicalUid
  let relinkedAttempts = 0;
  const allMatchedAttempts: CloudExamAttempt[] = [];
  try {
    const snap = await getDocs(collection(db, 'examAttempts'));
    const uidSet = new Set(candidateUids);
    for (const d of snap.docs) {
      const att = { ...(d.data() as CloudExamAttempt), id: (d.data() as CloudExamAttempt).id || d.id };
      const matches =
        uidSet.has(att.userId) || (normEmail && (att.userEmail || '').trim().toLowerCase() === normEmail);
      if (!matches) continue;
      allMatchedAttempts.push(att);
      if (att.userId !== canonicalUid || (normEmail && !att.userEmail)) {
        await updateDoc(doc(db, 'examAttempts', d.id), {
          userId: canonicalUid,
          ...(normEmail ? { userEmail: normEmail } : {}),
        }).catch(() => undefined);
        relinkedAttempts += 1;
      }
    }
  } catch {
    // ignore
  }

  // 2. Merge any existing userStudyRecords across candidate UIDs onto canonicalUid
  let mergedBackup: CloudStudyRecord | null = await loadCloudStudyRecord(canonicalUid);
  let mergedBackupCount = mergedBackup ? 1 : 0;

  for (const uid of candidateUids) {
    if (uid === canonicalUid) continue;
    const alt = await loadCloudStudyRecord(uid);
    if (!alt) continue;
    mergedBackupCount += 1;
    if (!mergedBackup) {
      mergedBackup = { ...alt, userId: canonicalUid, userEmail: normEmail || alt.userEmail };
    } else {
      mergedBackup = {
        ...mergedBackup,
        userId: canonicalUid,
        userEmail: normEmail || mergedBackup.userEmail || alt.userEmail,
        updatedAt: new Date().toISOString(),
        cardsActivity: mergeCardsActivity(mergedBackup.cardsActivity, alt.cardsActivity),
        progressStore: mergeProgressStores(mergedBackup.progressStore, alt.progressStore),
        drillResults: mergeDrillResults(mergedBackup.drillResults, alt.drillResults),
        savedDrills: mergeSavedDrills(mergedBackup.savedDrills, alt.savedDrills),
        itemDifficulty: mergeItemDifficulty(mergedBackup.itemDifficulty, alt.itemDifficulty),
        pausedSessions: mergePausedSessions(mergedBackup.pausedSessions, alt.pausedSessions),
        examAttempts: mergeExamAttempts(mergedBackup.examAttempts, alt.examAttempts),
        aliasUids: Array.from(
          new Set([...(mergedBackup.aliasUids || []), ...(alt.aliasUids || []), uid])
        ).slice(0, 30),
      };
    }
  }

  // Mirror all matched cloud exam attempts into the canonical userStudyRecords doc
  const convertedAttempts = allMatchedAttempts.map(cloudAttemptToExamAttempt);
  if (mergedBackup || convertedAttempts.length > 0) {
    const draft: CloudStudyRecord = {
      ...(mergedBackup ?? {
        userId: canonicalUid,
        version: 1,
        updatedAt: new Date().toISOString(),
      }),
      userId: sanitizeUidKey(canonicalUid),
      ...(normEmail ? { userEmail: normEmail } : {}),
      version: 1,
      updatedAt: new Date().toISOString(),
      examAttempts: mergeExamAttempts(mergedBackup?.examAttempts, convertedAttempts),
      aliasUids: Array.from(new Set([...(mergedBackup?.aliasUids || []), ...candidateUids])).slice(0, 30),
    };
    const safePayload = buildSafeCloudBackupPayload(draft);
    await setDoc(doc(db, 'userStudyRecords', sanitizeUidKey(canonicalUid)), safePayload, {
      merge: true,
    }).catch((err) => handleStudySyncError(err, OperationType.WRITE, `userStudyRecords/${canonicalUid}`));
  }

  // 3. Migrate RPG profile if canonical lacks one and stale UID has one
  let migratedRpgProfiles = 0;
  try {
    const canonicalRpgRef = doc(db, 'rpgProfiles', sanitizeUidKey(canonicalUid));
    const canonicalRpgSnap = await getDoc(canonicalRpgRef);
    if (!canonicalRpgSnap.exists()) {
      for (const staleUid of audit.staleUids) {
        const staleRpgSnap = await getDoc(doc(db, 'rpgProfiles', sanitizeUidKey(staleUid)));
        if (staleRpgSnap.exists()) {
          const data = staleRpgSnap.data() as AdventurerProfile;
          await setDoc(canonicalRpgRef, { ...data, uid: sanitizeUidKey(canonicalUid) }, { merge: true });
          migratedRpgProfiles += 1;
          break;
        }
      }
    }
  } catch {
    // ignore
  }

  // 4. Delete duplicate stale profile documents AFTER records are re-linked
  let cleanedDuplicateProfiles = 0;
  for (const staleUid of audit.staleUids) {
    try {
      await deleteDoc(doc(db, 'admins', staleUid)).catch(() => undefined);
      await deleteDoc(doc(db, 'users', staleUid));
      cleanedDuplicateProfiles += 1;
    } catch {
      // ignore if unauthorized
    }
  }

  const finalCheck = await loadCloudStudyRecord(canonicalUid);
  return {
    canonicalUid,
    relinkedAttempts,
    mergedBackupCount,
    migratedRpgProfiles,
    cleanedDuplicateProfiles,
    hasCloudStudyBackup: Boolean(finalCheck),
  };
}
