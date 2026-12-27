import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialChainLinkSnapshot } from './chainLinkCore';
import {
  buildQuantumHandshakeViewModel,
  computeHandshakeSecurityScore,
  computeQuantumWaveSample,
  deriveHandshakeNodesFromChainSnapshot,
  formatHandshakeSummaryLine,
} from './quantumVisualizer';

test('deriveHandshakeNodesFromChainSnapshot maps all 3 Cricket carrier nodes with distinct phases and strengths', () => {
  const base = createInitialChainLinkSnapshot('2026-12-18T10:00:00.000Z');
  const active = {
    ...base,
    lockStatus: 'locked-activated' as const,
    lockedToLine: true,
    activated: true,
    cricketServers: base.cricketServers.map((s) => ({
      ...s,
      status: 'reinforced-online' as const,
      packetsReinforced: 4,
    })),
  };

  const nodes = deriveHandshakeNodesFromChainSnapshot(active);
  assert.equal(nodes.length, 3);
  assert.equal(nodes[0]?.shortLabel, 'AUS IMS');
  assert.equal(nodes[1]?.shortLabel, 'DAL VoLTE');
  assert.equal(nodes[2]?.shortLabel, 'US 5G NR');
  assert.ok(nodes.every((n) => n.status === 'reinforced-online'));
  assert.ok(nodes.every((n) => n.signalStrength > 0.72));
  assert.notEqual(nodes[0]?.phaseOffset, nodes[1]?.phaseOffset);
});

test('computeHandshakeSecurityScore reaches 100 when locked, activated, reinforced, and keyed', () => {
  const base = createInitialChainLinkSnapshot('2026-12-18T10:00:00.000Z');
  assert.ok(computeHandshakeSecurityScore(base) < 40);

  const locked = {
    ...base,
    lockStatus: 'locked-activated' as const,
    lockedToLine: true,
    activated: true,
    quantumKeyId: 'QKM-CRICKE-E2-9910',
    masterChainRootSha256: 'a'.repeat(64),
    cricketServers: base.cricketServers.map((s) => ({
      ...s,
      status: 'reinforced-online' as const,
    })),
  };
  assert.equal(computeHandshakeSecurityScore(locked), 100);

  const shutdown = {
    ...base,
    lockStatus: 'shutdown-locked' as const,
    lockedToLine: false,
    activated: false,
    cricketServers: base.cricketServers.map((s) => ({
      ...s,
      status: 'shutdown-locked' as const,
    })),
  };
  assert.equal(computeHandshakeSecurityScore(shutdown), 0);
});

test('buildQuantumHandshakeViewModel and formatHandshakeSummaryLine produce accurate summary metrics', () => {
  const base = createInitialChainLinkSnapshot('2026-12-18T10:00:00.000Z');
  const active = {
    ...base,
    lockStatus: 'locked-activated' as const,
    lockedToLine: true,
    activated: true,
    signalEpoch: 5,
    quantumKeyId: 'QKM-CRICKE-E5-7777',
    masterChainRootSha256: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
    cricketServers: base.cricketServers.map((s) => ({
      ...s,
      status: 'reinforced-online' as const,
      packetsReinforced: 2,
    })),
  };

  const vm = buildQuantumHandshakeViewModel(active);
  assert.equal(vm.activeHandshakesCount, 3);
  assert.equal(vm.totalHandshakesCount, 3);
  assert.equal(vm.avgRttMs, 18);
  assert.equal(vm.securityScore, 100);
  assert.equal(vm.masterChainRootPrefix, 'abcdef123456…');

  const summary = formatHandshakeSummaryLine(vm);
  assert.match(summary, /512-568-4013/);
  assert.match(summary, /LOCKED & ACTIVE/);
  assert.match(summary, /3\/3 Cricket Carriers/);
  assert.match(summary, /Signal Epoch 5/);
});

test('computeQuantumWaveSample vanishes cleanly at endpoints and freezes time when reducedMotion is true', () => {
  const edgeStart = computeQuantumWaveSample({
    normalizedX: 0,
    timeSec: 1.5,
    phaseOffset: 0,
    amplitude: 24,
    pulseBoost: 0,
  });
  const edgeEnd = computeQuantumWaveSample({
    normalizedX: 1,
    timeSec: 1.5,
    phaseOffset: 0,
    amplitude: 24,
    pulseBoost: 0,
  });
  assert.equal(edgeStart, 0);
  assert.equal(edgeEnd, 0);

  const frozenA = computeQuantumWaveSample({
    normalizedX: 0.35,
    timeSec: 0.5,
    phaseOffset: 0.4,
    amplitude: 20,
    pulseBoost: 0,
    reducedMotion: true,
  });
  const frozenB = computeQuantumWaveSample({
    normalizedX: 0.35,
    timeSec: 9.2,
    phaseOffset: 0.4,
    amplitude: 20,
    pulseBoost: 0,
    reducedMotion: true,
  });
  assert.equal(frozenA, frozenB);
});
