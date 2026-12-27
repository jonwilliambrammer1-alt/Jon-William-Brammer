import crypto from 'crypto';
import {
  applyConnectionToggle,
  applyFirstNetPriority,
  applyNeuroGovTier,
  buildGovCommsBoundCertificates,
  createInitialGovCommsState,
  type FirstNetPriorityProfile,
  type GovCommsCertificateBundle,
  type GovCommsConnectionState,
  type GovCommsNetworkId,
  type GovCommsPacketRecord,
  type NeuroGovTier,
} from './govCommsNetwork.ts';
import { initOrRotateSignalSession, sealWithSignalProtocol } from './signalServerCrypto.ts';
import { getOrInitServerRfState } from './rfTransponderServer.ts';
import { getOrSyncServerVpnTunnel } from './fortressVpnServer.ts';

interface GovCommsServerStore {
  connections: GovCommsConnectionState[];
  packets: GovCommsPacketRecord[];
  sequenceCounter: number;
}

const serverStore: GovCommsServerStore = {
  connections: [],
  packets: [],
  sequenceCounter: 0,
};

function readValidatedHttpsEnvUrl(envName: string): string | null {
  const raw = process.env[envName]?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getBoundCertificateManifest(): {
  bundle: GovCommsCertificateBundle;
  digestSha256: string;
} {
  const bundle = buildGovCommsBoundCertificates();
  const digestSha256 = crypto
    .createHash('sha256')
    .update(
      JSON.stringify(
        bundle.certificates.map((c) => ({
          id: c.id,
          title: c.title,
          category: c.category,
          issuedDate: c.issuedDate,
          boundPhoneLine: c.boundPhoneLine,
        }))
      ),
      'utf8'
    )
    .digest('hex');
  return { bundle, digestSha256 };
}

export function getOrInitServerGovCommsState(): {
  connections: GovCommsConnectionState[];
  packets: GovCommsPacketRecord[];
  externalRelays: { firstNetConfigured: boolean; neuroGovConfigured: boolean };
  certificateBundle: GovCommsCertificateBundle;
  certificateDigestSha256: string;
} {
  const firstNetExternal = Boolean(readValidatedHttpsEnvUrl('FIRSTNET_GATEWAY_URL'));
  const neuroGovExternal = Boolean(readValidatedHttpsEnvUrl('NEUROGOV_COMMS_URL'));
  const { bundle, digestSha256 } = getBoundCertificateManifest();

  if (serverStore.connections.length === 0) {
    serverStore.connections = createInitialGovCommsState(new Date().toISOString(), {
      firstNetExternal,
      neuroGovExternal,
    }).map((c) => ({ ...c, certificateDigestSha256: digestSha256 }));
  } else {
    serverStore.connections = serverStore.connections.map((c) => ({
      ...c,
      externalGatewayConfigured:
        c.id === 'firstnet-band14' ? firstNetExternal : neuroGovExternal,
      boundCertificatesCount: bundle.totalCount,
      communicationsCertCount: bundle.communicationsCount,
      csAndCodingCertCount: bundle.computerScienceCount + bundle.codingProgrammingCount,
      icsAndAiCertCount: bundle.icsAndAiCount,
      safetyAndSecurityCertCount: bundle.safetyAndSecurityCount,
      legalAndOpsCertCount: bundle.legalAndOpsCount,
      certificateDigestSha256: digestSha256,
    }));
  }

  return {
    connections: serverStore.connections,
    packets: serverStore.packets,
    externalRelays: {
      firstNetConfigured: firstNetExternal,
      neuroGovConfigured: neuroGovExternal,
    },
    certificateBundle: bundle,
    certificateDigestSha256: digestSha256,
  };
}

export function updateServerGovCommsLink(
  vaultKey: Buffer,
  params: {
    networkId: GovCommsNetworkId;
    connect?: boolean;
    firstNetPriority?: FirstNetPriorityProfile;
    neuroGovTier?: NeuroGovTier;
    rekey?: boolean;
  }
): GovCommsConnectionState[] {
  getOrInitServerGovCommsState();
  const nowIso = new Date().toISOString();

  if (typeof params.connect === 'boolean') {
    serverStore.connections = applyConnectionToggle(
      serverStore.connections,
      params.networkId,
      params.connect,
      nowIso
    );
  }
  if (params.firstNetPriority && params.networkId === 'firstnet-band14') {
    serverStore.connections = applyFirstNetPriority(
      serverStore.connections,
      params.firstNetPriority,
      nowIso
    );
  }
  if (params.neuroGovTier && params.networkId === 'neurogov-comms') {
    serverStore.connections = applyNeuroGovTier(
      serverStore.connections,
      params.neuroGovTier,
      nowIso
    );
  }
  if (params.rekey) {
    const target = serverStore.connections.find((c) => c.id === params.networkId);
    if (target) {
      const session = initOrRotateSignalSession(vaultKey, target.signalChannelId, {
        channelName: target.name,
        bumpEpoch: true,
      });
      serverStore.connections = serverStore.connections.map((c) =>
        c.id === params.networkId
          ? { ...c, signalEpoch: session.ratchetEpoch, updatedAt: nowIso }
          : c
      );
    }
  }

  return serverStore.connections;
}

export function syncGovCommsWithRfAndVpn(vaultKey: Buffer): {
  connections: GovCommsConnectionState[];
  rfFrequencyMhz: number;
  vpnExitCode: string;
} {
  getOrInitServerGovCommsState();
  const rf = getOrInitServerRfState(vaultKey, '512-568-4013');
  const vpn = getOrSyncServerVpnTunnel(vaultKey, '512-568-4013');
  const nowIso = new Date().toISOString();

  serverStore.connections = serverStore.connections.map((conn) => ({
    ...conn,
    rfSyncedMhz: conn.id === 'firstnet-band14' ? rf.config.frequencyMhz : conn.rfSyncedMhz,
    vpnExitCode: vpn.state.gateway.countryCode,
    lastHeartbeatAt: nowIso,
    updatedAt: nowIso,
  }));

  return {
    connections: serverStore.connections,
    rfFrequencyMhz: rf.config.frequencyMhz,
    vpnExitCode: vpn.state.gateway.countryCode,
  };
}

export async function dispatchGovCommsPacket(
  vaultKey: Buffer,
  params: {
    targetScope: GovCommsNetworkId | 'dual-mesh';
    payload: string;
    priorityLevel: 'EMERGENCY_PREEMPT' | 'PRIORITY_GOV' | 'STANDARD';
  }
): Promise<{
  connections: GovCommsConnectionState[];
  dispatched: GovCommsPacketRecord[];
}> {
  getOrInitServerGovCommsState();
  const targets: GovCommsConnectionState[] =
    params.targetScope === 'dual-mesh'
      ? serverStore.connections
      : serverStore.connections.filter((c) => c.id === params.targetScope);

  const activeTargets = targets.filter((c) => c.status === 'connected');
  if (activeTargets.length === 0) {
    throw new Error('Target FirstNet / NeuroGovComms link is disconnected or in standby lock.');
  }

  const { bundle, digestSha256 } = getBoundCertificateManifest();
  const dispatched: GovCommsPacketRecord[] = [];
  const nowIso = new Date().toISOString();

  for (const conn of activeTargets) {
    serverStore.sequenceCounter += 1;
    const seq = serverStore.sequenceCounter;
    const payloadWithCertAttestation = `${params.payload}\n[CERTIFIED ATTESTATION: ${bundle.manifestSummary} | SHA256:${digestSha256.slice(0, 12)}]`;
    const aesSha256 = crypto
      .createHash('sha256')
      .update(payloadWithCertAttestation, 'utf8')
      .digest('hex');

    const signalWrapped = sealWithSignalProtocol(vaultKey, {
      channelId: conn.signalChannelId,
      channelName: conn.name,
      plaintext: payloadWithCertAttestation,
    });

    let externalRelayStatus: GovCommsPacketRecord['externalRelayStatus'] = 'internal-core';
    const externalUrl =
      conn.id === 'firstnet-band14'
        ? readValidatedHttpsEnvUrl('FIRSTNET_GATEWAY_URL')
        : readValidatedHttpsEnvUrl('NEUROGOV_COMMS_URL');

    if (externalUrl) {
      try {
        const res = await fetch(externalUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            networkId: conn.id,
            phoneLine: conn.primaryLine,
            priorityLevel: params.priorityLevel,
            certifiedProfileSummary: bundle.manifestSummary,
            certificateDigestSha256: digestSha256,
            envelope: signalWrapped.envelope,
          }),
          signal: AbortSignal.timeout(8000),
        });
        externalRelayStatus = res.ok ? 'external-delivered' : 'external-failed';
      } catch {
        externalRelayStatus = 'external-failed';
      }
    }

    const pkt: GovCommsPacketRecord = {
      id: `GPKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      sequenceNumber: seq,
      networkId: conn.id,
      networkName: conn.name,
      targetScope: params.targetScope,
      priorityLevel: params.priorityLevel,
      phoneLine: conn.primaryLine,
      payload: params.payload,
      qosTag: conn.qosProfile,
      latencyMs: conn.latencyMs,
      acknowledged: externalRelayStatus !== 'external-failed',
      boundCertificatesCount: bundle.totalCount,
      certifiedProfileSummary: bundle.manifestSummary,
      aes256Sha256: aesSha256,
      signalProtocol: signalWrapped.envelope.protocol,
      signalSha256: signalWrapped.envelope.sha256,
      externalRelayStatus,
      timestamp: nowIso,
    };
    dispatched.push(pkt);
  }

  serverStore.packets = [...dispatched, ...serverStore.packets].slice(0, 100);
  serverStore.connections = serverStore.connections.map((conn) => {
    const sentForThis = dispatched.filter((d) => d.networkId === conn.id);
    if (sentForThis.length === 0) return conn;
    return {
      ...conn,
      packetsSent: conn.packetsSent + sentForThis.length,
      packetsAcked:
        conn.packetsAcked + sentForThis.filter((s) => s.acknowledged).length,
      lastHeartbeatAt: nowIso,
      updatedAt: nowIso,
    };
  });

  return {
    connections: serverStore.connections,
    dispatched,
  };
}

export function flushAndZeroizeGovComms(): { purgedPackets: number } {
  const purgedPackets = serverStore.packets.length;
  const firstNetExternal = Boolean(readValidatedHttpsEnvUrl('FIRSTNET_GATEWAY_URL'));
  const neuroGovExternal = Boolean(readValidatedHttpsEnvUrl('NEUROGOV_COMMS_URL'));
  const nowIso = new Date().toISOString();

  serverStore.packets = [];
  serverStore.sequenceCounter = 0;
  serverStore.connections = createInitialGovCommsState(nowIso, {
    firstNetExternal,
    neuroGovExternal,
  }).map((c) => ({
    ...c,
    status: 'standby-locked',
  }));

  return { purgedPackets };
}
