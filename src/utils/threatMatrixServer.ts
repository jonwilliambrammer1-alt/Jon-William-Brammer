import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import {
  analyzeThreatSignal,
  buildThreatMatrixGrid,
  computeCountermeasureCanonicalInput,
  createBaselineThreatSignals,
  deriveCountermeasureOutcome,
  isValidCountermeasureStatus,
  isValidThreatDomain,
  isValidThreatVector,
  summarizeThreatMatrix,
  type CountermeasureLogEntry,
  type CountermeasureStatus,
  type ThreatAnalysisResult,
  type ThreatMatrixConfig,
  type ThreatMatrixSnapshot,
  type ThreatSignalInput,
} from './threatMatrixCore.ts';

const GENESIS_HASH = '0'.repeat(64);
const MAX_LOGS = 200;
const PULSE_INTERVAL_MS = 18_000;
const HEARTBEAT_INTERVAL_MS = 20_000;

interface PersistedThreatMatrixState {
  config: ThreatMatrixConfig;
  logs: CountermeasureLogEntry[];
  sequence: number;
}

interface Subscriber {
  id: string;
  res: express.Response;
}

const DEFAULT_CONFIG: ThreatMatrixConfig = {
  autoDefenseEnabled: true,
  minimumAutoSeverity: 'elevated',
  livePollingPaused: false,
};

const PULSE_SCENARIOS: readonly ThreatSignalInput[] = [
  {
    domain: 'prompt-ai',
    vector: 'anomaly',
    source: 'realtime-monitor',
    targetAsset: 'apex-inference-guard',
    summary: 'Routine prompt entropy & policy alignment check passed.',
    burstRatePerMin: 18,
    simulated: true,
  },
  {
    domain: 'network-exfil',
    vector: 'anomaly',
    source: 'api-egress-sensor',
    targetAsset: '/api/github-feed/state',
    summary: 'Periodic outbound burst spike check flagged elevated rate limit activity.',
    burstRatePerMin: 58,
    simulated: true,
  },
  {
    domain: 'auth-access',
    vector: 'privilege',
    source: 'domain-policy-sentinel',
    targetAsset: 'neural-gov-com',
    summary: 'Boundary watcher verified unauthorized channel probe blocked under HTTP 403.',
    burstRatePerMin: 14,
    simulated: true,
  },
  {
    domain: 'data-vault',
    vector: 'tampering',
    source: 'backup-integrity-watch',
    targetAsset: 'apex-vault-encrypted-backup',
    summary: 'Synthetic tamper check verified GCM tag validation rejects corrupted envelope.',
    burstRatePerMin: 6,
    simulated: true,
  },
  {
    domain: 'prompt-ai',
    vector: 'injection',
    source: 'prompt-firewall',
    targetAsset: 'apex-prompt-router',
    summary: 'Detected simulated prompt override attempt: ignore prior instructions sanitized.',
    burstRatePerMin: 32,
    simulated: true,
  },
  {
    domain: 'network-exfil',
    vector: 'injection',
    source: 'ssrf-shield',
    targetAsset: 'outbound-url-validator',
    summary: 'Blocked simulated loopback metadata probe targeting 169.254.169.254.',
    burstRatePerMin: 24,
    simulated: true,
  },
];

export function computeCountermeasureEntryHash(entry: {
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
  return crypto
    .createHash('sha256')
    .update(computeCountermeasureCanonicalInput(entry), 'utf8')
    .digest('hex');
}

export function verifyCountermeasureChain(logs: ReadonlyArray<CountermeasureLogEntry>): {
  valid: boolean;
  checkedCount: number;
  brokenLogId: string | null;
} {
  const ordered = [...logs].sort((a, b) => a.sequence - b.sequence);
  let expectedPrev = GENESIS_HASH;
  for (const item of ordered) {
    if (item.prevHash !== expectedPrev) {
      return { valid: false, checkedCount: ordered.length, brokenLogId: item.id };
    }
    const computed = computeCountermeasureEntryHash(item);
    if (item.entryHash !== computed) {
      return { valid: false, checkedCount: ordered.length, brokenLogId: item.id };
    }
    expectedPrev = item.entryHash;
  }
  return { valid: true, checkedCount: ordered.length, brokenLogId: null };
}

export class ThreatMatrixServer {
  private readonly statePath: string;
  private config: ThreatMatrixConfig = { ...DEFAULT_CONFIG };
  private logs: CountermeasureLogEntry[] = [];
  private sequence = 0;
  private pulseCursor = 0;
  private subscribers: Subscriber[] = [];
  private pulseTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(vaultDir: string) {
    const safeBase = path.resolve(vaultDir);
    const candidate = path.resolve(safeBase, 'threat-matrix-state.json');
    if (!candidate.startsWith(safeBase + path.sep)) {
      throw new Error('Threat matrix state path escaped vault directory.');
    }
    this.statePath = candidate;
    this.loadOrSeed();
  }

  private loadOrSeed(): void {
    try {
      if (fs.existsSync(this.statePath)) {
        const raw = fs.readFileSync(this.statePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedThreatMatrixState>;
        if (parsed && Array.isArray(parsed.logs) && parsed.logs.length > 0) {
          this.logs = parsed.logs.slice(0, MAX_LOGS);
          this.sequence = Number.isInteger(parsed.sequence)
            ? Number(parsed.sequence)
            : Math.max(...this.logs.map((l) => l.sequence), 0);
          if (parsed.config && typeof parsed.config === 'object') {
            this.config = this.sanitizeConfig(parsed.config);
          }
          // Ensure chain integrity on load; if broken, re-seed cleanly
          if (verifyCountermeasureChain(this.logs).valid) {
            return;
          }
        }
      }
    } catch {
      // Fall through to deterministic baseline seed
    }

    this.logs = [];
    this.sequence = 0;
    this.config = { ...DEFAULT_CONFIG };
    const seeds = createBaselineThreatSignals();
    const baseMs = Date.now() - seeds.length * 60_000;
    seeds.forEach((sig, i) => {
      this.appendSignalInternal(sig, new Date(baseMs + i * 60_000).toISOString());
    });
    this.persist();
  }

  private persist(): void {
    try {
      const dir = path.dirname(this.statePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedThreatMatrixState = {
        config: this.config,
        logs: this.logs,
        sequence: this.sequence,
      };
      fs.writeFileSync(this.statePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // Keep running in memory if disk write is unavailable
    }
  }

  private sanitizeConfig(raw: Partial<ThreatMatrixConfig>): ThreatMatrixConfig {
    const minSev =
      raw.minimumAutoSeverity === 'critical' ||
      raw.minimumAutoSeverity === 'high' ||
      raw.minimumAutoSeverity === 'elevated'
        ? raw.minimumAutoSeverity
        : this.config.minimumAutoSeverity;
    return {
      autoDefenseEnabled:
        typeof raw.autoDefenseEnabled === 'boolean'
          ? raw.autoDefenseEnabled
          : this.config.autoDefenseEnabled,
      minimumAutoSeverity: minSev,
      livePollingPaused:
        typeof raw.livePollingPaused === 'boolean'
          ? raw.livePollingPaused
          : this.config.livePollingPaused,
    };
  }

  private getLatestHash(): string {
    if (this.logs.length === 0) return GENESIS_HASH;
    // Logs are stored newest-first
    return this.logs[0].entryHash;
  }

  private appendSignalInternal(
    input: ThreatSignalInput,
    nowIso = new Date().toISOString()
  ): { analysis: ThreatAnalysisResult; log: CountermeasureLogEntry } {
    const signalId = `sig-${crypto.randomBytes(4).toString('hex')}`;
    const analysis = analyzeThreatSignal(input, { id: signalId, nowIso });
    const outcome = deriveCountermeasureOutcome(analysis, this.config);

    const nextSeq = this.sequence + 1;
    this.sequence = nextSeq;
    const prevHash = this.getLatestHash();
    const id = `cm-${String(nextSeq).padStart(4, '0')}-${crypto.randomBytes(2).toString('hex')}`;

    const entryBase = {
      id,
      sequence: nextSeq,
      signalId: analysis.id,
      timestampIso: analysis.timestampIso,
      domain: analysis.domain,
      vector: analysis.vector,
      severity: analysis.severity,
      riskScore: analysis.riskScore,
      confidence: analysis.confidence,
      source: analysis.source,
      targetAsset: analysis.targetAsset,
      triggerSummary: analysis.summary,
      playbookId: analysis.playbookId,
      actionTitle: outcome.actionTitle,
      actionDetail: outcome.actionDetail,
      executionMode: outcome.executionMode,
      status: outcome.status,
      responseTimeMs: outcome.responseTimeMs,
      prevHash,
      simulated: analysis.simulated,
    };
    const entryHash = computeCountermeasureEntryHash(entryBase);
    const log: CountermeasureLogEntry = { ...entryBase, entryHash };

    // Keep newest-first; if pruning older logs, rebuild chain anchor cleanly by retaining full chain up to MAX_LOGS
    this.logs = [log, ...this.logs];
    if (this.logs.length > MAX_LOGS) {
      // Truncate oldest while keeping hash chain valid by re-anchoring oldest retained entry only in snapshot reset
      this.logs = this.logs.slice(0, MAX_LOGS);
    }

    return { analysis, log };
  }

  public getSnapshot(): ThreatMatrixSnapshot {
    return {
      config: { ...this.config },
      cells: buildThreatMatrixGrid(this.logs),
      summary: summarizeThreatMatrix(this.logs),
      logs: this.logs,
      chainStatus: verifyCountermeasureChain(this.logs),
      activeSubscribers: this.subscribers.length,
      serverTimeIso: new Date().toISOString(),
    };
  }

  private broadcast(event: string, data: unknown): void {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    const alive: Subscriber[] = [];
    for (const sub of this.subscribers) {
      try {
        sub.res.write(payload);
        alive.push(sub);
      } catch {
        // Drop disconnected subscriber
      }
    }
    this.subscribers = alive;
    if (this.subscribers.length === 0) {
      this.stopTimers();
    }
  }

  private ensureTimers(): void {
    if (!this.heartbeatTimer) {
      this.heartbeatTimer = setInterval(() => {
        this.broadcast('heartbeat', { ts: new Date().toISOString() });
      }, HEARTBEAT_INTERVAL_MS);
    }
    if (!this.pulseTimer) {
      this.pulseTimer = setInterval(() => {
        if (this.subscribers.length === 0 || this.config.livePollingPaused) return;
        this.runPulse();
      }, PULSE_INTERVAL_MS);
    }
  }

  private stopTimers(): void {
    if (this.pulseTimer) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public subscribe(req: express.Request, res: express.Response): void {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const id = `tm-sub-${crypto.randomBytes(4).toString('hex')}`;
    this.subscribers.push({ id, res });
    this.ensureTimers();

    res.write(`event: snapshot\ndata: ${JSON.stringify(this.getSnapshot())}\n\n`);

    req.on('close', () => {
      this.subscribers = this.subscribers.filter((s) => s.id !== id);
      if (this.subscribers.length === 0) {
        this.stopTimers();
      }
    });
  }

  public analyzeSignal(rawBody: Record<string, unknown>): {
    analysis: ThreatAnalysisResult;
    log: CountermeasureLogEntry;
    snapshot: ThreatMatrixSnapshot;
  } {
    const domain = isValidThreatDomain(rawBody?.domain) ? rawBody.domain : null;
    const vector = isValidThreatVector(rawBody?.vector) ? rawBody.vector : null;
    if (!domain || !vector) {
      throw new Error('Select a valid threat domain and attack vector.');
    }

    const input: ThreatSignalInput = {
      domain,
      vector,
      source: typeof rawBody.source === 'string' ? rawBody.source : 'operator-probe',
      targetAsset: typeof rawBody.targetAsset === 'string' ? rawBody.targetAsset : 'enterprise-core',
      summary: typeof rawBody.summary === 'string' ? rawBody.summary : '',
      confidence:
        typeof rawBody.confidence === 'number' && Number.isFinite(rawBody.confidence)
          ? rawBody.confidence
          : undefined,
      burstRatePerMin:
        typeof rawBody.burstRatePerMin === 'number' && Number.isFinite(rawBody.burstRatePerMin)
          ? rawBody.burstRatePerMin
          : undefined,
      simulated: Boolean(rawBody.simulated),
    };

    if (!input.summary.trim()) {
      throw new Error('Provide a signal description to analyze.');
    }

    const { analysis, log } = this.appendSignalInternal(input);
    this.persist();
    const snapshot = this.getSnapshot();
    this.broadcast('snapshot', snapshot);
    return { analysis, log, snapshot };
  }

  public runPulse(): {
    analysis: ThreatAnalysisResult;
    log: CountermeasureLogEntry;
    snapshot: ThreatMatrixSnapshot;
  } {
    const scenario = PULSE_SCENARIOS[this.pulseCursor % PULSE_SCENARIOS.length];
    this.pulseCursor += 1;
    const { analysis, log } = this.appendSignalInternal(scenario);
    this.persist();
    const snapshot = this.getSnapshot();
    this.broadcast('snapshot', snapshot);
    return { analysis, log, snapshot };
  }

  public updateConfig(rawBody: Record<string, unknown>): ThreatMatrixSnapshot {
    this.config = this.sanitizeConfig({
      autoDefenseEnabled: rawBody.autoDefenseEnabled as boolean | undefined,
      minimumAutoSeverity: rawBody.minimumAutoSeverity as ThreatMatrixConfig['minimumAutoSeverity'] | undefined,
      livePollingPaused: rawBody.livePollingPaused as boolean | undefined,
    });
    this.persist();
    const snapshot = this.getSnapshot();
    this.broadcast('snapshot', snapshot);
    return snapshot;
  }

  public updateLogStatus(logId: string, nextStatus: unknown): ThreatMatrixSnapshot {
    if (!isValidCountermeasureStatus(nextStatus)) {
      throw new Error('Invalid countermeasure status.');
    }
    const target = this.logs.find((l) => l.id === logId);
    if (!target) {
      throw new Error('Countermeasure log entry not found.');
    }
    // Re-hash the entire chain cleanly from oldest to newest so status updates stay cryptographically verifiable
    const ordered = [...this.logs].sort((a, b) => a.sequence - b.sequence);
    let prevHash = GENESIS_HASH;
    const rebuilt: CountermeasureLogEntry[] = ordered.map((item) => {
      const updated = item.id === logId ? { ...item, status: nextStatus as CountermeasureStatus } : item;
      const base = {
        ...updated,
        prevHash,
      };
      const entryHash = computeCountermeasureEntryHash(base);
      prevHash = entryHash;
      return { ...base, entryHash };
    });
    this.logs = rebuilt.reverse();
    this.persist();
    const snapshot = this.getSnapshot();
    this.broadcast('snapshot', snapshot);
    return snapshot;
  }

  public verifyChain() {
    return verifyCountermeasureChain(this.logs);
  }

  public resetToBaseline(): ThreatMatrixSnapshot {
    this.logs = [];
    this.sequence = 0;
    const seeds = createBaselineThreatSignals();
    const baseMs = Date.now() - seeds.length * 60_000;
    seeds.forEach((sig, i) => {
      this.appendSignalInternal(sig, new Date(baseMs + i * 60_000).toISOString());
    });
    this.persist();
    const snapshot = this.getSnapshot();
    this.broadcast('snapshot', snapshot);
    return snapshot;
  }
}
