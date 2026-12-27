import { sha256HexSync } from './cryptoMinerCore.ts';

export const BURN_NOTICE_STORAGE_KEY = 'apex_5125684013_burn_notice_state';
export const BURN_NOTICE_GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';
export const BURN_NOTICE_AUTHORITY_LINE = '512-568-4013';
export const BURN_NOTICE_DEFAULT_ISSUER = 'Commander Jon William Brammer';
export const BURN_NOTICE_DEFAULT_EIN = '43-3387304';

export type BurnNoticeCategory =
  | 'compromised-key'
  | 'revoked-channel'
  | 'rogue-endpoint'
  | 'credential-leak'
  | 'deprecated-source'
  | 'policy-violation';

export type BurnNoticeSeverity = 'low' | 'elevated' | 'high' | 'critical';

export type BurnNoticeStatus =
  | 'issued'
  | 'acknowledged'
  | 'contained'
  | 'rescinded'
  | 'archived';

export type BurnNoticeAuditAction =
  | 'issued'
  | 'acknowledged'
  | 'escalated'
  | 'contained'
  | 'rescinded'
  | 'archived'
  | 'checklist-update'
  | 'chain-verified';

export interface BurnNoticeChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface BurnNoticeRecord {
  id: string; // e.g. BN-2026-0001
  sequence: number;
  target: string;
  category: BurnNoticeCategory;
  severity: BurnNoticeSeverity;
  status: BurnNoticeStatus;
  issuer: string;
  authorityLine: string;
  reason: string;
  remediation: string;
  ttlHours: number;
  expiresAtIso: string;
  issuedAtIso: string;
  updatedAtIso: string;
  acknowledgments: number;
  escalated: boolean;
  sealHash: string;
  checklist: BurnNoticeChecklistItem[];
}

export interface BurnNoticeAuditEntry {
  entryId: string;
  seq: number;
  action: BurnNoticeAuditAction;
  noticeId: string | null;
  actor: string;
  summary: string;
  prevHash: string;
  entryHash: string;
  timestampIso: string;
}

export interface BurnNoticePersistedState {
  issuerName: string;
  notices: BurnNoticeRecord[];
  auditLogAscending: BurnNoticeAuditEntry[];
  updatedAtIso: string;
}

export interface BurnNoticeChainAudit {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
  tipHash: string;
}

export interface BurnNoticeDraft {
  target: string;
  category: BurnNoticeCategory;
  severity: BurnNoticeSeverity;
  issuer?: string;
  reason: string;
  remediation?: string;
  ttlHours?: number;
}

export const BURN_NOTICE_CATEGORIES: ReadonlyArray<{
  id: BurnNoticeCategory;
  label: string;
  defaultSteps: string[];
}> = [
  {
    id: 'compromised-key',
    label: 'Compromised Key',
    defaultSteps: [
      'Rotate signing and encryption keys immediately',
      'Revoke active tokens derived from old key epoch',
      'Verify integrity hashes across active endpoints',
    ],
  },
  {
    id: 'revoked-channel',
    label: 'Revoked Channel',
    defaultSteps: [
      'Block inbound and outbound dispatch on channel',
      'Notify authorized operators on verified line',
      'Archive last verified transcript for audit trail',
    ],
  },
  {
    id: 'rogue-endpoint',
    label: 'Rogue Endpoint',
    defaultSteps: [
      'Remove endpoint from allowlist and routing table',
      'Inspect recent tracker beacons for anomalies',
      'Require fresh credential attestation before restore',
    ],
  },
  {
    id: 'credential-leak',
    label: 'Credential Leak',
    defaultSteps: [
      'Invalidate exposed credential and rotate secret',
      'Flush cached session tokens across clients',
      'Audit access logs for unauthorized usage window',
    ],
  },
  {
    id: 'deprecated-source',
    label: 'Deprecated Source',
    defaultSteps: [
      'Cut over downstream consumers to replacement source',
      'Mark legacy feed read-only for transition window',
      'Confirm zero active references prior to archive',
    ],
  },
  {
    id: 'policy-violation',
    label: 'Policy Violation',
    defaultSteps: [
      'Freeze affected directive pending compliance review',
      'Capture incident evidence in audit logger',
      'Document corrective remediation before closure',
    ],
  },
];

export const BURN_NOTICE_SEVERITIES: ReadonlyArray<{
  id: BurnNoticeSeverity;
  label: string;
  defaultTtlHours: number;
}> = [
  { id: 'low', label: 'Low', defaultTtlHours: 168 },
  { id: 'elevated', label: 'Elevated', defaultTtlHours: 72 },
  { id: 'high', label: 'High', defaultTtlHours: 24 },
  { id: 'critical', label: 'Critical', defaultTtlHours: 4 },
];

export function getCategoryLabel(category: BurnNoticeCategory): string {
  return BURN_NOTICE_CATEGORIES.find((c) => c.id === category)?.label || category;
}

export function getSeverityLabel(severity: BurnNoticeSeverity): string {
  return BURN_NOTICE_SEVERITIES.find((s) => s.id === severity)?.label || severity;
}

export function getStatusLabel(status: BurnNoticeStatus): string {
  switch (status) {
    case 'issued':
      return 'Issued';
    case 'acknowledged':
      return 'Acknowledged';
    case 'contained':
      return 'Contained';
    case 'rescinded':
      return 'Rescinded';
    case 'archived':
      return 'Archived';
  }
}

export function isValidCategory(value: unknown): value is BurnNoticeCategory {
  return BURN_NOTICE_CATEGORIES.some((c) => c.id === value);
}

export function isValidSeverity(value: unknown): value is BurnNoticeSeverity {
  return BURN_NOTICE_SEVERITIES.some((s) => s.id === value);
}

export function isValidStatus(value: unknown): value is BurnNoticeStatus {
  return (
    value === 'issued' ||
    value === 'acknowledged' ||
    value === 'contained' ||
    value === 'rescinded' ||
    value === 'archived'
  );
}

export function computeAuditEntryHash(
  entry: Omit<BurnNoticeAuditEntry, 'entryHash'>
): string {
  const canonical = [
    entry.seq,
    entry.entryId,
    entry.action,
    entry.noticeId || 'NONE',
    entry.actor,
    entry.prevHash,
    entry.timestampIso,
    entry.summary,
  ].join('|');
  return sha256HexSync(canonical);
}

export function computeNoticeSealHash(params: {
  id: string;
  target: string;
  category: BurnNoticeCategory;
  severity: BurnNoticeSeverity;
  issuer: string;
  reason: string;
  issuedAtIso: string;
  prevAuditHash: string;
}): string {
  return sha256HexSync(
    [
      params.id,
      params.target,
      params.category,
      params.severity,
      params.issuer,
      BURN_NOTICE_AUTHORITY_LINE,
      params.reason,
      params.issuedAtIso,
      params.prevAuditHash,
    ].join('|')
  );
}

function appendAuditEntry(
  logAscending: ReadonlyArray<BurnNoticeAuditEntry>,
  params: {
    action: BurnNoticeAuditAction;
    noticeId: string | null;
    actor: string;
    summary: string;
    timestampIso?: string;
  }
): { nextLog: BurnNoticeAuditEntry[]; entry: BurnNoticeAuditEntry } {
  const prev = logAscending[logAscending.length - 1];
  const seq = prev ? prev.seq + 1 : 1;
  const prevHash = prev ? prev.entryHash : BURN_NOTICE_GENESIS_HASH;
  const timestampIso = params.timestampIso || new Date().toISOString();
  const partial: Omit<BurnNoticeAuditEntry, 'entryHash'> = {
    entryId: `AUD-${seq.toString().padStart(4, '0')}`,
    seq,
    action: params.action,
    noticeId: params.noticeId,
    actor: params.actor.trim() || BURN_NOTICE_DEFAULT_ISSUER,
    summary: params.summary.trim(),
    prevHash,
    timestampIso,
  };
  const entry: BurnNoticeAuditEntry = {
    ...partial,
    entryHash: computeAuditEntryHash(partial),
  };
  return { nextLog: [...logAscending, entry], entry };
}

export function verifyBurnNoticeChain(
  logAscending: ReadonlyArray<BurnNoticeAuditEntry>
): BurnNoticeChainAudit {
  if (logAscending.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      reason: 'Genesis audit ledger ready (no entries recorded yet).',
      tipHash: BURN_NOTICE_GENESIS_HASH,
    };
  }

  let expectedPrev = BURN_NOTICE_GENESIS_HASH;
  let expectedSeq = 1;

  for (const entry of logAscending) {
    if (entry.seq !== expectedSeq) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSeq: entry.seq,
        reason: `Audit sequence gap detected: expected #${expectedSeq}, found #${entry.seq}.`,
        tipHash: expectedPrev,
      };
    }
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSeq: entry.seq,
        reason: `Chain link mismatch at audit entry #${entry.seq}.`,
        tipHash: expectedPrev,
      };
    }
    const recomputed = computeAuditEntryHash(entry);
    if (entry.entryHash !== recomputed) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSeq: entry.seq,
        reason: `SHA-256 digest mismatch at audit entry #${entry.seq}.`,
        tipHash: expectedPrev,
      };
    }
    expectedPrev = entry.entryHash;
    expectedSeq += 1;
  }

  return {
    valid: true,
    checkedCount: logAscending.length,
    brokenAtSeq: null,
    reason: `All ${logAscending.length} audit log entries passed SHA-256 chain verification.`,
    tipHash: expectedPrev,
  };
}

export function createEmptyBurnNoticeState(): BurnNoticePersistedState {
  return {
    issuerName: BURN_NOTICE_DEFAULT_ISSUER,
    notices: [],
    auditLogAscending: [],
    updatedAtIso: new Date().toISOString(),
  };
}

export function createDefaultBurnNoticeState(
  nowIso: string = new Date().toISOString()
): BurnNoticePersistedState {
  const baseMs = Date.parse(nowIso) || Date.now();
  const sample1Iso = new Date(baseMs - 1000 * 60 * 95).toISOString();
  const sample2Iso = new Date(baseMs - 1000 * 60 * 35).toISOString();

  let state: BurnNoticePersistedState = {
    issuerName: BURN_NOTICE_DEFAULT_ISSUER,
    notices: [],
    auditLogAscending: [],
    updatedAtIso: nowIso,
  };

  const issued1 = issueBurnNotice(
    state,
    {
      target: 'LEGACY-RELAY-EPOCH-04',
      category: 'compromised-key',
      severity: 'high',
      issuer: BURN_NOTICE_DEFAULT_ISSUER,
      reason: 'Scheduled revocation of legacy Epoch-04 relay signing token after key rotation.',
      remediation: 'Use Epoch-05 HKDF-SHA384 credentials bound to 512-568-4013.',
      ttlHours: 24,
    },
    sample1Iso
  );
  if (issued1.ok && issued1.nextState && issued1.notice) {
    state = issued1.nextState;
    const acked = transitionBurnNotice(
      state,
      issued1.notice.id,
      'acknowledge',
      'Rotation confirmed on primary workstation.',
      BURN_NOTICE_DEFAULT_ISSUER,
      new Date(baseMs - 1000 * 60 * 70).toISOString()
    );
    if (acked.ok && acked.nextState) state = acked.nextState;
  }

  const issued2 = issueBurnNotice(
    state,
    {
      target: 'STAGING-WEBHOOK-BETA-09',
      category: 'deprecated-source',
      severity: 'elevated',
      issuer: BURN_NOTICE_DEFAULT_ISSUER,
      reason: 'Deprecated staging callback retired ahead of local audit lock.',
      remediation: 'Route callbacks through verified local ledger endpoint.',
      ttlHours: 72,
    },
    sample2Iso
  );
  if (issued2.ok && issued2.nextState) {
    state = issued2.nextState;
  }

  return state;
}

export function issueBurnNotice(
  state: BurnNoticePersistedState,
  draft: BurnNoticeDraft,
  issuedAtIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: BurnNoticePersistedState;
  notice?: BurnNoticeRecord;
  auditEntry?: BurnNoticeAuditEntry;
} {
  const target = (draft.target || '').trim();
  const reason = (draft.reason || '').trim();
  if (!target) {
    return {
      ok: false,
      error: 'Enter the target key, channel, endpoint, or identifier to revoke.',
      nextState: state,
    };
  }
  if (target.length > 120) {
    return {
      ok: false,
      error: 'Target identifier must be 120 characters or fewer.',
      nextState: state,
    };
  }
  if (!reason) {
    return {
      ok: false,
      error: 'Provide a clear reason for issuing this burn notice.',
      nextState: state,
    };
  }

  const category: BurnNoticeCategory = isValidCategory(draft.category)
    ? draft.category
    : 'policy-violation';
  const severity: BurnNoticeSeverity = isValidSeverity(draft.severity) ? draft.severity : 'high';
  const issuer = (draft.issuer || state.issuerName || BURN_NOTICE_DEFAULT_ISSUER)
    .trim()
    .slice(0, 80);
  const categoryMeta =
    BURN_NOTICE_CATEGORIES.find((c) => c.id === category) || BURN_NOTICE_CATEGORIES[0];
  const severityMeta =
    BURN_NOTICE_SEVERITIES.find((s) => s.id === severity) || BURN_NOTICE_SEVERITIES[2];

  const ttlHours =
    typeof draft.ttlHours === 'number' && Number.isFinite(draft.ttlHours)
      ? Math.max(1, Math.min(720, Math.round(draft.ttlHours)))
      : severityMeta.defaultTtlHours;
  const issuedMs = Date.parse(issuedAtIso) || Date.now();
  const expiresAtIso = new Date(issuedMs + ttlHours * 3_600_000).toISOString();

  const maxSeq = state.notices.reduce((max, n) => Math.max(max, n.sequence), 0);
  const sequence = maxSeq + 1;
  const year = new Date(issuedMs).getUTCFullYear();
  const id = `BN-${year}-${sequence.toString().padStart(4, '0')}`;

  const prevAuditHash =
    state.auditLogAscending[state.auditLogAscending.length - 1]?.entryHash ||
    BURN_NOTICE_GENESIS_HASH;
  const sealHash = computeNoticeSealHash({
    id,
    target,
    category,
    severity,
    issuer,
    reason,
    issuedAtIso,
    prevAuditHash,
  });

  const notice: BurnNoticeRecord = {
    id,
    sequence,
    target,
    category,
    severity,
    status: 'issued',
    issuer,
    authorityLine: BURN_NOTICE_AUTHORITY_LINE,
    reason: reason.slice(0, 600),
    remediation: (draft.remediation || '').trim().slice(0, 600),
    ttlHours,
    expiresAtIso,
    issuedAtIso,
    updatedAtIso: issuedAtIso,
    acknowledgments: 0,
    escalated: severity === 'critical',
    sealHash,
    checklist: categoryMeta.defaultSteps.map((label, idx) => ({
      id: `${id}-STEP-${idx + 1}`,
      label,
      done: false,
    })),
  };

  const { nextLog, entry } = appendAuditEntry(state.auditLogAscending, {
    action: 'issued',
    noticeId: id,
    actor: issuer,
    summary: `Issued ${getSeverityLabel(severity)} burn notice for "${target}" (${getCategoryLabel(category)}).`,
    timestampIso: issuedAtIso,
  });

  return {
    ok: true,
    notice,
    auditEntry: entry,
    nextState: {
      ...state,
      issuerName: issuer,
      notices: [notice, ...state.notices],
      auditLogAscending: nextLog,
      updatedAtIso: issuedAtIso,
    },
  };
}

export type BurnNoticeTransitionAction =
  | 'acknowledge'
  | 'escalate'
  | 'contain'
  | 'rescind'
  | 'archive';

export function transitionBurnNotice(
  state: BurnNoticePersistedState,
  noticeId: string,
  action: BurnNoticeTransitionAction,
  note = '',
  actor?: string,
  timestampIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: BurnNoticePersistedState;
  notice?: BurnNoticeRecord;
} {
  const idx = state.notices.findIndex((n) => n.id === noticeId);
  if (idx === -1) {
    return { ok: false, error: `Burn notice ${noticeId} not found.`, nextState: state };
  }
  const current = state.notices[idx];
  const resolvedActor = (actor || state.issuerName || BURN_NOTICE_DEFAULT_ISSUER).trim();
  const cleanNote = note.trim().slice(0, 240);

  let updated: BurnNoticeRecord = { ...current, updatedAtIso: timestampIso };
  let auditAction: BurnNoticeAuditAction = 'acknowledged';
  let summary = '';

  switch (action) {
    case 'acknowledge':
      updated = {
        ...updated,
        acknowledgments: current.acknowledgments + 1,
        status: current.status === 'issued' ? 'acknowledged' : current.status,
      };
      auditAction = 'acknowledged';
      summary = `Acknowledged ${noticeId} (${updated.acknowledgments} total).${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'escalate':
      updated = {
        ...updated,
        escalated: true,
        severity:
          current.severity === 'low'
            ? 'elevated'
            : current.severity === 'elevated'
            ? 'high'
            : 'critical',
      };
      auditAction = 'escalated';
      summary = `Escalated ${noticeId} to ${getSeverityLabel(updated.severity)}.${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'contain':
      updated = {
        ...updated,
        status: 'contained',
        escalated: false,
      };
      auditAction = 'contained';
      summary = `Marked ${noticeId} ("${current.target}") as contained.${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'rescind':
      updated = {
        ...updated,
        status: 'rescinded',
        escalated: false,
      };
      auditAction = 'rescinded';
      summary = `Rescinded ${noticeId} ("${current.target}").${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'archive':
      updated = {
        ...updated,
        status: 'archived',
        escalated: false,
      };
      auditAction = 'archived';
      summary = `Archived ${noticeId} into closed revocation ledger.${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
  }

  const nextNotices = state.notices.slice();
  nextNotices[idx] = updated;
  const { nextLog } = appendAuditEntry(state.auditLogAscending, {
    action: auditAction,
    noticeId,
    actor: resolvedActor,
    summary,
    timestampIso,
  });

  return {
    ok: true,
    notice: updated,
    nextState: {
      ...state,
      notices: nextNotices,
      auditLogAscending: nextLog,
      updatedAtIso: timestampIso,
    },
  };
}

export function toggleBurnNoticeChecklistItem(
  state: BurnNoticePersistedState,
  noticeId: string,
  itemId: string,
  actor?: string
): BurnNoticePersistedState {
  const idx = state.notices.findIndex((n) => n.id === noticeId);
  if (idx === -1) return state;
  const current = state.notices[idx];
  const step = current.checklist.find((s) => s.id === itemId);
  if (!step) return state;

  const nextChecklist = current.checklist.map((s) =>
    s.id === itemId ? { ...s, done: !s.done } : s
  );
  const nowIso = new Date().toISOString();
  const nextNotices = state.notices.slice();
  nextNotices[idx] = { ...current, checklist: nextChecklist, updatedAtIso: nowIso };

  const { nextLog } = appendAuditEntry(state.auditLogAscending, {
    action: 'checklist-update',
    noticeId,
    actor: (actor || state.issuerName || BURN_NOTICE_DEFAULT_ISSUER).trim(),
    summary: `${!step.done ? 'Completed' : 'Reopened'} step on ${noticeId}: "${step.label}".`,
    timestampIso: nowIso,
  });

  return {
    ...state,
    notices: nextNotices,
    auditLogAscending: nextLog,
    updatedAtIso: nowIso,
  };
}

export function recordChainAuditVerification(
  state: BurnNoticePersistedState
): {
  nextState: BurnNoticePersistedState;
  audit: BurnNoticeChainAudit;
} {
  const audit = verifyBurnNoticeChain(state.auditLogAscending);
  if (!audit.valid) {
    return { nextState: state, audit };
  }
  const nowIso = new Date().toISOString();
  const { nextLog } = appendAuditEntry(state.auditLogAscending, {
    action: 'chain-verified',
    noticeId: null,
    actor: state.issuerName || BURN_NOTICE_DEFAULT_ISSUER,
    summary: `Integrity audit passed across ${audit.checkedCount} existing entry link(s).`,
    timestampIso: nowIso,
  });
  return {
    nextState: {
      ...state,
      auditLogAscending: nextLog,
      updatedAtIso: nowIso,
    },
    audit: verifyBurnNoticeChain(nextLog),
  };
}

export function summarizeBurnNotices(
  state: BurnNoticePersistedState,
  nowMs: number = Date.now()
): {
  totalNotices: number;
  activeNotices: number;
  criticalOpen: number;
  containedCount: number;
  rescindedCount: number;
  archivedCount: number;
  overdueCount: number;
  auditEntriesCount: number;
  totalAcknowledgments: number;
} {
  let activeNotices = 0;
  let criticalOpen = 0;
  let containedCount = 0;
  let rescindedCount = 0;
  let archivedCount = 0;
  let overdueCount = 0;
  let totalAcknowledgments = 0;

  for (const notice of state.notices) {
    totalAcknowledgments += notice.acknowledgments;
    const isClosed =
      notice.status === 'contained' ||
      notice.status === 'rescinded' ||
      notice.status === 'archived';
    if (!isClosed) {
      activeNotices += 1;
      if (notice.severity === 'critical') criticalOpen += 1;
      const expMs = Date.parse(notice.expiresAtIso);
      if (Number.isFinite(expMs) && expMs < nowMs) {
        overdueCount += 1;
      }
    }
    if (notice.status === 'contained') containedCount += 1;
    else if (notice.status === 'rescinded') rescindedCount += 1;
    else if (notice.status === 'archived') archivedCount += 1;
  }

  return {
    totalNotices: state.notices.length,
    activeNotices,
    criticalOpen,
    containedCount,
    rescindedCount,
    archivedCount,
    overdueCount,
    auditEntriesCount: state.auditLogAscending.length,
    totalAcknowledgments,
  };
}

export function filterBurnNotices(
  notices: ReadonlyArray<BurnNoticeRecord>,
  statusFilter: 'all' | 'active' | BurnNoticeStatus,
  severityFilter: 'all' | BurnNoticeSeverity,
  query: string
): BurnNoticeRecord[] {
  const q = query.trim().toLowerCase();
  return notices.filter((n) => {
    if (statusFilter === 'active') {
      if (n.status === 'contained' || n.status === 'rescinded' || n.status === 'archived') {
        return false;
      }
    } else if (statusFilter !== 'all' && n.status !== statusFilter) {
      return false;
    }
    if (severityFilter !== 'all' && n.severity !== severityFilter) {
      return false;
    }
    if (!q) return true;
    return (
      n.id.toLowerCase().includes(q) ||
      n.target.toLowerCase().includes(q) ||
      n.reason.toLowerCase().includes(q) ||
      n.issuer.toLowerCase().includes(q) ||
      n.sealHash.toLowerCase().includes(q) ||
      getCategoryLabel(n.category).toLowerCase().includes(q)
    );
  });
}

export function filterAuditLogs(
  logsDescending: ReadonlyArray<BurnNoticeAuditEntry>,
  actionFilter: 'all' | BurnNoticeAuditAction,
  query: string
): BurnNoticeAuditEntry[] {
  const q = query.trim().toLowerCase();
  return logsDescending.filter((entry) => {
    if (actionFilter !== 'all' && entry.action !== actionFilter) {
      return false;
    }
    if (!q) return true;
    return (
      entry.entryId.toLowerCase().includes(q) ||
      (entry.noticeId || '').toLowerCase().includes(q) ||
      entry.summary.toLowerCase().includes(q) ||
      entry.actor.toLowerCase().includes(q) ||
      entry.entryHash.toLowerCase().includes(q)
    );
  });
}

export function normalizeBurnNoticeState(
  raw?: Partial<BurnNoticePersistedState> | null
): BurnNoticePersistedState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultBurnNoticeState();
  }
  const notices = Array.isArray(raw.notices) ? raw.notices : [];
  const auditLogAscending = Array.isArray(raw.auditLogAscending) ? raw.auditLogAscending : [];
  return {
    issuerName:
      typeof raw.issuerName === 'string' && raw.issuerName.trim()
        ? raw.issuerName.trim().slice(0, 80)
        : BURN_NOTICE_DEFAULT_ISSUER,
    notices,
    auditLogAscending,
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.trim()
        ? raw.updatedAtIso
        : new Date().toISOString(),
  };
}
