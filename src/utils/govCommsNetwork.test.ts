import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyConnectionToggle,
  applyFirstNetPriority,
  applyNeuroGovTier,
  buildGovCommsBoundCertificates,
  computeGovCommsSummary,
  createInitialGovCommsState,
  filterGovCommsPackets,
  normalizeSavedGovCommsConnections,
  type GovCommsPacketRecord,
} from './govCommsNetwork';

test('buildGovCommsBoundCertificates binds ALL 86 passed CypherWorx & Edovo certifications to both FirstNet and NeuroGovComms', () => {
  const bundle = buildGovCommsBoundCertificates();
  assert.equal(bundle.totalCount, 86);
  assert.equal(bundle.cypherWorxCount, 77);
  assert.equal(bundle.edovoCount, 9);
  assert.ok(bundle.communicationsCount >= 7);
  assert.ok(bundle.computerScienceCount >= 1);
  assert.ok(bundle.codingProgrammingCount >= 2);
  assert.equal(bundle.icsAndAiCount, 3);
  assert.ok(bundle.safetyAndSecurityCount >= 40);
  assert.ok(bundle.legalAndOpsCount >= 15);
  assert.equal(
    bundle.totalCount,
    bundle.communicationsCount +
      bundle.computerScienceCount +
      bundle.codingProgrammingCount +
      bundle.icsAndAiCount +
      bundle.safetyAndSecurityCount +
      bundle.legalAndOpsCount
  );
  assert.ok(
    bundle.certificates.some((c) => /Computer Science Principles: Programming/i.test(c.title))
  );
  assert.ok(bundle.certificates.some((c) => /CODING WITH PYTHON/i.test(c.title)));
  assert.ok(bundle.certificates.some((c) => /Incident Command System ICS-100/i.test(c.title)));
  assert.ok(bundle.certificates.some((c) => /Understanding the Basic Concepts of HIPAA/i.test(c.title)));
  assert.ok(bundle.certificates.some((c) => /Introduction to Legal Studies/i.test(c.title)));
  assert.ok(
    bundle.certificates.every(
      (c) =>
        c.boundNetworks.includes('firstnet-band14') &&
        c.boundNetworks.includes('neurogov-comms')
    )
  );
});

test('createInitialGovCommsState and normalizeSavedGovCommsConnections bind all 86 certs on 512-568-4013', () => {
  const conns = createInitialGovCommsState('2026-12-18T03:10:00.000Z', {
    firstNetExternal: false,
    neuroGovExternal: true,
  });

  assert.equal(conns.length, 2);
  const firstNet = conns.find((c) => c.id === 'firstnet-band14');
  const neuroGov = conns.find((c) => c.id === 'neurogov-comms');

  assert.equal(firstNet?.status, 'connected');
  assert.equal(firstNet?.primaryLine, '512-568-4013');
  assert.equal(firstNet?.externalGatewayConfigured, false);
  assert.equal(firstNet?.boundCertificatesCount, 86);
  assert.equal(neuroGov?.status, 'connected');
  assert.equal(neuroGov?.secondaryLine, '512-527-4086');
  assert.equal(neuroGov?.externalGatewayConfigured, true);
  assert.equal(neuroGov?.boundCertificatesCount, 86);

  // Stale localStorage snapshot (with legacy 12 count) upgrades cleanly to 86 while keeping packet stats
  const stale = conns.map((c) => ({ ...c, boundCertificatesCount: 12, packetsSent: 4 }));
  const upgraded = normalizeSavedGovCommsConnections(stale);
  assert.equal(upgraded[0].boundCertificatesCount, 86);
  assert.equal(upgraded[0].packetsSent, 4);
  assert.equal(upgraded[1].boundCertificatesCount, 86);
});

test('applyConnectionToggle, applyFirstNetPriority, and applyNeuroGovTier update target links cleanly', () => {
  let conns = createInitialGovCommsState('2026-12-18T03:10:00.000Z');
  conns = applyConnectionToggle(conns, 'firstnet-band14', false, '2026-12-18T03:11:00.000Z');
  assert.equal(conns[0].status, 'disconnected');
  assert.equal(conns[1].status, 'connected');

  conns = applyFirstNetPriority(conns, 'disaster-response', '2026-12-18T03:12:00.000Z');
  assert.match(conns[0].qosProfile, /QCI-66/);

  conns = applyNeuroGovTier(conns, 'ein-audit', '2026-12-18T03:12:30.000Z');
  assert.match(conns[1].qosProfile, /CP575E/);
});

test('filterGovCommsPackets and computeGovCommsSummary calculate accurate packet metrics', () => {
  const conns = createInitialGovCommsState('2026-12-18T03:10:00.000Z');
  const packets: GovCommsPacketRecord[] = [
    {
      id: 'pkt-1',
      sequenceNumber: 1,
      networkId: 'firstnet-band14',
      networkName: 'FirstNet Communications',
      targetScope: 'dual-mesh',
      priorityLevel: 'EMERGENCY_PREEMPT',
      phoneLine: '512-568-4013',
      payload: 'Band 14 emergency responder sync active',
      qosTag: 'QCI-65 MCPTT',
      latencyMs: 17,
      acknowledged: true,
      boundCertificatesCount: 86,
      certifiedProfileSummary: '86 Total Certs Bound',
      aes256Sha256: 'abc12345',
      signalProtocol: 'Signal X3DH',
      signalSha256: 'sig999',
      externalRelayStatus: 'internal-core',
      timestamp: '2026-12-18T03:12:00.000Z',
    },
    {
      id: 'pkt-2',
      sequenceNumber: 2,
      networkId: 'neurogov-comms',
      networkName: 'NeuroGovComms',
      targetScope: 'neurogov-comms',
      priorityLevel: 'PRIORITY_GOV',
      phoneLine: '512-568-4013',
      payload: 'EIN 43-3387304 executive audit beacon',
      qosTag: 'NIST SP 800-53',
      latencyMs: 14,
      acknowledged: true,
      boundCertificatesCount: 86,
      certifiedProfileSummary: '86 Total Certs Bound',
      aes256Sha256: 'def67890',
      signalProtocol: 'Signal X3DH',
      signalSha256: 'sig888',
      externalRelayStatus: 'internal-core',
      timestamp: '2026-12-18T03:12:05.000Z',
    },
  ];

  const filtered = filterGovCommsPackets(packets, {
    networkFilter: 'neurogov-comms',
    searchQuery: 'audit',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'pkt-2');

  const summary = computeGovCommsSummary(conns, packets);
  assert.equal(summary.connectedCount, 2);
  assert.equal(summary.totalPackets, 2);
  assert.equal(summary.ackedPackets, 2);
  assert.equal(summary.avgLatencyMs, 16);
});
