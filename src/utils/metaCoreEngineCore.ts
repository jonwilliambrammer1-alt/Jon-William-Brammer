import type {
  BuildDomainId,
  BuildDomainSummary,
  FullBuildInventory,
} from './buildIntegrationCore.ts';

export const META_CORE_STORAGE_KEY = 'apex_meta_core_build_one_state_v1';
export const META_CORE_UPDATED_EVENT = 'apex-meta-core-updated';
export const META_CORE_GENESIS_HASH = '0'.repeat(64);
export const META_CORE_VERSION = '1.0.0';
export const ENGINE_BUILD_ONE_LABEL = 'Engine Build One';

export type MetaCoreCombineMode = 'full-combined' | 'core-only' | 'custom-domains';

export type EngineBuildOneStageId =
  | 'inventory-scan'
  | 'meta-core-bind'
  | 'engine-build-one-link'
  | 'crypto-seal'
  | 'health-gate'
  | 'combined-commit';

export interface EngineBuildOneStageSpec {
  id: EngineBuildOneStageId;
  order: number;
  label: string;
  description: string;
}

export const ENGINE_BUILD_ONE_STAGES: ReadonlyArray<EngineBuildOneStageSpec> = [
  {
    id: 'inventory-scan',
    order: 1,
    label: 'Inventory Scan',
    description: 'Index live components, utilities, test suites, data files, and API routes.',
  },
  {
    id: 'meta-core-bind',
    order: 2,
    label: 'Meta Core Bind',
    description: 'Resolve enabled workspace domains into the unified Meta Core registry.',
  },
  {
    id: 'engine-build-one-link',
    order: 3,
    label: 'Engine Build One Link',
    description: 'Link selected modules, API prefixes, and production bundle metrics.',
  },
  {
    id: 'crypto-seal',
    order: 4,
    label: 'SHA-256 Seal',
    description: 'Compute deterministic build fingerprint and chain receipt hash.',
  },
  {
    id: 'health-gate',
    order: 5,
    label: 'Health Gate',
    description: 'Evaluate readiness score, domain coverage, and strict verification rule.',
  },
  {
    id: 'combined-commit',
    order: 6,
    label: 'Combined Commit',
    description: 'Persist combined state, emit build feed event, and broadcast live SSE update.',
  },
];

export const CORE_ONLY_DOMAIN_IDS: ReadonlyArray<BuildDomainId> = [
  'github-build',
  'ai-ml',
  'security-vpn',
  'app-kitchen',
];

export const ALL_BUILD_DOMAIN_IDS: ReadonlyArray<BuildDomainId> = [
  'github-build',
  'agency-burn',
  'ai-ml',
  'security-vpn',
  'comms-rf',
  'gov-compliance',
  'media-vision',
  'app-kitchen',
];

export interface MetaCoreConfig {
  buildName: string;
  active: boolean;
  mode: MetaCoreCombineMode;
  enabledDomainIds: BuildDomainId[];
  autoBindOnBoot: boolean;
  strictVerificationGate: boolean;
}

export interface EngineBuildOneStageResult {
  id: EngineBuildOneStageId;
  label: string;
  status: 'passed' | 'warned' | 'blocked';
  detail: string;
  durationMs: number;
}

export interface EngineBuildOneReceipt {
  runId: string;
  seq: number;
  executedAtIso: string;
  trigger: 'boot' | 'manual' | 'config-sync';
  note: string;
  buildName: string;
  mode: MetaCoreCombineMode;
  boundDomainsCount: number;
  totalDomainsCount: number;
  boundDomainIds: BuildDomainId[];
  boundFilesCount: number;
  boundApiRoutesCount: number;
  boundTestsCount: number;
  buildFingerprint: string;
  readinessScore: number;
  distPresent: boolean;
  stages: EngineBuildOneStageResult[];
  prevHash: string;
  hash: string;
}

export interface MetaCoreChainVerification {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  fingerprintMatchesLive: boolean;
  verifiedAtIso: string;
  detail: string;
}

export interface MetaCoreCombinedSummary {
  readinessScore: number;
  readinessGrade: 'optimal' | 'ready' | 'degraded';
  boundDomainsCount: number;
  totalDomainsCount: number;
  boundFilesCount: number;
  boundComponentsCount: number;
  boundUtilsCount: number;
  boundTestsCount: number;
  boundDataCount: number;
  boundApiRoutesCount: number;
  totalSourceBytes: number;
  distPresent: boolean;
  distSizeBytes: number;
  buildFingerprint: string;
  lastCombinedAtIso: string | null;
  totalRuns: number;
  chainValid: boolean;
}

export interface MetaCoreSnapshot {
  ok: boolean;
  metaCoreVersion: string;
  engineLabel: string;
  config: MetaCoreConfig;
  inventory: FullBuildInventory;
  boundDomains: BuildDomainSummary[];
  summary: MetaCoreCombinedSummary;
  verification: MetaCoreChainVerification;
  receipts: EngineBuildOneReceipt[];
  updatedAtIso: string;
}

export function createDefaultMetaCoreConfig(): MetaCoreConfig {
  return {
    buildName: 'APEX Meta Core · Engine Build One',
    active: true,
    mode: 'full-combined',
    enabledDomainIds: [...ALL_BUILD_DOMAIN_IDS],
    autoBindOnBoot: true,
    strictVerificationGate: true,
  };
}

export function isValidBuildDomainId(value: unknown): value is BuildDomainId {
  return (
    typeof value === 'string' &&
    ALL_BUILD_DOMAIN_IDS.includes(value as BuildDomainId)
  );
}

export function normalizeMetaCoreConfig(
  input: Partial<MetaCoreConfig> | null | undefined,
  fallback: MetaCoreConfig = createDefaultMetaCoreConfig()
): MetaCoreConfig {
  const safe = input && typeof input === 'object' ? input : {};
  const rawName = typeof safe.buildName === 'string' ? safe.buildName.trim() : fallback.buildName;
  const buildName = (rawName || fallback.buildName).slice(0, 80);

  const mode: MetaCoreCombineMode =
    safe.mode === 'full-combined' ||
    safe.mode === 'core-only' ||
    safe.mode === 'custom-domains'
      ? safe.mode
      : fallback.mode;

  let enabledDomainIds: BuildDomainId[];
  if (mode === 'full-combined') {
    enabledDomainIds = [...ALL_BUILD_DOMAIN_IDS];
  } else if (mode === 'core-only') {
    enabledDomainIds = [...CORE_ONLY_DOMAIN_IDS];
  } else {
    const rawDomains = Array.isArray(safe.enabledDomainIds)
      ? safe.enabledDomainIds.filter(isValidBuildDomainId)
      : fallback.enabledDomainIds;
    const deduped = Array.from(new Set(rawDomains));
    enabledDomainIds = deduped.length > 0 ? deduped : [...CORE_ONLY_DOMAIN_IDS];
  }

  return {
    buildName,
    active: typeof safe.active === 'boolean' ? safe.active : fallback.active,
    mode,
    enabledDomainIds,
    autoBindOnBoot:
      typeof safe.autoBindOnBoot === 'boolean' ? safe.autoBindOnBoot : fallback.autoBindOnBoot,
    strictVerificationGate:
      typeof safe.strictVerificationGate === 'boolean'
        ? safe.strictVerificationGate
        : fallback.strictVerificationGate,
  };
}

export function selectMetaCoreDomains(
  inventory: FullBuildInventory,
  config: MetaCoreConfig
): BuildDomainSummary[] {
  const activeSet =
    config.mode === 'full-combined'
      ? new Set<BuildDomainId>(ALL_BUILD_DOMAIN_IDS)
      : config.mode === 'core-only'
      ? new Set<BuildDomainId>(CORE_ONLY_DOMAIN_IDS)
      : new Set<BuildDomainId>(config.enabledDomainIds);

  return inventory.domains.filter((domain) => activeSet.has(domain.id));
}

export function computeBuildReadinessScore(params: {
  boundDomainsCount: number;
  totalDomainsCount: number;
  boundTestsCount: number;
  boundApiRoutesCount: number;
  distPresent: boolean;
  chainValid: boolean;
  active: boolean;
}): number {
  const totalDomains = Math.max(1, params.totalDomainsCount);
  const coverageRatio = Math.min(1, Math.max(0, params.boundDomainsCount / totalDomains));
  const coverageScore = coverageRatio * 40;
  const testsScore = Math.min(1, params.boundTestsCount / 20) * 15;
  const routesScore = Math.min(1, params.boundApiRoutesCount / 40) * 15;
  const chainScore = params.chainValid ? 15 : 0;
  const distScore = params.distPresent ? 10 : 4;
  const activeScore = params.active ? 5 : 0;
  return Math.round(
    Math.min(100, Math.max(0, coverageScore + testsScore + routesScore + chainScore + distScore + activeScore))
  );
}

export function getReadinessGrade(score: number): 'optimal' | 'ready' | 'degraded' {
  if (score >= 88) return 'optimal';
  if (score >= 65) return 'ready';
  return 'degraded';
}

export function buildReceiptCanonicalPayload(receipt: {
  runId: string;
  seq: number;
  executedAtIso: string;
  trigger: string;
  note: string;
  buildName: string;
  mode: string;
  boundDomainIds: ReadonlyArray<string>;
  boundFilesCount: number;
  boundApiRoutesCount: number;
  boundTestsCount: number;
  buildFingerprint: string;
  readinessScore: number;
  prevHash: string;
}): string {
  return JSON.stringify({
    runId: receipt.runId,
    seq: receipt.seq,
    executedAtIso: receipt.executedAtIso,
    trigger: receipt.trigger,
    note: receipt.note,
    buildName: receipt.buildName,
    mode: receipt.mode,
    boundDomainIds: [...receipt.boundDomainIds].sort(),
    boundFilesCount: receipt.boundFilesCount,
    boundApiRoutesCount: receipt.boundApiRoutesCount,
    boundTestsCount: receipt.boundTestsCount,
    buildFingerprint: receipt.buildFingerprint,
    readinessScore: receipt.readinessScore,
    prevHash: receipt.prevHash,
  });
}

export function summarizeCombinedBuild(params: {
  inventory: FullBuildInventory;
  config: MetaCoreConfig;
  receipts: ReadonlyArray<EngineBuildOneReceipt>;
  chainValid: boolean;
}): {
  boundDomains: BuildDomainSummary[];
  summary: MetaCoreCombinedSummary;
} {
  const boundDomains = selectMetaCoreDomains(params.inventory, params.config);
  const boundComponentsCount = boundDomains.reduce((acc, d) => acc + d.componentsCount, 0);
  const boundUtilsCount = boundDomains.reduce((acc, d) => acc + d.utilsCount, 0);
  const boundTestsCount = boundDomains.reduce((acc, d) => acc + d.testsCount, 0);
  const boundDataCount = boundDomains.reduce((acc, d) => acc + d.dataCount, 0);
  const boundFilesCount = boundDomains.reduce((acc, d) => acc + d.totalFiles, 0);
  const boundApiRoutesCount = boundDomains.reduce((acc, d) => acc + d.routesCount, 0);
  const totalSourceBytes = boundDomains.reduce((acc, d) => acc + d.totalBytes, 0);

  const readinessScore = computeBuildReadinessScore({
    boundDomainsCount: boundDomains.length,
    totalDomainsCount: params.inventory.domains.length,
    boundTestsCount,
    boundApiRoutesCount,
    distPresent: params.inventory.totals.distPresent,
    chainValid: params.chainValid,
    active: params.config.active,
  });

  const latestReceipt = params.receipts[0] || null;

  return {
    boundDomains,
    summary: {
      readinessScore,
      readinessGrade: getReadinessGrade(readinessScore),
      boundDomainsCount: boundDomains.length,
      totalDomainsCount: params.inventory.domains.length,
      boundFilesCount,
      boundComponentsCount,
      boundUtilsCount,
      boundTestsCount,
      boundDataCount,
      boundApiRoutesCount,
      totalSourceBytes,
      distPresent: params.inventory.totals.distPresent,
      distSizeBytes: params.inventory.totals.distSizeBytes,
      buildFingerprint: params.inventory.buildFingerprint,
      lastCombinedAtIso: latestReceipt ? latestReceipt.executedAtIso : null,
      totalRuns: params.receipts.length,
      chainValid: params.chainValid,
    },
  };
}

export function verifyChainWithHasher(
  receiptsNewestFirst: ReadonlyArray<EngineBuildOneReceipt>,
  liveFingerprint: string,
  hashFn: (input: string) => string,
  nowIso: string = new Date().toISOString()
): MetaCoreChainVerification {
  if (receiptsNewestFirst.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      fingerprintMatchesLive: true,
      verifiedAtIso: nowIso,
      detail: 'No receipts recorded yet; genesis anchor ready.',
    };
  }

  const ordered = [...receiptsNewestFirst].sort((a, b) => a.seq - b.seq);
  let expectedPrevHash = ordered[0].seq === 1 ? META_CORE_GENESIS_HASH : ordered[0].prevHash;

  for (const receipt of ordered) {
    if (receipt.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        checkedCount: ordered.length,
        brokenAtSeq: receipt.seq,
        fingerprintMatchesLive: false,
        verifiedAtIso: nowIso,
        detail: `Chain link mismatch at run #${receipt.seq}.`,
      };
    }
    const recomputed = hashFn(buildReceiptCanonicalPayload(receipt));
    if (recomputed !== receipt.hash) {
      return {
        valid: false,
        checkedCount: ordered.length,
        brokenAtSeq: receipt.seq,
        fingerprintMatchesLive: false,
        verifiedAtIso: nowIso,
        detail: `Receipt SHA-256 integrity mismatch at run #${receipt.seq}.`,
      };
    }
    expectedPrevHash = receipt.hash;
  }

  const latest = ordered[ordered.length - 1];
  const fingerprintMatchesLive = latest.buildFingerprint === liveFingerprint;

  return {
    valid: true,
    checkedCount: ordered.length,
    brokenAtSeq: null,
    fingerprintMatchesLive,
    verifiedAtIso: nowIso,
    detail: fingerprintMatchesLive
      ? `Verified ${ordered.length} sealed receipt(s); fingerprint matches live build.`
      : `Verified ${ordered.length} sealed receipt(s); live build changed since last combine run.`,
  };
}

export function buildCombinedManifestMarkdown(snapshot: MetaCoreSnapshot): string {
  const { config, summary, verification, boundDomains } = snapshot;
  const lines: string[] = [
    `# ${config.buildName}`,
    '',
    `- **Engine**: ${snapshot.engineLabel} (Meta Core v${snapshot.metaCoreVersion})`,
    `- **Status**: ${config.active ? 'Active' : 'Standby'}`,
    `- **Mode**: ${config.mode}`,
    `- **Readiness**: ${summary.readinessScore}/100 (${summary.readinessGrade})`,
    `- **Build Fingerprint**: \`${summary.buildFingerprint}\``,
    `- **Domains Bound**: ${summary.boundDomainsCount}/${summary.totalDomainsCount}`,
    `- **Source Files Bound**: ${summary.boundFilesCount} (${summary.boundComponentsCount} UI · ${summary.boundUtilsCount} util · ${summary.boundTestsCount} test · ${summary.boundDataCount} data)`,
    `- **API Routes Bound**: ${summary.boundApiRoutesCount}`,
    `- **Chain Verification**: ${verification.valid ? 'VALID' : 'BROKEN'} (${verification.checkedCount} receipts)`,
    '',
    '## Bound Domains',
    '',
    ...boundDomains.map(
      (d) =>
        `- **${d.label}** (\`${d.id}\`): ${d.totalFiles} files, ${d.routesCount} API routes`
    ),
    '',
    `Generated at ${snapshot.updatedAtIso}`,
  ];
  return lines.join('\n');
}
