export type BuildDomainId =
  | 'github-build'
  | 'agency-burn'
  | 'ai-ml'
  | 'security-vpn'
  | 'comms-rf'
  | 'gov-compliance'
  | 'media-vision'
  | 'app-kitchen';

export interface BuildDomainMeta {
  id: BuildDomainId;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
}

export const BUILD_DOMAIN_META: ReadonlyArray<BuildDomainMeta> = [
  {
    id: 'github-build',
    label: 'GitHub & Build Core',
    shortLabel: 'GitHub/Build',
    description: 'Live GitHub REST sync, HMAC webhooks, build persistence, and manifest tooling.',
    accent: 'cyan',
  },
  {
    id: 'agency-burn',
    label: 'All-Agency & Burn Notice',
    shortLabel: 'Agency/Burn',
    description: '48-agency directory, burn notice issuance, hash-chained audit logs, and live receipts.',
    accent: 'rose',
  },
  {
    id: 'ai-ml',
    label: 'AI, ML & Autonomous Cores',
    shortLabel: 'AI / ML',
    description: 'Hyper-ML, Gemini Helium/Super-Intel, Hydra Fusion, Unified AI, and neural sandboxes.',
    accent: 'indigo',
  },
  {
    id: 'security-vpn',
    label: 'Security, VPN, Radar & Vault',
    shortLabel: 'Security/VPN',
    description: 'Fortress VPN rotator, quantum key matrix, master override, lockdown, and crypto vault.',
    accent: 'emerald',
  },
  {
    id: 'comms-rf',
    label: 'Comms, RF, Signal & Voice',
    shortLabel: 'Comms/RF',
    description: 'RF transponder, Signal protocol, Chain-Link/Cricket, voice override, and call logs.',
    accent: 'amber',
  },
  {
    id: 'gov-compliance',
    label: 'Gov, EIN & Certifications',
    shortLabel: 'Gov/EIN',
    description: 'FirstNet/NeuroGovComms, Gov Tracker, EIN compliance, and CypherWorx vault.',
    accent: 'sky',
  },
  {
    id: 'media-vision',
    label: 'Media, Vision & Camera Hubs',
    shortLabel: 'Media/Cam',
    description: 'LaView vault integration, YouTube hub, biometric match, and tactical grid views.',
    accent: 'violet',
  },
  {
    id: 'app-kitchen',
    label: 'App Shell & Kitchen Suite',
    shortLabel: 'App/Kitchen',
    description: 'Navbar, Firebase provider, PWA install, Recipes, Meal Planner, Grocery, and AI Chef.',
    accent: 'teal',
  },
];

export interface BuildFileEntry {
  path: string;
  name: string;
  category: 'component' | 'util' | 'test' | 'data';
  domain: BuildDomainId;
  sizeBytes: number;
}

export interface BuildRouteGroupSummary {
  prefix: string;
  domain: BuildDomainId;
  count: number;
  methods: string[];
}

export interface BuildDomainSummary {
  id: BuildDomainId;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
  componentsCount: number;
  utilsCount: number;
  testsCount: number;
  dataCount: number;
  routesCount: number;
  totalFiles: number;
  totalBytes: number;
  sampleFiles: string[];
  routePrefixes: string[];
}

export interface FullBuildInventory {
  packageName: string;
  packageVersion: string;
  scannedAtIso: string;
  buildFingerprint: string;
  totals: {
    components: number;
    utils: number;
    tests: number;
    dataFiles: number;
    apiRoutes: number;
    routeGroups: number;
    totalSourceFiles: number;
    totalSourceBytes: number;
    distPresent: boolean;
    distFilesCount: number;
    distSizeBytes: number;
  };
  domains: BuildDomainSummary[];
  routeGroups: BuildRouteGroupSummary[];
}

export interface GitHubIntegrationManifest {
  schemaVersion: '1.0.0';
  generatedAtIso: string;
  app: {
    name: string;
    version: string;
    buildFingerprint: string;
  };
  github: {
    repoSlug: string;
    autoSyncEnabled: boolean;
    pollIntervalSec: number;
    webhookPath: '/api/github-feed/webhook';
    streamPath: '/api/github-feed/stream';
  };
  inventory: FullBuildInventory;
  feedSummary: {
    total: number;
    githubCount: number;
    buildCount: number;
    moduleCount: number;
    agencyCount: number;
    errorCount: number;
  };
}

export function getDomainMeta(id: BuildDomainId): BuildDomainMeta {
  return BUILD_DOMAIN_META.find((d) => d.id === id) || BUILD_DOMAIN_META[0];
}

function classifyByName(lower: string): BuildDomainId {
  if (/github|buildpersistence|buildintegration|enterpriseexport|enterpriseapi|enterprisehub/.test(lower)) {
    return 'github-build';
  }
  if (/agency|burnnotice|burn-notice/.test(lower)) {
    return 'agency-burn';
  }
  if (/laview|youtube|biometric|facialvoice|devicesensor|tacticalgrid/.test(lower)) {
    return 'media-vision';
  }
  if (/govtracker|govaccess|govcomms|firstnet|neuralgovcom|neural-gov-com|eincompliance|ein-compliance|cypherworx|certifiedline|userdocuments/.test(lower)) {
    return 'gov-compliance';
  }
  if (/rftransponder|rfaudio|signal|chainlink|voice|calloverride|encryptedaudio|alertaudio|socialencryption|securecomms|omegaprime/.test(lower)) {
    return 'comms-rf';
  }
  if (/vpn|quantum|masteroverride|mastershutdown|lockdown|crypto|radar|surveillance|fortress|securitybadge|firmware|diagnostics/.test(lower)) {
    return 'security-vpn';
  }
  if (/gemini|hydra|hyperml|metacore|meta-core|enginebuildone|machinelearning|mlcore|mlclustering|mlevaluation|neural|pythoncs|multiverse|autonomous|unifiedai|neonomega|ultimate|globalsupremacy|satellite|networkintel|apexhyper/.test(lower)) {
    return 'ai-ml';
  }
  return 'app-kitchen';
}

export function classifyComponentDomain(fileName: string): BuildDomainId {
  return classifyByName(fileName.toLowerCase());
}

export function classifyUtilDomain(fileName: string): BuildDomainId {
  return classifyByName(fileName.toLowerCase());
}

export function classifyDataDomain(fileName: string): BuildDomainId {
  return classifyByName(fileName.toLowerCase());
}

export function classifyApiRouteDomain(prefix: string): BuildDomainId {
  const p = prefix.toLowerCase();
  if (p === 'github-feed' || p === 'build-vault') return 'github-build';
  if (p === 'agency-burn' || p === 'burn-notice') return 'agency-burn';
  if (p === 'laview' || p === 'youtube') return 'media-vision';
  if (p === 'gov-tracker' || p === 'gov-access' || p === 'gov-comms' || p === 'neural-gov-com' || p === 'ein-compliance' || p === 'certified-line') {
    return 'gov-compliance';
  }
  if (p === 'rf' || p === 'chain-link' || p === 'signal' || p === 'voice-scrambler' || p === 'voice-override' || p === 'social-shield') {
    return 'comms-rf';
  }
  if (p === 'vpn' || p === 'quantum-rotation' || p === 'master-shutdown' || p === 'master-override') {
    return 'security-vpn';
  }
  if (
    p === 'gemini-super-intel' ||
    p === 'gemini-helium' ||
    p === 'unified-ai' ||
    p === 'hyper-ml' ||
    p === 'meta-core' ||
    p === 'super-ai' ||
    p === 'python-cs-evolve' ||
    p === 'network-ingest' ||
    p === 'hydra-fusion' ||
    p === 'document-chat'
  ) {
    return 'ai-ml';
  }
  return 'app-kitchen';
}

const SKIP_API_PREFIXES = ['/api/github-feed', '/api/agency-burn', '/api/meta-core', '/api/laview/auth'];
const SENSITIVE_SEGMENT_RE = /(auth|login|logout|password|secret|token|credential|apikey|api-key)/i;

export function shouldBridgeApiRequest(method: string, originalUrl: string): boolean {
  const upper = String(method || '').toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(upper)) return false;
  const pathname = String(originalUrl || '').split('?')[0];
  if (!pathname.startsWith('/api/')) return false;
  if (SKIP_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return false;
  }
  if (SENSITIVE_SEGMENT_RE.test(pathname)) return false;
  return true;
}

export function formatApiRouteBridgeMeta(
  method: string,
  originalUrl: string,
  statusCode: number
): {
  domain: BuildDomainId;
  domainLabel: string;
  prefix: string;
  title: string;
  summary: string;
  refLabel: string;
  severity: 'info' | 'success' | 'warning' | 'error';
} {
  const cleanPath = String(originalUrl || '/api/unknown').split('?')[0].replace(/\/+/g, '/');
  const segments = cleanPath.replace(/^\/api\//, '').split('/').filter(Boolean);
  const prefix = (segments[0] || 'core').slice(0, 40);
  const action = (segments[1] || 'update').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'update';
  const domain = classifyApiRouteDomain(prefix);
  const meta = getDomainMeta(domain);
  const upperMethod = String(method || 'POST').toUpperCase();

  const severity: 'info' | 'success' | 'warning' | 'error' =
    statusCode >= 500
      ? 'error'
      : statusCode >= 400
      ? 'warning'
      : statusCode >= 200 && statusCode < 300
      ? 'success'
      : 'info';

  return {
    domain,
    domainLabel: meta.label,
    prefix,
    title: `${meta.shortLabel} · ${upperMethod} /api/${prefix}/${action}`,
    summary: `Live build module call completed with HTTP ${statusCode} in ${meta.label}.`,
    refLabel: `HTTP ${statusCode}`,
    severity,
  };
}

export function generateGitHubActionsWorkflowYaml(
  repoSlug: string,
  webhookUrl: string
): string {
  const safeRepo = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repoSlug)
    ? repoSlug
    : 'owner/repo';
  const safeUrl = webhookUrl.trim() || 'https://your-app-url/api/github-feed/webhook';

  return `name: APEX Full-Build & GitHub Auto Feed

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  release:
    types: [published]
  workflow_dispatch:

jobs:
  verify-and-notify:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository (${safeRepo})
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Install dependencies
        run: npm ci

      - name: Type check
        run: npm run lint

      - name: Run build unit tests
        run: npx tsx --test src/utils/*.test.ts

      - name: Build production bundle
        run: npm run build

      - name: Notify APEX GitHub + Build Auto Feed
        if: always()
        env:
          APEX_WEBHOOK_URL: \${{ secrets.APEX_FEED_WEBHOOK_URL || '${safeUrl}' }}
          APEX_WEBHOOK_SECRET: \${{ secrets.APEX_WEBHOOK_SECRET }}
          BUILD_STATUS: \${{ job.status }}
        run: |
          if [ -z "$APEX_WEBHOOK_SECRET" ]; then
            echo "APEX_WEBHOOK_SECRET not set; skipping signed feed ping."
            exit 0
          fi
          PAYLOAD=$(node -e 'console.log(JSON.stringify({ action: "completed", repository: { full_name: process.env.GITHUB_REPOSITORY }, sender: { login: process.env.GITHUB_ACTOR }, workflow_run: { name: "APEX Full-Build CI", status: "completed", conclusion: process.env.BUILD_STATUS, head_branch: process.env.GITHUB_REF_NAME } }))')
          SIG="sha256=$(printf '%s' "$PAYLOAD" | openssl dgst -sha256 -hmac "$APEX_WEBHOOK_SECRET" | awk '{print $2}')"
          curl -sf -X POST "$APEX_WEBHOOK_URL" \\
            -H "Content-Type: application/json" \\
            -H "X-GitHub-Event: workflow_run" \\
            -H "X-GitHub-Delivery: gh-\${{ github.run_id }}-\${{ github.run_attempt }}" \\
            -H "X-Hub-Signature-256: $SIG" \\
            -d "$PAYLOAD"
`;
}

export function formatFingerprintShort(fingerprint: string): string {
  if (!fingerprint) return 'unscanned';
  return fingerprint.slice(0, 12);
}
