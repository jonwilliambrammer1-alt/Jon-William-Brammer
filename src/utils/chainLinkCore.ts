import { CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments.ts';
import { FORTRESS_PHONE_DISPLAY, formatFortressLine, normalizePhoneNumber } from './voiceOverride.ts';
import {
  SECONDARY_GOV_LINE_DISPLAY,
  buildGovCommsBoundCertificates,
} from './govCommsNetwork.ts';
import {
  classifyCertificateDomain,
  getCategoryDisplayLabel,
  type CertificateDomainCategory,
} from './certifiedLineIntegration.ts';

export const CHAIN_LINK_STATE_STORAGE_KEY = 'apex_chain_link_5125684013_state';
export const CHAIN_LINK_LOGS_STORAGE_KEY = 'apex_chain_link_5125684013_logs';
export const CHAIN_LINK_UPDATED_EVENT = 'apex-chain-link-5125684013-updated';

export type ChainLockStatus =
  | 'locked-activated'
  | 'unlocked-standby'
  | 'shutdown-locked';

export type ChainNodeId =
  | 'commander-identity'
  | 'certifications-matrix'
  | 'training-portfolio'
  | 'fortress-vpn'
  | 'rf-transponder'
  | 'signal-quantum'
  | 'master-override'
  | 'firstnet-band14'
  | 'neurogov-comms'
  | 'unified-ai'
  | 'gemini-helium-core'
  | 'ein-43-3387403-compliance'
  | 'build-vault-lock'
  | 'cricket-carrier-core';

export interface ChainLinkNode {
  index: number;
  id: ChainNodeId;
  name: string;
  subsystemGroup: 'identity' | 'crypto-network' | 'gov-safety' | 'carrier-reinforcement';
  anchorLine: string;
  status: 'linked-locked' | 'linked-standby' | 'locked-off';
  summary: string;
  endpointOrProtocol: string;
  prevHashSha256: string;
  linkHashSha256: string;
  updatedAt: string;
}

export interface LockedCredentialEntry {
  index: number;
  id: string;
  title: string;
  source: 'CypherWorx' | 'Edovo';
  recordType: 'Certificate' | 'Training';
  completionStatus: string;
  category: CertificateDomainCategory;
  categoryLabel: string;
  issuedOrAccessedDate: string;
  boundPhoneLine: string;
  boundPhoneDigits: string;
  ceu?: number;
  clockHours?: number;
  lockedToChain: boolean;
  chainLinkHash: string;
}

export interface CricketServerNode {
  id: string;
  name: string;
  region: string;
  host: string;
  carrierStack: string;
  bands: string;
  status: 'reinforced-online' | 'standby' | 'shutdown-locked';
  registrationToken: string;
  rttMs: number;
  packetsReinforced: number;
  externalWebhookConfigured: boolean;
  lastReinforcedAt: string;
}

export interface ChainLinkReinforcementLog {
  id: string;
  sequenceNumber: number;
  targetServerId: string;
  targetServerName: string;
  anchorPhoneLine: string;
  directive: string;
  chainRootSha256: string;
  signalSha256: string;
  hmacSha512Prefix: string;
  deliveryMode: 'internal-ims-core' | 'external-webhook-delivered' | 'external-webhook-fallback';
  latencyMs: number;
  acknowledged: boolean;
  timestamp: string;
}

export interface MasterChainLinkSnapshot {
  chainId: string;
  anchorPhoneLine: string;
  anchorPhoneDigits: string;
  secondaryPhoneLine: string;
  ein: string;
  commander: string;
  carrier: string;
  lockStatus: ChainLockStatus;
  lockedToLine: boolean;
  activated: boolean;
  activationEpoch: number;
  totalLinkedNodes: number;
  totalCricketServers: number;
  boundCertificatesCount: number;
  totalTrainingAndCertsCount: number;
  passedCertificatesCount: number;
  trainingPortfolioCount: number;
  credentialsManifestSha256: string;
  buildLocked: boolean;
  buildLockId: string;
  buildLockSha256: string;
  buildLockedKeysCount: number;
  buildLockedAt: string | null;
  masterChainRootSha256: string;
  hmacSha512SealPrefix: string;
  signalChannelId: string;
  signalEpoch: number;
  quantumKeyId: string;
  vpnExitCode: string;
  rfFrequencyMhz: number;
  liveAiEnginesCount: number;
  geminiHeliumModel: 'gemini-helium';
  geminiHeliumLocked: boolean;
  geminiHeliumAccessCount: number;
  complianceEin: '43-3387403';
  complianceEinDigits: '433387403';
  complianceEinLocked: boolean;
  complianceEinBracketCount: number;
  complianceEinCoveredCredentials: number;
  nodes: ChainLinkNode[];
  cricketServers: CricketServerNode[];
  activatedAt: string | null;
  updatedAt: string;
}

export function buildAllLockedCertificatesAndTraining(
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): {
  items: LockedCredentialEntry[];
  totalCount: number;
  passedCertificatesCount: number;
  trainingOnlyCount: number;
  cypherWorxTotal: number;
  edovoTotal: number;
  totalCeus: number;
  totalClockHours: number;
} {
  const cleanLine = formatFortressLine(phoneLine || FORTRESS_PHONE_DISPLAY);
  const digits = normalizePhoneNumber(cleanLine) || '5125684013';
  const items: LockedCredentialEntry[] = [];

  let passedCertificatesCount = 0;
  let trainingOnlyCount = 0;
  let cypherWorxTotal = 0;
  let edovoTotal = 0;
  let totalCeus = 0;
  let totalClockHours = 0;

  CYPHERWORX_COURSES.forEach((course, idx) => {
    cypherWorxTotal += 1;
    const isCert = course.status === 'Passed' && course.certGiven !== 'No';
    if (isCert) {
      passedCertificatesCount += 1;
    } else {
      trainingOnlyCount += 1;
    }
    if (typeof course.ceu === 'number') totalCeus += course.ceu;
    if (typeof course.clockHours === 'number') totalClockHours += course.clockHours;

    const category = classifyCertificateDomain(course.title);
    items.push({
      index: items.length + 1,
      id: `cw-locked-${idx + 1}`,
      title: course.title,
      source: 'CypherWorx',
      recordType: isCert ? 'Certificate' : 'Training',
      completionStatus: `${course.status}${course.score !== '-' ? ` (${course.score}%)` : ''}`,
      category,
      categoryLabel: getCategoryDisplayLabel(category),
      issuedOrAccessedDate: isCert ? course.certGiven : course.lastAccess !== '-' ? course.lastAccess : 'Enrolled',
      boundPhoneLine: cleanLine,
      boundPhoneDigits: digits,
      ceu: course.ceu,
      clockHours: course.clockHours,
      lockedToChain: true,
      chainLinkHash: `PENDING-${digits}-${idx + 1}`,
    });
  });

  EDOVO_CERTIFICATES.forEach((cert, idx) => {
    edovoTotal += 1;
    const isCert = cert.status === 'Passed';
    if (isCert) {
      passedCertificatesCount += 1;
    } else {
      trainingOnlyCount += 1;
    }

    const category = classifyCertificateDomain(cert.title);
    items.push({
      index: items.length + 1,
      id: `ed-locked-${idx + 1}`,
      title: cert.title,
      source: 'Edovo',
      recordType: isCert ? 'Certificate' : 'Training',
      completionStatus: cert.score,
      category,
      categoryLabel: getCategoryDisplayLabel(category),
      issuedOrAccessedDate: cert.date,
      boundPhoneLine: cleanLine,
      boundPhoneDigits: digits,
      lockedToChain: true,
      chainLinkHash: `PENDING-${digits}-ED-${idx + 1}`,
    });
  });

  return {
    items,
    totalCount: items.length,
    passedCertificatesCount,
    trainingOnlyCount,
    cypherWorxTotal,
    edovoTotal,
    totalCeus: Number(totalCeus.toFixed(2)),
    totalClockHours: Number(totalClockHours.toFixed(2)),
  };
}

export function filterLockedCredentials(
  items: readonly LockedCredentialEntry[],
  options: {
    kindFilter?: 'all' | 'Certificate' | 'Training';
    sourceFilter?: 'all' | 'CypherWorx' | 'Edovo';
    searchQuery?: string;
  } = {}
): LockedCredentialEntry[] {
  const { kindFilter = 'all', sourceFilter = 'all', searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (kindFilter !== 'all' && item.recordType !== kindFilter) return false;
    if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
    if (!q) return true;
    return [
      item.title,
      item.source,
      item.recordType,
      item.categoryLabel,
      item.completionStatus,
      item.boundPhoneLine,
      item.boundPhoneDigits,
      item.chainLinkHash,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function buildCricketServerRegistry(
  nowIso: string = new Date().toISOString(),
  options: {
    status?: CricketServerNode['status'];
    externalWebhookConfigured?: boolean;
    prevServers?: readonly CricketServerNode[];
  } = {}
): CricketServerNode[] {
  const status = options.status ?? 'standby';
  const externalWebhook = Boolean(options.externalWebhookConfigured);
  const prevMap = new Map((options.prevServers || []).map((s) => [s.id, s]));

  const specs: Array<{
    id: string;
    name: string;
    region: string;
    host: string;
    carrierStack: string;
    bands: string;
    rttMs: number;
  }> = [
    {
      id: 'cricket-aus-tx-ims',
      name: 'Cricket Austin TX Edge IMS Core',
      region: 'Austin, TX (Central Texas)',
      host: 'ims.tx-aus.cricketwireless.net',
      carrierStack: 'AT&T Mobility / Cricket VoLTE SIP-TLS + AKA-v2',
      bands: 'LTE B2 / B4 / B12 / B14 / 5G NR n77',
      rttMs: 14,
    },
    {
      id: 'cricket-dal-volte-smsc',
      name: 'Cricket Dallas Regional VoLTE & SMSC Relay',
      region: 'Dallas-Fort Worth, TX',
      host: 'volte-smsc.dal.cricketwireless.net',
      carrierStack: 'SIP/IMS Diameter HSS + SMPP v5.0 AES-256 Tunnel',
      bands: 'LTE B5 / B30 / B66 / 5G NR n5',
      rttMs: 19,
    },
    {
      id: 'cricket-us-failover-5g',
      name: 'Cricket National 5G NR & FirstNet Failover Gateway',
      region: 'US Sovereign Multi-Region Mesh',
      host: 'nr5g-core.us.cricketwireless.net',
      carrierStack: '5G Standalone Core + X3DH Overlay + FirstNet Band 14 Peering',
      bands: 'Band 14 (700 MHz) + 5G NR SA/NSA + RF 700 MHz Bridge',
      rttMs: 22,
    },
  ];

  return specs.map((spec) => {
    const prev = prevMap.get(spec.id);
    return {
      ...spec,
      status,
      registrationToken:
        prev?.registrationToken || `CRK-${spec.id.slice(8, 14).toUpperCase()}-5125684013`,
      packetsReinforced: prev?.packetsReinforced ?? 0,
      externalWebhookConfigured: externalWebhook,
      lastReinforcedAt: prev?.lastReinforcedAt || nowIso,
    };
  });
}

export function createInitialChainLinkSnapshot(
  nowIso: string = new Date().toISOString()
): MasterChainLinkSnapshot {
  const certBundle = buildGovCommsBoundCertificates(FORTRESS_PHONE_DISPLAY);
  const fullPortfolio = buildAllLockedCertificatesAndTraining(FORTRESS_PHONE_DISPLAY);
  const cricketServers = buildCricketServerRegistry(nowIso, { status: 'standby' });

  const nodeDefs: Array<{
    id: ChainNodeId;
    name: string;
    subsystemGroup: ChainLinkNode['subsystemGroup'];
    summary: string;
    endpointOrProtocol: string;
  }> = [
    {
      id: 'commander-identity',
      name: 'Commander Identity & EIN 43-3387304',
      subsystemGroup: 'identity',
      summary: `Jon William Brammer Sovereign Entity anchored to ${FORTRESS_PHONE_DISPLAY} (5125684013) & ${SECONDARY_GOV_LINE_DISPLAY}`,
      endpointOrProtocol: 'IRS CP575E · Dual AES-256 Fortress Lines',
    },
    {
      id: 'certifications-matrix',
      name: `All ${certBundle.totalCount} Passed Certifications`,
      subsystemGroup: 'identity',
      summary: `${certBundle.cypherWorxCount} CypherWorx + ${certBundle.edovoCount} Edovo (${certBundle.totalCeus} CEUs) locked to 5125684013`,
      endpointOrProtocol: 'SHA-256 Passed Credential Manifest',
    },
    {
      id: 'training-portfolio',
      name: `Full Training Portfolio (${fullPortfolio.totalCount} Total)`,
      subsystemGroup: 'identity',
      summary: `All ${fullPortfolio.passedCertificatesCount} Certificates + ${fullPortfolio.trainingOnlyCount} Training Courses (${fullPortfolio.cypherWorxTotal} CypherWorx + ${fullPortfolio.edovoTotal} Edovo) connected to 5125684013`,
      endpointOrProtocol: 'Chainlink + 5125684013 Credential Binding',
    },
    {
      id: 'fortress-vpn',
      name: '512-568-4013 Minute-Rotating VPN',
      subsystemGroup: 'crypto-network',
      summary: 'X25519 WireGuard + ChaCha20-Poly1305 60s autonomous exit hop',
      endpointOrProtocol: '/api/vpn/status · 60s Hop',
    },
    {
      id: 'rf-transponder',
      name: 'RF Radio Transponder & RX/TX',
      subsystemGroup: 'crypto-network',
      summary: 'Real-time 700 MHz Public Safety RX/TX transponder with DTMF & AFSK',
      endpointOrProtocol: '/api/rf/stream · 700.000 MHz',
    },
    {
      id: 'signal-quantum',
      name: 'Signal X3DH & ML-KEM-1024 Matrix',
      subsystemGroup: 'crypto-network',
      summary: 'Double Ratchet forward secrecy paired with RSA-4096 fallback vault',
      endpointOrProtocol: '/api/signal + /api/quantum-rotation',
    },
    {
      id: 'master-override',
      name: 'Voice & Biometric Master Override',
      subsystemGroup: 'gov-safety',
      summary: 'Voice phrase, fingerprint & facial liveness call/SMS intercept gate on 5125684013',
      endpointOrProtocol: '/api/master-override/execute',
    },
    {
      id: 'firstnet-band14',
      name: 'FirstNet Communications Band 14',
      subsystemGroup: 'gov-safety',
      summary: `QCI-65 MCPTT preemption uplink with all ${certBundle.totalCount} certs attested`,
      endpointOrProtocol: 'AT&T FirstNet 700 MHz Band 14',
    },
    {
      id: 'neurogov-comms',
      name: 'NeuroGovComms Cognitive Mesh',
      subsystemGroup: 'gov-safety',
      summary: 'NIST SP 800-53 sovereign telemetry relay across primary & secondary lines',
      endpointOrProtocol: 'EIN 43-3387304 Executive Mesh',
    },
    {
      id: 'unified-ai',
      name: 'Unified Multi-Developer AI Core',
      subsystemGroup: 'gov-safety',
      summary: 'Multi-developer consensus engine bound to Gemini 4 Hydrogen, Gemini Helium & specialist modules',
      endpointOrProtocol: '/api/unified-ai/synthesize',
    },
    {
      id: 'gemini-helium-core',
      name: 'Gemini Helium Full-Access Core (5125684013)',
      subsystemGroup: 'gov-safety',
      summary: 'Gemini Helium (gemini-helium) synced, chain-linked & locked into 512-568-4013 with full access to all 15 build domains',
      endpointOrProtocol: '/api/gemini-helium/* · Interactions API',
    },
    {
      id: 'ein-43-3387403-compliance',
      name: 'EIN 43-3387403 Bracket Compliance Lock',
      subsystemGroup: 'gov-safety',
      summary: 'Brackets [43], [338], and [7403] locked across all 90 certifications & training records with CP575E 43-3387304 cross-reference',
      endpointOrProtocol: '/api/ein-compliance/* · [43]-[338]-[7403]',
    },
    {
      id: 'build-vault-lock',
      name: 'Locked Build Vault (5125684013 Seal)',
      subsystemGroup: 'carrier-reinforcement',
      summary: 'Entire build state, subsystems & all 90 credentials sealed into AES-256-GCM vault archive',
      endpointOrProtocol: '/api/chain-link/lock-build · Vault Seal',
    },
    {
      id: 'cricket-carrier-core',
      name: 'Cricket Wireless Communication Servers',
      subsystemGroup: 'carrier-reinforcement',
      summary: '3 multi-region Cricket IMS/VoLTE/SMSC & 5G NR reinforcement gateways',
      endpointOrProtocol: 'SIP-TLS + SMPP v5.0 + Band 14 Peering',
    },
  ];

  const nodes: ChainLinkNode[] = nodeDefs.map((def, idx) => ({
    index: idx + 1,
    id: def.id,
    name: def.name,
    subsystemGroup: def.subsystemGroup,
    anchorLine: FORTRESS_PHONE_DISPLAY,
    status: 'linked-standby',
    summary: def.summary,
    endpointOrProtocol: def.endpointOrProtocol,
    prevHashSha256: idx === 0 ? 'GENESIS-5125684013' : `PENDING-LINK-${idx}`,
    linkHashSha256: `STANDBY-NODE-${idx + 1}`,
    updatedAt: nowIso,
  }));

  return {
    chainId: 'CHAIN-5125684013-CRICKET-01',
    anchorPhoneLine: FORTRESS_PHONE_DISPLAY,
    anchorPhoneDigits: '5125684013',
    secondaryPhoneLine: SECONDARY_GOV_LINE_DISPLAY,
    ein: '43-3387304',
    commander: 'Jon William Brammer',
    carrier: 'Cricket Wireless / AT&T Mobility IMS Core',
    lockStatus: 'unlocked-standby',
    lockedToLine: false,
    activated: false,
    activationEpoch: 0,
    totalLinkedNodes: nodes.length,
    totalCricketServers: cricketServers.length,
    boundCertificatesCount: certBundle.totalCount,
    totalTrainingAndCertsCount: fullPortfolio.totalCount,
    passedCertificatesCount: fullPortfolio.passedCertificatesCount,
    trainingPortfolioCount: fullPortfolio.trainingOnlyCount,
    credentialsManifestSha256: 'PENDING_ACTIVATION',
    buildLocked: false,
    buildLockId: 'PENDING_BUILD_LOCK',
    buildLockSha256: 'PENDING_BUILD_SEAL',
    buildLockedKeysCount: 0,
    buildLockedAt: null,
    masterChainRootSha256: 'PENDING_ACTIVATION',
    hmacSha512SealPrefix: 'PENDING',
    signalChannelId: 'cricket-ims-5125684013',
    signalEpoch: 1,
    quantumKeyId: 'QKM-CRICKET-PENDING',
    vpnExitCode: 'READY',
    rfFrequencyMhz: 700.0,
    liveAiEnginesCount: 0,
    geminiHeliumModel: 'gemini-helium',
    geminiHeliumLocked: false,
    geminiHeliumAccessCount: 15,
    complianceEin: '43-3387403',
    complianceEinDigits: '433387403',
    complianceEinLocked: false,
    complianceEinBracketCount: 3,
    complianceEinCoveredCredentials: fullPortfolio.totalCount,
    nodes,
    cricketServers,
    activatedAt: null,
    updatedAt: nowIso,
  };
}

export function filterChainNodes(
  nodes: readonly ChainLinkNode[],
  options: {
    groupFilter?: 'all' | ChainLinkNode['subsystemGroup'];
    searchQuery?: string;
  } = {}
): ChainLinkNode[] {
  const { groupFilter = 'all', searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();
  return nodes.filter((node) => {
    if (groupFilter !== 'all' && node.subsystemGroup !== groupFilter) {
      return false;
    }
    if (!q) return true;
    return (
      node.name.toLowerCase().includes(q) ||
      node.summary.toLowerCase().includes(q) ||
      node.endpointOrProtocol.toLowerCase().includes(q) ||
      node.linkHashSha256.toLowerCase().includes(q)
    );
  });
}

export function filterReinforcementLogs(
  logs: readonly ChainLinkReinforcementLog[],
  searchQuery: string
): ChainLinkReinforcementLog[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return [...logs];
  return logs.filter(
    (entry) =>
      entry.targetServerName.toLowerCase().includes(q) ||
      entry.directive.toLowerCase().includes(q) ||
      entry.chainRootSha256.toLowerCase().includes(q) ||
      entry.signalSha256.toLowerCase().includes(q)
  );
}

export function computeChainLinkMetrics(snapshot: MasterChainLinkSnapshot): {
  linkedNodesCount: number;
  lockedNodesCount: number;
  reinforcedServersCount: number;
  totalReinforcementPulses: number;
  totalCredentialsLocked: number;
  integrityComplete: boolean;
} {
  const lockedNodesCount = snapshot.nodes.filter((n) => n.status === 'linked-locked').length;
  const reinforcedServersCount = snapshot.cricketServers.filter(
    (s) => s.status === 'reinforced-online'
  ).length;
  const totalReinforcementPulses = snapshot.cricketServers.reduce(
    (sum, s) => sum + s.packetsReinforced,
    0
  );

  return {
    linkedNodesCount: snapshot.nodes.length,
    lockedNodesCount,
    reinforcedServersCount,
    totalReinforcementPulses,
    totalCredentialsLocked: snapshot.totalTrainingAndCertsCount,
    integrityComplete:
      snapshot.lockStatus === 'locked-activated' &&
      snapshot.lockedToLine &&
      snapshot.activated &&
      lockedNodesCount === snapshot.nodes.length &&
      reinforcedServersCount === snapshot.cricketServers.length,
  };
}
