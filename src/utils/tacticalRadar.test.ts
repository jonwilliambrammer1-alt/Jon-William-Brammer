import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_RADAR_CONTACTS,
  angularDeltaDeg,
  computeBlipIntensity,
  computeRadarStats,
  createSimulatedIncomingProbe,
  filterRadarContacts,
  mapCallLogToRadarContact,
  mergeRadarContacts,
  polarToCartesian,
} from './tacticalRadar';
import { CallOverrideEvent, FORTRESS_CIPHER_SUITE } from './voiceOverride';

test('polarToCartesian maps North (0 deg) to top and East (90 deg) to right', () => {
  const north = polarToCartesian(100, 100, 80, 0, 0.5);
  assert.equal(Math.round(north.x), 100);
  assert.equal(Math.round(north.y), 60);

  const east = polarToCartesian(100, 100, 80, 90, 0.5);
  assert.equal(Math.round(east.x), 140);
  assert.equal(Math.round(east.y), 100);
});

test('angularDeltaDeg and computeBlipIntensity peak right behind the sweep', () => {
  assert.equal(angularDeltaDeg(10, 350), 20);
  assert.equal(angularDeltaDeg(90, 90), 0);

  const freshPing = computeBlipIntensity(100, 95, 90);
  const fadingPing = computeBlipIntensity(160, 95, 90);
  const coldPing = computeBlipIntensity(250, 95, 90);

  assert.equal(freshPing > fadingPing, true);
  assert.equal(fadingPing > coldPing, true);
  assert.equal(coldPing, 0.28);
});

test('mapCallLogToRadarContact preserves incoming direction, verified state, and sessionKeyId', () => {
  const event: CallOverrideEvent = {
    id: 'evt-100',
    direction: 'incoming',
    line: '512-568-4013',
    timestamp: '10:00:00 AM',
    createdAtIso: '2026-12-15T18:00:00.000Z',
    voice: 'Fenrir',
    announcementText: 'Override engaged',
    audioSource: 'Web Speech Synthesis',
    cryptoEnvelope: {
      cipherSuite: FORTRESS_CIPHER_SUITE,
      sessionKeyId: 'PQC-5125684013-XYZ',
      ivLayer1: 'aa',
      authTagLayer1: 'bb',
      ivLayer2: 'cc',
      authTagLayer2: 'dd',
      sha256: 'ee',
      hmacSha512: 'ff',
      ciphertextPreview: 'gg',
      sealedAt: '2026-12-15T18:00:00.000Z',
    },
    verification: {
      verified: true,
    },
  };

  const contact = mapCallLogToRadarContact(event, 0);
  assert.equal(contact.line, '512-568-4013');
  assert.equal(contact.direction, 'incoming');
  assert.equal(contact.status, 'verified');
  assert.equal(contact.sessionKeyId, 'PQC-5125684013-XYZ');
});

test('mergeRadarContacts applies quarantine overrides and deduplicates', () => {
  const merged = mergeRadarContacts(SEED_RADAR_CONTACTS, [], {
    'radar-seed-5125274086': true,
  });

  const secondary = merged.find((c) => c.id === 'radar-seed-5125274086');
  assert.equal(secondary?.status, 'quarantined');
  assert.equal(merged.length, SEED_RADAR_CONTACTS.length);
});

test('filterRadarContacts filters by incoming, fortress line, verified, quarantined, and search query', () => {
  const probe = createSimulatedIncomingProbe('512-568-4013', 2);
  const all = [probe, ...SEED_RADAR_CONTACTS];

  const incomingOnly = filterRadarContacts(all, { filterMode: 'incoming' });
  assert.equal(incomingOnly.some((c) => c.id === probe.id), true);

  const fortressOnly = filterRadarContacts(all, { filterMode: 'fortress' });
  assert.equal(fortressOnly.every((c) => c.line === '512-568-4013'), true);

  const queryMatch = filterRadarContacts(all, { filterMode: 'all', searchQuery: 'QUANTUM-RELAY' });
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].line, '512-527-4086');
});

test('computeRadarStats calculates accurate totals across contacts', () => {
  const probe = createSimulatedIncomingProbe('512-527-4086', 1);
  const stats = computeRadarStats([probe, ...SEED_RADAR_CONTACTS]);
  assert.equal(stats.total, SEED_RADAR_CONTACTS.length + 1);
  assert.equal(stats.fortressCount, 2);
  assert.equal(stats.secondaryCount, 3);
  assert.equal(stats.verifiedCount, 2);
  assert.equal(stats.incomingCount >= 3, true);
});
