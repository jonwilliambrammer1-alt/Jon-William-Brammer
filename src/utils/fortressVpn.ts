import { FORTRESS_PHONE_DISPLAY } from './voiceOverride.ts';

export interface VpnGatewayRegion {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  relayPrefix: string;
  protocolEndpoint: string;
}

export interface VpnTunnelState {
  tunnelId: string;
  phoneLine: string;
  active: boolean;
  autoRotateOnMinute: boolean;
  killSwitchArmed: boolean;
  minuteEpoch: number;
  hopCount: number;
  gateway: VpnGatewayRegion;
  virtualTunnelIp: string;
  publicRelayIp: string;
  dnsServer: string;
  cipherSuite: string;
  mtu: number;
  x25519PublicFingerprint: string;
  sessionKeyId: string;
  sha256: string;
  rotatedAt: string;
  nextMinuteBoundaryMs: number;
}

export interface VpnHopLogEntry {
  id: string;
  hopNumber: number;
  minuteEpoch: number;
  phoneLine: string;
  gatewayLabel: string;
  virtualTunnelIp: string;
  publicRelayIp: string;
  x25519PublicFingerprint: string;
  trigger: 'minute-boundary' | 'manual-rotate' | 'startup-sync' | 'safe-flush-rotate';
  sha256: string;
  timestamp: string;
}

export const VPN_TUNNEL_STATE_STORAGE_KEY = 'apex_5125684013_vpn_state';
export const VPN_HOP_HISTORY_STORAGE_KEY = 'apex_5125684013_vpn_logs';
export const VPN_UPDATED_EVENT = 'apex-5125684013-vpn-updated';

export const VPN_GATEWAY_REGIONS: readonly VpnGatewayRegion[] = [
  {
    id: 'ch-zurich-01',
    city: 'Zurich',
    country: 'Switzerland',
    countryCode: 'CH',
    relayPrefix: '185.217.68',
    protocolEndpoint: 'ch-zrh-01.fortress-vpn.internal:51820',
  },
  {
    id: 'is-reykjavik-02',
    city: 'Reykjavik',
    country: 'Iceland',
    countryCode: 'IS',
    relayPrefix: '193.200.142',
    protocolEndpoint: 'is-rek-02.fortress-vpn.internal:51820',
  },
  {
    id: 'tx-austin-03',
    city: 'Austin Sovereign Core',
    country: 'United States',
    countryCode: 'US',
    relayPrefix: '198.51.100',
    protocolEndpoint: 'us-aus-03.fortress-vpn.internal:51820',
  },
  {
    id: 'de-frankfurt-04',
    city: 'Frankfurt',
    country: 'Germany',
    countryCode: 'DE',
    relayPrefix: '194.36.88',
    protocolEndpoint: 'de-fra-04.fortress-vpn.internal:51820',
  },
  {
    id: 'jp-tokyo-05',
    city: 'Tokyo',
    country: 'Japan',
    countryCode: 'JP',
    relayPrefix: '203.0.113',
    protocolEndpoint: 'jp-tyo-05.fortress-vpn.internal:51820',
  },
  {
    id: 'no-oslo-06',
    city: 'Oslo',
    country: 'Norway',
    countryCode: 'NO',
    relayPrefix: '195.88.54',
    protocolEndpoint: 'no-osl-06.fortress-vpn.internal:51820',
  },
  {
    id: 'sg-singapore-07',
    city: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    relayPrefix: '103.214.112',
    protocolEndpoint: 'sg-sin-07.fortress-vpn.internal:51820',
  },
  {
    id: 'ca-toronto-08',
    city: 'Toronto',
    country: 'Canada',
    countryCode: 'CA',
    relayPrefix: '192.0.2',
    protocolEndpoint: 'ca-yyz-08.fortress-vpn.internal:51820',
  },
];

export function getWallMinuteEpoch(nowMs: number = Date.now()): number {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  return Math.floor(safeNow / 60_000);
}

export function getNextMinuteBoundaryMs(nowMs: number = Date.now()): number {
  return (getWallMinuteEpoch(nowMs) + 1) * 60_000;
}

export function computeSecondsUntilNextMinute(nowMs: number = Date.now()): number {
  const nextMs = getNextMinuteBoundaryMs(nowMs);
  const diffSec = Math.ceil((nextMs - nowMs) / 1000);
  return Math.max(0, Math.min(60, diffSec));
}

export function formatMinuteCountdown(seconds: number): string {
  const safe = Math.max(0, Math.min(60, Math.floor(Number.isFinite(seconds) ? seconds : 0)));
  return `00:${String(safe).padStart(2, '0')}`;
}

export function selectNextGatewayRegion(
  currentGatewayId: string | undefined,
  hopIndex: number
): VpnGatewayRegion {
  const count = VPN_GATEWAY_REGIONS.length;
  const candidate = VPN_GATEWAY_REGIONS[((hopIndex % count) + count) % count];
  if (candidate.id === currentGatewayId) {
    return VPN_GATEWAY_REGIONS[(hopIndex + 1) % count];
  }
  return candidate;
}

export function buildDeterministicVirtualTunnelIp(hopNumber: number): string {
  const safeHop = Math.max(1, Math.floor(Number.isFinite(hopNumber) ? hopNumber : 1));
  const octet2 = 16 + ((safeHop * 7) % 220);
  const octet3 = 1 + ((safeHop * 19) % 250);
  const octet4 = 2 + ((safeHop * 29) % 250);
  return `10.${octet2}.${octet3}.${octet4}/32`;
}

export function buildRelayIpFromGateway(gateway: VpnGatewayRegion, hopNumber: number): string {
  const safeHop = Math.max(1, Math.floor(Number.isFinite(hopNumber) ? hopNumber : 1));
  const lastOctet = 10 + ((safeHop * 37) % 235);
  return `${gateway.relayPrefix}.${lastOctet}`;
}

export function shouldRotateVpnForMinute(
  state: Pick<VpnTunnelState, 'active' | 'autoRotateOnMinute' | 'minuteEpoch'>,
  nowMs: number = Date.now()
): boolean {
  if (!state.active || !state.autoRotateOnMinute) return false;
  return getWallMinuteEpoch(nowMs) > state.minuteEpoch;
}

export function createInitialVpnState(nowMs: number = Date.now()): VpnTunnelState {
  const epoch = getWallMinuteEpoch(nowMs);
  const gateway = VPN_GATEWAY_REGIONS[epoch % VPN_GATEWAY_REGIONS.length];
  return {
    tunnelId: 'VPN-FORTRESS-5125684013',
    phoneLine: FORTRESS_PHONE_DISPLAY,
    active: true,
    autoRotateOnMinute: true,
    killSwitchArmed: true,
    minuteEpoch: epoch,
    hopCount: 1,
    gateway,
    virtualTunnelIp: buildDeterministicVirtualTunnelIp(1),
    publicRelayIp: buildRelayIpFromGateway(gateway, 1),
    dnsServer: '1.1.1.2 (Encrypted DoH/DoT)',
    cipherSuite: 'WireGuard X25519 + ChaCha20-Poly1305 + ML-KEM-1024 + AES-256-GCM',
    mtu: 1420,
    x25519PublicFingerprint: 'X25519:INITIAL-SYNC-5125684013',
    sessionKeyId: 'VPN-5125684013-BOOT',
    sha256: '0000000000000000000000000000000000000000000000000000000000000000',
    rotatedAt: new Date(nowMs).toISOString(),
    nextMinuteBoundaryMs: getNextMinuteBoundaryMs(nowMs),
  };
}
