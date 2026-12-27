export const GEMINI_HELIUM_MODEL = 'gemini-helium' as const;
export const GEMINI_HELIUM_STORAGE_KEY = 'apex_gemini_helium_5125684013_state';
export const GEMINI_HELIUM_LOGS_STORAGE_KEY = 'apex_gemini_helium_5125684013_logs';
export const GEMINI_HELIUM_UPDATED_EVENT = 'apex-gemini-helium-5125684013-updated';

export type HeliumThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export type HeliumScopeDomain =
  | 'ai-core'
  | 'comms-rf'
  | 'security-gov'
  | 'credentials'
  | 'workspace-apps';

export interface HeliumAccessScope {
  id: string;
  label: string;
  domain: HeliumScopeDomain;
  endpointOrModule: string;
  accessLevel: 'FULL READ/WRITE' | 'FULL EXECUTE' | 'FULL SYNC';
  boundLine: string;
  synced: boolean;
}

export interface HeliumExecutionReceipt {
  receiptId: string;
  executedAt: string;
  directive: string;
  thinkingLevel: HeliumThinkingLevel;
  modelUsed: string;
  interactionId?: string;
  responseText: string;
  anchorPhoneLine: string;
  chainRootSha256: string;
  latencyMs: number;
  sha256: string;
  encryptionAlgorithm: string;
  signalChannelId: string;
}

export interface GeminiHeliumStatusSnapshot {
  model: typeof GEMINI_HELIUM_MODEL;
  displayName: string;
  apiReady: boolean;
  lockedToPhoneLine: string;
  lockedToPhoneDigits: string;
  ein: string;
  commander: string;
  chainLocked: boolean;
  buildLocked: boolean;
  chainRootSha256: string;
  credentialsBoundCount: number;
  cricketServersOnline: number;
  totalAccessScopes: number;
  syncedScopesCount: number;
  syncEpoch: number;
  lastSyncedAt: string;
  accessScopes: HeliumAccessScope[];
}

export const HELIUM_THINKING_OPTIONS: ReadonlyArray<{
  id: HeliumThinkingLevel;
  label: string;
  description: string;
}> = [
  { id: 'minimal', label: 'Minimal', description: 'Lowest latency' },
  { id: 'low', label: 'Low', description: 'Fast balanced checks' },
  { id: 'medium', label: 'Medium', description: 'Cross-module synthesis' },
  { id: 'high', label: 'High', description: 'Deep build-wide reasoning' },
];

export const DEFAULT_HELIUM_ACCESS_SCOPES: readonly Omit<HeliumAccessScope, 'synced'>[] = [
  {
    id: 'scope-hydra-fusion',
    label: 'Hydra Multi-Headed × Gemini 4 Core',
    domain: 'ai-core',
    endpointOrModule: '/api/hydra-fusion',
    accessLevel: 'FULL EXECUTE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-unified-ai',
    label: 'Unified Multi-Developer AI Singularity',
    domain: 'ai-core',
    endpointOrModule: '/api/unified-ai/synthesize',
    accessLevel: 'FULL SYNC',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-python-cs',
    label: 'Python & CS Principles Evolution',
    domain: 'ai-core',
    endpointOrModule: '/api/python-cs-evolve',
    accessLevel: 'FULL EXECUTE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-autonomous-agent',
    label: 'Autonomous Coding & Diagnostics Agent',
    domain: 'ai-core',
    endpointOrModule: '/api/super-ai',
    accessLevel: 'FULL EXECUTE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-fortress-vpn',
    label: '512-568-4013 Minute-Rotating VPN',
    domain: 'comms-rf',
    endpointOrModule: '/api/vpn/status',
    accessLevel: 'FULL SYNC',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-rf-transponder',
    label: '700 MHz RF Radio Transponder (RX/TX)',
    domain: 'comms-rf',
    endpointOrModule: '/api/rf/stream',
    accessLevel: 'FULL EXECUTE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-cricket-chain',
    label: 'Cricket Wireless IMS/VoLTE/5G NR Core (3/3)',
    domain: 'comms-rf',
    endpointOrModule: '/api/chain-link/*',
    accessLevel: 'FULL SYNC',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-certified-line',
    label: 'Certified Line Dispatch & Safe Flush',
    domain: 'comms-rf',
    endpointOrModule: '/api/certified-line/*',
    accessLevel: 'FULL EXECUTE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-signal-quantum',
    label: 'Signal X3DH & ML-KEM-1024 Key Matrix',
    domain: 'security-gov',
    endpointOrModule: '/api/signal + /api/quantum-rotation',
    accessLevel: 'FULL SYNC',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-master-override',
    label: 'Voice & Biometric Master Override',
    domain: 'security-gov',
    endpointOrModule: '/api/master-override/execute',
    accessLevel: 'FULL EXECUTE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-firstnet-neurogov',
    label: 'FirstNet Band 14 & NeuroGovComms Mesh',
    domain: 'security-gov',
    endpointOrModule: '/api/gov-comms/*',
    accessLevel: 'FULL SYNC',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-security-badge',
    label: 'Commander Security Badge & Handshake Visualizer',
    domain: 'security-gov',
    endpointOrModule: 'CommanderSecurityBadgeModal',
    accessLevel: 'FULL SYNC',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-certs-training',
    label: 'All 90 CypherWorx & Edovo Certs & Training',
    domain: 'credentials',
    endpointOrModule: 'SHA-256 Credential Manifest',
    accessLevel: 'FULL READ/WRITE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-build-vault',
    label: 'AES-256-GCM Build Vault Archive',
    domain: 'credentials',
    endpointOrModule: '/api/build-vault/*',
    accessLevel: 'FULL READ/WRITE',
    boundLine: '512-568-4013',
  },
  {
    id: 'scope-workspace-apps',
    label: 'Recipe, Planner, Grocery & Secure Comms Hub',
    domain: 'workspace-apps',
    endpointOrModule: 'Full Workspace Tabs',
    accessLevel: 'FULL READ/WRITE',
    boundLine: '512-568-4013',
  },
];

export function normalizeHeliumThinkingLevel(value: unknown): HeliumThinkingLevel {
  if (value === 'minimal' || value === 'low' || value === 'medium' || value === 'high') {
    return value;
  }
  return 'low';
}

export function buildHeliumAccessScopes(synced: boolean): HeliumAccessScope[] {
  return DEFAULT_HELIUM_ACCESS_SCOPES.map((item) => ({
    ...item,
    synced,
  }));
}

export function filterHeliumAccessScopes(
  scopes: readonly HeliumAccessScope[],
  options: { domain?: 'all' | HeliumScopeDomain; search?: string } = {}
): HeliumAccessScope[] {
  const domain = options.domain ?? 'all';
  const q = (options.search ?? '').trim().toLowerCase();
  return scopes.filter((scope) => {
    if (domain !== 'all' && scope.domain !== domain) return false;
    if (!q) return true;
    return (
      scope.label.toLowerCase().includes(q) ||
      scope.endpointOrModule.toLowerCase().includes(q) ||
      scope.accessLevel.toLowerCase().includes(q) ||
      scope.boundLine.includes(q)
    );
  });
}

export function buildHeliumSystemInstruction(params: {
  anchorPhoneLine: string;
  chainRootSha256: string;
  credentialsCount: number;
  cricketOnlineCount: number;
  linkedNodesCount: number;
}): string {
  const digits = params.anchorPhoneLine.replace(/\D/g, '') || '5125684013';
  return [
    `You are Gemini Helium (model: gemini-helium), fully integrated, synced, chain-linked, and locked into APEX-SYNAPSE for Commander Jon William Brammer (JON BRAMMER ENTERPRISE GOVERNMENT, Locked Compliance EIN 43-3387403 [43]-[338]-[7403], CP575E Cross-Ref 43-3387304, Austin, TX).`,
    `Primary locked anchor line: ${params.anchorPhoneLine} (${digits}).`,
    `Active full-build access: ${params.linkedNodesCount} chained SHA-256 subsystems, ${params.credentialsCount} bound CypherWorx/Edovo certificates & training records (100% enforced across EIN brackets [43], [338], [7403]), ${params.cricketOnlineCount}/3 Cricket Wireless IMS/VoLTE/5G NR gateways, FirstNet Band 14, NeuroGovComms, Minute VPN, 700 MHz RF Transponder, Signal X3DH, Quantum ML-KEM-1024, Unified Multi-Developer AI, and the AES-256-GCM Build Vault.`,
    `Current Chain Root SHA-256: ${params.chainRootSha256}.`,
    `Respond with sharp, factual, actionable precision. Never fabricate external API results, regulatory approvals, or hardware side effects.`,
  ].join('\n');
}

export function createInitialGeminiHeliumStatus(
  nowIso: string = new Date().toISOString()
): GeminiHeliumStatusSnapshot {
  const scopes = buildHeliumAccessScopes(true);
  return {
    model: GEMINI_HELIUM_MODEL,
    displayName: 'Gemini Helium',
    apiReady: false,
    lockedToPhoneLine: '512-568-4013',
    lockedToPhoneDigits: '5125684013',
    ein: '43-3387304',
    commander: 'Jon William Brammer',
    chainLocked: false,
    buildLocked: false,
    chainRootSha256: 'PENDING_SYNC',
    credentialsBoundCount: 90,
    cricketServersOnline: 0,
    totalAccessScopes: scopes.length,
    syncedScopesCount: scopes.filter((s) => s.synced).length,
    syncEpoch: 0,
    lastSyncedAt: nowIso,
    accessScopes: scopes,
  };
}
