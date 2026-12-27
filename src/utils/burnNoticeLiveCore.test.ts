import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultBurnNoticeState,
  issueBurnNotice,
  transitionBurnNotice,
} from './burnNoticeCore';
import {
  buildLiveAlertPayload,
  formatRemainingCountdown,
  normalizeLiveEventPayload,
  normalizeLivePreferences,
  prependLiveFeedEvent,
  selectPreferredBurnNoticeState,
  shouldTriggerLiveAlert,
} from './burnNoticeLiveCore';

test('formatRemainingCountdown calculates active, urgent, overdue, and closed states', () => {
  const issued = '2026-12-22T10:00:00.000Z';
  const expires = '2026-12-22T14:00:00.000Z';

  const active = formatRemainingCountdown(expires, issued, Date.parse('2026-12-22T11:30:00.000Z'));
  assert.equal(active.expired, false);
  assert.equal(active.urgent, false);
  assert.equal(active.label, '02h 30m 00s left');
  assert.ok(active.percentRemaining > 50);

  const urgent = formatRemainingCountdown(expires, issued, Date.parse('2026-12-22T13:45:00.000Z'));
  assert.equal(urgent.expired, false);
  assert.equal(urgent.urgent, true);
  assert.equal(urgent.label, '00h 15m 00s left');

  const overdue = formatRemainingCountdown(expires, issued, Date.parse('2026-12-22T14:12:30.000Z'));
  assert.equal(overdue.expired, true);
  assert.equal(overdue.urgent, true);
  assert.equal(overdue.label, 'Overdue by 12m 30s');
  assert.equal(overdue.percentRemaining, 0);

  const closed = formatRemainingCountdown(expires, issued, Date.parse('2026-12-22T15:00:00.000Z'), true);
  assert.equal(closed.expired, false);
  assert.equal(closed.label, 'Closed');
});

test('shouldTriggerLiveAlert respects event types and severity thresholds', () => {
  assert.equal(shouldTriggerLiveAlert('heartbeat', 'critical', 'all'), false);
  assert.equal(shouldTriggerLiveAlert('snapshot', 'high', 'all'), false);
  assert.equal(shouldTriggerLiveAlert('test-pulse', 'low', 'critical'), true);
  assert.equal(shouldTriggerLiveAlert('notice-issued', 'low', 'all'), true);
  assert.equal(shouldTriggerLiveAlert('notice-issued', 'elevated', 'high'), false);
  assert.equal(shouldTriggerLiveAlert('notice-issued', 'high', 'high'), true);
  assert.equal(shouldTriggerLiveAlert('notice-issued', 'critical', 'high'), true);
});

test('selectPreferredBurnNoticeState picks longer valid chain without losing local entries', () => {
  const base = createDefaultBurnNoticeState('2026-12-22T10:00:00.000Z');
  assert.equal(selectPreferredBurnNoticeState(base, base).reason, 'identical');

  const issued = issueBurnNotice(
    base,
    {
      target: 'LIVE-KEY-99',
      category: 'compromised-key',
      severity: 'critical',
      reason: 'Rotated after live test.',
    },
    '2026-12-22T10:05:00.000Z'
  );
  assert.ok(issued.ok);

  const pickLocal = selectPreferredBurnNoticeState(issued.nextState, base);
  assert.equal(pickLocal.reason, 'local-newer');
  assert.equal(pickLocal.chosen.notices.length, base.notices.length + 1);

  const pickServer = selectPreferredBurnNoticeState(base, issued.nextState);
  assert.equal(pickServer.reason, 'server-preferred');
  assert.equal(pickServer.chosen.notices.length, base.notices.length + 1);
});

test('event normalization, deduplication, and alert payload formatting work cleanly', () => {
  const state = createDefaultBurnNoticeState('2026-12-22T10:00:00.000Z');
  const firstNotice = state.notices[0];
  const alert = buildLiveAlertPayload(firstNotice, 'notice-issued');
  assert.ok(alert.title.includes(firstNotice.id));
  assert.ok(alert.body.includes(firstNotice.target));

  const updated = transitionBurnNotice(state, firstNotice.id, 'contain', 'Done');
  const updatedAlert = buildLiveAlertPayload(updated.notice!, 'notice-transitioned');
  assert.ok(updatedAlert.title.includes('Contained'));

  const evt = normalizeLiveEventPayload({
    eventId: 'evt-1',
    type: 'notice-issued',
    summary: 'Issued BN-2026-0001',
    severity: 'critical',
    noticeId: 'BN-2026-0001',
    activeWatchers: 2,
    source: 'server',
  });
  assert.ok(evt);
  assert.equal(evt.activeWatchers, 2);

  const list1 = prependLiveFeedEvent([], evt, 5);
  const list2 = prependLiveFeedEvent(list1, evt, 5);
  assert.equal(list2.length, 1);

  assert.equal(normalizeLiveEventPayload({ type: 'unknown-type' }), null);
  assert.equal(normalizeLivePreferences(null).soundEnabled, true);
  assert.equal(normalizeLivePreferences({ minSeverity: 'high' }).minSeverity, 'high');
});
