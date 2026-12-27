import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  buildAllLockedCertificatesAndTraining,
  buildCricketServerRegistry,
  computeChainLinkMetrics,
  createInitialChainLinkSnapshot,
  filterChainNodes,
  filterLockedCredentials,
  filterReinforcementLogs,
} from './chainLinkCore';
import {
  activateAndLockChainLinkOnServer,
  bootLockBuildTo5125684013,
  dispatchCricketReinforcementPulse,
  flushAndZeroizeChainLink,
  getChainLinkStatusOnServer,
  lockEverythingIntoBuildOnServer,
  toggleChainLockOnServer,
} from './chainLinkServer';

test('buildAllLockedCertificatesAndTraining binds all 90 certificates and training courses to 5125684013', () => {
  const portfolio = buildAllLockedCertificatesAndTraining('512-568-4013');
  assert.equal(portfolio.totalCount, 90);
  assert.equal(portfolio.cypherWorxTotal, 78);
  assert.equal(portfolio.edovoTotal, 12);
  assert.equal(portfolio.passedCertificatesCount, 86);
  assert.equal(portfolio.trainingOnlyCount, 4);
  assert.ok(portfolio.items.every((item) => item.boundPhoneDigits === '5125684013'));
  assert.ok(portfolio.items.every((item) => item.boundPhoneLine === '512-568-4013'));

  const trainingOnly = filterLockedCredentials(portfolio.items, { kindFilter: 'Training' });
  assert.equal(trainingOnly.length, 4);
  assert.ok(trainingOnly.some((t) => /CERT Unit 3 and 4/i.test(t.title)));
  assert.ok(trainingOnly.some((t) => /Blackstone/i.test(t.title)));
});

test('buildCricketServerRegistry creates 3 distinct Cricket communication servers bound to 512-568-4013', () => {
  const servers = buildCricketServerRegistry('2026-12-18T00:00:00.000Z', {
    status: 'reinforced-online',
    externalWebhookConfigured: false,
  });

  assert.equal(servers.length, 3);
  assert.ok(servers.every((srv) => srv.host.endsWith('cricketwireless.net')));
  assert.ok(servers.every((srv) => srv.status === 'reinforced-online'));
  assert.ok(servers.every((srv) => srv.registrationToken.includes('5125684013')));
});

test('createInitialChainLinkSnapshot binds all 14 subsystems, 86 certs, and 90 total credentials to 512-568-4013 and EIN 43-3387403', () => {
  const snapshot = createInitialChainLinkSnapshot('2026-12-18T00:00:00.000Z');

  assert.equal(snapshot.anchorPhoneLine, '512-568-4013');
  assert.equal(snapshot.anchorPhoneDigits, '5125684013');
  assert.equal(snapshot.totalLinkedNodes, 14);
  assert.equal(snapshot.totalCricketServers, 3);
  assert.equal(snapshot.boundCertificatesCount, 86);
  assert.equal(snapshot.totalTrainingAndCertsCount, 90);
  assert.equal(snapshot.geminiHeliumModel, 'gemini-helium');
  assert.equal(snapshot.geminiHeliumAccessCount, 15);
  assert.equal(snapshot.complianceEin, '43-3387403');
  assert.equal(snapshot.complianceEinDigits, '433387403');
  assert.equal(snapshot.complianceEinBracketCount, 3);
  assert.equal(snapshot.complianceEinCoveredCredentials, 90);
  assert.equal(snapshot.lockStatus, 'unlocked-standby');
  assert.ok(snapshot.nodes.some((n) => n.id === 'gemini-helium-core'));
  assert.ok(snapshot.nodes.some((n) => n.id === 'ein-43-3387403-compliance'));
  assert.equal(snapshot.nodes[13]?.id, 'cricket-carrier-core');
});

test('filterChainNodes and filterReinforcementLogs filter accurately by group and search text', () => {
  const snapshot = createInitialChainLinkSnapshot('2026-12-18T00:00:00.000Z');

  const carrierOnly = filterChainNodes(snapshot.nodes, {
    groupFilter: 'carrier-reinforcement',
  });
  assert.equal(carrierOnly.length, 2);
  assert.ok(carrierOnly.some((n) => n.id === 'build-vault-lock'));
  assert.ok(carrierOnly.some((n) => n.id === 'cricket-carrier-core'));

  const searchBand14 = filterChainNodes(snapshot.nodes, {
    groupFilter: 'all',
    searchQuery: 'band 14',
  });
  assert.equal(searchBand14.length, 2);
  assert.ok(searchBand14.some((n) => n.id === 'firstnet-band14'));
  assert.ok(searchBand14.some((n) => n.id === 'cricket-carrier-core'));

  const searchFirstNet = filterChainNodes(snapshot.nodes, {
    groupFilter: 'all',
    searchQuery: 'MCPTT',
  });
  assert.equal(searchFirstNet.length, 1);
  assert.equal(searchFirstNet[0]?.id, 'firstnet-band14');

  const logs = filterReinforcementLogs(
    [
      {
        id: 'CRK-PULSE-1',
        sequenceNumber: 1,
        targetServerId: 'cricket-aus-tx-ims',
        targetServerName: 'Cricket Austin TX Edge IMS Core',
        anchorPhoneLine: '512-568-4013',
        directive: 'Verify Band 14 IMS peering',
        chainRootSha256: 'abc123',
        signalSha256: 'def456',
        hmacSha512Prefix: '99AABB',
        deliveryMode: 'internal-ims-core',
        latencyMs: 14,
        acknowledged: true,
        timestamp: '2026-12-18T00:00:00.000Z',
      },
      {
        id: 'CRK-PULSE-2',
        sequenceNumber: 2,
        targetServerId: 'cricket-dal-volte-smsc',
        targetServerName: 'Cricket Dallas Regional VoLTE & SMSC Relay',
        anchorPhoneLine: '512-568-4013',
        directive: 'Reinforce SMSC SMPP tunnel',
        chainRootSha256: 'xyz999',
        signalSha256: 'uvw888',
        hmacSha512Prefix: '1122CC',
        deliveryMode: 'internal-ims-core',
        latencyMs: 19,
        acknowledged: true,
        timestamp: '2026-12-18T00:00:01.000Z',
      },
    ],
    'Dallas'
  );
  assert.equal(logs.length, 1);
  assert.equal(logs[0]?.id, 'CRK-PULSE-2');
});

test('server boot lock & build lock chain all 14 SHA-256 nodes (incl. Gemini Helium & EIN 43-3387403) and all 90 credentials to 5125684013', async () => {
  const vaultKey = crypto.randomBytes(32);

  const boot = await bootLockBuildTo5125684013(vaultKey);
  assert.equal(boot.snapshot.lockStatus, 'locked-activated');
  assert.equal(boot.snapshot.buildLocked, true);
  assert.equal(boot.snapshot.geminiHeliumLocked, true);
  assert.equal(boot.snapshot.complianceEinLocked, true);
  assert.equal(boot.snapshot.complianceEin, '43-3387403');
  assert.equal(boot.lockedCredentials.length, 90);
  assert.ok(boot.lockedCredentials.every((c) => c.lockedToChain && c.chainLinkHash.length === 64));

  const buildLocked = await lockEverythingIntoBuildOnServer(vaultKey, {
    phoneLine: '512-568-4013',
    buildSnapshot: {
      apex_hyper_active_tab: '"chain-link"',
      apex_5125684013_certified_events: '[]',
    },
  });
  assert.equal(buildLocked.snapshot.buildLocked, true);
  assert.ok(buildLocked.snapshot.buildLockSha256.length === 64);

  const activated = await activateAndLockChainLinkOnServer(vaultKey, '512-568-4013');
  assert.equal(activated.snapshot.lockStatus, 'locked-activated');
  assert.equal(activated.snapshot.lockedToLine, true);
  assert.equal(activated.snapshot.activated, true);
  assert.equal(activated.snapshot.geminiHeliumLocked, true);
  assert.equal(activated.snapshot.complianceEinLocked, true);
  assert.equal(activated.snapshot.boundCertificatesCount, 86);
  assert.equal(activated.snapshot.totalTrainingAndCertsCount, 90);
  assert.ok(activated.snapshot.masterChainRootSha256.length === 64);

  // Verify sequential SHA-256 prevHash -> linkHash linkage across all 14 nodes
  for (let i = 1; i < activated.snapshot.nodes.length; i += 1) {
    assert.equal(
      activated.snapshot.nodes[i].prevHashSha256,
      activated.snapshot.nodes[i - 1].linkHashSha256
    );
  }
  assert.equal(
    activated.snapshot.nodes[13].linkHashSha256,
    activated.snapshot.masterChainRootSha256
  );

  const metricsBeforePulse = computeChainLinkMetrics(activated.snapshot);
  assert.equal(metricsBeforePulse.integrityComplete, true);
  assert.equal(metricsBeforePulse.lockedNodesCount, 14);
  assert.equal(metricsBeforePulse.reinforcedServersCount, 3);
  assert.equal(metricsBeforePulse.totalCredentialsLocked, 90);

  const pulse = await dispatchCricketReinforcementPulse(vaultKey, {
    targetServerId: 'cricket-aus-tx-ims',
    directive: 'Lock Band 14 + VoLTE priority for 512-568-4013',
  });
  assert.equal(pulse.logEntry.targetServerId, 'cricket-aus-tx-ims');
  assert.equal(pulse.logEntry.acknowledged, true);

  const unlocked = await toggleChainLockOnServer(vaultKey, {
    phoneLine: '512-568-4013',
    lock: false,
  });
  assert.equal(unlocked.snapshot.lockStatus, 'unlocked-standby');
  assert.equal(unlocked.snapshot.lockedToLine, false);

  const flushed = flushAndZeroizeChainLink();
  assert.ok(flushed.purgedLogsCount >= 2);
  const afterFlush = await getChainLinkStatusOnServer(vaultKey, '512-568-4013');
  assert.equal(afterFlush.snapshot.lockStatus, 'shutdown-locked');
  assert.equal(afterFlush.snapshot.buildLocked, false);
  assert.equal(afterFlush.logs.length, 0);
});
