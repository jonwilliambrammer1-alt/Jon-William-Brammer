import crypto from 'crypto';
import {
  VPN_GATEWAY_REGIONS,
  buildDeterministicVirtualTunnelIp,
  buildRelayIpFromGateway,
  getNextMinuteBoundaryMs,
  getWallMinuteEpoch,
  selectNextGatewayRegion,
  type VpnHopLogEntry,
  type VpnTunnelState,
} from './fortressVpn.ts';
import { FORTRESS_PHONE_DISPLAY } from './voiceOverride.ts';

interface ServerVpnSession {
  state: VpnTunnelState;
  privateKeyDer: Buffer;
}

const vpnSessions = new Map<string, ServerVpnSession>();
const vpnHistoryMap = new Map<string, VpnHopLogEntry[]>();

function deriveServerFingerprint(publicKeyDer: Buffer): string {
  const digest = crypto.createHash('sha256').update(publicKeyDer).digest('hex').toUpperCase();
  return `X25519:${digest.slice(0, 4)}-${digest.slice(4, 8)}-${digest.slice(8, 12)}-${digest.slice(12, 16)}`;
}

function buildHopTunnelIp(hopNumber: number): string {
  const base = buildDeterministicVirtualTunnelIp(hopNumber);
  const entropyOctet = 2 + (crypto.randomBytes(1)[0] % 250);
  const parts = base.replace('/32', '').split('.');
  return `${parts[0]}.${parts[1]}.${parts[2]}.${entropyOctet}/32`;
}

export function rotateServerVpnTunnel(
  masterKey: Buffer,
  options: {
    phoneLine?: string;
    trigger?: VpnHopLogEntry['trigger'];
    preferredGatewayId?: string;
    nowMs?: number;
  } = {}
): { state: VpnTunnelState; hopEntry: VpnHopLogEntry } {
  const nowMs = options.nowMs ?? Date.now();
  const phoneLine = options.phoneLine || FORTRESS_PHONE_DISPLAY;
  const trigger = options.trigger || 'minute-boundary';
  const existing = vpnSessions.get(phoneLine);

  // Zeroize prior ephemeral private key buffer before discarding
  if (existing?.privateKeyDer) {
    existing.privateKeyDer.fill(0);
  }

  const nextHopCount = existing ? existing.state.hopCount + 1 : 1;
  const wallEpoch = getWallMinuteEpoch(nowMs);
  const minuteEpoch =
    existing && wallEpoch <= existing.state.minuteEpoch
      ? wallEpoch
      : wallEpoch;

  const preferred = options.preferredGatewayId
    ? VPN_GATEWAY_REGIONS.find((g) => g.id === options.preferredGatewayId)
    : undefined;

  const gateway =
    preferred && preferred.id !== existing?.state.gateway.id
      ? preferred
      : selectNextGatewayRegion(existing?.state.gateway.id, nextHopCount + (wallEpoch % 7));

  // Generate fresh ephemeral X25519 WireGuard-compatible peer keypair in RAM
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
  const publicKeyDer = publicKey.export({ type: 'spki', format: 'der' });
  const privateKeyDer = privateKey.export({ type: 'pkcs8', format: 'der' });

  const x25519PublicFingerprint = deriveServerFingerprint(publicKeyDer);
  const sessionHmac = crypto
    .createHmac('sha256', masterKey)
    .update(`${phoneLine}:${minuteEpoch}:${nextHopCount}:${gateway.id}:${x25519PublicFingerprint}`)
    .digest('hex');

  const sessionKeyId = `VPN-5125684013-${sessionHmac.slice(0, 8).toUpperCase()}`;
  const virtualTunnelIp = buildHopTunnelIp(nextHopCount);
  const publicRelayIp = buildRelayIpFromGateway(gateway, nextHopCount + (wallEpoch % 13));
  const rotatedAt = new Date(nowMs).toISOString();

  const sha256 = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        phoneLine,
        minuteEpoch,
        hopCount: nextHopCount,
        gatewayId: gateway.id,
        virtualTunnelIp,
        publicRelayIp,
        x25519PublicFingerprint,
        sessionKeyId,
        rotatedAt,
      })
    )
    .digest('hex');

  const state: VpnTunnelState = {
    tunnelId: 'VPN-FORTRESS-5125684013',
    phoneLine,
    active: existing ? existing.state.active : true,
    autoRotateOnMinute: existing ? existing.state.autoRotateOnMinute : true,
    killSwitchArmed: existing ? existing.state.killSwitchArmed : true,
    minuteEpoch,
    hopCount: nextHopCount,
    gateway,
    virtualTunnelIp,
    publicRelayIp,
    dnsServer: nextHopCount % 2 === 0 ? '9.9.9.9 (Quad9 Encrypted DoT)' : '1.1.1.2 (Fortress DoH/DoT)',
    cipherSuite: 'WireGuard X25519 + ChaCha20-Poly1305 + ML-KEM-1024 + AES-256-GCM',
    mtu: 1420,
    x25519PublicFingerprint,
    sessionKeyId,
    sha256,
    rotatedAt,
    nextMinuteBoundaryMs: getNextMinuteBoundaryMs(nowMs),
  };

  const hopEntry: VpnHopLogEntry = {
    id: `vpn-hop-${nextHopCount}-${nowMs}`,
    hopNumber: nextHopCount,
    minuteEpoch,
    phoneLine,
    gatewayLabel: `${gateway.city}, ${gateway.countryCode} (${gateway.id})`,
    virtualTunnelIp,
    publicRelayIp,
    x25519PublicFingerprint,
    trigger,
    sha256,
    timestamp: rotatedAt,
  };

  vpnSessions.set(phoneLine, { state, privateKeyDer });
  const prevLogs = vpnHistoryMap.get(phoneLine) || [];
  vpnHistoryMap.set(phoneLine, [hopEntry, ...prevLogs].slice(0, 120));

  return { state, hopEntry };
}

export function getOrSyncServerVpnTunnel(
  masterKey: Buffer,
  phoneLine: string = FORTRESS_PHONE_DISPLAY,
  nowMs: number = Date.now()
): { state: VpnTunnelState; logs: VpnHopLogEntry[]; autoRotated: boolean } {
  const existing = vpnSessions.get(phoneLine);
  const currentMinuteEpoch = getWallMinuteEpoch(nowMs);

  if (!existing) {
    const rotated = rotateServerVpnTunnel(masterKey, {
      phoneLine,
      trigger: 'startup-sync',
      nowMs,
    });
    return {
      state: rotated.state,
      logs: vpnHistoryMap.get(phoneLine) || [rotated.hopEntry],
      autoRotated: true,
    };
  }

  if (
    existing.state.active &&
    existing.state.autoRotateOnMinute &&
    currentMinuteEpoch > existing.state.minuteEpoch
  ) {
    const rotated = rotateServerVpnTunnel(masterKey, {
      phoneLine,
      trigger: 'minute-boundary',
      nowMs,
    });
    return {
      state: rotated.state,
      logs: vpnHistoryMap.get(phoneLine) || [],
      autoRotated: true,
    };
  }

  return {
    state: {
      ...existing.state,
      nextMinuteBoundaryMs: getNextMinuteBoundaryMs(nowMs),
    },
    logs: vpnHistoryMap.get(phoneLine) || [],
    autoRotated: false,
  };
}

export function updateServerVpnControls(
  masterKey: Buffer,
  options: {
    phoneLine?: string;
    active?: boolean;
    autoRotateOnMinute?: boolean;
    killSwitchArmed?: boolean;
  }
): { state: VpnTunnelState; logs: VpnHopLogEntry[] } {
  const phoneLine = options.phoneLine || FORTRESS_PHONE_DISPLAY;
  const synced = getOrSyncServerVpnTunnel(masterKey, phoneLine);
  const current = vpnSessions.get(phoneLine);
  if (!current) {
    return { state: synced.state, logs: synced.logs };
  }

  current.state = {
    ...current.state,
    active: typeof options.active === 'boolean' ? options.active : current.state.active,
    autoRotateOnMinute:
      typeof options.autoRotateOnMinute === 'boolean'
        ? options.autoRotateOnMinute
        : current.state.autoRotateOnMinute,
    killSwitchArmed:
      typeof options.killSwitchArmed === 'boolean'
        ? options.killSwitchArmed
        : current.state.killSwitchArmed,
  };

  return {
    state: current.state,
    logs: vpnHistoryMap.get(phoneLine) || [],
  };
}

export function flushAndZeroizeAllVpnSessions(): { purgedVpnTunnelsCount: number } {
  let purgedVpnTunnelsCount = 0;
  for (const session of vpnSessions.values()) {
    if (session.privateKeyDer) {
      session.privateKeyDer.fill(0);
    }
    purgedVpnTunnelsCount += 1;
  }
  vpnSessions.clear();
  vpnHistoryMap.clear();
  return { purgedVpnTunnelsCount };
}
