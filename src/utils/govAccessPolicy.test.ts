import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_GOV_ACCESS_SCOPES,
  DEFAULT_OWNER_EMAIL,
  GOV_ACCESS_BOUND_LINE,
  GOV_ACCESS_TIERS,
  createDefaultGovAccessPolicy,
  evaluateGovAccessRequest,
  extractNormalizedDomain,
  filterGovAccessTiers,
  normalizeGovAccessPolicy,
  redactGovAccessPolicyForPublic,
} from './govAccessPolicy';

test('default policy enables and locks US & international gov access on 512-568-4013', () => {
  const policy = createDefaultGovAccessPolicy();
  assert.equal(policy.boundLine, GOV_ACCESS_BOUND_LINE);
  assert.equal(policy.enabled, true);
  assert.equal(policy.locked, true);
  assert.equal(policy.enforceHeaderGate, true);
  assert.equal(policy.allowedScopes.length, ALL_GOV_ACCESS_SCOPES.length);
  assert.ok(policy.ownerEmailAllowlist.includes(DEFAULT_OWNER_EMAIL));
  assert.equal(GOV_ACCESS_TIERS.length, 10);
});

test('extractNormalizedDomain handles emails, URLs, ports, and bare domains', () => {
  assert.equal(extractNormalizedDomain('Ops@STATE.GOV'), 'state.gov');
  assert.equal(extractNormalizedDomain('https://www.nato.int:443/ops'), 'www.nato.int');
  assert.equal(extractNormalizedDomain('  liaison.europa.eu  '), 'liaison.europa.eu');
  assert.equal(extractNormalizedDomain(''), '');
});

test('evaluateGovAccessRequest allows US federal, military, state, allied, and treaty domains', () => {
  const policy = createDefaultGovAccessPolicy();
  const allowedSamples = [
    ['director@fbi.gov', 'US Federal & Defense'],
    ['command@mail.mil', 'US Federal & Defense'],
    ['dispatch@city.austin.tx.us', 'US State & Public Safety'],
    ['agency@state.tx.us', 'US State & Public Safety'],
    ['ops@fema.gov', 'US State & Public Safety'],
    ['cabinet@gov.uk', 'Allied Nations'],
    ['mission@gc.ca', 'Allied Nations'],
    ['desk@europa.eu', 'Allied Nations'],
    ['office@go.jp', 'Allied Nations'],
    ['liaison@nato.int', 'International & Treaty'],
    ['delegate@un.org', 'International & Treaty'],
    ['coord@itu.int', 'International & Treaty'],
  ] as const;

  for (const [identity, expectedScope] of allowedSamples) {
    const result = evaluateGovAccessRequest(identity, policy);
    assert.equal(result.allowed, true, `Expected allowed for ${identity}`);
    assert.equal(result.matchedScope, expectedScope, `Wrong scope for ${identity}`);
  }
});

test('evaluateGovAccessRequest denies commercial, personal, and lookalike domains', () => {
  const policy = createDefaultGovAccessPolicy();
  const deniedSamples = [
    'random@gmail.com',
    'sales@example.com',
    'fake@gov.evil.com',
    'spoof@state.gov.attacker.net',
    'citizen@personal.us',
    'user@nato-fake.org',
    'not-a-domain',
    '',
  ];

  for (const identity of deniedSamples) {
    const result = evaluateGovAccessRequest(identity, policy);
    assert.equal(result.allowed, false, `Expected denied for ${identity}`);
  }
});

test('evaluateGovAccessRequest honors workspace owner override and respects disabled scopes', () => {
  const policy = createDefaultGovAccessPolicy();
  const ownerRes = evaluateGovAccessRequest(DEFAULT_OWNER_EMAIL, policy);
  assert.equal(ownerRes.allowed, true);
  assert.equal(ownerRes.matchedScope, 'Owner Override');

  const usOnly = normalizeGovAccessPolicy({
    ...policy,
    allowedScopes: ['US Federal & Defense', 'US State & Public Safety'],
  });
  assert.equal(evaluateGovAccessRequest('ops@state.gov', usOnly).allowed, true);
  const natoRes = evaluateGovAccessRequest('liaison@nato.int', usOnly);
  assert.equal(natoRes.allowed, false);
  assert.match(natoRes.reason, /excluded/i);
});

test('filterGovAccessTiers filters cleanly by jurisdiction scope', () => {
  assert.equal(filterGovAccessTiers(GOV_ACCESS_TIERS, 'All').length, 10);
  assert.equal(filterGovAccessTiers(GOV_ACCESS_TIERS, 'US Federal & Defense').length, 2);
  assert.equal(filterGovAccessTiers(GOV_ACCESS_TIERS, 'Allied Nations').length, 4);
  assert.equal(filterGovAccessTiers(GOV_ACCESS_TIERS, 'International & Treaty').length, 2);
});

test('policy redaction strips owner email allowlist from public responses', () => {
  const redacted = redactGovAccessPolicyForPublic(createDefaultGovAccessPolicy());
  assert.equal(redacted.ownerEmailAllowlist.length, 0);
  assert.equal(redacted.enabled, true);
  assert.equal(redacted.locked, true);
});

