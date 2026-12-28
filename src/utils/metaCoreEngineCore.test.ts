import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  ALL_BUILD_DOMAIN_IDS,
  CORE_ONLY_DOMAIN_IDS,
  META_CORE_GENESIS_HASH,
  buildCombinedManifestMarkdown,
  buildReceiptCanonicalPayload,
  computeBuildReadinessScore,
  createDefaultMetaCoreConfig,
  getReadinessGrade,
  normalizeMetaCoreConfig,
  selectMetaCoreDomains,
  summarizeCombinedBuild,
  verifyChainWithHasher,
  type EngineBuildOneReceipt,
} from './metaCoreEngineCore.ts';
import type { FullBuildInventory } from './buildIntegrationCore.ts';

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function makeMockInventory(fingerprint = 'a'.repeat(64)): FullBuildInventory {
  return {
    packageName: 'apex-synapse',
    packageVersion: '1.0.0',
    scannedAtIso: '2026-12-28T00:00:00.000Z',
    buildFingerprint: fingerprint,
    totals: {
      components: 80,
      utils: 60,
      tests: 32,
      dataFiles: 4,
      apiRoutes: 85,
      routeGroups: 24,
      totalSourceFiles: 176,
      totalSourceBytes: 500_000,
      distPresent: true,
      distFilesCount: 12,
      distSizeBytes: 2_000_000,
    },
    domains: ALL_BUILD_DOMAIN_IDS.map((id) => ({
      id,
      label: `Domain ${id}`,
      shortLabel: id,
      description: `Description for ${id}`,
      accent: 'cyan',
      componentsCount: 10,
      utilsCount: 7,
      testsCount: 4,
      dataCount: 1,
      routesCount: 10,
      totalFiles: 22,
      totalBytes: 62_500,
      sampleFiles: [`Sample${id}`],
      routePrefixes: [`/api/${id}`],
    })),
    routeGroups: [],
  };
}

function makeSignedReceipt(
  seq: number,
  prevHash: string,
  buildFingerprint: string
): EngineBuildOneReceipt {
  const base = {
    runId: `MCO-RUN-${String(seq).padStart(4, '0')}`,
    seq,
    executedAtIso: '2026-12-28T00:00:00.000Z',
    trigger: 'manual' as const,
    note: `Run ${seq}`,
    buildName: 'APEX Meta Core · Engine Build One',
    mode: 'full-combined' as const,
    boundDomainsCount: 8,
    totalDomainsCount: 8,
    boundDomainIds: [...ALL_BUILD_DOMAIN_IDS],
    boundFilesCount: 176,
    boundApiRoutesCount: 80,
    boundTestsCount: 32,
    buildFingerprint,
    readinessScore: 100,
    distPresent: true,
    stages: [],
    prevHash,
  };
  return {
    ...base,
    hash: sha256(buildReceiptCanonicalPayload(base)),
  };
}

test('normalizeMetaCoreConfig enforces modes, valid domains, and safe fallbacks', () => {
  const full = normalizeMetaCoreConfig({ mode: 'full-combined', enabledDomainIds: ['ai-ml'] });
  assert.equal(full.enabledDomainIds.length, ALL_BUILD_DOMAIN_IDS.length);

  const core = normalizeMetaCoreConfig({ mode: 'core-only' });
  assert.deepEqual(core.enabledDomainIds, CORE_ONLY_DOMAIN_IDS);

  const custom = normalizeMetaCoreConfig({
    mode: 'custom-domains',
    enabledDomainIds: ['ai-ml', 'ai-ml', 'invalid-domain' as never, 'agency-burn'],
    buildName: '   ',
  });
  assert.deepEqual(custom.enabledDomainIds, ['ai-ml', 'agency-burn']);
  assert.equal(custom.buildName, createDefaultMetaCoreConfig().buildName);

  const emptyCustom = normalizeMetaCoreConfig({
    mode: 'custom-domains',
    enabledDomainIds: [],
  });
  assert.deepEqual(emptyCustom.enabledDomainIds, CORE_ONLY_DOMAIN_IDS);
});

test('selectMetaCoreDomains and summarizeCombinedBuild compute exact totals and readiness score', () => {
  const inv = makeMockInventory();
  const cfg = normalizeMetaCoreConfig({
    mode: 'custom-domains',
    enabledDomainIds: ['ai-ml', 'github-build'],
    active: true,
  });

  const selected = selectMetaCoreDomains(inv, cfg);
  assert.equal(selected.length, 2);

  const { summary } = summarizeCombinedBuild({
    inventory: inv,
    config: cfg,
    receipts: [],
    chainValid: true,
  });

  assert.equal(summary.boundDomainsCount, 2);
  assert.equal(summary.boundFilesCount, 44);
  assert.equal(summary.boundApiRoutesCount, 20);
  assert.equal(summary.totalSourceBytes, 125_000);
  assert.equal(summary.readinessGrade, getReadinessGrade(summary.readinessScore));

  const optimal = computeBuildReadinessScore({
    boundDomainsCount: 8,
    totalDomainsCount: 8,
    boundTestsCount: 32,
    boundApiRoutesCount: 80,
    distPresent: true,
    chainValid: true,
    active: true,
  });
  assert.equal(optimal, 100);
  assert.equal(getReadinessGrade(optimal), 'optimal');

  const degraded = computeBuildReadinessScore({
    boundDomainsCount: 1,
    totalDomainsCount: 8,
    boundTestsCount: 2,
    boundApiRoutesCount: 2,
    distPresent: false,
    chainValid: false,
    active: false,
  });
  assert.ok(degraded < 65);
  assert.equal(getReadinessGrade(degraded), 'degraded');
});

test('verifyChainWithHasher accepts intact SHA-256 chains, detects drift, and catches tampering', () => {
  const fp = 'f'.repeat(64);
  const r1 = makeSignedReceipt(1, META_CORE_GENESIS_HASH, fp);
  const r2 = makeSignedReceipt(2, r1.hash, fp);

  const ok = verifyChainWithHasher([r2, r1], fp, sha256);
  assert.equal(ok.valid, true);
  assert.equal(ok.checkedCount, 2);
  assert.equal(ok.fingerprintMatchesLive, true);

  const drift = verifyChainWithHasher([r2, r1], 'e'.repeat(64), sha256);
  assert.equal(drift.valid, true);
  assert.equal(drift.fingerprintMatchesLive, false);

  const tampered = { ...r2, boundFilesCount: 999 };
  const broken = verifyChainWithHasher([tampered, r1], fp, sha256);
  assert.equal(broken.valid, false);
  assert.equal(broken.brokenAtSeq, 2);

  const unlinked = { ...r2, prevHash: 'b'.repeat(64) };
  const brokenLink = verifyChainWithHasher([unlinked, r1], fp, sha256);
  assert.equal(brokenLink.valid, false);
  assert.equal(brokenLink.brokenAtSeq, 2);
});

test('buildCombinedManifestMarkdown outputs structured combined specification', () => {
  const inv = makeMockInventory();
  const cfg = createDefaultMetaCoreConfig();
  const r1 = makeSignedReceipt(1, META_CORE_GENESIS_HASH, inv.buildFingerprint);
  const verification = verifyChainWithHasher([r1], inv.buildFingerprint, sha256);
  const { boundDomains, summary } = summarizeCombinedBuild({
    inventory: inv,
    config: cfg,
    receipts: [r1],
    chainValid: verification.valid,
  });

  const md = buildCombinedManifestMarkdown({
    ok: true,
    metaCoreVersion: '1.0.0',
    engineLabel: 'Engine Build One',
    config: cfg,
    inventory: inv,
    boundDomains,
    summary,
    verification,
    receipts: [r1],
    updatedAtIso: '2026-12-28T00:00:00.000Z',
  });

  assert.match(md, /# APEX Meta Core · Engine Build One/);
  assert.match(md, /Engine Build One/);
  assert.match(md, /Bound Domains/);
  assert.match(md, /VALID/);
});
