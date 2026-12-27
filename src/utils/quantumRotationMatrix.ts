export type QuantumProtocolMode = 'quantum-primary' | 'rsa-4096-fallback';

export type CountdownUrgency = 'nominal' | 'imminent' | 'expired';

export type RotationIntervalOption = 15 | 60 | 120 | 180 | 300 | 900;

export const ROTATION_INTERVAL_OPTIONS: Array<{ seconds: RotationIntervalOption; label: string }> = [
  { seconds: 15, label: '15 sec (Rapid)' },
  { seconds: 60, label: '1 min' },
  { seconds: 120, label: '2 min' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 900, label: '15 min' },
];

export interface QuantumMatrixSlot {
  slotId: string;
  channelName: string;
  endpointLabel: string;
  primaryCipher: string;
  fallbackCipher: string;
  activeMode: QuantumProtocolMode;
  quantumKeyId: string;
  quantumFingerprint: string;
  rsaKeyId: string;
  rsaModulusBits: 4096;
  rsaPublicFingerprint: string;
  epoch: number;
  rotationIntervalSec: number;
  lastRotatedAtMs: number;
  nextRotationAtMs: number;
  autoRotateEnabled: boolean;
  rsaFallbackTestedAt?: string;
}

export interface QuantumRotationAuditEntry {
  id: string;
  slotId: string;
  channelName: string;
  action: 'quantum-rotation' | 'auto-rotation' | 'rsa-fallback-activated' | 'quantum-restored' | 'rsa-4096-verified';
  mode: QuantumProtocolMode;
  epoch: number;
  keyFingerprint: string;
  rsaFingerprint: string;
  timestamp: string;
  detail: string;
}

export interface RsaFallbackEnvelope {
  protocol: 'RSA-4096-OAEP-SHA512 + AES-256-GCM + RSA-PSS-SHA512';
  slotId: string;
  channelName: string;
  rsaKeyId: string;
  rsaModulusBits: 4096;
  rsaPublicFingerprint: string;
  wrappedDekBase64: string;
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
  pssSignatureBase64: string;
  sha256: string;
  sealedAt: string;
}

export const QUANTUM_SLOTS_STORAGE_KEY = 'apex_quantum_rotation_matrix_slots';
export const QUANTUM_LOGS_STORAGE_KEY = 'apex_quantum_rotation_matrix_logs';

export function createDefaultQuantumSlots(nowMs: number = Date.now()): QuantumMatrixSlot[] {
  const definitions: Array<{
    slotId: string;
    channelName: string;
    endpointLabel: string;
    primaryCipher: string;
    intervalSec: number;
    offsetRemainingSec: number;
    quantumKeyId: string;
    quantumFingerprint: string;
    rsaKeyId: string;
    rsaPublicFingerprint: string;
  }> = [
    {
      slotId: 'fortress-512-568-4013',
      channelName: 'Fortress Primary Voice & Override',
      endpointLabel: '512-568-4013',
      primaryCipher: 'ML-KEM-1024 + AES-256-GCM',
      intervalSec: 120,
      offsetRemainingSec: 94,
      quantumKeyId: 'QKM-4013-A9F2',
      quantumFingerprint: 'MLKEM1024:7C19-E4B0-88D2-3A11',
      rsaKeyId: 'RSA4096-4013-01',
      rsaPublicFingerprint: 'RSA4096:4F82-19C3-AA71-0E54',
    },
    {
      slotId: 'quantum-512-527-4086',
      channelName: 'Secondary AES-256 Direct Line',
      endpointLabel: '512-527-4086',
      primaryCipher: 'ML-KEM-1024 + ChaCha20-Poly1305',
      intervalSec: 180,
      offsetRemainingSec: 142,
      quantumKeyId: 'QKM-4086-B4D1',
      quantumFingerprint: 'MLKEM1024:2E90-41A7-55C8-9D04',
      rsaKeyId: 'RSA4096-4086-02',
      rsaPublicFingerprint: 'RSA4096:8D10-63F2-C419-7B20',
    },
    {
      slotId: 'hydra-gemini-4-h2',
      channelName: 'Hydra Multi-Headed × Gemini 4 H2',
      endpointLabel: '4-Head Core Engine',
      primaryCipher: 'ML-KEM-1024 + X25519 Hybrid',
      intervalSec: 300,
      offsetRemainingSec: 215,
      quantumKeyId: 'QKM-HYDRA-C8E5',
      quantumFingerprint: 'MLKEM1024:9A33-6F12-10B7-4E62',
      rsaKeyId: 'RSA4096-HYDRA-03',
      rsaPublicFingerprint: 'RSA4096:1C77-94E8-30B5-6D12',
    },
    {
      slotId: 'facebook-messenger-shield',
      channelName: 'Facebook & Messenger Shield',
      endpointLabel: 'Messenger / Facebook E2EE',
      primaryCipher: 'ML-KEM-1024 + Double Ratchet',
      intervalSec: 240,
      offsetRemainingSec: 176,
      quantumKeyId: 'QKM-SOCIAL-D2A7',
      quantumFingerprint: 'MLKEM1024:5B44-82D9-67E0-1C39',
      rsaKeyId: 'RSA4096-SOCIAL-04',
      rsaPublicFingerprint: 'RSA4096:6A50-22F9-8E41-3C97',
    },
    {
      slotId: 'tactical-radar-uplink',
      channelName: 'Tactical AES-256 Radar Telemetry',
      endpointLabel: 'Polar Perimeter Feed',
      primaryCipher: 'ML-KEM-1024 + HKDF-SHA512',
      intervalSec: 60,
      offsetRemainingSec: 48,
      quantumKeyId: 'QKM-RADAR-E6F0',
      quantumFingerprint: 'MLKEM1024:3D81-C054-92A6-7F18',
      rsaKeyId: 'RSA4096-RADAR-05',
      rsaPublicFingerprint: 'RSA4096:9E21-57A4-1B83-4D60',
    },
    {
      slotId: 'ein-gov-gateway',
      channelName: 'EIN 43-3387304 Secure Comms Gateway',
      endpointLabel: 'JBEG Sovereign Stream',
      primaryCipher: 'ML-KEM-1024 + HMAC-SHA512',
      intervalSec: 300,
      offsetRemainingSec: 264,
      quantumKeyId: 'QKM-EIN43-F1C9',
      quantumFingerprint: 'MLKEM1024:6F15-9E28-40D3-8A75',
      rsaKeyId: 'RSA4096-EIN43-06',
      rsaPublicFingerprint: 'RSA4096:3B98-71D0-52E6-9A04',
    },
  ];

  return definitions.map((d) => ({
    slotId: d.slotId,
    channelName: d.channelName,
    endpointLabel: d.endpointLabel,
    primaryCipher: d.primaryCipher,
    fallbackCipher: 'RSA-4096-OAEP-SHA512 + RSA-PSS',
    activeMode: 'quantum-primary',
    quantumKeyId: d.quantumKeyId,
    quantumFingerprint: d.quantumFingerprint,
    rsaKeyId: d.rsaKeyId,
    rsaModulusBits: 4096,
    rsaPublicFingerprint: d.rsaPublicFingerprint,
    epoch: 1,
    rotationIntervalSec: d.intervalSec,
    lastRotatedAtMs: nowMs - (d.intervalSec - d.offsetRemainingSec) * 1000,
    nextRotationAtMs: nowMs + d.offsetRemainingSec * 1000,
    autoRotateEnabled: true,
  }));
}

export function computeRemainingSeconds(nextRotationAtMs: number, nowMs: number = Date.now()): number {
  if (!Number.isFinite(nextRotationAtMs) || !Number.isFinite(nowMs)) return 0;
  const diffSec = Math.ceil((nextRotationAtMs - nowMs) / 1000);
  return Math.max(0, diffSec);
}

export function formatCountdownClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function getCountdownUrgency(
  remainingSeconds: number,
  intervalSeconds: number
): CountdownUrgency {
  if (remainingSeconds <= 0) return 'expired';
  const threshold = Math.min(20, Math.max(5, Math.floor(intervalSeconds * 0.2)));
  if (remainingSeconds <= threshold) return 'imminent';
  return 'nominal';
}

export function getRotationProgressPercent(
  remainingSeconds: number,
  intervalSeconds: number
): number {
  if (intervalSeconds <= 0) return 0;
  const ratio = (remainingSeconds / intervalSeconds) * 100;
  return Math.max(0, Math.min(100, Math.round(ratio)));
}

export function findDueAutoRotateSlots(
  slots: QuantumMatrixSlot[],
  nowMs: number = Date.now(),
  inFlightSlotIds: ReadonlySet<string> = new Set()
): QuantumMatrixSlot[] {
  return slots.filter((slot) => {
    if (!slot.autoRotateEnabled) return false;
    if (inFlightSlotIds.has(slot.slotId)) return false;
    return computeRemainingSeconds(slot.nextRotationAtMs, nowMs) === 0;
  });
}

export function applyIntervalChange(
  slots: QuantumMatrixSlot[],
  slotId: string,
  newIntervalSec: number,
  nowMs: number = Date.now()
): QuantumMatrixSlot[] {
  const clampedSec = Math.max(10, Math.min(86400, Math.floor(newIntervalSec)));
  return slots.map((slot) => {
    if (slot.slotId !== slotId) return slot;
    return {
      ...slot,
      rotationIntervalSec: clampedSec,
      lastRotatedAtMs: nowMs,
      nextRotationAtMs: nowMs + clampedSec * 1000,
    };
  });
}

export function filterQuantumMatrixSlots(
  slots: QuantumMatrixSlot[],
  options: {
    modeFilter?: 'all' | QuantumProtocolMode;
    searchQuery?: string;
  } = {}
): QuantumMatrixSlot[] {
  const { modeFilter = 'all', searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();

  return slots.filter((slot) => {
    if (modeFilter !== 'all' && slot.activeMode !== modeFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      slot.channelName,
      slot.slotId,
      slot.endpointLabel,
      slot.quantumKeyId,
      slot.rsaKeyId,
      slot.primaryCipher,
      slot.fallbackCipher,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function computeQuantumMatrixStats(
  slots: QuantumMatrixSlot[],
  auditLogs: QuantumRotationAuditEntry[],
  nowMs: number = Date.now()
): {
  totalChannels: number;
  quantumPrimaryCount: number;
  rsaFallbackCount: number;
  rsaReadyCount: number;
  shortestCountdownSec: number;
  totalRotations: number;
} {
  let quantumPrimaryCount = 0;
  let rsaFallbackCount = 0;
  let rsaReadyCount = 0;
  let shortestCountdownSec = slots.length > 0 ? Infinity : 0;

  for (const slot of slots) {
    if (slot.activeMode === 'quantum-primary') {
      quantumPrimaryCount += 1;
    } else {
      rsaFallbackCount += 1;
    }
    if (slot.rsaModulusBits === 4096 && slot.rsaPublicFingerprint) {
      rsaReadyCount += 1;
    }
    const rem = computeRemainingSeconds(slot.nextRotationAtMs, nowMs);
    if (rem < shortestCountdownSec) {
      shortestCountdownSec = rem;
    }
  }

  return {
    totalChannels: slots.length,
    quantumPrimaryCount,
    rsaFallbackCount,
    rsaReadyCount,
    shortestCountdownSec: shortestCountdownSec === Infinity ? 0 : shortestCountdownSec,
    totalRotations: slots.reduce((sum, s) => sum + s.epoch, 0) + auditLogs.length,
  };
}
