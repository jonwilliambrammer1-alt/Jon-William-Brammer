import {
  getCategoryLabel,
  getSeverityLabel,
  getStatusLabel,
  verifyBurnNoticeChain,
  type BurnNoticePersistedState,
  type BurnNoticeRecord,
  type BurnNoticeSeverity,
} from './burnNoticeCore.ts';

export const BURN_NOTICE_LIVE_PREFS_KEY = 'apex_5125684013_burn_notice_live_prefs';
export const BURN_NOTICE_BROADCAST_CHANNEL = 'apex_burn_notice_live_v1';

export type BurnNoticeLiveEventType =
  | 'snapshot'
  | 'notice-issued'
  | 'notice-transitioned'
  | 'checklist-updated'
  | 'chain-verified'
  | 'ledger-synced'
  | 'ledger-cleared'
  | 'test-pulse'
  | 'subscribers'
  | 'heartbeat';

export type BurnNoticeLiveConnectionStatus =
  | 'connecting'
  | 'live'
  | 'paused'
  | 'reconnecting'
  | 'offline';

export interface BurnNoticeLivePreferences {
  soundEnabled: boolean;
  browserNotificationsEnabled: boolean;
  minSeverity: BurnNoticeSeverity | 'all';
  autoConnect: boolean;
}

export const DEFAULT_BURN_NOTICE_LIVE_PREFS: BurnNoticeLivePreferences = {
  soundEnabled: true,
  browserNotificationsEnabled: false,
  minSeverity: 'all',
  autoConnect: true,
};

export interface BurnNoticeLiveEventPayload {
  eventId: string;
  type: BurnNoticeLiveEventType;
  timestampIso: string;
  actor: string;
  summary: string;
  noticeId: string | null;
  severity: BurnNoticeSeverity;
  activeWatchers: number;
  source: 'server' | 'local-tab' | 'test-pulse';
}

export interface BurnNoticeCountdown {
  label: string;
  shortLabel: string;
  remainingMs: number;
  expired: boolean;
  urgent: boolean;
  percentRemaining: number;
}

const SEVERITY_RANK: Record<BurnNoticeSeverity, number> = {
  low: 1,
  elevated: 2,
  high: 3,
  critical: 4,
};

export function normalizeLivePreferences(
  raw?: Partial<BurnNoticeLivePreferences> | null
): BurnNoticeLivePreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BURN_NOTICE_LIVE_PREFS };
  }
  const minSeverity =
    raw.minSeverity === 'all' ||
    raw.minSeverity === 'low' ||
    raw.minSeverity === 'elevated' ||
    raw.minSeverity === 'high' ||
    raw.minSeverity === 'critical'
      ? raw.minSeverity
      : 'all';
  return {
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    browserNotificationsEnabled:
      typeof raw.browserNotificationsEnabled === 'boolean'
        ? raw.browserNotificationsEnabled
        : false,
    minSeverity,
    autoConnect: typeof raw.autoConnect === 'boolean' ? raw.autoConnect : true,
  };
}

export function formatRemainingCountdown(
  expiresAtIso: string,
  issuedAtIso: string,
  nowMs: number = Date.now(),
  isClosed = false
): BurnNoticeCountdown {
  if (isClosed) {
    return {
      label: 'Closed',
      shortLabel: 'Closed',
      remainingMs: 0,
      expired: false,
      urgent: false,
      percentRemaining: 0,
    };
  }

  const expiresMs = Date.parse(expiresAtIso);
  const issuedMs = Date.parse(issuedAtIso);
  if (!Number.isFinite(expiresMs)) {
    return {
      label: 'No deadline',
      shortLabel: '—',
      remainingMs: 0,
      expired: false,
      urgent: false,
      percentRemaining: 100,
    };
  }

  const totalMs =
    Number.isFinite(issuedMs) && expiresMs > issuedMs
      ? expiresMs - issuedMs
      : 3_600_000;
  const remainingMs = expiresMs - nowMs;

  if (remainingMs <= 0) {
    const overdueSec = Math.floor(Math.abs(remainingMs) / 1000);
    const hrs = Math.floor(overdueSec / 3600);
    const mins = Math.floor((overdueSec % 3600) / 60);
    const secs = overdueSec % 60;
    const overdueText =
      hrs > 0
        ? `${hrs}h ${mins.toString().padStart(2, '0')}m`
        : mins > 0
        ? `${mins}m ${secs.toString().padStart(2, '0')}s`
        : `${secs}s`;
    return {
      label: `Overdue by ${overdueText}`,
      shortLabel: `-${overdueText}`,
      remainingMs,
      expired: true,
      urgent: true,
      percentRemaining: 0,
    };
  }

  const totalSec = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSec / 86_400);
  const hrs = Math.floor((totalSec % 86_400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const shortLabel =
    days > 0
      ? `${days}d ${hrs}h ${mins.toString().padStart(2, '0')}m`
      : `${hrs.toString().padStart(2, '0')}h ${mins.toString().padStart(2, '0')}m ${secs
          .toString()
          .padStart(2, '0')}s`;

  const percentRemaining = Math.max(
    0,
    Math.min(100, Math.round((remainingMs / totalMs) * 100))
  );

  return {
    label: `${shortLabel} left`,
    shortLabel,
    remainingMs,
    expired: false,
    urgent: remainingMs <= 3_600_000 || percentRemaining <= 15,
    percentRemaining,
  };
}

export function shouldTriggerLiveAlert(
  eventType: BurnNoticeLiveEventType,
  severity: BurnNoticeSeverity,
  minSeverity: BurnNoticeSeverity | 'all'
): boolean {
  if (
    eventType === 'heartbeat' ||
    eventType === 'snapshot' ||
    eventType === 'subscribers' ||
    eventType === 'chain-verified'
  ) {
    return false;
  }
  if (eventType === 'test-pulse') return true;
  if (minSeverity === 'all') return true;
  return SEVERITY_RANK[severity] >= SEVERITY_RANK[minSeverity];
}

export function buildLiveAlertPayload(
  notice: BurnNoticeRecord,
  eventType: BurnNoticeLiveEventType
): { title: string; body: string; severity: BurnNoticeSeverity } {
  const sevLabel = getSeverityLabel(notice.severity);
  switch (eventType) {
    case 'notice-issued':
      return {
        title: `Live Burn Notice ${notice.id} (${sevLabel})`,
        body: `${notice.target} — ${getCategoryLabel(notice.category)}: ${notice.reason.slice(0, 140)}`,
        severity: notice.severity,
      };
    case 'notice-transitioned':
      return {
        title: `Notice ${notice.id} Updated · ${getStatusLabel(notice.status)}`,
        body: `${notice.target} is now ${getStatusLabel(notice.status)} (${sevLabel} severity).`,
        severity: notice.severity,
      };
    case 'checklist-updated':
      return {
        title: `Checklist Updated · ${notice.id}`,
        body: `${notice.checklist.filter((s) => s.done).length}/${notice.checklist.length} containment steps complete on ${notice.target}.`,
        severity: notice.severity,
      };
    default:
      return {
        title: `Burn Notice Event · ${notice.id}`,
        body: `${notice.target} (${sevLabel})`,
        severity: notice.severity,
      };
  }
}

export function prependLiveFeedEvent(
  existing: ReadonlyArray<BurnNoticeLiveEventPayload>,
  incoming: BurnNoticeLiveEventPayload,
  maxItems = 25
): BurnNoticeLiveEventPayload[] {
  if (existing.some((item) => item.eventId === incoming.eventId)) {
    return [...existing];
  }
  return [incoming, ...existing].slice(0, Math.max(1, maxItems));
}

/**
 * Picks the most complete, valid hash-chained ledger when reconciling a local
 * offline copy with the live server snapshot.
 */
export function selectPreferredBurnNoticeState(
  localState: BurnNoticePersistedState,
  serverState: BurnNoticePersistedState
): {
  chosen: BurnNoticePersistedState;
  reason: 'server-preferred' | 'local-newer' | 'identical';
} {
  const localTip =
    localState.auditLogAscending[localState.auditLogAscending.length - 1]?.entryHash || '';
  const serverTip =
    serverState.auditLogAscending[serverState.auditLogAscending.length - 1]?.entryHash || '';

  if (localTip === serverTip && localState.notices.length === serverState.notices.length) {
    return { chosen: serverState, reason: 'identical' };
  }

  const localValid = verifyBurnNoticeChain(localState.auditLogAscending).valid;
  const serverValid = verifyBurnNoticeChain(serverState.auditLogAscending).valid;

  if (localValid && !serverValid) {
    return { chosen: localState, reason: 'local-newer' };
  }
  if (!localValid && serverValid) {
    return { chosen: serverState, reason: 'server-preferred' };
  }

  if (localState.auditLogAscending.length > serverState.auditLogAscending.length) {
    return { chosen: localState, reason: 'local-newer' };
  }
  if (serverState.auditLogAscending.length > localState.auditLogAscending.length) {
    return { chosen: serverState, reason: 'server-preferred' };
  }

  const localMs = Date.parse(localState.updatedAtIso) || 0;
  const serverMs = Date.parse(serverState.updatedAtIso) || 0;
  if (localMs > serverMs) {
    return { chosen: localState, reason: 'local-newer' };
  }

  return { chosen: serverState, reason: 'server-preferred' };
}

export function getLiveEventTypeLabel(type: BurnNoticeLiveEventType): string {
  switch (type) {
    case 'notice-issued':
      return 'Issued';
    case 'notice-transitioned':
      return 'Updated';
    case 'checklist-updated':
      return 'Checklist';
    case 'chain-verified':
      return 'Audit';
    case 'ledger-synced':
      return 'Synced';
    case 'ledger-cleared':
      return 'Cleared';
    case 'test-pulse':
      return 'Test Pulse';
    case 'subscribers':
      return 'Watchers';
    case 'snapshot':
      return 'Connected';
    case 'heartbeat':
      return 'Heartbeat';
  }
}

export function normalizeLiveEventPayload(raw: unknown): BurnNoticeLiveEventPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const validTypes = new Set<string>([
    'snapshot',
    'notice-issued',
    'notice-transitioned',
    'checklist-updated',
    'chain-verified',
    'ledger-synced',
    'ledger-cleared',
    'test-pulse',
    'subscribers',
    'heartbeat',
  ]);
  const type = typeof obj.type === 'string' && validTypes.has(obj.type)
    ? (obj.type as BurnNoticeLiveEventType)
    : null;
  if (!type) return null;

  const severity =
    obj.severity === 'low' ||
    obj.severity === 'elevated' ||
    obj.severity === 'high' ||
    obj.severity === 'critical'
      ? obj.severity
      : 'elevated';

  const source =
    obj.source === 'server' || obj.source === 'local-tab' || obj.source === 'test-pulse'
      ? obj.source
      : 'server';

  return {
    eventId:
      typeof obj.eventId === 'string' && obj.eventId.trim()
        ? obj.eventId
        : `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    timestampIso:
      typeof obj.timestampIso === 'string' && obj.timestampIso.trim()
        ? obj.timestampIso
        : new Date().toISOString(),
    actor:
      typeof obj.actor === 'string' && obj.actor.trim()
        ? obj.actor.trim()
        : 'Live Relay',
    summary: typeof obj.summary === 'string' ? obj.summary : getLiveEventTypeLabel(type),
    noticeId: typeof obj.noticeId === 'string' && obj.noticeId.trim() ? obj.noticeId : null,
    severity,
    activeWatchers:
      typeof obj.activeWatchers === 'number' && Number.isFinite(obj.activeWatchers)
        ? Math.max(0, Math.round(obj.activeWatchers))
        : 0,
    source,
  };
}
