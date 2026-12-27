import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOMETRIC_MAX_AGE_MS,
  createInitialBiometricAttestation,
  digestBiometricSample,
  evaluateBiometricConfirmation,
} from './biometricOverride';

test('evaluateBiometricConfirmation rejects empty initial attestation', () => {
  const initial = createInitialBiometricAttestation();
  const result = evaluateBiometricConfirmation(initial);
  assert.equal(result.verified, false);
  assert.equal(result.fingerprintOk, false);
  assert.equal(result.facialOk, false);
});

test('evaluateBiometricConfirmation rejects missing facial recognition even when fingerprint passes', () => {
  const now = Date.now();
  const result = evaluateBiometricConfirmation(
    {
      fingerprintVerified: true,
      fingerprintMethod: 'enclave-sha256',
      fingerprintSignature: 'a1b2c3d4e5f60718293a',
      facialVerified: false,
      facialMethod: 'calibrated-face-mesh',
      facialVectorHash: '',
      facialConfidence: 0,
      livenessScore: 0,
      verifiedAt: new Date(now).toISOString(),
    },
    { nowMs: now }
  );
  assert.equal(result.verified, false);
  assert.equal(result.fingerprintOk, true);
  assert.equal(result.facialOk, false);
});

test('evaluateBiometricConfirmation rejects low facial confidence or expired attestation', () => {
  const now = Date.now();
  const lowConfidence = evaluateBiometricConfirmation(
    {
      fingerprintVerified: true,
      fingerprintMethod: 'webauthn-platform',
      fingerprintSignature: 'cred_9988776655443322',
      facialVerified: true,
      facialMethod: 'camera-liveness',
      facialVectorHash: 'deadbeef0123456789ab',
      facialConfidence: 72,
      livenessScore: 95,
      verifiedAt: new Date(now).toISOString(),
    },
    { nowMs: now }
  );
  assert.equal(lowConfidence.verified, false);
  assert.equal(lowConfidence.facialOk, false);

  const expired = evaluateBiometricConfirmation(
    {
      fingerprintVerified: true,
      fingerprintMethod: 'webauthn-platform',
      fingerprintSignature: 'cred_9988776655443322',
      facialVerified: true,
      facialMethod: 'camera-liveness',
      facialVectorHash: 'deadbeef0123456789ab',
      facialConfidence: 98,
      livenessScore: 96,
      verifiedAt: new Date(now - BIOMETRIC_MAX_AGE_MS - 10_000).toISOString(),
    },
    { nowMs: now }
  );
  assert.equal(expired.verified, false);
  assert.equal(expired.freshnessOk, false);
});

test('evaluateBiometricConfirmation accepts valid fresh fingerprint and facial recognition attestation', async () => {
  const fpDigest = await digestBiometricSample('512-568-4013:fp:test');
  const faceDigest = await digestBiometricSample('512-568-4013:face:test');
  const now = Date.now();

  const ok = evaluateBiometricConfirmation(
    {
      fingerprintVerified: true,
      fingerprintMethod: 'enclave-sha256',
      fingerprintSignature: fpDigest,
      facialVerified: true,
      facialMethod: 'calibrated-face-mesh',
      facialVectorHash: faceDigest,
      facialConfidence: 98.5,
      livenessScore: 97,
      verifiedAt: new Date(now).toISOString(),
    },
    { nowMs: now }
  );

  assert.equal(ok.verified, true);
  assert.equal(ok.fingerprintOk, true);
  assert.equal(ok.facialOk, true);
  assert.equal(ok.freshnessOk, true);
  assert.ok(ok.combinedScore >= 97);
});
