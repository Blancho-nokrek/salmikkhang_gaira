import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFirestoreTransportSettings,
  isFirestoreConnectivityOrQuotaError,
  isFirestoreInternalAssertionError,
  resolveFirebaseClientConfig,
  shouldUsePersistentCache,
  type FirebaseClientConfig,
} from './firebaseTransport';

test('getFirestoreTransportSettings enables auto-detect long polling with safe fallback timeout', () => {
  const settings = getFirestoreTransportSettings();
  assert.equal(settings.experimentalAutoDetectLongPolling, true);
  assert.equal(settings.ignoreUndefinedProperties, true);
  assert.ok(
    settings.experimentalLongPollingOptions.timeoutSeconds >= 5 &&
      settings.experimentalLongPollingOptions.timeoutSeconds <= 30
  );
});

test('shouldUsePersistentCache disables multi-tab IndexedDB inside embedded iframes', () => {
  assert.equal(
    shouldUsePersistentCache({ isEmbeddedIframe: true, hasIndexedDb: true }),
    false
  );
  assert.equal(
    shouldUsePersistentCache({ isEmbeddedIframe: false, hasIndexedDb: false }),
    false
  );
  assert.equal(
    shouldUsePersistentCache({ isEmbeddedIframe: false, hasIndexedDb: true }),
    true
  );
});

test('isFirestoreConnectivityOrQuotaError recognizes 10s backend timeout and offline codes', () => {
  assert.equal(
    isFirestoreConnectivityOrQuotaError(
      new Error(
        '@firebase/firestore: Firestore (13.4.0): Could not reach Cloud Firestore backend. Backend didn\'t respond within 10 seconds.'
      )
    ),
    true
  );
  assert.equal(isFirestoreConnectivityOrQuotaError({ code: 'unavailable' }), true);
  assert.equal(isFirestoreConnectivityOrQuotaError({ code: 'deadline-exceeded' }), true);
  assert.equal(isFirestoreConnectivityOrQuotaError({ code: 'permission-denied' }), false);
});

test('isFirestoreInternalAssertionError recognizes ca9 and b815 SDK watch-stream crashes', () => {
  assert.equal(
    isFirestoreInternalAssertionError(
      new Error('FIRESTORE (13.5.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: ca9) CONTEXT: {"je":-1,"targetId":1002}')
    ),
    true
  );
  assert.equal(
    isFirestoreInternalAssertionError(
      new Error('FIRESTORE (13.5.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)')
    ),
    true
  );
  assert.equal(isFirestoreInternalAssertionError(new Error('Missing or insufficient permissions')), false);
});

test('resolveFirebaseClientConfig supports VITE_FIREBASE_DATABASE_ID and clean project switching', () => {
  const base: FirebaseClientConfig = {
    projectId: 'gen-lang-client-0215704460',
    appId: '1:128711651256:web:base',
    apiKey: 'base-key',
    authDomain: 'gen-lang-client-0215704460.firebaseapp.com',
    firestoreDatabaseId: 'ai-studio-default',
    storageBucket: 'gen-lang-client-0215704460.firebasestorage.app',
  };

  assert.equal(resolveFirebaseClientConfig(base, {}).firestoreDatabaseId, 'ai-studio-default');

  const switched = resolveFirebaseClientConfig(base, {
    VITE_FIREBASE_PROJECT_ID: 'fifth-chassis-zct7q',
    VITE_FIREBASE_DATABASE_ID: 'ai-studio-salmikkhanggaira-553f112d-8a98-4028-ba5f-1cdd71bd2af9',
    VITE_FIREBASE_API_KEY: 'custom-key',
    VITE_FIREBASE_APP_ID: '1:999:web:custom',
  });

  assert.equal(switched.projectId, 'fifth-chassis-zct7q');
  assert.equal(switched.authDomain, 'fifth-chassis-zct7q.firebaseapp.com');
  assert.equal(
    switched.firestoreDatabaseId,
    'ai-studio-salmikkhanggaira-553f112d-8a98-4028-ba5f-1cdd71bd2af9'
  );
  assert.equal(switched.apiKey, 'custom-key');
  assert.equal(switched.appId, '1:999:web:custom');

  const defaulted = resolveFirebaseClientConfig(base, {
    VITE_FIREBASE_PROJECT_ID: 'fifth-chassis-zct7q',
    VITE_FIREBASE_DATABASE_ID: '(default)',
  });
  assert.equal(
    defaulted.firestoreDatabaseId,
    'ai-studio-salmikkhanggaira-553f112d-8a98-4028-ba5f-1cdd71bd2af9'
  );
});
