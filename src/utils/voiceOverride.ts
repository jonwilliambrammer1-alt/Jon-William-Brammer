import type { ScramblerPacket } from './voiceScrambler.ts';

export const FORTRESS_PHONE_DIGITS = '5125684013';
export const FORTRESS_PHONE_DISPLAY = '512-568-4013';
export const FORTRESS_CIPHER_SUITE =
  'PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512';
export const CALL_LOGS_STORAGE_KEY = 'apex_5125684013_call_logs';
export const CALL_LOGS_UPDATED_EVENT = 'apex-5125684013-logs-updated';

export interface CryptoEnvelopeRecord {
  cipherSuite: string;
  sessionKeyId: string;
  ivLayer1: string;
  authTagLayer1: string;
  ivLayer2: string;
  authTagLayer2: string;
  sha256: string;
  hmacSha512: string;
  ciphertextLayer1?: string;
  ciphertextLayer2?: string;
  ciphertextPreview?: string;
  sealedAt?: string;
}

export interface VerificationResult {
  verified: boolean;
  decryptedPayload?: string;
  checks?: {
    hmacSha512Valid: boolean;
    layer2Decrypted: boolean;
    layer1Decrypted: boolean;
    sha256Valid: boolean;
  };
  verifiedAt?: string;
  error?: string;
}

export interface CallOverrideEvent {
  id: string;
  direction: 'outgoing' | 'incoming';
  line: string;
  timestamp: string;
  createdAtIso?: string;
  voice?: string;
  announcementText: string;
  audioSource: 'Gemini 3.8 TTS (Fenrir/Custom)' | 'Web Speech Synthesis';
  cryptoEnvelope: CryptoEnvelopeRecord;
  verification?: VerificationResult;
  scrambler?: ScramblerPacket;
}

export type OverrideDirectionFilter = 'all' | 'outgoing' | 'incoming' | 'verified';
export type OverrideSortOrder = 'newest' | 'oldest';

export function normalizePhoneNumber(phone: string): string {
  return String(phone || '').replace(/\D/g, '');
}

export function isFortressLine5125684013(phone: string): boolean {
  const digits = normalizePhoneNumber(phone);
  return digits.endsWith(FORTRESS_PHONE_DIGITS) || digits.includes(FORTRESS_PHONE_DIGITS);
}

export function formatFortressLine(phone: string): string {
  return isFortressLine5125684013(phone) ? FORTRESS_PHONE_DISPLAY : String(phone || '').trim();
}

export function normalizeCallDirection(direction?: string): 'outgoing' | 'incoming' {
  const normalized = String(direction || '').trim().toLowerCase();
  if (normalized === 'incoming' || normalized === 'receiving' || normalized === 'receive') {
    return 'incoming';
  }
  return 'outgoing';
}

export function shouldAutoVoiceOverride(params: {
  direction: 'outgoing' | 'incoming';
  autoOverrideArmed: boolean;
  receiveAutoOverrideArmed?: boolean;
}): boolean {
  const { direction, autoOverrideArmed, receiveAutoOverrideArmed = true } = params;
  if (direction === 'incoming') {
    return autoOverrideArmed || receiveAutoOverrideArmed;
  }
  return autoOverrideArmed;
}

export function formatOverrideStatusBanner(params: {
  phase: 'engaging' | 'verified';
  direction: 'outgoing' | 'incoming';
  phoneNumber: string;
  sessionKeyId?: string;
}): string {
  const { phase, direction, phoneNumber, sessionKeyId } = params;
  if (phase === 'engaging') {
    return direction === 'incoming'
      ? `RECEIVING / INCOMING CALL ON ${phoneNumber} — ENGAGING AUTOMATIC OVERRIDE & VOICE OVERRIDE...`
      : `DIALING ${phoneNumber} — ENGAGING AUTOMATIC OVERRIDE & VOICE OVERRIDE...`;
  }
  const keyTag = sessionKeyId ? ` [${sessionKeyId}]` : '';
  return direction === 'incoming'
    ? `RECEIVING / INCOMING CALL AUTO + VOICE OVERRIDE VERIFIED${keyTag}`
    : `OUTGOING CALL AUTO + VOICE OVERRIDE VERIFIED${keyTag}`;
}

export function buildVoiceOverrideAnnouncement(params: {
  direction: 'outgoing' | 'incoming';
  phoneNumber: string;
  customAnnouncement?: string;
}): string {
  const { direction, phoneNumber, customAnnouncement } = params;
  const trimmedCustom = customAnnouncement?.trim();
  const isFortress = isFortressLine5125684013(phoneNumber);

  if (trimmedCustom && isFortress) {
    return trimmedCustom;
  }

  const spokenLine = isFortress ? '5 1 2, 5 6 8, 4 0 1 3' : formatFortressLine(phoneNumber);

  if (direction === 'incoming') {
    return `Automatic Override Engaged. Incoming call detected on ${isFortress ? 'fortress line' : 'secure line'} ${spokenLine}. Commander Jon William Brammer sovereign shield active. Post-quantum AES-256-GCM, ChaCha20-Poly1305, and HMAC-SHA512 encryption verified.`;
  }

  return `Automatic Override Engaged. Placing maximum-security encrypted call to line ${spokenLine}. Quantum fortress channels locked under Commander Jon William Brammer.`;
}

export function filterCallOverrideLogs(
  logs: CallOverrideEvent[],
  options: {
    directionFilter?: OverrideDirectionFilter;
    searchQuery?: string;
    sortOrder?: OverrideSortOrder;
    onlyFortressLine?: boolean;
  } = {}
): CallOverrideEvent[] {
  const {
    directionFilter = 'all',
    searchQuery = '',
    sortOrder = 'newest',
    onlyFortressLine = false,
  } = options;

  const query = searchQuery.trim().toLowerCase();

  const filtered = logs.filter((log) => {
    if (onlyFortressLine && !isFortressLine5125684013(log.line)) {
      return false;
    }
    if (directionFilter === 'outgoing' && log.direction !== 'outgoing') {
      return false;
    }
    if (directionFilter === 'incoming' && log.direction !== 'incoming') {
      return false;
    }
    if (directionFilter === 'verified' && !log.verification?.verified) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      log.line,
      log.direction,
      log.timestamp,
      log.announcementText,
      log.audioSource,
      log.voice || '',
      log.cryptoEnvelope.sessionKeyId,
      log.cryptoEnvelope.cipherSuite,
      log.cryptoEnvelope.sha256,
      log.cryptoEnvelope.hmacSha512,
      log.cryptoEnvelope.ivLayer1,
      log.cryptoEnvelope.ivLayer2,
      log.scrambler?.mode || '',
      log.scrambler?.modeLabel || '',
      log.scrambler?.seedFingerprint || '',
      log.scrambler?.permutationDigest || '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });

  if (sortOrder === 'oldest') {
    return [...filtered].reverse();
  }
  return filtered;
}

export function getOverrideLogStats(logs: CallOverrideEvent[]): {
  total: number;
  outgoing: number;
  incoming: number;
  verifiedCount: number;
  fortressCount: number;
} {
  let outgoing = 0;
  let incoming = 0;
  let verifiedCount = 0;
  let fortressCount = 0;

  for (const log of logs) {
    if (log.direction === 'outgoing') outgoing += 1;
    if (log.direction === 'incoming') incoming += 1;
    if (log.verification?.verified) verifiedCount += 1;
    if (isFortressLine5125684013(log.line)) fortressCount += 1;
  }

  return {
    total: logs.length,
    outgoing,
    incoming,
    verifiedCount,
    fortressCount,
  };
}

export function formatOverrideLogsForExport(logs: CallOverrideEvent[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      line: FORTRESS_PHONE_DISPLAY,
      cipherSuite: FORTRESS_CIPHER_SUITE,
      totalRecords: logs.length,
      records: logs,
    },
    null,
    2
  );
}
