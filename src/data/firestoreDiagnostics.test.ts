import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFirestoreError,
  classifyFirestoreRestProbe,
  describeFirebaseAuthSession,
  stripUndefinedValuesDeep,
} from './firestoreDiagnostics';

describe('classifyFirestoreError', () => {
  it('identifies missing (default) database errors clearly', () => {
    const diag = classifyFirestoreError(
      {
        code: 'not-found',
        message:
          "Database '(default)' not found. Please check your project configuration.",
      },
      { projectId: 'project-d6c1fcd0-76ec-4d52-b97', databaseId: '' }
    );

    assert.equal(diag.kind, 'not-found');
    assert.equal(diag.databaseId, '(default)');
    assert.match(diag.summary, /Database "\(default\)" Not Found/);
    assert.match(diag.detail, /project-d6c1fcd0-76ec-4d52-b97/);
  });

  it('distinguishes missing database 404 from missing document 404 in REST probe', () => {
    const missingDb = classifyFirestoreRestProbe(
      404,
      'The database (default) does not exist for project project-d6c1fcd0-76ec-4d52-b97',
      { projectId: 'project-d6c1fcd0-76ec-4d52-b97', databaseId: '' }
    );
    assert.equal(missingDb.kind, 'not-found');

    const missingDocOnly = classifyFirestoreRestProbe(
      404,
      'Document "projects/p/databases/(default)/documents/app_config/topic_exams" not found.',
      { projectId: 'p', databaseId: '' }
    );
    assert.equal(missingDocOnly.kind, 'connected');
  });

  it('identifies permission-denied errors for unauthenticated/local sessions', () => {
    const diag = classifyFirestoreError(
      { code: 'permission-denied', message: 'Missing or insufficient permissions.' },
      { projectId: 'demo-proj', databaseId: 'ai-studio-db' }
    );

    assert.equal(diag.kind, 'permission-denied');
    assert.equal(diag.databaseId, 'ai-studio-db');
    assert.match(diag.summary, /Permission Denied/);
  });

  it('identifies offline/network errors', () => {
    const diag = classifyFirestoreError(
      new Error('Failed to get document because the client is offline.'),
      { projectId: 'demo-proj' }
    );

    assert.equal(diag.kind, 'offline');
    assert.match(diag.summary, /Offline/);
  });
});

describe('describeFirebaseAuthSession', () => {
  it('distinguishes cached/local profiles from real Firebase Google sessions', () => {
    const localSession = describeFirebaseAuthSession(null, {
      email: 'derrickdarrack@gmail.com',
      role: 'admin',
    });
    assert.equal(localSession.isFirebaseAuthenticated, false);
    assert.match(localSession.label, /Cached \/ Local Profile/);

    const googleSession = describeFirebaseAuthSession(
      {
        uid: 'firebaseUid12345678901234',
        email: 'derrickdarrack@gmail.com',
        providerData: [{ providerId: 'google.com' }],
      },
      null
    );
    assert.equal(googleSession.isFirebaseAuthenticated, true);
    assert.equal(googleSession.label, 'Google Account (Firebase Auth)');
  });
});

describe('stripUndefinedValuesDeep', () => {
  it('removes optional undefined fields from question report payloads so setDoc never rejects them', () => {
    const sanitized = stripUndefinedValuesDeep({
      id: 'rep_1',
      questionId: 'q_1',
      itemNumber: 12,
      questionText: 'Find the reaction.',
      options: [{ label: 'A', text: '10 kN' }],
      correctAnswer: 'A',
      figureCaption: undefined,
      pageNumber: undefined,
      mode: 'by-topic' as const,
      subject: 'PSAD',
      year: undefined,
      month: undefined,
      source: undefined,
      topicId: 'steel',
      topicName: 'Steel Design',
      reason: 'Wrong answer key',
      note: '',
      reporterId: undefined,
      reporterName: 'Candidate',
      reporterEmail: null,
      status: 'open' as const,
      createdAt: '2026-12-16T00:00:00.000Z',
    });

    assert.equal('figureCaption' in sanitized, false);
    assert.equal('pageNumber' in sanitized, false);
    assert.equal('year' in sanitized, false);
    assert.equal('month' in sanitized, false);
    assert.equal('source' in sanitized, false);
    assert.equal('reporterId' in sanitized, false);
    assert.equal(sanitized.reporterEmail, null);
    assert.equal(sanitized.topicId, 'steel');
  });
});
