import { FORTRESS_PHONE_DISPLAY } from './voiceOverride.ts';
import {
  buildBoundCertificateMatrix,
  type BoundCertificateRecord,
} from './certifiedLineIntegration.ts';

export const SECONDARY_GOV_LINE_DISPLAY = '512-527-4086';

export const GOV_COMMS_CONNECTIONS_KEY = 'apex_firstnet_neurogov_connections';
export const GOV_COMMS_PACKETS_KEY = 'apex_firstnet_neurogov_packets';
export const GOV_COMMS_UPDATED_EVENT = 'apex-firstnet-neurogov-updated';

export type GovCommsNetworkId = 'firstnet-band14' | 'neurogov-comms';
export type GovCommsStatus = 'connected' | 'disconnected' | 'standby-locked';
export type FirstNetPriorityProfile =
  | 'mcptt-preemption'
  | 'disaster-response'
  | 'standard-patrol';
export type NeuroGovTier = 'sovereign-omega' | 'ein-audit' | 'cognitive-telemetry';

export interface GovCommsConnectionState {
  id: GovCommsNetworkId;
  name: string;
  shortCode: string;
  networkSpec: string;
  status: GovCommsStatus;
  primaryLine: string;
  secondaryLine?: string;
  frequencyBand: string;
  qosProfile: string;
  firstNetPriority?: FirstNetPriorityProfile;
  neuroGovTier?: NeuroGovTier;
  encryptionSuite: string;
  signalChannelId: string;
  signalEpoch: number;
  latencyMs: number;
  jitterMs: number;
  signalDbm: number;
  packetsSent: number;
  packetsAcked: number;
  externalGatewayConfigured: boolean;
  rfSyncedMhz?: number;
  vpnExitCode?: string;
  boundCertificatesCount: number;
  communicationsCertCount: number;
  csAndCodingCertCount: number;
  icsAndAiCertCount: number;
  safetyAndSecurityCertCount: number;
  legalAndOpsCertCount: number;
  certificateDigestSha256?: string;
  lastHeartbeatAt: string;
  updatedAt: string;
}

export type GovCommsBindingGroup =
  | 'communications'
  | 'cs-coding'
  | 'ics-ai'
  | 'safety-security'
  | 'legal-operations';

export interface GovCommsBoundCertificate extends BoundCertificateRecord {
  bindingGroup: GovCommsBindingGroup;
  boundNetworks: readonly GovCommsNetworkId[];
}

export interface GovCommsCertificateBundle {
  certificates: GovCommsBoundCertificate[];
  totalCount: number;
  cypherWorxCount: number;
  edovoCount: number;
  communicationsCount: number;
  computerScienceCount: number;
  codingProgrammingCount: number;
  icsAndAiCount: number;
  safetyAndSecurityCount: number;
  legalAndOpsCount: number;
  totalCeus: number;
  totalClockHours: number;
  manifestSummary: string;
}

export interface GovCommsPacketRecord {
  id: string;
  sequenceNumber: number;
  networkId: GovCommsNetworkId;
  networkName: string;
  targetScope: GovCommsNetworkId | 'dual-mesh';
  priorityLevel: 'EMERGENCY_PREEMPT' | 'PRIORITY_GOV' | 'STANDARD';
  phoneLine: string;
  payload: string;
  qosTag: string;
  latencyMs: number;
  acknowledged: boolean;
  boundCertificatesCount: number;
  certifiedProfileSummary: string;
  aes256Sha256: string;
  signalProtocol: string;
  signalSha256: string;
  externalRelayStatus: 'internal-core' | 'external-delivered' | 'external-failed';
  timestamp: string;
}

function classifyGovCommsBindingGroup(cert: BoundCertificateRecord): GovCommsBindingGroup {
  if (cert.category === 'communications') return 'communications';
  if (cert.category === 'computer-science' || cert.category === 'python') return 'cs-coding';
  if (cert.category === 'ics' || cert.category === 'artificial-intelligence') return 'ics-ai';
  if (cert.category === 'safety-osha' || cert.category === 'security-hipaa') {
    return 'safety-security';
  }
  return 'legal-operations';
}

export function buildGovCommsBoundCertificates(
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): GovCommsCertificateBundle {
  const matrix = buildBoundCertificateMatrix(phoneLine);

  let cypherWorxCount = 0;
  let edovoCount = 0;
  let communicationsCount = 0;
  let computerScienceCount = 0;
  let codingProgrammingCount = 0;
  let icsAndAiCount = 0;
  let safetyAndSecurityCount = 0;
  let legalAndOpsCount = 0;
  let totalCeus = 0;
  let totalClockHours = 0;

  const certificates: GovCommsBoundCertificate[] = matrix.map((cert) => {
    const bindingGroup = classifyGovCommsBindingGroup(cert);
    const lowerTitle = cert.title.toLowerCase();

    if (cert.source === 'CypherWorx') cypherWorxCount += 1;
    if (cert.source === 'Edovo') edovoCount += 1;
    if (typeof cert.ceu === 'number') totalCeus += cert.ceu;
    if (typeof cert.clockHours === 'number') totalClockHours += cert.clockHours;

    if (bindingGroup === 'communications') {
      communicationsCount += 1;
    } else if (bindingGroup === 'cs-coding') {
      if (cert.category === 'python' || lowerTitle.includes('programming')) {
        codingProgrammingCount += 1;
      } else {
        computerScienceCount += 1;
      }
    } else if (bindingGroup === 'ics-ai') {
      icsAndAiCount += 1;
    } else if (bindingGroup === 'safety-security') {
      safetyAndSecurityCount += 1;
    } else {
      legalAndOpsCount += 1;
    }

    return {
      ...cert,
      bindingGroup,
      boundNetworks: ['firstnet-band14', 'neurogov-comms'],
    };
  });

  const csAndCodingCount = computerScienceCount + codingProgrammingCount;

  return {
    certificates,
    totalCount: certificates.length,
    cypherWorxCount,
    edovoCount,
    communicationsCount,
    computerScienceCount,
    codingProgrammingCount,
    icsAndAiCount,
    safetyAndSecurityCount,
    legalAndOpsCount,
    totalCeus: Number(totalCeus.toFixed(2)),
    totalClockHours: Number(totalClockHours.toFixed(2)),
    manifestSummary: `${certificates.length} Total Certs Bound (${communicationsCount} Comms · ${csAndCodingCount} CS/Coding · ${icsAndAiCount} ICS/AI · ${safetyAndSecurityCount} Safety/Security · ${legalAndOpsCount} Legal/Ops)`,
  };
}

export function createInitialGovCommsState(
  nowIso: string = new Date().toISOString(),
  externalFlags: { firstNetExternal?: boolean; neuroGovExternal?: boolean } = {}
): GovCommsConnectionState[] {
  const certBundle = buildGovCommsBoundCertificates(FORTRESS_PHONE_DISPLAY);
  const csAndCodingCount = certBundle.computerScienceCount + certBundle.codingProgrammingCount;

  return [
    {
      id: 'firstnet-band14',
      name: 'FirstNet Communications',
      shortCode: 'FN-B14',
      networkSpec: 'AT&T FirstNet Band 14 (700 MHz LTE/5G NR) Public Safety Core',
      status: 'connected',
      primaryLine: FORTRESS_PHONE_DISPLAY,
      frequencyBand: '758–798 MHz (Band 14)',
      qosProfile: 'QCI-65 MCPTT · Ruthless Preemption',
      firstNetPriority: 'mcptt-preemption',
      encryptionSuite: 'AES-256-GCM + Signal X3DH + ML-KEM-1024',
      signalChannelId: 'firstnet-band14-5125684013',
      signalEpoch: 1,
      latencyMs: 18,
      jitterMs: 2.4,
      signalDbm: -64,
      packetsSent: 0,
      packetsAcked: 0,
      externalGatewayConfigured: Boolean(externalFlags.firstNetExternal),
      rfSyncedMhz: 700.0,
      vpnExitCode: 'US-FIRSTNET',
      boundCertificatesCount: certBundle.totalCount,
      communicationsCertCount: certBundle.communicationsCount,
      csAndCodingCertCount: csAndCodingCount,
      icsAndAiCertCount: certBundle.icsAndAiCount,
      safetyAndSecurityCertCount: certBundle.safetyAndSecurityCount,
      legalAndOpsCertCount: certBundle.legalAndOpsCount,
      lastHeartbeatAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'neurogov-comms',
      name: 'NeuroGovComms',
      shortCode: 'NGC-43',
      networkSpec: 'JON BRAMMER ENTERPRISE GOVERNMENT (EIN 43-3387304) Sovereign Cognitive Mesh',
      status: 'connected',
      primaryLine: FORTRESS_PHONE_DISPLAY,
      secondaryLine: SECONDARY_GOV_LINE_DISPLAY,
      frequencyBand: 'Sovereign Fiber + Dual-Line Encrypted Mesh',
      qosProfile: 'NIST SP 800-53 · Sovereign Executive Relay',
      neuroGovTier: 'sovereign-omega',
      encryptionSuite: 'AES-256-GCM + Signal X3DH + Ed25519',
      signalChannelId: 'neurogov-comms-433387304',
      signalEpoch: 1,
      latencyMs: 14,
      jitterMs: 1.6,
      signalDbm: -58,
      packetsSent: 0,
      packetsAcked: 0,
      externalGatewayConfigured: Boolean(externalFlags.neuroGovExternal),
      vpnExitCode: 'GOV-TX',
      boundCertificatesCount: certBundle.totalCount,
      communicationsCertCount: certBundle.communicationsCount,
      csAndCodingCertCount: csAndCodingCount,
      icsAndAiCertCount: certBundle.icsAndAiCount,
      safetyAndSecurityCertCount: certBundle.safetyAndSecurityCount,
      legalAndOpsCertCount: certBundle.legalAndOpsCount,
      lastHeartbeatAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function normalizeSavedGovCommsConnections(
  saved: unknown
): GovCommsConnectionState[] {
  const defaults = createInitialGovCommsState();
  if (!Array.isArray(saved) || saved.length !== 2) {
    return defaults;
  }
  return defaults.map((defConn) => {
    const match = saved.find(
      (item): item is Partial<GovCommsConnectionState> =>
        Boolean(item && typeof item === 'object' && item.id === defConn.id)
    );
    if (!match) return defConn;
    return {
      ...defConn,
      ...match,
      boundCertificatesCount: defConn.boundCertificatesCount,
      communicationsCertCount: defConn.communicationsCertCount,
      csAndCodingCertCount: defConn.csAndCodingCertCount,
      icsAndAiCertCount: defConn.icsAndAiCertCount,
      safetyAndSecurityCertCount: defConn.safetyAndSecurityCertCount,
      legalAndOpsCertCount: defConn.legalAndOpsCertCount,
    };
  });
}

export function getFirstNetQosLabel(profile: FirstNetPriorityProfile): string {
  switch (profile) {
    case 'mcptt-preemption':
      return 'QCI-65 MCPTT · Ruthless Preemption';
    case 'disaster-response':
      return 'QCI-66 Public Safety Emergency Incident';
    case 'standard-patrol':
      return 'QCI-69 Tactical Responder Standby';
  }
}

export function getNeuroGovQosLabel(tier: NeuroGovTier): string {
  switch (tier) {
    case 'sovereign-omega':
      return 'NIST SP 800-53 · Sovereign Executive Relay';
    case 'ein-audit':
      return 'IRS CP575E · Legal & Enterprise Audit Channel';
    case 'cognitive-telemetry':
      return 'Neuro-Telemetry Adaptive AI Sync';
  }
}

export function applyConnectionToggle(
  connections: readonly GovCommsConnectionState[],
  networkId: GovCommsNetworkId,
  connect: boolean,
  nowIso: string = new Date().toISOString()
): GovCommsConnectionState[] {
  return connections.map((conn) => {
    if (conn.id !== networkId) return conn;
    return {
      ...conn,
      status: connect ? 'connected' : 'disconnected',
      lastHeartbeatAt: nowIso,
      updatedAt: nowIso,
    };
  });
}

export function applyFirstNetPriority(
  connections: readonly GovCommsConnectionState[],
  priority: FirstNetPriorityProfile,
  nowIso: string = new Date().toISOString()
): GovCommsConnectionState[] {
  return connections.map((conn) => {
    if (conn.id !== 'firstnet-band14') return conn;
    return {
      ...conn,
      firstNetPriority: priority,
      qosProfile: getFirstNetQosLabel(priority),
      latencyMs: priority === 'mcptt-preemption' ? 16 : priority === 'disaster-response' ? 19 : 24,
      updatedAt: nowIso,
    };
  });
}

export function applyNeuroGovTier(
  connections: readonly GovCommsConnectionState[],
  tier: NeuroGovTier,
  nowIso: string = new Date().toISOString()
): GovCommsConnectionState[] {
  return connections.map((conn) => {
    if (conn.id !== 'neurogov-comms') return conn;
    return {
      ...conn,
      neuroGovTier: tier,
      qosProfile: getNeuroGovQosLabel(tier),
      updatedAt: nowIso,
    };
  });
}

export function filterGovCommsPackets(
  packets: readonly GovCommsPacketRecord[],
  filter: {
    networkFilter: 'all' | GovCommsNetworkId;
    searchQuery: string;
  }
): GovCommsPacketRecord[] {
  const query = filter.searchQuery.trim().toLowerCase();
  return packets.filter((pkt) => {
    if (filter.networkFilter !== 'all' && pkt.networkId !== filter.networkFilter) {
      return false;
    }
    if (!query) return true;
    return (
      pkt.payload.toLowerCase().includes(query) ||
      pkt.networkName.toLowerCase().includes(query) ||
      pkt.qosTag.toLowerCase().includes(query) ||
      pkt.aes256Sha256.toLowerCase().includes(query)
    );
  });
}

export function computeGovCommsSummary(
  connections: readonly GovCommsConnectionState[],
  packets: readonly GovCommsPacketRecord[]
) {
  const connectedCount = connections.filter((c) => c.status === 'connected').length;
  const totalPackets = packets.length;
  const ackedPackets = packets.filter((p) => p.acknowledged).length;
  const avgLatencyMs =
    connections.length > 0
      ? Math.round(
          connections.reduce((sum, item) => sum + item.latencyMs, 0) / connections.length
        )
      : 0;
  return {
    connectedCount,
    totalConnections: connections.length,
    totalPackets,
    ackedPackets,
    avgLatencyMs,
  };
}
