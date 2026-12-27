import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEMINI_HELIUM_MODEL,
  buildHeliumAccessScopes,
  buildHeliumSystemInstruction,
  createInitialGeminiHeliumStatus,
  filterHeliumAccessScopes,
  normalizeHeliumThinkingLevel,
} from './geminiHeliumCore';

test('createInitialGeminiHeliumStatus configures gemini-helium anchored to 512-568-4013', () => {
  const status = createInitialGeminiHeliumStatus('2026-12-18T12:00:00.000Z');
  assert.equal(status.model, GEMINI_HELIUM_MODEL);
  assert.equal(status.lockedToPhoneLine, '512-568-4013');
  assert.equal(status.lockedToPhoneDigits, '5125684013');
  assert.equal(status.totalAccessScopes, 15);
  assert.equal(status.credentialsBoundCount, 90);
  assert.ok(status.accessScopes.every((s) => s.boundLine === '512-568-4013'));
});

test('normalizeHeliumThinkingLevel validates supported values and defaults to low', () => {
  assert.equal(normalizeHeliumThinkingLevel('minimal'), 'minimal');
  assert.equal(normalizeHeliumThinkingLevel('low'), 'low');
  assert.equal(normalizeHeliumThinkingLevel('medium'), 'medium');
  assert.equal(normalizeHeliumThinkingLevel('high'), 'high');
  assert.equal(normalizeHeliumThinkingLevel('xhigh'), 'low');
  assert.equal(normalizeHeliumThinkingLevel('invalid'), 'low');
});

test('filterHeliumAccessScopes filters cleanly by domain and search text', () => {
  const scopes = buildHeliumAccessScopes(true);
  const comms = filterHeliumAccessScopes(scopes, { domain: 'comms-rf' });
  assert.ok(comms.length >= 3);
  assert.ok(comms.every((s) => s.domain === 'comms-rf'));

  const cricketMatches = filterHeliumAccessScopes(scopes, { search: 'cricket' });
  assert.equal(cricketMatches.length, 1);
  assert.equal(cricketMatches[0]?.id, 'scope-cricket-chain');
});

test('buildHeliumSystemInstruction embeds 512-568-4013, EIN, chain root, and full subsystem access', () => {
  const instruction = buildHeliumSystemInstruction({
    anchorPhoneLine: '512-568-4013',
    chainRootSha256: 'abc123def456',
    credentialsCount: 90,
    cricketOnlineCount: 3,
    linkedNodesCount: 13,
  });
  assert.match(instruction, /gemini-helium/i);
  assert.match(instruction, /512-568-4013/);
  assert.match(instruction, /5125684013/);
  assert.match(instruction, /43-3387304/);
  assert.match(instruction, /13 chained SHA-256 subsystems/);
  assert.match(instruction, /90 bound/);
  assert.match(instruction, /abc123def456/);
});
