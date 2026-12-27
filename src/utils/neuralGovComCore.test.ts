import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  createDefaultNeuralGovComChannels,
  evaluateNeuralGovComSender,
  filterNeuralGovComMessages,
  summarizeNeuralGovCom,
  validateNeuralGovComTransmission,
} from './neuralGovComCore.ts';
import {
  NeuralGovComServer,
  verifyNeuralGovComChain,
} from './neuralGovComServer.ts';

test('evaluateNeuralGovComSender allows authorized government domains and blocks non-government senders', () => {
  const channels = createDefaultNeuralGovComChannels();
  const fed = channels.find((c) => c.id === 'ngc-fed-core')!;
  const allied = channels.find((c) => c.id === 'ngc-allied-5e')!;
  const treaty = channels.find((c) => c.id === 'ngc-treaty-int')!;

  assert.equal(evaluateNeuralGovComSender('ops@dhs.gov', fed).allowed, true);
  assert.equal(evaluateNeuralGovComSender('cmd@army.mil', fed).allowed, true);
  assert.equal(evaluateNeuralGovComSender('user@gmail.com', fed).allowed, false);
  assert.equal(evaluateNeuralGovComSender('user@evil.example.com', fed).allowed, false);

  // Scope restriction per channel
  assert.equal(evaluateNeuralGovComSender('ops@mod.uk', allied).allowed, true);
  assert.equal(evaluateNeuralGovComSender('ops@mod.uk', fed).allowed, false);
  assert.equal(evaluateNeuralGovComSender('liaison@nato.int', treaty).allowed, true);
  assert.equal(evaluateNeuralGovComSender('liaison@nato.int', fed).allowed, false);
});

test('validateNeuralGovComTransmission enforces channel state, payload bounds, and gov-only gate', () => {
  const channels = createDefaultNeuralGovComChannels();
  const fed = channels.find((c) => c.id === 'ngc-fed-core')!;
  const locked = { ...fed, status: 'standby-locked' as const };

  const blockedLocked = validateNeuralGovComTransmission({
    channel: locked,
    senderIdentity: 'ops@dhs.gov',
    payload: 'Priority check',
    priority: 'GOV-PRIORITY',
  });
  assert.equal(blockedLocked.ok, false);
  if (!blockedLocked.ok) assert.equal(blockedLocked.statusCode, 409);

  const blockedNonGov = validateNeuralGovComTransmission({
    channel: fed,
    senderIdentity: 'random@yahoo.com',
    payload: 'Unauthorized test',
    priority: 'GOV-INTERNAL',
  });
  assert.equal(blockedNonGov.ok, false);
  if (!blockedNonGov.ok) assert.equal(blockedNonGov.statusCode, 403);

  const ok = validateNeuralGovComTransmission({
    channel: fed,
    senderIdentity: 'ops@fema.gov',
    payload: 'Band 14 neural link check nominal.',
    priority: 'GOV-CRITICAL',
  });
  assert.equal(ok.ok, true);
});

test('NeuralGovComServer seals AES-256-GCM envelopes, enforces 403 on non-gov callers, maintains valid SHA-256 hash chain, and detects tampering', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ngc-test-'));
  try {
    const key = crypto.randomBytes(32);
    const server = new NeuralGovComServer(tmpDir, key);

    const denied = await server.transmit({
      channelId: 'ngc-fed-core',
      senderIdentity: 'outsider@example.com',
      payload: 'Should be rejected',
      priority: 'GOV-INTERNAL',
    });
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.statusCode, 403);

    const sent = await server.transmit({
      channelId: 'ngc-fed-core',
      senderIdentity: 'ops@dhs.gov',
      payload: 'Federal neural telemetry check.',
      priority: 'GOV-CRITICAL',
    });
    assert.equal(sent.ok, true);
    if (!sent.ok) return;

    assert.equal(sent.message.cipherSuite, 'AES-256-GCM');
    assert.equal(sent.message.ivHex.length, 24);
    assert.equal(sent.message.authTagHex.length, 32);
    assert.equal(sent.snapshot.integrity.valid, true);

    const badAck = server.acknowledgeMessage({
      messageId: sent.message.id,
      acknowledger: 'nobody@gmail.com',
    });
    assert.equal(badAck.ok, false);
    if (!badAck.ok) assert.equal(badAck.statusCode, 403);

    const goodAck = server.acknowledgeMessage({
      messageId: sent.message.id,
      acknowledger: 'watch@fema.gov',
    });
    assert.equal(goodAck.ok, true);

    // Filter and summary helpers
    const filtered = filterNeuralGovComMessages(
      goodAck.ok ? goodAck.snapshot.messages : [],
      'ngc-fed-core',
      'GOV-CRITICAL',
      'telemetry'
    );
    assert.equal(filtered.length, 1);

    const summary = summarizeNeuralGovCom(
      goodAck.ok ? goodAck.snapshot.channels : [],
      goodAck.ok ? goodAck.snapshot.messages : []
    );
    assert.equal(summary.criticalMessages, 1);
    assert.equal(summary.activeChannels, 5);

    // Tamper detection
    const tampered = (goodAck.ok ? goodAck.snapshot.messages : []).map((m, idx) =>
      idx === 0 ? { ...m, authTagHex: 'f'.repeat(32) } : m
    );
    assert.equal(verifyNeuralGovComChain(tampered).valid, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
