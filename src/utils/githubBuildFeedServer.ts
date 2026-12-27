import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import {
  formatFingerprintShort,
  type FullBuildInventory,
} from './buildIntegrationCore.ts';
import {
  DEFAULT_GITHUB_FEED_CONFIG,
  formatBytesCompact,
  mapGitHubCommits,
  mapGitHubIssues,
  mapGitHubReleases,
  mapGitHubWebhookPayload,
  mapGitHubWorkflowRuns,
  mergeAndSortFeedItems,
  normalizeGitHubFeedConfig,
  parseGitHubRepoSlug,
  sanitizeFeedText,
  summarizeGitHubBuildFeed,
  type BuildBundleSnapshot,
  type GitHubBuildFeedItem,
  type GitHubFeedConfig,
  type GitHubFeedSeverity,
  type GitHubFeedStatusSnapshot,
} from './githubBuildFeedCore.ts';

interface PersistedGitHubFeedState {
  config: GitHubFeedConfig;
  items: GitHubBuildFeedItem[];
  lastSyncAtIso: string | null;
  lastSyncOk: boolean | null;
  lastSyncMessage: string;
}

interface FeedSubscriber {
  id: string;
  res: express.Response;
}

export function verifyGitHubWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!secret || typeof signatureHeader !== 'string') return false;
  const trimmedSig = signatureHeader.trim();
  if (!trimmedSig.startsWith('sha256=')) return false;
  const providedHex = trimmedSig.slice('sha256='.length);
  if (!/^[a-fA-F0-9]{64}$/.test(providedHex)) return false;

  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const providedBuf = Buffer.from(providedHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function scanDirectoryStats(dirPath: string): { files: number; bytes: number; newestMs: number } {
  let files = 0;
  let bytes = 0;
  let newestMs = 0;
  if (!fs.existsSync(dirPath)) return { files, bytes, newestMs };

  const walk = (current: string, depth: number) => {
    if (depth > 4) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      try {
        if (entry.isDirectory()) {
          walk(full, depth + 1);
        } else if (entry.isFile()) {
          const stat = fs.statSync(full);
          files += 1;
          bytes += stat.size;
          if (stat.mtimeMs > newestMs) newestMs = stat.mtimeMs;
        }
      } catch {
        // Ignore unreadable transient entries
      }
    }
  };
  walk(dirPath, 0);
  return { files, bytes, newestMs };
}

export function inspectLocalBuildBundle(rootDir: string = process.cwd()): BuildBundleSnapshot {
  const pkgPath = path.resolve(rootDir, 'package.json');
  const distPath = path.resolve(rootDir, 'dist');
  let packageName = 'app';
  let packageVersion = '0.0.0';

  try {
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (typeof pkg.name === 'string' && pkg.name.trim()) packageName = pkg.name.trim();
      if (typeof pkg.version === 'string' && pkg.version.trim()) packageVersion = pkg.version.trim();
    }
  } catch {
    // Keep defaults
  }

  const distStats = scanDirectoryStats(distPath);
  return {
    packageName,
    packageVersion,
    distPresent: distStats.files > 0,
    distFilesCount: distStats.files,
    distSizeBytes: distStats.bytes,
    distUpdatedAtIso: distStats.newestMs > 0 ? new Date(distStats.newestMs).toISOString() : null,
    checkedAtIso: new Date().toISOString(),
  };
}

export class GitHubBuildFeedServer {
  private config: GitHubFeedConfig;
  private items: GitHubBuildFeedItem[];
  private lastSyncAtIso: string | null = null;
  private lastSyncOk: boolean | null = null;
  private lastSyncMessage = 'Ready to sync with GitHub API and local build stream.';
  private rateLimitRemaining: number | null = null;
  private rateLimitResetIso: string | null = null;
  private isPolling = false;
  private nextPollAtIso: string | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private subscribers: Map<string, FeedSubscriber> = new Map();
  private inventoryProvider: (() => FullBuildInventory) | null = null;
  private cachedInventory: FullBuildInventory | null = null;
  private cachedInventoryAtMs = 0;
  private readonly persistPath: string;
  private readonly rootDir: string;

  constructor(vaultDir: string, rootDir: string = process.cwd()) {
    this.persistPath = path.join(vaultDir, 'github-build-feed.json');
    this.rootDir = rootDir;
    const loaded = this.loadFromDisk();
    this.config = loaded.config;
    this.items = loaded.items;
    this.lastSyncAtIso = loaded.lastSyncAtIso;
    this.lastSyncOk = loaded.lastSyncOk;
    this.lastSyncMessage = loaded.lastSyncMessage;

    if (this.items.length === 0) {
      this.recordLocalBuildCheckpoint('Server started with automatic GitHub + Build feed.', 'info', false);
    }

    this.ensureHeartbeatLoop();
    this.scheduleNextPoll();
  }

  private loadFromDisk(): PersistedGitHubFeedState {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
        return {
          config: normalizeGitHubFeedConfig(raw.config),
          items: Array.isArray(raw.items) ? raw.items.slice(0, 120) : [],
          lastSyncAtIso: typeof raw.lastSyncAtIso === 'string' ? raw.lastSyncAtIso : null,
          lastSyncOk: typeof raw.lastSyncOk === 'boolean' ? raw.lastSyncOk : null,
          lastSyncMessage:
            typeof raw.lastSyncMessage === 'string'
              ? raw.lastSyncMessage
              : 'Loaded persisted feed history.',
        };
      }
    } catch {
      // Fallback to fresh state
    }
    return {
      config: { ...DEFAULT_GITHUB_FEED_CONFIG },
      items: [],
      lastSyncAtIso: null,
      lastSyncOk: null,
      lastSyncMessage: 'Ready to sync with GitHub API and local build stream.',
    };
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedGitHubFeedState = {
        config: this.config,
        items: this.items,
        lastSyncAtIso: this.lastSyncAtIso,
        lastSyncOk: this.lastSyncOk,
        lastSyncMessage: this.lastSyncMessage,
      };
      fs.writeFileSync(this.persistPath, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.warn('Could not persist GitHub build feed state:', err);
    }
  }

  private ensureHeartbeatLoop(): void {
    if (this.heartbeatTimer) return;
    this.heartbeatTimer = setInterval(() => {
      if (this.subscribers.size === 0) return;
      this.sendRawToAll('heartbeat', {
        timestampIso: new Date().toISOString(),
        activeWatchers: this.subscribers.size,
      });
    }, 15_000);
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  private scheduleNextPoll(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    if (!this.config.autoSyncEnabled) {
      this.nextPollAtIso = null;
      return;
    }
    const delayMs = this.config.pollIntervalSec * 1000;
    this.nextPollAtIso = new Date(Date.now() + delayMs).toISOString();
    this.pollTimer = setTimeout(() => {
      void this.syncFromGitHub('auto-poll');
    }, delayMs);
    if (typeof this.pollTimer.unref === 'function') {
      this.pollTimer.unref();
    }
  }

  private sendRawToAll(eventName: string, data: unknown): void {
    const chunk = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const [id, sub] of this.subscribers.entries()) {
      try {
        sub.res.write(chunk);
      } catch {
        this.subscribers.delete(id);
      }
    }
  }

  public getStatus(): GitHubFeedStatusSnapshot {
    return {
      tokenConfigured: Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim()),
      webhookSecretConfigured: Boolean(
        process.env.GITHUB_WEBHOOK_SECRET && process.env.GITHUB_WEBHOOK_SECRET.trim()
      ),
      lastSyncAtIso: this.lastSyncAtIso,
      lastSyncOk: this.lastSyncOk,
      lastSyncMessage: this.lastSyncMessage,
      rateLimitRemaining: this.rateLimitRemaining,
      rateLimitResetIso: this.rateLimitResetIso,
      nextPollAtIso: this.nextPollAtIso,
      isPolling: this.isPolling,
    };
  }

  public setInventoryProvider(provider: () => FullBuildInventory): void {
    this.inventoryProvider = provider;
    this.cachedInventory = null;
    this.cachedInventoryAtMs = 0;
  }

  public getBuildInventory(forceRefresh = false): FullBuildInventory | null {
    if (!this.inventoryProvider) return null;
    const now = Date.now();
    if (!forceRefresh && this.cachedInventory && now - this.cachedInventoryAtMs < 10_000) {
      return this.cachedInventory;
    }
    this.cachedInventory = this.inventoryProvider();
    this.cachedInventoryAtMs = now;
    return this.cachedInventory;
  }

  public getSnapshot() {
    return {
      config: this.config,
      items: this.items,
      summary: summarizeGitHubBuildFeed(this.items),
      status: this.getStatus(),
      bundle: inspectLocalBuildBundle(this.rootDir),
      buildInventory: this.getBuildInventory(false),
      activeWatchers: this.subscribers.size,
      serverTimeIso: new Date().toISOString(),
    };
  }

  private broadcastUpdate(newItems: GitHubBuildFeedItem[] = []): void {
    this.sendRawToAll('feed-update', {
      ...this.getSnapshot(),
      newCount: newItems.length,
    });
  }

  public subscribe(req: express.Request, res: express.Response): void {
    const id = `gh-watch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    this.subscribers.set(id, { id, res });
    res.write(`event: snapshot\ndata: ${JSON.stringify(this.getSnapshot())}\n\n`);
    this.sendRawToAll('subscribers', {
      activeWatchers: this.subscribers.size,
      timestampIso: new Date().toISOString(),
    });

    // If we have never synced with GitHub yet, kick off an automatic initial sync
    if (!this.lastSyncAtIso && this.config.autoSyncEnabled && !this.isPolling) {
      void this.syncFromGitHub('initial-connect');
    }

    req.on('close', () => {
      this.subscribers.delete(id);
      this.sendRawToAll('subscribers', {
        activeWatchers: this.subscribers.size,
        timestampIso: new Date().toISOString(),
      });
    });
  }

  public updateConfig(raw: Partial<GitHubFeedConfig>) {
    if (raw.repoSlug !== undefined) {
      const parsed = parseGitHubRepoSlug(raw.repoSlug);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error };
      }
      raw = { ...raw, repoSlug: parsed.slug };
    }
    const prevRepo = this.config.repoSlug;
    this.config = normalizeGitHubFeedConfig({ ...this.config, ...raw });
    this.saveToDisk();
    this.scheduleNextPoll();

    if (prevRepo !== this.config.repoSlug) {
      this.recordLocalBuildCheckpoint(
        `Switched active GitHub feed target to ${this.config.repoSlug}.`,
        'info',
        true
      );
    } else {
      this.broadcastUpdate();
    }
    return { ok: true, config: this.config, snapshot: this.getSnapshot() };
  }

  private async fetchGitHubEndpoint(pathname: string): Promise<{
    ok: boolean;
    status: number;
    data: unknown;
    error?: string;
    usedPublicFallback?: boolean;
  }> {
    const url = `https://api.github.com${pathname}`;
    const baseHeaders: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'apex-build-auto-feed',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const token = process.env.GITHUB_TOKEN?.trim();
    const hasToken = Boolean(token);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      let response = await fetch(url, {
        headers: hasToken ? { ...baseHeaders, Authorization: `Bearer ${token}` } : baseHeaders,
        signal: controller.signal,
      });

      let usedPublicFallback = false;
      if (response.status === 401 && hasToken) {
        // Retry once without the rejected token so public repositories stay live
        const fallbackResp = await fetch(url, {
          headers: baseHeaders,
          signal: controller.signal,
        });
        if (fallbackResp.ok || fallbackResp.status === 403 || fallbackResp.status === 429) {
          response = fallbackResp;
          usedPublicFallback = true;
        }
      }

      const remaining = response.headers.get('x-ratelimit-remaining');
      const resetEpoch = response.headers.get('x-ratelimit-reset');
      if (remaining !== null && Number.isFinite(Number(remaining))) {
        this.rateLimitRemaining = Number(remaining);
      }
      if (resetEpoch !== null && Number.isFinite(Number(resetEpoch))) {
        this.rateLimitResetIso = new Date(Number(resetEpoch) * 1000).toISOString();
      }
      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          data: null,
          usedPublicFallback,
          error:
            response.status === 401
              ? 'GitHub API rejected GITHUB_TOKEN (HTTP 401). Update it in AI Studio Secrets.'
              : response.status === 403 || response.status === 429
              ? 'GitHub API rate limit reached. Update GITHUB_TOKEN in AI Studio Secrets for higher limits.'
              : response.status === 404
              ? 'Repository not found (or private without a valid GITHUB_TOKEN).'
              : `GitHub API returned HTTP ${response.status}.`,
        };
      }
      const data = await response.json();
      return { ok: true, status: response.status, data, usedPublicFallback };
    } catch (err: any) {
      return {
        ok: false,
        status: 0,
        data: null,
        error:
          err?.name === 'AbortError'
            ? 'GitHub API request timed out.'
            : 'Could not reach api.github.com from server.',
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  public async syncFromGitHub(reason = 'manual') {
    if (this.isPolling) {
      return { ok: true, skipped: true, snapshot: this.getSnapshot() };
    }
    const parsed = parseGitHubRepoSlug(this.config.repoSlug);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error, snapshot: this.getSnapshot() };
    }

    this.isPolling = true;
    this.broadcastUpdate();

    const base = `/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
    const collected: GitHubBuildFeedItem[] = [];
    const errors: string[] = [];
    let usedPublicFallback = false;

    try {
      const tasks: Promise<void>[] = [];

      if (this.config.includeCommits) {
        tasks.push(
          this.fetchGitHubEndpoint(`${base}/commits?per_page=8`).then((res) => {
            if (res.usedPublicFallback) usedPublicFallback = true;
            if (res.ok) collected.push(...mapGitHubCommits(parsed.slug, res.data));
            else if (res.error) errors.push(res.error);
          })
        );
      }
      if (this.config.includeReleases) {
        tasks.push(
          this.fetchGitHubEndpoint(`${base}/releases?per_page=5`).then((res) => {
            if (res.usedPublicFallback) usedPublicFallback = true;
            if (res.ok) collected.push(...mapGitHubReleases(parsed.slug, res.data));
            else if (res.status !== 404 && res.error) errors.push(res.error);
          })
        );
      }
      if (this.config.includeWorkflows) {
        tasks.push(
          this.fetchGitHubEndpoint(`${base}/actions/runs?per_page=6`).then((res) => {
            if (res.usedPublicFallback) usedPublicFallback = true;
            if (res.ok) collected.push(...mapGitHubWorkflowRuns(parsed.slug, res.data));
            else if (res.status !== 403 && res.status !== 404 && res.error) errors.push(res.error);
          })
        );
      }
      if (this.config.includeIssues) {
        tasks.push(
          this.fetchGitHubEndpoint(`${base}/issues?state=all&per_page=6&sort=updated`).then((res) => {
            if (res.usedPublicFallback) usedPublicFallback = true;
            if (res.ok) collected.push(...mapGitHubIssues(parsed.slug, res.data));
            else if (res.error) errors.push(res.error);
          })
        );
      }

      await Promise.all(tasks);

      const prevIds = new Set(this.items.map((i) => i.id));
      const newOnes = collected.filter((i) => !prevIds.has(i.id));
      this.items = mergeAndSortFeedItems(this.items, collected, 120);
      this.lastSyncAtIso = new Date().toISOString();

      if (collected.length > 0) {
        this.lastSyncOk = true;
        if (errors.length > 0) {
          this.lastSyncMessage = `Synced ${collected.length} item(s) from ${parsed.slug} (${errors[0]})`;
        } else if (usedPublicFallback) {
          this.lastSyncMessage = `Synced ${collected.length} public GitHub event(s) from ${parsed.slug} (update GITHUB_TOKEN in AI Studio Secrets for private repos/higher limits).`;
        } else {
          this.lastSyncMessage = `Synced ${collected.length} GitHub event(s) from ${parsed.slug} (${reason}).`;
        }
      } else {
        this.lastSyncOk = false;
        this.lastSyncMessage = errors[0] || `No events returned from ${parsed.slug}.`;
      }

      this.saveToDisk();
      this.broadcastUpdate(newOnes);
      return {
        ok: collected.length > 0,
        newCount: newOnes.length,
        fetchedCount: collected.length,
        error: collected.length === 0 ? this.lastSyncMessage : undefined,
        snapshot: this.getSnapshot(),
      };
    } finally {
      this.isPolling = false;
      this.scheduleNextPoll();
      this.broadcastUpdate();
    }
  }

  public recordLocalBuildCheckpoint(
    customNote = '',
    severity: GitHubFeedSeverity = 'success',
    persistAndBroadcast = true
  ): GitHubBuildFeedItem {
    const bundle = inspectLocalBuildBundle(this.rootDir);
    const title = customNote.trim()
      ? sanitizeFeedText(customNote, 110)
      : bundle.distPresent
      ? `Build Snapshot · ${bundle.packageName} v${bundle.packageVersion}`
      : `Workspace Checkpoint · ${bundle.packageName}`;
    const summary = bundle.distPresent
      ? `${bundle.distFilesCount} file(s), ${formatBytesCompact(bundle.distSizeBytes)} in dist/ · linked with ${this.config.repoSlug}.`
      : `No compiled dist/ bundle detected yet; tracking ${this.config.repoSlug}.`;

    const item: GitHubBuildFeedItem = {
      id: `build-chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: 'build',
      kind: 'build',
      severity,
      repo: `${bundle.packageName}@${bundle.packageVersion}`,
      title,
      summary,
      author: 'Local Build Pipeline',
      refLabel: bundle.distPresent ? `${bundle.distFilesCount} files` : 'dev',
      url: null,
      timestampIso: new Date().toISOString(),
    };
    this.items = mergeAndSortFeedItems(this.items, [item], 120);
    if (persistAndBroadcast) {
      this.saveToDisk();
      this.broadcastUpdate([item]);
    }
    return item;
  }

  public ingestAgencyEvent(params: {
    eventId: string;
    noticeId: string | null;
    summary: string;
    actor: string;
    severity: 'low' | 'elevated' | 'high' | 'critical';
    timestampIso: string;
  }): void {
    if (!this.config.includeAgencyEvents) return;
    const mappedSeverity: GitHubFeedSeverity =
      params.severity === 'critical'
        ? 'error'
        : params.severity === 'high'
        ? 'warning'
        : 'info';
    const item: GitHubBuildFeedItem = {
      id: `agency-bridge-${params.eventId}`,
      source: 'agency',
      kind: 'agency',
      severity: mappedSeverity,
      repo: 'All-Agency Burn Noticer',
      title: params.noticeId ? `Agency Event · ${params.noticeId}` : 'Agency Live Event',
      summary: sanitizeFeedText(params.summary, 180),
      author: sanitizeFeedText(params.actor, 60) || 'Agency Feed',
      refLabel: params.noticeId || 'live',
      url: null,
      timestampIso: params.timestampIso || new Date().toISOString(),
    };
    this.items = mergeAndSortFeedItems(this.items, [item], 120);
    this.saveToDisk();
    this.broadcastUpdate([item]);
  }

  public ingestBuildModuleEvent(params: {
    domainLabel: string;
    title: string;
    summary: string;
    refLabel: string;
    severity: GitHubFeedSeverity;
  }): void {
    if (!this.config.includeModuleEvents) return;
    const item: GitHubBuildFeedItem = {
      id: `mod-bridge-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      source: 'module',
      kind: 'module',
      severity: params.severity,
      repo: sanitizeFeedText(params.domainLabel, 60) || 'Build Module',
      title: sanitizeFeedText(params.title, 110) || 'Build Module Updated',
      summary: sanitizeFeedText(params.summary, 180),
      author: 'Unified Build Bridge',
      refLabel: sanitizeFeedText(params.refLabel, 30) || 'live',
      url: null,
      timestampIso: new Date().toISOString(),
    };
    this.items = mergeAndSortFeedItems(this.items, [item], 120);
    this.saveToDisk();
    this.broadcastUpdate([item]);
  }

  public async integrateAllBuildModules(syncGitHub = true) {
    const inventory = this.getBuildInventory(true);
    const shortHash = inventory ? formatFingerprintShort(inventory.buildFingerprint) : 'unscanned';
    const item: GitHubBuildFeedItem = {
      id: `build-integrate-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: 'module',
      kind: 'module',
      severity: 'success',
      repo: inventory
        ? `${inventory.packageName}@${inventory.packageVersion}`
        : 'Full Build',
      title: inventory
        ? `Integrated All Build Modules · ${inventory.totals.totalSourceFiles} files & ${inventory.totals.apiRoutes} API routes`
        : 'Integrated Full Build Into GitHub Feed',
      summary: inventory
        ? `${inventory.totals.components} components, ${inventory.totals.utils} utils, ${inventory.totals.tests} tests, ${inventory.totals.dataFiles} data files, and ${inventory.totals.routeGroups} API route groups linked with ${this.config.repoSlug} (fp ${shortHash}).`
        : `Linked all workspace modules with ${this.config.repoSlug}.`,
      author: 'Unified Build Bridge',
      refLabel: shortHash,
      url: null,
      timestampIso: new Date().toISOString(),
    };
    this.items = mergeAndSortFeedItems(this.items, [item], 120);
    this.saveToDisk();
    this.broadcastUpdate([item]);

    let syncResult: any = null;
    if (syncGitHub) {
      syncResult = await this.syncFromGitHub('integrate-all');
    }

    return {
      ok: true,
      item,
      inventory,
      syncOk: syncResult ? syncResult.ok : null,
      snapshot: this.getSnapshot(),
    };
  }

  public ingestWebhook(params: {
    rawBody: Buffer | string;
    signatureHeader: string | undefined;
    eventName: string;
    deliveryId?: string;
    payload: unknown;
  }): { ok: boolean; statusCode: number; error?: string; item?: GitHubBuildFeedItem } {
    const secret = process.env.GITHUB_WEBHOOK_SECRET?.trim() || '';
    if (!secret) {
      return {
        ok: false,
        statusCode: 503,
        error: 'Webhook receiver is locked until GITHUB_WEBHOOK_SECRET is configured in server Secrets.',
      };
    }
    if (!verifyGitHubWebhookSignature(params.rawBody, params.signatureHeader, secret)) {
      return {
        ok: false,
        statusCode: 401,
        error: 'Invalid or missing X-Hub-Signature-256 webhook signature.',
      };
    }
    const item = mapGitHubWebhookPayload(params.eventName, params.payload, params.deliveryId);
    if (!item) {
      return { ok: false, statusCode: 400, error: 'Unsupported or empty webhook payload.' };
    }
    this.items = mergeAndSortFeedItems(this.items, [item], 120);
    this.lastSyncAtIso = new Date().toISOString();
    this.lastSyncOk = true;
    this.lastSyncMessage = `Received verified GitHub webhook (${params.eventName}) for ${item.repo}.`;
    this.saveToDisk();
    this.broadcastUpdate([item]);
    return { ok: true, statusCode: 200, item };
  }

  public clearFeed() {
    this.items = [];
    this.saveToDisk();
    this.recordLocalBuildCheckpoint('Combined feed history cleared by user.', 'info', true);
    return { ok: true, snapshot: this.getSnapshot() };
  }
}
