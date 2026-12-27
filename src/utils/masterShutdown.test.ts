import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMasterShutdownSteps,
  inspectActiveCommunicationLogs,
  resetCommunicationLogsInStorage,
  type StorageLike,
} from './masterShutdown';
import {
  flushAndZeroizeAllSignalSessions,
  initOrRotateSignalSession,
} from './signalServerCrypto';
import {
  ensureOrRotateQuantumSlotAsync,
  flushAndZeroizeAllQuantumSlots,
} from './quantumRotationServer';
import crypto from 'crypto';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

test('inspectActiveCommunicationLogs counts active call, SMS, Signal, Social, Radar, Quantum, VPN, Master Override, and Hub logs', () => {
  const storage = createMemoryStorage({
    apex_5125684013_call_logs: JSON.stringify([{ id: '1' }, { id: '2' }]),
    apex_5125684013_certified_events: JSON.stringify([{ id: 'c1' }]),
    apex_comms_messages: JSON.stringify([{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }]),
    apex_signal_protocol_packets: JSON.stringify([{ id: 'sp1' }]),
    apex_social_shield_records: JSON.stringify([{ id: 'fb1' }, { id: 'fb2' }]),
    apex_tactical_radar_probes: JSON.stringify([{ id: 'p1' }]),
    apex_quantum_rotation_matrix_logs: JSON.stringify([{ id: 'q1' }]),
    apex_5125684013_vpn_logs: JSON.stringify([{ id: 'v1' }, { id: 'v2' }]),
    apex_5125684013_master_override_logs: JSON.stringify([{ id: 'mo1' }]),
  });

  const summary = inspectActiveCommunicationLogs(storage);
  assert.equal(summary.callOverrideLogs, 2);
  assert.equal(summary.certifiedLineEvents, 1);
  assert.equal(summary.secureCommsMessages, 3);
  assert.equal(summary.signalPackets, 1);
  assert.equal(summary.socialShieldRecords, 2);
  assert.equal(summary.tacticalRadarProbes, 1);
  assert.equal(summary.quantumRotationLogs, 1);
  assert.equal(summary.vpnHopLogs, 2);
  assert.equal(summary.masterOverrideLogs, 1);
  assert.equal(summary.totalActiveEntries, 14);
});

test('resetCommunicationLogsInStorage wipes all active log arrays cleanly and keeps empty arrays to block fallback re-seeding', () => {
  const storage = createMemoryStorage({
    apex_5125684013_call_logs: JSON.stringify([{ id: 'call-1' }]),
    apex_5125684013_certified_events: JSON.stringify([{ id: 'cert-1' }]),
    apex_comms_messages: JSON.stringify([{ id: 'msg-1' }]),
    apex_secure_phone_logs: JSON.stringify([{ name: 'Commander' }]),
    apex_signal_protocol_packets: JSON.stringify([{ id: 'pkt-1' }]),
    apex_social_shield_records: JSON.stringify([{ id: 'soc-1' }]),
    apex_tactical_radar_probes: JSON.stringify([{ id: 'rad-1' }]),
    apex_quantum_rotation_matrix_logs: JSON.stringify([{ id: 'q-log-1' }]),
    apex_5125684013_vpn_logs: JSON.stringify([{ id: 'vpn-1' }]),
    apex_5125684013_master_override_logs: JSON.stringify([{ id: 'movr-1' }]),
    apex_hydra_executions: JSON.stringify([{ id: 'h-1' }]),
    apex_hyper_messages: JSON.stringify([{ role: 'assistant', text: 'old' }]),
    apex_last_build_save: JSON.stringify({ sha256: 'abc' }),
  });

  const result = resetCommunicationLogsInStorage(storage);
  assert.equal(result.clearedEntriesCount, 12);
  assert.ok(result.clearedKeysCount >= 19);

  const after = inspectActiveCommunicationLogs(storage);
  assert.equal(after.totalActiveEntries, 0);

  // Verify explicit '[]' persists so loadSavedState does not re-seed default sample arrays
  assert.equal(storage.getItem('apex_comms_messages'), '[]');
  assert.equal(storage.getItem('apex_secure_phone_logs'), '[]');
  assert.equal(storage.getItem('apex_5125684013_call_logs'), '[]');
  assert.equal(storage.getItem('apex_5125684013_vpn_logs'), '[]');
  assert.equal(storage.getItem('apex_5125684013_master_override_logs'), '[]');
  assert.equal(storage.getItem('apex_last_build_save'), null);
});

test('buildMasterShutdownSteps outputs structured 5-stage AES-256 memory flush and log reset audit trail', () => {
  const steps = buildMasterShutdownSteps({
    clearedServerSignalSessions: 6,
    clearedServerQuantumSlots: 6,
    clearedVaultSnapshots: 3,
    clearedClientKeysCount: 17,
    clearedEntriesCount: 14,
  });

  assert.equal(steps.length, 5);
  assert.match(steps[0], /AES-256-GCM Zero-Fill|RAM zero-fill/i);
  assert.match(steps[1], /6 Signal X3DH sessions and 6 Quantum/);
  assert.match(steps[2], /Purged 3 encrypted session snapshot/);
  assert.match(steps[3], /Reset 14 active communication records across 17/);
  assert.match(steps[4], /Master Shutdown Standby Lock/i);
});

test('flushAndZeroizeAllSignalSessions and flushAndZeroizeAllQuantumSlots purge in-memory server key registries', async () => {
  const masterKey = crypto.randomBytes(32);
  initOrRotateSignalSession(masterKey, 'test-channel-512', { channelName: 'Test Line' });
  await ensureOrRotateQuantumSlotAsync(masterKey, 'test-slot-512', { channelName: 'Test Slot' });

  const signalPurged = flushAndZeroizeAllSignalSessions();
  const quantumPurged = flushAndZeroizeAllQuantumSlots();

  assert.ok(signalPurged.purgedSessionsCount >= 1);
  assert.ok(quantumPurged.purgedSlotsCount >= 1);

  const signalSecondPass = flushAndZeroizeAllSignalSessions();
  const quantumSecondPass = flushAndZeroizeAllQuantumSlots();
  assert.equal(signalSecondPass.purgedSessionsCount, 0);
  assert.equal(quantumSecondPass.purgedSlotsCount, 0);
});
