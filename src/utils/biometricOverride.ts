export type FingerprintMethod = 'webauthn-platform' | 'enclave-sha256';
export type FacialMethod = 'camera-liveness' | 'calibrated-face-mesh';

export interface BiometricVerificationAttestation {
  fingerprintVerified: boolean;
  fingerprintMethod: FingerprintMethod;
  fingerprintSignature: string;
  facialVerified: boolean;
  facialMethod: FacialMethod;
  facialVectorHash: string;
  facialConfidence: number;
  livenessScore: number;
  verifiedAt: string;
}

export interface BiometricEvaluationResult {
  verified: boolean;
  fingerprintOk: boolean;
  facialOk: boolean;
  freshnessOk: boolean;
  combinedScore: number;
  reason?: string;
}

export const BIOMETRIC_MAX_AGE_MS = 5 * 60 * 1000;
export const MIN_FACIAL_CONFIDENCE = 85;
export const MIN_LIVENESS_SCORE = 80;

export function createInitialBiometricAttestation(): BiometricVerificationAttestation {
  return {
    fingerprintVerified: false,
    fingerprintMethod: 'enclave-sha256',
    fingerprintSignature: '',
    facialVerified: false,
    facialMethod: 'calibrated-face-mesh',
    facialVectorHash: '',
    facialConfidence: 0,
    livenessScore: 0,
    verifiedAt: '',
  };
}

export function isValidHexDigest(value: unknown, minLen: number = 16): boolean {
  return (
    typeof value === 'string' &&
    value.trim().length >= minLen &&
    /^[a-f0-9_-]+$/i.test(value.trim())
  );
}

export function isBiometricAttestationFresh(
  verifiedAt: string,
  nowMs: number = Date.now(),
  maxAgeMs: number = BIOMETRIC_MAX_AGE_MS
): boolean {
  if (!verifiedAt || typeof verifiedAt !== 'string') return false;
  const parsed = Date.parse(verifiedAt);
  if (Number.isNaN(parsed)) return false;
  const age = nowMs - parsed;
  return age >= -30_000 && age <= maxAgeMs;
}

export function evaluateBiometricConfirmation(
  attestation: Partial<BiometricVerificationAttestation> | null | undefined,
  options?: {
    requireFingerprint?: boolean;
    requireFacial?: boolean;
    nowMs?: number;
  }
): BiometricEvaluationResult {
  const requireFingerprint = options?.requireFingerprint !== false;
  const requireFacial = options?.requireFacial !== false;
  const nowMs = options?.nowMs ?? Date.now();

  if (!attestation || typeof attestation !== 'object') {
    return {
      verified: false,
      fingerprintOk: false,
      facialOk: false,
      freshnessOk: false,
      combinedScore: 0,
      reason: 'Biometric fingerprint and facial recognition confirmation is required.',
    };
  }

  const fingerprintOk =
    !requireFingerprint ||
    (attestation.fingerprintVerified === true &&
      isValidHexDigest(attestation.fingerprintSignature, 16));

  const facialConfidence = Number(attestation.facialConfidence ?? 0);
  const livenessScore = Number(attestation.livenessScore ?? 0);

  const facialOk =
    !requireFacial ||
    (attestation.facialVerified === true &&
      isValidHexDigest(attestation.facialVectorHash, 16) &&
      Number.isFinite(facialConfidence) &&
      facialConfidence >= MIN_FACIAL_CONFIDENCE &&
      facialConfidence <= 100 &&
      Number.isFinite(livenessScore) &&
      livenessScore >= MIN_LIVENESS_SCORE &&
      livenessScore <= 100);

  const requiresAny = requireFingerprint || requireFacial;
  const freshnessOk =
    !requiresAny || isBiometricAttestationFresh(String(attestation.verifiedAt || ''), nowMs);

  const fpScore = attestation.fingerprintVerified ? 100 : 0;
  const faceScore = attestation.facialVerified
    ? Math.round((facialConfidence + livenessScore) / 2)
    : 0;
  const combinedScore = Math.round((fpScore + faceScore) / 2);

  if (!fingerprintOk) {
    return {
      verified: false,
      fingerprintOk: false,
      facialOk,
      freshnessOk,
      combinedScore,
      reason: 'Fingerprint biometric scan must be confirmed before executing Master Override.',
    };
  }

  if (!facialOk) {
    return {
      verified: false,
      fingerprintOk,
      facialOk: false,
      freshnessOk,
      combinedScore,
      reason:
        'Facial recognition and liveness verification (85%+ match, 80%+ liveness) are required.',
    };
  }

  if (!freshnessOk) {
    return {
      verified: false,
      fingerprintOk,
      facialOk,
      freshnessOk: false,
      combinedScore,
      reason: 'Biometric scan has expired. Re-verify fingerprint and facial recognition.',
    };
  }

  return {
    verified: true,
    fingerprintOk: true,
    facialOk: true,
    freshnessOk: true,
    combinedScore,
  };
}

export async function digestBiometricSample(label: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(label);
    const buf = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic 32-char hex string when SubtleCrypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < label.length; i++) {
    const c = label.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(2);
}
