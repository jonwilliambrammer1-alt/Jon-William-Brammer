import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyGoogleSignInError } from './workspaceAuthHelpers';

test('classifyGoogleSignInError treats popup-closed-by-user as non-error cancellation', () => {
  const res = classifyGoogleSignInError({
    code: 'auth/popup-closed-by-user',
    message: 'Firebase: Error (auth/popup-closed-by-user).',
  });
  assert.equal(res.code, 'auth/popup-closed-by-user');
  assert.equal(res.kind, 'cancelled');
  assert.equal(res.shouldLogError, false);
  assert.match(res.message, /popup was closed/i);
});

test('classifyGoogleSignInError handles message-only popup closed errors without logging', () => {
  const res = classifyGoogleSignInError(
    new Error('Sign-in popup was closed before completion. Please try again when ready.')
  );
  assert.equal(res.code, 'auth/popup-closed-by-user');
  assert.equal(res.kind, 'cancelled');
  assert.equal(res.shouldLogError, false);
});

test('classifyGoogleSignInError treats cancelled-popup-request and popup-blocked gracefully', () => {
  const cancelled = classifyGoogleSignInError({ code: 'auth/cancelled-popup-request' });
  assert.equal(cancelled.kind, 'cancelled');
  assert.equal(cancelled.shouldLogError, false);

  const blocked = classifyGoogleSignInError({ code: 'auth/popup-blocked' });
  assert.equal(blocked.kind, 'warning');
  assert.equal(blocked.shouldLogError, false);
  assert.match(blocked.message, /blocked/i);
});

test('classifyGoogleSignInError flags unauthorized-domain and unexpected errors for logging', () => {
  const unauth = classifyGoogleSignInError({ code: 'auth/unauthorized-domain' });
  assert.equal(unauth.kind, 'error');
  assert.equal(unauth.shouldLogError, true);

  const network = classifyGoogleSignInError({ code: 'auth/network-request-failed' });
  assert.equal(network.kind, 'warning');
  assert.equal(network.shouldLogError, false);

  const generic = classifyGoogleSignInError(new Error('Token endpoint offline'));
  assert.equal(generic.kind, 'error');
  assert.equal(generic.shouldLogError, true);
  assert.equal(generic.message, 'Token endpoint offline');

  const empty = classifyGoogleSignInError(null);
  assert.equal(empty.code, 'auth/unknown');
  assert.equal(empty.kind, 'error');
  assert.equal(empty.shouldLogError, true);
});
