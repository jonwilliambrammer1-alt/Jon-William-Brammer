import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  GOV_TRACKER_LINE,
  buildAiTelemetryDigest,
  buildTamperedEnvelopeCopy,
  computeTrackerRiskHeuristic,
  createDefaultGovTrackerConfig,
  filterTrackerEvents,
  isAuthorizedTrackerLine,
  summarizeTrackerTelemetry,
} from './govTrackerCore';
import { GovTrackerServerStore, verifyGovTrackerHashChain } from './govTrackerServer';

test('default config locks strictly to 512-568-4013 with CNSA-2.0 triple layer and 8-stage scrambler', () => {
  const cfg = createDefaultGovTrackerConfig();
  assert.equal(cfg.lockedLine, GOV_TRACKER_LINE);
  assert.equal(cfg.lineLocked, true);
  assert.equal(cfg.strictLineEnforcement, true);
  assert.equal(cfg.cipherProfile, 'cnsa2-triple-layer');
  assert.equal(cfg.scramblerMode, 'apex-full-spectrum-max');
  assert.equal(cfg.autoFeedAi, true);
  assert.equal(isAuthorizedTrackerLine('512-568-4013'), true);
  assert.equal(isAuthorizedTrackerLine('+1 (512) 568-4013'), true);
  assert.equal(isAuthorizedTrackerLine('512-555-0199'), false);
});

test('server store seals, scrambles, tracks, verifies, and catches tampering across all 3 cipher profiles', () => {
  const masterKey = crypto.randomBytes(32);
  const store = new GovTrackerServerStore(masterKey);
  const sampleText = 'Priority telemetry check on locked line 512-568-4013 — exact Unicode ⚡';

  // Unlock briefly to switch cipher profiles
  store.updateConfig({ lineLocked: false });

  for (const profile of ['cnsa2-triple-layer', 'fips140-3-dual-aead', 'pqc-hybrid-envelope'] as const) {
    const sealed = store.sealAndTrackPayload({
      plaintext: sampleText,
      phoneNumber: '512-568-4013',
      direction: 'outgoing',
      cipherProfile: profile,
      classificationTier: 'TOP SECRET // SCI',
      scramblerMode: 'apex-full-spectrum-max',
    });

    assert.equal(sealed.ok, true);
    assert.ok(sealed.envelope);
    assert.ok(sealed.trackerEvent);
    assert.equal(sealed.envelope.lockedLine, '512-568-4013');
    assert.notEqual(sealed.envelope.ciphertextLayer2, sampleText);

    const verified = store.verifyAndUnsealEnvelope(sealed.envelope);
    assert.equal(verified.verified, true);
    assert.equal(verified.decryptedText, sampleText);
    assert.equal(verified.checks.macValid, true);
    assert.equal(verified.checks.layer2Decrypted, true);
    assert.equal(verified.checks.layer1Decrypted, true);
    assert.equal(verified.checks.sha256Valid, true);

    const tampered = buildTamperedEnvelopeCopy(sealed.envelope);
    const tamperResult = store.verifyAndUnsealEnvelope(tampered);
    assert.equal(tamperResult.verified, false);
    assert.equal(tamperResult.checks.macValid, false);
    assert.equal(tamperResult.trackerEvent.eventType, 'tamper-detected');
    assert.equal(tamperResult.trackerEvent.riskLevel, 'critical');
  }

  const audit = store.getChainAudit();
  assert.equal(audit.valid, true);
  assert.equal(audit.brokenAtSequence, null);
  assert.ok(audit.checkedCount >= 10);
});

test('server store blocks unauthorized phone lines and records critical mismatch event', () => {
  const store = new GovTrackerServerStore(crypto.randomBytes(32));
  const blocked = store.sealAndTrackPayload({
    plaintext: 'Should be rejected',
    phoneNumber: '512-555-0000',
    direction: 'outgoing',
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.trackerEvent?.eventType, 'line-mismatch-blocked');
  assert.equal(blocked.trackerEvent?.riskLevel, 'critical');
});

test('hash chain audit detects modified tracker event records', () => {
  const store = new GovTrackerServerStore(crypto.randomBytes(32));
  store.sealAndTrackPayload({
    plaintext: 'Event one',
    phoneNumber: '512-568-4013',
    direction: 'outgoing',
  });
  store.sealAndTrackPayload({
    plaintext: 'Event two',
    phoneNumber: '512-568-4013',
    direction: 'incoming',
  });

  const ascending = store.getEventsDescending(50).reverse();
  assert.equal(verifyGovTrackerHashChain(ascending).valid, true);

  const altered = ascending.map((ev, idx) =>
    idx === 1 ? { ...ev, summary: 'tampered summary', payloadSizeBytes: ev.payloadSizeBytes + 99 } : ev
  );
  const broken = verifyGovTrackerHashChain(altered);
  assert.equal(broken.valid, false);
  assert.equal(broken.brokenAtSequence, ascending[1].sequence);
});

test('filtering, telemetry summarization, risk heuristic, and AI digest produce accurate outputs', () => {
  const store = new GovTrackerServerStore(crypto.randomBytes(32));
  store.sealAndTrackPayload({
    plaintext: 'First encrypted frame for 512-568-4013',
    phoneNumber: '512-568-4013',
    direction: 'outgoing',
  });
  const sealed2 = store.sealAndTrackPayload({
    plaintext: 'Second encrypted frame for 512-568-4013',
    phoneNumber: '512-568-4013',
    direction: 'incoming',
  });
  store.verifyAndUnsealEnvelope(buildTamperedEnvelopeCopy(sealed2.envelope!));

  const events = store.getEventsDescending(50);
  const summary = summarizeTrackerTelemetry(events);
  assert.equal(summary.sealedCount, 2);
  assert.equal(summary.tamperCount, 1);
  assert.ok(summary.maxRiskScore >= 90);

  const filtered = filterTrackerEvents(events, 'tamper-detected', '');
  assert.equal(filtered.length, 1);

  const digest = buildAiTelemetryDigest(events, store.getConfig(), true, 'Are any packets tampered?');
  assert.ok(digest.includes('512-568-4013'));
  assert.ok(digest.includes('TAMPER_CAUGHT: 1'));
  assert.ok(digest.includes('Are any packets tampered?'));

  const lowRisk = computeTrackerRiskHeuristic({
    eventType: 'verify-ok',
    entropyBitsPerByte: 5.4,
    payloadSizeBytes: 64,
    classificationTier: 'CUI // SP-PRVCY',
    lockedLineMatched: true,
  });
  assert.equal(lowRisk.riskLevel, 'low');
});

test('hash chain audit stays valid past 250-event rolling window and rejects invalid keyEpoch', () => {
  const store = new GovTrackerServerStore(crypto.randomBytes(32));
  for (let i = 0; i < 260; i += 1) {
    store.appendEvent({
      eventType: 'policy-lock',
      direction: 'system',
      classificationTier: 'TOP SECRET // SCI',
      cipherProfile: 'cnsa2-triple-layer',
      scramblerMode: 'apex-full-spectrum-max',
      envelopeId: null,
      payloadSizeBytes: 0,
      entropyBitsPerByte: 0,
      lockedLineMatched: true,
      summary: `Rollover event ${i + 1}`,
    });
  }
  const audit = store.getChainAudit();
  assert.equal(audit.valid, true);
  assert.equal(audit.checkedCount, 250);

  const sealed = store.sealAndTrackPayload({
    plaintext: 'Epoch validation check',
    phoneNumber: '512-568-4013',
    direction: 'outgoing',
  });
  assert.ok(sealed.envelope);
  const badEpoch = store.verifyAndUnsealEnvelope({
    ...sealed.envelope,
    keyEpoch: -1,
    originalLengthBytes: Number.NaN,
  });
  assert.equal(badEpoch.verified, false);
  assert.match(badEpoch.error || '', /keyEpoch/i);
  assert.equal(badEpoch.trackerEvent.payloadSizeBytes, 0);
});
