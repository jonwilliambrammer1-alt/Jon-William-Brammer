import { type CryptoEnvelopeRecord, FORTRESS_CIPHER_SUITE } from './voiceOverride.ts';

export type SocialPlatform = 'messenger' | 'facebook';

export interface SocialSecurityMeasure {
  id: string;
  platform: SocialPlatform;
  title: string;
  description: string;
  cipherSpec: string;
  enabled: boolean;
}

export interface SocialSealedRecord {
  id: string;
  platform: SocialPlatform;
  recipientOrScope: string;
  previewLabel: string;
  sealedAt: string;
  cipherSuite: string;
  armorText: string;
  cryptoEnvelope: CryptoEnvelopeRecord;
  verified?: boolean;
  verifiedAt?: string;
  decryptedPlaintext?: string;
}

export const SOCIAL_RECORDS_STORAGE_KEY = 'apex_social_shield_records';
export const SOCIAL_MEASURES_STORAGE_KEY = 'apex_social_shield_measures';

export const DEFAULT_SOCIAL_MEASURES: SocialSecurityMeasure[] = [
  {
    id: 'msg-e2ee-lock',
    platform: 'messenger',
    title: 'Messenger End-to-End Encrypted Thread Lock',
    description: 'Enforce PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 message armoring across Messenger threads.',
    cipherSpec: FORTRESS_CIPHER_SUITE,
    enabled: true,
  },
  {
    id: 'msg-key-storage-pin',
    platform: 'messenger',
    title: 'Messenger Encrypted Storage & PIN Rotation',
    description: 'Bind encrypted message backups to server-verified HMAC-SHA512 session keys and block unverified restore.',
    cipherSpec: 'HKDF-SHA512 + HMAC-SHA512',
    enabled: true,
  },
  {
    id: 'msg-call-fortress-bridge',
    platform: 'messenger',
    title: 'Messenger Voice & Call Shield Bridge (512-568-4013)',
    description: 'Route Messenger audio/call alerts through the 512-568-4013 fortress shield with auto voice override.',
    cipherSpec: 'AES-256-GCM + Auto Override',
    enabled: true,
  },
  {
    id: 'fb-fido2-2fa',
    platform: 'facebook',
    title: 'Facebook Hardware Key / FIDO2 & 2FA Lock',
    description: 'Require cryptographic FIDO2/authenticator verification for new Facebook logins and recovery actions.',
    cipherSpec: 'FIDO2 / WebAuthn + SHA-512',
    enabled: true,
  },
  {
    id: 'fb-session-anomaly',
    platform: 'facebook',
    title: 'Facebook Unrecognized Device & Session Purge',
    description: 'Detect unknown device logins, require re-authentication, and purge untrusted active browser sessions.',
    cipherSpec: 'Zero-Trust Session Guard',
    enabled: true,
  },
  {
    id: 'fb-audience-link-shield',
    platform: 'facebook',
    title: 'Facebook Post Encryption & Link Quarantine',
    description: 'Seal private posts/directives with dual-layer envelopes before sharing and quarantine suspicious external URLs.',
    cipherSpec: 'AES-256-GCM + ChaCha20',
    enabled: true,
  },
];

const ARMOR_BEGIN = '-----BEGIN APEX-SYNAPSE PQC-AES256 MESSAGE-----';
const ARMOR_END = '-----END APEX-SYNAPSE PQC-AES256 MESSAGE-----';

export function normalizeSocialPlatform(raw?: string): SocialPlatform {
  return raw === 'facebook' ? 'facebook' : 'messenger';
}

export function formatSocialArmorBlock(params: {
  platform: SocialPlatform;
  recipientOrScope: string;
  cryptoEnvelope: CryptoEnvelopeRecord;
}): string {
  const payloadJson = JSON.stringify({
    v: 1,
    platform: params.platform,
    scope: params.recipientOrScope,
    envelope: params.cryptoEnvelope,
  });
  const encoded = encodeBase64Utf8(payloadJson);
  const lines: string[] = [];
  for (let i = 0; i < encoded.length; i += 64) {
    lines.push(encoded.slice(i, i + 64));
  }
  return [
    ARMOR_BEGIN,
    `Platform: ${params.platform === 'messenger' ? 'Facebook Messenger' : 'Facebook'}`,
    `Key-ID: ${params.cryptoEnvelope.sessionKeyId}`,
    `Cipher: ${params.cryptoEnvelope.cipherSuite}`,
    '',
    ...lines,
    ARMOR_END,
  ].join('\n');
}

export function parseSocialArmorBlock(inputText: string): {
  platform?: SocialPlatform;
  scope?: string;
  cryptoEnvelope: CryptoEnvelopeRecord;
} {
  const trimmed = (inputText || '').trim();
  if (!trimmed) {
    throw new Error('Paste an encrypted armor block or JSON crypto envelope to unseal.');
  }

  // Allow direct JSON cryptoEnvelope paste as well as armored block
  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const envelope = parsed.envelope || parsed.cryptoEnvelope || parsed;
    if (!envelope || !envelope.ciphertextLayer2 || !envelope.hmacSha512) {
      throw new Error('Envelope JSON is missing required ciphertextLayer2 or hmacSha512 fields.');
    }
    return {
      platform: parsed.platform,
      scope: parsed.scope,
      cryptoEnvelope: envelope as CryptoEnvelopeRecord,
    };
  }

  const beginIdx = trimmed.indexOf(ARMOR_BEGIN);
  const endIdx = trimmed.indexOf(ARMOR_END);
  if (beginIdx === -1 || endIdx === -1 || endIdx <= beginIdx) {
    throw new Error('Invalid armored message format. Include BEGIN and END APEX-SYNAPSE markers.');
  }

  const inner = trimmed.slice(beginIdx + ARMOR_BEGIN.length, endIdx).trim();
  const bodyLines = inner
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith('Platform:') &&
        !line.startsWith('Key-ID:') &&
        !line.startsWith('Cipher:')
    );

  const b64 = bodyLines.join('');
  if (!b64) {
    throw new Error('Armored message contains no encrypted payload.');
  }

  const decodedJson = decodeBase64Utf8(b64);
  const parsed = JSON.parse(decodedJson);
  const envelope = parsed.envelope || parsed;
  if (!envelope || !envelope.ciphertextLayer2 || !envelope.hmacSha512) {
    throw new Error('Decoded armor block is missing cryptographic fields.');
  }

  return {
    platform: parsed.platform,
    scope: parsed.scope,
    cryptoEnvelope: envelope as CryptoEnvelopeRecord,
  };
}

function encodeBase64Utf8(text: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(text, 'utf8').toString('base64');
  }
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(b64, 'base64').toString('utf8');
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function computeSocialShieldStats(
  measures: SocialSecurityMeasure[],
  records: SocialSealedRecord[]
): {
  totalMeasures: number;
  enabledMeasures: number;
  messengerEnabled: number;
  facebookEnabled: number;
  sealedCount: number;
  verifiedCount: number;
} {
  let enabledMeasures = 0;
  let messengerEnabled = 0;
  let facebookEnabled = 0;

  for (const m of measures) {
    if (m.enabled) {
      enabledMeasures += 1;
      if (m.platform === 'messenger') messengerEnabled += 1;
      if (m.platform === 'facebook') facebookEnabled += 1;
    }
  }

  let verifiedCount = 0;
  for (const r of records) {
    if (r.verified) verifiedCount += 1;
  }

  return {
    totalMeasures: measures.length,
    enabledMeasures,
    messengerEnabled,
    facebookEnabled,
    sealedCount: records.length,
    verifiedCount,
  };
}

export function filterSocialSealedRecords(
  records: SocialSealedRecord[],
  options: { platformFilter: 'all' | SocialPlatform; searchQuery?: string }
): SocialSealedRecord[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  return records.filter((rec) => {
    if (options.platformFilter !== 'all' && rec.platform !== options.platformFilter) {
      return false;
    }
    if (!q) return true;
    const hay = [
      rec.recipientOrScope,
      rec.previewLabel,
      rec.cryptoEnvelope.sessionKeyId,
      rec.cryptoEnvelope.sha256,
      rec.platform,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}
