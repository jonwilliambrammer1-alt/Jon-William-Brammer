import {
  SCRAMBLER_FORTRESS_LINE,
  isScramblerTargetLine,
  type ScramblerMode,
} from './voiceScrambler.ts';

export const GOV_TRACKER_LINE = SCRAMBLER_FORTRESS_LINE;
export const GOV_TRACKER_CONFIG_STORAGE_KEY = 'apex_5125684013_gov_tracker_config';
export const GOV_TRACKER_EVENTS_STORAGE_KEY = 'apex_5125684013_gov_tracker_events';
export const GOV_TRACKER_AI_REPORTS_STORAGE_KEY = 'apex_5125684013_gov_tracker_ai_reports';
export const GOV_TRACKER_UPDATED_EVENT = 'apex-5125684013-gov-tracker-updated';
export const GOV_TRACKER_GENESIS_HASH =
  '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000';

export type GovClassificationTier =
  | 'UNCLASSIFIED // FOUO'
  | 'CUI // SP-PRVCY'
  | 'SECRET // NOFORN'
  | 'TOP SECRET // SCI';

export type GovCipherProfile =
  | 'cnsa2-triple-layer'
  | 'fips140-3-dual-aead'
  | 'pqc-hybrid-envelope';

export type GovTrackerEventType =
  | 'seal-and-track'
  | 'verify-ok'
  | 'tamper-detected'
  | 'key-rotation'
  | 'ai-analysis'
  | 'policy-lock'
  | 'line-mismatch-blocked';

export interface GovCipherProfileMeta {
  id: GovCipherProfile;
  label: string;
  suiteSummary: string;
  kdf: string;
  mac: string;
  alignmentNote: string;
}

export const GOV_CIPHER_PROFILES: ReadonlyArray<GovCipherProfileMeta> = [
  {
    id: 'cnsa2-triple-layer',
    label: 'CNSA-2.0 Aligned Triple-Layer',
    suiteSummary: '8-Stage Scrambler + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512',
    kdf: 'HKDF-SHA384',
    mac: 'HMAC-SHA512',
    alignmentNote: 'CNSA 2.0 / FIPS 140-3 aligned algorithmic profile',
  },
  {
    id: 'fips140-3-dual-aead',
    label: 'FIPS 140-3 Dual-AEAD',
    suiteSummary: '8-Stage Scrambler + Dual AES-256-GCM + HMAC-SHA384',
    kdf: 'HKDF-SHA384',
    mac: 'HMAC-SHA384',
    alignmentNote: 'Dual-pass authenticated encryption with independent nonces',
  },
  {
    id: 'pqc-hybrid-envelope',
    label: 'Hybrid PQC-Ready Envelope',
    suiteSummary: '8-Stage Scrambler + AES-256-GCM + ChaCha20-Poly1305 + SHA-384 Chain',
    kdf: 'HKDF-SHA512',
    mac: 'HMAC-SHA512',
    alignmentNote: 'Composite key schedule ready for post-quantum KEM wrapping',
  },
];

export const GOV_CLASSIFICATION_TIERS: ReadonlyArray<GovClassificationTier> = [
  'UNCLASSIFIED // FOUO',
  'CUI // SP-PRVCY',
  'SECRET // NOFORN',
  'TOP SECRET // SCI',
];

export interface GovTrackerConfig {
  lockedLine: string;
  lineLocked: boolean;
  classificationTier: GovClassificationTier;
  cipherProfile: GovCipherProfile;
  scramblerMode: ScramblerMode;
  autoFeedAi: boolean;
  keyEpoch: number;
  strictLineEnforcement: boolean;
  keyFingerprint: string;
  updatedAtIso: string;
}

export interface GovCryptoEnvelope {
  envelopeId: string;
  lockedLine: string;
  direction: 'outgoing' | 'incoming';
  classificationTier: GovClassificationTier;
  cipherProfile: GovCipherProfile;
  cipherSuiteLabel: string;
  kdf: string;
  keyEpoch: number;
  scramblerMode: ScramblerMode;
  scramblerStages: string[];
  seedFingerprint: string;
  permutationDigest: string;
  entropyBitsPerByte: number;
  originalLengthBytes: number;
  ivLayer1: string;
  authTagLayer1: string;
  ivLayer2: string;
  authTagLayer2: string;
  ciphertextLayer2: string;
  ciphertextPreview: string;
  payloadSha256: string;
  macHex: string;
  sealedAtIso: string;
}

export interface GovTrackerBeaconEvent {
  eventId: string;
  sequence: number;
  eventType: GovTrackerEventType;
  lockedLine: string;
  direction: 'outgoing' | 'incoming' | 'system';
  classificationTier: GovClassificationTier;
  cipherProfile: GovCipherProfile;
  scramblerMode: ScramblerMode;
  keyEpoch: number;
  envelopeId: string | null;
  payloadSizeBytes: number;
  entropyBitsPerByte: number;
  riskScore: number; // 0-100 deterministic risk heuristic
  riskLevel: 'low' | 'moderate' | 'elevated' | 'critical';
  summary: string;
  prevHash: string;
  eventHash: string;
  timestampIso: string;
}

export interface GovTrackerAiReport {
  reportId: string;
  lockedLine: string;
  modelUsed: string;
  threatLevel: 'nominal' | 'guarded' | 'elevated' | 'critical';
  executiveSummary: string;
  findings: string[];
  recommendedActions: string[];
  eventsAnalyzed: number;
  chainVerified: boolean;
  questionAsked: string | null;
  generatedAtIso: string;
}

export interface GovChainVerificationResult {
  valid: boolean;
  checkedCount: number;
  brokenAtSequence: number | null;
  reason: string;
  tipHash: string;
}

export function createDefaultGovTrackerConfig(): GovTrackerConfig {
  return {
    lockedLine: GOV_TRACKER_LINE,
    lineLocked: true,
    classificationTier: 'TOP SECRET // SCI',
    cipherProfile: 'cnsa2-triple-layer',
    scramblerMode: 'apex-full-spectrum-max',
    autoFeedAi: true,
    keyEpoch: 1,
    strictLineEnforcement: true,
    keyFingerprint: 'GOV-5125684013-E1',
    updatedAtIso: new Date().toISOString(),
  };
}

export function isValidGovClassificationTier(val: unknown): val is GovClassificationTier {
  return GOV_CLASSIFICATION_TIERS.includes(val as GovClassificationTier);
}

export function isValidGovCipherProfile(val: unknown): val is GovCipherProfile {
  return GOV_CIPHER_PROFILES.some((p) => p.id === val);
}

export function getGovCipherProfileMeta(profile: GovCipherProfile): GovCipherProfileMeta {
  return GOV_CIPHER_PROFILES.find((p) => p.id === profile) || GOV_CIPHER_PROFILES[0];
}

export function isAuthorizedTrackerLine(phoneNumber: string): boolean {
  return isScramblerTargetLine(phoneNumber);
}

export function normalizeGovTrackerConfig(
  raw?: Partial<GovTrackerConfig> | null
): GovTrackerConfig {
  const defaults = createDefaultGovTrackerConfig();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    lockedLine: GOV_TRACKER_LINE,
    lineLocked: typeof raw.lineLocked === 'boolean' ? raw.lineLocked : defaults.lineLocked,
    classificationTier: isValidGovClassificationTier(raw.classificationTier)
      ? raw.classificationTier
      : defaults.classificationTier,
    cipherProfile: isValidGovCipherProfile(raw.cipherProfile)
      ? raw.cipherProfile
      : defaults.cipherProfile,
    scramblerMode:
      raw.scramblerMode === 'apex-full-spectrum-max' ||
      raw.scramblerMode === 'hybrid-locked' ||
      raw.scramblerMode === 'frequency-inversion' ||
      raw.scramblerMode === 'time-slot-hop' ||
      raw.scramblerMode === 'rolling-keystream'
        ? raw.scramblerMode
        : defaults.scramblerMode,
    autoFeedAi: typeof raw.autoFeedAi === 'boolean' ? raw.autoFeedAi : defaults.autoFeedAi,
    keyEpoch:
      typeof raw.keyEpoch === 'number' && Number.isFinite(raw.keyEpoch) && raw.keyEpoch >= 1
        ? Math.floor(raw.keyEpoch)
        : defaults.keyEpoch,
    strictLineEnforcement:
      typeof raw.strictLineEnforcement === 'boolean'
        ? raw.strictLineEnforcement
        : defaults.strictLineEnforcement,
    keyFingerprint:
      typeof raw.keyFingerprint === 'string' && raw.keyFingerprint.trim()
        ? raw.keyFingerprint.trim().slice(0, 48)
        : defaults.keyFingerprint,
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.trim()
        ? raw.updatedAtIso
        : defaults.updatedAtIso,
  };
}

export function buildTrackerCanonicalPayload(event: {
  sequence: number;
  eventType: GovTrackerEventType;
  lockedLine: string;
  direction: 'outgoing' | 'incoming' | 'system';
  classificationTier: GovClassificationTier;
  cipherProfile: GovCipherProfile;
  keyEpoch: number;
  envelopeId: string | null;
  payloadSizeBytes: number;
  entropyBitsPerByte: number;
  prevHash: string;
  timestampIso: string;
}): string {
  return [
    event.sequence,
    event.eventType,
    event.lockedLine,
    event.direction,
    event.classificationTier,
    event.cipherProfile,
    event.keyEpoch,
    event.envelopeId || 'NONE',
    event.payloadSizeBytes,
    event.entropyBitsPerByte.toFixed(2),
    event.prevHash,
    event.timestampIso,
  ].join('|');
}

export function computeTrackerRiskHeuristic(params: {
  eventType: GovTrackerEventType;
  entropyBitsPerByte: number;
  payloadSizeBytes: number;
  classificationTier: GovClassificationTier;
  lockedLineMatched: boolean;
}): { riskScore: number; riskLevel: 'low' | 'moderate' | 'elevated' | 'critical' } {
  let score = 4;

  if (!params.lockedLineMatched || params.eventType === 'line-mismatch-blocked') {
    score = 92;
  } else if (params.eventType === 'tamper-detected') {
    score = 96;
  } else {
    if (params.eventType === 'seal-and-track') {
      if (params.payloadSizeBytes > 0 && params.entropyBitsPerByte < 3.5) {
        score += 34;
      } else if (params.payloadSizeBytes > 0 && params.entropyBitsPerByte < 4.5) {
        score += 16;
      }
      if (params.payloadSizeBytes > 8000) score += 14;
      if (params.classificationTier === 'TOP SECRET // SCI') score += 6;
    } else if (params.eventType === 'key-rotation') {
      score += 4;
    }
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const riskLevel =
    clamped >= 80
      ? 'critical'
      : clamped >= 50
      ? 'elevated'
      : clamped >= 25
      ? 'moderate'
      : 'low';

  return { riskScore: clamped, riskLevel };
}

export function filterTrackerEvents(
  events: ReadonlyArray<GovTrackerBeaconEvent>,
  filterType: 'all' | GovTrackerEventType,
  searchQuery: string
): GovTrackerBeaconEvent[] {
  const q = searchQuery.trim().toLowerCase();
  return events.filter((ev) => {
    if (filterType !== 'all' && ev.eventType !== filterType) return false;
    if (!q) return true;
    return (
      ev.eventId.toLowerCase().includes(q) ||
      ev.summary.toLowerCase().includes(q) ||
      (ev.envelopeId && ev.envelopeId.toLowerCase().includes(q)) ||
      ev.classificationTier.toLowerCase().includes(q) ||
      ev.eventHash.toLowerCase().includes(q) ||
      ev.eventType.toLowerCase().includes(q)
    );
  });
}

export function summarizeTrackerTelemetry(events: ReadonlyArray<GovTrackerBeaconEvent>): {
  totalEvents: number;
  sealedCount: number;
  verifiedCount: number;
  tamperCount: number;
  blockedLineCount: number;
  avgEntropy: number;
  maxRiskScore: number;
  latestSequence: number;
} {
  if (events.length === 0) {
    return {
      totalEvents: 0,
      sealedCount: 0,
      verifiedCount: 0,
      tamperCount: 0,
      blockedLineCount: 0,
      avgEntropy: 0,
      maxRiskScore: 0,
      latestSequence: 0,
    };
  }

  let sealedCount = 0;
  let verifiedCount = 0;
  let tamperCount = 0;
  let blockedLineCount = 0;
  let entropySum = 0;
  let entropySamples = 0;
  let maxRiskScore = 0;
  let latestSequence = 0;

  for (const ev of events) {
    if (ev.eventType === 'seal-and-track') sealedCount += 1;
    if (ev.eventType === 'verify-ok') verifiedCount += 1;
    if (ev.eventType === 'tamper-detected') tamperCount += 1;
    if (ev.eventType === 'line-mismatch-blocked') blockedLineCount += 1;
    if (ev.entropyBitsPerByte > 0) {
      entropySum += ev.entropyBitsPerByte;
      entropySamples += 1;
    }
    if (ev.riskScore > maxRiskScore) maxRiskScore = ev.riskScore;
    if (ev.sequence > latestSequence) latestSequence = ev.sequence;
  }

  return {
    totalEvents: events.length,
    sealedCount,
    verifiedCount,
    tamperCount,
    blockedLineCount,
    avgEntropy: entropySamples > 0 ? Number((entropySum / entropySamples).toFixed(2)) : 0,
    maxRiskScore,
    latestSequence,
  };
}

export function formatTrackerEventTypeLabel(eventType: GovTrackerEventType): string {
  switch (eventType) {
    case 'seal-and-track':
      return 'Sealed & Tracked';
    case 'verify-ok':
      return 'Verified Intact';
    case 'tamper-detected':
      return 'Tamper Caught';
    case 'key-rotation':
      return 'Key Epoch Rotated';
    case 'ai-analysis':
      return 'AI Telemetry Audit';
    case 'policy-lock':
      return 'Policy Lock Updated';
    case 'line-mismatch-blocked':
      return 'Line Mismatch Blocked';
    default:
      return eventType;
  }
}

export function buildAiTelemetryDigest(
  events: ReadonlyArray<GovTrackerBeaconEvent>,
  config: GovTrackerConfig,
  chainVerified: boolean,
  question?: string
): string {
  const summary = summarizeTrackerTelemetry(events);
  const recent = events
    .slice(0, 20)
    .map(
      (ev) =>
        `#${ev.sequence} [${ev.timestampIso}] ${ev.eventType} dir=${ev.direction} tier="${ev.classificationTier}" profile=${ev.cipherProfile} epoch=${ev.keyEpoch} bytes=${ev.payloadSizeBytes} entropy=${ev.entropyBitsPerByte.toFixed(2)} risk=${ev.riskScore}(${ev.riskLevel}) env=${ev.envelopeId || 'none'} hash=${ev.eventHash.slice(0, 12)} summary="${ev.summary.slice(0, 100)}"`
    )
    .join('\n');

  return [
    `LOCKED LINE: ${config.lockedLine}`,
    `LINE LOCK ENFORCED: ${config.lineLocked ? 'YES' : 'NO'} (STRICT=${config.strictLineEnforcement ? 'YES' : 'NO'})`,
    `CLASSIFICATION TIER: ${config.classificationTier}`,
    `CIPHER PROFILE: ${config.cipherProfile}`,
    `SCRAMBLER MODE: ${config.scramblerMode}`,
    `KEY EPOCH: ${config.keyEpoch} (${config.keyFingerprint})`,
    `HASH CHAIN INTEGRITY: ${chainVerified ? 'VALID' : 'BROKEN'}`,
    `TOTAL EVENTS: ${summary.totalEvents} | SEALED: ${summary.sealedCount} | VERIFIED: ${summary.verifiedCount} | TAMPER_CAUGHT: ${summary.tamperCount} | BLOCKED_LINE: ${summary.blockedLineCount} | AVG_ENTROPY: ${summary.avgEntropy} bits/B | MAX_RISK: ${summary.maxRiskScore}/100`,
    '',
    'RECENT TRACKER BEACONS (most recent first):',
    recent || '(no tracker events recorded yet)',
    '',
    question && question.trim()
      ? `COMMANDER QUESTION FOR LINE ${config.lockedLine}: ${question.trim()}`
      : `Provide a concise operational threat and integrity assessment strictly for line ${config.lockedLine}.`,
  ].join('\n');
}

export function buildTamperedEnvelopeCopy(envelope: GovCryptoEnvelope): GovCryptoEnvelope {
  const bytes = envelope.ciphertextLayer2;
  const flippedChar = bytes.startsWith('A') ? 'B' : 'A';
  const alteredCiphertext = flippedChar + bytes.slice(1);
  return {
    ...envelope,
    ciphertextLayer2: alteredCiphertext,
    ciphertextPreview: alteredCiphertext.slice(0, 72),
  };
}
