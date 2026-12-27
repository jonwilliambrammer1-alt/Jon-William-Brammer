import { sha256HexSync } from './cryptoMinerCore';

export const TACTICAL_GRID_STORAGE_KEY = 'apex_5125684013_tactical_grid_state';
export const TACTICAL_GRID_LINE = '512-568-4013';

export type FirewallMode = 'enforcing' | 'monitoring' | 'blocking' | 'disabled';
export type FirewallZone = 'perimeter' | 'voice-line' | 'crypto-core' | 'gov-mesh' | 'rf-edge';
export type FirewallPosture = 'balanced' | 'strict' | 'lockdown';

export interface FirewallRule {
  id: string;
  name: string;
  zone: FirewallZone;
  protocol: string;
  portOrChannel: string;
  direction: 'ingress' | 'egress' | 'bidirectional';
  mode: FirewallMode;
  blockedCount: number;
  allowedCount: number;
  lastMatchIso: string;
  targetLabel: string;
  source: 'live-policy' | 'simulated';
  note: string;
}

export type KeyHealthStatus = 'healthy' | 'rotating' | 'expiring' | 'standby';

export interface CryptoKeyTile {
  id: string;
  label: string;
  purpose: string;
  algorithm: string;
  keySizeBits: number;
  epoch: number;
  fingerprint: string;
  status: KeyHealthStatus;
  ttlMinutes: number;
  rotationInterval: string;
  lastRotatedIso: string;
  source: 'live' | 'simulated';
  rotationEndpoint?: 'gov-tracker' | 'voice-scrambler' | 'vpn' | 'local';
}

export type StreamStatus = 'active' | 'isolated' | 'paused' | 'degraded';
export type StreamDirection = 'bidirectional' | 'ingress' | 'egress';

export interface EncryptedStreamRecord {
  id: string;
  label: string;
  endpoint: string;
  cipherSuite: string;
  protocol: string;
  direction: StreamDirection;
  status: StreamStatus;
  throughputKbps: number;
  latencyMs: number;
  integrityVerified: boolean;
  packetDropRate: number;
  lineBinding: string;
  lastHeartbeatIso: string;
  source: 'live' | 'simulated';
  note: string;
}

export interface TelemetrySyncMeta {
  lastSyncIso: string | null;
  liveSources: string[];
  offlineSources: string[];
  mode: 'live' | 'partial' | 'local';
}

export interface TacticalGridEvent {
  id: string;
  timestampIso: string;
  category: 'firewall' | 'key' | 'stream' | 'telemetry';
  summary: string;
}

export interface TacticalGridState {
  posture: FirewallPosture;
  rules: FirewallRule[];
  keys: CryptoKeyTile[];
  streams: EncryptedStreamRecord[];
  events: TacticalGridEvent[];
  telemetry: TelemetrySyncMeta;
  updatedAtIso: string;
}

export type GridSectionFilter = 'all' | 'firewall' | 'keys' | 'streams';

export interface TacticalGridFilter {
  section: GridSectionFilter;
  query: string;
  statusFilter: string;
}

export interface TacticalGridSummary {
  totalRules: number;
  enforcingRules: number;
  blockingRules: number;
  monitoringRules: number;
  disabledRules: number;
  totalBlocked: number;
  totalAllowed: number;
  totalKeys: number;
  healthyKeys: number;
  liveKeys: number;
  expiringKeys: number;
  totalStreams: number;
  activeStreams: number;
  isolatedStreams: number;
  pausedStreams: number;
  avgLatencyMs: number;
  totalThroughputKbps: number;
  securityIndex: number;
}

export interface LiveTelemetryPayload {
  govTracker?: Record<string, any> | null;
  voiceScrambler?: Record<string, any> | null;
  vpn?: Record<string, any> | null;
  rf?: Record<string, any> | null;
  govComms?: Record<string, any> | null;
  unifiedAi?: Record<string, any> | null;
}

const VALID_FIREWALL_MODES = new Set<FirewallMode>([
  'enforcing',
  'monitoring',
  'blocking',
  'disabled',
]);

const VALID_POSTURES = new Set<FirewallPosture>(['balanced', 'strict', 'lockdown']);
const VALID_STREAM_STATUSES = new Set<StreamStatus>(['active', 'isolated', 'paused', 'degraded']);
const VALID_KEY_STATUSES = new Set<KeyHealthStatus>(['healthy', 'rotating', 'expiring', 'standby']);

function safeIso(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return fallback;
}

function safeNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return fallback;
}

function safePositiveInt(value: unknown, fallback = 1): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return Math.floor(value);
  }
  return fallback;
}

function safeTruncate(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value === 'string' && value.trim()) {
    return value.trim().slice(0, maxLen);
  }
  return fallback;
}

export function deriveNonSecretFingerprint(prefix: string, seedInput: string): string {
  const digest = sha256HexSync(`${prefix}:${seedInput}`).toUpperCase();
  return `${prefix}-${digest.slice(0, 4)}-${digest.slice(4, 8)}-${digest.slice(8, 12)}`;
}

function makeEvent(
  category: TacticalGridEvent['category'],
  summary: string,
  timestampIso: string
): TacticalGridEvent {
  const hash = sha256HexSync(`${category}:${timestampIso}:${summary}`).slice(0, 8).toUpperCase();
  return {
    id: `TG-${hash}`,
    timestampIso,
    category,
    summary,
  };
}

function prependEvent(events: TacticalGridEvent[], next: TacticalGridEvent): TacticalGridEvent[] {
  return [next, ...events].slice(0, 40);
}

export function createInitialTacticalGridState(
  nowIso = new Date().toISOString()
): TacticalGridState {
  const rules: FirewallRule[] = [
    {
      id: 'fw-line-gate',
      name: '512-568-4013 Identity Gate',
      zone: 'voice-line',
      protocol: 'SIP/TLS + SRTP',
      portOrChannel: '5061/TCP · SRTP',
      direction: 'bidirectional',
      mode: 'enforcing',
      blockedCount: 418,
      allowedCount: 19420,
      lastMatchIso: nowIso,
      targetLabel: 'Locked Line 512-568-4013',
      source: 'simulated',
      note: 'Blocks spoofed caller origins not matching authenticated session token.',
    },
    {
      id: 'fw-perimeter-zero',
      name: 'Zero-Trust Ingress Shield',
      zone: 'perimeter',
      protocol: 'HTTPS / mTLS',
      portOrChannel: '443/TCP',
      direction: 'ingress',
      mode: 'enforcing',
      blockedCount: 1294,
      allowedCount: 48210,
      lastMatchIso: nowIso,
      targetLabel: 'API Edge Gateway',
      source: 'simulated',
      note: 'Filters malformed headers, unverified bots, and replay bursts at edge.',
    },
    {
      id: 'fw-gov-allowlist',
      name: 'Gov Domain Policy Gate',
      zone: 'gov-mesh',
      protocol: 'TLS 1.3',
      portOrChannel: '8443/TCP',
      direction: 'bidirectional',
      mode: 'enforcing',
      blockedCount: 87,
      allowedCount: 3104,
      lastMatchIso: nowIso,
      targetLabel: 'FirstNet / .gov Allowlist',
      source: 'simulated',
      note: 'Policy check against configured domain allowlist and owner allowlist.',
    },
    {
      id: 'fw-crypto-egress',
      name: 'Key Material Egress Filter',
      zone: 'crypto-core',
      protocol: 'Internal IPC',
      portOrChannel: 'UNIX/VAULT',
      direction: 'egress',
      mode: 'blocking',
      blockedCount: 31,
      allowedCount: 9840,
      lastMatchIso: nowIso,
      targetLabel: 'HKDF / Vault Boundary',
      source: 'simulated',
      note: 'Prevents private key export outside sealed server memory boundary.',
    },
    {
      id: 'fw-vpn-leak-guard',
      name: 'VPN Kill-Switch Guard',
      zone: 'perimeter',
      protocol: 'WireGuard / UDP',
      portOrChannel: '51820/UDP',
      direction: 'egress',
      mode: 'enforcing',
      blockedCount: 64,
      allowedCount: 27450,
      lastMatchIso: nowIso,
      targetLabel: 'X25519 Tunnel Interface',
      source: 'simulated',
      note: 'Drops cleartext packets if active tunnel heartbeat drops.',
    },
    {
      id: 'fw-rf-band-filter',
      name: 'RF Band 14 Jam Filter',
      zone: 'rf-edge',
      protocol: 'P25 / Band 14',
      portOrChannel: '700.000 MHz',
      direction: 'ingress',
      mode: 'monitoring',
      blockedCount: 19,
      allowedCount: 1420,
      lastMatchIso: nowIso,
      targetLabel: 'RF Transponder RX/TX',
      source: 'simulated',
      note: 'Monitors out-of-band interference and anomalous carrier spikes.',
    },
    {
      id: 'fw-burn-revocation',
      name: 'Burn Notice Revocation ACL',
      zone: 'crypto-core',
      protocol: 'SHA-256 ACL',
      portOrChannel: 'ALL / REVOKED',
      direction: 'bidirectional',
      mode: 'blocking',
      blockedCount: 12,
      allowedCount: 640,
      lastMatchIso: nowIso,
      targetLabel: 'Revoked Identifiers',
      source: 'simulated',
      note: 'Denies active tokens tagged with active burn notice records.',
    },
    {
      id: 'fw-telemetry-egress',
      name: 'Outbound Telemetry Guard',
      zone: 'gov-mesh',
      protocol: 'HTTPS / JSON',
      portOrChannel: '443/TCP',
      direction: 'egress',
      mode: 'monitoring',
      blockedCount: 53,
      allowedCount: 7890,
      lastMatchIso: nowIso,
      targetLabel: 'Analytics & AI Feed',
      source: 'simulated',
      note: 'Audits outbound AI analysis summaries for PII redaction compliance.',
    },
  ];

  const keys: CryptoKeyTile[] = [
    {
      id: 'key-gov-tracker',
      label: 'Gov Tracker Master Seal',
      purpose: 'AES-256-GCM + ChaCha20 envelope & SHA-384 chain anchor',
      algorithm: 'HKDF-SHA384 / AES-256-GCM',
      keySizeBits: 256,
      epoch: 1,
      fingerprint: deriveNonSecretFingerprint('GOV', `${TACTICAL_GRID_LINE}:E1`),
      status: 'healthy',
      ttlMinutes: 1440,
      rotationInterval: 'On demand / 24h',
      lastRotatedIso: nowIso,
      source: 'simulated',
      rotationEndpoint: 'gov-tracker',
    },
    {
      id: 'key-voice-scrambler',
      label: 'Voice Scrambler Seed',
      purpose: 'Multi-band frequency hop & frame permutation seed',
      algorithm: 'HMAC-SHA256 / Feistel',
      keySizeBits: 256,
      epoch: 1,
      fingerprint: deriveNonSecretFingerprint('SCR', `${TACTICAL_GRID_LINE}:S1`),
      status: 'healthy',
      ttlMinutes: 360,
      rotationInterval: 'Every 6h / manual',
      lastRotatedIso: nowIso,
      source: 'simulated',
      rotationEndpoint: 'voice-scrambler',
    },
    {
      id: 'key-vpn-x25519',
      label: 'Fortress VPN Session Key',
      purpose: 'Minute-rotating WireGuard X25519 tunnel negotiation',
      algorithm: 'X25519 / ChaCha20-Poly1305',
      keySizeBits: 255,
      epoch: 12,
      fingerprint: deriveNonSecretFingerprint('VPN', `${TACTICAL_GRID_LINE}:V12`),
      status: 'rotating',
      ttlMinutes: 1,
      rotationInterval: 'Every 60s',
      lastRotatedIso: nowIso,
      source: 'simulated',
      rotationEndpoint: 'vpn',
    },
    {
      id: 'key-signal-ratchet',
      label: 'Signal Double-Ratchet Root',
      purpose: 'Forward-secret messaging root & ephemeral DH chain',
      algorithm: 'X3DH / AES-256-CBC+HMAC',
      keySizeBits: 256,
      epoch: 7,
      fingerprint: deriveNonSecretFingerprint('SIG', `${TACTICAL_GRID_LINE}:R7`),
      status: 'healthy',
      ttlMinutes: 720,
      rotationInterval: 'Per session / 12h',
      lastRotatedIso: nowIso,
      source: 'simulated',
      rotationEndpoint: 'local',
    },
    {
      id: 'key-burn-audit',
      label: 'Burn Notice Chain Anchor',
      purpose: 'Tamper-evident hash chain verification key reference',
      algorithm: 'SHA-256 / HMAC Seal',
      keySizeBits: 256,
      epoch: 3,
      fingerprint: deriveNonSecretFingerprint('BRN', `${TACTICAL_GRID_LINE}:B3`),
      status: 'healthy',
      ttlMinutes: 1080,
      rotationInterval: 'Every 18h',
      lastRotatedIso: nowIso,
      source: 'simulated',
      rotationEndpoint: 'local',
    },
    {
      id: 'key-firstnet-preempt',
      label: 'FirstNet Mesh Signing Slot',
      purpose: 'Auxiliary signing reference for Band 14 relay packets',
      algorithm: 'ECDSA P-384 / SHA-384',
      keySizeBits: 384,
      epoch: 2,
      fingerprint: deriveNonSecretFingerprint('FN14', `${TACTICAL_GRID_LINE}:F2`),
      status: 'expiring',
      ttlMinutes: 42,
      rotationInterval: 'Every 12h',
      lastRotatedIso: nowIso,
      source: 'simulated',
      rotationEndpoint: 'local',
    },
  ];

  const streams: EncryptedStreamRecord[] = [
    {
      id: 'str-gov-tracker-ai',
      label: 'Gov Tracker AI Telemetry Feed',
      endpoint: '/api/gov-tracker/status',
      cipherSuite: 'AES-256-GCM + SHA-384',
      protocol: 'HTTPS / JSON',
      direction: 'bidirectional',
      status: 'active',
      throughputKbps: 148,
      latencyMs: 18,
      integrityVerified: true,
      packetDropRate: 0.0,
      lineBinding: TACTICAL_GRID_LINE,
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Carries sealed tracking summaries and audit chain status.',
    },
    {
      id: 'str-voice-scrambler',
      label: 'Voice Scrambler Control Channel',
      endpoint: '/api/voice-scrambler/status',
      cipherSuite: 'Feistel + HMAC-SHA256',
      protocol: 'SRTP / TLS 1.3',
      direction: 'bidirectional',
      status: 'active',
      throughputKbps: 92,
      latencyMs: 14,
      integrityVerified: true,
      packetDropRate: 0.0,
      lineBinding: TACTICAL_GRID_LINE,
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Synchronizes hop channel schedule for line 512-568-4013.',
    },
    {
      id: 'str-vpn-tunnel',
      label: 'Fortress VPN Encrypted Tunnel',
      endpoint: '/api/vpn/status',
      cipherSuite: 'X25519 / ChaCha20-Poly1305',
      protocol: 'WireGuard UDP',
      direction: 'bidirectional',
      status: 'active',
      throughputKbps: 1840,
      latencyMs: 24,
      integrityVerified: true,
      packetDropRate: 0.02,
      lineBinding: TACTICAL_GRID_LINE,
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Primary minute-rotating egress tunnel with kill-switch armed.',
    },
    {
      id: 'str-rf-transponder',
      label: 'RF 700 MHz Transponder RX/TX',
      endpoint: '/api/rf/status',
      cipherSuite: 'AES-256-CTR / Hop Seed',
      protocol: 'SSE / RF Bridge',
      direction: 'bidirectional',
      status: 'active',
      throughputKbps: 64,
      latencyMs: 37,
      integrityVerified: true,
      packetDropRate: 0.08,
      lineBinding: TACTICAL_GRID_LINE,
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Streams live transponder status and frequency telemetry.',
    },
    {
      id: 'str-firstnet-mesh',
      label: 'FirstNet Band 14 Mesh Relay',
      endpoint: '/api/gov-comms/status',
      cipherSuite: 'TLS 1.3 / ECDSA P-384',
      protocol: 'MCPTT / HTTPS',
      direction: 'bidirectional',
      status: 'active',
      throughputKbps: 512,
      latencyMs: 29,
      integrityVerified: true,
      packetDropRate: 0.01,
      lineBinding: 'FirstNet · Band 14',
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Priority dispatch mesh paired with NeuroGovComms status.',
    },
    {
      id: 'str-secondary-line',
      label: 'Secondary Relay 512-527-4086',
      endpoint: 'relay://512-527-4086/secure',
      cipherSuite: 'AES-256-GCM',
      protocol: 'mTLS / WebSocket',
      direction: 'egress',
      status: 'active',
      throughputKbps: 124,
      latencyMs: 22,
      integrityVerified: true,
      packetDropRate: 0.0,
      lineBinding: '512-527-4086',
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Redundant notification relay bound to secondary line.',
    },
    {
      id: 'str-unified-ai-bus',
      label: 'Unified Multi-Engine AI Bus',
      endpoint: '/api/unified-ai/status',
      cipherSuite: 'TLS 1.3 / AES-256-GCM',
      protocol: 'HTTPS / RPC',
      direction: 'egress',
      status: 'active',
      throughputKbps: 310,
      latencyMs: 41,
      integrityVerified: true,
      packetDropRate: 0.0,
      lineBinding: 'APEX Core Bus',
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'Tracks live vs standby engine availability across core adapters.',
    },
    {
      id: 'str-burn-audit-pipe',
      label: 'Burn Notice Immutable Logger',
      endpoint: 'local://burn-notice/chain',
      cipherSuite: 'SHA-256 Hash Chain',
      protocol: 'Local Vault Sync',
      direction: 'ingress',
      status: 'paused',
      throughputKbps: 0,
      latencyMs: 4,
      integrityVerified: true,
      packetDropRate: 0.0,
      lineBinding: 'Audit Vault',
      lastHeartbeatIso: nowIso,
      source: 'simulated',
      note: 'On-demand audit replication channel awaiting next issuance event.',
    },
  ];

  return {
    posture: 'strict',
    rules,
    keys,
    streams,
    events: [
      makeEvent('telemetry', 'Tactical Grid initialized in local baseline mode (awaiting live sync).', nowIso),
    ],
    telemetry: {
      lastSyncIso: null,
      liveSources: [],
      offlineSources: [],
      mode: 'local',
    },
    updatedAtIso: nowIso,
  };
}

export function normalizeTacticalGridState(
  raw: unknown,
  nowIso = new Date().toISOString()
): TacticalGridState {
  const defaults = createInitialTacticalGridState(nowIso);
  if (!raw || typeof raw !== 'object') return defaults;

  const candidate = raw as Record<string, any>;
  const posture: FirewallPosture = VALID_POSTURES.has(candidate.posture)
    ? candidate.posture
    : defaults.posture;

  const rules: FirewallRule[] = Array.isArray(candidate.rules) && candidate.rules.length > 0
    ? candidate.rules
        .filter((item: any) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item: any): FirewallRule => ({
          id: safeTruncate(item.id, 64, 'fw-unknown'),
          name: safeTruncate(item.name, 80, 'Unnamed Firewall Rule'),
          zone:
            item.zone === 'perimeter' ||
            item.zone === 'voice-line' ||
            item.zone === 'crypto-core' ||
            item.zone === 'gov-mesh' ||
            item.zone === 'rf-edge'
              ? item.zone
              : 'perimeter',
          protocol: safeTruncate(item.protocol, 40, 'TLS 1.3'),
          portOrChannel: safeTruncate(item.portOrChannel, 40, '443/TCP'),
          direction:
            item.direction === 'ingress' ||
            item.direction === 'egress' ||
            item.direction === 'bidirectional'
              ? item.direction
              : 'bidirectional',
          mode: VALID_FIREWALL_MODES.has(item.mode) ? item.mode : 'monitoring',
          blockedCount: safeNonNegativeInt(item.blockedCount, 0),
          allowedCount: safeNonNegativeInt(item.allowedCount, 0),
          lastMatchIso: safeIso(item.lastMatchIso, nowIso),
          targetLabel: safeTruncate(item.targetLabel, 80, 'Unspecified Target'),
          source: item.source === 'live-policy' ? 'live-policy' : 'simulated',
          note: safeTruncate(item.note, 200, ''),
        }))
    : defaults.rules;

  const keys: CryptoKeyTile[] = Array.isArray(candidate.keys) && candidate.keys.length > 0
    ? candidate.keys
        .filter((item: any) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item: any): CryptoKeyTile => ({
          id: safeTruncate(item.id, 64, 'key-unknown'),
          label: safeTruncate(item.label, 80, 'Key Reference'),
          purpose: safeTruncate(item.purpose, 160, 'Cryptographic key metadata'),
          algorithm: safeTruncate(item.algorithm, 64, 'AES-256-GCM'),
          keySizeBits: safePositiveInt(item.keySizeBits, 256),
          epoch: safePositiveInt(item.epoch, 1),
          fingerprint: safeTruncate(
            item.fingerprint,
            48,
            deriveNonSecretFingerprint('KEY', String(item.id))
          ),
          status: VALID_KEY_STATUSES.has(item.status) ? item.status : 'healthy',
          ttlMinutes: safeNonNegativeInt(item.ttlMinutes, 60),
          rotationInterval: safeTruncate(item.rotationInterval, 40, 'Manual'),
          lastRotatedIso: safeIso(item.lastRotatedIso, nowIso),
          source: item.source === 'live' ? 'live' : 'simulated',
          rotationEndpoint:
            item.rotationEndpoint === 'gov-tracker' ||
            item.rotationEndpoint === 'voice-scrambler' ||
            item.rotationEndpoint === 'vpn' ||
            item.rotationEndpoint === 'local'
              ? item.rotationEndpoint
              : 'local',
        }))
    : defaults.keys;

  const streams: EncryptedStreamRecord[] =
    Array.isArray(candidate.streams) && candidate.streams.length > 0
      ? candidate.streams
          .filter((item: any) => item && typeof item === 'object' && typeof item.id === 'string')
          .map((item: any): EncryptedStreamRecord => ({
            id: safeTruncate(item.id, 64, 'str-unknown'),
            label: safeTruncate(item.label, 80, 'Encrypted Stream'),
            endpoint: safeTruncate(item.endpoint, 120, 'local://stream'),
            cipherSuite: safeTruncate(item.cipherSuite, 64, 'AES-256-GCM'),
            protocol: safeTruncate(item.protocol, 40, 'HTTPS'),
            direction:
              item.direction === 'ingress' ||
              item.direction === 'egress' ||
              item.direction === 'bidirectional'
                ? item.direction
                : 'bidirectional',
            status: VALID_STREAM_STATUSES.has(item.status) ? item.status : 'paused',
            throughputKbps: safeNonNegativeInt(item.throughputKbps, 0),
            latencyMs: safeNonNegativeInt(item.latencyMs, 0),
            integrityVerified: typeof item.integrityVerified === 'boolean' ? item.integrityVerified : true,
            packetDropRate:
              typeof item.packetDropRate === 'number' && Number.isFinite(item.packetDropRate) && item.packetDropRate >= 0
                ? Math.min(100, item.packetDropRate)
                : 0,
            lineBinding: safeTruncate(item.lineBinding, 64, TACTICAL_GRID_LINE),
            lastHeartbeatIso: safeIso(item.lastHeartbeatIso, nowIso),
            source: item.source === 'live' ? 'live' : 'simulated',
            note: safeTruncate(item.note, 200, ''),
          }))
      : defaults.streams;

  const events: TacticalGridEvent[] = Array.isArray(candidate.events)
    ? candidate.events
        .filter((ev: any) => ev && typeof ev === 'object' && typeof ev.summary === 'string')
        .slice(0, 40)
        .map((ev: any, idx: number): TacticalGridEvent => ({
          id: safeTruncate(ev.id, 32, `TG-REC-${idx}`),
          timestampIso: safeIso(ev.timestampIso, nowIso),
          category:
            ev.category === 'firewall' ||
            ev.category === 'key' ||
            ev.category === 'stream' ||
            ev.category === 'telemetry'
              ? ev.category
              : 'telemetry',
          summary: safeTruncate(ev.summary, 220, 'Tactical event recorded'),
        }))
    : defaults.events;

  const rawTelemetry = candidate.telemetry;
  const telemetry: TelemetrySyncMeta =
    rawTelemetry && typeof rawTelemetry === 'object'
      ? {
          lastSyncIso: rawTelemetry.lastSyncIso ? safeIso(rawTelemetry.lastSyncIso, nowIso) : null,
          liveSources: Array.isArray(rawTelemetry.liveSources)
            ? rawTelemetry.liveSources.filter((s: any) => typeof s === 'string').slice(0, 16)
            : [],
          offlineSources: Array.isArray(rawTelemetry.offlineSources)
            ? rawTelemetry.offlineSources.filter((s: any) => typeof s === 'string').slice(0, 16)
            : [],
          mode:
            rawTelemetry.mode === 'live' || rawTelemetry.mode === 'partial'
              ? rawTelemetry.mode
              : 'local',
        }
      : defaults.telemetry;

  return {
    posture,
    rules: rules.length > 0 ? rules : defaults.rules,
    keys: keys.length > 0 ? keys : defaults.keys,
    streams: streams.length > 0 ? streams : defaults.streams,
    events,
    telemetry,
    updatedAtIso: safeIso(candidate.updatedAtIso, nowIso),
  };
}

export function setFirewallPosture(
  state: TacticalGridState,
  posture: FirewallPosture,
  nowIso = new Date().toISOString()
): TacticalGridState {
  const nextRules = state.rules.map((rule) => {
    if (posture === 'lockdown') {
      if (rule.zone === 'crypto-core' || rule.zone === 'perimeter') {
        return { ...rule, mode: 'blocking' as FirewallMode, lastMatchIso: nowIso };
      }
      return { ...rule, mode: 'enforcing' as FirewallMode, lastMatchIso: nowIso };
    }
    if (posture === 'strict') {
      if (rule.mode === 'disabled' || rule.mode === 'monitoring') {
        return { ...rule, mode: 'enforcing' as FirewallMode, lastMatchIso: nowIso };
      }
      return rule;
    }
    // balanced
    if (rule.id === 'fw-rf-band-filter' || rule.id === 'fw-telemetry-egress') {
      return { ...rule, mode: 'monitoring' as FirewallMode, lastMatchIso: nowIso };
    }
    return rule.mode === 'disabled' ? { ...rule, mode: 'monitoring' as FirewallMode } : rule;
  });

  return {
    ...state,
    posture,
    rules: nextRules,
    events: prependEvent(
      state.events,
      makeEvent('firewall', `Firewall posture switched to ${posture.toUpperCase()}.`, nowIso)
    ),
    updatedAtIso: nowIso,
  };
}

export function setFirewallRuleMode(
  state: TacticalGridState,
  ruleId: string,
  nextMode?: FirewallMode,
  nowIso = new Date().toISOString()
): TacticalGridState {
  const modeOrder: FirewallMode[] = ['enforcing', 'blocking', 'monitoring', 'disabled'];
  let changedLabel = '';
  let appliedMode: FirewallMode | null = null;

  const rules = state.rules.map((rule) => {
    if (rule.id !== ruleId) return rule;
    const resolvedMode =
      nextMode && VALID_FIREWALL_MODES.has(nextMode)
        ? nextMode
        : modeOrder[(modeOrder.indexOf(rule.mode) + 1) % modeOrder.length];
    changedLabel = rule.name;
    appliedMode = resolvedMode;
    return { ...rule, mode: resolvedMode, lastMatchIso: nowIso };
  });

  if (!appliedMode) return state;

  return {
    ...state,
    rules,
    events: prependEvent(
      state.events,
      makeEvent('firewall', `Rule "${changedLabel}" set to ${appliedMode}.`, nowIso)
    ),
    updatedAtIso: nowIso,
  };
}

export function recordFirewallProbe(
  state: TacticalGridState,
  ruleId: string,
  nowIso = new Date().toISOString()
): TacticalGridState {
  let eventSummary = '';
  const rules = state.rules.map((rule) => {
    if (rule.id !== ruleId) return rule;
    const shouldBlock = rule.mode === 'blocking' || rule.mode === 'enforcing';
    eventSummary = shouldBlock
      ? `Local policy probe blocked by "${rule.name}".`
      : `Local policy probe allowed (${rule.mode}) on "${rule.name}".`;
    return {
      ...rule,
      blockedCount: shouldBlock ? rule.blockedCount + 1 : rule.blockedCount,
      allowedCount: shouldBlock ? rule.allowedCount : rule.allowedCount + 1,
      lastMatchIso: nowIso,
    };
  });

  if (!eventSummary) return state;

  return {
    ...state,
    rules,
    events: prependEvent(state.events, makeEvent('firewall', eventSummary, nowIso)),
    updatedAtIso: nowIso,
  };
}

export function rotateKeyTile(
  state: TacticalGridState,
  keyId: string,
  options?: {
    epoch?: number;
    fingerprint?: string;
    source?: 'live' | 'simulated';
    nowIso?: string;
  }
): TacticalGridState {
  const nowIso = options?.nowIso || new Date().toISOString();
  let summary = '';

  const keys = state.keys.map((tile) => {
    if (tile.id !== keyId) return tile;
    const nextEpoch =
      typeof options?.epoch === 'number' && Number.isFinite(options.epoch) && options.epoch >= 1
        ? Math.floor(options.epoch)
        : tile.epoch + 1;
    const prefix = tile.fingerprint.split('-')[0] || 'KEY';
    const nextFingerprint =
      options?.fingerprint && options.fingerprint.trim()
        ? options.fingerprint.trim().slice(0, 48)
        : deriveNonSecretFingerprint(prefix, `${TACTICAL_GRID_LINE}:${tile.id}:E${nextEpoch}:${nowIso}`);
    const nextSource = options?.source ?? tile.source;
    summary = `${tile.label} rotated to E${nextEpoch} (${nextFingerprint})${
      nextSource === 'live' ? ' [live]' : ' [local sim]'
    }.`;
    return {
      ...tile,
      epoch: nextEpoch,
      fingerprint: nextFingerprint,
      status: 'healthy' as KeyHealthStatus,
      ttlMinutes: tile.id === 'key-vpn-x25519' ? 1 : 720,
      lastRotatedIso: nowIso,
      source: nextSource,
    };
  });

  if (!summary) return state;

  return {
    ...state,
    keys,
    events: prependEvent(state.events, makeEvent('key', summary, nowIso)),
    updatedAtIso: nowIso,
  };
}

export function setStreamStatus(
  state: TacticalGridState,
  streamId: string,
  nextStatus: StreamStatus,
  nowIso = new Date().toISOString()
): TacticalGridState {
  if (!VALID_STREAM_STATUSES.has(nextStatus)) return state;
  let streamLabel = '';

  const streams = state.streams.map((stream) => {
    if (stream.id !== streamId) return stream;
    streamLabel = stream.label;
    const nextThroughput =
      nextStatus === 'active'
        ? stream.throughputKbps > 0
          ? stream.throughputKbps
          : 120
        : 0;
    return {
      ...stream,
      status: nextStatus,
      throughputKbps: nextThroughput,
      lastHeartbeatIso: nowIso,
    };
  });

  if (!streamLabel) return state;

  return {
    ...state,
    streams,
    events: prependEvent(
      state.events,
      makeEvent('stream', `Stream "${streamLabel}" changed to ${nextStatus}.`, nowIso)
    ),
    updatedAtIso: nowIso,
  };
}

export function mergeLiveServerTelemetry(
  state: TacticalGridState,
  payload: LiveTelemetryPayload,
  nowIso = new Date().toISOString()
): TacticalGridState {
  const liveSources: string[] = [];
  const offlineSources: string[] = [];

  let rules = state.rules.map((r) => ({ ...r }));
  let keys = state.keys.map((k) => ({ ...k }));
  let streams = state.streams.map((s) => ({ ...s }));

  // 1. Gov Tracker
  if (payload.govTracker && payload.govTracker.config) {
    liveSources.push('gov-tracker');
    const cfg = payload.govTracker.config;
    const chainAudit = payload.govTracker.chainAudit;
    const epoch = safePositiveInt(cfg.keyEpoch, 1);
    const fingerprint = safeTruncate(
      cfg.keyFingerprint,
      48,
      deriveNonSecretFingerprint('GOV', `${TACTICAL_GRID_LINE}:E${epoch}`)
    );
    keys = keys.map((k) =>
      k.id === 'key-gov-tracker'
        ? {
            ...k,
            epoch,
            fingerprint,
            status: chainAudit?.valid === false ? 'expiring' : 'healthy',
            source: 'live',
            lastRotatedIso: safeIso(cfg.updatedAtIso, nowIso),
          }
        : k
    );
    streams = streams.map((s) =>
      s.id === 'str-gov-tracker-ai' && s.status !== 'isolated'
        ? {
            ...s,
            integrityVerified: chainAudit?.valid !== false,
            lastHeartbeatIso: nowIso,
            source: 'live',
          }
        : s
    );
  } else {
    offlineSources.push('gov-tracker');
  }

  // 2. Voice Scrambler
  if (payload.voiceScrambler && payload.voiceScrambler.config) {
    liveSources.push('voice-scrambler');
    const cfg = payload.voiceScrambler.config;
    const sched = payload.voiceScrambler.schedule;
    const epoch = safePositiveInt(cfg.epoch, 1);
    const fingerprint = safeTruncate(
      sched?.seedFingerprint,
      48,
      deriveNonSecretFingerprint('SCR', `${TACTICAL_GRID_LINE}:S${epoch}`)
    );
    keys = keys.map((k) =>
      k.id === 'key-voice-scrambler'
        ? {
            ...k,
            epoch,
            fingerprint,
            status: 'healthy',
            source: 'live',
            lastRotatedIso: safeIso(cfg.updatedAtIso, nowIso),
          }
        : k
    );
    rules = rules.map((r) =>
      r.id === 'fw-line-gate'
        ? {
            ...r,
            source: 'live-policy',
            mode: cfg.locked === true ? 'enforcing' : r.mode,
            lastMatchIso: nowIso,
          }
        : r
    );
    streams = streams.map((s) =>
      s.id === 'str-voice-scrambler' && s.status !== 'isolated'
        ? { ...s, lastHeartbeatIso: nowIso, source: 'live', integrityVerified: true }
        : s
    );
  } else {
    offlineSources.push('voice-scrambler');
  }

  // 3. Fortress VPN
  if (payload.vpn && payload.vpn.state) {
    liveSources.push('vpn');
    const st = payload.vpn.state;
    const rotCount = safePositiveInt(st.rotationCount ?? st.epoch ?? 1, 1);
    const fp = safeTruncate(
      st.publicKeyFingerprint ?? st.keyFingerprint ?? st.currentKeyId,
      48,
      deriveNonSecretFingerprint('VPN', `${st.activeGatewayId || 'gw'}:${rotCount}`)
    );
    keys = keys.map((k) =>
      k.id === 'key-vpn-x25519'
        ? {
            ...k,
            epoch: rotCount,
            fingerprint: fp,
            status: st.active === false ? 'standby' : 'rotating',
            ttlMinutes: 1,
            source: 'live',
            lastRotatedIso: safeIso(st.lastRotatedIso, nowIso),
          }
        : k
    );
    rules = rules.map((r) =>
      r.id === 'fw-vpn-leak-guard'
        ? {
            ...r,
            source: 'live-policy',
            mode: st.killSwitchArmed === true ? 'enforcing' : 'monitoring',
            lastMatchIso: nowIso,
          }
        : r
    );
    streams = streams.map((s) =>
      s.id === 'str-vpn-tunnel' && s.status !== 'isolated'
        ? {
            ...s,
            status: st.active === false ? 'paused' : 'active',
            source: 'live',
            lastHeartbeatIso: nowIso,
          }
        : s
    );
  } else {
    offlineSources.push('vpn');
  }

  // 4. RF Transponder
  if (payload.rf && (payload.rf.config || payload.rf.status || payload.rf.success === true)) {
    liveSources.push('rf');
    const freqMhz =
      typeof payload.rf.config?.frequencyMhz === 'number'
        ? payload.rf.config.frequencyMhz.toFixed(3)
        : '700.000';
    rules = rules.map((r) =>
      r.id === 'fw-rf-band-filter'
        ? { ...r, portOrChannel: `${freqMhz} MHz`, source: 'live-policy', lastMatchIso: nowIso }
        : r
    );
    streams = streams.map((s) =>
      s.id === 'str-rf-transponder' && s.status !== 'isolated'
        ? { ...s, source: 'live', lastHeartbeatIso: nowIso }
        : s
    );
  } else {
    offlineSources.push('rf');
  }

  // 5. Gov Comms & Unified AI
  if (payload.govComms && payload.govComms.success !== false) {
    liveSources.push('gov-comms');
    streams = streams.map((s) =>
      s.id === 'str-firstnet-mesh' && s.status !== 'isolated'
        ? { ...s, source: 'live', lastHeartbeatIso: nowIso }
        : s
    );
  } else {
    offlineSources.push('gov-comms');
  }

  if (payload.unifiedAi && typeof payload.unifiedAi.liveEngineCount === 'number') {
    liveSources.push('unified-ai');
    streams = streams.map((s) =>
      s.id === 'str-unified-ai-bus' && s.status !== 'isolated'
        ? {
            ...s,
            source: 'live',
            note: `Live engines: ${payload.unifiedAi!.liveEngineCount} · Active devs: ${
              payload.unifiedAi!.activeDevelopersCount ?? 'N/A'
            }`,
            lastHeartbeatIso: nowIso,
          }
        : s
    );
  } else {
    offlineSources.push('unified-ai');
  }

  const mode: TelemetrySyncMeta['mode'] =
    liveSources.length === 0
      ? 'local'
      : offlineSources.length === 0
        ? 'live'
        : 'partial';

  return {
    ...state,
    rules,
    keys,
    streams,
    telemetry: {
      lastSyncIso: nowIso,
      liveSources,
      offlineSources,
      mode,
    },
    events: prependEvent(
      state.events,
      makeEvent(
        'telemetry',
        `Telemetry sync completed (${liveSources.length} live, ${offlineSources.length} offline).`,
        nowIso
      )
    ),
    updatedAtIso: nowIso,
  };
}

export function filterTacticalGrid(
  state: TacticalGridState,
  filter: TacticalGridFilter
): {
  rules: FirewallRule[];
  keys: CryptoKeyTile[];
  streams: EncryptedStreamRecord[];
} {
  const q = filter.query.trim().toLowerCase();
  const status = filter.statusFilter.trim().toLowerCase();

  const rules =
    filter.section === 'all' || filter.section === 'firewall'
      ? state.rules.filter((r) => {
          const matchesStatus = !status || status === 'all' || r.mode === status;
          const matchesQuery =
            !q ||
            r.name.toLowerCase().includes(q) ||
            r.zone.toLowerCase().includes(q) ||
            r.protocol.toLowerCase().includes(q) ||
            r.targetLabel.toLowerCase().includes(q);
          return matchesStatus && matchesQuery;
        })
      : [];

  const keys =
    filter.section === 'all' || filter.section === 'keys'
      ? state.keys.filter((k) => {
          const matchesStatus = !status || status === 'all' || k.status === status;
          const matchesQuery =
            !q ||
            k.label.toLowerCase().includes(q) ||
            k.algorithm.toLowerCase().includes(q) ||
            k.fingerprint.toLowerCase().includes(q) ||
            k.purpose.toLowerCase().includes(q);
          return matchesStatus && matchesQuery;
        })
      : [];

  const streams =
    filter.section === 'all' || filter.section === 'streams'
      ? state.streams.filter((s) => {
          const matchesStatus = !status || status === 'all' || s.status === status;
          const matchesQuery =
            !q ||
            s.label.toLowerCase().includes(q) ||
            s.endpoint.toLowerCase().includes(q) ||
            s.cipherSuite.toLowerCase().includes(q) ||
            s.lineBinding.toLowerCase().includes(q);
          return matchesStatus && matchesQuery;
        })
      : [];

  return { rules, keys, streams };
}

export function summarizeTacticalGrid(state: TacticalGridState): TacticalGridSummary {
  let enforcingRules = 0;
  let blockingRules = 0;
  let monitoringRules = 0;
  let disabledRules = 0;
  let totalBlocked = 0;
  let totalAllowed = 0;

  for (const r of state.rules) {
    if (r.mode === 'enforcing') enforcingRules += 1;
    else if (r.mode === 'blocking') blockingRules += 1;
    else if (r.mode === 'monitoring') monitoringRules += 1;
    else disabledRules += 1;
    totalBlocked += r.blockedCount;
    totalAllowed += r.allowedCount;
  }

  let healthyKeys = 0;
  let liveKeys = 0;
  let expiringKeys = 0;

  for (const k of state.keys) {
    if (k.status === 'healthy' || k.status === 'rotating') healthyKeys += 1;
    if (k.status === 'expiring') expiringKeys += 1;
    if (k.source === 'live') liveKeys += 1;
  }

  let activeStreams = 0;
  let isolatedStreams = 0;
  let pausedStreams = 0;
  let latencySum = 0;
  let totalThroughputKbps = 0;

  for (const s of state.streams) {
    if (s.status === 'active') {
      activeStreams += 1;
      latencySum += s.latencyMs;
      totalThroughputKbps += s.throughputKbps;
    } else if (s.status === 'isolated') {
      isolatedStreams += 1;
    } else if (s.status === 'paused') {
      pausedStreams += 1;
    }
  }

  const ruleScore =
    state.rules.length > 0
      ? ((enforcingRules + blockingRules + monitoringRules * 0.65) / state.rules.length) * 40
      : 0;
  const keyScore = state.keys.length > 0 ? (healthyKeys / state.keys.length) * 35 : 0;
  const verifiedStreams = state.streams.filter((s) => s.integrityVerified).length;
  const streamScore = state.streams.length > 0 ? (verifiedStreams / state.streams.length) * 25 : 0;
  const securityIndex = Math.max(0, Math.min(100, Math.round(ruleScore + keyScore + streamScore)));

  return {
    totalRules: state.rules.length,
    enforcingRules,
    blockingRules,
    monitoringRules,
    disabledRules,
    totalBlocked,
    totalAllowed,
    totalKeys: state.keys.length,
    healthyKeys,
    liveKeys,
    expiringKeys,
    totalStreams: state.streams.length,
    activeStreams,
    isolatedStreams,
    pausedStreams,
    avgLatencyMs: activeStreams > 0 ? Math.round(latencySum / activeStreams) : 0,
    totalThroughputKbps,
    securityIndex,
  };
}

export function buildTacticalGridExport(state: TacticalGridState): string {
  return JSON.stringify(
    {
      schema: 'apex-tactical-grid-v1',
      exportedAtIso: new Date().toISOString(),
      disclaimer:
        'Contains firewall metadata, non-secret key fingerprints, and connection stream telemetry only. No private key material is stored or exported.',
      summary: summarizeTacticalGrid(state),
      state,
    },
    null,
    2
  );
}
