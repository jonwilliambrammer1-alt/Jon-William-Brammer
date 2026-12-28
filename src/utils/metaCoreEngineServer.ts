import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import { scanFullBuildInventory } from './buildIntegrationServer.ts';
import type { FullBuildInventory } from './buildIntegrationCore.ts';
import {
  ENGINE_BUILD_ONE_LABEL,
  ENGINE_BUILD_ONE_STAGES,
  META_CORE_GENESIS_HASH,
  META_CORE_VERSION,
  buildReceiptCanonicalPayload,
  createDefaultMetaCoreConfig,
  normalizeMetaCoreConfig,
  summarizeCombinedBuild,
  verifyChainWithHasher,
  type EngineBuildOneReceipt,
  type EngineBuildOneStageResult,
  type MetaCoreConfig,
  type MetaCoreSnapshot,
} from './metaCoreEngineCore.ts';

interface PersistedMetaCoreStore {
  config: MetaCoreConfig;
  receipts: EngineBuildOneReceipt[];
  nextSeq: number;
  updatedAtIso: string;
}

export type MetaCoreBuildEventListener = (evt: {
  title: string;
  summary: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  refLabel: string;
}) => void;

const MAX_RECEIPTS = 40;

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export class MetaCoreEngineServer {
  private readonly persistPath: string;
  private readonly rootDir: string;
  private readonly clients = new Set<Response>();
  private config: MetaCoreConfig;
  private receipts: EngineBuildOneReceipt[];
  private nextSeq: number;
  private updatedAtIso: string;
  private inventoryCache: FullBuildInventory | null = null;
  private onBuildEvent: MetaCoreBuildEventListener | null = null;

  constructor(vaultDir: string, rootDir: string = process.cwd()) {
    this.rootDir = rootDir;
    this.persistPath = path.join(vaultDir, 'meta-core-engine-build-one.json');
    const loaded = this.loadStore(vaultDir);
    this.config = loaded.config;
    this.receipts = loaded.receipts;
    this.nextSeq = loaded.nextSeq;
    this.updatedAtIso = loaded.updatedAtIso;
  }

  public setBuildEventListener(listener: MetaCoreBuildEventListener | null): void {
    this.onBuildEvent = listener;
  }

  private loadStore(vaultDir: string): PersistedMetaCoreStore {
    const fallback: PersistedMetaCoreStore = {
      config: createDefaultMetaCoreConfig(),
      receipts: [],
      nextSeq: 1,
      updatedAtIso: new Date().toISOString(),
    };

    try {
      if (!fs.existsSync(vaultDir)) {
        fs.mkdirSync(vaultDir, { recursive: true });
      }
      if (!fs.existsSync(this.persistPath)) {
        return fallback;
      }
      const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
      const config = normalizeMetaCoreConfig(raw?.config);
      const receipts = Array.isArray(raw?.receipts)
        ? (raw.receipts as EngineBuildOneReceipt[]).slice(0, MAX_RECEIPTS)
        : [];
      const maxSeq = receipts.reduce((m, r) => (r.seq > m ? r.seq : m), 0);
      const nextSeq =
        typeof raw?.nextSeq === 'number' && raw.nextSeq > maxSeq ? raw.nextSeq : maxSeq + 1;
      const updatedAtIso =
        typeof raw?.updatedAtIso === 'string' ? raw.updatedAtIso : fallback.updatedAtIso;
      return { config, receipts, nextSeq, updatedAtIso };
    } catch {
      return fallback;
    }
  }

  private saveStore(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedMetaCoreStore = {
        config: this.config,
        receipts: this.receipts.slice(0, MAX_RECEIPTS),
        nextSeq: this.nextSeq,
        updatedAtIso: this.updatedAtIso,
      };
      const tmpPath = `${this.persistPath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.persistPath);
    } catch (err) {
      console.warn('Meta Core persistence warning:', err);
    }
  }

  private scanInventory(forceRefresh = false): FullBuildInventory {
    if (!this.inventoryCache || forceRefresh) {
      this.inventoryCache = scanFullBuildInventory(this.rootDir);
    }
    return this.inventoryCache;
  }

  private broadcast(snapshot: MetaCoreSnapshot): void {
    const chunk = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
    for (const res of Array.from(this.clients)) {
      try {
        res.write(chunk);
      } catch {
        this.clients.delete(res);
      }
    }
  }

  public subscribe(req: Request, res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    this.clients.add(res);
    const snap = this.getSnapshot(false);
    res.write(`event: snapshot\ndata: ${JSON.stringify(snap)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        this.clients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      this.clients.delete(res);
    });
  }

  public getSnapshot(refreshInventory = false): MetaCoreSnapshot {
    const inventory = this.scanInventory(refreshInventory);
    const verification = verifyChainWithHasher(
      this.receipts,
      inventory.buildFingerprint,
      sha256Hex
    );
    const { boundDomains, summary } = summarizeCombinedBuild({
      inventory,
      config: this.config,
      receipts: this.receipts,
      chainValid: verification.valid,
    });

    return {
      ok: true,
      metaCoreVersion: META_CORE_VERSION,
      engineLabel: ENGINE_BUILD_ONE_LABEL,
      config: this.config,
      inventory,
      boundDomains,
      summary,
      verification,
      receipts: this.receipts,
      updatedAtIso: this.updatedAtIso,
    };
  }

  public updateConfig(patch: Partial<MetaCoreConfig>): MetaCoreSnapshot {
    this.config = normalizeMetaCoreConfig(patch, this.config);
    this.updatedAtIso = new Date().toISOString();
    this.saveStore();
    const snapshot = this.getSnapshot(false);
    this.broadcast(snapshot);
    return snapshot;
  }

  public toggleActive(nextActive?: boolean): MetaCoreSnapshot {
    const active = typeof nextActive === 'boolean' ? nextActive : !this.config.active;
    this.config = { ...this.config, active };
    this.updatedAtIso = new Date().toISOString();
    this.saveStore();
    const snapshot = this.getSnapshot(false);
    this.broadcast(snapshot);
    this.onBuildEvent?.({
      title: `Meta Core · ${active ? 'Active' : 'Standby'}`,
      summary: `Engine Build One switched to ${active ? 'active combined mode' : 'standby'} (${snapshot.summary.boundDomainsCount}/${snapshot.summary.totalDomainsCount} domains).`,
      severity: active ? 'success' : 'warning',
      refLabel: active ? 'ACTIVE' : 'STANDBY',
    });
    return snapshot;
  }

  public runCombine(options?: {
    trigger?: 'boot' | 'manual' | 'config-sync';
    note?: string;
  }): { receipt: EngineBuildOneReceipt; snapshot: MetaCoreSnapshot } {
    const trigger = options?.trigger || 'manual';
    const cleanNote =
      typeof options?.note === 'string' && options.note.trim().length > 0
        ? options.note.trim().slice(0, 140)
        : trigger === 'boot'
        ? 'Automatic Engine Build One boot combine & seal'
        : `Combined ${this.config.mode} build run`;

    const stages: EngineBuildOneStageResult[] = [];

    const t0 = Date.now();
    const inventory = this.scanInventory(true);
    stages.push({
      id: ENGINE_BUILD_ONE_STAGES[0].id,
      label: ENGINE_BUILD_ONE_STAGES[0].label,
      status: 'passed',
      detail: `${inventory.totals.totalSourceFiles} source files and ${inventory.totals.apiRoutes} API routes indexed.`,
      durationMs: Math.max(1, Date.now() - t0),
    });

    const t1 = Date.now();
    const preVerification = verifyChainWithHasher(
      this.receipts,
      inventory.buildFingerprint,
      sha256Hex
    );
    const { boundDomains, summary } = summarizeCombinedBuild({
      inventory,
      config: this.config,
      receipts: this.receipts,
      chainValid: preVerification.valid,
    });
    stages.push({
      id: ENGINE_BUILD_ONE_STAGES[1].id,
      label: ENGINE_BUILD_ONE_STAGES[1].label,
      status: boundDomains.length === inventory.domains.length ? 'passed' : 'warned',
      detail: `${boundDomains.length}/${inventory.domains.length} domains bound (${this.config.mode}).`,
      durationMs: Math.max(1, Date.now() - t1),
    });

    const t2 = Date.now();
    stages.push({
      id: ENGINE_BUILD_ONE_STAGES[2].id,
      label: ENGINE_BUILD_ONE_STAGES[2].label,
      status: 'passed',
      detail: `Linked ${summary.boundFilesCount} files, ${summary.boundTestsCount} test suites, and ${summary.boundApiRoutesCount} endpoints.`,
      durationMs: Math.max(1, Date.now() - t2),
    });

    const t3 = Date.now();
    const prevHash = this.receipts[0]?.hash || META_CORE_GENESIS_HASH;
    const seq = this.nextSeq;
    const executedAtIso = new Date().toISOString();
    const runId = `MCO-B1-${String(seq).padStart(4, '0')}`;
    const basePayload = {
      runId,
      seq,
      executedAtIso,
      trigger,
      note: cleanNote,
      buildName: this.config.buildName,
      mode: this.config.mode,
      boundDomainIds: boundDomains.map((d) => d.id),
      boundFilesCount: summary.boundFilesCount,
      boundApiRoutesCount: summary.boundApiRoutesCount,
      boundTestsCount: summary.boundTestsCount,
      buildFingerprint: inventory.buildFingerprint,
      readinessScore: summary.readinessScore,
      prevHash,
    };
    const hash = sha256Hex(buildReceiptCanonicalPayload(basePayload));
    stages.push({
      id: ENGINE_BUILD_ONE_STAGES[3].id,
      label: ENGINE_BUILD_ONE_STAGES[3].label,
      status: 'passed',
      detail: `SHA-256 receipt sealed (${hash.slice(0, 12)}…) on fp:${inventory.buildFingerprint.slice(0, 12)}.`,
      durationMs: Math.max(1, Date.now() - t3),
    });

    const t4 = Date.now();
    const gateBlocked = this.config.strictVerificationGate && !preVerification.valid;
    const gateWarned = !inventory.totals.distPresent || boundDomains.length < inventory.domains.length;
    stages.push({
      id: ENGINE_BUILD_ONE_STAGES[4].id,
      label: ENGINE_BUILD_ONE_STAGES[4].label,
      status: gateBlocked ? 'blocked' : gateWarned ? 'warned' : 'passed',
      detail: gateBlocked
        ? 'Prior receipt chain mismatch detected by strict gate.'
        : `Readiness ${summary.readinessScore}/100 (${summary.readinessGrade})${inventory.totals.distPresent ? ' · dist bundle present' : ' · dev mode (no dist yet)'}.`,
      durationMs: Math.max(1, Date.now() - t4),
    });

    const t5 = Date.now();
    stages.push({
      id: ENGINE_BUILD_ONE_STAGES[5].id,
      label: ENGINE_BUILD_ONE_STAGES[5].label,
      status: 'passed',
      detail: `Persisted to build vault and queued SSE sync for ${this.clients.size} listener(s).`,
      durationMs: Math.max(1, Date.now() - t5),
    });

    const receipt: EngineBuildOneReceipt = {
      ...basePayload,
      boundDomainsCount: boundDomains.length,
      totalDomainsCount: inventory.domains.length,
      distPresent: inventory.totals.distPresent,
      stages,
      hash,
    };

    this.receipts = [receipt, ...this.receipts].slice(0, MAX_RECEIPTS);
    this.nextSeq = seq + 1;
    this.updatedAtIso = executedAtIso;
    this.saveStore();

    const snapshot = this.getSnapshot(false);
    this.broadcast(snapshot);

    if (trigger !== 'boot' || this.receipts.length === 1) {
      this.onBuildEvent?.({
        title: `Engine Build One · ${runId}`,
        summary: `Combined ${boundDomains.length}/${inventory.domains.length} domains (${summary.boundFilesCount} files, ${summary.boundApiRoutesCount} routes) · readiness ${summary.readinessScore}/100.`,
        severity: gateBlocked ? 'error' : 'success',
        refLabel: `fp:${inventory.buildFingerprint.slice(0, 8)}`,
      });
    }

    return { receipt, snapshot };
  }

  public ensureBootCombined(): MetaCoreSnapshot {
    if (!this.config.autoBindOnBoot) {
      return this.getSnapshot(true);
    }
    const inventory = this.scanInventory(true);
    const latest = this.receipts[0];
    if (!latest || latest.buildFingerprint !== inventory.buildFingerprint) {
      return this.runCombine({
        trigger: 'boot',
        note: !latest
          ? 'Initial Engine Build One combine & SHA-256 seal'
          : 'Auto-recombined Engine Build One after workspace build update',
      }).snapshot;
    }
    return this.getSnapshot(false);
  }

  public verify(): MetaCoreSnapshot {
    return this.getSnapshot(true);
  }

  public resetLog(): MetaCoreSnapshot {
    this.receipts = [];
    this.nextSeq = 1;
    this.updatedAtIso = new Date().toISOString();
    this.saveStore();
    const snapshot = this.getSnapshot(true);
    this.broadcast(snapshot);
    return snapshot;
  }
}
