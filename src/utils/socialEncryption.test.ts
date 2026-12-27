import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SOCIAL_MEASURES,
  SocialSealedRecord,
  computeSocialShieldStats,
  filterSocialSealedRecords,
  formatSocialArmorBlock,
  normalizeSocialPlatform,
  parseSocialArmorBlock,
} from './socialEncryption';
import { FORTRESS_CIPHER_SUITE } from './voiceOverride';

const SAMPLE_ENVELOPE = {
  cipherSuite: FORTRESS_CIPHER_SUITE,
  sessionKeyId: 'PQC-5125684013-FBMSG01',
  ivLayer1: '11223344556677889900aabb',
  authTagLayer1: 'aa11bb22cc33dd44ee55ff6677889900',
  ivLayer2: '00998877665544332211ffaa',
  authTagLayer2: 'ff00ee11dd22cc33bb44aa5566778899',
  sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  hmacSha512: 'ab'.repeat(64),
  ciphertextLayer2: 'U2FsdGVkX19tZXNzZW5nZXItbWF4LXNoaWVsZA==',
  ciphertextPreview: 'U2FsdGVkX19tZXNzZW5nZXItbWF4',
  sealedAt: '2026-12-16T18:00:00.000Z',
};

test('normalizeSocialPlatform defaults safely to messenger and accepts facebook', () => {
  assert.equal(normalizeSocialPlatform('facebook'), 'facebook');
  assert.equal(normalizeSocialPlatform('messenger'), 'messenger');
  assert.equal(normalizeSocialPlatform('unknown'), 'messenger');
});

test('formatSocialArmorBlock and parseSocialArmorBlock round-trip cleanly', () => {
  const armor = formatSocialArmorBlock({
    platform: 'messenger',
    recipientOrScope: 'Chris Direct Thread',
    cryptoEnvelope: SAMPLE_ENVELOPE,
  });

  assert.match(armor, /BEGIN APEX-SYNAPSE PQC-AES256 MESSAGE/);
  assert.match(armor, /Platform: Facebook Messenger/);
  assert.match(armor, /Key-ID: PQC-5125684013-FBMSG01/);

  const parsed = parseSocialArmorBlock(armor);
  assert.equal(parsed.platform, 'messenger');
  assert.equal(parsed.scope, 'Chris Direct Thread');
  assert.equal(parsed.cryptoEnvelope.sessionKeyId, 'PQC-5125684013-FBMSG01');
  assert.equal(parsed.cryptoEnvelope.hmacSha512, SAMPLE_ENVELOPE.hmacSha512);
});

test('parseSocialArmorBlock throws descriptive error on invalid input', () => {
  assert.throws(() => parseSocialArmorBlock(''), /Paste an encrypted armor block/);
  assert.throws(() => parseSocialArmorBlock('not an armor block'), /Invalid armored message format/);
});

test('computeSocialShieldStats and filterSocialSealedRecords track platform counts and filtering', () => {
  const records: SocialSealedRecord[] = [
    {
      id: 'rec-1',
      platform: 'messenger',
      recipientOrScope: 'Chris Messenger Thread',
      previewLabel: 'Encrypted 42 chars',
      sealedAt: '2026-12-16T18:00:00.000Z',
      cipherSuite: FORTRESS_CIPHER_SUITE,
      armorText: 'armor-1',
      cryptoEnvelope: SAMPLE_ENVELOPE,
      verified: true,
    },
    {
      id: 'rec-2',
      platform: 'facebook',
      recipientOrScope: 'Private Profile Security Directive',
      previewLabel: 'Encrypted 88 chars',
      sealedAt: '2026-12-16T18:01:00.000Z',
      cipherSuite: FORTRESS_CIPHER_SUITE,
      armorText: 'armor-2',
      cryptoEnvelope: { ...SAMPLE_ENVELOPE, sessionKeyId: 'PQC-FB-2' },
      verified: false,
    },
  ];

  const stats = computeSocialShieldStats(DEFAULT_SOCIAL_MEASURES, records);
  assert.equal(stats.totalMeasures, 6);
  assert.equal(stats.enabledMeasures, 6);
  assert.equal(stats.messengerEnabled, 3);
  assert.equal(stats.facebookEnabled, 3);
  assert.equal(stats.sealedCount, 2);
  assert.equal(stats.verifiedCount, 1);

  const messengerOnly = filterSocialSealedRecords(records, { platformFilter: 'messenger' });
  assert.equal(messengerOnly.length, 1);
  assert.equal(messengerOnly[0].id, 'rec-1');

  const queryFiltered = filterSocialSealedRecords(records, {
    platformFilter: 'all',
    searchQuery: 'PQC-FB-2',
  });
  assert.equal(queryFiltered.length, 1);
  assert.equal(queryFiltered[0].platform, 'facebook');
});
