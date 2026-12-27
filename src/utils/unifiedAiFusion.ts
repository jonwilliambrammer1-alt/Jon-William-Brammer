export const UNIFIED_AI_HISTORY_STORAGE_KEY = 'apex_unified_ai_history';
export const UNIFIED_AI_SELECTION_STORAGE_KEY = 'apex_unified_ai_selected_engines';
export const UNIFIED_AI_MODE_STORAGE_KEY = 'apex_unified_ai_mode';
export const UNIFIED_AI_UPDATED_EVENT = 'apex-unified-ai-updated';

export type UnifiedSynthesisMode =
  | 'all-active-sync'
  | 'cloud-providers-consensus'
  | 'coding-architecture'
  | 'security-comms-defense'
  | 'enterprise-compliance';

export type DeveloperEngineCategory = 'external-developer' | 'apex-core';
export type DeveloperEngineStatus = 'live' | 'standby';

export interface UnifiedDeveloperEngine {
  id: string;
  name: string;
  developer: string;
  category: DeveloperEngineCategory;
  model: string;
  specialty: string;
  envVarHint: string;
  status: DeveloperEngineStatus;
  liveEndpointLabel: string;
  defaultModes: UnifiedSynthesisMode[];
}

export interface UnifiedContribution {
  engineId: string;
  engineName: string;
  developer: string;
  category: DeveloperEngineCategory;
  modelUsed: string;
  status: 'ok' | 'error';
  latencyMs: number;
  summary: string;
  sha256: string;
  errorMessage?: string;
}

export interface UnifiedAiConsensusReceipt {
  synthesisId: string;
  executedAt: string;
  mode: UnifiedSynthesisMode;
  directive: string;
  unifiedResponse: string;
  masterModelUsed: string;
  liveEnginesEvaluated: number;
  successfulContributors: number;
  failedContributors: number;
  totalLatencyMs: number;
  contributions: UnifiedContribution[];
  encryption: {
    algorithm: string;
    integrity: string;
    iv: string;
    authTag: string;
    ciphertext: string;
    sha256: string;
    sealedAt: string;
  };
  signalSeal?: {
    protocol: string;
    channelId: string;
    ciphertext: string;
    sha256: string;
  };
}

export interface UnifiedAiRegistrySnapshot {
  checkedAt: string;
  masterStatus: 'online' | 'offline';
  activeDevelopersCount: number;
  totalRegisteredEngines: number;
  liveEngineCount: number;
  standbyEngineCount: number;
  engines: UnifiedDeveloperEngine[];
}

export const SYNTHESIS_MODE_OPTIONS: ReadonlyArray<{
  id: UnifiedSynthesisMode;
  label: string;
  description: string;
}> = [
  {
    id: 'all-active-sync',
    label: 'All Active & Live Developers (Full Consensus)',
    description:
      'Queries every live cloud developer API and every active APEX-SYNAPSE engine, then merges them into one unified decision.',
  },
  {
    id: 'cloud-providers-consensus',
    label: 'Live Cloud Developer Models Only',
    description:
      'Cross-validates across live Gemini Interactions and any active external developer APIs configured on the server.',
  },
  {
    id: 'coding-architecture',
    label: 'Python, CS & Autonomous Coding Swarm',
    description:
      'Fuses live Google Gemini engines with Python & CS Evolution, Autonomous Coding Agent, and Qumulo Quantum telemetry.',
  },
  {
    id: 'security-comms-defense',
    label: '512-568-4013 Comms, RF & Cyber Defense',
    description:
      'Combines CypherWorx Shield, Hydra AES-256 Core, Minute VPN, Master Override, and RF Transponder specialists.',
  },
  {
    id: 'enterprise-compliance',
    label: 'Enterprise EIN 43-3387304 & Legal Audit',
    description:
      'Synthesizes compliance, IRS CP575E governance, and NIST/CypherWorx certification guardrails.',
  },
];

export interface EnvRecord {
  [key: string]: string | undefined;
}

export const EXTERNAL_DEVELOPER_SPECS = [
  {
    id: 'google-gemini-hydrogen',
    name: 'Gemini 4 Hydrogen (Reasoning Core)',
    developer: 'Google DeepMind',
    modelEnvKey: '',
    defaultModel: 'gemini-4-hydrogen',
    apiKeyEnv: 'GEMINI_API_KEY',
    specialty: 'Deep multi-step synthesis via Interactions API with low-latency reasoning',
    liveEndpointLabel: '@google/genai Interactions API',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'coding-architecture',
      'security-comms-defense',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'google-gemini-helium',
    name: 'Gemini Helium (512-568-4013 Full-Access Core)',
    developer: 'Google DeepMind',
    modelEnvKey: '',
    defaultModel: 'gemini-helium',
    apiKeyEnv: 'GEMINI_API_KEY',
    specialty: 'Full-build orchestration synced & SHA-256 locked to 512-568-4013 across all subsystems and 90 credentials',
    liveEndpointLabel: '@google/genai Interactions API (/api/gemini-helium/*)',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'coding-architecture',
      'security-comms-defense',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'google-gemini-flash-lite',
    name: 'Gemini 3.5 Flash Lite (High-Throughput Core)',
    developer: 'Google DeepMind',
    modelEnvKey: '',
    defaultModel: 'gemini-3.5-flash-lite',
    apiKeyEnv: 'GEMINI_API_KEY',
    specialty: 'Rapid parallel verification and low-latency swarm aggregation',
    liveEndpointLabel: '@google/genai Interactions API',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'coding-architecture',
      'security-comms-defense',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'openai-live',
    name: 'OpenAI GPT Core',
    developer: 'OpenAI',
    modelEnvKey: 'OPENAI_MODEL',
    defaultModel: 'gpt-4.1-mini',
    apiKeyEnv: 'OPENAI_API_KEY',
    specialty: 'General reasoning, structured synthesis, and software architecture review',
    liveEndpointLabel: 'https://api.openai.com/v1/chat/completions',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'coding-architecture',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'anthropic-live',
    name: 'Anthropic Claude Core',
    developer: 'Anthropic',
    modelEnvKey: 'ANTHROPIC_MODEL',
    defaultModel: 'claude-3-7-sonnet-latest',
    apiKeyEnv: 'ANTHROPIC_API_KEY',
    specialty: 'Safety-aligned systems design, legal auditing, and deep technical critique',
    liveEndpointLabel: 'https://api.anthropic.com/v1/messages',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'coding-architecture',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'xai-live',
    name: 'xAI Grok Core',
    developer: 'xAI',
    modelEnvKey: 'XAI_MODEL',
    defaultModel: 'grok-3-mini',
    apiKeyEnv: 'XAI_API_KEY',
    specialty: 'Adversarial stress testing and real-time operational edge-case analysis',
    liveEndpointLabel: 'https://api.x.ai/v1/chat/completions',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'security-comms-defense',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'deepseek-live',
    name: 'DeepSeek Coder & Reasoner',
    developer: 'DeepSeek',
    modelEnvKey: 'DEEPSEEK_MODEL',
    defaultModel: 'deepseek-chat',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    specialty: 'Algorithmic decomposition, systems code generation, and formal verification',
    liveEndpointLabel: 'https://api.deepseek.com/chat/completions',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'coding-architecture',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'mistral-live',
    name: 'Mistral Sovereign Engine',
    developer: 'Mistral AI',
    modelEnvKey: 'MISTRAL_MODEL',
    defaultModel: 'mistral-small-latest',
    apiKeyEnv: 'MISTRAL_API_KEY',
    specialty: 'Compact European-grade structured output and multi-domain reasoning',
    liveEndpointLabel: 'https://api.mistral.ai/v1/chat/completions',
    defaultModes: [
      'all-active-sync',
      'cloud-providers-consensus',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
] as const;

export const APEX_CORE_MODULES = [
  {
    id: 'apex-hydra-fusion',
    name: 'Hydra × Gemini 4 Multi-Head Engine',
    developer: 'APEX-SYNAPSE Core',
    model: 'hydra-4head-orchestrator',
    specialty: 'Four-head parallel synthesis bound to AES-256-GCM and Signal X3DH',
    liveEndpointLabel: 'Internal Route (/api/hydra-fusion)',
    defaultModes: [
      'all-active-sync',
      'coding-architecture',
      'security-comms-defense',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-python-cs',
    name: 'Python & CS Principles Evolution',
    developer: 'APEX-SYNAPSE CS Lab',
    model: 'python-cs-certs-engine',
    specialty: 'Code Your Dreams Python, data structures, and autonomous code generation',
    liveEndpointLabel: 'Internal Route (/api/python-cs-evolve)',
    defaultModes: ['all-active-sync', 'coding-architecture'] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-autonomous-agent',
    name: 'Autonomous Coding & Self-Teaching Agent',
    developer: 'APEX-SYNAPSE Agentic Lab',
    model: 'apex-self-teaching-agent',
    specialty: 'Recursive planning, refactoring, and automated unit verification workflows',
    liveEndpointLabel: 'Internal Route (/api/super-ai)',
    defaultModes: ['all-active-sync', 'coding-architecture'] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-cyber-cypherworx',
    name: 'CypherWorx & Cyber Shield Core',
    developer: 'APEX-SYNAPSE Security',
    model: 'cypherworx-nist-800-53',
    specialty: '60+ CypherWorx OSHA/HIPAA/ICS-100 certifications, NIST SP 800-53 & AES-256',
    liveEndpointLabel: 'Internal Security Matrix',
    defaultModes: [
      'all-active-sync',
      'security-comms-defense',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-comms-rf-line',
    name: '512-568-4013 Comms, VPN, Override & RF',
    developer: 'APEX-SYNAPSE Telecom',
    model: 'line-5125684013-rf-vpn',
    specialty: 'Minute-rotating VPN, Voice/Biometric Master Override, and live RF RX/TX',
    liveEndpointLabel: 'Internal Routes (/api/certified-line, /api/vpn, /api/rf)',
    defaultModes: ['all-active-sync', 'security-comms-defense'] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-firstnet-neurogov',
    name: 'FirstNet Band 14 & NeuroGovComms',
    developer: 'APEX-SYNAPSE Public Safety & Gov Mesh',
    model: 'firstnet-b14-neurogov-43',
    specialty: 'AT&T FirstNet Band 14 QCI-65 MCPTT preemption and NeuroGovComms EIN 43-3387304 telemetry',
    liveEndpointLabel: 'Internal Routes (/api/gov-comms/*)',
    defaultModes: [
      'all-active-sync',
      'security-comms-defense',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-enterprise-legal',
    name: 'Enterprise EIN 43-3387304 & Legal Core',
    developer: 'JON BRAMMER ENTERPRISE',
    model: 'legal-ein-cp575e-core',
    specialty: 'IRS Notice CP575E corporate governance, Legal Studies & compliance audit trail',
    liveEndpointLabel: 'Internal Route (/api/document-chat)',
    defaultModes: ['all-active-sync', 'enterprise-compliance'] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-qumulo-quantum',
    name: 'Qumulo Quantum & Key Rotation Matrix',
    developer: 'APEX-SYNAPSE Quantum Lab',
    model: 'qumulo-mlkem1024-matrix',
    specialty: 'Post-quantum ML-KEM-1024, RSA-4096 fallback, and neural simulation metrics',
    liveEndpointLabel: 'Internal Routes (/api/quantum-rotation, /api/signal)',
    defaultModes: [
      'all-active-sync',
      'coding-architecture',
      'security-comms-defense',
    ] as UnifiedSynthesisMode[],
  },
  {
    id: 'apex-cricket-chain-link',
    name: '512-568-4013 Chain-Link & Cricket Core',
    developer: 'APEX-SYNAPSE Carrier Mesh',
    model: 'cricket-ims-chain-5125684013',
    specialty:
      'Sequential SHA-256 chain lock binding all 10 subsystems & 86 certs to 512-568-4013 across Cricket IMS/VoLTE/5G NR servers',
    liveEndpointLabel: 'Internal Routes (/api/chain-link/*)',
    defaultModes: [
      'all-active-sync',
      'security-comms-defense',
      'enterprise-compliance',
    ] as UnifiedSynthesisMode[],
  },
] as const;

/**
 * Builds an honest live inventory of every external developer AI provider and
 * internal APEX-SYNAPSE AI engine based strictly on server environment keys.
 */
export function buildUnifiedAiRegistry(
  env: EnvRecord,
  nowIso: string = new Date().toISOString()
): UnifiedAiRegistrySnapshot {
  const hasGeminiKey = Boolean(env.GEMINI_API_KEY?.trim());
  const externalEngines: UnifiedDeveloperEngine[] = EXTERNAL_DEVELOPER_SPECS.map((spec) => {
    const customModel = spec.modelEnvKey ? env[spec.modelEnvKey]?.trim() : '';
    const hasKey = Boolean(env[spec.apiKeyEnv]?.trim());
    return {
      id: spec.id,
      name: spec.name,
      developer: spec.developer,
      category: 'external-developer',
      model: customModel || spec.defaultModel,
      specialty: spec.specialty,
      envVarHint: spec.apiKeyEnv,
      status: hasKey ? 'live' : 'standby',
      liveEndpointLabel: spec.liveEndpointLabel,
      defaultModes: [...spec.defaultModes],
    };
  });

  const internalEngines: UnifiedDeveloperEngine[] = APEX_CORE_MODULES.map((mod) => ({
    id: mod.id,
    name: mod.name,
    developer: mod.developer,
    category: 'apex-core',
    model: mod.model,
    specialty: mod.specialty,
    envVarHint: 'GEMINI_API_KEY',
    status: hasGeminiKey ? 'live' : 'standby',
    liveEndpointLabel: mod.liveEndpointLabel,
    defaultModes: [...mod.defaultModes],
  }));

  const engines = [...externalEngines, ...internalEngines];
  const liveEngines = engines.filter((e) => e.status === 'live');
  const standbyCount = engines.length - liveEngines.length;
  const activeDevelopers = new Set(liveEngines.map((e) => e.developer));

  return {
    checkedAt: nowIso,
    masterStatus: hasGeminiKey ? 'online' : 'offline',
    activeDevelopersCount: activeDevelopers.size,
    totalRegisteredEngines: engines.length,
    liveEngineCount: liveEngines.length,
    standbyEngineCount: standbyCount,
    engines,
  };
}

export function selectEnginesForSynthesis(params: {
  registry: UnifiedAiRegistrySnapshot;
  mode: UnifiedSynthesisMode;
  requestedEngineIds?: string[];
}): UnifiedDeveloperEngine[] {
  const liveEngines = params.registry.engines.filter((e) => e.status === 'live');
  const requestedSet =
    Array.isArray(params.requestedEngineIds) && params.requestedEngineIds.length > 0
      ? new Set(params.requestedEngineIds)
      : null;

  const filtered = liveEngines.filter((engine) => {
    if (requestedSet) {
      return requestedSet.has(engine.id);
    }
    if (params.mode === 'cloud-providers-consensus') {
      return engine.category === 'external-developer';
    }
    if (params.mode === 'all-active-sync') {
      return true;
    }
    return engine.defaultModes.includes(params.mode);
  });

  if (filtered.length > 0) return filtered;
  return requestedSet ? [] : liveEngines.filter((e) => e.category === 'external-developer');
}

export function filterRegistryEngines(
  engines: readonly UnifiedDeveloperEngine[],
  search: string,
  statusFilter: 'all' | 'live' | 'standby'
): UnifiedDeveloperEngine[] {
  const query = search.trim().toLowerCase();
  return engines.filter((engine) => {
    if (statusFilter !== 'all' && engine.status !== statusFilter) {
      return false;
    }
    if (!query) return true;
    return (
      engine.name.toLowerCase().includes(query) ||
      engine.developer.toLowerCase().includes(query) ||
      engine.model.toLowerCase().includes(query) ||
      engine.specialty.toLowerCase().includes(query)
    );
  });
}

export function buildUnifiedConsensusInput(params: {
  directive: string;
  mode: UnifiedSynthesisMode;
  contributions: UnifiedContribution[];
}): string {
  const successful = params.contributions.filter((c) => c.status === 'ok');
  const contributorBlocks = successful
    .map(
      (c, idx) =>
        `[${idx + 1}] ${c.developer} — ${c.engineName} (${c.modelUsed}, ${c.latencyMs}ms):\n${c.summary}`
    )
    .join('\n\n---\n\n');

  return `COMMANDER DIRECTIVE:\n${params.directive}\n\nSYNTHESIS MODE: ${params.mode}\nACTIVE CONTRIBUTIONS (${successful.length}):\n\n${contributorBlocks}\n\nProduce ONE unified, authoritative response combining every valid technical, security, communications, and compliance insight above without contradicting factual guardrails. Include clear actionable recommendations and resolve any differences cleanly.`;
}
