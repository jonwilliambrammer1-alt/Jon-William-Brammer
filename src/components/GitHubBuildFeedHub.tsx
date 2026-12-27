import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Layers,
  Package,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Tag,
  Webhook,
  Workflow,
} from 'lucide-react';
import {
  ALLOWED_POLL_INTERVALS,
  DEFAULT_GITHUB_FEED_CONFIG,
  GITHUB_FEED_BROADCAST_CHANNEL,
  filterGitHubBuildFeed,
  formatBytesCompact,
  formatFeedKindLabel,
  normalizeGitHubFeedConfig,
  parseGitHubRepoSlug,
  summarizeGitHubBuildFeed,
  type BuildBundleSnapshot,
  type GitHubBuildFeedItem,
  type GitHubFeedConfig,
  type GitHubFeedEventKind,
  type GitHubFeedSeverity,
  type GitHubFeedSource,
  type GitHubFeedStatusSnapshot,
} from '../utils/githubBuildFeedCore';
import type { FullBuildInventory } from '../utils/buildIntegrationCore';
import { FullBuildIntegrationPanel } from './FullBuildIntegrationPanel';

type StreamStatus = 'connecting' | 'live' | 'paused' | 'reconnecting' | 'offline';

const SOURCE_FILTERS: ReadonlyArray<{ id: 'all' | GitHubFeedSource; label: string }> = [
  { id: 'all', label: 'All Sources' },
  { id: 'github', label: 'GitHub' },
  { id: 'module', label: 'Build Modules' },
  { id: 'build', label: 'Snapshots' },
  { id: 'agency', label: 'Agency Feed' },
];

const KIND_FILTERS: ReadonlyArray<{ id: 'all' | GitHubFeedEventKind; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'commit', label: 'Commits' },
  { id: 'workflow', label: 'CI Runs' },
  { id: 'release', label: 'Releases' },
  { id: 'pull-request', label: 'PRs' },
  { id: 'issue', label: 'Issues' },
  { id: 'webhook', label: 'Webhooks' },
  { id: 'module', label: 'Modules' },
  { id: 'build', label: 'Snapshots' },
  { id: 'agency', label: 'Agency' },
];

function severityBadgeClass(severity: GitHubFeedSeverity): string {
  switch (severity) {
    case 'success':
      return 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300';
    case 'warning':
      return 'bg-amber-950/70 border-amber-500/40 text-amber-300';
    case 'error':
      return 'bg-rose-950/70 border-rose-500/40 text-rose-300';
    default:
      return 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300';
  }
}

function sourceBadgeClass(source: GitHubFeedSource): string {
  switch (source) {
    case 'github':
      return 'text-indigo-300';
    case 'module':
      return 'text-cyan-300';
    case 'build':
      return 'text-emerald-300';
    case 'agency':
      return 'text-rose-300';
  }
}

function KindIcon({ kind }: { kind: GitHubFeedEventKind }) {
  switch (kind) {
    case 'commit':
      return <GitCommitHorizontal className="w-4 h-4 text-indigo-400 shrink-0" />;
    case 'workflow':
      return <Workflow className="w-4 h-4 text-cyan-400 shrink-0" />;
    case 'release':
      return <Tag className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'webhook':
      return <Webhook className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'module':
      return <Layers className="w-4 h-4 text-cyan-400 shrink-0" />;
    case 'build':
      return <Package className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'agency':
      return <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />;
    default:
      return <Activity className="w-4 h-4 text-slate-300 shrink-0" />;
  }
}

function streamStatusMeta(status: StreamStatus) {
  switch (status) {
    case 'live':
      return {
        label: 'Live Auto Feed Connected',
        dotClass: 'bg-emerald-400 animate-pulse',
        textClass: 'text-emerald-300',
      };
    case 'connecting':
      return {
        label: 'Connecting Stream…',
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
        label: 'Stream Paused',
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-300',
      };
    case 'offline':
      return {
        label: 'Offline Mode',
        dotClass: 'bg-rose-400',
        textClass: 'text-rose-300',
      };
  }
}

export const GitHubBuildFeedHub: React.FC = () => {
  const [config, setConfig] = useState<GitHubFeedConfig>({ ...DEFAULT_GITHUB_FEED_CONFIG });
  const [repoInput, setRepoInput] = useState(DEFAULT_GITHUB_FEED_CONFIG.repoSlug);
  const [items, setItems] = useState<GitHubBuildFeedItem[]>([]);
  const [feedStatus, setFeedStatus] = useState<GitHubFeedStatusSnapshot>({
    tokenConfigured: false,
    webhookSecretConfigured: false,
    lastSyncAtIso: null,
    lastSyncOk: null,
    lastSyncMessage: 'Connecting to combined feed stream…',
    rateLimitRemaining: null,
    rateLimitResetIso: null,
    nextPollAtIso: null,
    isPolling: false,
  });
  const [bundle, setBundle] = useState<BuildBundleSnapshot | null>(null);
  const [buildInventory, setBuildInventory] = useState<FullBuildInventory | null>(null);
  const [activeWatchers, setActiveWatchers] = useState(1);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');
  const [streamPaused, setStreamPaused] = useState(false);

  // Filters
  const [sourceFilter, setSourceFilter] = useState<'all' | GitHubFeedSource>('all');
  const [kindFilter, setKindFilter] = useState<'all' | GitHubFeedEventKind>('all');
  const [query, setQuery] = useState('');

  // Actions & forms
  const [buildNote, setBuildNote] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isLoggingBuild, setIsLoggingBuild] = useState(false);
  const [isIntegratingAll, setIsIntegratingAll] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [confirmClearArmed, setConfirmClearArmed] = useState(false);

  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repoInitializedRef = useRef(false);

  const webhookUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/api/github-feed/webhook';
    return `${window.location.origin}/api/github-feed/webhook`;
  }, []);

  const applySnapshot = (data: any) => {
    if (!data || typeof data !== 'object') return;
    if (data.config) {
      const normalized = normalizeGitHubFeedConfig(data.config);
      setConfig(normalized);
      if (!repoInitializedRef.current) {
        setRepoInput(normalized.repoSlug);
        repoInitializedRef.current = true;
      }
    }
    if (Array.isArray(data.items)) {
      setItems(data.items);
    }
    if (data.status) {
      setFeedStatus(data.status);
    }
    if (data.bundle) {
      setBundle(data.bundle);
    }
    if (data.buildInventory) {
      setBuildInventory(data.buildInventory);
    }
    if (typeof data.activeWatchers === 'number') {
      setActiveWatchers(data.activeWatchers);
    }
  };

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, []);

  // Cross-tab sync
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel(GITHUB_FEED_BROADCAST_CHANNEL);
    broadcastRef.current = channel;
    channel.onmessage = (msg) => {
      if (msg.data?.kind === 'snapshot' && msg.data.snapshot) {
        applySnapshot(msg.data.snapshot);
      }
    };
    return () => {
      channel.close();
      broadcastRef.current = null;
    };
  }, []);

  // Live SSE feed subscription
  useEffect(() => {
    if (streamPaused) {
      setStreamStatus('paused');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStreamStatus('offline');
      return;
    }
    if (typeof window === 'undefined' || !('EventSource' in window)) {
      setStreamStatus('offline');
      return;
    }

    let closed = false;
    setStreamStatus('connecting');
    const es = new EventSource('/api/github-feed/stream');

    es.addEventListener('snapshot', (e) => {
      if (closed) return;
      try {
        setStreamStatus('live');
        applySnapshot(JSON.parse((e as MessageEvent).data));
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('feed-update', (e) => {
      if (closed) return;
      try {
        setStreamStatus('live');
        applySnapshot(JSON.parse((e as MessageEvent).data));
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('subscribers', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        if (typeof data.activeWatchers === 'number') {
          setActiveWatchers(data.activeWatchers);
        }
      } catch {
        // Ignore
      }
    });

    es.addEventListener('heartbeat', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setStreamStatus('live');
        if (typeof data.activeWatchers === 'number') {
          setActiveWatchers(data.activeWatchers);
        }
      } catch {
        // Ignore
      }
    });

    es.onerror = () => {
      if (closed) return;
      setStreamStatus(
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'reconnecting'
      );
    };

    const handleOnline = () => {
      if (!closed && !streamPaused) setStreamStatus('reconnecting');
    };
    const handleOffline = () => {
      if (!closed) setStreamStatus('offline');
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

  const summary = useMemo(() => summarizeGitHubBuildFeed(items), [items]);
  const filteredItems = useMemo(
    () => filterGitHubBuildFeed(items, sourceFilter, kindFilter, query),
    [items, sourceFilter, kindFilter, query]
  );

  const handleSaveAndSync = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const parsed = parseGitHubRepoSlug(repoInput);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    setIsSavingConfig(true);
    try {
      const cfgRes = await fetch('/api/github-feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...config, repoSlug: parsed.slug }),
      });
      const cfgData = await cfgRes.json();
      if (!cfgRes.ok || !cfgData.ok) {
        setErrorMsg(cfgData.error || 'Could not save GitHub feed configuration.');
        return;
      }
      setRepoInput(parsed.slug);
      repoInitializedRef.current = true;
      if (cfgData.snapshot) applySnapshot(cfgData.snapshot);

      const syncRes = await fetch('/api/github-feed/sync', { method: 'POST' });
      const syncData = await syncRes.json();
      if (syncData.snapshot) {
        applySnapshot(syncData.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: syncData.snapshot });
      }
      if (syncData.ok) {
        setStatusMsg(
          `Synced ${syncData.fetchedCount || 0} event(s) from ${parsed.slug} (${syncData.newCount || 0} new).`
        );
      } else {
        setErrorMsg(syncData.error || 'GitHub sync returned no events.');
      }
    } catch {
      setErrorMsg('Could not reach the server to save and sync the GitHub feed.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleManualSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/github-feed/sync', { method: 'POST' });
      const data = await res.json();
      if (data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      }
      if (data.ok) {
        setStatusMsg(
          data.skipped
            ? 'A GitHub sync is already in progress.'
            : `Fetched ${data.fetchedCount || 0} GitHub event(s) (${data.newCount || 0} new).`
        );
      } else {
        setErrorMsg(data.error || 'GitHub sync failed.');
      }
    } catch {
      setErrorMsg('Could not reach server for GitHub sync.');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateToggle = async (patch: Partial<GitHubFeedConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/github-feed/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const data = await res.json();
      if (data.ok && data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      }
    } catch {
      setErrorMsg('Could not persist feed preference on server.');
    }
  };

  const handleLogBuildCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingBuild) return;
    setIsLoggingBuild(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/github-feed/build-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: buildNote.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not log build checkpoint.');
        return;
      }
      setBuildNote('');
      if (data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      }
      setStatusMsg('Logged a new local build checkpoint to the automatic feed.');
    } catch {
      setErrorMsg('Could not reach server to log build checkpoint.');
    } finally {
      setIsLoggingBuild(false);
    }
  };

  const handleCopyWebhook = () => {
    navigator.clipboard?.writeText(webhookUrl).catch(() => {});
    setCopiedWebhook(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedWebhook(false), 2000);
    setStatusMsg('Copied GitHub webhook receiver URL.');
  };

  const handleClearFeed = async () => {
    if (!confirmClearArmed) {
      setConfirmClearArmed(true);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => setConfirmClearArmed(false), 5000);
      return;
    }
    setConfirmClearArmed(false);
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    try {
      const res = await fetch('/api/github-feed/clear', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.ok && data.snapshot) {
        applySnapshot(data.snapshot);
        setStatusMsg('Cleared combined feed history.');
      }
    } catch {
      setErrorMsg('Could not clear feed history.');
    }
  };

  const handleIntegrateAll = async () => {
    if (isIntegratingAll) return;
    setIsIntegratingAll(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/github-feed/integrate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncGitHub: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not integrate all build modules.');
        return;
      }
      if (data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      }
      const totalFiles = data.inventory?.totals?.totalSourceFiles ?? 0;
      const totalRoutes = data.inventory?.totals?.apiRoutes ?? 0;
      setStatusMsg(
        `Integrated ${totalFiles} workspace files and ${totalRoutes} API endpoints with ${config.repoSlug}.`
      );
    } catch {
      setErrorMsg('Could not reach server to integrate all build modules.');
    } finally {
      setIsIntegratingAll(false);
    }
  };

  const handleFilterByDomain = (domainLabel: string) => {
    setSourceFilter('all');
    setKindFilter('all');
    setQuery(domainLabel);
    const el = document.getElementById('github-build-timeline-heading');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const conn = streamStatusMeta(streamStatus);

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* Header & KPI Strip */}
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${conn.textClass}`}>
                <span className={`w-2 h-2 rounded-full ${conn.dotClass}`} aria-hidden="true" />
                {conn.label}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300 tabular-nums">
                {activeWatchers} watcher{activeWatchers === 1 ? '' : 's'}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-indigo-300">{config.repoSlug}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">
                {config.autoSyncEnabled ? `Auto-sync ${config.pollIntervalSec}s` : 'Auto-sync off'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 text-balance">
              <GitBranch className="w-6 h-6 text-cyan-400 shrink-0" />
              <span>GitHub &amp; Build Automatic Feed</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              Combines live GitHub repository activity (commits, CI workflow runs, releases, issues,
              and verified webhooks) with local build snapshots and agency feed updates in one
              real-time stream.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing || feedStatus.isPolling}
              className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing || feedStatus.isPolling ? 'animate-spin' : ''}`} />
              <span>{isSyncing || feedStatus.isPolling ? 'Syncing…' : 'Sync Now'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStreamPaused((prev) => !prev)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {streamPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-slate-400" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleClearFeed}
              className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                confirmClearArmed
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmClearArmed ? 'Confirm Clear' : 'Clear Feed'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Combined Events</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">
              {summary.total}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.githubCount} GitHub · {summary.moduleCount} mod · {summary.buildCount} snap · {summary.agencyCount} agency
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">GitHub Activity</div>
            <div className="text-lg font-bold font-mono tabular-nums text-indigo-300">
              {summary.commitCount} commits
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.workflowCount} CI · {summary.releaseCount} releases
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Local Build Bundle</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
              {bundle?.distPresent ? formatBytesCompact(bundle.distSizeBytes) : 'Pending'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {bundle?.distPresent
                ? `${bundle.distFilesCount} files · v${bundle.packageVersion}`
                : 'No compiled dist/ yet'}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Alerts / Sync Health</div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                summary.errorCount > 0 || feedStatus.lastSyncOk === false
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }`}
            >
              {feedStatus.lastSyncOk === false
                ? 'Sync Notice'
                : summary.errorCount > 0
                ? `${summary.errorCount} failed`
                : 'Healthy'}
            </div>
            <div className="text-xs text-slate-500 truncate" title={feedStatus.lastSyncMessage}>
              {feedStatus.rateLimitRemaining !== null
                ? `${feedStatus.rateLimitRemaining} API req left`
                : feedStatus.tokenConfigured
                ? 'Token configured'
                : 'Public API mode'}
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

      {/* Split Controls: GitHub Auto-Sync Config + Build Checkpoint & Webhook */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="github-config-heading"
          className="lg:col-span-7 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-800 pb-3 space-y-1">
            <h3 id="github-config-heading" className="text-base font-bold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Automatic GitHub Sync Settings</span>
            </h3>
            <p className="text-xs text-slate-400">
              {feedStatus.lastSyncMessage}
              {feedStatus.lastSyncAtIso
                ? ` · Last sync ${new Date(feedStatus.lastSyncAtIso).toLocaleTimeString()}`
                : ''}
            </p>
          </div>

          <form onSubmit={handleSaveAndSync} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <label className="block sm:col-span-6 space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">GitHub Repository (owner/repo)</span>
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="vitejs/vite"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                />
              </label>

              <label className="block sm:col-span-3 space-y-1.5 text-xs">
                <span className="text-slate-300 font-medium">Poll Interval</span>
                <select
                  value={config.pollIntervalSec}
                  onChange={(e) =>
                    void updateToggle({
                      pollIntervalSec: Number(e.target.value) as (typeof ALLOWED_POLL_INTERVALS)[number],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  <option value={15}>Every 15s</option>
                  <option value={30}>Every 30s</option>
                  <option value={60}>Every 60s</option>
                  <option value={300}>Every 5m</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={isSavingConfig}
                className="sm:col-span-3 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isSavingConfig ? 'Saving…' : 'Save & Sync'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoSyncEnabled}
                  onChange={(e) => void updateToggle({ autoSyncEnabled: e.target.checked })}
                  className="accent-emerald-500"
                />
                <span>Auto-Sync</span>
              </label>
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeCommits}
                  onChange={(e) => void updateToggle({ includeCommits: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Commits</span>
              </label>
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeWorkflows}
                  onChange={(e) => void updateToggle({ includeWorkflows: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>CI Runs</span>
              </label>
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeReleases}
                  onChange={(e) => void updateToggle({ includeReleases: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Releases</span>
              </label>
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeIssues}
                  onChange={(e) => void updateToggle({ includeIssues: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Issues / PRs</span>
              </label>
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeModuleEvents}
                  onChange={(e) => void updateToggle({ includeModuleEvents: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Bridge All Modules</span>
              </label>
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeAgencyEvents}
                  onChange={(e) => void updateToggle({ includeAgencyEvents: e.target.checked })}
                  className="accent-rose-500"
                />
                <span>Bridge Agency Feed</span>
              </label>
            </div>
          </form>
        </section>

        <section
          aria-labelledby="build-webhook-heading"
          className="lg:col-span-5 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-800 pb-3 space-y-1">
            <h3 id="build-webhook-heading" className="text-base font-bold text-white flex items-center gap-2">
              <Webhook className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Build Checkpoint &amp; Webhook</span>
            </h3>
            <p className="text-xs text-slate-400">
              Record a live build snapshot or point a GitHub webhook at this endpoint.
            </p>
          </div>

          <form onSubmit={handleLogBuildCheckpoint} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="Build checkpoint note"
              value={buildNote}
              onChange={(e) => setBuildNote(e.target.value)}
              placeholder="Optional build note (e.g. Release candidate)"
              maxLength={110}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={isLoggingBuild}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isLoggingBuild ? 'Logging…' : 'Log Build'}</span>
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t border-slate-800 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-medium">Signed Webhook Endpoint</span>
              <span
                className={`text-[11px] font-mono ${
                  feedStatus.webhookSecretConfigured ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {feedStatus.webhookSecretConfigured ? 'Secret Ready' : 'Secret Required'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-cyan-300 font-mono">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedWebhook ? (
                  <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Configure <span className="font-mono text-slate-400">GITHUB_TOKEN</span> for private
              repos or higher API limits, and{' '}
              <span className="font-mono text-slate-400">GITHUB_WEBHOOK_SECRET</span> in server
              Secrets to accept signed pushes.
            </p>
          </div>
        </section>
      </div>

      {/* Full-Build Integration Matrix */}
      <FullBuildIntegrationPanel
        inventory={buildInventory}
        repoSlug={config.repoSlug}
        webhookUrl={webhookUrl}
        isIntegrating={isIntegratingAll}
        onIntegrateAll={() => void handleIntegrateAll()}
        onFilterByDomain={handleFilterByDomain}
      />

      {/* Combined Automatic Timeline */}
      <section
        aria-labelledby="github-build-timeline-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="github-build-timeline-heading" className="text-base font-bold text-white">
            Live Combined Feed{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums font-normal">
              ({filteredItems.length} of {items.length})
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter combined feed by event type"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | GitHubFeedEventKind)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              {KIND_FILTERS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search combined GitHub and build feed"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search commits, CI, build..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-56"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter feed by source">
          {SOURCE_FILTERS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={sourceFilter === opt.id}
              onClick={() => setSourceFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                sourceFilter === opt.id
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {filteredItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No feed events match your current filters. Click <strong className="text-slate-200">Sync Now</strong> or log a build checkpoint to populate the stream.
          </div>
        ) : (
          <ul
            aria-label="Combined GitHub and build feed events"
            className="divide-y divide-slate-800/80 max-h-[540px] overflow-y-auto pr-1"
          >
            {filteredItems.map((item) => (
              <li
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 text-xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">
                    <KindIcon kind={item.kind} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px]">
                      <span className={`font-semibold uppercase ${sourceBadgeClass(item.source)}`}>
                        {item.source}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] uppercase ${severityBadgeClass(
                          item.severity
                        )}`}
                      >
                        {formatFeedKindLabel(item.kind)}
                      </span>
                      <span className="text-slate-400">{item.repo}</span>
                      <span className="text-slate-500">{item.refLabel}</span>
                    </div>
                    <div className="text-sm font-semibold text-white break-words">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-400 break-words">
                      {item.summary} · <span className="text-slate-300">{item.author}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1.5 shrink-0 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                  <span>{new Date(item.timestampIso).toLocaleTimeString()}</span>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
