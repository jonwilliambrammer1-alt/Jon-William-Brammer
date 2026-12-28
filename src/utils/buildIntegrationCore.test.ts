import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILD_DOMAIN_META,
  classifyApiRouteDomain,
  classifyComponentDomain,
  formatApiRouteBridgeMeta,
  formatFingerprintShort,
  generateGitHubActionsWorkflowYaml,
  shouldBridgeApiRequest,
} from './buildIntegrationCore.ts';
import {
  buildGitHubIntegrationManifest,
  scanFullBuildInventory,
} from './buildIntegrationServer.ts';
import { DEFAULT_GITHUB_FEED_CONFIG } from './githubBuildFeedCore.ts';

test('shouldBridgeApiRequest accepts mutating build routes and skips GET, self-feed, agency-burn, and auth paths', () => {
  assert.equal(shouldBridgeApiRequest('POST', '/api/burn-notice/issue'), true);
  assert.equal(shouldBridgeApiRequest('PATCH', '/api/vpn/rotate'), true);
  assert.equal(shouldBridgeApiRequest('DELETE', '/api/rf/channel/1'), true);

  assert.equal(shouldBridgeApiRequest('GET', '/api/burn-notice/state'), false);
  assert.equal(shouldBridgeApiRequest('POST', '/api/github-feed/sync'), false);
  assert.equal(shouldBridgeApiRequest('POST', '/api/agency-burn/pulse'), false);
  assert.equal(shouldBridgeApiRequest('POST', '/api/laview/auth/login'), false);
  assert.equal(shouldBridgeApiRequest('POST', '/api/custom/rotate-secret'), false);
  assert.equal(shouldBridgeApiRequest('POST', '/api/user/token'), false);
  assert.equal(shouldBridgeApiRequest('POST', '/not-api/test'), false);
});

test('domain classification maps components and API route prefixes accurately across all 8 domains', () => {
  assert.equal(classifyComponentDomain('GitHubBuildFeedHub.tsx'), 'github-build');
  assert.equal(classifyComponentDomain('AgencyBurnNoticerHub.tsx'), 'agency-burn');
  assert.equal(classifyComponentDomain('HyperMlCoreHub.tsx'), 'ai-ml');
  assert.equal(classifyComponentDomain('MetaCoreEngineBuildOneHub.tsx'), 'ai-ml');
  assert.equal(classifyComponentDomain('FortressVpnHub.tsx'), 'security-vpn');
  assert.equal(classifyComponentDomain('RfTransponderHub.tsx'), 'comms-rf');
  assert.equal(classifyComponentDomain('EinComplianceHub.tsx'), 'gov-compliance');
  assert.equal(classifyComponentDomain('LaViewLoginHub.tsx'), 'media-vision');
  assert.equal(classifyComponentDomain('RecipeList.tsx'), 'app-kitchen');

  assert.equal(classifyApiRouteDomain('github-feed'), 'github-build');
  assert.equal(classifyApiRouteDomain('agency-burn'), 'agency-burn');
  assert.equal(classifyApiRouteDomain('gemini-helium'), 'ai-ml');
  assert.equal(classifyApiRouteDomain('meta-core'), 'ai-ml');
  assert.equal(classifyApiRouteDomain('vpn'), 'security-vpn');
  assert.equal(classifyApiRouteDomain('rf'), 'comms-rf');
  assert.equal(classifyApiRouteDomain('gov-comms'), 'gov-compliance');
  assert.equal(classifyApiRouteDomain('laview'), 'media-vision');
  assert.equal(classifyApiRouteDomain('generate-recipe'), 'app-kitchen');
});

test('formatApiRouteBridgeMeta sanitizes URLs and maps HTTP status severity', () => {
  const okMeta = formatApiRouteBridgeMeta('POST', '/api/vpn/rotate?debug=1', 200);
  assert.equal(okMeta.domain, 'security-vpn');
  assert.equal(okMeta.severity, 'success');
  assert.equal(okMeta.refLabel, 'HTTP 200');
  assert.ok(!okMeta.title.includes('debug=1'));

  const errMeta = formatApiRouteBridgeMeta('POST', '/api/rf/transmit', 503);
  assert.equal(errMeta.severity, 'error');
  assert.equal(errMeta.domain, 'comms-rf');
});

test('generateGitHubActionsWorkflowYaml produces valid workflow referencing secrets safely', () => {
  const yaml = generateGitHubActionsWorkflowYaml(
    'vitejs/vite',
    'https://example.run.app/api/github-feed/webhook'
  );
  assert.match(yaml, /Checkout repository \(vitejs\/vite\)/);
  assert.match(yaml, /APEX_WEBHOOK_SECRET/);
  assert.match(yaml, /X-Hub-Signature-256/);
  assert.match(yaml, /npm run build/);
  assert.match(yaml, /npm run lint/);
});

test('scanFullBuildInventory indexes real workspace files, API routes, and deterministic SHA-256 fingerprint', () => {
  const inv1 = scanFullBuildInventory(process.cwd());
  const inv2 = scanFullBuildInventory(process.cwd());

  assert.equal(inv1.domains.length, BUILD_DOMAIN_META.length);
  assert.ok(inv1.totals.components >= 70);
  assert.ok(inv1.totals.utils >= 50);
  assert.ok(inv1.totals.tests >= 20);
  assert.ok(inv1.totals.dataFiles >= 1);
  assert.ok(inv1.totals.apiRoutes >= 70);
  assert.ok(inv1.totals.routeGroups >= 20);
  assert.equal(inv1.buildFingerprint.length, 64);
  assert.equal(inv1.buildFingerprint, inv2.buildFingerprint);
  assert.equal(formatFingerprintShort(inv1.buildFingerprint).length, 12);

  const manifest = buildGitHubIntegrationManifest(inv1, DEFAULT_GITHUB_FEED_CONFIG, {
    total: 10,
    githubCount: 5,
    buildCount: 2,
    moduleCount: 2,
    agencyCount: 1,
    errorCount: 0,
  });
  assert.equal(manifest.schemaVersion, '1.0.0');
  assert.equal(manifest.github.webhookPath, '/api/github-feed/webhook');
  assert.equal(manifest.app.buildFingerprint, inv1.buildFingerprint);
  const serialized = JSON.stringify(manifest);
  assert.ok(!serialized.includes('GEMINI_API_KEY'));
  assert.ok(!serialized.includes('GITHUB_TOKEN'));
  assert.ok(!serialized.includes('GITHUB_WEBHOOK_SECRET'));
});
