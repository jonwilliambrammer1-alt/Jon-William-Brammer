import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  Bell,
  BellOff,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Flame,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import { formatRemainingCountdown } from '../utils/burnNoticeLiveCore';
import { AgencyDirectoryMatrix } from './AgencyDirectoryMatrix';
import {
  AGENCY_BURN_ACTIVE_KEY,
  AGENCY_BURN_AUTHORITY_LINE,
  AGENCY_BURN_BROADCAST_CHANNEL,
  AGENCY_BURN_CATEGORIES,
  AGENCY_BURN_DEFAULT_EIN,
  AGENCY_BURN_DEFAULT_OFFICER,
  AGENCY_BURN_LIVE_PREFS_KEY,
  AGENCY_BURN_SEVERITIES,
  AGENCY_BURN_STORAGE_KEY,
  AGENCY_DESKS,
  AGENCY_SECTORS,
  DEFAULT_AGENCY_BURN_PREFS,
  FEDERAL_CORE_AGENCY_IDS,
  activateAndSendAllAgencyNotices,
  bulkUpdateAgencyDeliveryReceipts,
  createEmptyAgencyBurnState,
  dispatchNoticeToAllAgencies,
  filterAgencyAuditLogs,
  filterAgencyBurnNotices,
  getAgenciesBySector,
  getAgencyCategoryLabel,
  getAgencyDeskBreakdown,
  getAgencyDeskMeta,
  getAgencyLiveEventLabel,
  getAgencyReceiptStatusLabel,
  getAgencySectorMeta,
  getAgencySectorSummary,
  getAgencySeverityLabel,
  getAgencyStatusLabel,
  issueAgencyBurnNotice,
  normalizeAgencyBurnState,
  normalizeAgencyLiveEvent,
  normalizeAgencyLivePrefs,
  prependAgencyLiveEvent,
  recordAgencyChainVerification,
  shouldTriggerAgencyAlert,
  summarizeAgencyBurnNotices,
  transitionAgencyBurnNotice,
  updateAgencyDeliveryReceipt,
  type AgencyBurnAuditAction,
  type AgencyBurnCategory,
  type AgencyBurnChainAudit,
  type AgencyBurnConnectionStatus,
  type AgencyBurnLiveEvent,
  type AgencyBurnLivePrefs,
  type AgencyBurnSeverity,
  type AgencyBurnState,
  type AgencyBurnStatus,
  type AgencyBurnTransitionAction,
  type AgencyDeskId,
  type AgencyReceiptStatus,
  type AgencySectorId,
} from '../utils/agencyBurnNoticerCore';

type NoticeStatusFilter = 'all' | 'active' | AgencyBurnStatus;
type AuditActionFilter = 'all' | AgencyBurnAuditAction;

const STATUS_FILTERS: ReadonlyArray<{ id: NoticeStatusFilter; label: string }> = [
  { id: 'all', label: 'All Notices' },
  { id: 'active', label: 'Active' },
  { id: 'issued', label: 'Issued' },
  { id: 'dispatched', label: 'Dispatched' },
  { id: 'acknowledged', label: 'Acknowledged' },
  { id: 'contained', label: 'Contained' },
  { id: 'rescinded', label: 'Rescinded' },
  { id: 'archived', label: 'Archived' },
];

const AUDIT_FILTERS: ReadonlyArray<{ id: AuditActionFilter; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'issued', label: 'Issued' },
  { id: 'activated', label: 'Activated' },
  { id: 'dispatched', label: 'Dispatched' },
  { id: 'receipt-updated', label: 'Receipts' },
  { id: 'acknowledged', label: 'Acknowledged' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'contained', label: 'Contained' },
  { id: 'rescinded', label: 'Rescinded' },
  { id: 'archived', label: 'Archived' },
  { id: 'chain-verified', label: 'Audits' },
];

const ROUTING_MODES: ReadonlyArray<'Dual-Sign Relay' | 'Priority Bridge' | 'Desk Queue' | 'Audit Hold'> = [
  'Dual-Sign Relay',
  'Priority Bridge',
  'Desk Queue',
  'Audit Hold',
];

function severityColor(severity: AgencyBurnSeverity): string {
  switch (severity) {
    case 'critical':
      return 'text-rose-400 font-semibold';
    case 'high':
      return 'text-amber-300 font-semibold';
    case 'elevated':
      return 'text-cyan-300';
    case 'low':
      return 'text-slate-300';
  }
}

function statusColor(status: AgencyBurnStatus): string {
  switch (status) {
    case 'issued':
      return 'text-rose-400 font-medium';
    case 'dispatched':
      return 'text-cyan-300 font-medium';
    case 'acknowledged':
      return 'text-amber-300 font-medium';
    case 'contained':
      return 'text-emerald-400 font-medium';
    case 'rescinded':
      return 'text-slate-400 font-medium';
    case 'archived':
      return 'text-slate-500 font-medium';
  }
}

function receiptBadgeClass(status: AgencyReceiptStatus): string {
  switch (status) {
    case 'acknowledged':
      return 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300';
    case 'delivered':
      return 'bg-cyan-950/70 border-cyan-500/40 text-cyan-300';
    case 'blocked':
      return 'bg-rose-950/70 border-rose-500/50 text-rose-300';
    case 'queued':
      return 'bg-slate-900 border-slate-700 text-slate-300';
  }
}

function connectionMeta(status: AgencyBurnConnectionStatus): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (status) {
    case 'live':
      return {
        label: 'Live Feed Connected',
        dotClass: 'bg-emerald-400 animate-pulse',
        textClass: 'text-emerald-300',
      };
    case 'connecting':
      return {
        label: 'Connecting Feed…',
        dotClass: 'bg-cyan-400 animate-pulse',
        textClass: 'text-cyan-300',
      };
    case 'reconnecting':
      return {
        label: 'Reconnecting…',
        dotClass: 'bg-amber-400 animate-pulse',
        textClass: 'text-amber-300',
      };
    case 'paused':
      return {
        label: 'Live Feed Paused',
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-300',
      };
    case 'offline':
      return {
        label: 'Offline Local Mode',
        dotClass: 'bg-rose-400',
        textClass: 'text-rose-300',
      };
  }
}

function feedEventColor(type: AgencyBurnLiveEvent['type']): string {
  switch (type) {
    case 'notice-issued':
      return 'text-rose-400';
    case 'receipt-updated':
      return 'text-emerald-400';
    case 'test-pulse':
      return 'text-amber-300';
    case 'notice-transitioned':
      return 'text-cyan-300';
    case 'chain-verified':
    case 'ledger-synced':
      return 'text-indigo-300';
    case 'ledger-cleared':
      return 'text-rose-300';
    default:
      return 'text-slate-300';
  }
}

function playAlertChime(severity: AgencyBurnSeverity): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = severity === 'critical' ? 920 : severity === 'high' ? 680 : 520;
    osc.type = severity === 'critical' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export const AgencyBurnNoticerHub: React.FC = () => {
  const [state, setState] = useState<AgencyBurnState>(() =>
    normalizeAgencyBurnState(
      loadSavedState<Partial<AgencyBurnState> | null>(AGENCY_BURN_STORAGE_KEY, null)
    )
  );
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);

  // Composer state
  const [target, setTarget] = useState('');
  const [primaryDesk, setPrimaryDesk] = useState<AgencyDeskId>('cyber-defense');
  const [recipientDesks, setRecipientDesks] = useState<AgencyDeskId[]>([
    'cyber-defense',
    'key-custody',
    'legal-compliance',
  ]);
  const [category, setCategory] = useState<AgencyBurnCategory>('credential-compromise');
  const [severity, setSeverity] = useState<AgencyBurnSeverity>('high');
  const [routingMode, setRoutingMode] = useState<
    'Dual-Sign Relay' | 'Priority Bridge' | 'Desk Queue' | 'Audit Hold'
  >('Dual-Sign Relay');
  const [officerInput, setOfficerInput] = useState(
    () => state.officerName || AGENCY_BURN_DEFAULT_OFFICER
  );
  const [ttlHours, setTtlHours] = useState<number>(24);
  const [reason, setReason] = useState('');
  const [remediation, setRemediation] = useState('');

  // Composer recipient filter state
  const [composerSector, setComposerSector] = useState<'all' | AgencySectorId>('all');
  const [composerSearch, setComposerSearch] = useState('');

  // Tracker & Audit filters
  const [statusFilter, setStatusFilter] = useState<NoticeStatusFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | AgencyBurnSeverity>('all');
  const [sectorFilter, setSectorFilter] = useState<'all' | AgencySectorId>('all');
  const [agencyFilter, setAgencyFilter] = useState<'all' | AgencyDeskId>('all');
  const [noticeQuery, setNoticeQuery] = useState('');
  const [receiptQuery, setReceiptQuery] = useState('');
  const [auditFilter, setAuditFilter] = useState<AuditActionFilter>('all');
  const [auditQuery, setAuditQuery] = useState('');

  // Feedback & notes
  const [actionNote, setActionNote] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chainCheck, setChainCheck] = useState<AgencyBurnChainAudit | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearArmed, setConfirmClearArmed] = useState(false);

  // Live SSE feed state
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [connectionStatus, setConnectionStatus] =
    useState<AgencyBurnConnectionStatus>('connecting');
  const [streamPaused, setStreamPaused] = useState(false);
  const [activeWatchers, setActiveWatchers] = useState(1);
  const [lastHeartbeatIso, setLastHeartbeatIso] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<AgencyBurnLiveEvent[]>([]);
  const [activeBanner, setActiveBanner] = useState<AgencyBurnLiveEvent | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPulsing, setIsPulsing] = useState(false);
  const [isActivatingAll, setIsActivatingAll] = useState(false);
  const [isSendingNoticeAll, setIsSendingNoticeAll] = useState(false);
  const [systemActive, setSystemActive] = useState<boolean>(() =>
    loadSavedState<boolean>(AGENCY_BURN_ACTIVE_KEY, true)
  );
  const [livePrefs, setLivePrefs] = useState<AgencyBurnLivePrefs>(() =>
    normalizeAgencyLivePrefs(
      loadSavedState<Partial<AgencyBurnLivePrefs> | null>(
        AGENCY_BURN_LIVE_PREFS_KEY,
        DEFAULT_AGENCY_BURN_PREFS
      )
    )
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  const prefsRef = useRef(livePrefs);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());

  stateRef.current = state;
  prefsRef.current = livePrefs;

  useEffect(() => {
    saveState(AGENCY_BURN_STORAGE_KEY, state);
  }, [state]);

  useEffect(() => {
    saveState(AGENCY_BURN_LIVE_PREFS_KEY, livePrefs);
  }, [livePrefs]);

  useEffect(() => {
    saveState(AGENCY_BURN_ACTIVE_KEY, systemActive);
  }, [systemActive]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const triggerAlertFeedback = (evt: AgencyBurnLiveEvent) => {
    const currentPrefs = prefsRef.current;
    if (!shouldTriggerAgencyAlert(evt.type, evt.severity, currentPrefs.minSeverity)) return;

    setActiveBanner(evt);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setActiveBanner(null), 9000);

    if (currentPrefs.soundEnabled) playAlertChime(evt.severity);

    if (
      currentPrefs.browserNotificationsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      const title = `Agency Burn Noticer · ${evt.severity.toUpperCase()}`;
      try {
        new Notification(title, {
          body: evt.summary,
          icon: '/pwa-192x192.png',
          tag: evt.noticeId || evt.eventId,
        });
      } catch {
        // Ignore browser notification restrictions
      }
    }
  };

  const applyLiveEvent = (
    rawEvent: unknown,
    options?: { skipAlert?: boolean; mirrorToChannel?: boolean }
  ) => {
    const evt = normalizeAgencyLiveEvent(rawEvent);
    if (!evt) return;
    if (seenEventIdsRef.current.has(evt.eventId)) return;
    seenEventIdsRef.current.add(evt.eventId);
    if (seenEventIdsRef.current.size > 200) {
      const first = seenEventIdsRef.current.values().next().value;
      if (first) seenEventIdsRef.current.delete(first);
    }

    if (evt.activeWatchers > 0) setActiveWatchers(evt.activeWatchers);
    if (evt.type !== 'heartbeat' && evt.type !== 'subscribers' && evt.type !== 'snapshot') {
      setLiveEvents((prev) => prependAgencyLiveEvent(prev, evt, 30));
      if (!options?.skipAlert) triggerAlertFeedback(evt);
      if (options?.mirrorToChannel && broadcastRef.current) {
        try {
          broadcastRef.current.postMessage({ kind: 'event', event: evt });
        } catch {
          // ignore
        }
      }
    }
  };

  // Cross-tab BroadcastChannel sync
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel(AGENCY_BURN_BROADCAST_CHANNEL);
    broadcastRef.current = channel;
    channel.onmessage = (msg) => {
      const data = msg.data;
      if (!data || typeof data !== 'object') return;
      if (data.kind === 'state' && data.state) {
        setState(normalizeAgencyBurnState(data.state));
      }
      if (data.kind === 'event' && data.event) {
        applyLiveEvent({ ...data.event, source: 'local-tab' });
      }
    };
    return () => {
      channel.close();
      broadcastRef.current = null;
    };
  }, []);

  // SSE Live Feed subscription
  useEffect(() => {
    if (streamPaused) {
      setConnectionStatus('paused');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionStatus('offline');
      return;
    }
    if (typeof window === 'undefined' || !('EventSource' in window)) {
      setConnectionStatus('offline');
      return;
    }

    let closed = false;
    setConnectionStatus('connecting');
    const es = new EventSource('/api/agency-burn/stream');

    es.addEventListener('snapshot', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setConnectionStatus('live');
        if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
        if (data.serverTimeIso) setLastHeartbeatIso(data.serverTimeIso);
        if (data.state) setState(normalizeAgencyBurnState(data.state));
        if (data.chain) setChainCheck(data.chain);
        if (Array.isArray(data.recentEvents)) {
          setLiveEvents((prev) => {
            let next = prev;
            for (let i = data.recentEvents.length - 1; i >= 0; i -= 1) {
              const norm = normalizeAgencyLiveEvent(data.recentEvents[i]);
              if (norm) {
                seenEventIdsRef.current.add(norm.eventId);
                next = prependAgencyLiveEvent(next, norm, 30);
              }
            }
            return next;
          });
        }
      } catch {
        // ignore malformed frame
      }
    });

    es.addEventListener('agency-event', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setConnectionStatus('live');
        if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
        if (data.state) setState(normalizeAgencyBurnState(data.state));
        if (data.chain) setChainCheck(data.chain);
        if (data.event) {
          setLastHeartbeatIso(data.event.timestampIso || new Date().toISOString());
          applyLiveEvent(data.event);
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('subscribers', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
      } catch {
        // ignore
      }
    });

    es.addEventListener('heartbeat', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setConnectionStatus('live');
        if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
        if (data.timestampIso) setLastHeartbeatIso(data.timestampIso);
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      if (closed) return;
      setConnectionStatus(
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'reconnecting'
      );
    };

    const handleOnline = () => {
      if (!closed && !streamPaused) setConnectionStatus('reconnecting');
    };
    const handleOffline = () => {
      if (!closed) setConnectionStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      closed = true;
      es.close();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [streamPaused]);

  const summary = useMemo(() => summarizeAgencyBurnNotices(state, nowMs), [state, nowMs]);
  const deskBreakdown = useMemo(() => getAgencyDeskBreakdown(state.notices), [state.notices]);
  const sectorSummary = useMemo(() => getAgencySectorSummary(state.notices), [state.notices]);
  const filteredNotices = useMemo(
    () =>
      filterAgencyBurnNotices(
        state.notices,
        statusFilter,
        severityFilter,
        agencyFilter,
        noticeQuery,
        sectorFilter
      ),
    [state.notices, statusFilter, severityFilter, agencyFilter, noticeQuery, sectorFilter]
  );
  const composerAgencies = useMemo(() => {
    const q = composerSearch.trim().toLowerCase();
    return getAgenciesBySector(composerSector).filter((d) => {
      if (!q) return true;
      return (
        d.code.toLowerCase().includes(q) ||
        d.label.toLowerCase().includes(q) ||
        d.channel.toLowerCase().includes(q)
      );
    });
  }, [composerSector, composerSearch]);
  const selectedNotice = useMemo(() => {
    if (selectedNoticeId) {
      const exact = state.notices.find((n) => n.id === selectedNoticeId);
      if (exact) return exact;
    }
    return filteredNotices[0] || state.notices[0] || null;
  }, [filteredNotices, selectedNoticeId, state.notices]);

  const auditDesc = useMemo(
    () => [...state.auditLogAscending].reverse(),
    [state.auditLogAscending]
  );
  const filteredAudit = useMemo(
    () => filterAgencyAuditLogs(auditDesc, auditFilter, auditQuery),
    [auditDesc, auditFilter, auditQuery]
  );

  const toggleRecipientDesk = (deskId: AgencyDeskId) => {
    if (deskId === primaryDesk) return;
    setRecipientDesks((prev) =>
      prev.includes(deskId) ? prev.filter((id) => id !== deskId) : [...prev, deskId]
    );
  };

  const handlePrimaryDeskChange = (next: AgencyDeskId) => {
    setPrimaryDesk(next);
    setRecipientDesks((prev) => (prev.includes(next) ? prev : [next, ...prev]));
  };

  const handleSeverityChange = (next: AgencyBurnSeverity) => {
    setSeverity(next);
    const meta = AGENCY_BURN_SEVERITIES.find((s) => s.id === next);
    if (meta) setTtlHours(meta.defaultTtlHours);
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      setStatusMsg('System notifications are unavailable here; in-app alerts and chimes stay active.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      setLivePrefs((prev) => ({ ...prev, browserNotificationsEnabled: result === 'granted' }));
      setStatusMsg(
        result === 'granted'
          ? 'Device alerts enabled for incoming Agency Burn Notices.'
          : 'Browser notification permission was not granted.'
      );
    } catch {
      setStatusMsg('Could not request notification permission in this browser context.');
    }
  };

  const handleSyncLedger = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/agency-burn/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: stateRef.current }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not sync with live agency server.');
        return;
      }
      if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
      if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
      if (data.event) applyLiveEvent(data.event, { skipAlert: true });
      setStatusMsg(
        data.syncResolution === 'local-newer'
          ? 'Merged newer local agency ledger to the live feed.'
          : data.syncResolution === 'identical'
          ? 'Local and live agency ledgers are already in sync.'
          : 'Updated local view from the live agency ledger.'
      );
    } catch {
      setErrorMsg('Live server unreachable; local ledger remains safely stored.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSendPulse = async () => {
    if (isPulsing) return;
    setIsPulsing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/agency-burn/pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actor: officerInput.trim() || state.officerName,
          agencyId: agencyFilter === 'all' ? primaryDesk : agencyFilter,
          severity: 'high',
          message: `Agency live feed pulse confirmed by ${officerInput.trim() || state.officerName}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not send live feed pulse.');
        return;
      }
      if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
      setStatusMsg(`Sent live pulse to ${data.activeWatchers || 1} connected watcher(s).`);
    } catch {
      setErrorMsg('Offline: could not broadcast live pulse to server.');
    } finally {
      setIsPulsing(false);
    }
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const payload = {
      target,
      primaryDesk,
      recipientDesks,
      category,
      severity,
      routingMode,
      issuer: officerInput,
      reason,
      remediation,
      ttlHours,
    };

    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/issue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Could not issue agency burn notice.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
        setSelectedNoticeId(data.notice.id);
        setTarget('');
        setReason('');
        setRemediation('');
        setStatusMsg(
          `Issued ${data.notice.id} to ${data.notice.recipients.length} desk(s) (seal ${data.notice.sealHash.slice(0, 12)}…).`
        );
        return;
      }
    } catch {
      // Fallback to local issuance
    }

    const result = issueAgencyBurnNotice(state, payload);
    if (!result.ok || !result.notice) {
      setErrorMsg(result.error || 'Could not issue agency burn notice.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setSelectedNoticeId(result.notice.id);
    setTarget('');
    setReason('');
    setRemediation('');
    setChainCheck(null);
    setStatusMsg(`Issued ${result.notice.id} locally (offline fallback).`);
  };

  const handleToggleSystemActive = () => {
    setSystemActive((prev) => {
      const next = !prev;
      if (next) {
        setStreamPaused(false);
        setStatusMsg('All-Agency Burn Noticer is ACTIVE.');
      } else {
        setStatusMsg('All-Agency Burn Noticer set to Standby.');
      }
      setErrorMsg(null);
      return next;
    });
  };

  const handleActivateAndSendAll = async (useComposerFields: boolean) => {
    if (isActivatingAll) return;
    setIsActivatingAll(true);
    setSystemActive(true);
    setErrorMsg(null);
    const allIds = AGENCY_DESKS.map((d) => d.id);
    setRecipientDesks(allIds);

    const payload = useComposerFields
      ? {
          target: target.trim() || undefined,
          primaryDesk,
          category,
          severity,
          routingMode,
          issuer: officerInput.trim() || state.officerName,
          reason: reason.trim() || undefined,
          remediation: remediation.trim() || undefined,
          ttlHours,
        }
      : {
          primaryDesk,
          issuer: officerInput.trim() || state.officerName,
          severity: 'critical' as AgencyBurnSeverity,
          routingMode: 'Priority Bridge' as const,
        };

    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/activate-send-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Could not activate and send to all agencies.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
        setSelectedNoticeId(data.notice.id);
        if (useComposerFields) {
          setTarget('');
          setReason('');
          setRemediation('');
        }
        const extra =
          data.dispatchedExistingCount > 0
            ? ` and dispatched ${data.dispatchedExistingCount} other open notice(s)`
            : '';
        setStatusMsg(
          `Activated & sent ${data.notice.id} locally to all ${AGENCY_DESKS.length} agencies${extra}.`
        );
        return;
      }
    } catch {
      // Fallback to local activation
    } finally {
      setIsActivatingAll(false);
    }

    const result = activateAndSendAllAgencyNotices(state, payload);
    if (!result.ok || !result.notice) {
      setErrorMsg(result.error || 'Could not activate and send to all agencies.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setSelectedNoticeId(result.notice.id);
    if (useComposerFields) {
      setTarget('');
      setReason('');
      setRemediation('');
    }
    setChainCheck(null);
    const extra =
      result.dispatchedExistingCount > 0
        ? ` and dispatched ${result.dispatchedExistingCount} other open notice(s)`
        : '';
    setStatusMsg(
      `Activated & sent ${result.notice.id} locally to all ${AGENCY_DESKS.length} agencies${extra} (offline fallback).`
    );
  };

  const handleSendNoticeToAll = async (noticeId: string) => {
    if (isSendingNoticeAll) return;
    setIsSendingNoticeAll(true);
    setErrorMsg(null);
    const actor = officerInput.trim() || state.officerName;

    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/send-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noticeId, note: actionNote, actor }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Could not send notice to all agencies.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
        setActionNote('');
        setStatusMsg(
          `Activated & sent ${noticeId} locally to all ${AGENCY_DESKS.length} agencies (${data.addedCount} added, ${data.deliveredCount} delivered).`
        );
        return;
      }
    } catch {
      // Fallback locally
    } finally {
      setIsSendingNoticeAll(false);
    }

    const result = dispatchNoticeToAllAgencies(state, noticeId, actionNote, actor);
    if (!result.ok || !result.notice) {
      setErrorMsg(result.error || 'Could not send notice to all agencies.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setActionNote('');
    setChainCheck(null);
    setStatusMsg(
      `Activated & sent ${noticeId} locally to all ${AGENCY_DESKS.length} agencies (${result.addedCount} added, ${result.deliveredCount} delivered, offline fallback).`
    );
  };

  const handleTransition = async (noticeId: string, action: AgencyBurnTransitionAction) => {
    setErrorMsg(null);
    const actor = officerInput.trim() || state.officerName;
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/transition', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noticeId, action, note: actionNote, actor }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Status update failed.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
        setActionNote('');
        setStatusMsg(`Updated ${noticeId} to ${getAgencyStatusLabel(data.notice.status)}.`);
        return;
      }
    } catch {
      // Fallback locally
    }

    const result = transitionAgencyBurnNotice(state, noticeId, action, actionNote, actor);
    if (!result.ok || !result.notice) {
      setErrorMsg(result.error || 'Status update failed.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setActionNote('');
    setChainCheck(null);
    setStatusMsg(`Updated ${noticeId} to ${getAgencyStatusLabel(result.notice.status)} locally.`);
  };

  const handleReceiptStatus = async (
    noticeId: string,
    agencyId: AgencyDeskId,
    nextStatus: AgencyReceiptStatus
  ) => {
    setErrorMsg(null);
    const actor = officerInput.trim() || getAgencyDeskMeta(agencyId).label;
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noticeId, agencyId, status: nextStatus, note: receiptNote, actor }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Could not update desk receipt.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
        setReceiptNote('');
        setStatusMsg(
          `Updated ${getAgencyDeskMeta(agencyId).code} receipt on ${noticeId} to ${getAgencyReceiptStatusLabel(nextStatus)}.`
        );
        return;
      }
    } catch {
      // Fallback locally
    }

    const result = updateAgencyDeliveryReceipt(
      state,
      noticeId,
      agencyId,
      nextStatus,
      receiptNote,
      actor
    );
    if (!result.ok) {
      setErrorMsg(result.error || 'Could not update desk receipt.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setReceiptNote('');
    setChainCheck(null);
    setStatusMsg(
      `Updated ${getAgencyDeskMeta(agencyId).code} receipt locally to ${getAgencyReceiptStatusLabel(nextStatus)}.`
    );
  };

  const handleBulkReceiptStatus = async (
    noticeId: string,
    nextStatus: AgencyReceiptStatus
  ) => {
    setErrorMsg(null);
    const actor = officerInput.trim() || state.officerName;
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/receipts-bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noticeId, status: nextStatus, note: receiptNote, actor }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setErrorMsg(data.error || 'Bulk receipt update failed.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyLiveEvent(data.event, { mirrorToChannel: true });
        setReceiptNote('');
        setStatusMsg(
          data.changedCount > 0
            ? `Bulk updated ${data.changedCount} receipt(s) on ${noticeId} to ${getAgencyReceiptStatusLabel(nextStatus)}.`
            : `All applicable receipts on ${noticeId} are already ${getAgencyReceiptStatusLabel(nextStatus).toLowerCase()}.`
        );
        return;
      }
    } catch {
      // Fallback locally
    }

    const result = bulkUpdateAgencyDeliveryReceipts(
      state,
      noticeId,
      nextStatus,
      receiptNote,
      actor
    );
    if (!result.ok) {
      setErrorMsg(result.error || 'Bulk receipt update failed.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setReceiptNote('');
    setChainCheck(null);
    setStatusMsg(
      result.changedCount > 0
        ? `Bulk updated ${result.changedCount} receipt(s) locally to ${getAgencyReceiptStatusLabel(nextStatus)}.`
        : `All applicable receipts are already ${getAgencyReceiptStatusLabel(nextStatus).toLowerCase()}.`
    );
  };

  const handleVerifyChain = async () => {
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/verify', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.audit) {
          setChainCheck(data.audit);
          if (data.snapshot?.state) setState(normalizeAgencyBurnState(data.snapshot.state));
          if (data.event) applyLiveEvent(data.event, { skipAlert: true });
          if (data.audit.valid) {
            setStatusMsg(data.audit.reason);
            setErrorMsg(null);
          } else {
            setErrorMsg(data.audit.reason);
          }
          return;
        }
      }
    } catch {
      // Fallback locally
    }

    const { nextState, audit } = recordAgencyChainVerification(state);
    setChainCheck(audit);
    if (audit.valid) {
      setState(nextState);
      setStatusMsg(audit.reason);
      setErrorMsg(null);
    } else {
      setErrorMsg(audit.reason);
    }
  };

  const handleCopySummary = (noticeId: string) => {
    const notice = state.notices.find((n) => n.id === noticeId);
    if (!notice) return;
    const desk = getAgencyDeskMeta(notice.primaryDesk);
    const text = [
      `AGENCY BURN NOTICE ${notice.id}`,
      `Target: ${notice.target}`,
      `Primary Desk: ${desk.label} (${desk.code}) | Routing: ${notice.routingMode}`,
      `Category: ${getAgencyCategoryLabel(notice.category)} | Severity: ${getAgencySeverityLabel(notice.severity)} | Status: ${getAgencyStatusLabel(notice.status)}`,
      `Officer: ${notice.issuer} (Line ${notice.authorityLine} · EIN ${AGENCY_BURN_DEFAULT_EIN})`,
      `Recipients: ${notice.recipients.map((r) => `${r.agencyCode}:${r.status}`).join(', ')}`,
      `Reason: ${notice.reason}`,
      notice.remediation ? `Remediation: ${notice.remediation}` : '',
      `SHA-256 Seal: ${notice.sealHash}`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(noticeId);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedId(null), 2000);
    setStatusMsg(`Copied dispatch summary for ${noticeId}.`);
  };

  const handleExportJson = () => {
    const bundle = {
      exportedAtIso: new Date().toISOString(),
      registryType: 'Internal Agency Burn Noticer, Tracker & Live Feed',
      authorityLine: AGENCY_BURN_AUTHORITY_LINE,
      ein: AGENCY_BURN_DEFAULT_EIN,
      state,
      summary,
      deskBreakdown,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agency-burn-noticer-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${state.notices.length} agency notice(s) and ${state.auditLogAscending.length} audit entry(ies).`);
  };

  const handleClearLedger = async () => {
    if (!confirmClearArmed) {
      setConfirmClearArmed(true);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => setConfirmClearArmed(false), 5000);
      return;
    }
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/agency-burn/clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actor: officerInput.trim() || state.officerName }),
        });
        const data = await res.json();
        if (res.ok && data.ok && data.snapshot?.state) {
          setState(normalizeAgencyBurnState(data.snapshot.state));
          if (data.event) applyLiveEvent(data.event, { skipAlert: true });
          setSelectedNoticeId(null);
          setChainCheck(null);
          setConfirmClearArmed(false);
          setErrorMsg(null);
          setStatusMsg('Cleared all agency burn notices and reset the live ledger.');
          return;
        }
      }
    } catch {
      // Fallback locally
    }

    setState(createEmptyAgencyBurnState());
    setSelectedNoticeId(null);
    setChainCheck(null);
    setConfirmClearArmed(false);
    setErrorMsg(null);
    setStatusMsg('Cleared all local agency burn notices.');
  };

  const conn = connectionMeta(connectionStatus);

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* Header & KPI Strip */}
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-400">
              <span className="text-slate-300">Line {AGENCY_BURN_AUTHORITY_LINE}</span>
              <span aria-hidden="true">·</span>
              <span>EIN {AGENCY_BURN_DEFAULT_EIN}</span>
              <span aria-hidden="true">·</span>
              <span>{AGENCY_DESKS.length} Agencies &amp; Desks</span>
              <span aria-hidden="true">·</span>
              <span>{AGENCY_SECTORS.length} Sectors</span>
              <span aria-hidden="true">·</span>
              <span>Local Registry &amp; Live SSE</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 text-balance">
              <Building2 className="w-6 h-6 text-rose-400 shrink-0" />
              <span>All-Agency Burn Noticer, Directory &amp; Live Tracker</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              Track {AGENCY_DESKS.length} agencies and internal desks across {AGENCY_SECTORS.length}{' '}
              sectors with multi-agency burn notices, bulk and per-agency delivery receipts, live
              SLA countdowns, SHA-256 hash-chained audit logs, and a real-time SSE event feed. This
              directory stays local to your workspace and does not transmit external government or
              agency orders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              aria-pressed={systemActive}
              onClick={handleToggleSystemActive}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                systemActive
                  ? 'bg-emerald-950/80 hover:bg-emerald-900/80 border-emerald-500/70 text-emerald-300'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  systemActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>{systemActive ? 'Active' : 'Activate'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleActivateAndSendAll(false)}
              disabled={isActivatingAll}
              className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isActivatingAll
                  ? 'Activating & Sending…'
                  : `Activate & Send All (${AGENCY_DESKS.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleVerifyChain}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Verify Chain</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-300" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleClearLedger}
              className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                confirmClearArmed
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmClearArmed ? 'Confirm Clear' : 'Clear Ledger'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Active Agency Notices</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">
              {summary.activeNotices}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.totalNotices} total · {summary.containedCount} contained
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Critical Open</div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                summary.criticalOpen > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {summary.criticalOpen}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.overdueCount} overdue · {summary.blockedReceipts} blocked
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Desk Receipt Ack Rate</div>
            <div className="text-lg font-bold font-mono tabular-nums text-cyan-300">
              {summary.ackRatePercent}%
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.acknowledgedReceipts}/{summary.totalReceipts} ack · {summary.pendingReceipts} pending
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Chain Integrity</div>
            <div
              className={`text-lg font-bold tabular-nums ${
                chainCheck?.valid === false ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {chainCheck === null
                ? 'Ready to Audit'
                : chainCheck.valid
                ? 'Verified Valid'
                : 'Chain Broken'}
            </div>
            <div className="text-xs text-slate-500 font-mono truncate">
              {chainCheck ? `${chainCheck.tipHash.slice(0, 14)}…` : `${summary.auditEntriesCount} logged events`}
            </div>
          </div>
        </div>

        {(statusMsg || errorMsg) && (
          <div className="space-y-2 pt-1">
            {statusMsg && (
              <div
                role="status"
                className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live Agency Feed Panel */}
      <section
        aria-labelledby="agency-live-feed-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${conn.textClass}`}>
                <span className={`w-2 h-2 rounded-full ${conn.dotClass}`} aria-hidden="true" />
                {conn.label}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300 tabular-nums">
                {activeWatchers} watcher{activeWatchers === 1 ? '' : 's'}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 tabular-nums">{new Date(nowMs).toLocaleTimeString()}</span>
              {lastHeartbeatIso && (
                <>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-500 tabular-nums">
                    Heartbeat {new Date(lastHeartbeatIso).toLocaleTimeString()}
                  </span>
                </>
              )}
            </div>
            <h3
              id="agency-live-feed-heading"
              className="text-base font-bold text-white flex items-center gap-2"
            >
              <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Agency Live Feed &amp; Alert Stream</span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSendPulse}
              disabled={isPulsing || connectionStatus === 'offline'}
              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isPulsing ? 'Sending…' : 'Send Test Pulse'}</span>
            </button>
            <button
              type="button"
              onClick={handleSyncLedger}
              disabled={isSyncing}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing…' : 'Sync Ledger'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStreamPaused((prev) => !prev)}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {connectionStatus === 'paused' ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Resume Feed</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-slate-400" />
                  <span>Pause Feed</span>
                </>
              )}
            </button>
          </div>
        </div>

        {activeBanner && (
          <div
            role="alert"
            aria-live="assertive"
            className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 ${
              activeBanner.severity === 'critical' || activeBanner.type === 'notice-issued'
                ? 'bg-rose-950/60 border-rose-500/60 text-rose-100'
                : 'bg-amber-950/50 border-amber-500/50 text-amber-100'
            }`}
          >
            <div className="space-y-0.5 min-w-0 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 font-mono">
                <span className="font-bold uppercase tracking-wide">
                  Live {getAgencyLiveEventLabel(activeBanner.type)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeBanner.severity.toUpperCase()}</span>
                <span aria-hidden="true">·</span>
                <span>{new Date(activeBanner.timestampIso).toLocaleTimeString()}</span>
              </div>
              <p className="text-xs sm:text-sm font-medium break-words">{activeBanner.summary}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeBanner.noticeId && (
                <button
                  type="button"
                  onClick={() => setSelectedNoticeId(activeBanner.noticeId!)}
                  className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
                >
                  Inspect
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss agency alert"
                onClick={() => setActiveBanner(null)}
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-4 space-y-3 rounded-xl bg-slate-900/60 border border-slate-800 p-4">
            <div className="text-xs font-semibold text-slate-200">Alert Preferences</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={livePrefs.soundEnabled}
                onClick={() =>
                  setLivePrefs((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                  livePrefs.soundEnabled
                    ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                {livePrefs.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{livePrefs.soundEnabled ? 'Chime On' : 'Chime Off'}</span>
              </button>

              <button
                type="button"
                aria-pressed={livePrefs.browserNotificationsEnabled}
                onClick={() =>
                  livePrefs.browserNotificationsEnabled
                    ? setLivePrefs((prev) => ({ ...prev, browserNotificationsEnabled: false }))
                    : void handleRequestNotifications()
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                  livePrefs.browserNotificationsEnabled
                    ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {livePrefs.browserNotificationsEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {livePrefs.browserNotificationsEnabled ? 'Device Alerts On' : 'Device Alerts'}
                </span>
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Minimum Alert Severity</span>
              <select
                value={livePrefs.minSeverity}
                onChange={(e) =>
                  setLivePrefs((prev) => ({
                    ...prev,
                    minSeverity: e.target.value as AgencyBurnSeverity | 'all',
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
              >
                <option value="all">All Events</option>
                <option value="low">Low &amp; Above</option>
                <option value="elevated">Elevated &amp; Above</option>
                <option value="high">High &amp; Critical Only</option>
                <option value="critical">Critical Only</option>
              </select>
            </label>
            {notificationPermission === 'denied' && (
              <p className="text-[11px] text-amber-300">
                Browser notifications are blocked in site settings; in-app alerts stay active.
              </p>
            )}
          </div>

          <div className="lg:col-span-8 space-y-2.5 rounded-xl bg-slate-900/60 border border-slate-800 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                <span>Real-Time Event Feed</span>
                <span className="font-mono text-slate-400 tabular-nums">({liveEvents.length})</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">SSE + Cross-Tab</span>
            </div>

            {liveEvents.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">
                Listening for live agency burn events. Send a test pulse or issue a notice to see
                events stream in real time.
              </div>
            ) : (
              <ul
                aria-label="Live agency burn events"
                className="max-h-48 overflow-y-auto divide-y divide-slate-800/80 pr-1"
              >
                {liveEvents.map((evt) => (
                  <li
                    key={evt.eventId}
                    className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 font-mono text-[11px]">
                        <span className={`font-semibold ${feedEventColor(evt.type)}`}>
                          {getAgencyLiveEventLabel(evt.type)}
                        </span>
                        {evt.agencyId && (
                          <span className="text-slate-300">
                            [{getAgencyDeskMeta(evt.agencyId).code}]
                          </span>
                        )}
                        {evt.noticeId && (
                          <button
                            type="button"
                            onClick={() => setSelectedNoticeId(evt.noticeId!)}
                            className="text-cyan-300 hover:underline cursor-pointer"
                          >
                            {evt.noticeId}
                          </button>
                        )}
                        <span className="text-slate-500">{evt.actor}</span>
                      </div>
                      <div className="text-slate-300 break-words">{evt.summary}</div>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {new Date(evt.timestampIso).toLocaleTimeString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* All-Agencies Readiness Directory (48 Agencies · 7 Sectors) */}
      <AgencyDirectoryMatrix
        deskBreakdown={deskBreakdown}
        sectorSummary={sectorSummary}
        agencyFilter={agencyFilter}
        sectorFilter={sectorFilter}
        onSelectAgency={setAgencyFilter}
        onSelectSector={(nextSector) => {
          setSectorFilter(nextSector);
          if (nextSector !== 'all' && agencyFilter !== 'all') {
            if (getAgencyDeskMeta(agencyFilter).sector !== nextSector) {
              setAgencyFilter('all');
            }
          }
        }}
      />

      {/* Main Split: Issuer Composer | Active Notice & Receipt Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="agency-issuer-heading"
          className="lg:col-span-5 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1 border-b border-slate-800 pb-3">
            <h3 id="agency-issuer-heading" className="text-base font-bold text-white">
              Issue Agency Burn Notice
            </h3>
            <p className="text-xs text-slate-400">
              Fan out a signed burn notice across any combination of the {AGENCY_DESKS.length} tracked agencies and desks.
            </p>
          </div>

          <form onSubmit={handleIssue} className="space-y-4">
            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-300 font-medium">Target Key, Channel, or Endpoint</span>
              <input
                type="text"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="e.g. API-GATEWAY-KEY-12"
                maxLength={120}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Primary Agency / Desk</span>
                <select
                  value={primaryDesk}
                  onChange={(e) => handlePrimaryDeskChange(e.target.value as AgencyDeskId)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {AGENCY_SECTORS.map((sec) => (
                    <optgroup key={sec.id} label={sec.label}>
                      {getAgenciesBySector(sec.id).map((desk) => (
                        <option key={desk.id} value={desk.id}>
                          {desk.code} — {desk.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Routing Mode</span>
                <select
                  value={routingMode}
                  onChange={(e) =>
                    setRoutingMode(
                      e.target.value as 'Dual-Sign Relay' | 'Priority Bridge' | 'Desk Queue' | 'Audit Hold'
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {ROUTING_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-slate-300 font-medium">
                  Recipient Agencies ({recipientDesks.length} of {AGENCY_DESKS.length} selected)
                </legend>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setRecipientDesks(AGENCY_DESKS.map((d) => d.id))}
                  className="px-2 py-1 rounded-md bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/40 text-[11px] font-medium text-rose-200 cursor-pointer"
                >
                  All {AGENCY_DESKS.length}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRecipientDesks(
                      Array.from(new Set<AgencyDeskId>([primaryDesk, ...FEDERAL_CORE_AGENCY_IDS]))
                    )
                  }
                  className="px-2 py-1 rounded-md bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-500/40 text-[11px] font-medium text-cyan-200 cursor-pointer"
                >
                  Federal Core
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRecipientDesks(
                      Array.from(
                        new Set<AgencyDeskId>([
                          primaryDesk,
                          ...getAgenciesBySector('internal').map((d) => d.id),
                        ])
                      )
                    )
                  }
                  className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                >
                  Internal 8
                </button>
                {composerSector !== 'all' && (
                  <button
                    type="button"
                    onClick={() =>
                      setRecipientDesks((prev) =>
                        Array.from(
                          new Set<AgencyDeskId>([
                            ...prev,
                            ...getAgenciesBySector(composerSector).map((d) => d.id),
                          ])
                        )
                      )
                    }
                    className="px-2 py-1 rounded-md bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-[11px] text-emerald-200 cursor-pointer"
                  >
                    + Add {getAgencySectorMeta(composerSector).shortLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRecipientDesks([primaryDesk])}
                  className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-400 cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Filter recipient list by sector"
                  value={composerSector}
                  onChange={(e) => setComposerSector(e.target.value as 'all' | AgencySectorId)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  <option value="all">All Sectors ({AGENCY_DESKS.length})</option>
                  {AGENCY_SECTORS.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.label} ({getAgenciesBySector(sec.id).length})
                    </option>
                  ))}
                </select>
                <input
                  type="search"
                  aria-label="Search recipient agencies"
                  value={composerSearch}
                  onChange={(e) => setComposerSearch(e.target.value)}
                  placeholder="Filter codes/names..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                />
              </div>
              <div className="max-h-48 overflow-y-auto pr-1 grid grid-cols-2 gap-1.5">
                {composerAgencies.map((desk) => {
                  const isPrimary = desk.id === primaryDesk;
                  const checked = recipientDesks.includes(desk.id);
                  return (
                    <label
                      key={desk.id}
                      title={`${desk.code} — ${desk.label}`}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                        checked
                          ? 'bg-slate-900 border-cyan-500/50 text-slate-100'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isPrimary}
                        onChange={() => toggleRecipientDesk(desk.id)}
                        className="accent-cyan-500 shrink-0"
                      />
                      <span className="font-mono font-semibold shrink-0">{desk.code}</span>
                      <span className="truncate text-[10px] text-slate-400">
                        {getAgencySectorMeta(desk.sector).shortLabel}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AgencyBurnCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {AGENCY_BURN_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Severity</span>
                <select
                  value={severity}
                  onChange={(e) => handleSeverityChange(e.target.value as AgencyBurnSeverity)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {AGENCY_BURN_SEVERITIES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Issuing Officer</span>
                <input
                  type="text"
                  value={officerInput}
                  onChange={(e) => setOfficerInput(e.target.value.slice(0, 80))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">SLA Window (Hours)</span>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={ttlHours}
                  onChange={(e) => setTtlHours(Math.max(1, Math.min(720, Number(e.target.value) || 24)))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono tabular-nums text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-300 font-medium">Reason</span>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe why this target is being revoked across selected desks."
                maxLength={600}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-rose-500 resize-y"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-300 font-medium">Remediation (Optional)</span>
              <input
                type="text"
                value={remediation}
                onChange={(e) => setRemediation(e.target.value)}
                placeholder="e.g. Rotate to Epoch-07 token and re-attest desk"
                maxLength={600}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Flame className="w-4 h-4 shrink-0" />
                <span>Issue Agency Burn Notice</span>
              </button>
              <button
                type="button"
                onClick={() => void handleActivateAndSendAll(true)}
                disabled={isActivatingAll}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>
                  {isActivatingAll
                    ? 'Activating…'
                    : `Activate & Send All ${AGENCY_DESKS.length}`}
                </span>
              </button>
            </div>
          </form>
        </section>

        <section
          aria-labelledby="agency-inspector-heading"
          className="lg:col-span-7 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <h3 id="agency-inspector-heading" className="text-base font-bold text-white">
                {selectedNotice ? `Dispatch Inspector · ${selectedNotice.id}` : 'Dispatch Inspector'}
              </h3>
              <p className="text-xs text-slate-400">
                Track per-desk delivery receipts, SLA countdowns, and lifecycle actions.
              </p>
            </div>
            {selectedNotice && (
              <button
                type="button"
                onClick={() => handleCopySummary(selectedNotice.id)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copiedId === selectedNotice.id ? (
                  <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === selectedNotice.id ? 'Copied' : 'Copy Dispatch'}</span>
              </button>
            )}
          </div>

          {!selectedNotice ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No agency burn notice selected. Issue a notice on the left to begin tracking.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
                  <span className={statusColor(selectedNotice.status)}>
                    {getAgencyStatusLabel(selectedNotice.status)}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className={severityColor(selectedNotice.severity)}>
                    {getAgencySeverityLabel(selectedNotice.severity)} Severity
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-300">
                    {getAgencyDeskMeta(selectedNotice.primaryDesk).label}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-400">{selectedNotice.routingMode}</span>
                </div>
                <div className="text-lg font-bold font-mono text-white break-all">
                  {selectedNotice.target}
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {selectedNotice.reason}
                </p>
                {selectedNotice.remediation && (
                  <p className="text-xs text-cyan-300">
                    Remediation: <span className="text-slate-200">{selectedNotice.remediation}</span>
                  </p>
                )}
                <div className="pt-1 text-[11px] font-mono text-slate-400 space-y-0.5 break-all">
                  <div>
                    Officer: {selectedNotice.issuer} · Line {selectedNotice.authorityLine}
                  </div>
                  {(() => {
                    const isClosed =
                      selectedNotice.status === 'contained' ||
                      selectedNotice.status === 'rescinded' ||
                      selectedNotice.status === 'archived';
                    const countdown = formatRemainingCountdown(
                      selectedNotice.expiresAtIso,
                      selectedNotice.issuedAtIso,
                      nowMs,
                      isClosed
                    );
                    return (
                      <div className="space-y-1">
                        <div
                          className={
                            isClosed
                              ? 'text-slate-400'
                              : countdown.expired
                              ? 'text-rose-400 font-semibold'
                              : countdown.urgent
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400'
                          }
                        >
                          Live SLA Window: {countdown.label}
                        </div>
                        {!isClosed && (
                          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                countdown.expired
                                  ? 'bg-rose-500'
                                  : countdown.urgent
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                              }`}
                              style={{ width: `${countdown.percentRemaining}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div>SHA-256 seal: {selectedNotice.sealHash}</div>
                </div>
              </div>

              {/* Per-Agency Delivery Receipts */}
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-200">
                    Agency Delivery Receipts (
                    {selectedNotice.recipients.filter((r) => r.status === 'acknowledged').length}/
                    {selectedNotice.recipients.length} acknowledged)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBulkReceiptStatus(selectedNotice.id, 'delivered')}
                      className="px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-cyan-500/40 text-[11px] text-cyan-300 cursor-pointer whitespace-nowrap"
                    >
                      Deliver All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkReceiptStatus(selectedNotice.id, 'acknowledged')}
                      className="px-2 py-1 rounded-md bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-[11px] text-emerald-300 cursor-pointer whitespace-nowrap"
                    >
                      Ack All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="search"
                    aria-label="Filter notice receipts by agency"
                    value={receiptQuery}
                    onChange={(e) => setReceiptQuery(e.target.value)}
                    placeholder="Filter recipients (FBI, CISA...)"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                  />
                  <input
                    type="text"
                    aria-label="Receipt status note"
                    value={receiptNote}
                    onChange={(e) => setReceiptNote(e.target.value)}
                    placeholder="Optional receipt note..."
                    maxLength={180}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                  />
                </div>

                <ul className="max-h-72 overflow-y-auto pr-1 space-y-2">
                  {selectedNotice.recipients
                    .filter((receipt) => {
                      const q = receiptQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        receipt.agencyCode.toLowerCase().includes(q) ||
                        receipt.agencyLabel.toLowerCase().includes(q) ||
                        receipt.status.toLowerCase().includes(q)
                      );
                    })
                    .map((receipt) => {
                      const sectorMeta = getAgencySectorMeta(
                        getAgencyDeskMeta(receipt.agencyId).sector
                      );
                      return (
                        <li
                          key={receipt.agencyId}
                          className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-white">
                                {receipt.agencyCode}
                              </span>
                              <span className="text-slate-200 truncate">{receipt.agencyLabel}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-mono uppercase ${receiptBadgeClass(
                                  receipt.status
                                )}`}
                              >
                                {getAgencyReceiptStatusLabel(receipt.status)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {sectorMeta.shortLabel} · {receipt.channel} · {receipt.note}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleReceiptStatus(selectedNotice.id, receipt.agencyId, 'delivered')
                              }
                              className="px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-cyan-500/40 text-[11px] text-cyan-300 cursor-pointer"
                            >
                              Delivered
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleReceiptStatus(
                                  selectedNotice.id,
                                  receipt.agencyId,
                                  'acknowledged'
                                )
                              }
                              className="px-2 py-1 rounded-md bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-[11px] text-emerald-300 cursor-pointer"
                            >
                              Acknowledge
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleReceiptStatus(selectedNotice.id, receipt.agencyId, 'blocked')
                              }
                              className="px-2 py-1 rounded-md bg-slate-950 hover:bg-rose-950/60 border border-rose-500/40 text-[11px] text-rose-300 cursor-pointer"
                            >
                              Block
                            </button>
                          </div>
                        </li>
                      );
                    })}
                </ul>
              </div>

              {/* Lifecycle Controls */}
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="text-slate-400">Transition Note (Recorded in Audit Log)</span>
                  <input
                    type="text"
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder="Optional note for dispatch, acknowledge, escalate, contain, or rescind"
                    maxLength={240}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                  />
                </label>

                <div className="flex flex-wrap gap-2">
                  {(() => {
                    const isNoticeOpen =
                      selectedNotice.status !== 'contained' &&
                      selectedNotice.status !== 'rescinded' &&
                      selectedNotice.status !== 'archived';
                    return (
                      <button
                        type="button"
                        aria-pressed={isNoticeOpen}
                        onClick={() => {
                          if (isNoticeOpen) {
                            setStatusMsg(`${selectedNotice.id} is already active (${getAgencyStatusLabel(selectedNotice.status)}).`);
                          } else {
                            void handleTransition(selectedNotice.id, 'activate');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isNoticeOpen
                            ? 'bg-emerald-950/80 border-emerald-500/70 text-emerald-300'
                            : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isNoticeOpen ? 'Active' : 'Activate'}</span>
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => handleTransition(selectedNotice.id, 'dispatch')}
                    className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Dispatch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendNoticeToAll(selectedNotice.id)}
                    disabled={isSendingNoticeAll}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {isSendingNoticeAll
                        ? 'Sending…'
                        : `Send to All ${AGENCY_DESKS.length}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransition(selectedNotice.id, 'acknowledge')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-xs font-medium text-amber-300 cursor-pointer"
                  >
                    Acknowledge
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransition(selectedNotice.id, 'escalate')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-rose-500/40 text-xs font-medium text-rose-300 cursor-pointer"
                  >
                    Escalate
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransition(selectedNotice.id, 'contain')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Mark Contained
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransition(selectedNotice.id, 'rescind')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
                  >
                    Rescind
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransition(selectedNotice.id, 'archive')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-400 flex items-center gap-1 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Archive</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Agency Burn Notice Tracker Table */}
      <section
        aria-labelledby="agency-tracker-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="agency-tracker-heading" className="text-base font-bold text-white">
            Agency Burn Notice Tracker{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filteredNotices.length} of {state.notices.length})
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter agency notices by sector"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value as 'all' | AgencySectorId)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <option value="all">All Sectors</option>
              {AGENCY_SECTORS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter agency notices by desk"
              value={agencyFilter}
              onChange={(e) => setAgencyFilter(e.target.value as 'all' | AgencyDeskId)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 max-w-[200px]"
            >
              <option value="all">All Agencies ({AGENCY_DESKS.length})</option>
              {AGENCY_SECTORS.map((sec) => (
                <optgroup key={sec.id} label={sec.label}>
                  {getAgenciesBySector(sec.id).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <select
              aria-label="Filter agency notices by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | AgencyBurnSeverity)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <option value="all">All Severities</option>
              {AGENCY_BURN_SEVERITIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search agency burn notices"
                value={noticeQuery}
                onChange={(e) => setNoticeQuery(e.target.value)}
                placeholder="Search ID, target, desk..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-52"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter agency notices by status">
          {STATUS_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={statusFilter === opt.id}
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                statusFilter === opt.id
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {filteredNotices.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No agency burn notices match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Notice ID</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Primary</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Target</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Severity</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Receipts</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">SLA Live</th>
                  <th className="py-2.5 whitespace-nowrap text-right">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {filteredNotices.map((notice) => {
                  const isSelected = selectedNotice?.id === notice.id;
                  const ackCount = notice.recipients.filter((r) => r.status === 'acknowledged').length;
                  const isClosed =
                    notice.status === 'contained' ||
                    notice.status === 'rescinded' ||
                    notice.status === 'archived';
                  const countdown = formatRemainingCountdown(
                    notice.expiresAtIso,
                    notice.issuedAtIso,
                    nowMs,
                    isClosed
                  );
                  return (
                    <tr
                      key={notice.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-slate-900' : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedNoticeId(notice.id)}
                          className="text-cyan-300 hover:underline font-semibold cursor-pointer"
                        >
                          {notice.id}
                        </button>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-200 whitespace-nowrap">
                        {getAgencyDeskMeta(notice.primaryDesk).code}
                      </td>
                      <td className="py-2.5 pr-3 text-white max-w-[220px] truncate">
                        {notice.target}
                      </td>
                      <td className={`py-2.5 pr-3 whitespace-nowrap font-sans ${severityColor(notice.severity)}`}>
                        {getAgencySeverityLabel(notice.severity)}
                      </td>
                      <td className={`py-2.5 pr-3 whitespace-nowrap font-sans ${statusColor(notice.status)}`}>
                        {getAgencyStatusLabel(notice.status)}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-300 whitespace-nowrap">
                        {ackCount}/{notice.recipients.length} ack
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right whitespace-nowrap ${
                          isClosed
                            ? 'text-slate-500'
                            : countdown.expired
                            ? 'text-rose-400 font-semibold'
                            : countdown.urgent
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {countdown.shortLabel}
                      </td>
                      <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">
                        {new Date(notice.issuedAtIso).toLocaleTimeString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Immutable SHA-256 Agency Audit Log */}
      <section
        aria-labelledby="agency-audit-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="agency-audit-heading" className="text-base font-bold text-white">
            Immutable Agency Audit Log{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filteredAudit.length} of {state.auditLogAscending.length})
            </span>
          </h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search agency audit log"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Search entry, notice, hash..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter agency audit events">
          {AUDIT_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={auditFilter === opt.id}
              onClick={() => setAuditFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                auditFilter === opt.id
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {filteredAudit.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No audit log entries match the active filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Seq</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Action</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Notice</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Desk</th>
                  <th className="py-2.5 pr-3">Summary</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Entry Hash</th>
                  <th className="py-2.5 whitespace-nowrap text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {filteredAudit.map((entry) => (
                  <tr key={entry.entryId} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">#{entry.seq}</td>
                    <td className="py-2.5 pr-3 text-cyan-300 whitespace-nowrap font-sans font-medium">
                      {entry.action}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-200 whitespace-nowrap">
                      {entry.noticeId || '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300 whitespace-nowrap">
                      {entry.agencyId ? getAgencyDeskMeta(entry.agencyId).code : 'ALL'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300 font-sans max-w-md">
                      {entry.summary}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">
                      {entry.entryHash.slice(0, 14)}…
                    </td>
                    <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">
                      {new Date(entry.timestampIso).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
