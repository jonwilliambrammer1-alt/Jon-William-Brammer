import test from 'node:test';
import assert from 'node:assert/strict';
import { CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments';
import {
  buildBoundCertificateMatrix,
  buildDeterministicAiPushSummary,
  buildSafeFlushSteps,
  classifyCertificateDomain,
  classifyCoreTelecomDomain,
  computeCertifiedDomainCounts,
  filterBoundCertificates,
  getCertifiedActionLabel,
  isValidTelecomAction,
} from './certifiedLineIntegration';

test('userDocuments binds 512-568-4013 onto every Passed CypherWorx and Edovo certification', () => {
  const passedCypher = CYPHERWORX_COURSES.filter((c) => c.status === 'Passed');
  const passedEdovo = EDOVO_CERTIFICATES.filter((e) => e.status === 'Passed');

  assert.equal(passedCypher.length, 77);
  assert.equal(passedEdovo.length, 9);

  for (const c of passedCypher) {
    assert.equal(c.boundPhoneLine, '512-568-4013');
    assert.ok(Array.isArray(c.integrationDomains) && c.integrationDomains.length > 0);
  }
  for (const e of passedEdovo) {
    assert.equal(e.boundPhoneLine, '512-568-4013');
    assert.ok(Array.isArray(e.integrationDomains) && e.integrationDomains.length > 0);
  }

  const notAttempted = CYPHERWORX_COURSES.find((c) => c.status === 'Not Attempted');
  assert.ok(notAttempted);
  assert.equal(notAttempted.boundPhoneLine, undefined);
});

test('buildBoundCertificateMatrix binds ALL 86 passed certifications into 512-568-4013 across all domains', () => {
  const matrix = buildBoundCertificateMatrix('512-568-4013');
  const counts = computeCertifiedDomainCounts(matrix);

  assert.equal(counts.totalBound, 86);
  assert.equal(counts.cypherWorxBound, 77);
  assert.equal(counts.edovoBound, 9);
  assert.equal(counts.icsCount, 2, 'Should include both ICS certificates');
  assert.equal(counts.csCount, 2, 'Should include both Computer Science certificates');
  assert.equal(counts.pythonCount, 1, 'Should include Python coding certificate');
  assert.equal(counts.aiCount, 1, 'Should include Introduction to AI certificate');
  assert.ok(counts.communicationsCount >= 7, 'Should include all communications certificates');
  assert.ok(counts.safetyOshaCount >= 40, 'Should include all OSHA and safety certificates');
  assert.ok(counts.securityHipaaCount >= 3, 'Should include Information Security, HIPAA, and Emergency Survival');
  assert.ok(counts.legalGovernanceCount >= 4, 'Should include Legal Studies, Federal Laws, Civics, and Governance');
  assert.ok(counts.operationsDigitalCount >= 10, 'Should include Marketing, Virtual Teams, and Tech certifications');
  assert.ok(counts.totalCeus > 6, 'Should aggregate earned CEU total');

  for (const cert of matrix) {
    assert.equal(cert.boundPhoneLine, '512-568-4013');
    assert.equal(cert.safePushEnabled, true);
    assert.equal(cert.aiIntegrated, true);
  }
});

test('classifyCertificateDomain and classifyCoreTelecomDomain categorize all certification domains accurately', () => {
  assert.equal(classifyCertificateDomain('Incident Command System ICS-100'), 'ics');
  assert.equal(
    classifyCertificateDomain('Incident Command System (ICS) Overview for Executives and Senior Officials'),
    'ics'
  );
  assert.equal(classifyCertificateDomain('Computer Science'), 'computer-science');
  assert.equal(classifyCertificateDomain('Computer Science Principles: Programming'), 'computer-science');
  assert.equal(classifyCertificateDomain('CODING WITH PYTHON FROM CODE YOUR DREAMS (Oct2024)'), 'python');
  assert.equal(classifyCertificateDomain('Introduction to Artificial Intelligence'), 'artificial-intelligence');
  assert.equal(classifyCertificateDomain('Business Communication'), 'communications');
  assert.equal(classifyCertificateDomain('Ladder Safety'), 'safety-osha');
  assert.equal(classifyCertificateDomain('Understanding the Basic Concepts of HIPAA'), 'security-hipaa');
  assert.equal(classifyCertificateDomain('Introduction to Legal Studies'), 'legal-governance');
  assert.equal(classifyCertificateDomain('Digital Marketing Foundations'), 'operations-digital');

  assert.equal(classifyCoreTelecomDomain('Ladder Safety'), null);
});

test('filterBoundCertificates filters cleanly by category, source, and search text', () => {
  const matrix = buildBoundCertificateMatrix('512-568-4013');
  assert.equal(filterBoundCertificates(matrix, { categoryFilter: 'ics' }).length, 2);
  assert.equal(filterBoundCertificates(matrix, { sourceFilter: 'Edovo' }).length, 9);
  assert.equal(filterBoundCertificates(matrix, { sourceFilter: 'CypherWorx' }).length, 77);

  const pythonSearch = filterBoundCertificates(matrix, { searchQuery: 'Code Your Dreams' });
  assert.equal(pythonSearch.length, 1);
  assert.equal(pythonSearch[0].category, 'python');

  const forkliftSearch = filterBoundCertificates(matrix, { searchQuery: 'Forklift' });
  assert.equal(forkliftSearch.length, 2);
  assert.equal(forkliftSearch[0].category, 'safety-osha');
});

test('telecom action validation and deterministic Introduction to AI safe push formatting work across call and text flows', () => {
  assert.equal(isValidTelecomAction('make-call'), true);
  assert.equal(isValidTelecomAction('receive-call'), true);
  assert.equal(isValidTelecomAction('send-text'), true);
  assert.equal(isValidTelecomAction('receive-text'), true);
  assert.equal(isValidTelecomAction('invalid-action'), false);

  assert.equal(getCertifiedActionLabel('send-text'), 'Outgoing SMS / Text');
  const summary = buildDeterministicAiPushSummary({
    actionType: 'receive-text',
    phoneNumber: '512-568-4013',
    payloadText: 'Perimeter all-clear confirmation.',
    boundCount: 86,
  });
  assert.match(summary, /Introduction to AI/);
  assert.match(summary, /512-568-4013/);
  assert.match(summary, /all 86 bound/);
});

test('buildSafeFlushSteps produces structured 4-stage safe flush and full-effect confirmation steps', () => {
  const steps = buildSafeFlushSteps({
    drainedBuffersCount: 2,
    sealedRecordsCount: 6,
    boundCertificatesCount: 86,
    rotatedSignalEpoch: 4,
    rotatedQuantumEpoch: 3,
  });
  assert.equal(steps.length, 4);
  assert.match(steps[0], /Drained 2/);
  assert.match(steps[1], /Sealed 6 telecom records and all 86 bound certificate/);
  assert.match(steps[2], /Epoch 4.*Epoch 3/);
  assert.match(steps[3], /full effect active/i);
});
