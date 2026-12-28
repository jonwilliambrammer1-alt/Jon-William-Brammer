import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENCY_DESKS,
  AGENCY_SECTORS,
  FEDERAL_CORE_AGENCY_IDS,
  activateAndSendAllAgencyNotices,
  bulkUpdateAgencyDeliveryReceipts,
  createDefaultAgencyBurnState,
  createEmptyAgencyBurnState,
  dispatchNoticeToAllAgencies,
  filterAgencyAuditLogs,
  filterAgencyBreakdown,
  filterAgencyBurnNotices,
  getAgenciesBySector,
  getAgencyDeskBreakdown,
  getAgencySectorSummary,
  issueAgencyBurnNotice,
  normalizeAgencyBurnState,
  normalizeAgencyLiveEvent,
  normalizeAgencyLivePrefs,
  prependAgencyLiveEvent,
  recordAgencyChainVerification,
  selectPreferredAgencyState,
  shouldTriggerAgencyAlert,
  summarizeAgencyBurnNotices,
  transitionAgencyBurnNotice,
  updateAgencyDeliveryReceipt,
  verifyAgencyBurnChain,
} from './agencyBurnNoticerCore';

test('agency directory includes all 48 agencies and desks across 7 sectors with valid metadata', () => {
  assert.equal(AGENCY_SECTORS.length, 7);
  assert.equal(AGENCY_DESKS.length, 48);
  assert.equal(new Set(AGENCY_DESKS.map((d) => d.id)).size, 48);
  assert.equal(new Set(AGENCY_DESKS.map((d) => d.code)).size, 48);
  assert.equal(getAgenciesBySector('internal').length, 8);
  assert.equal(getAgenciesBySector('intelligence').length, 6);
  assert.equal(getAgenciesBySector('law-enforcement').length, 8);
  assert.equal(getAgenciesBySector('cyber-defense').length, 6);
  assert.equal(getAgenciesBySector('financial-regulatory').length, 8);
  assert.equal(getAgenciesBySector('safety-infra').length, 9);
  assert.equal(getAgenciesBySector('international').length, 3);
  assert.equal(FEDERAL_CORE_AGENCY_IDS.length, 8);
});

test('default agency burn state seeds valid hash-chained notices across multiple sectors', () => {
  const state = createDefaultAgencyBurnState('2026-12-26T20:00:00.000Z');
  assert.equal(state.notices.length, 3);
  assert.ok(state.auditLogAscending.length >= 7);
  assert.equal(verifyAgencyBurnChain(state.auditLogAscending).valid, true);

  const summary = summarizeAgencyBurnNotices(state, Date.parse('2026-12-26T20:00:00.000Z'));
  assert.equal(summary.activeNotices, 3);
  assert.equal(summary.criticalOpen, 1);
  assert.equal(summary.totalReceipts, 14);
  assert.equal(summary.acknowledgedReceipts, 2);

  const sectorSummary = getAgencySectorSummary(state.notices);
  assert.equal(sectorSummary.length, 7);
  assert.ok(sectorSummary.every((s) => s.openNotices >= 1));
});

test('issueAgencyBurnNotice validates input, deduplicates desks, and supports full 48-agency fanout', () => {
  const empty = createEmptyAgencyBurnState();

  assert.equal(
    issueAgencyBurnNotice(empty, {
      target: '   ',
      primaryDesk: 'cyber-defense',
      recipientDesks: ['cyber-defense'],
      category: 'credential-compromise',
      severity: 'high',
      reason: 'Missing target should fail',
    }).ok,
    false
  );

  assert.equal(
    issueAgencyBurnNotice(empty, {
      target: 'GW-KEY-01',
      primaryDesk: 'fbi',
      recipientDesks: ['fbi'],
      category: 'credential-compromise',
      severity: 'high',
      reason: '',
    }).ok,
    false
  );

  const res = issueAgencyBurnNotice(
    empty,
    {
      target: 'API-GATEWAY-KEY-12',
      primaryDesk: 'cisa',
      recipientDesks: AGENCY_DESKS.map((d) => d.id),
      category: 'credential-compromise',
      severity: 'critical',
      reason: 'Exposed staging credential requires all-agency notice.',
      remediation: 'Rotate key and verify downstream relay.',
      ttlHours: 6,
    },
    '2026-12-26T20:00:00.000Z'
  );
  assert.equal(res.ok, true);
  assert.ok(res.notice);
  assert.equal(res.notice.id, 'ABN-2026-0001');
  assert.equal(res.notice.recipients.length, 48);
  assert.equal(res.notice.recipients[0].agencyId, 'cisa');
  assert.equal(res.notice.recipients[0].status, 'delivered');
  assert.equal(res.notice.recipients[1].status, 'queued');
  assert.equal(res.notice.escalated, true);
  assert.equal(res.notice.sealHash.length, 64);
  assert.equal(verifyAgencyBurnChain(res.nextState.auditLogAscending).valid, true);
});

test('receipt updates, bulk updates, and lifecycle transitions advance status and audit log cleanly', () => {
  let state = createEmptyAgencyBurnState();
  const issued = issueAgencyBurnNotice(
    state,
    {
      target: 'RELAY-TOKEN-08',
      primaryDesk: 'internal-ops',
      recipientDesks: ['internal-ops', 'key-custody', 'fbi', 'cisa'],
      category: 'access-revocation',
      severity: 'elevated',
      reason: 'Scheduled revocation across ops, custody, FBI, and CISA.',
    },
    '2026-12-26T20:00:00.000Z'
  );
  assert.ok(issued.ok && issued.notice);
  const id = issued.notice.id;
  state = issued.nextState;

  const dispatched = transitionAgencyBurnNotice(state, id, 'dispatch', 'Sent to queues');
  assert.equal(dispatched.ok, true);
  state = dispatched.nextState;
  assert.equal(state.notices[0].status, 'dispatched');
  assert.equal(
    state.notices[0].recipients.every((r) => r.status === 'delivered'),
    true
  );

  const r1 = updateAgencyDeliveryReceipt(state, id, 'fbi', 'acknowledged', 'Confirmed');
  assert.equal(r1.ok, true);
  state = r1.nextState;
  assert.equal(state.notices[0].acknowledgments, 1);

  const bulkAck = bulkUpdateAgencyDeliveryReceipts(state, id, 'acknowledged', 'All desks synced');
  assert.equal(bulkAck.ok, true);
  assert.equal(bulkAck.changedCount, 3);
  state = bulkAck.nextState;
  assert.equal(state.notices[0].acknowledgments, 4);
  assert.equal(state.notices[0].status, 'acknowledged');

  const noOp = bulkUpdateAgencyDeliveryReceipts(state, id, 'delivered', 'Should skip acked');
  assert.equal(noOp.ok, true);
  assert.equal(noOp.changedCount, 0);

  const contained = transitionAgencyBurnNotice(state, id, 'contain', 'Completed');
  assert.equal(contained.ok, true);
  state = contained.nextState;
  assert.equal(state.notices[0].status, 'contained');

  const verified = recordAgencyChainVerification(state);
  assert.equal(verified.audit.valid, true);
});

test('tamper detection, sector filtering, directory search, and live reconciliation work accurately', () => {
  const base = createDefaultAgencyBurnState('2026-12-26T20:00:00.000Z');

  const tampered = base.auditLogAscending.map((entry, idx) =>
    idx === 0 ? { ...entry, summary: 'tampered' } : entry
  );
  assert.equal(verifyAgencyBurnChain(tampered).valid, false);
  assert.equal(verifyAgencyBurnChain(tampered).brokenAtSeq, 1);

  assert.equal(filterAgencyBurnNotices(base.notices, 'active', 'all', 'all', '').length, 3);
  assert.equal(filterAgencyBurnNotices(base.notices, 'all', 'critical', 'all', '').length, 1);
  assert.equal(filterAgencyBurnNotices(base.notices, 'all', 'all', 'vendor-watch', '').length, 1);
  assert.equal(filterAgencyBurnNotices(base.notices, 'all', 'all', 'fbi', '').length, 1);
  assert.equal(filterAgencyBurnNotices(base.notices, 'all', 'all', 'all', 'NSA').length, 1);
  assert.equal(
    filterAgencyBurnNotices(base.notices, 'all', 'all', 'all', '', 'intelligence').length,
    1
  );
  assert.equal(
    filterAgencyBurnNotices(base.notices, 'all', 'all', 'all', '', 'internal').length,
    2
  );
  assert.equal(
    filterAgencyAuditLogs([...base.auditLogAscending].reverse(), 'issued', '').length,
    3
  );

  const breakdown = getAgencyDeskBreakdown(base.notices);
  assert.equal(breakdown.length, 48);
  const fbi = breakdown.find((b) => b.agencyId === 'fbi');
  assert.equal(fbi?.acknowledgedReceipts, 1);
  assert.equal(filterAgencyBreakdown(breakdown, 'law-enforcement', '').length, 8);
  assert.equal(filterAgencyBreakdown(breakdown, 'all', 'treasury').length, 1);
  assert.equal(filterAgencyBreakdown(breakdown, 'all', '', true).length, 14);

  const normalized = normalizeAgencyBurnState(null);
  assert.equal(normalized.notices.length, 3);

  const newer = issueAgencyBurnNotice(base, {
    target: 'NEW-LOCAL-01',
    primaryDesk: 'sec',
    recipientDesks: ['sec'],
    category: 'compliance-hold',
    severity: 'high',
    reason: 'New local entry',
  }).nextState;
  assert.equal(selectPreferredAgencyState(newer, base).reason, 'local-newer');
  assert.equal(selectPreferredAgencyState(base, newer).reason, 'server-preferred');
  assert.equal(selectPreferredAgencyState(base, base).reason, 'identical');

  assert.equal(shouldTriggerAgencyAlert('heartbeat', 'critical', 'all'), false);
  assert.equal(shouldTriggerAgencyAlert('test-pulse', 'low', 'critical'), true);
  assert.equal(shouldTriggerAgencyAlert('receipt-updated', 'high', 'critical'), false);
  assert.equal(shouldTriggerAgencyAlert('notice-issued', 'critical', 'high'), true);

  const evt = normalizeAgencyLiveEvent({
    eventId: 'abn-1',
    type: 'receipt-updated',
    agencyId: 'cisa',
    noticeId: 'ABN-2026-0003',
    severity: 'high',
    summary: 'Receipt updated',
    activeWatchers: 2,
  });
  assert.ok(evt);
  assert.equal(evt.agencyId, 'cisa');
  assert.equal(prependAgencyLiveEvent(prependAgencyLiveEvent([], evt), evt).length, 1);
  assert.equal(normalizeAgencyLivePrefs(null).soundEnabled, true);
});

test('activateAndSendAllAgencyNotices dispatches to all 48 desks and advances open notices cleanly', () => {
  const base = createDefaultAgencyBurnState('2026-12-26T20:00:00.000Z');
  const res = activateAndSendAllAgencyNotices(
    base,
    {
      target: 'GLOBAL-LOCKDOWN-01',
      severity: 'critical',
      reason: 'All-agency activation test.',
    },
    '2026-12-26T20:05:00.000Z'
  );
  assert.equal(res.ok, true);
  assert.ok(res.notice);
  assert.equal(res.notice.target, 'GLOBAL-LOCKDOWN-01');
  assert.equal(res.notice.status, 'dispatched');
  assert.equal(res.notice.recipients.length, 48);
  assert.equal(
    res.notice.recipients.every((r) => r.status === 'delivered'),
    true
  );
  assert.equal(res.dispatchedExistingCount, 2);
  assert.equal(verifyAgencyBurnChain(res.nextState.auditLogAscending).valid, true);
});

test('dispatchNoticeToAllAgencies expands a partial notice to all 48 agencies as delivered', () => {
  const base = createDefaultAgencyBurnState('2026-12-26T20:00:00.000Z');
  const partialId = base.notices.find((n) => n.recipients.length < 48)?.id;
  assert.ok(partialId);
  const res = dispatchNoticeToAllAgencies(
    base,
    partialId,
    'Expanded to all desks',
    'Commander',
    '2026-12-26T20:10:00.000Z'
  );
  assert.equal(res.ok, true);
  assert.ok(res.notice);
  assert.equal(res.notice.recipients.length, 48);
  assert.equal(res.notice.status, 'dispatched');
  assert.ok(res.addedCount > 0);
  assert.equal(
    res.notice.recipients.some((r) => r.status === 'queued'),
    false
  );
  assert.equal(verifyAgencyBurnChain(res.nextState.auditLogAscending).valid, true);
});

test('transitionAgencyBurnNotice activate restores a closed notice and refreshes expired SLA windows', () => {
  const base = createDefaultAgencyBurnState('2026-12-26T20:00:00.000Z');
  const id = base.notices[0].id;
  const contained = transitionAgencyBurnNotice(
    base,
    id,
    'contain',
    'Temporarily contained',
    'Commander',
    '2026-12-26T20:05:00.000Z'
  );
  assert.equal(contained.ok, true);
  assert.equal(contained.nextState.notices.find((n) => n.id === id)?.status, 'contained');

  const reactivated = transitionAgencyBurnNotice(
    contained.nextState,
    id,
    'activate',
    'Re-opened as active',
    'Commander',
    '2026-12-30T20:05:00.000Z'
  );
  assert.equal(reactivated.ok, true);
  const notice = reactivated.nextState.notices.find((n) => n.id === id);
  assert.ok(notice);
  assert.equal(notice.status, 'dispatched');
  assert.ok(Date.parse(notice.expiresAtIso) > Date.parse('2026-12-30T20:05:00.000Z'));
  assert.equal(
    reactivated.nextState.auditLogAscending[reactivated.nextState.auditLogAscending.length - 1]
      .action,
    'activated'
  );
  assert.equal(verifyAgencyBurnChain(reactivated.nextState.auditLogAscending).valid, true);
});
