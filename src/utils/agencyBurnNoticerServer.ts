import fs from 'fs';
import path from 'path';
import type express from 'express';
import {
  AGENCY_BURN_DEFAULT_OFFICER,
  AGENCY_DESKS,
  activateAndSendAllAgencyNotices,
  bulkUpdateAgencyDeliveryReceipts,
  createDefaultAgencyBurnState,
  createEmptyAgencyBurnState,
  dispatchNoticeToAllAgencies,
  getAgencyDeskMeta,
  issueAgencyBurnNotice,
  normalizeAgencyBurnState,
  recordAgencyChainVerification,
  selectPreferredAgencyState,
  summarizeAgencyBurnNotices,
  transitionAgencyBurnNotice,
  updateAgencyDeliveryReceipt,
  verifyAgencyBurnChain,
  type AgencyBurnDraft,
  type AgencyBurnLiveEvent,
  type AgencyBurnLiveEventType,
  type AgencyBurnSeverity,
  type AgencyBurnState,
  type AgencyBurnTransitionAction,
  type AgencyDeskId,
  type AgencyReceiptStatus,
} from './agencyBurnNoticerCore.ts';

interface AgencySubscriber {
  id: string;
  res: express.Response;
  connectedAtIso: string;
}

export class AgencyBurnNoticerServer {
  private state: AgencyBurnState;
  private subscribers: Map<string, AgencySubscriber> = new Map();
  private recentEvents: AgencyBurnLiveEvent[] = [];
  private readonly persistPath: string;
  private eventSeq = 1;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private eventListener: ((event: AgencyBurnLiveEvent) => void) | null = null;

  public setEventListener(listener: ((event: AgencyBurnLiveEvent) => void) | null): void {
    this.eventListener = listener;
  }

  constructor(vaultDir: string) {
    this.persistPath = path.join(vaultDir, 'agency-burn-noticer.json');
    this.state = this.loadFromDisk();
    this.ensureHeartbeatLoop();
  }

  private loadFromDisk(): AgencyBurnState {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
        return normalizeAgencyBurnState(raw);
      }
    } catch {
      // Fall back to default state if persisted JSON is unreadable
    }
    return createDefaultAgencyBurnState();
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch (err) {
      console.warn('Could not persist agency burn noticer state:', err);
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
    type: AgencyBurnLiveEventType;
    actor: string;
    agencyId: AgencyDeskId | null;
    noticeId: string | null;
    severity: AgencyBurnSeverity;
    summary: string;
    source?: 'server' | 'test-pulse';
  }): AgencyBurnLiveEvent {
    const event: AgencyBurnLiveEvent = {
      eventId: `abn-evt-${Date.now()}-${this.eventSeq++}`,
      type: params.type,
      timestampIso: new Date().toISOString(),
      actor: params.actor || AGENCY_BURN_DEFAULT_OFFICER,
      agencyId: params.agencyId,
      noticeId: params.noticeId,
      severity: params.severity,
      summary: params.summary,
      activeWatchers: this.subscribers.size,
      source: params.source || 'server',
    };
    if (
      params.type !== 'heartbeat' &&
      params.type !== 'subscribers' &&
      params.type !== 'snapshot'
    ) {
      this.recentEvents = [event, ...this.recentEvents].slice(0, 30);
      if (this.eventListener) {
        try {
          this.eventListener(event);
        } catch {
          // Never interrupt primary agency stream if bridge listener throws
        }
      }
    }
    return event;
  }

  private broadcastStateAndEvent(event: AgencyBurnLiveEvent): void {
    this.sendRawToAll('agency-event', {
      event,
      state: this.state,
      summary: summarizeAgencyBurnNotices(this.state),
      chain: verifyAgencyBurnChain(this.state.auditLogAscending),
      activeWatchers: this.subscribers.size,
    });
  }

  public getSnapshot() {
    return {
      state: this.state,
      summary: summarizeAgencyBurnNotices(this.state),
      chain: verifyAgencyBurnChain(this.state.auditLogAscending),
      activeWatchers: this.subscribers.size,
      recentEvents: this.recentEvents,
      serverTimeIso: new Date().toISOString(),
    };
  }

  public subscribe(req: express.Request, res: express.Response): void {
    const id = `abn-watch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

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
      actor: 'Agency Live Relay',
      agencyId: null,
      noticeId: null,
      severity: 'low',
      summary: `Agency live feed connected (${this.subscribers.size} active watcher${
        this.subscribers.size === 1 ? '' : 's'
      }).`,
    });

    res.write(
      `event: snapshot\ndata: ${JSON.stringify({
        ...snapshot,
        event: joinEvent,
      })}\n\n`
    );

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

  public issue(draft: AgencyBurnDraft) {
    const result = issueAgencyBurnNotice(this.state, draft);
    if (!result.ok || !result.notice) return result;
    this.state = result.nextState;
    this.saveToDisk();

    const desk = getAgencyDeskMeta(result.notice.primaryDesk);
    const event = this.buildEvent({
      type: 'notice-issued',
      actor: result.notice.issuer,
      agencyId: result.notice.primaryDesk,
      noticeId: result.notice.id,
      severity: result.notice.severity,
      summary: `Issued ${result.notice.id} [${desk.code}] for "${result.notice.target}" → ${result.notice.recipients.length} desk(s).`,
    });
    this.broadcastStateAndEvent(event);
    return { ...result, event, snapshot: this.getSnapshot() };
  }

  public activateAndSendAll(draftOverrides?: Partial<Omit<AgencyBurnDraft, 'recipientDesks'>>) {
    const result = activateAndSendAllAgencyNotices(this.state, draftOverrides);
    if (!result.ok || !result.notice) return result;
    this.state = result.nextState;
    this.saveToDisk();

    const extra =
      result.dispatchedExistingCount > 0
        ? ` + dispatched ${result.dispatchedExistingCount} open notice(s)`
        : '';
    const event = this.buildEvent({
      type: 'notice-issued',
      actor: result.notice.issuer,
      agencyId: result.notice.primaryDesk,
      noticeId: result.notice.id,
      severity: result.notice.severity,
      summary: `Activated & sent ${result.notice.id} ("${result.notice.target}") to all ${AGENCY_DESKS.length} agencies${extra}.`,
    });
    this.broadcastStateAndEvent(event);
    return { ...result, event, snapshot: this.getSnapshot() };
  }

  public sendNoticeToAllAgencies(noticeId: string, note = '', actor?: string) {
    const result = dispatchNoticeToAllAgencies(this.state, noticeId, note, actor);
    if (!result.ok || !result.notice) return result;
    this.state = result.nextState;
    this.saveToDisk();

    const event = this.buildEvent({
      type: 'notice-transitioned',
      actor: actor?.trim() || this.state.officerName,
      agencyId: result.notice.primaryDesk,
      noticeId: result.notice.id,
      severity: result.notice.severity,
      summary: `Activated & sent ${result.notice.id} to all ${AGENCY_DESKS.length} agencies (${result.addedCount} added, ${result.deliveredCount} delivered).`,
    });
    this.broadcastStateAndEvent(event);
    return { ...result, event, snapshot: this.getSnapshot() };
  }

  public transition(
    noticeId: string,
    action: AgencyBurnTransitionAction,
    note = '',
    actor?: string
  ) {
    const result = transitionAgencyBurnNotice(this.state, noticeId, action, note, actor);
    if (!result.ok || !result.notice) return result;
    this.state = result.nextState;
    this.saveToDisk();

    const event = this.buildEvent({
      type: 'notice-transitioned',
      actor: actor?.trim() || this.state.officerName,
      agencyId: result.notice.primaryDesk,
      noticeId: result.notice.id,
      severity: result.notice.severity,
      summary: `${result.notice.id} → ${result.notice.status.toUpperCase()} (${action})${
        note.trim() ? `: ${note.trim()}` : ''
      }`,
    });
    this.broadcastStateAndEvent(event);
    return { ...result, event, snapshot: this.getSnapshot() };
  }

  public updateReceipt(
    noticeId: string,
    agencyId: AgencyDeskId,
    status: AgencyReceiptStatus,
    note = '',
    actor?: string
  ) {
    const result = updateAgencyDeliveryReceipt(
      this.state,
      noticeId,
      agencyId,
      status,
      note,
      actor
    );
    if (!result.ok || !result.notice) return result;
    this.state = result.nextState;
    this.saveToDisk();

    const desk = getAgencyDeskMeta(agencyId);
    const event = this.buildEvent({
      type: 'receipt-updated',
      actor: actor?.trim() || desk.label,
      agencyId,
      noticeId,
      severity: status === 'blocked' ? 'high' : result.notice.severity,
      summary: `${desk.code} receipt on ${noticeId} marked ${status.toUpperCase()}${
        note.trim() ? `: ${note.trim()}` : ''
      }`,
    });
    this.broadcastStateAndEvent(event);
    return { ...result, event, snapshot: this.getSnapshot() };
  }

  public bulkUpdateReceipts(
    noticeId: string,
    status: AgencyReceiptStatus,
    note = '',
    actor?: string
  ) {
    const result = bulkUpdateAgencyDeliveryReceipts(
      this.state,
      noticeId,
      status,
      note,
      actor
    );
    if (!result.ok || !result.notice) return result;
    if (result.changedCount > 0) {
      this.state = result.nextState;
      this.saveToDisk();
      const event = this.buildEvent({
        type: 'receipt-updated',
        actor: actor?.trim() || this.state.officerName,
        agencyId: result.notice.primaryDesk,
        noticeId,
        severity: status === 'blocked' ? 'high' : result.notice.severity,
        summary: `Bulk marked ${result.changedCount} receipt(s) on ${noticeId} as ${status.toUpperCase()}${
          note.trim() ? `: ${note.trim()}` : ''
        }`,
      });
      this.broadcastStateAndEvent(event);
      return { ...result, event, snapshot: this.getSnapshot() };
    }
    return { ...result, snapshot: this.getSnapshot() };
  }

  public verifyChain() {
    const { nextState, audit } = recordAgencyChainVerification(this.state);
    if (audit.valid) {
      this.state = nextState;
      this.saveToDisk();
    }
    const event = this.buildEvent({
      type: 'chain-verified',
      actor: this.state.officerName,
      agencyId: null,
      noticeId: null,
      severity: audit.valid ? 'low' : 'critical',
      summary: audit.reason,
    });
    this.broadcastStateAndEvent(event);
    return { ok: audit.valid, audit, event, snapshot: this.getSnapshot() };
  }

  public syncClientState(rawState: Partial<AgencyBurnState> | null | undefined) {
    if (!rawState || typeof rawState !== 'object') {
      return { ok: false, error: 'Valid agency burn noticer state object is required.' };
    }
    const incoming = normalizeAgencyBurnState(rawState);
    const { chosen, reason } = selectPreferredAgencyState(incoming, this.state);
    if (reason === 'local-newer') {
      this.state = chosen;
      this.saveToDisk();
    }
    const event = this.buildEvent({
      type: 'ledger-synced',
      actor: this.state.officerName,
      agencyId: null,
      noticeId: null,
      severity: 'low',
      summary:
        reason === 'local-newer'
          ? `Merged newer local agency ledger (${this.state.notices.length} notice(s)).`
          : reason === 'identical'
          ? `Agency ledger already synchronized (${this.state.notices.length} notice(s)).`
          : `Synchronized client with live agency ledger (${this.state.notices.length} notice(s)).`,
    });
    this.broadcastStateAndEvent(event);
    return { ok: true, syncResolution: reason, event, snapshot: this.getSnapshot() };
  }

  public clearLedger(actor?: string) {
    this.state = createEmptyAgencyBurnState();
    if (actor?.trim()) {
      this.state.officerName = actor.trim().slice(0, 80);
    }
    this.saveToDisk();

    const event = this.buildEvent({
      type: 'ledger-cleared',
      actor: this.state.officerName,
      agencyId: null,
      noticeId: null,
      severity: 'elevated',
      summary: 'Cleared all agency burn notices and reset the live audit ledger.',
    });
    this.broadcastStateAndEvent(event);
    return { ok: true, event, snapshot: this.getSnapshot() };
  }

  public sendTestPulse(params?: {
    actor?: string;
    agencyId?: AgencyDeskId | null;
    severity?: AgencyBurnSeverity;
    message?: string;
  }) {
    const severity: AgencyBurnSeverity =
      params?.severity === 'low' ||
      params?.severity === 'elevated' ||
      params?.severity === 'high' ||
      params?.severity === 'critical'
        ? params.severity
        : 'high';
    const message =
      (params?.message || '').trim().slice(0, 200) ||
      `Agency live feed pulse verified across ${this.subscribers.size} active watcher(s).`;
    const event = this.buildEvent({
      type: 'test-pulse',
      actor: params?.actor?.trim() || this.state.officerName,
      agencyId: params?.agencyId || null,
      noticeId: this.state.notices[0]?.id || null,
      severity,
      summary: message,
      source: 'test-pulse',
    });
    this.broadcastStateAndEvent(event);
    return { ok: true, event, activeWatchers: this.subscribers.size };
  }
}
