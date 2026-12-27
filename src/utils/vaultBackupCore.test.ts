import test from 'node:test';
import assert from 'node:assert/strict';
import { CYPHERWORX_COURSES, EDOVO_CERTIFICATES, EIN_DATA } from '../data/userDocuments';
import { buildAllLockedCertificatesAndTraining } from './chainLinkCore';
import { buildEinBracketEnforcementMatrix } from './einComplianceCore';
import {
  MIN_ALLOWED_PBKDF2_ITERATIONS,
  VAULT_BACKUP_FORMAT,
  appendBackupHistory,
  buildBackupFileName,
  buildVaultBackupPayload,
  decryptVaultBackup,
  encryptVaultBackup,
  evaluateBackupPasswordStrength,
  generateStrongPassphrase,
  maskEinValue,
  parseJsonSafely,
  validateEncryptedBackupEnvelope,
} from './vaultBackupCore';

const TEST_ITERATIONS = MIN_ALLOWED_PBKDF2_ITERATIONS; // fast deterministic unit test runs

function makeSampleComplianceSnapshot() {
  const locked = buildAllLockedCertificatesAndTraining('512-568-4013');
  return buildEinBracketEnforcementMatrix(locked.items, {
    locked: true,
    buildLocked: true,
    lockEpoch: 3,
    lastEnforcedAt: '2026-12-27T08:00:00.000Z',
  });
}

test('evaluateBackupPasswordStrength rejects short and common passwords and accepts strong passphrases', () => {
  assert.equal(evaluateBackupPasswordStrength('short1!').valid, false);
  assert.equal(evaluateBackupPasswordStrength('password1234').valid, false);
  assert.equal(evaluateBackupPasswordStrength('aaaaaaaaaaaa').valid, false);

  const generated = generateStrongPassphrase();
  const strength = evaluateBackupPasswordStrength(generated);
  assert.equal(strength.valid, true);
  assert.ok(strength.score >= 3, `Expected score >= 3, got ${strength.score}`);
});

test('full-vault encrypted JSON round-trip preserves EIN & cert records without leaking plaintext in envelope', async () => {
  const complianceSnapshot = makeSampleComplianceSnapshot();
  const password = generateStrongPassphrase();

  const payload = await buildVaultBackupPayload({
    scope: 'full-vault',
    label: 'Annual Tax & Cert Archive',
    einNotice: EIN_DATA,
    complianceSnapshot,
    cypherWorxCourses: CYPHERWORX_COURSES,
    edovoCertificates: EDOVO_CERTIFICATES,
    nowIso: '2026-12-27T08:30:00.000Z',
  });

  const envelope = await encryptVaultBackup(payload, password, {
    iterations: TEST_ITERATIONS,
  });
  const serialized = JSON.stringify(envelope);

  // Confirm no sensitive EIN numbers, address, or certificate titles appear unencrypted
  assert.equal(serialized.includes('43-3387304'), false);
  assert.equal(serialized.includes('43-3387403'), false);
  assert.equal(serialized.includes('3801 SOUTH FIRST ST'), false);
  assert.equal(serialized.includes('Asbestos Safety Awareness'), false);
  assert.equal(serialized.includes(password), false);

  const parsed = parseJsonSafely(serialized);
  const validation = validateEncryptedBackupEnvelope(parsed);
  assert.equal(validation.valid, true);

  const result = await decryptVaultBackup(parsed, password);
  assert.equal(result.integrityVerified, true);
  assert.equal(result.payload.einRecords?.cp575eNotice.ein, '43-3387304');
  assert.equal(result.payload.einRecords?.complianceSnapshot?.ein, '43-3387403');
  assert.equal(result.payload.certificationVault?.summary.cypherWorxTotal, CYPHERWORX_COURSES.length);
  assert.equal(result.payload.certificationVault?.summary.edovoTotal, EDOVO_CERTIFICATES.length);
  assert.equal(result.payload.owner.name, 'Jon William Brammer');
});

test('decryptVaultBackup fails on wrong password, tampered ciphertext, and tampered AAD metadata', async () => {
  const payload = await buildVaultBackupPayload({
    scope: 'ein-only',
    label: 'IRS Backup',
    einNotice: EIN_DATA,
    complianceSnapshot: null,
    cypherWorxCourses: CYPHERWORX_COURSES,
    edovoCertificates: EDOVO_CERTIFICATES,
  });

  const password = 'Cedar-Horizon-Marble-842!';
  const envelope = await encryptVaultBackup(payload, password, {
    iterations: TEST_ITERATIONS,
  });

  await assert.rejects(
    () => decryptVaultBackup(envelope, 'Wrong-Password-999!'),
    /Decryption failed/i
  );

  // Tamper ciphertext byte
  const cipherBytes = Buffer.from(envelope.ciphertextB64, 'base64');
  cipherBytes[0] ^= 0xff;
  const tamperedCipher = {
    ...envelope,
    ciphertextB64: cipherBytes.toString('base64'),
  };
  await assert.rejects(
    () => decryptVaultBackup(tamperedCipher, password),
    /Decryption failed/i
  );

  // Tamper AAD metadata field (label)
  const tamperedMeta = {
    ...envelope,
    metadata: { ...envelope.metadata, label: 'Tampered Label' },
  };
  await assert.rejects(
    () => decryptVaultBackup(tamperedMeta, password),
    /Decryption failed/i
  );
});

test('scope filters include only the selected record groups', async () => {
  const certsOnly = await buildVaultBackupPayload({
    scope: 'certifications-only',
    einNotice: EIN_DATA,
    complianceSnapshot: makeSampleComplianceSnapshot(),
    cypherWorxCourses: CYPHERWORX_COURSES,
    edovoCertificates: EDOVO_CERTIFICATES,
  });
  assert.equal(certsOnly.einRecords, null);
  assert.ok(certsOnly.certificationVault);
  assert.equal(certsOnly.certificationVault.summary.totalRecords, 90);

  const einOnly = await buildVaultBackupPayload({
    scope: 'ein-only',
    einNotice: EIN_DATA,
    complianceSnapshot: makeSampleComplianceSnapshot(),
    cypherWorxCourses: CYPHERWORX_COURSES,
    edovoCertificates: EDOVO_CERTIFICATES,
  });
  assert.equal(einOnly.certificationVault, null);
  assert.ok(einOnly.einRecords);
  assert.equal(einOnly.einRecords.cp575eNotice.ein, '43-3387304');
});

test('validateEncryptedBackupEnvelope rejects downgrade iterations, bad format, and malformed salts', async () => {
  assert.equal(validateEncryptedBackupEnvelope({ format: 'wrong' }).valid, false);

  const payload = await buildVaultBackupPayload({
    scope: 'ein-only',
    einNotice: EIN_DATA,
    complianceSnapshot: null,
    cypherWorxCourses: [],
    edovoCertificates: [],
  });
  const env = await encryptVaultBackup(payload, 'Slate-Falcon-Prism-513!', {
    iterations: TEST_ITERATIONS,
  });

  assert.equal(
    validateEncryptedBackupEnvelope({
      ...env,
      encryption: { ...env.encryption, iterations: 1000 },
    }).valid,
    false
  );
  assert.equal(
    validateEncryptedBackupEnvelope({
      ...env,
      encryption: { ...env.encryption, iterations: 5_000_000 },
    }).valid,
    false
  );
  assert.equal(
    validateEncryptedBackupEnvelope({
      ...env,
      encryption: { ...env.encryption, saltB64: Buffer.from('short').toString('base64') },
    }).valid,
    false
  );
  assert.equal(env.format, VAULT_BACKUP_FORMAT);
});

test('parseJsonSafely strips prototype pollution keys and helpers behave safely', () => {
  const malicious = '{"safe":true,"__proto__":{"polluted":true},"nested":{"constructor":{"x":1},"ok":"yes"}}';
  const cleaned = parseJsonSafely<Record<string, any>>(malicious);
  assert.equal(cleaned.safe, true);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor'), false);
  assert.equal(cleaned.nested.ok, 'yes');
  assert.equal(({} as any).polluted, undefined);

  assert.equal(maskEinValue('43-3387304'), '**-***7304');
  assert.equal(maskEinValue('43-3387403'), '**-***7403');
  assert.equal(maskEinValue('invalid'), '**-*******');

  const name = buildBackupFileName('full-vault', '2026-12-27T08:45:00.000Z', '../Evil Name!! 2026');
  assert.equal(name.includes('..'), false);
  assert.equal(name.includes('/'), false);
  assert.ok(name.endsWith('.apexbackup.json'));

  const history = appendBackupHistory(
    [
      {
        backupId: 'vbk-1',
        createdAt: '2026-12-26T00:00:00.000Z',
        label: 'Old',
        scope: 'full-vault',
        fileName: 'old.apexbackup.json',
        fileSizeBytes: 1024,
        iterations: TEST_ITERATIONS,
        cypherWorxCount: 78,
        edovoCount: 12,
        einRecordsIncluded: true,
        complianceBracketsCount: 3,
        plaintextDigestPrefix: 'abcdef123456',
      },
    ],
    {
      backupId: 'vbk-1',
      createdAt: '2026-12-27T00:00:00.000Z',
      label: 'Updated',
      scope: 'full-vault',
      fileName: 'new.apexbackup.json',
      fileSizeBytes: 2048,
      iterations: TEST_ITERATIONS,
      cypherWorxCount: 78,
      edovoCount: 12,
      einRecordsIncluded: true,
      complianceBracketsCount: 3,
      plaintextDigestPrefix: 'fedcba654321',
    }
  );
  assert.equal(history.length, 1);
  assert.equal(history[0].label, 'Updated');
});
