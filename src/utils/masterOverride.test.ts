import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VOICE_CONFIRMATION_PHRASE,
  applyConversationMasterOverride,
  buildMasterOverrideSpokenAnnouncement,
  createDefaultConversations,
  detectActiveConversations,
  normalizeVoicePassphrase,
  verifyVoiceConfirmationPhrase,
} from './masterOverride';

test('normalizeVoicePassphrase and verifyVoiceConfirmationPhrase validate spoken and typed confirmations accurately', () => {
  assert.equal(
    normalizeVoicePassphrase('Confirm Master Override, 512-568-4013!'),
    'confirm master override 512 568 4013'
  );

  const exact = verifyVoiceConfirmationPhrase(DEFAULT_VOICE_CONFIRMATION_PHRASE);
  assert.equal(exact.verified, true);
  assert.equal(exact.confidence, 100);

  const spokenSpaces = verifyVoiceConfirmationPhrase('confirm master override 512 568 4013');
  assert.equal(spokenSpaces.verified, true);
  assert.ok(spokenSpaces.confidence >= 94);

  const empty = verifyVoiceConfirmationPhrase('   ');
  assert.equal(empty.verified, false);
  assert.ok(empty.reason);

  const unrelated = verifyVoiceConfirmationPhrase('hello world how is the weather');
  assert.equal(unrelated.verified, false);
});

test('detectActiveConversations identifies live phone call, live text messaging, and dual conversation states', () => {
  const defaults = createDefaultConversations('2026-12-17T13:24:00.000Z');
  const dual = detectActiveConversations(defaults);
  assert.equal(dual.liveCalls.length, 1);
  assert.equal(dual.liveTexts.length, 1);
  assert.equal(dual.totalLive, 2);
  assert.equal(dual.recommendedScope, 'dual-conversation');

  const callOnly = detectActiveConversations([
    defaults[0],
    { ...defaults[1], status: 'standby' },
  ]);
  assert.equal(callOnly.recommendedScope, 'phone-call-conversation');

  const textOnly = detectActiveConversations([
    { ...defaults[0], status: 'overridden' },
    defaults[1],
  ]);
  assert.equal(textOnly.recommendedScope, 'text-messaging-conversation');
});

test('applyConversationMasterOverride overrides targeted live phone call and text messaging sessions immutably', () => {
  const initial = createDefaultConversations('2026-12-17T13:24:00.000Z');
  const { updatedConversations, intercepted } = applyConversationMasterOverride(
    initial,
    ['phone-call', 'text-messaging'],
    {
      overrideId: 'MOVR-1001',
      directive: 'Sovereign takeover verified.',
      timestamp: '2026-12-17T13:25:00.000Z',
    }
  );

  // Original input unchanged
  assert.equal(initial[0].status, 'live');
  assert.equal(initial[1].status, 'live');

  assert.equal(intercepted.length, 2);
  assert.equal(updatedConversations[0].status, 'overridden');
  assert.equal(updatedConversations[0].overrideId, 'MOVR-1001');
  assert.equal(updatedConversations[1].status, 'overridden');
  assert.match(updatedConversations[1].lastActivityText, /Sovereign takeover verified/);
});

test('buildMasterOverrideSpokenAnnouncement speaks 512-568-4013 and intercepted channels clearly', () => {
  const spokenDual = buildMasterOverrideSpokenAnnouncement({
    phoneLine: '512-568-4013',
    scope: 'dual-conversation',
    interceptedCount: 2,
    channelsLabel: 'phone call and text messaging',
  });
  assert.match(spokenDual, /5 1 2, 5 6 8, 4 0 1 3/);
  assert.match(spokenDual, /phone call and text messaging/);
  assert.match(spokenDual, /2 channels/);
});
