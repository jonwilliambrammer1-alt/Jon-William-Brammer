import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Flame,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  BURN_NOTICE_AUTHORITY_LINE,
  BURN_NOTICE_CATEGORIES,
  BURN_NOTICE_DEFAULT_EIN,
  BURN_NOTICE_DEFAULT_ISSUER,
  BURN_NOTICE_SEVERITIES,
  BURN_NOTICE_STORAGE_KEY,
  createEmptyBurnNoticeState,
  filterAuditLogs,
  filterBurnNotices,
  getCategoryLabel,
  getSeverityLabel,
  getStatusLabel,
  issueBurnNotice,
  normalizeBurnNoticeState,
  recordChainAuditVerification,
  summarizeBurnNotices,
  toggleBurnNoticeChecklistItem,
  transitionBurnNotice,
  type BurnNoticeAuditAction,
  type BurnNoticeCategory,
  type BurnNoticeChainAudit,
  type BurnNoticePersistedState,
  type BurnNoticeSeverity,
  type BurnNoticeStatus,
  type BurnNoticeTransitionAction,
} from '../utils/burnNoticeCore';
import {
  BURN_NOTICE_BROADCAST_CHANNEL,
  BURN_NOTICE_LIVE_PREFS_KEY,
  DEFAULT_BURN_NOTICE_LIVE_PREFS,
  formatRemainingCountdown,
  normalizeLiveEventPayload,
  normalizeLivePreferences,
  prependLiveFeedEvent,
  shouldTriggerLiveAlert,
  type BurnNoticeLiveConnectionStatus,
  type BurnNoticeLiveEventPayload,
  type BurnNoticeLivePreferences,
} from '../utils/burnNoticeLiveCore';
import { BurnNoticeLiveAddon } from './BurnNoticeLiveAddon';

type NoticeStatusFilter = 'all' | 'active' | BurnNoticeStatus;
type AuditActionFilter = 'all' | BurnNoticeAuditAction;

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ id: NoticeStatusFilter; label: string }> = [
  { id: 'all', label: 'All Notices' },
  { id: 'active', label: 'Active' },
  { id: 'issued', label: 'Issued' },
  { id: 'acknowledged', label: 'Acknowledged' },
  { id: 'contained', label: 'Contained' },
  { id: 'rescinded', label: 'Rescinded' },
  { id: 'archived', label: 'Archived' },
];

const AUDIT_FILTER_OPTIONS: ReadonlyArray<{ id: AuditActionFilter; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'issued', label: 'Issued' },
  { id: 'acknowledged', label: 'Acknowledged' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'contained', label: 'Contained' },
  { id: 'rescinded', label: 'Rescinded' },
  { id: 'archived', label: 'Archived' },
  { id: 'checklist-update', label: 'Checklist' },
  { id: 'chain-verified', label: 'Audits' },
];

function severityTextClass(severity: BurnNoticeSeverity): string {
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

function statusTextClass(status: BurnNoticeStatus): string {
  switch (status) {
    case 'issued':
      return 'text-rose-400 font-medium';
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

function playBurnNoticeChime(severity: BurnNoticeSeverity): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = severity === 'critical' ? 'triangle' : 'sine';
    const freq = severity === 'critical' ? 880 : severity === 'high' ? 660 : 520;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // Ignore audio context autoplay restrictions gracefully
  }
}

export const BurnNoticeHub: React.FC = () => {
  const [state, setState] = useState<BurnNoticePersistedState>(() =>
    normalizeBurnNoticeState(
      loadSavedState<Partial<BurnNoticePersistedState> | null>(BURN_NOTICE_STORAGE_KEY, null)
    )
  );
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);

  // Issuer form state
  const [target, setTarget] = useState('');
  const [category, setCategory] = useState<BurnNoticeCategory>('compromised-key');
  const [severity, setSeverity] = useState<BurnNoticeSeverity>('high');
  const [issuerInput, setIssuerInput] = useState(() => state.issuerName || BURN_NOTICE_DEFAULT_ISSUER);
  const [ttlHours, setTtlHours] = useState<number>(24);
  const [reason, setReason] = useState('');
  const [remediation, setRemediation] = useState('');

  // Filters & search
  const [statusFilter, setStatusFilter] = useState<NoticeStatusFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | BurnNoticeSeverity>('all');
  const [noticeQuery, setNoticeQuery] = useState('');
  const [auditFilter, setAuditFilter] = useState<AuditActionFilter>('all');
  const [auditQuery, setAuditQuery] = useState('');

  // Action feedback & notes
  const [actionNote, setActionNote] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chainCheck, setChainCheck] = useState<BurnNoticeChainAudit | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmResetArmed, setConfirmResetArmed] = useState(false);

  // Live add-on state
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [connectionStatus, setConnectionStatus] =
    useState<BurnNoticeLiveConnectionStatus>('connecting');
  const [streamPaused, setStreamPaused] = useState(false);
  const [activeWatchers, setActiveWatchers] = useState<number>(1);
  const [lastHeartbeatIso, setLastHeartbeatIso] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<BurnNoticeLiveEventPayload[]>([]);
  const [activeBanner, setActiveBanner] = useState<BurnNoticeLiveEventPayload | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPulsing, setIsPulsing] = useState(false);
  const [livePrefs, setLivePrefs] = useState<BurnNoticeLivePreferences>(() =>
    normalizeLivePreferences(
      loadSavedState<Partial<BurnNoticeLivePreferences> | null>(
        BURN_NOTICE_LIVE_PREFS_KEY,
        DEFAULT_BURN_NOTICE_LIVE_PREFS
      )
    )
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  const prefsRef = useRef(livePrefs);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());

  stateRef.current = state;
  prefsRef.current = livePrefs;

  useEffect(() => {
    saveState(BURN_NOTICE_STORAGE_KEY, state);
  }, [state]);

  useEffect(() => {
    saveState(BURN_NOTICE_LIVE_PREFS_KEY, livePrefs);
  }, [livePrefs]);

  // 1-second ticker for live SLA countdowns
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const triggerLiveAlertFeedback = (evt: BurnNoticeLiveEventPayload) => {
    const currentPrefs = prefsRef.current;
    if (!shouldTriggerLiveAlert(evt.type, evt.severity, currentPrefs.minSeverity)) {
      return;
    }
    setActiveBanner(evt);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setActiveBanner(null), 9000);

    if (currentPrefs.soundEnabled) {
      playBurnNoticeChime(evt.severity);
    }

    if (
      currentPrefs.browserNotificationsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      const title = `APEX Burn Notice · ${evt.severity.toUpperCase()}`;
      const options: NotificationOptions = {
        body: evt.summary,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: evt.noticeId || evt.eventId,
        data: { url: '/?tab=burn-notice' },
      };
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => {
            if (reg) return reg.showNotification(title, options);
            new Notification(title, options);
          })
          .catch(() => {
            try {
              new Notification(title, options);
            } catch {
              // ignore
            }
          });
      } else {
        try {
          new Notification(title, options);
        } catch {
          // ignore
        }
      }
    }
  };

  const applyIncomingLiveEvent = (
    rawEvent: unknown,
    options?: { skipAlert?: boolean; mirrorToChannel?: boolean }
  ) => {
    const evt = normalizeLiveEventPayload(rawEvent);
    if (!evt) return;
    if (seenEventIdsRef.current.has(evt.eventId)) return;
    seenEventIdsRef.current.add(evt.eventId);
    if (seenEventIdsRef.current.size > 200) {
      const first = seenEventIdsRef.current.values().next().value;
      if (first) seenEventIdsRef.current.delete(first);
    }

    if (evt.activeWatchers > 0) setActiveWatchers(evt.activeWatchers);
    if (evt.type !== 'heartbeat' && evt.type !== 'subscribers' && evt.type !== 'snapshot') {
      setLiveEvents((prev) => prependLiveFeedEvent(prev, evt, 25));
      if (!options?.skipAlert) {
        triggerLiveAlertFeedback(evt);
      }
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
    const channel = new BroadcastChannel(BURN_NOTICE_BROADCAST_CHANNEL);
    broadcastRef.current = channel;
    channel.onmessage = (msg) => {
      const data = msg.data;
      if (!data || typeof data !== 'object') return;
      if (data.kind === 'state' && data.state) {
        setState(normalizeBurnNoticeState(data.state));
      }
      if (data.kind === 'event' && data.event) {
        applyIncomingLiveEvent({ ...data.event, source: 'local-tab' });
      }
    };
    return () => {
      channel.close();
      broadcastRef.current = null;
    };
  }, []);

  // Live SSE Stream subscription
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
    const es = new EventSource('/api/burn-notice/stream');

    es.addEventListener('snapshot', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setConnectionStatus('live');
        if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
        if (data.serverTimeIso) setLastHeartbeatIso(data.serverTimeIso);
        if (data.state) {
          setState(normalizeBurnNoticeState(data.state));
        }
        if (data.chain) {
          setChainCheck(data.chain);
        }
        if (Array.isArray(data.recentEvents)) {
          setLiveEvents((prev) => {
            let next = prev;
            for (let i = data.recentEvents.length - 1; i >= 0; i -= 1) {
              const normalized = normalizeLiveEventPayload(data.recentEvents[i]);
              if (normalized) {
                seenEventIdsRef.current.add(normalized.eventId);
                next = prependLiveFeedEvent(next, normalized, 25);
              }
            }
            return next;
          });
        }
      } catch {
        // ignore malformed frame
      }
    });

    es.addEventListener('burn-event', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setConnectionStatus('live');
        if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
        if (data.state) {
          setState(normalizeBurnNoticeState(data.state));
        }
        if (data.chain) {
          setChainCheck(data.chain);
        }
        if (data.event) {
          setLastHeartbeatIso(data.event.timestampIso || new Date().toISOString());
          applyIncomingLiveEvent(data.event);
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

  const summary = useMemo(() => summarizeBurnNotices(state), [state]);
  const filteredNotices = useMemo(
    () => filterBurnNotices(state.notices, statusFilter, severityFilter, noticeQuery),
    [state.notices, statusFilter, severityFilter, noticeQuery]
  );
  const selectedNotice = useMemo(() => {
    if (selectedNoticeId) {
      const exact = state.notices.find((n) => n.id === selectedNoticeId);
      if (exact) return exact;
    }
    return filteredNotices[0] || state.notices[0] || null;
  }, [filteredNotices, selectedNoticeId, state.notices]);

  const auditDescending = useMemo(
    () => [...state.auditLogAscending].reverse(),
    [state.auditLogAscending]
  );
  const filteredAudit = useMemo(
    () => filterAuditLogs(auditDescending, auditFilter, auditQuery),
    [auditDescending, auditFilter, auditQuery]
  );

  const handleSeverityChange = (next: BurnNoticeSeverity) => {
    setSeverity(next);
    const meta = BURN_NOTICE_SEVERITIES.find((s) => s.id === next);
    if (meta) setTtlHours(meta.defaultTtlHours);
  };

  const handleUpdateLivePrefs = (patch: Partial<BurnNoticeLivePreferences>) => {
    setLivePrefs((prev) => ({ ...prev, ...patch }));
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      setStatusNotice('System notifications are unavailable here; in-app alerts and chimes remain active.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        handleUpdateLivePrefs({ browserNotificationsEnabled: true });
        setStatusNotice('Device alerts enabled for incoming live Burn Notices.');
      } else {
        handleUpdateLivePrefs({ browserNotificationsEnabled: false });
        setStatusNotice('Browser notification permission was not granted.');
      }
    } catch {
      setStatusNotice('Could not request notification permission in this browser context.');
    }
  };

  const handleSyncNow = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/burn-notice/live/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: stateRef.current }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not sync with live server.');
        return;
      }
      if (data.snapshot?.state) {
        setState(normalizeBurnNoticeState(data.snapshot.state));
      }
      if (data.snapshot?.chain) {
        setChainCheck(data.snapshot.chain);
      }
      if (data.event) {
        applyIncomingLiveEvent(data.event, { skipAlert: true });
      }
      setStatusNotice(
        data.syncResolution === 'local-newer'
          ? 'Synced your newer local ledger to the live stream.'
          : data.syncResolution === 'identical'
          ? 'Local and live server ledgers are already in sync.'
          : 'Updated local view from the live server ledger.'
      );
    } catch {
      setErrorMsg('Live server unreachable; local ledger remains safely stored.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSendTestPulse = async () => {
    if (isPulsing) return;
    setIsPulsing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/burn-notice/live/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actor: issuerInput.trim() || state.issuerName,
          severity: 'high',
          message: `Live alert pulse confirmed by ${issuerInput.trim() || state.issuerName}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not send live test pulse.');
        return;
      }
      if (data.event) {
        applyIncomingLiveEvent(data.event, { mirrorToChannel: true });
      }
      setStatusNotice(
        `Sent live test pulse to ${data.activeWatchers || 1} connected watcher(s).`
      );
    } catch {
      setErrorMsg('Offline: could not broadcast live test pulse to server.');
    } finally {
      setIsPulsing(false);
    }
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const payload = {
      target,
      category,
      severity,
      issuer: issuerInput,
      reason,
      remediation,
      ttlHours,
    };

    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/burn-notice/live/issue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Could not issue burn notice.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeBurnNoticeState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyIncomingLiveEvent(data.event, { mirrorToChannel: true });
        setSelectedNoticeId(data.notice.id);
        setTarget('');
        setReason('');
        setRemediation('');
        setStatusNotice(
          `Issued live ${data.notice.id} for "${data.notice.target}" (seal ${data.notice.sealHash.slice(0, 12)}…).`
        );
        return;
      }
    } catch {
      // Fall through to local save if server is unreachable
    }

    const result = issueBurnNotice(state, payload);
    if (!result.ok || !result.notice) {
      setErrorMsg(result.error || 'Could not issue burn notice.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setSelectedNoticeId(result.notice.id);
    setTarget('');
    setReason('');
    setRemediation('');
    setChainCheck(null);
    setStatusNotice(
      `Issued ${result.notice.id} locally (offline fallback · seal ${result.notice.sealHash.slice(0, 12)}…).`
    );
  };

  const handleTransition = async (noticeId: string, action: BurnNoticeTransitionAction) => {
    setErrorMsg(null);
    const actor = issuerInput.trim() || state.issuerName;

    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/burn-notice/live/transition', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noticeId, action, note: actionNote, actor }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.notice) {
          setErrorMsg(data.error || 'Status update failed.');
          return;
        }
        if (data.snapshot?.state) setState(normalizeBurnNoticeState(data.snapshot.state));
        if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
        if (data.event) applyIncomingLiveEvent(data.event, { mirrorToChannel: true });
        setActionNote('');
        setStatusNotice(
          `Updated ${data.notice.id} to ${getStatusLabel(data.notice.status)} live across watchers.`
        );
        return;
      }
    } catch {
      // Fall through to local update
    }

    const result = transitionBurnNotice(state, noticeId, action, actionNote, actor);
    if (!result.ok || !result.notice) {
      setErrorMsg(result.error || 'Status update failed.');
      return;
    }
    setState(result.nextState);
    broadcastRef.current?.postMessage({ kind: 'state', state: result.nextState });
    setActionNote('');
    setChainCheck(null);
    setStatusNotice(
      `Updated ${result.notice.id} to ${getStatusLabel(result.notice.status)} locally and logged to audit chain.`
    );
  };

  const handleToggleChecklist = async (noticeId: string, itemId: string) => {
    const actor = issuerInput.trim() || state.issuerName;
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/burn-notice/live/checklist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noticeId, itemId, actor }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          if (data.snapshot?.state) setState(normalizeBurnNoticeState(data.snapshot.state));
          if (data.snapshot?.chain) setChainCheck(data.snapshot.chain);
          if (data.event) applyIncomingLiveEvent(data.event, { skipAlert: true, mirrorToChannel: true });
          return;
        }
      }
    } catch {
      // Fall through to local toggle
    }

    setState((prev) => {
      const next = toggleBurnNoticeChecklistItem(prev, noticeId, itemId, actor);
      broadcastRef.current?.postMessage({ kind: 'state', state: next });
      return next;
    });
    setChainCheck(null);
  };

  const handleVerifyChain = async () => {
    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/burn-notice/live/verify', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.audit) {
          setChainCheck(data.audit);
          if (data.snapshot?.state) setState(normalizeBurnNoticeState(data.snapshot.state));
          if (data.event) applyIncomingLiveEvent(data.event, { skipAlert: true });
          if (data.audit.valid) {
            setStatusNotice(data.audit.reason);
            setErrorMsg(null);
          } else {
            setErrorMsg(data.audit.reason);
          }
          return;
        }
      }
    } catch {
      // Fall through to local verify
    }

    const { nextState, audit } = recordChainAuditVerification(state);
    setChainCheck(audit);
    if (audit.valid) {
      setState(nextState);
      setStatusNotice(audit.reason);
      setErrorMsg(null);
    } else {
      setErrorMsg(audit.reason);
    }
  };

  const handleCopyNoticeSummary = (noticeId: string) => {
    const notice = state.notices.find((n) => n.id === noticeId);
    if (!notice) return;
    const text = [
      `BURN NOTICE ${notice.id}`,
      `Target: ${notice.target}`,
      `Category: ${getCategoryLabel(notice.category)} | Severity: ${getSeverityLabel(notice.severity)} | Status: ${getStatusLabel(notice.status)}`,
      `Issuer: ${notice.issuer} (Line ${notice.authorityLine} · EIN ${BURN_NOTICE_DEFAULT_EIN})`,
      `Issued: ${notice.issuedAtIso} | Expires: ${notice.expiresAtIso}`,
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
    setStatusNotice(`Copied notice summary for ${noticeId}.`);
  };

  const handleExportJson = () => {
    const bundle = {
      exportedAtIso: new Date().toISOString(),
      registryType: 'Local Burn Notice Issuer, Tracker & SHA-256 Audit Logger',
      authorityLine: BURN_NOTICE_AUTHORITY_LINE,
      ein: BURN_NOTICE_DEFAULT_EIN,
      state,
      summary,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `burn-notice-ledger-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice(
      `Exported ${state.notices.length} notice(s) and ${state.auditLogAscending.length} audit entry(ies).`
    );
  };

  const handleResetLedger = async () => {
    if (!confirmResetArmed) {
      setConfirmResetArmed(true);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setConfirmResetArmed(false), 5000);
      return;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    try {
      if (!streamPaused && (typeof navigator === 'undefined' || navigator.onLine)) {
        const res = await fetch('/api/burn-notice/live/clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actor: issuerInput.trim() || state.issuerName }),
        });
        const data = await res.json();
        if (res.ok && data.ok && data.snapshot?.state) {
          setState(normalizeBurnNoticeState(data.snapshot.state));
          if (data.event) applyIncomingLiveEvent(data.event, { skipAlert: true });
          setSelectedNoticeId(null);
          setChainCheck(null);
          setConfirmResetArmed(false);
          setErrorMsg(null);
          setStatusNotice('Cleared all live burn notices and audit log entries.');
          return;
        }
      }
    } catch {
      // Fall through to local reset
    }

    setState(createEmptyBurnNoticeState());
    setSelectedNoticeId(null);
    setChainCheck(null);
    setConfirmResetArmed(false);
    setErrorMsg(null);
    setStatusNotice('Cleared all local burn notices and audit log entries.');
  };

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* Header & KPI Summary */}
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-400">
              <span className="text-slate-300">Authority {BURN_NOTICE_AUTHORITY_LINE}</span>
              <span aria-hidden="true">·</span>
              <span>EIN {BURN_NOTICE_DEFAULT_EIN}</span>
              <span aria-hidden="true">·</span>
              <span>SHA-256 Hash-Chained Log</span>
              <span aria-hidden="true">·</span>
              <span>Local Registry</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 text-balance">
              <Flame className="w-6 h-6 text-rose-400 shrink-0" />
              <span>Burn Notice Issuer, Tracker &amp; Audit Logger</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              Issue internal revocation and disavowal notices for compromised keys, revoked
              channels, leaked credentials, or deprecated endpoints. Synced in real time via the
              Live Burn Noticer stream with offline localStorage fallback; does not transmit
              external agency orders or messages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              onClick={handleResetLedger}
              className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                confirmResetArmed
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmResetArmed ? 'Confirm Clear' : 'Clear Ledger'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Flat KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Active Notices</div>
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
              {summary.overdueCount} overdue · {summary.totalAcknowledgments} ack(s)
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Audit Log Entries</div>
            <div className="text-lg font-bold font-mono tabular-nums text-cyan-300">
              {summary.auditEntriesCount}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.rescindedCount} rescinded · {summary.archivedCount} archived
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Chain Integrity</div>
            <div
              className={`text-lg font-bold tabular-nums ${
                chainCheck?.valid === false ? 'text-rose-400' : 'text-cyan-300'
              }`}
            >
              {chainCheck === null
                ? 'Ready to Audit'
                : chainCheck.valid
                ? 'Verified Valid'
                : 'Chain Broken'}
            </div>
            <div className="text-xs text-slate-500 font-mono truncate">
              {chainCheck ? `${chainCheck.tipHash.slice(0, 14)}…` : 'SHA-256 genesis linked'}
            </div>
          </div>
        </div>

        {(statusNotice || errorMsg) && (
          <div className="space-y-2 pt-1">
            {statusNotice && (
              <div
                role="status"
                className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusNotice}</span>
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

      {/* Live Burn Noticer Add-On */}
      <BurnNoticeLiveAddon
        connectionStatus={connectionStatus}
        activeWatchers={activeWatchers}
        lastHeartbeatIso={lastHeartbeatIso}
        nowMs={nowMs}
        liveEvents={liveEvents}
        prefs={livePrefs}
        notificationPermission={notificationPermission}
        isSyncing={isSyncing}
        isPulsing={isPulsing}
        activeBanner={activeBanner}
        onDismissBanner={() => setActiveBanner(null)}
        onTogglePause={() => setStreamPaused((prev) => !prev)}
        onSyncNow={handleSyncNow}
        onSendTestPulse={handleSendTestPulse}
        onUpdatePrefs={handleUpdateLivePrefs}
        onRequestNotifications={handleRequestNotifications}
        onSelectNotice={(id) => setSelectedNoticeId(id)}
      />

      {/* Main Split: Issuer Form | Active Notice Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Burn Notice Issuer */}
        <section
          aria-labelledby="burn-issuer-heading"
          className="lg:col-span-5 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1 border-b border-slate-800 pb-3">
            <h3 id="burn-issuer-heading" className="text-base font-bold text-white">
              Burn Notice Issuer
            </h3>
            <p className="text-xs text-slate-400">
              Create and seal a new revocation notice directly into the tracker and audit log.
            </p>
          </div>

          <form onSubmit={handleIssue} className="space-y-4">
            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-300 font-medium">Target Key, Channel, or Identifier</span>
              <input
                type="text"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="e.g. LEGACY-TOKEN-EPOCH-05"
                maxLength={120}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BurnNoticeCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {BURN_NOTICE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Severity</span>
                <select
                  value={severity}
                  onChange={(e) => handleSeverityChange(e.target.value as BurnNoticeSeverity)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {BURN_NOTICE_SEVERITIES.map((sev) => (
                    <option key={sev.id} value={sev.id}>
                      {sev.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Issuing Authority</span>
                <input
                  type="text"
                  value={issuerInput}
                  onChange={(e) => setIssuerInput(e.target.value.slice(0, 80))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Window (Hours)</span>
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
              <span className="text-slate-300 font-medium">Reason for Burn Notice</span>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe why this key, channel, or endpoint must be disavowed and revoked."
                maxLength={600}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-rose-500 resize-y"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-300 font-medium">Remediation Guidance (Optional)</span>
              <input
                type="text"
                value={remediation}
                onChange={(e) => setRemediation(e.target.value)}
                placeholder="e.g. Migrate to rotated Epoch-06 credential"
                maxLength={600}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
            </label>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Flame className="w-4 h-4" />
              <span>Issue Burn Notice</span>
            </button>
          </form>
        </section>

        {/* Right: Selected Notice Detail & Lifecycle Controls */}
        <section
          aria-labelledby="burn-detail-heading"
          className="lg:col-span-7 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <h3 id="burn-detail-heading" className="text-base font-bold text-white">
                {selectedNotice ? `Notice Inspector · ${selectedNotice.id}` : 'Notice Inspector'}
              </h3>
              <p className="text-xs text-slate-400">
                Track status, check off containment steps, and record lifecycle transitions.
              </p>
            </div>
            {selectedNotice && (
              <button
                type="button"
                onClick={() => handleCopyNoticeSummary(selectedNotice.id)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copiedId === selectedNotice.id ? (
                  <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === selectedNotice.id ? 'Copied' : 'Copy Notice'}</span>
              </button>
            )}
          </div>

          {!selectedNotice ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No burn notice selected. Issue a notice on the left to start tracking and logging.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
                  <span className={statusTextClass(selectedNotice.status)}>
                    {getStatusLabel(selectedNotice.status)}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className={severityTextClass(selectedNotice.severity)}>
                    {getSeverityLabel(selectedNotice.severity)} Severity
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-300">{getCategoryLabel(selectedNotice.category)}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-400 tabular-nums">
                    {selectedNotice.acknowledgments} ack(s)
                  </span>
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
                    Issuer: {selectedNotice.issuer} · Line {selectedNotice.authorityLine}
                  </div>
                  <div>
                    Issued: {new Date(selectedNotice.issuedAtIso).toLocaleString()} · Expires:{' '}
                    {new Date(selectedNotice.expiresAtIso).toLocaleString()}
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
                      <div
                        className={
                          countdown.expired
                            ? 'text-rose-400 font-semibold'
                            : countdown.urgent
                            ? 'text-amber-300 font-semibold'
                            : 'text-emerald-400'
                        }
                      >
                        Live SLA Window: {countdown.label}
                      </div>
                    );
                  })()}
                  <div>SHA-256 seal: {selectedNotice.sealHash}</div>
                </div>
              </div>

              {/* Containment Checklist */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-200">
                  Containment Checklist (
                  {selectedNotice.checklist.filter((s) => s.done).length}/
                  {selectedNotice.checklist.length})
                </div>
                <ul className="space-y-2">
                  {selectedNotice.checklist.map((step) => (
                    <li key={step.id}>
                      <label className="flex items-start gap-2.5 text-xs cursor-pointer text-slate-300 hover:text-white">
                        <input
                          type="checkbox"
                          checked={step.done}
                          onChange={() => handleToggleChecklist(selectedNotice.id, step.id)}
                          className="mt-0.5 accent-emerald-500 cursor-pointer"
                        />
                        <span className={step.done ? 'line-through text-slate-500' : ''}>
                          {step.label}
                        </span>
                      </label>
                    </li>
                  ))}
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
                    placeholder="Optional note for acknowledge, escalate, contain, or rescind"
                    maxLength={240}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                  />
                </label>

                <div className="flex flex-wrap gap-2">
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

      {/* Burn Notice Tracker Table */}
      <section
        aria-labelledby="burn-tracker-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="burn-tracker-heading" className="text-base font-bold text-white">
            Burn Notice Tracker{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filteredNotices.length} of {state.notices.length})
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter notices by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | BurnNoticeSeverity)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <option value="all">All Severities</option>
              {BURN_NOTICE_SEVERITIES.map((sev) => (
                <option key={sev.id} value={sev.id}>
                  {sev.label}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search burn notices"
                value={noticeQuery}
                onChange={(e) => setNoticeQuery(e.target.value)}
                placeholder="Search ID, target, reason..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-56"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter notices by status">
          {STATUS_FILTER_OPTIONS.map((opt) => (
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
            {state.notices.length === 0
              ? 'No burn notices issued yet. Use the Burn Notice Issuer form above to create one.'
              : 'No notices match your current status, severity, or search filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Notice ID</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Target</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Category</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Severity</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Steps</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Acks</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">SLA Live</th>
                  <th className="py-2.5 whitespace-nowrap text-right">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                {filteredNotices.map((notice) => {
                  const isSelected = selectedNotice?.id === notice.id;
                  const doneCount = notice.checklist.filter((s) => s.done).length;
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
                      <td className="py-2.5 pr-3 text-white max-w-[220px] truncate">
                        {notice.target}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300 font-sans whitespace-nowrap">
                        {getCategoryLabel(notice.category)}
                      </td>
                      <td className={`py-2.5 pr-3 whitespace-nowrap font-sans ${severityTextClass(notice.severity)}`}>
                        {getSeverityLabel(notice.severity)}
                      </td>
                      <td className={`py-2.5 pr-3 whitespace-nowrap font-sans ${statusTextClass(notice.status)}`}>
                        {getStatusLabel(notice.status)}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-300 whitespace-nowrap">
                        {doneCount}/{notice.checklist.length}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-300 whitespace-nowrap">
                        {notice.acknowledgments}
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

      {/* Immutable SHA-256 Audit Logger */}
      <section
        aria-labelledby="burn-logger-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="burn-logger-heading" className="text-base font-bold text-white">
            Immutable SHA-256 Audit Logger{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              ({filteredAudit.length} of {state.auditLogAscending.length})
            </span>
          </h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search audit logger"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Search entry, notice, hash..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter audit events">
          {AUDIT_FILTER_OPTIONS.map((opt) => (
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
