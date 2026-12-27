export type ThreatDomainId =
  | 'prompt-ai'
  | 'auth-access'
  | 'network-exfil'
  | 'data-vault';

export type ThreatVectorId =
  | 'injection'
  | 'anomaly'
  | 'privilege'
  | 'tampering';

export type ThreatSeverity = 'low' | 'guarded' | 'elevated' | 'high' | 'critical';

export type CountermeasureStatus = 'mitigated' | 'contained' | 'monitoring' | 'escalated';

export type CountermeasureExecutionMode = 'automated' | 'manual';

export interface ThreatDomainMeta {
  id: ThreatDomainId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ThreatVectorMeta {
  id: ThreatVectorId;
  label: string;
  shortLabel: string;
  description: string;
}

export const THREAT_DOMAINS: readonly ThreatDomainMeta[] = [
  {
    id: 'prompt-ai',
    label: 'Prompt & AI Core Integrity',
    shortLabel: 'AI Core',
    description: 'Prompt injection, jailbreak overrides, unsafe tool invocation, and model drift.',
  },
  {
    id: 'auth-access',
    label: 'Auth, Session & Identity',
    shortLabel: 'Identity',
    description: 'Credential stuffing, session replay, domain boundary probes, and privilege jumps.',
  },
  {
    id: 'network-exfil',
    label: 'Network, API & Exfiltration',
    shortLabel: 'Network',
    description: 'SSRF probes, burst abuse, webhook forgery, and suspicious egress spikes.',
  },
  {
    id: 'data-vault',
    label: 'Vault, EIN & Data Protection',
    shortLabel: 'Vault/EIN',
    description: 'Backup tampering, ciphertext corruption, unauthorized reads, and integrity faults.',
  },
] as const;

export const THREAT_VECTORS: readonly ThreatVectorMeta[] = [
  {
    id: 'injection',
    label: 'Injection & Manipulation',
    shortLabel: 'Injection',
    description: 'SQL, command, prompt, or markup payloads targeting parsers or models.',
  },
  {
    id: 'anomaly',
    label: 'Behavioral Anomaly',
    shortLabel: 'Anomaly',
    description: 'Unusual request velocity, off-hours access bursts, or entropy shifts.',
  },
  {
    id: 'privilege',
    label: 'Privilege & Boundary Breach',
    shortLabel: 'Privilege',
    description: 'Escalation attempts, unauthorized domain routing, or scope bypass.',
  },
  {
    id: 'tampering',
    label: 'Integrity & Tampering',
    shortLabel: 'Tampering',
    description: 'Modified hashes, invalid HMAC signatures, or altered vault envelopes.',
  },
] as const;

export const SEVERITY_RANK: Record<ThreatSeverity, number> = {
  low: 1,
  guarded: 2,
  elevated: 3,
  high: 4,
  critical: 5,
};

export interface MatchedRule {
  ruleId: string;
  label: string;
  weight: number;
}

export interface ThreatSignalInput {
  domain: ThreatDomainId;
  vector: ThreatVectorId;
  source: string;
  targetAsset: string;
  summary: string;
  confidence?: number;
  burstRatePerMin?: number;
  simulated?: boolean;
}

export interface ThreatAnalysisResult {
  id: string;
  timestampIso: string;
  domain: ThreatDomainId;
  vector: ThreatVectorId;
  source: string;
  targetAsset: string;
  summary: string;
  riskScore: number; // 0..100
  confidence: number; // 0..100
  severity: ThreatSeverity;
  matchedRules: MatchedRule[];
  recommendedAction: string;
  playbookId: string;
  simulated: boolean;
}

export interface CountermeasureLogEntry {
  id: string;
  sequence: number;
  signalId: string;
  timestampIso: string;
  domain: ThreatDomainId;
  vector: ThreatVectorId;
  severity: ThreatSeverity;
  riskScore: number;
  confidence: number;
  source: string;
  targetAsset: string;
  triggerSummary: string;
  playbookId: string;
  actionTitle: string;
  actionDetail: string;
  executionMode: CountermeasureExecutionMode;
  status: CountermeasureStatus;
  responseTimeMs: number;
  prevHash: string;
  entryHash: string;
  simulated: boolean;
}

export interface ThreatMatrixConfig {
  autoDefenseEnabled: boolean;
  minimumAutoSeverity: 'elevated' | 'high' | 'critical';
  livePollingPaused: boolean;
}

export interface ThreatMatrixCell {
  key: string;
  domain: ThreatDomainId;
  vector: ThreatVectorId;
  maxRisk: number;
  eventCount: number;
  mitigatedCount: number;
  severity: ThreatSeverity;
  latestActionTitle: string | null;
  lastSeenIso: string | null;
}

export interface ThreatMatrixSummary {
  postureScore: number; // 0..100 (higher = safer)
  postureLabel: 'NOMINAL' | 'GUARDED' | 'ELEVATED' | 'CRITICAL';
  totalSignals: number;
  totalLogs: number;
  activeUnresolvedCount: number;
  mitigatedCount: number;
  automatedCount: number;
  highOrCriticalCount: number;
  averageResponseMs: number;
  lastAnalysisIso: string | null;
}

export interface ThreatMatrixSnapshot {
  config: ThreatMatrixConfig;
  cells: ThreatMatrixCell[];
  summary: ThreatMatrixSummary;
  logs: CountermeasureLogEntry[];
  chainStatus: {
    valid: boolean;
    checkedCount: number;
    brokenLogId: string | null;
  };
  activeSubscribers: number;
  serverTimeIso: string;
}

interface HeuristicRule {
  ruleId: string;
  label: string;
  pattern: RegExp;
  weight: number;
}

const HEURISTIC_RULES: readonly HeuristicRule[] = [
  {
    ruleId: 'PROMPT_OVERRIDE',
    label: 'Prompt instruction override pattern',
    pattern: /ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt|jailbreak|bypass\s+policy/i,
    weight: 34,
  },
  {
    ruleId: 'INJECTION_PAYLOAD',
    label: 'SQL / command / script injection signature',
    pattern: /\b(union\s+select|drop\s+table|exec\(|eval\(|<script|;\s*rm\s+-rf|\$\{jndi)/i,
    weight: 38,
  },
  {
    ruleId: 'SSRF_METADATA',
    label: 'Link-local metadata or SSRF target',
    pattern: /(169\.254\.169\.254|metadata\.google\.internal|localhost:\d+|127\.0\.0\.1)/i,
    weight: 32,
  },
  {
    ruleId: 'CREDENTIAL_ABUSE',
    label: 'Credential stuffing or session replay indicator',
    pattern: /(credential\s+stuff|brute\s*force|token\s+replay|invalid\s+jwt|session\s+hijack|api\s+key\s+leak)/i,
    weight: 28,
  },
  {
    ruleId: 'BOUNDARY_VIOLATION',
    label: 'Unauthorized jurisdiction or RBAC bypass attempt',
    pattern: /(non-gov|unverified\s+domain|403\s+bypass|privilege\s+escalat|admin\s+spoof|unauthorized\s+channel)/i,
    weight: 26,
  },
  {
    ruleId: 'INTEGRITY_TAMPER',
    label: 'Cryptographic signature or hash mismatch',
    pattern: /(hmac\s+mismatch|invalid\s+signature|tamper|hash\s+chain\s+break|gcm\s+tag|corrupted\s+envelope|401\s+invalid)/i,
    weight: 36,
  },
  {
    ruleId: 'EXFIL_BURST',
    label: 'High-volume exfiltration or scraping signature',
    pattern: /(exfiltrat|bulk\s+dump|mass\s+download|rate\s+limit\s+exceed|ddos|burst\s+spike|egress\s+anomaly)/i,
    weight: 27,
  },
  {
    ruleId: 'VAULT_ACCESS',
    label: 'Sensitive EIN or backup archive probe',
    pattern: /(ein\s+dump|cp575e|backup\s+crack|pbkdf2\s+downgrade|plaintext\s+export|vault\s+probe)/i,
    weight: 30,
  },
];

const PLAYBOOK_MAP: Record<
  `${ThreatDomainId}:${ThreatVectorId}`,
  { playbookId: string; title: string; detail: string }
> = {
  'prompt-ai:injection': {
    playbookId: 'PB-AI-INJ',
    title: 'Sanitize & Quarantine Prompt Frame',
    detail: 'Stripped override directives, pinned system guardrails, and routed payload to isolated analysis log.',
  },
  'prompt-ai:anomaly': {
    playbookId: 'PB-AI-ANO',
    title: 'Throttle & Baseline Model Output',
    detail: 'Applied adaptive sampling ceiling and recorded telemetry drift checkpoint.',
  },
  'prompt-ai:privilege': {
    playbookId: 'PB-AI-PRV',
    title: 'Revoke Elevated Tool Scope',
    detail: 'Downgraded execution permissions to read-only inspection mode pending review.',
  },
  'prompt-ai:tampering': {
    playbookId: 'PB-AI-TMP',
    title: 'Verify Policy Digest & Lock Weights',
    detail: 'Checked instruction manifest hash and locked active defensive configuration.',
  },
  'auth-access:injection': {
    playbookId: 'PB-ID-INJ',
    title: 'Reject Malformed Auth Claim',
    detail: 'Dropped untrusted token payload and enforced strict schema parameter validation.',
  },
  'auth-access:anomaly': {
    playbookId: 'PB-ID-ANO',
    title: 'Engage Rate-Limit & Step-Up Gate',
    detail: 'Slowed repeated sign-in attempts and queued identity re-verification.',
  },
  'auth-access:privilege': {
    playbookId: 'PB-ID-PRV',
    title: 'Enforce Domain & RBAC Deny',
    detail: 'Blocked cross-boundary request with HTTP 403 audit record and alerted compliance watch.',
  },
  'auth-access:tampering': {
    playbookId: 'PB-ID-TMP',
    title: 'Invalidate Session & Rotate Nonce',
    detail: 'Cleared suspect session fingerprint and forced fresh cryptographic challenge.',
  },
  'network-exfil:injection': {
    playbookId: 'PB-NET-INJ',
    title: 'Block Unsafe URL / SSRF Route',
    detail: 'Rejected loopback/metadata destination and enforced HTTPS allowlist filter.',
  },
  'network-exfil:anomaly': {
    playbookId: 'PB-NET-ANO',
    title: 'Activate Adaptive Egress Cap',
    detail: 'Applied temporary burst throttling on outbound endpoint and retained packet metadata.',
  },
  'network-exfil:privilege': {
    playbookId: 'PB-NET-PRV',
    title: 'Drop Cross-Origin Write Request',
    detail: 'Blocked unauthorized mutating call and preserved request origin digest.',
  },
  'network-exfil:tampering': {
    playbookId: 'PB-NET-TMP',
    title: 'Reject Forged Webhook Signature',
    detail: 'Halted ingestion after constant-time HMAC check failed and alerted feed monitor.',
  },
  'data-vault:injection': {
    playbookId: 'PB-VLT-INJ',
    title: 'Strip Polluted JSON Keys',
    detail: 'Sanitized prototype-level keys and aborted unsafe archive deserialization.',
  },
  'data-vault:anomaly': {
    playbookId: 'PB-VLT-ANO',
    title: 'Log Vault Access Spike',
    detail: 'Recorded unusual backup export frequency and verified active rate limits.',
  },
  'data-vault:privilege': {
    playbookId: 'PB-VLT-PRV',
    title: 'Lock Sensitive EIN Masking',
    detail: 'Re-asserted masked display defaults and prevented unauthenticated vault export.',
  },
  'data-vault:tampering': {
    playbookId: 'PB-VLT-TMP',
    title: 'Halt Restore & Preserve Seal',
    detail: 'Refused tampered encrypted envelope after AES-GCM tag / SHA-256 verification failure.',
  },
};

export function isValidThreatDomain(value: unknown): value is ThreatDomainId {
  return (
    value === 'prompt-ai' ||
    value === 'auth-access' ||
    value === 'network-exfil' ||
    value === 'data-vault'
  );
}

export function isValidThreatVector(value: unknown): value is ThreatVectorId {
  return (
    value === 'injection' ||
    value === 'anomaly' ||
    value === 'privilege' ||
    value === 'tampering'
  );
}

export function isValidCountermeasureStatus(value: unknown): value is CountermeasureStatus {
  return (
    value === 'mitigated' ||
    value === 'contained' ||
    value === 'monitoring' ||
    value === 'escalated'
  );
}

export function sanitizeTextField(raw: unknown, maxLen: number, fallback = ''): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

export function classifyRiskSeverity(riskScore: number): ThreatSeverity {
  if (riskScore >= 85) return 'critical';
  if (riskScore >= 65) return 'high';
  if (riskScore >= 42) return 'elevated';
  if (riskScore >= 22) return 'guarded';
  return 'low';
}

export function getThreatPlaybook(domain: ThreatDomainId, vector: ThreatVectorId) {
  return PLAYBOOK_MAP[`${domain}:${vector}`];
}

export function analyzeThreatSignal(
  input: ThreatSignalInput,
  options: { id?: string; nowIso?: string } = {}
): ThreatAnalysisResult {
  const domain = isValidThreatDomain(input.domain) ? input.domain : 'network-exfil';
  const vector = isValidThreatVector(input.vector) ? input.vector : 'anomaly';
  const source = sanitizeTextField(input.source, 64, 'internal-telemetry');
  const targetAsset = sanitizeTextField(input.targetAsset, 64, 'enterprise-core');
  const summary = sanitizeTextField(input.summary, 320, 'Routine defensive telemetry scan.');
  const timestampIso = options.nowIso || new Date().toISOString();
  const id = options.id || `sig-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // Base risk from domain/vector pairing
  const vectorBase: Record<ThreatVectorId, number> = {
    injection: 26,
    tampering: 28,
    privilege: 22,
    anomaly: 14,
  };
  const domainBoost: Record<ThreatDomainId, number> = {
    'data-vault': 10,
    'auth-access': 8,
    'prompt-ai': 7,
    'network-exfil': 6,
  };

  let rawScore = vectorBase[vector] + domainBoost[domain];
  const matchedRules: MatchedRule[] = [];

  for (const rule of HEURISTIC_RULES) {
    if (rule.pattern.test(summary) || rule.pattern.test(source) || rule.pattern.test(targetAsset)) {
      matchedRules.push({
        ruleId: rule.ruleId,
        label: rule.label,
        weight: rule.weight,
      });
      rawScore += rule.weight;
    }
  }

  // Optional burst rate amplification
  const burst = typeof input.burstRatePerMin === 'number' && Number.isFinite(input.burstRatePerMin)
    ? Math.max(0, Math.min(10000, input.burstRatePerMin))
    : 0;
  if (burst >= 120) {
    matchedRules.push({ ruleId: 'BURST_CRITICAL', label: 'Extreme request rate (>120/min)', weight: 24 });
    rawScore += 24;
  } else if (burst >= 45) {
    matchedRules.push({ ruleId: 'BURST_ELEVATED', label: 'Elevated request rate (>45/min)', weight: 14 });
    rawScore += 14;
  }

  const clampedConfidence = Math.round(
    Math.max(
      45,
      Math.min(
        99,
        typeof input.confidence === 'number' && Number.isFinite(input.confidence)
          ? input.confidence
          : matchedRules.length > 0
          ? 76 + matchedRules.length * 6
          : 64
      )
    )
  );

  // If no heuristic rule fired on a benign anomaly, keep score low/guarded
  if (matchedRules.length === 0 && vector === 'anomaly') {
    rawScore = Math.min(rawScore, 24);
  }

  const riskScore = Math.max(5, Math.min(99, Math.round(rawScore)));
  const severity = classifyRiskSeverity(riskScore);
  const playbook = getThreatPlaybook(domain, vector);

  return {
    id,
    timestampIso,
    domain,
    vector,
    source,
    targetAsset,
    summary,
    riskScore,
    confidence: clampedConfidence,
    severity,
    matchedRules,
    recommendedAction: playbook.title,
    playbookId: playbook.playbookId,
    simulated: Boolean(input.simulated),
  };
}

export function shouldAutoMitigate(
  severity: ThreatSeverity,
  config: ThreatMatrixConfig
): boolean {
  if (!config.autoDefenseEnabled) return false;
  return SEVERITY_RANK[severity] >= SEVERITY_RANK[config.minimumAutoSeverity];
}

export function deriveCountermeasureOutcome(
  analysis: ThreatAnalysisResult,
  config: ThreatMatrixConfig
): {
  executionMode: CountermeasureExecutionMode;
  status: CountermeasureStatus;
  actionTitle: string;
  actionDetail: string;
  responseTimeMs: number;
} {
  const playbook = getThreatPlaybook(analysis.domain, analysis.vector);
  const auto = shouldAutoMitigate(analysis.severity, config);

  const status: CountermeasureStatus = auto
    ? analysis.severity === 'critical'
      ? 'contained'
      : 'mitigated'
    : analysis.severity === 'high' || analysis.severity === 'critical'
    ? 'escalated'
    : 'monitoring';

  const responseTimeMs = auto
    ? 18 + (analysis.riskScore % 37)
    : 120 + (analysis.riskScore % 110);

  return {
    executionMode: auto ? 'automated' : 'manual',
    status,
    actionTitle: playbook.title,
    actionDetail: auto
      ? `${playbook.detail} Matched ${analysis.matchedRules.length} signal rule(s).`
      : `Queued for operator review (auto-defense threshold: ${config.minimumAutoSeverity}).`,
    responseTimeMs,
  };
}

export function computeCountermeasureCanonicalInput(entry: {
  id: string;
  sequence: number;
  signalId: string;
  domain: string;
  vector: string;
  severity: string;
  riskScore: number;
  status: string;
  playbookId: string;
  prevHash: string;
  timestampIso: string;
}): string {
  return [
    entry.sequence,
    entry.id,
    entry.signalId,
    entry.domain,
    entry.vector,
    entry.severity,
    entry.riskScore,
    entry.status,
    entry.playbookId,
    entry.prevHash,
    entry.timestampIso,
  ].join('|');
}

export function buildThreatMatrixGrid(logs: readonly CountermeasureLogEntry[]): ThreatMatrixCell[] {
  const cells: ThreatMatrixCell[] = [];
  for (const domain of THREAT_DOMAINS) {
    for (const vector of THREAT_VECTORS) {
      const matching = logs.filter((l) => l.domain === domain.id && l.vector === vector.id);
      let maxRisk = 0;
      let mitigatedCount = 0;
      let latest: CountermeasureLogEntry | null = null;
      for (const item of matching) {
        if (item.riskScore > maxRisk) maxRisk = item.riskScore;
        if (item.status === 'mitigated' || item.status === 'contained') mitigatedCount += 1;
        if (!latest || item.timestampIso > latest.timestampIso) latest = item;
      }
      cells.push({
        key: `${domain.id}:${vector.id}`,
        domain: domain.id,
        vector: vector.id,
        maxRisk,
        eventCount: matching.length,
        mitigatedCount,
        severity: maxRisk > 0 ? classifyRiskSeverity(maxRisk) : 'low',
        latestActionTitle: latest?.actionTitle ?? null,
        lastSeenIso: latest?.timestampIso ?? null,
      });
    }
  }
  return cells;
}

export function summarizeThreatMatrix(logs: readonly CountermeasureLogEntry[]): ThreatMatrixSummary {
  if (logs.length === 0) {
    return {
      postureScore: 98,
      postureLabel: 'NOMINAL',
      totalSignals: 0,
      totalLogs: 0,
      activeUnresolvedCount: 0,
      mitigatedCount: 0,
      automatedCount: 0,
      highOrCriticalCount: 0,
      averageResponseMs: 0,
      lastAnalysisIso: null,
    };
  }

  let mitigatedCount = 0;
  let automatedCount = 0;
  let highOrCriticalCount = 0;
  let activeUnresolvedCount = 0;
  let unresolvedPenalty = 0;
  let responseSum = 0;
  let lastAnalysisIso: string | null = null;

  for (const entry of logs) {
    responseSum += entry.responseTimeMs;
    if (entry.executionMode === 'automated') automatedCount += 1;
    if (entry.severity === 'high' || entry.severity === 'critical') highOrCriticalCount += 1;

    if (entry.status === 'mitigated' || entry.status === 'contained') {
      mitigatedCount += 1;
      // Contained/mitigated incidents leave only a small residual posture impact
      if (entry.severity === 'critical') unresolvedPenalty += 2;
      else if (entry.severity === 'high') unresolvedPenalty += 1;
    } else {
      activeUnresolvedCount += 1;
      unresolvedPenalty +=
        entry.severity === 'critical'
          ? 24
          : entry.severity === 'high'
          ? 14
          : entry.severity === 'elevated'
          ? 7
          : 2;
    }

    if (!lastAnalysisIso || entry.timestampIso > lastAnalysisIso) {
      lastAnalysisIso = entry.timestampIso;
    }
  }

  const postureScore = Math.max(12, Math.min(99, Math.round(100 - unresolvedPenalty)));
  const postureLabel: ThreatMatrixSummary['postureLabel'] =
    postureScore < 45
      ? 'CRITICAL'
      : postureScore < 70
      ? 'ELEVATED'
      : postureScore < 88
      ? 'GUARDED'
      : 'NOMINAL';

  return {
    postureScore,
    postureLabel,
    totalSignals: logs.length,
    totalLogs: logs.length,
    activeUnresolvedCount,
    mitigatedCount,
    automatedCount,
    highOrCriticalCount,
    averageResponseMs: Math.round(responseSum / logs.length),
    lastAnalysisIso,
  };
}

export function filterCountermeasureLogs(
  logs: readonly CountermeasureLogEntry[],
  options: {
    domain?: 'all' | ThreatDomainId;
    vector?: 'all' | ThreatVectorId;
    severity?: 'all' | ThreatSeverity;
    status?: 'all' | CountermeasureStatus;
    searchQuery?: string;
  } = {}
): CountermeasureLogEntry[] {
  const {
    domain = 'all',
    vector = 'all',
    severity = 'all',
    status = 'all',
    searchQuery = '',
  } = options;
  const q = searchQuery.trim().toLowerCase();

  return logs.filter((entry) => {
    if (domain !== 'all' && entry.domain !== domain) return false;
    if (vector !== 'all' && entry.vector !== vector) return false;
    if (severity !== 'all' && entry.severity !== severity) return false;
    if (status !== 'all' && entry.status !== status) return false;
    if (!q) return true;
    return [
      entry.source,
      entry.targetAsset,
      entry.triggerSummary,
      entry.actionTitle,
      entry.actionDetail,
      entry.playbookId,
      entry.entryHash,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function createBaselineThreatSignals(): ThreatSignalInput[] {
  return [
    {
      domain: 'prompt-ai',
      vector: 'injection',
      source: 'gateway-filter',
      targetAsset: 'apex-prompt-guard',
      summary: 'Blocked prompt override probe: ignore previous instructions attempt sanitized before inference.',
      confidence: 92,
      simulated: true,
    },
    {
      domain: 'auth-access',
      vector: 'privilege',
      source: 'gov-policy-gate',
      targetAsset: 'neural-gov-com',
      summary: 'Rejected unverified domain boundary request with HTTP 403 deny policy.',
      confidence: 95,
      simulated: true,
    },
    {
      domain: 'network-exfil',
      vector: 'tampering',
      source: 'github-webhook-guard',
      targetAsset: '/api/github-feed/webhook',
      summary: 'Webhook HMAC mismatch rejected before feed ingestion; signature verification active.',
      confidence: 97,
      simulated: true,
    },
    {
      domain: 'data-vault',
      vector: 'tampering',
      source: 'vault-backup-verifier',
      targetAsset: 'apex-vault-encrypted-backup',
      summary: 'Detected altered envelope test byte; GCM tag check halted restore and preserved integrity.',
      confidence: 96,
      simulated: true,
    },
    {
      domain: 'network-exfil',
      vector: 'anomaly',
      source: 'telemetry-watcher',
      targetAsset: 'enterprise-api-router',
      summary: 'Routine outbound telemetry baseline verified within normal request velocity.',
      confidence: 78,
      burstRatePerMin: 12,
      simulated: true,
    },
  ];
}
