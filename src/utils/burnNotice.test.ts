import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultBurnNoticeState,
  createEmptyBurnNoticeState,
  filterAuditLogs,
  filterBurnNotices,
  issueBurnNotice,
  normalizeBurnNoticeState,
  recordChainAuditVerification,
  summarizeBurnNotices,
  toggleBurnNoticeChecklistItem,
  transitionBurnNotice,
  verifyBurnNoticeChain,
} from './burnNoticeCore';

test('default burn notice state seeds valid hash-chained notices and audit trail', () => {
  const state = createDefaultBurnNoticeState('2026-12-21T20:00:00.000Z');
  assert.equal(state.notices.length, 2);
  assert.ok(state.auditLogAscending.length >= 3);

  const chain = verifyBurnNoticeChain(state.auditLogAscending);
  assert.equal(chain.valid, true);
  assert.equal(chain.brokenAtSeq, null);
});

test('issueBurnNotice validates required fields and builds chained SHA-256 seals', () => {
  const empty = createEmptyBurnNoticeState();

  const missingTarget = issueBurnNotice(empty, {
    target: '   ',
    category: 'compromised-key',
    severity: 'high',
    reason: 'Missing target should fail',
  });
  assert.equal(missingTarget.ok, false);
  assert.equal(missingTarget.nextState.notices.length, 0);

  const missingReason = issueBurnNotice(empty, {
    target: 'NODE-ALPHA-01',
    category: 'rogue-endpoint',
    severity: 'critical',
    reason: '',
  });
  assert.equal(missingReason.ok, false);

  const issued = issueBurnNotice(
    empty,
    {
      target: 'NODE-ALPHA-01',
      category: 'rogue-endpoint',
      severity: 'critical',
      reason: 'Unexpected beacon activity detected.',
      remediation: 'Isolate endpoint and rotate token.',
      ttlHours: 6,
    },
    '2026-12-21T20:00:00.000Z'
  );
  assert.equal(issued.ok, true);
  assert.ok(issued.notice);
  assert.equal(issued.notice.id, 'BN-2026-0001');
  assert.equal(issued.notice.escalated, true);
  assert.equal(issued.notice.sealHash.length, 64);
  assert.equal(issued.nextState.auditLogAscending.length, 1);
  assert.equal(verifyBurnNoticeChain(issued.nextState.auditLogAscending).valid, true);
});

test('lifecycle transitions and checklist toggles update tracker state and audit log', () => {
  let state = createEmptyBurnNoticeState();
  const res = issueBurnNotice(state, {
    target: 'CHANNEL-TX-07',
    category: 'revoked-channel',
    severity: 'elevated',
    reason: 'Channel retired after migration.',
  });
  assert.ok(res.ok && res.notice);
  state = res.nextState;
  const id = res.notice.id;

  const ack = transitionBurnNotice(state, id, 'acknowledge', 'Seen by operator');
  assert.equal(ack.ok, true);
  state = ack.nextState;
  assert.equal(state.notices[0].status, 'acknowledged');
  assert.equal(state.notices[0].acknowledgments, 1);

  const esc = transitionBurnNotice(state, id, 'escalate', 'Delayed cutover');
  assert.equal(esc.ok, true);
  state = esc.nextState;
  assert.equal(state.notices[0].severity, 'high');
  assert.equal(state.notices[0].escalated, true);

  const firstStepId = state.notices[0].checklist[0].id;
  state = toggleBurnNoticeChecklistItem(state, id, firstStepId);
  assert.equal(state.notices[0].checklist[0].done, true);

  const contain = transitionBurnNotice(state, id, 'contain', 'Cutover complete');
  assert.equal(contain.ok, true);
  state = contain.nextState;
  assert.equal(state.notices[0].status, 'contained');
  assert.equal(state.notices[0].escalated, false);

  const verified = recordChainAuditVerification(state);
  assert.equal(verified.audit.valid, true);
  state = verified.nextState;

  const summary = summarizeBurnNotices(state);
  assert.equal(summary.totalNotices, 1);
  assert.equal(summary.activeNotices, 0);
  assert.equal(summary.containedCount, 1);
  assert.equal(summary.totalAcknowledgments, 1);
  assert.equal(verifyBurnNoticeChain(state.auditLogAscending).valid, true);
});

test('verifyBurnNoticeChain detects tampering and sequence gaps', () => {
  const state = createDefaultBurnNoticeState('2026-12-21T20:00:00.000Z');
  const tampered = state.auditLogAscending.map((entry, idx) =>
    idx === 1 ? { ...entry, summary: 'altered log entry' } : entry
  );
  const badHash = verifyBurnNoticeChain(tampered);
  assert.equal(badHash.valid, false);
  assert.equal(badHash.brokenAtSeq, 2);

  const gap = state.auditLogAscending.filter((_, idx) => idx !== 0);
  const badSeq = verifyBurnNoticeChain(gap);
  assert.equal(badSeq.valid, false);
  assert.equal(badSeq.brokenAtSeq, 2);
});

test('filtering and state normalization handle queries and malformed saved input', () => {
  const state = createDefaultBurnNoticeState('2026-12-21T20:00:00.000Z');
  assert.equal(filterBurnNotices(state.notices, 'active', 'all', '').length, 2);
  assert.equal(filterBurnNotices(state.notices, 'all', 'high', '').length, 1);
  assert.equal(filterBurnNotices(state.notices, 'all', 'all', 'webhook').length, 1);
  assert.equal(
    filterAuditLogs([...state.auditLogAscending].reverse(), 'issued', '').length,
    2
  );

  const normalized = normalizeBurnNoticeState(null);
  assert.equal(normalized.notices.length, 2);
  assert.equal(normalizeBurnNoticeState({ issuerName: '  ' }).issuerName, state.issuerName);
});
