import type { EINNotice, EdovoCertificate, TrainingCourse } from '../data/userDocuments.ts';
import type { EinComplianceSnapshot } from './einComplianceCore.ts';

export const VAULT_BACKUP_FORMAT = 'apex-vault-encrypted-backup' as const;
export const VAULT_BACKUP_SCHEMA_VERSION = '1.0' as const;
export const VAULT_BACKUP_CIPHER = 'AES-256-GCM' as const;
export const VAULT_BACKUP_KDF = 'PBKDF2-SHA256' as const;

export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
export const MIN_ALLOWED_PBKDF2_ITERATIONS = 100_000;
export const MAX_ALLOWED_PBKDF2_ITERATIONS = 2_000_000;
export const SALT_LENGTH_BYTES = 32 as const;
export const IV_LENGTH_BYTES = 12 as const;
export const AES_KEY_LENGTH_BITS = 256 as const;
export const GCM_TAG_LENGTH_BITS = 128 as const;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_BACKUP_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const VAULT_BACKUP_HISTORY_STORAGE_KEY = 'apex_vault_encrypted_backup_history_v1';
export const VAULT_BACKUP_MAX_HISTORY_ITEMS = 25;

export type BackupScope = 'full-vault' | 'certifications-only' | 'ein-only';

export interface VaultBackupHistoryEntry {
  backupId: string;
  createdAt: string;
  label: string;
  scope: BackupScope;
  fileName: string;
  fileSizeBytes: number;
  iterations: number;
  cypherWorxCount: number;
  edovoCount: number;
  einRecordsIncluded: boolean;
  complianceBracketsCount: number;
  plaintextDigestPrefix: string;
}

export interface VaultBackupPlaintextPayload {
  schema: typeof VAULT_BACKUP_FORMAT;
  schemaVersion: typeof VAULT_BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  owner: {
    name: string;
    entityName: string;
  };
  scope: BackupScope;
  label: string;
  einRecords: {
    cp575eNotice: EINNotice;
    complianceSnapshot: EinComplianceSnapshot | null;
  } | null;
  certificationVault: {
    cypherWorxCourses: TrainingCourse[];
    edovoCertificates: EdovoCertificate[];
    summary: {
      totalRecords: number;
      cypherWorxTotal: number;
      cypherWorxPassed: number;
      edovoTotal: number;
      edovoPassed: number;
      totalCeus: number;
      totalClockHours: number;
    };
  } | null;
  integrity: {
    algorithm: 'SHA-256';
    contentDigestHex: string;
  };
}

export interface EncryptedVaultBackupEnvelope {
  format: typeof VAULT_BACKUP_FORMAT;
  schemaVersion: typeof VAULT_BACKUP_SCHEMA_VERSION;
  encryption: {
    cipher: typeof VAULT_BACKUP_CIPHER;
    kdf: typeof VAULT_BACKUP_KDF;
    iterations: number;
    keyLengthBits: typeof AES_KEY_LENGTH_BITS;
    ivLengthBytes: typeof IV_LENGTH_BYTES;
    saltLengthBytes: typeof SALT_LENGTH_BYTES;
    tagLengthBits: typeof GCM_TAG_LENGTH_BITS;
    saltB64: string;
    ivB64: string;
  };
  metadata: {
    backupId: string;
    createdAt: string;
    owner: string;
    scope: BackupScope;
    label: string;
    recordSummary: {
      cypherWorxCount: number;
      edovoCount: number;
      einRecordsIncluded: boolean;
      complianceEinBrackets: number;
    };
    plaintextDigestPrefix: string;
  };
  ciphertextB64: string;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  valid: boolean;
  issues: string[];
}

export interface DecryptedBackupVerification {
  envelope: EncryptedVaultBackupEnvelope;
  payload: VaultBackupPlaintextPayload;
  integrityVerified: boolean;
  computedDigestHex: string;
  expectedDigestHex: string;
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password1234',
  'password12345',
  '123456789012',
  'qwertyuiop12',
  'letmein12345',
  'admin1234567',
  'apexsynapse1',
]);

const PASSPHRASE_WORDS = [
  'amber', 'anchor', 'atlas', 'beacon', 'birch', 'bridge', 'canyon', 'cedar',
  'cipher', 'cobalt', 'comet', 'copper', 'coral', 'crest', 'crystal', 'delta',
  'ember', 'falcon', 'fjord', 'flint', 'forest', 'forge', 'garnet', 'glacier',
  'granite', 'harbor', 'horizon', 'iron', 'jasper', 'juniper', 'kestrel', 'lantern',
  'linden', 'marble', 'meadow', 'meridian', 'mesa', 'monarch', 'nexus', 'north',
  'oak', 'obsidian', 'onyx', 'orbit', 'osprey', 'pine', 'prism', 'quartz',
  'raven', 'ridge', 'river', 'sable', 'saffron', 'sequoia', 'shield', 'silver',
  'slate', 'solstice', 'spruce', 'summit', 'timber', 'topaz', 'valley', 'vector',
  'verdant', 'vertex', 'voyage', 'willow', 'zenith', 'zephyr',
] as const;

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function getWebCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  return c;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof b64 !== 'string' || !b64.length || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    throw new Error('Invalid base64 encoding.');
  }
  if (b64.length % 4 !== 0) {
    throw new Error('Malformed base64 padding.');
  }
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function sha256Hex(text: string): Promise<string> {
  const crypto = getWebCrypto();
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(data));
  return bytesToHex(new Uint8Array(digest));
}

export function sanitizeParsedObject<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeParsedObject(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
      clean[k] = sanitizeParsedObject(v);
    }
    return clean as T;
  }
  return value;
}

export function parseJsonSafely<T = unknown>(rawJson: string): T {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    throw new Error('Backup JSON content is empty.');
  }
  if (new TextEncoder().encode(rawJson).byteLength > MAX_BACKUP_FILE_BYTES) {
    throw new Error('Backup file exceeds the 10 MB safety limit.');
  }
  const parsed = JSON.parse(rawJson);
  return sanitizeParsedObject<T>(parsed);
}

export function evaluateBackupPasswordStrength(password: string): PasswordStrengthResult {
  const issues: string[] = [];
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    issues.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    return {
      score: 0,
      label: 'Too short',
      valid: false,
      issues,
    };
  }

  const normalized = password.trim().toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(normalized)) {
    issues.push('Avoid common or predictable passwords.');
    return {
      score: 1,
      label: 'Weak',
      valid: false,
      issues,
    };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  const hasLongLength = password.length >= 16;
  const hasVeryLongLength = password.length >= 22;

  const varietyCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (varietyCount < 2) {
    issues.push('Mix at least two of: lowercase, uppercase, numbers, or symbols.');
  }

  let points = 0;
  if (varietyCount >= 2) points += 1;
  if (varietyCount >= 3) points += 1;
  if (hasLongLength) points += 1;
  if (hasVeryLongLength || varietyCount === 4) points += 1;

  const score = Math.min(4, Math.max(1, points)) as 1 | 2 | 3 | 4;
  const labelMap: Record<1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very strong',
  };

  return {
    score,
    label: labelMap[score],
    valid: issues.length === 0 && score >= 2,
    issues,
  };
}

export function generateStrongPassphrase(): string {
  const crypto = getWebCrypto();
  const picks = new Uint32Array(5);
  crypto.getRandomValues(picks);
  const words = [
    PASSPHRASE_WORDS[picks[0] % PASSPHRASE_WORDS.length],
    PASSPHRASE_WORDS[picks[1] % PASSPHRASE_WORDS.length],
    PASSPHRASE_WORDS[picks[2] % PASSPHRASE_WORDS.length],
    PASSPHRASE_WORDS[picks[3] % PASSPHRASE_WORDS.length],
  ];
  const digits = String(100 + (picks[4] % 900));
  const capitalized = words.map((w) => w[0].toUpperCase() + w.slice(1));
  return `${capitalized.join('-')}-${digits}!`;
}

export function sanitizeBackupLabel(rawLabel: string): string {
  const cleaned = String(rawLabel ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 80);
  return cleaned || 'Vault & EIN Snapshot';
}

export function buildBackupFileName(
  scope: BackupScope,
  createdAtIso: string,
  label?: string
): string {
  const datePart = (createdAtIso || new Date().toISOString())
    .replace(/[:.]/g, '-')
    .replace(/T/, '_')
    .slice(0, 19);
  const slug = String(label ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const scopePart =
    scope === 'full-vault'
      ? 'vault-ein'
      : scope === 'certifications-only'
      ? 'cert-vault'
      : 'ein-records';
  return slug
    ? `apex-${scopePart}-${slug}-${datePart}.apexbackup.json`
    : `apex-${scopePart}-${datePart}.apexbackup.json`;
}

export function maskEinValue(ein: string): string {
  const digits = String(ein ?? '').replace(/\D/g, '');
  if (digits.length === 9) {
    return `**-***${digits.slice(5)}`;
  }
  return '**-*******';
}

function buildCanonicalPayloadWithoutIntegrity(
  payload: Omit<VaultBackupPlaintextPayload, 'integrity'>
): string {
  return JSON.stringify(payload);
}

function buildEnvelopeAad(envelope: {
  format: string;
  schemaVersion: string;
  encryption: {
    cipher: string;
    kdf: string;
    iterations: number;
    saltB64: string;
    ivB64: string;
  };
  metadata: {
    backupId: string;
    createdAt: string;
    scope: string;
    label: string;
  };
}): Uint8Array {
  const canonicalAad = JSON.stringify({
    format: envelope.format,
    schemaVersion: envelope.schemaVersion,
    cipher: envelope.encryption.cipher,
    kdf: envelope.encryption.kdf,
    iterations: envelope.encryption.iterations,
    saltB64: envelope.encryption.saltB64,
    ivB64: envelope.encryption.ivB64,
    backupId: envelope.metadata.backupId,
    createdAt: envelope.metadata.createdAt,
    scope: envelope.metadata.scope,
    label: envelope.metadata.label,
  });
  return new TextEncoder().encode(canonicalAad);
}

export async function buildVaultBackupPayload(params: {
  scope: BackupScope;
  label?: string;
  einNotice: EINNotice;
  complianceSnapshot?: EinComplianceSnapshot | null;
  cypherWorxCourses: TrainingCourse[];
  edovoCertificates: EdovoCertificate[];
  nowIso?: string;
}): Promise<VaultBackupPlaintextPayload> {
  const exportedAt = params.nowIso || new Date().toISOString();
  const label = sanitizeBackupLabel(params.label || '');
  const includeEin = params.scope === 'full-vault' || params.scope === 'ein-only';
  const includeCerts = params.scope === 'full-vault' || params.scope === 'certifications-only';

  const cypherWorxList = includeCerts ? params.cypherWorxCourses : [];
  const edovoList = includeCerts ? params.edovoCertificates : [];

  const totalCeus = Number(
    cypherWorxList
      .reduce((acc, c) => acc + (typeof c.ceu === 'number' ? c.ceu : 0), 0)
      .toFixed(2)
  );
  const totalClockHours = Number(
    cypherWorxList
      .reduce((acc, c) => acc + (typeof c.clockHours === 'number' ? c.clockHours : 0), 0)
      .toFixed(2)
  );

  const corePayload: Omit<VaultBackupPlaintextPayload, 'integrity'> = {
    schema: VAULT_BACKUP_FORMAT,
    schemaVersion: VAULT_BACKUP_SCHEMA_VERSION,
    exportedAt,
    owner: {
      name: 'Jon William Brammer',
      entityName: params.einNotice.entityName,
    },
    scope: params.scope,
    label,
    einRecords: includeEin
      ? {
          cp575eNotice: sanitizeParsedObject(params.einNotice),
          complianceSnapshot: params.complianceSnapshot
            ? sanitizeParsedObject(params.complianceSnapshot)
            : null,
        }
      : null,
    certificationVault: includeCerts
      ? {
          cypherWorxCourses: sanitizeParsedObject(cypherWorxList),
          edovoCertificates: sanitizeParsedObject(edovoList),
          summary: {
            totalRecords: cypherWorxList.length + edovoList.length,
            cypherWorxTotal: cypherWorxList.length,
            cypherWorxPassed: cypherWorxList.filter((c) => c.status === 'Passed').length,
            edovoTotal: edovoList.length,
            edovoPassed: edovoList.filter((c) => c.status === 'Passed').length,
            totalCeus,
            totalClockHours,
          },
        }
      : null,
  };

  const contentDigestHex = await sha256Hex(buildCanonicalPayloadWithoutIntegrity(corePayload));
  return {
    ...corePayload,
    integrity: {
      algorithm: 'SHA-256',
      contentDigestHex,
    },
  };
}

async function deriveAesKeyFromPassword(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const crypto = getWebCrypto();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(password)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: AES_KEY_LENGTH_BITS },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultBackup(
  payload: VaultBackupPlaintextPayload,
  password: string,
  options: { iterations?: number; backupId?: string } = {}
): Promise<EncryptedVaultBackupEnvelope> {
  const strength = evaluateBackupPasswordStrength(password);
  if (!strength.valid) {
    throw new Error(strength.issues[0] || 'Please choose a stronger backup password.');
  }

  const iterations = options.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
  if (
    !Number.isInteger(iterations) ||
    iterations < MIN_ALLOWED_PBKDF2_ITERATIONS ||
    iterations > MAX_ALLOWED_PBKDF2_ITERATIONS
  ) {
    throw new Error('PBKDF2 iteration count is outside the permitted safety bounds.');
  }

  const crypto = getWebCrypto();
  const salt = new Uint8Array(SALT_LENGTH_BYTES);
  const iv = new Uint8Array(IV_LENGTH_BYTES);
  const idBytes = new Uint8Array(6);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);
  crypto.getRandomValues(idBytes);

  const saltB64 = bytesToBase64(salt);
  const ivB64 = bytesToBase64(iv);
  const backupId = options.backupId || `vbk-${bytesToHex(idBytes)}`;
  const createdAt = payload.exportedAt || new Date().toISOString();
  const label = sanitizeBackupLabel(payload.label);

  const headerBase = {
    format: VAULT_BACKUP_FORMAT,
    schemaVersion: VAULT_BACKUP_SCHEMA_VERSION,
    encryption: {
      cipher: VAULT_BACKUP_CIPHER,
      kdf: VAULT_BACKUP_KDF,
      iterations,
      keyLengthBits: AES_KEY_LENGTH_BITS,
      ivLengthBytes: IV_LENGTH_BYTES,
      saltLengthBytes: SALT_LENGTH_BYTES,
      tagLengthBits: GCM_TAG_LENGTH_BITS,
      saltB64,
      ivB64,
    },
    metadata: {
      backupId,
      createdAt,
      owner: payload.owner.name,
      scope: payload.scope,
      label,
      recordSummary: {
        cypherWorxCount: payload.certificationVault?.summary.cypherWorxTotal ?? 0,
        edovoCount: payload.certificationVault?.summary.edovoTotal ?? 0,
        einRecordsIncluded: payload.einRecords !== null,
        complianceEinBrackets: payload.einRecords?.complianceSnapshot?.brackets?.length ?? 0,
      },
      plaintextDigestPrefix: payload.integrity.contentDigestHex.slice(0, 12),
    },
  };

  const aesKey = await deriveAesKeyFromPassword(password, salt, iterations);
  const aad = buildEnvelopeAad(headerBase);
  const plaintextBytes = new TextEncoder().encode(JSON.stringify(payload));

  const cipherBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aad),
      tagLength: GCM_TAG_LENGTH_BITS,
    },
    aesKey,
    toArrayBuffer(plaintextBytes)
  );

  return {
    ...headerBase,
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export function validateEncryptedBackupEnvelope(raw: unknown): {
  valid: boolean;
  envelope?: EncryptedVaultBackupEnvelope;
  error?: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Backup file must be a JSON object.' };
  }
  const obj = raw as Record<string, any>;
  if (obj.format !== VAULT_BACKUP_FORMAT) {
    return { valid: false, error: 'Unrecognized backup format header.' };
  }
  if (obj.schemaVersion !== VAULT_BACKUP_SCHEMA_VERSION) {
    return { valid: false, error: `Unsupported backup schema version: ${String(obj.schemaVersion)}.` };
  }

  const enc = obj.encryption;
  if (!enc || typeof enc !== 'object') {
    return { valid: false, error: 'Missing encryption descriptor.' };
  }
  if (enc.cipher !== VAULT_BACKUP_CIPHER) {
    return { valid: false, error: 'Unsupported encryption cipher (expected AES-256-GCM).' };
  }
  if (enc.kdf !== VAULT_BACKUP_KDF) {
    return { valid: false, error: 'Unsupported key derivation function (expected PBKDF2-SHA256).' };
  }
  if (
    !Number.isInteger(enc.iterations) ||
    enc.iterations < MIN_ALLOWED_PBKDF2_ITERATIONS ||
    enc.iterations > MAX_ALLOWED_PBKDF2_ITERATIONS
  ) {
    return {
      valid: false,
      error: `KDF iteration count out of safe bounds (${MIN_ALLOWED_PBKDF2_ITERATIONS.toLocaleString()}–${MAX_ALLOWED_PBKDF2_ITERATIONS.toLocaleString()}).`,
    };
  }

  try {
    const saltBytes = base64ToBytes(enc.saltB64);
    const ivBytes = base64ToBytes(enc.ivB64);
    const cipherBytes = base64ToBytes(obj.ciphertextB64);
    if (saltBytes.byteLength !== SALT_LENGTH_BYTES) {
      return { valid: false, error: 'Invalid salt length in backup header.' };
    }
    if (ivBytes.byteLength !== IV_LENGTH_BYTES) {
      return { valid: false, error: 'Invalid IV length in backup header.' };
    }
    if (cipherBytes.byteLength < GCM_TAG_LENGTH_BITS / 8) {
      return { valid: false, error: 'Encrypted payload is truncated or corrupted.' };
    }
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Malformed base64 data inside backup envelope.' };
  }

  const meta = obj.metadata;
  if (!meta || typeof meta !== 'object') {
    return { valid: false, error: 'Missing backup metadata section.' };
  }
  if (
    meta.scope !== 'full-vault' &&
    meta.scope !== 'certifications-only' &&
    meta.scope !== 'ein-only'
  ) {
    return { valid: false, error: 'Invalid backup scope value.' };
  }
  if (typeof meta.backupId !== 'string' || !meta.backupId.trim()) {
    return { valid: false, error: 'Missing backup identifier.' };
  }
  if (typeof meta.createdAt !== 'string' || !meta.createdAt.trim()) {
    return { valid: false, error: 'Missing backup creation timestamp.' };
  }
  if (typeof meta.label !== 'string') {
    return { valid: false, error: 'Invalid backup label.' };
  }

  return { valid: true, envelope: obj as EncryptedVaultBackupEnvelope };
}

export async function decryptVaultBackup(
  rawEnvelope: unknown,
  password: string
): Promise<DecryptedBackupVerification> {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Enter the backup password to unlock this file.');
  }

  const validation = validateEncryptedBackupEnvelope(rawEnvelope);
  if (!validation.valid || !validation.envelope) {
    throw new Error(validation.error || 'Invalid encrypted backup envelope.');
  }

  const envelope = validation.envelope;
  const crypto = getWebCrypto();
  const salt = base64ToBytes(envelope.encryption.saltB64);
  const iv = base64ToBytes(envelope.encryption.ivB64);
  const ciphertext = base64ToBytes(envelope.ciphertextB64);
  const aad = buildEnvelopeAad(envelope);

  const aesKey = await deriveAesKeyFromPassword(password, salt, envelope.encryption.iterations);

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aad),
        tagLength: GCM_TAG_LENGTH_BITS,
      },
      aesKey,
      toArrayBuffer(ciphertext)
    );
  } catch {
    throw new Error('Decryption failed — incorrect password or tampered backup file.');
  }

  const plaintextStr = new TextDecoder().decode(new Uint8Array(decryptedBuffer));
  const payload = parseJsonSafely<VaultBackupPlaintextPayload>(plaintextStr);
  if (!payload || payload.schema !== VAULT_BACKUP_FORMAT || !payload.integrity?.contentDigestHex) {
    throw new Error('Decrypted payload structure is invalid or corrupted.');
  }

  const { integrity, ...coreWithoutIntegrity } = payload;
  const computedDigestHex = await sha256Hex(
    buildCanonicalPayloadWithoutIntegrity(coreWithoutIntegrity)
  );
  const expectedDigestHex = integrity.contentDigestHex;
  const integrityVerified = computedDigestHex === expectedDigestHex;

  return {
    envelope,
    payload,
    integrityVerified,
    computedDigestHex,
    expectedDigestHex,
  };
}

export function appendBackupHistory(
  existing: readonly VaultBackupHistoryEntry[],
  entry: VaultBackupHistoryEntry
): VaultBackupHistoryEntry[] {
  const deduped = existing.filter((item) => item.backupId !== entry.backupId);
  return [entry, ...deduped].slice(0, VAULT_BACKUP_MAX_HISTORY_ITEMS);
}

export function formatBackupScopeLabel(scope: BackupScope): string {
  switch (scope) {
    case 'full-vault':
      return 'Full Vault + IRS EIN';
    case 'certifications-only':
      return 'Certifications Only';
    case 'ein-only':
      return 'IRS EIN Records Only';
  }
}

export function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
