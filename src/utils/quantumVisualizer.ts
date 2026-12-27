import type { MasterChainLinkSnapshot } from './chainLinkCore';

export const QUANTUM_VISUALIZER_STORAGE_KEY = 'apex_badge_quantum_visualizer_enabled';

export type VisualizerNodeStatus = 'reinforced-online' | 'standby' | 'shutdown-locked';

export interface QuantumHandshakeNode {
  id: string;
  label: string;
  shortLabel: string;
  host: string;
  region: string;
  status: VisualizerNodeStatus;
  rttMs: number;
  packetsReinforced: number;
  phaseOffset: number;
  signalStrength: number;
  registrationToken: string;
}

export interface QuantumHandshakeViewModel {
  anchorPhoneLine: string;
  anchorPhoneDigits: string;
  lockStatus: MasterChainLinkSnapshot['lockStatus'];
  quantumKeyId: string;
  signalChannelId: string;
  signalEpoch: number;
  vpnExitCode: string;
  rfFrequencyMhz: number;
  masterChainRootPrefix: string;
  hmacSha512Prefix: string;
  boundCredentialsCount: number;
  activeHandshakesCount: number;
  totalHandshakesCount: number;
  avgRttMs: number;
  securityScore: number;
  nodes: QuantumHandshakeNode[];
}

export function deriveHandshakeNodesFromChainSnapshot(
  snapshot: MasterChainLinkSnapshot
): QuantumHandshakeNode[] {
  const servers = Array.isArray(snapshot.cricketServers) ? snapshot.cricketServers : [];
  return servers.map((srv, idx) => {
    const rtt = Number.isFinite(srv.rttMs) ? Math.max(1, Math.round(srv.rttMs)) : 20;
    const clampedRttFactor = Math.max(0.45, Math.min(1, 1 - (rtt - 10) / 80));
    const signalStrength =
      srv.status === 'reinforced-online'
        ? Number((0.72 + clampedRttFactor * 0.28).toFixed(3))
        : srv.status === 'standby'
        ? 0.42
        : 0.12;

    const shortLabel = srv.id.includes('aus')
      ? 'AUS IMS'
      : srv.id.includes('dal')
      ? 'DAL VoLTE'
      : 'US 5G NR';

    return {
      id: srv.id,
      label: srv.name,
      shortLabel,
      host: srv.host,
      region: srv.region,
      status: srv.status,
      rttMs: rtt,
      packetsReinforced: Math.max(0, Math.floor(srv.packetsReinforced || 0)),
      phaseOffset: (idx * Math.PI * 2) / Math.max(1, servers.length),
      signalStrength,
      registrationToken: srv.registrationToken,
    };
  });
}

export function computeHandshakeSecurityScore(snapshot: MasterChainLinkSnapshot): number {
  const nodes = snapshot.cricketServers || [];
  const totalNodes = Math.max(1, nodes.length);
  const onlineRatio =
    nodes.filter((s) => s.status === 'reinforced-online').length / totalNodes;

  let score = 0;
  if (snapshot.lockStatus === 'locked-activated' && snapshot.lockedToLine) {
    score += 45;
  } else if (snapshot.lockStatus === 'unlocked-standby') {
    score += 18;
  }

  score += Math.round(onlineRatio * 35);

  if (snapshot.quantumKeyId && !snapshot.quantumKeyId.includes('PENDING')) {
    score += 10;
  }
  if (snapshot.masterChainRootSha256 && snapshot.masterChainRootSha256.length >= 32) {
    score += 10;
  }

  return Math.max(0, Math.min(100, score));
}

export function buildQuantumHandshakeViewModel(
  snapshot: MasterChainLinkSnapshot
): QuantumHandshakeViewModel {
  const nodes = deriveHandshakeNodesFromChainSnapshot(snapshot);
  const activeHandshakesCount = nodes.filter((n) => n.status === 'reinforced-online').length;
  const avgRttMs =
    nodes.length > 0
      ? Math.round(nodes.reduce((sum, n) => sum + n.rttMs, 0) / nodes.length)
      : 0;

  return {
    anchorPhoneLine: snapshot.anchorPhoneLine || '512-568-4013',
    anchorPhoneDigits: snapshot.anchorPhoneDigits || '5125684013',
    lockStatus: snapshot.lockStatus,
    quantumKeyId: snapshot.quantumKeyId || 'QKM-CRICKET-PENDING',
    signalChannelId: snapshot.signalChannelId || 'cricket-ims-5125684013',
    signalEpoch: Math.max(1, Math.floor(snapshot.signalEpoch || 1)),
    vpnExitCode: snapshot.vpnExitCode || 'READY',
    rfFrequencyMhz: Number.isFinite(snapshot.rfFrequencyMhz) ? snapshot.rfFrequencyMhz : 700.0,
    masterChainRootPrefix:
      snapshot.masterChainRootSha256 && snapshot.masterChainRootSha256 !== 'PENDING_ACTIVATION'
        ? `${snapshot.masterChainRootSha256.slice(0, 12)}…`
        : 'PENDING',
    hmacSha512Prefix: snapshot.hmacSha512SealPrefix || 'PENDING',
    boundCredentialsCount:
      snapshot.totalTrainingAndCertsCount || snapshot.boundCertificatesCount || 0,
    activeHandshakesCount,
    totalHandshakesCount: nodes.length,
    avgRttMs,
    securityScore: computeHandshakeSecurityScore(snapshot),
    nodes,
  };
}

export function computeQuantumWaveSample(params: {
  normalizedX: number;
  timeSec: number;
  phaseOffset: number;
  amplitude: number;
  pulseBoost: number;
  reducedMotion?: boolean;
}): number {
  const x = Math.max(0, Math.min(1, params.normalizedX));
  const envelope = Math.sin(x * Math.PI);
  const effectiveTime = params.reducedMotion ? 0 : params.timeSec;
  const carrier = Math.sin(x * Math.PI * 6 - effectiveTime * 3.1 + params.phaseOffset);
  const harmonic = 0.35 * Math.cos(x * Math.PI * 14 + effectiveTime * 4.7 - params.phaseOffset);
  const boost = 1 + Math.max(0, Math.min(1, params.pulseBoost)) * 0.45;
  return Number((envelope * (carrier + harmonic) * params.amplitude * boost).toFixed(4));
}

export function formatHandshakeSummaryLine(model: QuantumHandshakeViewModel): string {
  const stateLabel =
    model.lockStatus === 'locked-activated'
      ? 'LOCKED & ACTIVE'
      : model.lockStatus === 'shutdown-locked'
      ? 'SHUTDOWN LOCKED'
      : 'STANDBY';
  return `${model.anchorPhoneLine} · ${stateLabel} · ${model.activeHandshakesCount}/${model.totalHandshakesCount} Cricket Carriers · ${model.avgRttMs} ms avg RTT · Signal Epoch ${model.signalEpoch}`;
}
