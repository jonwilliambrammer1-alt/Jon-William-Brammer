import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTacticalGridExport,
  createInitialTacticalGridState,
  filterTacticalGrid,
  mergeLiveServerTelemetry,
  normalizeTacticalGridState,
  recordFirewallProbe,
  rotateKeyTile,
  setFirewallPosture,
  setFirewallRuleMode,
  setStreamStatus,
  summarizeTacticalGrid,
} from './tacticalGridCore';

test('initial tactical grid state has non-secret keys, firewall rules, and streams', () => {
  const state = createInitialTacticalGridState('2026-12-21T20:00:00.000Z');
  assert.ok(state.rules.length >= 6);
  assert.ok(state.keys.length >= 5);
  assert.ok(state.streams.length >= 6);
  for (const key of state.keys) {
    assert.ok(key.fingerprint.includes('-'));
    assert.ok(key.epoch >= 1);
    assert.equal(key.fingerprint.toLowerCase().includes('private'), false);
  }
  const summary = summarizeTacticalGrid(state);
  assert.equal(summary.totalRules, state.rules.length);
  assert.equal(summary.totalKeys, state.keys.length);
  assert.equal(summary.totalStreams, state.streams.length);
  assert.ok(summary.securityIndex > 0 && summary.securityIndex <= 100);
});

test('firewall posture switch, rule mode toggle, and local probe update counts accurately', () => {
  let state = createInitialTacticalGridState('2026-12-21T20:00:00.000Z');
  state = setFirewallPosture(state, 'lockdown', '2026-12-21T20:01:00.000Z');
  assert.equal(state.posture, 'lockdown');
  assert.equal(state.rules.find((r) => r.id === 'fw-perimeter-zero')?.mode, 'blocking');

  const beforeBlocked = state.rules.find((r) => r.id === 'fw-perimeter-zero')!.blockedCount;
  state = recordFirewallProbe(state, 'fw-perimeter-zero', '2026-12-21T20:02:00.000Z');
  assert.equal(
    state.rules.find((r) => r.id === 'fw-perimeter-zero')!.blockedCount,
    beforeBlocked + 1
  );

  state = setFirewallRuleMode(state, 'fw-perimeter-zero', 'monitoring', '2026-12-21T20:03:00.000Z');
  const beforeAllowed = state.rules.find((r) => r.id === 'fw-perimeter-zero')!.allowedCount;
  state = recordFirewallProbe(state, 'fw-perimeter-zero', '2026-12-21T20:04:00.000Z');
  assert.equal(
    state.rules.find((r) => r.id === 'fw-perimeter-zero')!.allowedCount,
    beforeAllowed + 1
  );
});

test('key rotation bumps epoch, updates fingerprint, and resets expiring status', () => {
  let state = createInitialTacticalGridState('2026-12-21T20:00:00.000Z');
  const target = state.keys.find((k) => k.id === 'key-firstnet-preempt')!;
  assert.equal(target.status, 'expiring');

  state = rotateKeyTile(state, 'key-firstnet-preempt', {
    nowIso: '2026-12-21T20:05:00.000Z',
  });
  const rotated = state.keys.find((k) => k.id === 'key-firstnet-preempt')!;
  assert.equal(rotated.epoch, target.epoch + 1);
  assert.notEqual(rotated.fingerprint, target.fingerprint);
  assert.equal(rotated.status, 'healthy');
});

test('stream isolate and resume updates throughput and summary counts', () => {
  let state = createInitialTacticalGridState('2026-12-21T20:00:00.000Z');
  state = setStreamStatus(state, 'str-vpn-tunnel', 'isolated', '2026-12-21T20:06:00.000Z');
  assert.equal(state.streams.find((s) => s.id === 'str-vpn-tunnel')?.status, 'isolated');
  assert.equal(state.streams.find((s) => s.id === 'str-vpn-tunnel')?.throughputKbps, 0);

  let summary = summarizeTacticalGrid(state);
  assert.equal(summary.isolatedStreams, 1);

  state = setStreamStatus(state, 'str-vpn-tunnel', 'active', '2026-12-21T20:07:00.000Z');
  assert.equal(state.streams.find((s) => s.id === 'str-vpn-tunnel')?.status, 'active');
  assert.ok(state.streams.find((s) => s.id === 'str-vpn-tunnel')!.throughputKbps > 0);
  summary = summarizeTacticalGrid(state);
  assert.equal(summary.isolatedStreams, 0);
});

test('mergeLiveServerTelemetry overlays partial and full backend responses honestly', () => {
  let state = createInitialTacticalGridState('2026-12-21T20:00:00.000Z');
  state = setStreamStatus(state, 'str-vpn-tunnel', 'isolated', '2026-12-21T20:01:00.000Z');

  state = mergeLiveServerTelemetry(
    state,
    {
      govTracker: {
        config: { keyEpoch: 5, keyFingerprint: 'GOV-LIVE-5555', updatedAtIso: '2026-12-21T20:10:00.000Z' },
        chainAudit: { valid: true },
      },
      vpn: {
        state: { active: true, killSwitchArmed: true, rotationCount: 42, activeGatewayId: 'us-east' },
      },
      voiceScrambler: null,
      rf: null,
      govComms: null,
      unifiedAi: null,
    },
    '2026-12-21T20:10:00.000Z'
  );

  assert.equal(state.telemetry.mode, 'partial');
  assert.deepEqual(state.telemetry.liveSources, ['gov-tracker', 'vpn']);
  const govKey = state.keys.find((k) => k.id === 'key-gov-tracker')!;
  assert.equal(govKey.epoch, 5);
  assert.equal(govKey.fingerprint, 'GOV-LIVE-5555');
  assert.equal(govKey.source, 'live');
  // Isolated stream must stay isolated during telemetry sync
  assert.equal(state.streams.find((s) => s.id === 'str-vpn-tunnel')?.status, 'isolated');
});

test('filterTacticalGrid, normalizeTacticalGridState, and JSON export handle edge cases safely', () => {
  const state = createInitialTacticalGridState('2026-12-21T20:00:00.000Z');
  const filtered = filterTacticalGrid(state, {
    section: 'all',
    query: 'firstnet',
    statusFilter: 'all',
  });
  assert.ok(filtered.rules.length >= 1);
  assert.ok(filtered.keys.length >= 1);
  assert.ok(filtered.streams.length >= 1);

  const normalized = normalizeTacticalGridState({
    posture: 'invalid-posture',
    rules: [{ id: 'fw-custom', mode: 'bad-mode', blockedCount: -10 }],
    keys: 'not-an-array',
    streams: null,
  });
  assert.equal(normalized.posture, 'strict');
  assert.equal(normalized.rules[0].mode, 'monitoring');
  assert.equal(normalized.rules[0].blockedCount, 0);
  assert.ok(normalized.keys.length >= 5);
  assert.ok(normalized.streams.length >= 6);

  const exported = JSON.parse(buildTacticalGridExport(state));
  assert.equal(exported.schema, 'apex-tactical-grid-v1');
  assert.ok(exported.disclaimer.includes('No private key material'));
});
