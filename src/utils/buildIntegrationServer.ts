import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  BUILD_DOMAIN_META,
  classifyApiRouteDomain,
  classifyComponentDomain,
  classifyDataDomain,
  classifyUtilDomain,
  type BuildDomainId,
  type BuildDomainSummary,
  type BuildFileEntry,
  type BuildRouteGroupSummary,
  type FullBuildInventory,
  type GitHubIntegrationManifest,
} from './buildIntegrationCore.ts';
import type { GitHubFeedConfig } from './githubBuildFeedCore.ts';
import { inspectLocalBuildBundle } from './githubBuildFeedServer.ts';

function readDirFiles(
  rootDir: string,
  relDir: string,
  matcher: (name: string) => boolean
): Array<{ relPath: string; name: string; sizeBytes: number }> {
  const fullDir = path.resolve(rootDir, relDir);
  if (!fs.existsSync(fullDir)) return [];
  const entries: Array<{ relPath: string; name: string; sizeBytes: number }> = [];
  let names: fs.Dirent[] = [];
  try {
    names = fs.readdirSync(fullDir, { withFileTypes: true });
  } catch {
    return [];
  }
  for (const dirent of names) {
    if (!dirent.isFile() || !matcher(dirent.name)) continue;
    try {
      const stat = fs.statSync(path.join(fullDir, dirent.name));
      entries.push({
        relPath: `${relDir}/${dirent.name}`,
        name: dirent.name,
        sizeBytes: stat.size,
      });
    } catch {
      // Skip transient unreadable files
    }
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

function scanServerApiRouteGroups(rootDir: string): {
  groups: BuildRouteGroupSummary[];
  totalRoutes: number;
  signatures: string[];
} {
  const serverPath = path.resolve(rootDir, 'server.ts');
  if (!fs.existsSync(serverPath)) {
    return { groups: [], totalRoutes: 0, signatures: [] };
  }
  let content = '';
  try {
    content = fs.readFileSync(serverPath, 'utf8');
  } catch {
    return { groups: [], totalRoutes: 0, signatures: [] };
  }

  const routeRe = /app\.(get|post|put|patch|delete)\(\s*['"](\/api\/[^'"]+)['"]/g;
  const byPrefix = new Map<string, { count: number; methods: Set<string> }>();
  const signatures: string[] = [];
  let totalRoutes = 0;

  let match: RegExpExecArray | null = null;
  while ((match = routeRe.exec(content)) !== null) {
    const method = match[1].toUpperCase();
    const routePath = match[2];
    const prefix = routePath.replace(/^\/api\//, '').split('/')[0] || 'core';
    signatures.push(`${method} ${routePath}`);
    totalRoutes += 1;

    const bucket = byPrefix.get(prefix) || { count: 0, methods: new Set<string>() };
    bucket.count += 1;
    bucket.methods.add(method);
    byPrefix.set(prefix, bucket);
  }

  const groups: BuildRouteGroupSummary[] = Array.from(byPrefix.entries())
    .map(([prefix, info]) => ({
      prefix,
      domain: classifyApiRouteDomain(prefix),
      count: info.count,
      methods: Array.from(info.methods).sort(),
    }))
    .sort((a, b) => b.count - a.count || a.prefix.localeCompare(b.prefix));

  signatures.sort();
  return { groups, totalRoutes, signatures };
}

export function scanFullBuildInventory(rootDir: string = process.cwd()): FullBuildInventory {
  const bundle = inspectLocalBuildBundle(rootDir);
  const componentFiles = readDirFiles(rootDir, 'src/components', (n) => /\.(tsx|ts)$/.test(n));
  const utilFiles = readDirFiles(rootDir, 'src/utils', (n) => /\.(ts|tsx)$/.test(n));
  const dataFiles = readDirFiles(rootDir, 'src/data', (n) => /\.(ts|tsx|json)$/.test(n));
  const { groups: routeGroups, totalRoutes: apiRoutes, signatures: routeSigs } =
    scanServerApiRouteGroups(rootDir);

  const allEntries: BuildFileEntry[] = [];

  for (const f of componentFiles) {
    allEntries.push({
      path: f.relPath,
      name: f.name,
      category: 'component',
      domain: classifyComponentDomain(f.name),
      sizeBytes: f.sizeBytes,
    });
  }

  for (const f of utilFiles) {
    const isTest = /\.test\.(ts|tsx)$/.test(f.name);
    allEntries.push({
      path: f.relPath,
      name: f.name,
      category: isTest ? 'test' : 'util',
      domain: classifyUtilDomain(f.name),
      sizeBytes: f.sizeBytes,
    });
  }

  for (const f of dataFiles) {
    allEntries.push({
      path: f.relPath,
      name: f.name,
      category: 'data',
      domain: classifyDataDomain(f.name),
      sizeBytes: f.sizeBytes,
    });
  }

  const domainBuckets = new Map<
    BuildDomainId,
    {
      componentsCount: number;
      utilsCount: number;
      testsCount: number;
      dataCount: number;
      routesCount: number;
      totalBytes: number;
      sampleFiles: string[];
      routePrefixes: string[];
    }
  >();

  for (const meta of BUILD_DOMAIN_META) {
    domainBuckets.set(meta.id, {
      componentsCount: 0,
      utilsCount: 0,
      testsCount: 0,
      dataCount: 0,
      routesCount: 0,
      totalBytes: 0,
      sampleFiles: [],
      routePrefixes: [],
    });
  }

  let components = 0;
  let utils = 0;
  let tests = 0;
  let dataCount = 0;
  let totalSourceBytes = 0;

  for (const entry of allEntries) {
    const bucket = domainBuckets.get(entry.domain);
    if (!bucket) continue;
    bucket.totalBytes += entry.sizeBytes;
    totalSourceBytes += entry.sizeBytes;

    if (entry.category === 'component') {
      components += 1;
      bucket.componentsCount += 1;
    } else if (entry.category === 'util') {
      utils += 1;
      bucket.utilsCount += 1;
    } else if (entry.category === 'test') {
      tests += 1;
      bucket.testsCount += 1;
    } else {
      dataCount += 1;
      bucket.dataCount += 1;
    }

    if (entry.category !== 'test' && bucket.sampleFiles.length < 10) {
      bucket.sampleFiles.push(entry.name.replace(/\.(tsx|ts)$/, ''));
    }
  }

  for (const grp of routeGroups) {
    const bucket = domainBuckets.get(grp.domain);
    if (!bucket) continue;
    bucket.routesCount += grp.count;
    bucket.routePrefixes.push(`/api/${grp.prefix}`);
  }

  const hash = crypto.createHash('sha256');
  for (const entry of allEntries.sort((a, b) => a.path.localeCompare(b.path))) {
    hash.update(`${entry.path}:${entry.sizeBytes}\n`);
  }
  for (const sig of routeSigs) {
    hash.update(`route:${sig}\n`);
  }
  hash.update(`dist:${bundle.distFilesCount}:${bundle.distSizeBytes}\n`);
  const buildFingerprint = hash.digest('hex');

  const domains: BuildDomainSummary[] = BUILD_DOMAIN_META.map((meta) => {
    const b = domainBuckets.get(meta.id)!;
    const totalFiles = b.componentsCount + b.utilsCount + b.testsCount + b.dataCount;
    return {
      ...meta,
      componentsCount: b.componentsCount,
      utilsCount: b.utilsCount,
      testsCount: b.testsCount,
      dataCount: b.dataCount,
      routesCount: b.routesCount,
      totalFiles,
      totalBytes: b.totalBytes,
      sampleFiles: b.sampleFiles,
      routePrefixes: b.routePrefixes,
    };
  });

  return {
    packageName: bundle.packageName,
    packageVersion: bundle.packageVersion,
    scannedAtIso: new Date().toISOString(),
    buildFingerprint,
    totals: {
      components,
      utils,
      tests,
      dataFiles: dataCount,
      apiRoutes,
      routeGroups: routeGroups.length,
      totalSourceFiles: allEntries.length,
      totalSourceBytes,
      distPresent: bundle.distPresent,
      distFilesCount: bundle.distFilesCount,
      distSizeBytes: bundle.distSizeBytes,
    },
    domains,
    routeGroups,
  };
}

export function buildGitHubIntegrationManifest(
  inventory: FullBuildInventory,
  config: GitHubFeedConfig,
  feedSummary: {
    total: number;
    githubCount: number;
    buildCount: number;
    moduleCount: number;
    agencyCount: number;
    errorCount: number;
  }
): GitHubIntegrationManifest {
  return {
    schemaVersion: '1.0.0',
    generatedAtIso: new Date().toISOString(),
    app: {
      name: inventory.packageName,
      version: inventory.packageVersion,
      buildFingerprint: inventory.buildFingerprint,
    },
    github: {
      repoSlug: config.repoSlug,
      autoSyncEnabled: config.autoSyncEnabled,
      pollIntervalSec: config.pollIntervalSec,
      webhookPath: '/api/github-feed/webhook',
      streamPath: '/api/github-feed/stream',
    },
    inventory,
    feedSummary,
  };
}
