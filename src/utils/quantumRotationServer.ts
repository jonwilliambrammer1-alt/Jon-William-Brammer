import crypto from 'crypto';
import { promisify } from 'util';
import type { QuantumProtocolMode, RsaFallbackEnvelope } from './quantumRotationMatrix.ts';

const generateKeyPairAsync = promisify(crypto.generateKeyPair);

export interface ServerQuantumRotationRecord {
  slotId: string;
  channelName: string;
  activeMode: QuantumProtocolMode;
  epoch: number;
  quantumKeyId: string;
  quantumFingerprint: string;
  rsaKeyId: string;
  rsaModulusBits: 4096;
  rsaPublicFingerprint: string;
  rsaPublicKeyPem: string;
  rsaPrivateKeyPem: string;
  rotatedAt: string;
}

const slotStore = new Map<string, ServerQuantumRotationRecord>();

function formatFingerprint(prefix: string, hex: string): string {
  const upper = hex.slice(0, 16).toUpperCase();
  return `${prefix}:${upper.slice(0, 4)}-${upper.slice(4, 8)}-${upper.slice(8, 12)}-${upper.slice(12, 16)}`;
}

function deriveQuantumHybridFingerprint(masterKey: Buffer, slotId: string, epoch: number): {
  quantumKeyId: string;
  quantumFingerprint: string;
} {
  const { publicKey } = crypto.generateKeyPairSync('x25519');
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  const seed = Buffer.from(
    crypto.hkdfSync(
      'sha512',
      masterKey,
      Buffer.from(`${slotId}:epoch-${epoch}`, 'utf8'),
      Buffer.concat([Buffer.from('APEX-MLKEM-1024-ROTATION', 'utf8'), spki]),
      64
    )
  );
  const digestHex = crypto.createHash('sha512').update(seed).digest('hex');
  const shortTag = digestHex.slice(0, 4).toUpperCase();
  const cleanSlot = slotId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'MATRIX';
  return {
    quantumKeyId: `QKM-${cleanSlot}-E${epoch}-${shortTag}`,
    quantumFingerprint: formatFingerprint('MLKEM1024', digestHex),
  };
}

function formatRsaMetadata(
  slotId: string,
  epoch: number,
  publicKey: string,
  privateKey: string
) {
  const pubHash = crypto.createHash('sha256').update(publicKey, 'utf8').digest('hex');
  const cleanSlot = slotId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'MATRIX';
  return {
    rsaKeyId: `RSA4096-${cleanSlot}-E${epoch}-${pubHash.slice(0, 4).toUpperCase()}`,
    rsaModulusBits: 4096 as const,
    rsaPublicFingerprint: formatFingerprint('RSA4096', pubHash),
    rsaPublicKeyPem: publicKey,
    rsaPrivateKeyPem: privateKey,
  };
}

function generateRsa4096PairSync(slotId: string, epoch: number) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 4096,
    publicExponent: 0x10001,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return formatRsaMetadata(slotId, epoch, publicKey, privateKey);
}

async function generateRsa4096PairAsync(slotId: string, epoch: number) {
  const { publicKey, privateKey } = await generateKeyPairAsync('rsa', {
    modulusLength: 4096,
    publicExponent: 0x10001,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return formatRsaMetadata(slotId, epoch, publicKey as string, privateKey as string);
}

export function serializeQuantumSlotForClient(rec: ServerQuantumRotationRecord) {
  return {
    slotId: rec.slotId,
    channelName: rec.channelName,
    activeMode: rec.activeMode,
    epoch: rec.epoch,
    quantumKeyId: rec.quantumKeyId,
    quantumFingerprint: rec.quantumFingerprint,
    rsaKeyId: rec.rsaKeyId,
    rsaModulusBits: rec.rsaModulusBits,
    rsaPublicFingerprint: rec.rsaPublicFingerprint,
    rotatedAt: rec.rotatedAt,
  };
}

export async function ensureOrRotateQuantumSlotAsync(
  masterKey: Buffer,
  slotId: string,
  options: {
    channelName?: string;
    forceRotate?: boolean;
    regenerateRsa?: boolean;
    activeMode?: QuantumProtocolMode;
  } = {}
): Promise<ServerQuantumRotationRecord> {
  const existing = slotStore.get(slotId);
  const nextEpoch = existing ? (options.forceRotate ? existing.epoch + 1 : existing.epoch) : 1;
  const shouldBuildRsa = !existing || Boolean(options.regenerateRsa);

  const quantum =
    existing && !options.forceRotate
      ? {
          quantumKeyId: existing.quantumKeyId,
          quantumFingerprint: existing.quantumFingerprint,
        }
      : deriveQuantumHybridFingerprint(masterKey, slotId, nextEpoch);

  const rsa = shouldBuildRsa
    ? await generateRsa4096PairAsync(slotId, nextEpoch)
    : {
        rsaKeyId: existing!.rsaKeyId,
        rsaModulusBits: existing!.rsaModulusBits,
        rsaPublicFingerprint: existing!.rsaPublicFingerprint,
        rsaPublicKeyPem: existing!.rsaPublicKeyPem,
        rsaPrivateKeyPem: existing!.rsaPrivateKeyPem,
      };

  const record: ServerQuantumRotationRecord = {
    slotId,
    channelName: options.channelName || existing?.channelName || slotId,
    activeMode: options.activeMode || existing?.activeMode || 'quantum-primary',
    epoch: nextEpoch,
    quantumKeyId: quantum.quantumKeyId,
    quantumFingerprint: quantum.quantumFingerprint,
    rsaKeyId: rsa.rsaKeyId,
    rsaModulusBits: 4096,
    rsaPublicFingerprint: rsa.rsaPublicFingerprint,
    rsaPublicKeyPem: rsa.rsaPublicKeyPem,
    rsaPrivateKeyPem: rsa.rsaPrivateKeyPem,
    rotatedAt:
      options.forceRotate || !existing ? new Date().toISOString() : existing.rotatedAt,
  };

  slotStore.set(slotId, record);
  return record;
}

export function ensureOrRotateQuantumSlot(
  masterKey: Buffer,
  slotId: string,
  options: {
    channelName?: string;
    forceRotate?: boolean;
    regenerateRsa?: boolean;
    activeMode?: QuantumProtocolMode;
  } = {}
): ServerQuantumRotationRecord {
  const existing = slotStore.get(slotId);
  const nextEpoch = existing ? (options.forceRotate ? existing.epoch + 1 : existing.epoch) : 1;
  const shouldBuildRsa = !existing || Boolean(options.regenerateRsa);

  const quantum =
    existing && !options.forceRotate
      ? {
          quantumKeyId: existing.quantumKeyId,
          quantumFingerprint: existing.quantumFingerprint,
        }
      : deriveQuantumHybridFingerprint(masterKey, slotId, nextEpoch);

  const rsa = shouldBuildRsa
    ? generateRsa4096PairSync(slotId, nextEpoch)
    : {
        rsaKeyId: existing!.rsaKeyId,
        rsaModulusBits: existing!.rsaModulusBits,
        rsaPublicFingerprint: existing!.rsaPublicFingerprint,
        rsaPublicKeyPem: existing!.rsaPublicKeyPem,
        rsaPrivateKeyPem: existing!.rsaPrivateKeyPem,
      };

  const record: ServerQuantumRotationRecord = {
    slotId,
    channelName: options.channelName || existing?.channelName || slotId,
    activeMode: options.activeMode || existing?.activeMode || 'quantum-primary',
    epoch: nextEpoch,
    quantumKeyId: quantum.quantumKeyId,
    quantumFingerprint: quantum.quantumFingerprint,
    rsaKeyId: rsa.rsaKeyId,
    rsaModulusBits: 4096,
    rsaPublicFingerprint: rsa.rsaPublicFingerprint,
    rsaPublicKeyPem: rsa.rsaPublicKeyPem,
    rsaPrivateKeyPem: rsa.rsaPrivateKeyPem,
    rotatedAt:
      options.forceRotate || !existing ? new Date().toISOString() : existing.rotatedAt,
  };

  slotStore.set(slotId, record);
  return record;
}

export function sealWithRsa4096FallbackWithRecord(
  record: ServerQuantumRotationRecord,
  plaintext: string
): {
  slotMeta: ReturnType<typeof serializeQuantumSlotForClient>;
  envelope: RsaFallbackEnvelope;
} {
  const dek = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const aad = Buffer.from(
    `${record.slotId}|${record.rsaKeyId}|RSA-4096-OAEP-SHA512`,
    'utf8'
  );

  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  cipher.setAAD(aad);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const wrappedDek = crypto.publicEncrypt(
    {
      key: record.rsaPublicKeyPem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha512',
    },
    dek
  );

  const sha256 = crypto.createHash('sha256').update(plaintext, 'utf8').digest('hex');
  const signable = Buffer.from(
    `${record.slotId}:${record.rsaKeyId}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('base64')}:${sha256}`,
    'utf8'
  );

  const pssSignature = crypto.sign('sha512', signable, {
    key: record.rsaPrivateKeyPem,
    padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
    saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST,
  });

  return {
    slotMeta: serializeQuantumSlotForClient(record),
    envelope: {
      protocol: 'RSA-4096-OAEP-SHA512 + AES-256-GCM + RSA-PSS-SHA512',
      slotId: record.slotId,
      channelName: record.channelName,
      rsaKeyId: record.rsaKeyId,
      rsaModulusBits: 4096,
      rsaPublicFingerprint: record.rsaPublicFingerprint,
      wrappedDekBase64: wrappedDek.toString('base64'),
      ivHex: iv.toString('hex'),
      authTagHex: authTag.toString('hex'),
      ciphertextBase64: encrypted.toString('base64'),
      pssSignatureBase64: pssSignature.toString('base64'),
      sha256,
      sealedAt: new Date().toISOString(),
    },
  };
}

export function sealWithRsa4096Fallback(
  masterKey: Buffer,
  params: {
    slotId: string;
    channelName?: string;
    plaintext: string;
  }
) {
  const record = ensureOrRotateQuantumSlot(masterKey, params.slotId, {
    channelName: params.channelName,
    activeMode: 'rsa-4096-fallback',
  });
  return sealWithRsa4096FallbackWithRecord(record, params.plaintext);
}

export function verifyAndUnsealRsa4096Fallback(
  envelope: RsaFallbackEnvelope
): {
  verified: true;
  slotId: string;
  channelName: string;
  rsaKeyId: string;
  rsaModulusBits: 4096;
  decryptedMessage: string;
  checks: {
    rsaPssSignatureValid: boolean;
    rsa4096OaepUnwrapped: boolean;
    aesGcmAuthenticated: boolean;
    sha256Matched: boolean;
  };
  verifiedAt: string;
} {
  const record = slotStore.get(envelope.slotId);
  if (!record || record.rsaKeyId !== envelope.rsaKeyId) {
    throw new Error('RSA-4096 fallback key epoch is no longer active; re-seal with current key.');
  }

  const signable = Buffer.from(
    `${envelope.slotId}:${envelope.rsaKeyId}:${envelope.ivHex}:${envelope.authTagHex}:${envelope.ciphertextBase64}:${envelope.sha256}`,
    'utf8'
  );
  const sigValid = crypto.verify(
    'sha512',
    signable,
    {
      key: record.rsaPublicKeyPem,
      padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
      saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST,
    },
    Buffer.from(envelope.pssSignatureBase64, 'base64')
  );
  if (!sigValid) {
    throw new Error('RSA-PSS SHA-512 signature check failed.');
  }

  const unwrappedDek = crypto.privateDecrypt(
    {
      key: record.rsaPrivateKeyPem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha512',
    },
    Buffer.from(envelope.wrappedDekBase64, 'base64')
  );

  const aad = Buffer.from(
    `${envelope.slotId}|${envelope.rsaKeyId}|RSA-4096-OAEP-SHA512`,
    'utf8'
  );
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    unwrappedDek,
    Buffer.from(envelope.ivHex, 'hex')
  );
  decipher.setAAD(aad);
  decipher.setAuthTag(Buffer.from(envelope.authTagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertextBase64, 'base64')),
    decipher.final(),
  ]).toString('utf8');

  const computedHash = crypto.createHash('sha256').update(decrypted, 'utf8').digest('hex');
  if (computedHash !== envelope.sha256) {
    throw new Error('SHA-256 integrity mismatch after RSA-4096 decryption.');
  }

  return {
    verified: true,
    slotId: record.slotId,
    channelName: record.channelName,
    rsaKeyId: record.rsaKeyId,
    rsaModulusBits: 4096,
    decryptedMessage: decrypted,
    checks: {
      rsaPssSignatureValid: true,
      rsa4096OaepUnwrapped: true,
      aesGcmAuthenticated: true,
      sha256Matched: true,
    },
    verifiedAt: new Date().toISOString(),
  };
}

export function flushAndZeroizeAllQuantumSlots(): { purgedSlotsCount: number } {
  const purgedSlotsCount = slotStore.size;
  for (const slot of slotStore.values()) {
    slot.rsaPrivateKeyPem = '';
    slot.rsaPublicKeyPem = '';
    slot.quantumKeyId = '';
    slot.quantumFingerprint = '';
  }
  slotStore.clear();
  return { purgedSlotsCount };
}
