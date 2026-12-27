import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  applyIntervalChange,
  computeQuantumMatrixStats,
  computeRemainingSeconds,
  createDefaultQuantumSlots,
  filterQuantumMatrixSlots,
  findDueAutoRotateSlots,
  formatCountdownClock,
  getCountdownUrgency,
  getRotationProgressPercent,
} from './quantumRotationMatrix';
import {
  ensureOrRotateQuantumSlot,
  sealWithRsa4096Fallback,
  verifyAndUnsealRsa4096Fallback,
} from './quantumRotationServer';

test('createDefaultQuantumSlots provisions all 6 active secure channels with RSA-4096 fallback metadata', () => {
  const now = 1_765_900_000_000;
  const slots = createDefaultQuantumSlots(now);
  assert.equal(slots.length, 6);
  assert.ok(slots.some((s) => s.endpointLabel === '512-568-4013'));
  assert.ok(slots.some((s) => s.endpointLabel === '512-527-4086'));
  for (const s of slots) {
    assert.equal(s.rsaModulusBits, 4096);
    assert.equal(s.activeMode, 'quantum-primary');
    assert.ok(s.nextRotationAtMs > now);
  }
});

test('computeRemainingSeconds and formatCountdownClock format MM:SS and HH:MM:SS cleanly', () => {
  const now = 1_000_000;
  assert.equal(computeRemainingSeconds(now + 95_000, now), 95);
  assert.equal(computeRemainingSeconds(now - 5_000, now), 0);
  assert.equal(formatCountdownClock(95), '01:35');
  assert.equal(formatCountdownClock(3665), '01:01:05');
  assert.equal(formatCountdownClock(0), '00:00');
});

test('getCountdownUrgency and getRotationProgressPercent reflect imminent expiry thresholds', () => {
  assert.equal(getCountdownUrgency(0, 120), 'expired');
  assert.equal(getCountdownUrgency(10, 120), 'imminent');
  assert.equal(getCountdownUrgency(90, 120), 'nominal');
  assert.equal(getRotationProgressPercent(60, 120), 50);
  assert.equal(getRotationProgressPercent(-10, 120), 0);
});

test('findDueAutoRotateSlots detects expired auto-rotate channels while skipping in-flight rotations', () => {
  const now = 1_765_900_000_000;
  const slots = createDefaultQuantumSlots(now);
  slots[0].nextRotationAtMs = now - 1000;
  slots[1].nextRotationAtMs = now;
  slots[2].nextRotationAtMs = now - 2000;
  slots[2].autoRotateEnabled = false;

  const due = findDueAutoRotateSlots(slots, now, new Set([slots[1].slotId]));
  assert.equal(due.length, 1);
  assert.equal(due[0].slotId, slots[0].slotId);
});

test('applyIntervalChange and filterQuantumMatrixSlots update cadence and filter by fallback mode', () => {
  const now = 1_765_900_000_000;
  let slots = createDefaultQuantumSlots(now);
  slots = applyIntervalChange(slots, 'fortress-512-568-4013', 15, now);
  const fortress = slots.find((s) => s.slotId === 'fortress-512-568-4013')!;
  assert.equal(fortress.rotationIntervalSec, 15);
  assert.equal(fortress.nextRotationAtMs, now + 15_000);

  fortress.activeMode = 'rsa-4096-fallback';
  const fallbackOnly = filterQuantumMatrixSlots(slots, { modeFilter: 'rsa-4096-fallback' });
  assert.equal(fallbackOnly.length, 1);
  assert.equal(fallbackOnly[0].endpointLabel, '512-568-4013');

  const stats = computeQuantumMatrixStats(slots, [], now);
  assert.equal(stats.rsaFallbackCount, 1);
  assert.equal(stats.quantumPrimaryCount, 5);
  assert.equal(stats.rsaReadyCount, 6);
});

test('server RSA-4096-OAEP-SHA512 + RSA-PSS fallback seals, verifies, and rejects tampered ciphertexts', () => {
  const masterKey = crypto.randomBytes(32);
  const rotated = ensureOrRotateQuantumSlot(masterKey, 'fortress-512-568-4013', {
    channelName: 'Fortress Primary Voice & Override',
    forceRotate: true,
  });
  assert.equal(rotated.rsaModulusBits, 4096);
  assert.ok(rotated.quantumFingerprint.startsWith('MLKEM1024:'));
  assert.ok(rotated.rsaPublicFingerprint.startsWith('RSA4096:'));

  const sealed = sealWithRsa4096Fallback(masterKey, {
    slotId: 'fortress-512-568-4013',
    channelName: 'Fortress Primary Voice & Override',
    plaintext: 'Fallback RSA-4096 directive for 512-568-4013 under EIN 43-3387304.',
  });

  const verified = verifyAndUnsealRsa4096Fallback(sealed.envelope);
  assert.equal(verified.verified, true);
  assert.equal(verified.rsaModulusBits, 4096);
  assert.equal(
    verified.decryptedMessage,
    'Fallback RSA-4096 directive for 512-568-4013 under EIN 43-3387304.'
  );
  assert.equal(verified.checks.rsaPssSignatureValid, true);
  assert.equal(verified.checks.rsa4096OaepUnwrapped, true);

  const tampered = {
    ...sealed.envelope,
    ciphertextBase64: Buffer.from('corrupted-rsa-payload').toString('base64'),
  };
  assert.throws(() => verifyAndUnsealRsa4096Fallback(tampered), /RSA-PSS SHA-512 signature/);
});
