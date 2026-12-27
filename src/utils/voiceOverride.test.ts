import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORTRESS_CIPHER_SUITE,
  FORTRESS_PHONE_DISPLAY,
  CallOverrideEvent,
  normalizePhoneNumber,
  normalizeCallDirection,
  shouldAutoVoiceOverride,
  formatOverrideStatusBanner,
  isFortressLine5125684013,
  formatFortressLine,
  buildVoiceOverrideAnnouncement,
  filterCallOverrideLogs,
  getOverrideLogStats,
  formatOverrideLogsForExport,
} from './voiceOverride';

const SAMPLE_LOGS: CallOverrideEvent[] = [
  {
    id: 'call-2',
    direction: 'incoming',
    line: '512-568-4013',
    timestamp: '2:35:00 PM',
    announcementText: 'Incoming fortress override active.',
    audioSource: 'Gemini 3.8 TTS (Fenrir/Custom)',
    cryptoEnvelope: {
      cipherSuite: FORTRESS_CIPHER_SUITE,
      sessionKeyId: 'PQC-5125684013-BBBB2222CCCC',
      ivLayer1: '1111aaaa',
      authTagLayer1: '2222bbbb',
      ivLayer2: '3333cccc',
      authTagLayer2: '4444dddd',
      sha256: 'deadbeef02',
      hmacSha512: 'cafebabe02',
    },
    verification: {
      verified: true,
      decryptedPayload: '[INCOMING CALL OVERRIDE] LINE=512-568-4013',
      verifiedAt: '2026-12-15T22:35:05.000Z',
    },
  },
  {
    id: 'call-1',
    direction: 'outgoing',
    line: '512-568-4013',
    timestamp: '2:30:00 PM',
    announcementText: 'Outgoing fortress override engaged.',
    audioSource: 'Web Speech Synthesis',
    cryptoEnvelope: {
      cipherSuite: FORTRESS_CIPHER_SUITE,
      sessionKeyId: 'PQC-5125684013-AAAA1111DDDD',
      ivLayer1: '9999eeee',
      authTagLayer1: '8888ffff',
      ivLayer2: '77770000',
      authTagLayer2: '66661111',
      sha256: 'deadbeef01',
      hmacSha512: 'cafebabe01',
    },
  },
];

test('normalizePhoneNumber strips non-digits', () => {
  assert.equal(normalizePhoneNumber('(512) 568-4013'), '5125684013');
  assert.equal(normalizePhoneNumber('+1-512-568-4013'), '15125684013');
  assert.equal(normalizePhoneNumber('512-527-4086'), '5125274086');
});

test('normalizeCallDirection treats receiving and incoming identically', () => {
  assert.equal(normalizeCallDirection('receiving'), 'incoming');
  assert.equal(normalizeCallDirection('receive'), 'incoming');
  assert.equal(normalizeCallDirection('incoming'), 'incoming');
  assert.equal(normalizeCallDirection('outgoing'), 'outgoing');
});

test('shouldAutoVoiceOverride engages for receiving calls when armed', () => {
  assert.equal(
    shouldAutoVoiceOverride({ direction: 'incoming', autoOverrideArmed: false, receiveAutoOverrideArmed: true }),
    true
  );
  assert.equal(
    shouldAutoVoiceOverride({ direction: 'incoming', autoOverrideArmed: true, receiveAutoOverrideArmed: false }),
    true
  );
  assert.equal(
    shouldAutoVoiceOverride({ direction: 'incoming', autoOverrideArmed: false, receiveAutoOverrideArmed: false }),
    false
  );
  assert.equal(
    shouldAutoVoiceOverride({ direction: 'outgoing', autoOverrideArmed: true, receiveAutoOverrideArmed: false }),
    true
  );
});

test('formatOverrideStatusBanner labels receiving/incoming and outgoing overrides clearly', () => {
  const engaging = formatOverrideStatusBanner({
    phase: 'engaging',
    direction: 'incoming',
    phoneNumber: '512-568-4013',
  });
  assert.match(engaging, /RECEIVING \/ INCOMING CALL/);
  assert.match(engaging, /AUTOMATIC OVERRIDE & VOICE OVERRIDE/);

  const verified = formatOverrideStatusBanner({
    phase: 'verified',
    direction: 'incoming',
    phoneNumber: '512-568-4013',
    sessionKeyId: 'PQC-5125684013-XYZ',
  });
  assert.match(verified, /RECEIVING \/ INCOMING CALL AUTO \+ VOICE OVERRIDE VERIFIED/);
  assert.match(verified, /PQC-5125684013-XYZ/);
});

test('isFortressLine5125684013 identifies primary fortress line in any format', () => {
  assert.equal(isFortressLine5125684013('512-568-4013'), true);
  assert.equal(isFortressLine5125684013('5125684013'), true);
  assert.equal(isFortressLine5125684013('+1 (512) 568-4013'), true);
  assert.equal(isFortressLine5125684013('512-527-4086'), false);
});

test('formatFortressLine canonicalizes 512-568-4013 and leaves other numbers trimmed', () => {
  assert.equal(formatFortressLine('+1 512 568 4013'), FORTRESS_PHONE_DISPLAY);
  assert.equal(formatFortressLine(' 512-527-4086 '), '512-527-4086');
});

test('buildVoiceOverrideAnnouncement uses custom script for fortress line and safe defaults otherwise', () => {
  const outgoing = buildVoiceOverrideAnnouncement({
    direction: 'outgoing',
    phoneNumber: '512-568-4013',
    customAnnouncement: 'Custom Fortress Outgoing Override',
  });
  assert.equal(outgoing, 'Custom Fortress Outgoing Override');

  const incomingDefault = buildVoiceOverrideAnnouncement({
    direction: 'incoming',
    phoneNumber: '5125684013',
  });
  assert.match(incomingDefault, /Incoming call detected on fortress line 5 1 2, 5 6 8, 4 0 1 3/);

  const incomingSecondary = buildVoiceOverrideAnnouncement({
    direction: 'incoming',
    phoneNumber: '512-527-4086',
  });
  assert.match(incomingSecondary, /Incoming call detected on secure line 512-527-4086/);

  const nonFortress = buildVoiceOverrideAnnouncement({
    direction: 'outgoing',
    phoneNumber: '512-527-4086',
    customAnnouncement: 'Should only apply to 512-568-4013',
  });
  assert.match(nonFortress, /512-527-4086/);
  assert.ok(FORTRESS_CIPHER_SUITE.includes('ML-KEM-1024'));
});

test('filterCallOverrideLogs filters by direction, verified status, search query, and sort order', () => {
  assert.equal(filterCallOverrideLogs(SAMPLE_LOGS).length, 2);
  assert.equal(filterCallOverrideLogs(SAMPLE_LOGS, { directionFilter: 'outgoing' })[0].id, 'call-1');
  assert.equal(filterCallOverrideLogs(SAMPLE_LOGS, { directionFilter: 'incoming' })[0].id, 'call-2');
  assert.equal(filterCallOverrideLogs(SAMPLE_LOGS, { directionFilter: 'verified' }).length, 1);
  assert.equal(
    filterCallOverrideLogs(SAMPLE_LOGS, { searchQuery: 'AAAA1111' })[0].id,
    'call-1'
  );
  assert.equal(filterCallOverrideLogs(SAMPLE_LOGS, { sortOrder: 'oldest' })[0].id, 'call-1');
});

test('getOverrideLogStats computes totals accurately', () => {
  const stats = getOverrideLogStats(SAMPLE_LOGS);
  assert.deepEqual(stats, {
    total: 2,
    outgoing: 1,
    incoming: 1,
    verifiedCount: 1,
    fortressCount: 2,
  });
});

test('formatOverrideLogsForExport emits structured JSON payload', () => {
  const exported = JSON.parse(formatOverrideLogsForExport(SAMPLE_LOGS));
  assert.equal(exported.line, '512-568-4013');
  assert.equal(exported.totalRecords, 2);
  assert.equal(exported.records[0].id, 'call-2');
});
