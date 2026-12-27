import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  VPN_GATEWAY_REGIONS,
  buildDeterministicVirtualTunnelIp,
  computeSecondsUntilNextMinute,
  createInitialVpnState,
  formatMinuteCountdown,
  getNextMinuteBoundaryMs,
  getWallMinuteEpoch,
  selectNextGatewayRegion,
  shouldRotateVpnForMinute,
} from './fortressVpn';
import {
  flushAndZeroizeAllVpnSessions,
  getOrSyncServerVpnTunnel,
  rotateServerVpnTunnel,
  updateServerVpnControls,
} from './fortressVpnServer';

test('wall minute epoch, boundary calculation, and countdown formatting align cleanly to 60s ticks', () => {
  const t1 = Date.UTC(2026, 11, 17, 13, 5, 18); // :18s into minute
  assert.equal(getWallMinuteEpoch(t1), Math.floor(t1 / 60_000));
  assert.equal(getNextMinuteBoundaryMs(t1), Date.UTC(2026, 11, 17, 13, 6, 0));
  assert.equal(computeSecondsUntilNextMinute(t1), 42);
  assert.equal(formatMinuteCountdown(42), '00:42');
  assert.equal(formatMinuteCountdown(5), '00:05');
});

test('shouldRotateVpnForMinute triggers only when active, autoRotate is enabled, and minute advances', () => {
  const baseMs = Date.UTC(2026, 11, 17, 13, 5, 30);
  const state = createInitialVpnState(baseMs);

  assert.equal(shouldRotateVpnForMinute(state, baseMs + 20_000), false);
  assert.equal(shouldRotateVpnForMinute(state, baseMs + 31_000), true);

  assert.equal(
    shouldRotateVpnForMinute({ ...state, autoRotateOnMinute: false }, baseMs + 90_000),
    false
  );
  assert.equal(
    shouldRotateVpnForMinute({ ...state, active: false }, baseMs + 90_000),
    false
  );
});

test('selectNextGatewayRegion cycles cleanly across sovereign hubs without repeating current region', () => {
  for (let i = 0; i < VPN_GATEWAY_REGIONS.length; i += 1) {
    const current = VPN_GATEWAY_REGIONS[i];
    const next = selectNextGatewayRegion(current.id, i);
    assert.notEqual(next.id, current.id);
    assert.match(buildDeterministicVirtualTunnelIp(i + 1), /^10\.\d+\.\d+\.\d+\/32$/);
  }
});

test('server X25519 VPN tunnel rotates keys, gateway, and IPs every minute and zeroizes cleanly on flush', () => {
  const masterKey = crypto.randomBytes(32);
  const tStart = Date.UTC(2026, 11, 17, 14, 0, 10);

  const boot = getOrSyncServerVpnTunnel(masterKey, '512-568-4013', tStart);
  assert.equal(boot.state.phoneLine, '512-568-4013');
  assert.equal(boot.state.hopCount, 1);
  assert.match(boot.state.x25519PublicFingerprint, /^X25519:[0-9A-F]{4}-/);

  // Same minute returns cached session without extra rotation
  const sameMin = getOrSyncServerVpnTunnel(masterKey, '512-568-4013', tStart + 25_000);
  assert.equal(sameMin.autoRotated, false);
  assert.equal(sameMin.state.hopCount, 1);

  // Next minute auto-rotates gateway, virtual IP, and X25519 key fingerprint
  const nextMin = getOrSyncServerVpnTunnel(masterKey, '512-568-4013', tStart + 55_000);
  assert.equal(nextMin.autoRotated, true);
  assert.equal(nextMin.state.hopCount, 2);
  assert.notEqual(nextMin.state.x25519PublicFingerprint, boot.state.x25519PublicFingerprint);
  assert.notEqual(nextMin.state.gateway.id, boot.state.gateway.id);

  // Manual rotation advances hop immediately
  const manual = rotateServerVpnTunnel(masterKey, {
    phoneLine: '512-568-4013',
    trigger: 'manual-rotate',
    nowMs: tStart + 56_000,
  });
  assert.equal(manual.state.hopCount, 3);
  assert.equal(manual.hopEntry.trigger, 'manual-rotate');

  // Toggle kill switch / auto rotate controls safely
  const toggled = updateServerVpnControls(masterKey, {
    phoneLine: '512-568-4013',
    autoRotateOnMinute: false,
  });
  assert.equal(toggled.state.autoRotateOnMinute, false);

  // Flush zeroizes all ephemeral key buffers
  const flushed = flushAndZeroizeAllVpnSessions();
  assert.equal(flushed.purgedVpnTunnelsCount, 1);
  masterKey.fill(0);
});
