import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAllLockedCertificatesAndTraining } from './chainLinkCore';
import {
  EIN_433387403_BRACKETS,
  LEGACY_CP575E_EIN,
  LOCKED_COMPLIANCE_EIN,
  LOCKED_COMPLIANCE_EIN_DIGITS,
  buildEinBracketEnforcementMatrix,
  filterEinBracketRecords,
  parseEinBrackets,
  validateEinFormat,
} from './einComplianceCore';

test('validateEinFormat validates canonical 43-3387403 and rejects invalid values', () => {
  const ok = validateEinFormat('433387403');
  assert.equal(ok.valid, true);
  assert.equal(ok.canonical, LOCKED_COMPLIANCE_EIN);
  assert.equal(ok.digits, LOCKED_COMPLIANCE_EIN_DIGITS);

  const dashed = validateEinFormat('43-3387403');
  assert.equal(dashed.valid, true);
  assert.equal(dashed.canonical, '43-3387403');

  const bad = validateEinFormat('12345');
  assert.equal(bad.valid, false);
});

test('parseEinBrackets splits 43-3387403 into [43], [338], [7403] segments', () => {
  const parsed = parseEinBrackets(LOCKED_COMPLIANCE_EIN);
  assert.deepEqual(parsed.segments, ['43', '338', '7403']);
  assert.equal(parsed.notation, '[43]-[338]-[7403]');
  assert.equal(EIN_433387403_BRACKETS.length, 3);
});

test('buildEinBracketEnforcementMatrix enforces 100% of all 90 certs & training records across 3 brackets', () => {
  const portfolio = buildAllLockedCertificatesAndTraining('512-568-4013');
  const snapshot = buildEinBracketEnforcementMatrix(portfolio.items, {
    locked: true,
    buildLocked: true,
    lockEpoch: 2,
    complianceManifestSha256: 'abc123',
  });

  assert.equal(snapshot.ein, '43-3387403');
  assert.equal(snapshot.legacyCp575eEin, LEGACY_CP575E_EIN);
  assert.equal(snapshot.totalCredentials, 90);
  assert.equal(snapshot.coveredCredentials, 90);
  assert.equal(snapshot.coveragePercent, 100);
  assert.equal(snapshot.enforcedBracketsCount, 3);
  assert.equal(snapshot.passedCertificatesCount, 86);
  assert.equal(snapshot.trainingOnlyCount, 4);

  const primarySum = snapshot.brackets.reduce((s, b) => s + b.primaryCount, 0);
  assert.equal(primarySum, 90);
  const b43 = snapshot.brackets.find((b) => b.bracketId === 'bracket-43');
  const b7403 = snapshot.brackets.find((b) => b.bracketId === 'bracket-7403');
  assert.equal(b43?.reinforcedCount, 90);
  assert.equal(b7403?.reinforcedCount, 90);
});

test('filterEinBracketRecords filters by bracket, record type, and search term', () => {
  const portfolio = buildAllLockedCertificatesAndTraining('512-568-4013');
  const snapshot = buildEinBracketEnforcementMatrix(portfolio.items, { locked: true });

  const pythonRecords = filterEinBracketRecords(snapshot.records, {
    bracketId: 'bracket-338',
    kindFilter: 'Certificate',
    searchQuery: 'python',
  });
  assert.ok(pythonRecords.length >= 1);
  assert.ok(pythonRecords.every((r) => r.primaryBracketId === 'bracket-338'));

  const trainings = filterEinBracketRecords(snapshot.records, {
    kindFilter: 'Training',
  });
  assert.equal(trainings.length, 4);
});
