import fs from 'fs';
import path from 'path';
import type express from 'express';
import {
  BURN_NOTICE_DEFAULT_ISSUER,
  createDefaultBurnNoticeState,
  createEmptyBurnNoticeState,
  issueBurnNotice,
  normalizeBurnNoticeState,
  recordChainAuditVerification,
  summarizeBurnNotices,
  toggleBurnNoticeChecklistItem,
  transitionBurnNotice,
  verifyBurnNoticeChain,
  type BurnNoticeDraft,
  type BurnNoticePersistedState,
  type BurnNoticeSeverity,
  type BurnNoticeTransitionAction,
} from './burnNoticeCore.ts';
import {
  selectPreferredBurnNoticeState,
  type BurnNoticeLiveEventPayload,
  type BurnNoticeLiveEventType,
} from './burnNoticeLiveCore.ts';

interface LiveSubscriber {
  id: string;
  res: express.Response;
  connectedAtIso: string;
}

export class BurnNoticeLiveServer {
  private state: BurnNoticePersistedState;
  private subscribers: Map<string, LiveSubscriber> = new Map();
  private recentEvents: BurnNoticeLiveEventPayload[] = [];
  private readonly persistPath: string;
  private eventSeq = 1;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(vaultDir: string) {
    this.persistPath = path.join(vaultDir, 'burn-notice-live.json');
    this.state = this.loadFromDisk();
    this.ensureHeartbeatLoop();
  }

  private loadFromDisk(): BurnNoticePersistedState {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
        return normalizeBurnNoticeState(raw);
      }
    } catch {
      // Fall back to default state if persisted JSON is unreadable
    }
    return createDefaultBurnNoticeState();
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (err) {
      console.warn('Could not persist live burn notice state:', err);
    }
  }

  private ensureHeartbeatLoop(): void {
    if (this.heartbeatTimer) return;
    this.heartbeatTimer = setInterval(() => {
      if (this.subscribers.size === 0) return;
      this.sendRawToAll('heartbeat', {
        type: 'heartbeat',
        timestampIso: new Date().toISOString(),
        activeWatchers: this.subscribers.size,
      });
    }, 15_000);
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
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

  private buildEvent(params: {
    type: BurnNoticeLiveEventType;
    actor: string;
    summary: string;
    noticeId: string | null;
    severity: BurnNoticeSeverity;
    source?: 'server' | 'test-pulse';
  }): BurnNoticeLiveEventPayload {
    const event: BurnNoticeLiveEventPayload = {
      eventId: `bn-evt-${Date.now()}-${this.eventSeq++}`,
      type: params.type,
      timestampIso: new Date().toISOString(),
      actor: params.actor || BURN_NOTICE_DEFAULT_ISSUER,
      summary: params.summary,
      noticeId: params.noticeId,
      severity: params.severity,
      activeWatchers: this.subscribers.size,
      source: params.source || 'server',
    };
    if (params.type !== 'heartbeat' && params.type !== 'subscribers' && params.type !== 'snapshot') {
      this.recentEvents = [event, ...this.recentEvents].slice(0, 25);
    }
    return event;
  }

  private broadcastStateAndEvent(event: BurnNoticeLiveEventPayload): void {
    this.sendRawToAll('burn-event', {
      event,
      state: this.state,
      summary: summarizeBurnNotices(this.state),
      chain: verifyBurnNoticeChain(this.state.auditLogAscending),
      activeWatchers: this.subscribers.size,
    });
  }

  public getSnapshot() {
    return {
      state: this.state,
      summary: summarizeBurnNotices(this.state),
      chain: verifyBurnNoticeChain(this.state.auditLogAscending),
      activeWatchers: this.subscribers.size,
      recentEvents: this.recentEvents,
      serverTimeIso: new Date().toISOString(),
    };
  }

  public subscribe(req: express.Request, res: express.Response): void {
    const id = `watch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    this.subscribers.set(id, {
      id,
      res,
      connectedAtIso: new Date().toISOString(),
    });

    const snapshot = this.getSnapshot();
    const joinEvent = this.buildEvent({
      type: 'snapshot',
      actor: 'Live Relay',
      summary: `Live Burn Notice stream connected (${this.subscribers.size} active watcher${
        this.subscribers.size === 1 ? '' : 's'
      }).`,
      noticeId: null,
      severity: 'low',
    });

    res.write(
      `event: snapshot\ndata: ${JSON.stringify({
        ...snapshot,
        event: joinEvent,
      })}\n\n`
    );

    // Notify other watchers of updated subscriber count
    this.sendRawToAll('subscribers', {
      activeWatchers: this.subscribers.size,
      timestampIso: new Date().toISOString(),
    });

    req.on('close', () => {
      this.subscribers.delete(id);
      this.sendRawToAll('subscribers', {
        activeWatchers: this.subscribers.size,
        timestampIso: new Date().toISOString(),
      });
    });
  }

  public issue(draft: BurnNoticeDraft) {
    const result = issueBurnNotice(this.state, draft);
    if (!result.ok || !result.notice) {
      return result;
    }
    this.state = result.nextState;
    this.saveToDisk();

    const event = this.buildEvent({
      type: 'notice-issued',
      actor: result.notice.issuer,
      summary: `Issued ${result.notice.id} for "${result.notice.target}" (${result.notice.severity.toUpperCase()}).`,
      noticeId: result.notice.id,
      severity: result.notice.severity,
    });
    this.broadcastStateAndEvent(event);

    return {
      ...result,
      event,
      snapshot: this.getSnapshot(),
    };
  }

  public transition(
    noticeId: string,
    action: BurnNoticeTransitionAction,
    note = '',
    actor?: string
  ) {
    const result = transitionBurnNotice(this.state, noticeId, action, note, actor);
    if (!result.ok || !result.notice) {
      return result;
    }
    this.state = result.nextState;
    this.saveToDisk();

    const event = this.buildEvent({
      type: 'notice-transitioned',
      actor: actor?.trim() || this.state.issuerName,
      summary: `${result.notice.id} → ${result.notice.status.toUpperCase()} (${action})${
        note.trim() ? `: ${note.trim()}` : ''
      }`,
      noticeId: result.notice.id,
      severity: result.notice.severity,
    });
    this.broadcastStateAndEvent(event);

    return {
      ...result,
      event,
      snapshot: this.getSnapshot(),
    };
  }

  public toggleChecklist(noticeId: string, itemId: string, actor?: string) {
    const before = this.state;
    const after = toggleBurnNoticeChecklistItem(before, noticeId, itemId, actor);
    if (after === before) {
      return { ok: false, error: 'Checklist step or burn notice not found.' };
    }
    this.state = after;
    this.saveToDisk();

    const notice = this.state.notices.find((n) => n.id === noticeId);
    const doneCount = notice ? notice.checklist.filter((s) => s.done).length : 0;
    const totalCount = notice ? notice.checklist.length : 0;
    const event = this.buildEvent({
      type: 'checklist-updated',
      actor: actor?.trim() || this.state.issuerName,
      summary: `Checklist on ${noticeId} updated (${doneCount}/${totalCount} complete).`,
      noticeId,
      severity: notice?.severity || 'elevated',
    });
    this.broadcastStateAndEvent(event);

    return {
      ok: true,
      event,
      snapshot: this.getSnapshot(),
    };
  }

  public verifyChain() {
    const { nextState, audit } = recordChainAuditVerification(this.state);
    if (audit.valid) {
      this.state = nextState;
      this.saveToDisk();
    }
    const event = this.buildEvent({
      type: 'chain-verified',
      actor: this.state.issuerName,
      summary: audit.reason,
      noticeId: null,
      severity: audit.valid ? 'low' : 'critical',
    });
    this.broadcastStateAndEvent(event);
    return {
      ok: audit.valid,
      audit,
      event,
      snapshot: this.getSnapshot(),
    };
  }

  public syncClientState(rawState: Partial<BurnNoticePersistedState> | null | undefined) {
    if (!rawState || typeof rawState !== 'object') {
      return { ok: false, error: 'Valid burn notice state object is required.' };
    }
    const incoming = normalizeBurnNoticeState(rawState);
    const { chosen, reason } = selectPreferredBurnNoticeState(incoming, this.state);

    if (reason === 'local-newer') {
      this.state = chosen;
      this.saveToDisk();
    }

    const event = this.buildEvent({
      type: 'ledger-synced',
      actor: this.state.issuerName,
      summary:
        reason === 'local-newer'
          ? `Merged newer local ledger (${this.state.notices.length} notice(s)) to live stream.`
          : reason === 'identical'
          ? `Live ledger already in sync (${this.state.notices.length} notice(s)).`
          : `Client synchronized with authoritative server ledger (${this.state.notices.length} notice(s)).`,
      noticeId: null,
      severity: 'low',
    });
    this.broadcastStateAndEvent(event);

    return {
      ok: true,
      syncResolution: reason,
      event,
      snapshot: this.getSnapshot(),
    };
  }

  public clearLedger(actor?: string) {
    this.state = createEmptyBurnNoticeState();
    if (actor?.trim()) {
      this.state.issuerName = actor.trim().slice(0, 80);
    }
    this.saveToDisk();

    const event = this.buildEvent({
      type: 'ledger-cleared',
      actor: this.state.issuerName,
      summary: 'Cleared all burn notices and reset the live audit ledger.',
      noticeId: null,
      severity: 'elevated',
    });
    this.broadcastStateAndEvent(event);

    return {
      ok: true,
      event,
      snapshot: this.getSnapshot(),
    };
  }

  public sendTestPulse(params?: { actor?: string; severity?: BurnNoticeSeverity; message?: string }) {
    const severity: BurnNoticeSeverity =
      params?.severity === 'low' ||
      params?.severity === 'elevated' ||
      params?.severity === 'high' ||
      params?.severity === 'critical'
        ? params.severity
        : 'high';
    const message =
      (params?.message || '').trim().slice(0, 200) ||
      `Live Burn Notice alert pulse verified across ${this.subscribers.size} active watcher(s).`;

    const event = this.buildEvent({
      type: 'test-pulse',
      actor: params?.actor?.trim() || this.state.issuerName,
      summary: message,
      noticeId: this.state.notices[0]?.id || null,
      severity,
      source: 'test-pulse',
    });
    this.broadcastStateAndEvent(event);

    return {
      ok: true,
      event,
      activeWatchers: this.subscribers.size,
    };
  }
}
