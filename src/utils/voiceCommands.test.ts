import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VOICE_COMMAND_SPECS,
  filterVoiceCommandsByCategory,
  getVoiceCommandById,
  matchVoiceCommand,
  normalizeSpeechTranscript,
  shouldDebounceVoiceMatch,
} from './voiceCommands';

test('normalizeSpeechTranscript lowercases and strips punctuation', () => {
  assert.equal(
    normalizeSpeechTranscript('  Apex, Open Hydra-Fusion!!  '),
    'apex open hydra fusion'
  );
  assert.equal(normalizeSpeechTranscript(''), '');
});

test('matchVoiceCommand routes specific phrases before shorter generic ones', () => {
  const logsMatch = matchVoiceCommand('please open override logs now');
  assert.ok(logsMatch);
  assert.equal(logsMatch.spec.id, 'open-override-logs');

  const overrideMatch = matchVoiceCommand('activate override');
  assert.ok(overrideMatch);
  assert.equal(overrideMatch.spec.id, 'open-voice-override');

  const badgeMatch = matchVoiceCommand('show commander badge', { reportedConfidence: 0.942 });
  assert.ok(badgeMatch);
  assert.equal(badgeMatch.spec.id, 'open-badge');
  assert.equal(badgeMatch.confidence, '94.2%');

  const hydraMatch = matchVoiceCommand('open hydra');
  assert.ok(hydraMatch);
  assert.equal(hydraMatch.spec.id, 'open-hydra');
  assert.equal(hydraMatch.spec.targetApexTab, 'hydra-fusion');

  const killMatch = matchVoiceCommand('engage master shutdown');
  assert.ok(killMatch);
  assert.equal(killMatch.spec.id, 'open-kill-switch');

  const mlMatch = matchVoiceCommand('open machine learning studio');
  assert.ok(mlMatch);
  assert.equal(mlMatch.spec.id, 'open-ml-studio');
  assert.equal(mlMatch.spec.targetApexTab, 'ml-studio');
});

test('matchVoiceCommand honors wake-word requirement cleanly', () => {
  assert.equal(
    matchVoiceCommand('open diagnostics', { requireWakeWord: true, wakeWord: 'apex' }),
    null
  );

  const woken = matchVoiceCommand('Hey Apex, open diagnostics', {
    requireWakeWord: true,
    wakeWord: 'apex',
  });
  assert.ok(woken);
  assert.equal(woken.spec.id, 'open-diagnostics');
  assert.equal(woken.usedWakeWord, true);
  assert.equal(woken.commandText, 'open diagnostics');
});

test('matchVoiceCommand ignores unrelated conversation and avoids partial word hits', () => {
  assert.equal(matchVoiceCommand('what is the weather today in austin'), null);
  assert.equal(matchVoiceCommand('let us overrideable the plan later'), null);
  assert.equal(matchVoiceCommand('apex'), null);
});

test('shouldDebounceVoiceMatch suppresses rapid duplicate interim/final triggers', () => {
  assert.equal(shouldDebounceVoiceMatch(null, 0, 'open-hydra', 1000), false);
  assert.equal(shouldDebounceVoiceMatch('open-hydra', 1000, 'open-hydra', 2000), true);
  assert.equal(shouldDebounceVoiceMatch('open-hydra', 1000, 'open-hydra', 3000), false);
  assert.equal(shouldDebounceVoiceMatch('open-hydra', 1000, 'open-radar', 1200), false);
});

test('category filters and lookup helpers cover full command catalog', () => {
  assert.equal(filterVoiceCommandsByCategory(VOICE_COMMAND_SPECS, 'all').length, VOICE_COMMAND_SPECS.length);
  assert.ok(filterVoiceCommandsByCategory(VOICE_COMMAND_SPECS, 'ai-core').length >= 5);
  assert.ok(filterVoiceCommandsByCategory(VOICE_COMMAND_SPECS, 'security').length >= 5);
  assert.equal(getVoiceCommandById('save-build')?.label, 'Save Build Archive');
  assert.equal(getVoiceCommandById('stop-listening')?.id, 'stop-listening');
});
