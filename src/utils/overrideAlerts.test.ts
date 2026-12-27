import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldTriggerFortressAlert,
  createOverrideAlertPayload,
  getAlertToneSequence,
  getAlertVisualMeta,
} from './overrideAlerts';

test('shouldTriggerFortressAlert matches only 512-568-4013 variants', () => {
  assert.equal(shouldTriggerFortressAlert('512-568-4013'), true);
  assert.equal(shouldTriggerFortressAlert('5125684013'), true);
  assert.equal(shouldTriggerFortressAlert('+1 (512) 568-4013'), true);
  assert.equal(shouldTriggerFortressAlert('512-527-4086'), false);
  assert.equal(shouldTriggerFortressAlert('512-555-2468'), false);
});

test('createOverrideAlertPayload normalizes direction and attaches timestamp', () => {
  const alert = createOverrideAlertPayload({
    phoneNumber: '512-568-4013',
    direction: 'receiving',
    phase: 'engaging',
    sessionKeyId: 'PQC-5125684013-TEST',
  });
  assert.equal(alert.direction, 'incoming');
  assert.equal(alert.phase, 'engaging');
  assert.equal(alert.sessionKeyId, 'PQC-5125684013-TEST');
  assert.ok(alert.id.startsWith('alert-'));
  assert.ok(alert.triggeredAt.length > 10);
});

test('getAlertToneSequence returns distinct sequences for incoming, outgoing, and verified phases', () => {
  const incomingTones = getAlertToneSequence('incoming', 'engaging');
  const outgoingTones = getAlertToneSequence('outgoing', 'engaging');
  const verifiedTones = getAlertToneSequence('incoming', 'verified');

  assert.equal(incomingTones.length, 4);
  assert.equal(outgoingTones.length, 2);
  assert.equal(verifiedTones.length, 2);
  assert.ok(incomingTones[0].frequencyHz !== outgoingTones[0].frequencyHz);
});

test('getAlertVisualMeta produces distinct headlines and accent tones', () => {
  const incomingEngaging = getAlertVisualMeta('incoming', 'engaging');
  assert.equal(incomingEngaging.directionBadge, 'RECEIVING / INCOMING CALL');
  assert.equal(incomingEngaging.accentTone, 'amber');
  assert.match(incomingEngaging.headline, /512-568-4013/);

  const outgoingVerified = getAlertVisualMeta('outgoing', 'verified');
  assert.equal(outgoingVerified.directionBadge, 'OUTGOING FORTRESS CALL');
  assert.equal(outgoingVerified.accentTone, 'emerald');
  assert.match(outgoingVerified.headline, /VERIFIED/);
});
