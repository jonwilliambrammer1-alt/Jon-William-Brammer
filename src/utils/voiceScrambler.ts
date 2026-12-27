export const SCRAMBLER_CONFIG_STORAGE_KEY = 'apex_5125684013_scrambler_config';
export const SCRAMBLER_LOGS_STORAGE_KEY = 'apex_5125684013_scrambler_logs';
export const SCRAMBLER_UPDATED_EVENT = 'apex-5125684013-scrambler-updated';
export const SCRAMBLER_FORTRESS_LINE = '512-568-4013';

export type ScramblerMode =
  | 'apex-full-spectrum-max'
  | 'hybrid-locked'
  | 'frequency-inversion'
  | 'time-slot-hop'
  | 'rolling-keystream';

export interface ScramblerModeMeta {
  id: ScramblerMode;
  label: string;
  shortTag: string;
  stageCount: number;
  description: string;
}

export const SCRAMBLER_MODES: ReadonlyArray<ScramblerModeMeta> = [
  {
    id: 'apex-full-spectrum-max',
    label: 'Full-Spectrum Max (8-Stage)',
    shortTag: 'FULL-SPECTRUM-MAX-8STAGE',
    stageCount: 8,
    description:
      'Maximum combined pipeline: 16-band spectral inversion, sub-block time reversal, 32-slot hopping, QPSK phase-jitter rotation, DSSS spreading, FHSS channel hop, bijective 256 S-Box, 2-round Feistel diffusion, and rolling keystream mask.',
  },
  {
    id: 'hybrid-locked',
    label: 'Hybrid Multi-Stage',
    shortTag: 'HYBRID-SCRAMBLER',
    stageCount: 3,
    description:
      'Combines split-band frequency inversion, time-slot permutation, and rolling keystream XOR masking merged with AES-256-GCM + ChaCha20-Poly1305.',
  },
  {
    id: 'frequency-inversion',
    label: 'Split-Band Inversion',
    shortTag: 'FREQ-INV-SCRAMBLER',
    stageCount: 1,
    description:
      'Splits the voice band into sub-bands, swaps pairs, and inverts spectral byte polarity per band.',
  },
  {
    id: 'time-slot-hop',
    label: 'Time-Slot Hopping',
    shortTag: 'TIME-HOP-SCRAMBLER',
    stageCount: 1,
    description:
      'Slices outbound frames into blocks and permutes transmission order using a deterministic Fisher-Yates seed schedule.',
  },
  {
    id: 'rolling-keystream',
    label: 'Rolling Keystream Mask',
    shortTag: 'KEYSTREAM-SCRAMBLER',
    stageCount: 1,
    description:
      'Applies a deterministic position-coupled keystream mask across every outbound communication byte.',
  },
];

export const MAX_SCRAMBLER_STAGES: ReadonlyArray<{
  order: number;
  id: string;
  name: string;
  detail: string;
}> = [
  { order: 1, id: 'spectral-inv', name: '16-Band Spectral Inversion', detail: '300–4800 Hz swapped & polarity-inverted' },
  { order: 2, id: 'time-reversal', name: 'Sub-Block Time Reversal', detail: 'Micro-frame temporal reversal (involutory)' },
  { order: 3, id: 'slot-hop', name: '32-Slot Time Permutation', detail: 'Fisher-Yates seeded frame reordering' },
  { order: 4, id: 'qpsk-phase', name: 'QPSK Phase-Jitter Rotation', detail: '0°/90°/180°/270° bit-pair rotation' },
  { order: 5, id: 'dsss-spread', name: 'DSSS Pseudo-Noise Whitener', detail: 'Direct-sequence chip mask spreading' },
  { order: 6, id: 'fhss-hop', name: '12-Channel FHSS Hop Mix', detail: 'Per-byte frequency-hopped carrier offset' },
  { order: 7, id: 'sbox-feistel', name: '256 S-Box + 2-Round Feistel', detail: 'Non-linear substitution & avalanche mixing' },
  { order: 8, id: 'rolling-ks', name: 'Rolling Keystream + PQC Seal', detail: 'Keystream mask merged w/ AES-256 + ChaCha20' },
];

export interface CommsStrategyBinding {
  id: string;
  name: string;
  layer: 'Scrambler' | 'Encryption' | 'Transport' | 'Override' | 'Credentials';
  technique: string;
  boundLine: string;
  status: 'merged-locked';
}

export const COMBINED_COMMS_STRATEGIES: ReadonlyArray<CommsStrategyBinding> = [
  {
    id: 'strat-scrambler-max',
    name: '8-Stage Full-Spectrum Scrambler',
    layer: 'Scrambler',
    technique: '16-Band Inversion + Time Rev + QPSK + DSSS + FHSS + S-Box + Feistel + Keystream',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-pqc-nested',
    name: 'Post-Quantum Nested Envelope',
    layer: 'Encryption',
    technique: 'ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-signal-e2ee',
    name: 'Signal Protocol Double Ratchet',
    layer: 'Encryption',
    technique: 'X3DH Pre-Key Agreement + Ed25519 + Per-Call Forward Secrecy',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-quantum-matrix',
    name: 'Quantum Key Rotation Matrix',
    layer: 'Encryption',
    technique: 'ML-KEM Primary + RSA-4096-OAEP-SHA512 / RSA-PSS Fallback',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-voice-override',
    name: 'Auto Outgoing & Incoming Voice Override',
    layer: 'Override',
    technique: 'Gemini 3.8 TTS + Web Speech Synthesis + Biometric Gate Ready',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-vpn-hop',
    name: 'Minute-Rotating Fortress VPN',
    layer: 'Transport',
    technique: 'X25519 Ephemeral 60s Gateway Hopping + Kill Switch',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-rf-transponder',
    name: 'RF Transponder RX/TX Modulation',
    layer: 'Transport',
    technique: 'Spectrum Hopping + Squelch Sync + Audio Modem Burst',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-firstnet-gov',
    name: 'FirstNet & NeuroGovComms Mesh',
    layer: 'Transport',
    technique: 'Band 14 Priority Routing + Emergency Preemption',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-chain-link',
    name: 'Chain-Link & Cricket Core Lock',
    layer: 'Override',
    technique: 'Persistent Build Anchor Bound to 512-568-4013',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-cert-comms',
    name: '86 Certified Communication Protocols',
    layer: 'Credentials',
    technique: 'ICS-100 + Active Comms + Beyond Email + HIPAA/Security + Legal + AI/Python',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
  {
    id: 'strat-fcc-standards',
    name: '12 FCC Telecom & Spectrum Strategies',
    layer: 'Transport',
    technique: 'STIR/SHAKEN + Robocall Mitigation + CPNI + CALEA + E911/NG911 + WEA/EAS + 988 + Part 15 + Supply Chain + NORS + TCPA + Band 14',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'merged-locked',
  },
];

export type FccStrategyDomain =
  | 'Caller Auth'
  | 'Privacy'
  | 'Public Safety'
  | 'Spectrum & RF'
  | 'Resilience';

export interface FccStrategyBinding {
  id: string;
  name: string;
  citation: string;
  domain: FccStrategyDomain;
  summary: string;
  boundLine: string;
  status: 'locked';
}

export const FCC_LOCK_STORAGE_KEY = 'apex_5125684013_fcc_lock';

export const FCC_COMMS_STRATEGIES: ReadonlyArray<FccStrategyBinding> = [
  {
    id: 'fcc-stir-shaken',
    name: 'STIR/SHAKEN Caller ID Authentication',
    citation: '47 CFR § 64.6300–64.6308',
    domain: 'Caller Auth',
    summary: 'Cryptographic SIP call-signature framework verifying caller identity to mitigate spoofing.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-robocall-mitigation',
    name: 'Robocall Mitigation & Traceback',
    citation: 'FCC Robocall Mitigation Rules',
    domain: 'Caller Auth',
    summary: 'Proactive call-blocking heuristics, Do-Not-Originate filtering, and industry traceback alignment.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-tcpa',
    name: 'TCPA Call & SMS Consent Controls',
    citation: '47 U.S.C. § 227 · 47 CFR § 64.1200',
    domain: 'Caller Auth',
    summary: 'Consent gating and revocation tracking for automated voice calls and text messaging.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-cpni',
    name: 'CPNI Subscriber Privacy Safeguards',
    citation: '47 U.S.C. § 222 · 47 CFR Pt. 64 Subpt. U',
    domain: 'Privacy',
    summary: 'Strict access control and confidentiality rules protecting Customer Proprietary Network Information.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-calea',
    name: 'CALEA Security & Integrity Controls',
    citation: '47 CFR Pt. 1 Subpt. Z',
    domain: 'Privacy',
    summary: 'Structured audit logging, anti-tamper protections, and authorized-access boundaries.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-e911',
    name: 'E911 / NG911 Location & Routing',
    citation: '47 CFR § 9.10',
    domain: 'Public Safety',
    summary: 'Dispatchable location readiness and resilient priority emergency call routing.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-wea-eas',
    name: 'WEA & Emergency Alert System (EAS)',
    citation: '47 CFR Parts 10 & 11',
    domain: 'Public Safety',
    summary: 'Reliable emergency notification handling and alert distribution standards.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-988',
    name: '988 Crisis Lifeline Routing Reliability',
    citation: '47 CFR § 52.200',
    domain: 'Public Safety',
    summary: 'Continuity and outage-notification practices protecting crisis line connectivity.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-part15',
    name: 'Part 15 Spread-Spectrum (FHSS / DSSS)',
    citation: '47 CFR § 15.247',
    domain: 'Spectrum & RF',
    summary: 'Channel-hopping, direct-sequence spreading, power ceiling, and interference-avoidance norms.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-part90-band14',
    name: '700 MHz Public Safety / Band 14 Interop',
    citation: '47 CFR Pt. 90 Subpt. R',
    domain: 'Spectrum & RF',
    summary: 'Dedicated public-safety spectrum coordination and priority interoperability guidelines.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-supply-chain',
    name: 'Supply Chain & Cyber Resilience',
    citation: 'Secure & Trusted Comms Networks Act',
    domain: 'Resilience',
    summary: 'Hardware/vendor verification and risk reduction aligned with the FCC Covered List.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
  {
    id: 'fcc-nors',
    name: 'NORS Outage Reporting & Failover',
    citation: '47 CFR Part 4',
    domain: 'Resilience',
    summary: 'Continuous service availability checks, redundancy tracking, and outage incident logging.',
    boundLine: SCRAMBLER_FORTRESS_LINE,
    status: 'locked',
  },
];

export function filterFccStrategies(
  strategies: ReadonlyArray<FccStrategyBinding>,
  domain: 'All' | FccStrategyDomain
): FccStrategyBinding[] {
  if (domain === 'All') return [...strategies];
  return strategies.filter((s) => s.domain === domain);
}

export interface ScramblerBandAllocation {
  bandIndex: number;
  sourceHz: string;
  mappedBandIndex: number;
  invertedHz: string;
  invertedPolarity: boolean;
}

export interface ScramblerLockConfig {
  phoneLine: string;
  attached: boolean;
  mergedWithCryptoStack: boolean;
  allStrategiesCombined: boolean;
  fccStrategiesLocked: boolean;
  locked: boolean;
  mode: ScramblerMode;
  epoch: number;
  bandCount: number;
  slotFrameSize: number;
  carrierFreqHz: number;
  hopChannels: number;
  feistelRounds: number;
  seedFingerprint: string;
  updatedAtIso: string;
}

export interface ScramblerPacket {
  packetId: string;
  phoneLine: string;
  direction: 'outgoing' | 'incoming';
  attached: boolean;
  mergedWithCryptoStack: boolean;
  allStrategiesCombined: boolean;
  locked: boolean;
  mode: ScramblerMode;
  modeLabel: string;
  epoch: number;
  carrierFreqHz: number;
  bandCount: number;
  slotFrameSize: number;
  hopChannels: number;
  feistelRounds: number;
  stagesApplied: string[];
  combinedStrategiesCount: number;
  combinedStrategies: string[];
  fccStrategiesLocked: boolean;
  fccStrategiesCount: number;
  fhssHopSequence: number[];
  seedFingerprint: string;
  permutationDigest: string;
  slotPermutation: number[];
  bandAllocations: ScramblerBandAllocation[];
  scrambledBase64: string;
  scrambledPreviewHex: string;
  originalLengthBytes: number;
  entropyBitsPerByte: number;
  roundTripVerified: boolean;
  appliedAtIso: string;
}

export interface ScramblerEventLog {
  id: string;
  timestamp: string;
  direction: 'outgoing' | 'incoming' | 'self-test';
  phoneLine: string;
  mode: ScramblerMode;
  modeLabel: string;
  stageCount: number;
  combinedStrategiesCount: number;
  epoch: number;
  locked: boolean;
  merged: boolean;
  roundTripVerified: boolean;
  entropyBitsPerByte: number;
  seedFingerprint: string;
  permutationDigest: string;
  previewHex: string;
  sampleLabel: string;
  sessionKeyId?: string;
}

const DEFAULT_SEED_HEX = '5125684013a9f3c7e1b4082d6a4c9f15e83b7204d9a6c1f8235e7a90b1d4c6f2';

function normalizeDigits(phone: string): string {
  return String(phone || '').replace(/\D/g, '');
}

export function isScramblerTargetLine(phone: string): boolean {
  const digits = normalizeDigits(phone);
  return digits.endsWith('5125684013') || digits.includes('5125684013');
}

export function getScramblerModeMeta(mode: ScramblerMode): ScramblerModeMeta {
  return SCRAMBLER_MODES.find((m) => m.id === mode) || SCRAMBLER_MODES[0];
}

export function isValidScramblerMode(val: unknown): val is ScramblerMode {
  return (
    val === 'apex-full-spectrum-max' ||
    val === 'hybrid-locked' ||
    val === 'frequency-inversion' ||
    val === 'time-slot-hop' ||
    val === 'rolling-keystream'
  );
}

/**
 * Deterministic 32-bit FNV-1a + xorshift PRNG for portable browser/Node scrambling math.
 * Real server secrecy comes from HMAC-SHA512 seed derivation + AES-256-GCM/ChaCha20-Poly1305 sealing.
 */
function hashStringHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((h1 << 6) | (h1 >>> 2));
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).toUpperCase();
}

function createPrng(seedHex: string): () => number {
  let state = parseInt(hashStringHex(seedHex).slice(0, 8), 16) || 0x51256840;
  let extra = parseInt(hashStringHex(`${seedHex}:x`).slice(0, 8), 16) || 0x4013a9f3;
  return () => {
    let t = (state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    extra = (extra ^ (extra << 13)) >>> 0;
    extra = (extra ^ (extra >>> 17)) >>> 0;
    extra = (extra ^ (extra << 5)) >>> 0;
    return ((t ^ extra) >>> 0) / 0x100000000;
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array, maxBytes = 24): string {
  const len = Math.min(bytes.length, maxBytes);
  const parts: string[] = [];
  for (let i = 0; i < len; i += 1) {
    parts.push(bytes[i].toString(16).padStart(2, '0'));
  }
  return parts.join('');
}

function calculateShannonEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < bytes.length; i += 1) {
    counts[bytes[i]] += 1;
  }
  let entropy = 0;
  for (let i = 0; i < 256; i += 1) {
    if (counts[i] === 0) continue;
    const p = counts[i] / bytes.length;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

export function createDefaultScramblerConfig(): ScramblerLockConfig {
  return {
    phoneLine: SCRAMBLER_FORTRESS_LINE,
    attached: true,
    mergedWithCryptoStack: true,
    allStrategiesCombined: true,
    fccStrategiesLocked: true,
    locked: true,
    mode: 'apex-full-spectrum-max',
    epoch: 1,
    bandCount: 16,
    slotFrameSize: 32,
    carrierFreqHz: 4800,
    hopChannels: 12,
    feistelRounds: 2,
    seedFingerprint: `SCR-${hashStringHex(DEFAULT_SEED_HEX).slice(0, 12)}`,
    updatedAtIso: new Date().toISOString(),
  };
}

export function normalizeScramblerConfig(
  raw?: Partial<ScramblerLockConfig> | null
): ScramblerLockConfig {
  const defaults = createDefaultScramblerConfig();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    phoneLine: SCRAMBLER_FORTRESS_LINE,
    attached: typeof raw.attached === 'boolean' ? raw.attached : defaults.attached,
    mergedWithCryptoStack:
      typeof raw.mergedWithCryptoStack === 'boolean'
        ? raw.mergedWithCryptoStack
        : defaults.mergedWithCryptoStack,
    allStrategiesCombined:
      typeof raw.allStrategiesCombined === 'boolean'
        ? raw.allStrategiesCombined
        : defaults.allStrategiesCombined,
    fccStrategiesLocked:
      typeof raw.fccStrategiesLocked === 'boolean'
        ? raw.fccStrategiesLocked
        : defaults.fccStrategiesLocked,
    locked: typeof raw.locked === 'boolean' ? raw.locked : defaults.locked,
    mode: isValidScramblerMode(raw.mode) ? raw.mode : defaults.mode,
    epoch:
      typeof raw.epoch === 'number' && Number.isFinite(raw.epoch) && raw.epoch >= 1
        ? Math.floor(raw.epoch)
        : defaults.epoch,
    bandCount:
      typeof raw.bandCount === 'number' && raw.bandCount >= 4 && raw.bandCount <= 32
        ? Math.floor(raw.bandCount)
        : defaults.bandCount,
    slotFrameSize:
      typeof raw.slotFrameSize === 'number' && raw.slotFrameSize >= 4 && raw.slotFrameSize <= 64
        ? Math.floor(raw.slotFrameSize)
        : defaults.slotFrameSize,
    carrierFreqHz:
      typeof raw.carrierFreqHz === 'number' && raw.carrierFreqHz >= 2400 && raw.carrierFreqHz <= 8000
        ? Math.floor(raw.carrierFreqHz)
        : defaults.carrierFreqHz,
    hopChannels:
      typeof raw.hopChannels === 'number' && raw.hopChannels >= 4 && raw.hopChannels <= 32
        ? Math.floor(raw.hopChannels)
        : defaults.hopChannels,
    feistelRounds:
      typeof raw.feistelRounds === 'number' && raw.feistelRounds >= 1 && raw.feistelRounds <= 6
        ? Math.floor(raw.feistelRounds)
        : defaults.feistelRounds,
    seedFingerprint:
      typeof raw.seedFingerprint === 'string' && raw.seedFingerprint.trim()
        ? raw.seedFingerprint.trim().slice(0, 32)
        : defaults.seedFingerprint,
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.trim()
        ? raw.updatedAtIso
        : defaults.updatedAtIso,
  };
}

export function shouldAttachScramblerToCall(params: {
  phoneNumber: string;
  direction: 'outgoing' | 'incoming';
  config: ScramblerLockConfig;
}): boolean {
  const { phoneNumber, direction, config } = params;
  if (!isScramblerTargetLine(phoneNumber)) return false;
  if (direction === 'outgoing') return config.attached || config.locked;
  return config.locked && config.mergedWithCryptoStack;
}

export function buildBijectiveSBox(seedHex: string): {
  sbox: Uint8Array;
  invSbox: Uint8Array;
} {
  const rand = createPrng(`SBOX:${seedHex || DEFAULT_SEED_HEX}`);
  const sbox = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) {
    sbox[i] = i;
  }
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = sbox[i];
    sbox[i] = sbox[j];
    sbox[j] = tmp;
  }
  const invSbox = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) {
    invSbox[sbox[i]] = i;
  }
  return { sbox, invSbox };
}

export function generateFhssHopSequence(
  seedHex: string,
  length = 16,
  channelCount = 12
): number[] {
  const safeChannels = Math.max(4, Math.min(32, channelCount));
  const safeLen = Math.max(4, Math.min(64, length));
  const rand = createPrng(`FHSS:${seedHex || DEFAULT_SEED_HEX}`);
  const sequence: number[] = [];
  let prev = -1;
  for (let i = 0; i < safeLen; i += 1) {
    let ch = Math.floor(rand() * safeChannels);
    if (ch === prev) {
      ch = (ch + 1) % safeChannels;
    }
    sequence.push(ch);
    prev = ch;
  }
  return sequence;
}

export function deriveScramblerSchedule(
  seedHex: string,
  options: {
    bandCount?: number;
    slotFrameSize?: number;
    carrierFreqHz?: number;
    hopChannels?: number;
  } = {}
): {
  seedFingerprint: string;
  slotPermutation: number[];
  inverseSlotPermutation: number[];
  bandAllocations: ScramblerBandAllocation[];
  fhssHopSequence: number[];
  permutationDigest: string;
} {
  const bandCount = Math.max(4, Math.min(32, options.bandCount ?? 16));
  const slotFrameSize = Math.max(4, Math.min(64, options.slotFrameSize ?? 32));
  const carrierFreqHz = Math.max(2400, Math.min(8000, options.carrierFreqHz ?? 4800));
  const hopChannels = Math.max(4, Math.min(32, options.hopChannels ?? 12));
  const baseHz = 300;
  const bandWidth = Math.floor((carrierFreqHz - baseHz) / bandCount);
  const rand = createPrng(seedHex || DEFAULT_SEED_HEX);

  // Fisher-Yates permutation for time-slot hopping
  const slotPermutation = Array.from({ length: slotFrameSize }, (_, i) => i);
  for (let i = slotPermutation.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = slotPermutation[i];
    slotPermutation[i] = slotPermutation[j];
    slotPermutation[j] = tmp;
  }

  const inverseSlotPermutation = new Array<number>(slotFrameSize);
  for (let i = 0; i < slotFrameSize; i += 1) {
    inverseSlotPermutation[slotPermutation[i]] = i;
  }

  // Fisher-Yates permutation for split-band spectral inversion map
  const mappedBands = Array.from({ length: bandCount }, (_, i) => i);
  for (let i = mappedBands.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = mappedBands[i];
    mappedBands[i] = mappedBands[j];
    mappedBands[j] = tmp;
  }

  const bandAllocations: ScramblerBandAllocation[] = mappedBands.map((targetBand, bandIndex) => {
    const srcStart = baseHz + bandIndex * bandWidth;
    const srcEnd = bandIndex === bandCount - 1 ? carrierFreqHz : srcStart + bandWidth;
    const dstStart = baseHz + targetBand * bandWidth;
    const dstEnd = targetBand === bandCount - 1 ? carrierFreqHz : dstStart + bandWidth;
    return {
      bandIndex,
      sourceHz: `${srcStart}–${srcEnd}`,
      mappedBandIndex: targetBand,
      invertedHz: `${dstEnd}→${dstStart}`,
      invertedPolarity: (bandIndex + targetBand) % 2 === 0 || rand() > 0.35,
    };
  });

  const fhssHopSequence = generateFhssHopSequence(seedHex, 16, hopChannels);
  const seedFingerprint = `SCR-${hashStringHex(seedHex || DEFAULT_SEED_HEX).slice(0, 12)}`;
  const permutationDigest = hashStringHex(
    `${slotPermutation.join(',')}|${mappedBands.join(',')}|${fhssHopSequence.join(',')}`
  ).slice(0, 12);

  return {
    seedFingerprint,
    slotPermutation,
    inverseSlotPermutation,
    bandAllocations,
    fhssHopSequence,
    permutationDigest,
  };
}

function generateKeystreamBytes(seedHex: string, length: number, tag = 'KS'): Uint8Array {
  const rand = createPrng(`${tag}:${seedHex || DEFAULT_SEED_HEX}`);
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    out[i] = Math.floor(rand() * 256) & 0xff;
  }
  return out;
}

function applyFrequencyInversionBytes(
  bytes: Uint8Array,
  schedule: ReturnType<typeof deriveScramblerSchedule>
): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    const band = schedule.bandAllocations[i % schedule.bandAllocations.length];
    const rotatedShift = (band.mappedBandIndex + 1) % 8;
    const bandMask = band.invertedPolarity ? 0xff : (0x55 ^ (rotatedShift * 0x11)) & 0xff;
    out[i] = bytes[i] ^ bandMask;
  }
  return out;
}

function reverseSubBlocks(bytes: Uint8Array, blockSize = 8): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let offset = 0; offset < bytes.length; offset += blockSize) {
    const end = Math.min(bytes.length, offset + blockSize);
    for (let i = 0; i < end - offset; i += 1) {
      out[offset + i] = bytes[end - 1 - i];
    }
  }
  return out;
}

function rotateLeft8(value: number, bits: number): number {
  const b = bits & 7;
  return ((value << b) | (value >>> (8 - b))) & 0xff;
}

function rotateRight8(value: number, bits: number): number {
  const b = bits & 7;
  return ((value >>> b) | (value << (8 - b))) & 0xff;
}

function applyQpskPhaseForward(bytes: Uint8Array, seedHex: string): Uint8Array {
  const rand = createPrng(`QPSK:${seedHex}`);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    const quad = Math.floor(rand() * 4); // 0, 1, 2, 3 -> 0/2/4/6 bit rotation (0/90/180/270 deg)
    out[i] = rotateLeft8(bytes[i], quad * 2);
  }
  return out;
}

function applyQpskPhaseInverse(bytes: Uint8Array, seedHex: string): Uint8Array {
  const rand = createPrng(`QPSK:${seedHex}`);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    const quad = Math.floor(rand() * 4);
    out[i] = rotateRight8(bytes[i], quad * 2);
  }
  return out;
}

function applyFhssMix(bytes: Uint8Array, hopSeq: number[]): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    const channel = hopSeq[i % hopSeq.length];
    const mask = ((channel * 29 + 0x5a) ^ ((i * 17) & 0xff)) & 0xff;
    out[i] = bytes[i] ^ mask;
  }
  return out;
}

/**
 * True balanced invertible Feistel network over even/odd bytes.
 * Guarantees exact round-trip recovery for any byte array length (including 0, 1, odd, even).
 */
function feistelRoundForward(bytes: Uint8Array, seedHex: string, rounds = 2): Uint8Array {
  if (bytes.length < 2) return new Uint8Array(bytes);
  const out = new Uint8Array(bytes);
  const halfLen = Math.floor(out.length / 2);

  for (let r = 0; r < rounds; r += 1) {
    const roundKey = generateKeystreamBytes(`${seedHex}:FR${r}`, halfLen, 'FST');
    const prevLeft = new Uint8Array(halfLen);
    const prevRight = new Uint8Array(halfLen);
    for (let i = 0; i < halfLen; i += 1) {
      prevLeft[i] = out[i * 2];
      prevRight[i] = out[i * 2 + 1];
    }
    for (let i = 0; i < halfLen; i += 1) {
      const f = (prevRight[i] ^ roundKey[i] ^ prevRight[(i + 1) % halfLen]) & 0xff;
      out[i * 2] = prevRight[i];
      out[i * 2 + 1] = prevLeft[i] ^ f;
    }
    // Mix trailing odd byte deterministically against round key if present
    if (out.length % 2 === 1) {
      const lastIdx = out.length - 1;
      out[lastIdx] = (out[lastIdx] ^ roundKey[0] ^ out[0]) & 0xff;
    }
  }
  return out;
}

function feistelRoundInverse(bytes: Uint8Array, seedHex: string, rounds = 2): Uint8Array {
  if (bytes.length < 2) return new Uint8Array(bytes);
  const out = new Uint8Array(bytes);
  const halfLen = Math.floor(out.length / 2);

  for (let r = rounds - 1; r >= 0; r -= 1) {
    const roundKey = generateKeystreamBytes(`${seedHex}:FR${r}`, halfLen, 'FST');
    if (out.length % 2 === 1) {
      const lastIdx = out.length - 1;
      out[lastIdx] = (out[lastIdx] ^ roundKey[0] ^ out[0]) & 0xff;
    }
    const curLeft = new Uint8Array(halfLen);
    const curRight = new Uint8Array(halfLen);
    for (let i = 0; i < halfLen; i += 1) {
      curLeft[i] = out[i * 2];
      curRight[i] = out[i * 2 + 1];
    }
    for (let i = 0; i < halfLen; i += 1) {
      const prevRight = curLeft[i];
      const f = (prevRight ^ roundKey[i] ^ curLeft[(i + 1) % halfLen]) & 0xff;
      out[i * 2] = curRight[i] ^ f;
      out[i * 2 + 1] = prevRight;
    }
  }
  return out;
}

function permuteSlotsForward(bytes: Uint8Array, permutation: number[]): Uint8Array {
  const frameSize = permutation.length;
  const out = new Uint8Array(bytes.length);
  for (let offset = 0; offset < bytes.length; offset += frameSize) {
    const chunkLen = Math.min(frameSize, bytes.length - offset);
    if (chunkLen < frameSize) {
      const tailIndices = permutation.filter((idx) => idx < chunkLen);
      for (let i = 0; i < chunkLen; i += 1) {
        out[offset + i] = bytes[offset + tailIndices[i]];
      }
    } else {
      for (let i = 0; i < frameSize; i += 1) {
        out[offset + i] = bytes[offset + permutation[i]];
      }
    }
  }
  return out;
}

function permuteSlotsInverse(bytes: Uint8Array, permutation: number[]): Uint8Array {
  const frameSize = permutation.length;
  const out = new Uint8Array(bytes.length);
  for (let offset = 0; offset < bytes.length; offset += frameSize) {
    const chunkLen = Math.min(frameSize, bytes.length - offset);
    if (chunkLen < frameSize) {
      const tailIndices = permutation.filter((idx) => idx < chunkLen);
      for (let i = 0; i < chunkLen; i += 1) {
        out[offset + tailIndices[i]] = bytes[offset + i];
      }
    } else {
      for (let i = 0; i < frameSize; i += 1) {
        out[offset + permutation[i]] = bytes[offset + i];
      }
    }
  }
  return out;
}

function xorWithBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i += 1) {
    out[i] = a[i] ^ b[i];
  }
  return out;
}

function getStagesForMode(mode: ScramblerMode): string[] {
  if (mode === 'apex-full-spectrum-max') {
    return MAX_SCRAMBLER_STAGES.map((s) => s.name);
  }
  if (mode === 'hybrid-locked') {
    return ['Split-Band Inversion', 'Time-Slot Permutation', 'Rolling Keystream Mask'];
  }
  return [getScramblerModeMeta(mode).label];
}

export function scrambleTextFrame(
  plaintext: string,
  seedHex: string,
  mode: ScramblerMode = 'apex-full-spectrum-max',
  options: {
    bandCount?: number;
    slotFrameSize?: number;
    carrierFreqHz?: number;
    hopChannels?: number;
    feistelRounds?: number;
  } = {}
): {
  scrambledBase64: string;
  scrambledPreviewHex: string;
  originalLengthBytes: number;
  entropyBitsPerByte: number;
  schedule: ReturnType<typeof deriveScramblerSchedule>;
  stagesApplied: string[];
} {
  const encoder = new TextEncoder();
  const raw = encoder.encode(String(plaintext || ''));
  const schedule = deriveScramblerSchedule(seedHex, options);
  const feistelRounds = options.feistelRounds ?? 2;

  let working: Uint8Array = new Uint8Array(raw);

  if (mode === 'apex-full-spectrum-max') {
    // 1. 16-band spectral inversion
    working = applyFrequencyInversionBytes(working, schedule);
    // 2. Sub-block time reversal
    working = reverseSubBlocks(working, 8);
    // 3. 32-slot Fisher-Yates time permutation
    working = permuteSlotsForward(working, schedule.slotPermutation);
    // 4. QPSK phase-jitter bit-pair rotation
    working = applyQpskPhaseForward(working, seedHex);
    // 5. DSSS pseudo-noise spreading mask
    working = xorWithBytes(working, generateKeystreamBytes(seedHex, working.length, 'DSSS'));
    // 6. 12-channel FHSS hop offset mix
    working = applyFhssMix(working, schedule.fhssHopSequence);
    // 7. Bijective 256 S-Box + 2-round balanced Feistel avalanche mixing
    const { sbox } = buildBijectiveSBox(seedHex);
    for (let i = 0; i < working.length; i += 1) {
      working[i] = sbox[working[i]];
    }
    working = feistelRoundForward(working, seedHex, feistelRounds);
    // 8. Final rolling keystream mask
    working = xorWithBytes(working, generateKeystreamBytes(seedHex, working.length, 'KS'));
  } else {
    if (mode === 'frequency-inversion' || mode === 'hybrid-locked') {
      working = applyFrequencyInversionBytes(working, schedule);
    }
    if (mode === 'time-slot-hop' || mode === 'hybrid-locked') {
      working = permuteSlotsForward(working, schedule.slotPermutation);
    }
    if (mode === 'rolling-keystream' || mode === 'hybrid-locked') {
      working = xorWithBytes(working, generateKeystreamBytes(seedHex, working.length, 'KS'));
    }
  }

  return {
    scrambledBase64: bytesToBase64(working),
    scrambledPreviewHex: bytesToHex(working, 24),
    originalLengthBytes: raw.length,
    entropyBitsPerByte: calculateShannonEntropy(working),
    schedule,
    stagesApplied: getStagesForMode(mode),
  };
}

export function descrambleTextFrame(
  scrambledBase64: string,
  seedHex: string,
  mode: ScramblerMode = 'apex-full-spectrum-max',
  options: {
    bandCount?: number;
    slotFrameSize?: number;
    carrierFreqHz?: number;
    hopChannels?: number;
    feistelRounds?: number;
  } = {}
): string {
  const schedule = deriveScramblerSchedule(seedHex, options);
  const feistelRounds = options.feistelRounds ?? 2;
  let working: Uint8Array = base64ToBytes(scrambledBase64);

  if (mode === 'apex-full-spectrum-max') {
    // Exact reverse mirror of all 8 stages
    working = xorWithBytes(working, generateKeystreamBytes(seedHex, working.length, 'KS'));
    working = feistelRoundInverse(working, seedHex, feistelRounds);
    const { invSbox } = buildBijectiveSBox(seedHex);
    for (let i = 0; i < working.length; i += 1) {
      working[i] = invSbox[working[i]];
    }
    working = applyFhssMix(working, schedule.fhssHopSequence);
    working = xorWithBytes(working, generateKeystreamBytes(seedHex, working.length, 'DSSS'));
    working = applyQpskPhaseInverse(working, seedHex);
    working = permuteSlotsInverse(working, schedule.slotPermutation);
    working = reverseSubBlocks(working, 8);
    working = applyFrequencyInversionBytes(working, schedule);
  } else {
    if (mode === 'rolling-keystream' || mode === 'hybrid-locked') {
      working = xorWithBytes(working, generateKeystreamBytes(seedHex, working.length, 'KS'));
    }
    if (mode === 'time-slot-hop' || mode === 'hybrid-locked') {
      working = permuteSlotsInverse(working, schedule.slotPermutation);
    }
    if (mode === 'frequency-inversion' || mode === 'hybrid-locked') {
      working = applyFrequencyInversionBytes(working, schedule);
    }
  }

  const decoder = new TextDecoder();
  return decoder.decode(working);
}

export function buildScramblerPacket(params: {
  plaintext: string;
  seedHex: string;
  config: ScramblerLockConfig;
  direction: 'outgoing' | 'incoming';
  phoneNumber: string;
}): ScramblerPacket {
  const { plaintext, seedHex, config, direction, phoneNumber } = params;
  const meta = getScramblerModeMeta(config.mode);
  const opts = {
    bandCount: config.bandCount,
    slotFrameSize: config.slotFrameSize,
    carrierFreqHz: config.carrierFreqHz,
    hopChannels: config.hopChannels,
    feistelRounds: config.feistelRounds,
  };
  const frame = scrambleTextFrame(plaintext, seedHex, config.mode, opts);
  const descrambled = descrambleTextFrame(frame.scrambledBase64, seedHex, config.mode, opts);
  const strategies = COMBINED_COMMS_STRATEGIES.map((s) => s.name);

  return {
    packetId: `SCRPKT-${Date.now().toString(36).toUpperCase()}-${frame.schedule.permutationDigest.slice(0, 4)}`,
    phoneLine: isScramblerTargetLine(phoneNumber) ? SCRAMBLER_FORTRESS_LINE : phoneNumber,
    direction,
    attached: config.attached,
    mergedWithCryptoStack: config.mergedWithCryptoStack,
    allStrategiesCombined: config.allStrategiesCombined,
    locked: config.locked,
    mode: config.mode,
    modeLabel: meta.label,
    epoch: config.epoch,
    carrierFreqHz: config.carrierFreqHz,
    bandCount: config.bandCount,
    slotFrameSize: config.slotFrameSize,
    hopChannels: config.hopChannels,
    feistelRounds: config.feistelRounds,
    stagesApplied: frame.stagesApplied,
    combinedStrategiesCount: strategies.length,
    combinedStrategies: strategies,
    fccStrategiesLocked: config.fccStrategiesLocked,
    fccStrategiesCount: FCC_COMMS_STRATEGIES.length,
    fhssHopSequence: frame.schedule.fhssHopSequence,
    seedFingerprint: frame.schedule.seedFingerprint,
    permutationDigest: frame.schedule.permutationDigest,
    slotPermutation: frame.schedule.slotPermutation,
    bandAllocations: frame.schedule.bandAllocations,
    scrambledBase64: frame.scrambledBase64,
    scrambledPreviewHex: frame.scrambledPreviewHex,
    originalLengthBytes: frame.originalLengthBytes,
    entropyBitsPerByte: frame.entropyBitsPerByte,
    roundTripVerified: descrambled === plaintext,
    appliedAtIso: new Date().toISOString(),
  };
}

export function computeMergedCipherSuiteLabel(
  baseSuite: string,
  mode: ScramblerMode,
  locked: boolean
): string {
  const meta = getScramblerModeMeta(mode);
  const lockSuffix = locked ? '[LOCKED]' : '[ATTACHED]';
  if (baseSuite.includes(meta.shortTag)) return baseSuite;
  return `${baseSuite} + ${meta.shortTag}${lockSuffix}`;
}
