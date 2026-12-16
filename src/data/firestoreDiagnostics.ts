/**
 * Pure diagnostics and payload-sanitization helpers for Cloud Firestore.
 *
 * Kept free of Firebase SDK side-effects so unit tests can verify error
 * classification, auth-session labelling, and report payload sanitization
 * directly with `node:test` / `tsx --test`.
 */

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreAuthSnapshot {
  userId?: string | null;
  email?: string | null;
  emailVerified?: boolean | null;
  isAnonymous?: boolean | null;
  tenantId?: string | null;
  providerInfo?: {
    providerId?: string | null;
    email?: string | null;
  }[];
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: FirestoreAuthSnapshot;
}

export type FirestoreStatusKind =
  | 'checking'
  | 'connected'
  | 'not-found'
  | 'permission-denied'
  | 'offline'
  | 'quota-exceeded'
  | 'error';

export interface FirestoreDiagnostic {
  kind: FirestoreStatusKind;
  code: string;
  summary: string;
  detail: string;
  projectId: string;
  databaseId: string;
}

export interface AuthSessionDescription {
  label: string;
  isFirebaseAuthenticated: boolean;
  email: string | null;
  providerSummary: string;
}

export function extractFirestoreErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const raw = (err as { code?: unknown }).code;
    if (typeof raw === 'string' && raw.trim()) {
      return raw.trim();
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/not.?found|does not exist/i.test(msg)) return 'not-found';
  if (/permission|insufficient/i.test(msg)) return 'permission-denied';
  if (/quota exceeded/i.test(msg)) return 'resource-exhausted';
  if (/offline|unavailable|network/i.test(msg)) return 'unavailable';
  return 'unknown-error';
}

export function extractFirestoreErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err ?? 'Unknown Firestore error');
}

export function classifyFirestoreError(
  err: unknown,
  context: { projectId: string; databaseId?: string | null }
): FirestoreDiagnostic {
  const projectId = context.projectId || 'unknown-project';
  const databaseId = context.databaseId?.trim() || '(default)';
  const code = extractFirestoreErrorCode(err);
  const msg = extractFirestoreErrorMessage(err);
  const lower = msg.toLowerCase();

  const looksLikeMissingDatabase =
    (code === 'not-found' ||
      lower.includes('database') && (lower.includes('not found') || lower.includes('does not exist'))) ||
    (lower.includes('(default)') && lower.includes('not found'));

  if (looksLikeMissingDatabase) {
    return {
      kind: 'not-found',
      code: 'not-found',
      summary: `Database "${databaseId}" Not Found`,
      detail:
        `Cloud Firestore database "${databaseId}" does not exist for project "${projectId}" ` +
        '(or firebase-applet-config.json is missing its firestoreDatabaseId). Because the database ' +
        'cannot be reached, Admin Inbox, Question Reports, Roster, Analytics, and Announcements all return empty.',
      projectId,
      databaseId,
    };
  }

  if (code === 'permission-denied' || lower.includes('missing or insufficient permissions')) {
    return {
      kind: 'permission-denied',
      code: 'permission-denied',
      summary: 'Permission Denied',
      detail:
        'Firestore rejected the read because your active session does not pass the deployed security rules ' +
        '(for example, signing in via a local/cached profile without an active Firebase Auth session, or rules not yet published).',
      projectId,
      databaseId,
    };
  }

  if (code === 'resource-exhausted' || lower.includes('quota exceeded')) {
    return {
      kind: 'quota-exceeded',
      code: 'resource-exhausted',
      summary: 'Quota Exceeded',
      detail:
        'Cloud Firestore daily free-tier read/write quota has been exceeded. Quota resets daily at midnight Pacific.',
      projectId,
      databaseId,
    };
  }

  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    lower.includes('client is offline') ||
    lower.includes('network')
  ) {
    return {
      kind: 'offline',
      code,
      summary: 'Offline / Unreachable',
      detail:
        'Could not reach Cloud Firestore servers. Check your internet connection or verify your Firebase configuration.',
      projectId,
      databaseId,
    };
  }

  return {
    kind: 'error',
    code,
    summary: `Connection Error (${code})`,
    detail: msg || 'Firestore returned an unexpected error.',
    projectId,
    databaseId,
  };
}

export function classifyFirestoreRestProbe(
  httpStatus: number,
  bodyMessage: string | undefined,
  context: { projectId: string; databaseId?: string | null }
): FirestoreDiagnostic {
  const projectId = context.projectId || 'unknown-project';
  const databaseId = context.databaseId?.trim() || '(default)';
  const msg = bodyMessage || '';
  const lower = msg.toLowerCase();

  if (httpStatus === 200) {
    return {
      kind: 'connected',
      code: 'ok',
      summary: 'Connected',
      detail: `Connected to Cloud Firestore (${projectId} / ${databaseId}).`,
      projectId,
      databaseId,
    };
  }

  if (httpStatus === 404 && lower.includes('document') && !lower.includes('database (') && !lower.includes('does not exist')) {
    return {
      kind: 'connected',
      code: 'ok',
      summary: 'Connected',
      detail: `Connected to Cloud Firestore (${projectId} / ${databaseId}).`,
      projectId,
      databaseId,
    };
  }

  if (
    httpStatus === 404 &&
    (lower.includes('does not exist') ||
      (lower.includes('database') && !lower.startsWith('document') && lower.includes('not found')))
  ) {
    return {
      kind: 'not-found',
      code: 'not-found',
      summary: `Database "${databaseId}" Not Found`,
      detail:
        `Cloud Firestore database "${databaseId}" does not exist for project "${projectId}" ` +
        '(or firebase-applet-config.json is missing its firestoreDatabaseId). Because the database ' +
        'cannot be reached, Admin Inbox, Question Reports, Roster, Analytics, and Announcements all return empty.',
      projectId,
      databaseId,
    };
  }

  if (httpStatus === 403) {
    return classifyFirestoreError(
      { code: 'permission-denied', message: msg || 'Missing or insufficient permissions.' },
      context
    );
  }

  if (httpStatus === 429) {
    return classifyFirestoreError(
      { code: 'resource-exhausted', message: msg || 'Quota exceeded.' },
      context
    );
  }

  return classifyFirestoreError({ code: `http-${httpStatus}`, message: msg }, context);
}

export function describeFirebaseAuthSession(
  fbUser: {
    uid?: string | null;
    email?: string | null;
    providerData?: ReadonlyArray<{ providerId?: string | null }>;
  } | null | undefined,
  profile: { email?: string | null; role?: string | null } | null | undefined
): AuthSessionDescription {
  const email = fbUser?.email || profile?.email || null;
  if (!fbUser?.uid) {
    return {
      label: 'Cached / Local Profile (No Firebase Auth)',
      isFirebaseAuthenticated: false,
      email,
      providerSummary: 'local-only',
    };
  }
  const providers = (fbUser.providerData ?? [])
    .map((p) => p.providerId)
    .filter((id): id is string => Boolean(id));
  if (providers.includes('google.com')) {
    return {
      label: 'Google Account (Firebase Auth)',
      isFirebaseAuthenticated: true,
      email,
      providerSummary: 'google.com',
    };
  }
  if (providers.includes('password')) {
    return {
      label: 'Email / Password (Firebase Auth)',
      isFirebaseAuthenticated: true,
      email,
      providerSummary: 'password',
    };
  }
  return {
    label: 'Firebase Auth Session',
    isFirebaseAuthenticated: true,
    email,
    providerSummary: providers[0] || 'firebase',
  };
}

export function stripUndefinedValuesDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedValuesDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedValuesDeep(v);
      }
    }
    return out as T;
  }
  return value;
}
