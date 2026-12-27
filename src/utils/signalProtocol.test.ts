import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SIGNAL_CHANNELS,
  advanceChannelRatchetState,
  computeSignalCoverageStats,
  filterSignalChannels,
  formatSafetyNumberFromHex,
  formatSignalWireBlock,
  parseSignalWireBlock,
  type SignalCryptoEnvelope,
  type SignalPacketRecord,
} from './signalProtocol';

test('DEFAULT_SIGNAL_CHANNELS covers all 6 active hub secure channels with forward secrecy', () => {
  assert.equal(DEFAULT_SIGNAL_CHANNELS.length, 6);
  const ids = new Set(DEFAULT_SIGNAL_CHANNELS.map((c) => c.channelId));
  assert.equal(ids.has('fortress-512-568-4013'), true);
  assert.equal(ids.has('quantum-512-527-4086'), true);
  assert.equal(ids.has('hydra-gemini-4-h2'), true);
  assert.equal(ids.has('facebook-messenger-shield'), true);
  assert.equal(ids.has('tactical-radar-uplink'), true);
  assert.equal(ids.has('ein-gov-gateway'), true);
  assert.equal(
    DEFAULT_SIGNAL_CHANNELS.every((c) => c.forwardSecrecyArmed && c.postCompromiseRecovery),
    true
  );
});

test('formatSafetyNumberFromHex generates 12 groups of 5 numeric digits', () => {
  const safety = formatSafetyNumberFromHex('deadbeef0123456789abcdef99887766554433221100');
  const groups = safety.split(' ');
  assert.equal(groups.length, 12);
  for (const grp of groups) {
    assert.match(grp, /^\d{5}$/);
  }
});

test('formatSignalWireBlock and parseSignalWireBlock round-trip without data loss', () => {
  const sampleEnvelope: SignalCryptoEnvelope = {
    protocol: 'Signal X3DH + Double Ratchet',
    channelId: 'fortress-512-568-4013',
    channelName: 'Fortress Primary Voice & Override',
    sessionId: 'SIG-TEST-01',
    messageNumber: 3,
    ratchetEpoch: 2,
    ephemeralPublicKeyPem: '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAtest\n-----END PUBLIC KEY-----',
    identityPublicKeyPem: '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAid\n-----END PUBLIC KEY-----',
    ed25519Signature: 'abcdef123456',
    saltHex: '0011223344556677',
    ivHex: '8899aabbccddeeff00112233',
    authTagHex: '11223344556677889900aabbccddeeff',
    ciphertextBase64: 'SGVsbG8gU2lnbmFs',
    hmacSha512: 'deadbeefcafe',
    sha256: '1234567890abcdef',
    safetyNumber: '12345 67890 12345 67890 12345 67890 12345 67890 12345 67890 12345 67890',
    sealedAt: '2026-12-16T21:05:00.000Z',
  };

  const wire = formatSignalWireBlock(sampleEnvelope);
  assert.ok(wire.includes('BEGIN APEX-SYNAPSE SIGNAL PROTOCOL E2EE PACKET'));
  const parsed = parseSignalWireBlock(wire);
  assert.deepEqual(parsed, sampleEnvelope);
});

test('parseSignalWireBlock throws clear error on empty or invalid wire text', () => {
  assert.throws(() => parseSignalWireBlock('   '), /Paste a Signal Protocol/);
  assert.throws(() => parseSignalWireBlock('not-valid-base64-or-json'), /Unable to decode/);
});

test('advanceChannelRatchetState increments chain index cleanly without mutating source', () => {
  const updated = advanceChannelRatchetState(DEFAULT_SIGNAL_CHANNELS, 'hydra-gemini-4-h2', {
    messageNumber: 4,
    ratchetEpoch: 2,
    rootKeyFingerprint: 'RK:NEW-ROOT-9999',
  });
  const orig = DEFAULT_SIGNAL_CHANNELS.find((c) => c.channelId === 'hydra-gemini-4-h2');
  const next = updated.find((c) => c.channelId === 'hydra-gemini-4-h2');
  assert.equal(orig?.sendChainIndex, 0);
  assert.equal(next?.sendChainIndex, 4);
  assert.equal(next?.ratchetEpoch, 2);
  assert.equal(next?.rootKeyFingerprint, 'RK:NEW-ROOT-9999');
});

test('filterSignalChannels and computeSignalCoverageStats reflect live channel and packet counts', () => {
  const filtered = filterSignalChannels(DEFAULT_SIGNAL_CHANNELS, {
    searchQuery: '512-568-4013',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].channelId, 'fortress-512-568-4013');

  const updated = advanceChannelRatchetState(DEFAULT_SIGNAL_CHANNELS, 'fortress-512-568-4013', {
    messageNumber: 5,
    ratchetEpoch: 3,
  });
  const packets: SignalPacketRecord[] = [
    {
      id: 'sig-pkt-1',
      channelId: 'fortress-512-568-4013',
      channelName: 'Fortress Primary Voice & Override',
      recipientLabel: '512-568-4013',
      messageNumber: 5,
      ratchetEpoch: 3,
      sealedAt: '2026-12-16T21:06:00.000Z',
      wireText: 'wire',
      verified: true,
      envelope: {} as SignalCryptoEnvelope,
    },
  ];
  const stats = computeSignalCoverageStats(updated, packets);
  assert.equal(stats.totalChannels, 6);
  assert.equal(stats.protectedChannels, 6);
  assert.equal(stats.totalRatchetMessages, 5);
  assert.equal(stats.verifiedPackets, 1);
  assert.equal(stats.highestEpoch, 3);
});

test('real X25519/Ed25519/HKDF Double Ratchet seal and unseal round-trips and rejects tampering', async () => {
  const cryptoMod = await import('node:crypto');
  const { sealWithSignalProtocol, unsealWithSignalProtocol, rotateAllSignalChannels } = await import(
    './signalServerCrypto'
  );
  const testVaultKey = cryptoMod.createHash('sha256').update('signal-unit-test-key').digest();

  const rotated = rotateAllSignalChannels(testVaultKey);
  assert.equal(rotated.length, 6);
  assert.equal(rotated.every((s) => s.spkVerified && s.forwardSecrecyArmed), true);

  const sealed = sealWithSignalProtocol(testVaultKey, {
    channelId: 'fortress-512-568-4013',
    plaintext: 'Commander Signal E2EE verification payload 512-568-4013',
  });
  assert.equal(sealed.envelope.messageNumber, 1);

  const unsealed = unsealWithSignalProtocol(testVaultKey, sealed.envelope);
  assert.equal(unsealed.verified, true);
  assert.equal(unsealed.decryptedMessage, 'Commander Signal E2EE verification payload 512-568-4013');
  assert.equal(unsealed.checks.ed25519SignatureValid, true);
  assert.equal(unsealed.checks.dhRatchetValid, true);
  assert.equal(unsealed.checks.hmacSha512Valid, true);

  // Tamper ciphertext -> must reject cleanly
  const tampered = {
    ...sealed.envelope,
    ciphertextBase64: Buffer.from('tampered-payload').toString('base64'),
  };
  assert.throws(() => unsealWithSignalProtocol(testVaultKey, tampered), /signature verification failed/);
});

