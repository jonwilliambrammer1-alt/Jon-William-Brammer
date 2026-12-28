import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFirestoreProbeUrl,
  getFirestoreTransportSettings,
  isClientOfflineError,
  isFirestoreReachableHttpStatus,
  isPermissionDeniedError,
} from './firebaseHelpers.ts';

test('isClientOfflineError detects Firebase offline errors and unavailable codes', () => {
  assert.equal(
    isClientOfflineError(new Error('Failed to get document because the client is offline.')),
    true
  );
  assert.equal(isClientOfflineError({ code: 'unavailable', message: 'Network down' }), true);
  assert.equal(
    isClientOfflineError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    false
  );
  assert.equal(isClientOfflineError(null), false);
});

test('isPermissionDeniedError detects default-deny responses confirming server connectivity', () => {
  assert.equal(
    isPermissionDeniedError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    true
  );
  assert.equal(
    isPermissionDeniedError(new Error('Missing or insufficient permissions.')),
    true
  );
  assert.equal(
    isPermissionDeniedError(new Error('Failed to get document because the client is offline.')),
    false
  );
});

test('isFirestoreReachableHttpStatus accepts 200, 403, and 404 only', () => {
  assert.equal(isFirestoreReachableHttpStatus(200), true);
  assert.equal(isFirestoreReachableHttpStatus(403), true);
  assert.equal(isFirestoreReachableHttpStatus(404), true);
  assert.equal(isFirestoreReachableHttpStatus(500), false);
  assert.equal(isFirestoreReachableHttpStatus(503), false);
  assert.equal(isFirestoreReachableHttpStatus(0), false);
});

test('buildFirestoreProbeUrl encodes project and database IDs properly', () => {
  const url = buildFirestoreProbeUrl(
    'gen-lang-client-0126803229',
    'ai-studio-remixremixremixr-dae5bda7-7a70-46d8-a728-538c663aa085'
  );
  assert.equal(
    url,
    'https://firestore.googleapis.com/v1/projects/gen-lang-client-0126803229/databases/ai-studio-remixremixremixr-dae5bda7-7a70-46d8-a728-538c663aa085/documents/test/connection'
  );
  assert.equal(
    buildFirestoreProbeUrl('my-project', ''),
    'https://firestore.googleapis.com/v1/projects/my-project/databases/(default)/documents/test/connection'
  );
});

test('getFirestoreTransportSettings forces long-polling with 25s timeout in browsers only', () => {
  const browserSettings = getFirestoreTransportSettings(true);
  assert.equal(browserSettings.experimentalForceLongPolling, true);
  assert.equal(browserSettings.experimentalLongPollingOptions?.timeoutSeconds, 25);
  assert.equal('experimentalAutoDetectLongPolling' in browserSettings, false);

  const serverSettings = getFirestoreTransportSettings(false);
  assert.deepEqual(serverSettings, {});
});

