import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sliders,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  TACTICAL_GRID_STORAGE_KEY,
  buildTacticalGridExport,
  createInitialTacticalGridState,
  filterTacticalGrid,
  mergeLiveServerTelemetry,
  normalizeTacticalGridState,
  recordFirewallProbe,
  rotateKeyTile,
  setFirewallPosture,
  setFirewallRuleMode,
  setStreamStatus,
  summarizeTacticalGrid,
  type CryptoKeyTile,
  type EncryptedStreamRecord,
  type FirewallMode,
  type FirewallPosture,
  type FirewallRule,
  type GridSectionFilter,
  type StreamStatus,
  type TacticalGridState,
} from '../utils/tacticalGridCore';

type SelectedEntity =
  | { kind: 'firewall'; id: string }
  | { kind: 'key'; id: string }
  | { kind: 'stream'; id: string }
  | null;

const FIREWALL_MODE_STYLES: Record<FirewallMode, { text: string; dot: string; label: string }> = {
  enforcing: { text: 'text-emerald-300', dot: 'bg-emerald-400', label: 'Enforcing' },
  blocking: { text: 'text-cyan-300', dot: 'bg-cyan-400', label: 'Blocking' },
  monitoring: { text: 'text-amber-300', dot: 'bg-amber-400', label: 'Monitoring' },
  disabled: { text: 'text-rose-300', dot: 'bg-rose-400', label: 'Disabled' },
};

const KEY_STATUS_STYLES: Record<CryptoKeyTile['status'], { text: string; dot: string; label: string }> = {
  healthy: { text: 'text-emerald-300', dot: 'bg-emerald-400', label: 'Healthy' },
  rotating: { text: 'text-cyan-300', dot: 'bg-cyan-400', label: 'Auto-Rotating' },
  expiring: { text: 'text-amber-300', dot: 'bg-amber-400', label: 'Expiring Soon' },
  standby: { text: 'text-slate-400', dot: 'bg-slate-500', label: 'Standby' },
};

const STREAM_STATUS_STYLES: Record<StreamStatus, { text: string; dot: string; label: string }> = {
  active: { text: 'text-emerald-300', dot: 'bg-emerald-400', label: 'Active' },
  isolated: { text: 'text-rose-300', dot: 'bg-rose-400', label: 'Isolated' },
  paused: { text: 'text-amber-300', dot: 'bg-amber-400', label: 'Paused' },
  degraded: { text: 'text-orange-300', dot: 'bg-orange-400', label: 'Degraded' },
};

async function fetchJsonSafe(url: string): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, any>) : null;
  } catch {
    return null;
  }
}

export const TacticalGridHub: React.FC = () => {
  const [gridState, setGridState] = useState<TacticalGridState>(() => {
    const raw = loadSavedState<unknown>(TACTICAL_GRID_STORAGE_KEY, null);
    return normalizeTacticalGridState(raw);
  });

  const [section, setSection] = useState<GridSectionFilter>('all');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<SelectedEntity>({ kind: 'firewall', id: 'fw-line-gate' });
  const [isSyncing, setIsSyncing] = useState(false);
  const [rotatingKeyId, setRotatingKeyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const resetTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const didInitialSyncRef = useRef(false);

  useEffect(() => {
    saveState(TACTICAL_GRID_STORAGE_KEY, gridState);
  }, [gridState]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const syncLiveTelemetry = useCallback(async (quiet = false) => {
    setIsSyncing(true);
    try {
      const results = await Promise.allSettled([
        fetchJsonSafe('/api/gov-tracker/status'),
        fetchJsonSafe('/api/voice-scrambler/status'),
        fetchJsonSafe('/api/vpn/status'),
        fetchJsonSafe('/api/rf/status'),
        fetchJsonSafe('/api/gov-comms/status'),
        fetchJsonSafe('/api/unified-ai/status'),
      ]);

      const read = (idx: number) =>
        results[idx].status === 'fulfilled' ? results[idx].value : null;

      const payload = {
        govTracker: read(0),
        voiceScrambler: read(1),
        vpn: read(2),
        rf: read(3),
        govComms: read(4),
        unifiedAi: read(5),
      };

      const liveCount = Object.values(payload).filter(Boolean).length;

      setGridState((prev) => mergeLiveServerTelemetry(prev, payload));
      if (!quiet) {
        setNotice(
          liveCount === 6
            ? 'Synced live telemetry from all 6 backend endpoints.'
            : liveCount > 0
              ? `Partial sync: ${liveCount}/6 backend endpoints responded; remaining tiles show local state.`
              : 'No live backend telemetry reachable; displaying local tactical state.'
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!didInitialSyncRef.current) {
      didInitialSyncRef.current = true;
      void syncLiveTelemetry(true);
    }
  }, [syncLiveTelemetry]);

  const summary = useMemo(() => summarizeTacticalGrid(gridState), [gridState]);

  const filtered = useMemo(
    () => filterTacticalGrid(gridState, { section, query, statusFilter }),
    [gridState, section, query, statusFilter]
  );

  const selectedRule: FirewallRule | null =
    selected?.kind === 'firewall'
      ? gridState.rules.find((r) => r.id === selected.id) || null
      : null;

  const selectedKey: CryptoKeyTile | null =
    selected?.kind === 'key'
      ? gridState.keys.find((k) => k.id === selected.id) || null
      : null;

  const selectedStream: EncryptedStreamRecord | null =
    selected?.kind === 'stream'
      ? gridState.streams.find((s) => s.id === selected.id) || null
      : null;

  const handleCopy = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExport = () => {
    const json = buildTacticalGridExport(gridState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-tactical-grid-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice('Exported non-secret Tactical Grid snapshot JSON.');
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    setConfirmReset(false);
    setGridState(createInitialTacticalGridState());
    setSelected({ kind: 'firewall', id: 'fw-line-gate' });
    setNotice('Tactical Grid reset to baseline state.');
  };

  const handleRotateKey = async (tile: CryptoKeyTile) => {
    setRotatingKeyId(tile.id);
    try {
      if (tile.rotationEndpoint === 'gov-tracker') {
        const res = await fetch('/api/gov-tracker/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rotateEpoch: true }),
        });
        if (res.ok) {
          const data = await res.json();
          const epoch = data?.config?.keyEpoch;
          const fingerprint = data?.config?.keyFingerprint;
          setGridState((prev) =>
            rotateKeyTile(prev, tile.id, {
              epoch: typeof epoch === 'number' ? epoch : undefined,
              fingerprint: typeof fingerprint === 'string' ? fingerprint : undefined,
              source: 'live',
            })
          );
          setNotice(`${tile.label} rotated live on server (E${epoch ?? tile.epoch + 1}).`);
          return;
        }
      } else if (tile.rotationEndpoint === 'voice-scrambler') {
        const res = await fetch('/api/voice-scrambler/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rotateSeed: true }),
        });
        if (res.ok) {
          const data = await res.json();
          const epoch = data?.config?.epoch;
          setGridState((prev) =>
            rotateKeyTile(prev, tile.id, {
              epoch: typeof epoch === 'number' ? epoch : undefined,
              source: 'live',
            })
          );
          setNotice(`${tile.label} seed rotated live on server (E${epoch ?? tile.epoch + 1}).`);
          return;
        }
      } else if (tile.rotationEndpoint === 'vpn') {
        const res = await fetch('/api/vpn/rotate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneLine: '512-568-4013', trigger: 'manual-rotate' }),
        });
        if (res.ok) {
          const data = await res.json();
          const rotCount = data?.state?.rotationCount;
          const fp = data?.state?.publicKeyFingerprint ?? data?.state?.keyFingerprint;
          setGridState((prev) =>
            rotateKeyTile(prev, tile.id, {
              epoch: typeof rotCount === 'number' ? rotCount : undefined,
              fingerprint: typeof fp === 'string' ? fp : undefined,
              source: 'live',
            })
          );
          setNotice(`${tile.label} rotated live via VPN endpoint.`);
          return;
        }
      }

      setGridState((prev) => rotateKeyTile(prev, tile.id, { source: 'simulated' }));
      setNotice(
        tile.rotationEndpoint === 'local'
          ? `${tile.label} rotated in local metadata simulation (E${tile.epoch + 1}).`
          : `Live rotation endpoint unavailable; bumped ${tile.label} locally.`
      );
    } catch {
      setGridState((prev) => rotateKeyTile(prev, tile.id, { source: 'simulated' }));
      setNotice(`Live rotation failed; updated ${tile.label} in local simulation.`);
    } finally {
      setRotatingKeyId(null);
    }
  };

  const statusOptions = useMemo(() => {
    if (section === 'firewall') {
      return ['all', 'enforcing', 'blocking', 'monitoring', 'disabled'];
    }
    if (section === 'keys') {
      return ['all', 'healthy', 'rotating', 'expiring', 'standby'];
    }
    if (section === 'streams') {
      return ['all', 'active', 'isolated', 'paused', 'degraded'];
    }
    return ['all', 'enforcing', 'blocking', 'monitoring', 'healthy', 'rotating', 'expiring', 'active', 'isolated', 'paused'];
  }, [section]);

  const telemetryLabel =
    gridState.telemetry.mode === 'live'
      ? `Live Telemetry (${gridState.telemetry.liveSources.length}/6)`
      : gridState.telemetry.mode === 'partial'
        ? `Partial Telemetry (${gridState.telemetry.liveSources.length}/6 Live)`
        : 'Local Baseline Mode';

  return (
    <section
      aria-label="Interactive Tactical Grid"
      className="bg-slate-950 text-slate-100 border border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Top Header */}
      <div className="p-4 sm:p-6 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-50 flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>Interactive Tactical Grid</span>
            </h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {telemetryLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Unified firewall policy matrix, non-secret cryptographic key metadata, and encrypted connection streams bound to line{' '}
            <span className="font-mono text-slate-200 tabular-nums">512-568-4013</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void syncLiveTelemetry(false)}
            disabled={isSyncing}
            className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Telemetry'}</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleResetClick}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              confirmReset
                ? 'bg-rose-950/70 border-rose-500/70 text-rose-200'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Confirm Reset?' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Inline Status Notice */}
      {notice && (
        <div
          role="status"
          className="px-4 sm:px-6 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-200"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-slate-400 hover:text-slate-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-800 divide-y lg:divide-y-0 divide-x divide-slate-800">
        <div className="p-4 sm:p-5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Firewall Posture
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-50 capitalize font-mono">
              {gridState.posture}
            </span>
            <span className="text-xs font-mono text-emerald-300 tabular-nums">
              {summary.enforcingRules + summary.blockingRules}/{summary.totalRules} active
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
            Security Index: {summary.securityIndex}/100
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Cryptographic Keys
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-50 font-mono tabular-nums">
              {summary.healthyKeys}/{summary.totalKeys}
            </span>
            <span className="text-xs font-mono text-cyan-300 tabular-nums">
              {summary.liveKeys} live
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
            {summary.expiringKeys > 0
              ? `${summary.expiringKeys} expiring soon`
              : 'All slots healthy'}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Encrypted Streams
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-50 font-mono tabular-nums">
              {summary.activeStreams}/{summary.totalStreams}
            </span>
            <span className="text-xs font-mono text-slate-300 tabular-nums">
              {summary.avgLatencyMs} ms avg
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
            {summary.totalThroughputKbps.toLocaleString()} kbps · {summary.isolatedStreams} isolated
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Blocked / Allowed
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-amber-300 font-mono tabular-nums">
              {summary.totalBlocked.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-400">blocked</span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
            {summary.totalAllowed.toLocaleString()} allowed (sim counters)
          </div>
        </div>
      </div>

      {/* Controls Bar: Posture Switcher + Filter + Search */}
      <div className="p-4 sm:px-6 border-b border-slate-800 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 bg-slate-900/40">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-slate-700 rounded-lg overflow-hidden" role="group" aria-label="Grid sections">
            {(
              [
                ['all', 'All Grid'],
                ['firewall', `Firewall (${gridState.rules.length})`],
                ['keys', `Keys (${gridState.keys.length})`],
                ['streams', `Streams (${gridState.streams.length})`],
              ] as Array<[GridSectionFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSection(key);
                  setStatusFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors border-r border-slate-700 last:border-r-0 ${
                  section === key
                    ? 'bg-slate-100 text-slate-950'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 ml-0 sm:ml-2">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <label htmlFor="tactical-posture-select" className="text-xs text-slate-400">
              Posture:
            </label>
            <select
              id="tactical-posture-select"
              value={gridState.posture}
              onChange={(e) => {
                const next = e.target.value as FirewallPosture;
                setGridState((prev) => setFirewallPosture(prev, next));
                setNotice(`Firewall posture updated to ${next.toUpperCase()}.`);
              }}
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 cursor-pointer focus:outline-none focus:border-cyan-500"
            >
              <option value="balanced">Balanced</option>
              <option value="strict">Strict</option>
              <option value="lockdown">Lockdown</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter rules, keys, ciphers, lines..."
              aria-label="Filter tactical grid"
              className="w-full sm:w-64 pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer focus:outline-none focus:border-cyan-500"
          >
            {statusOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'all' ? 'All statuses' : opt.charAt(0).toUpperCase() + opt.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content: 3-Band Tactical Grid + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        <div className="xl:col-span-8 divide-y divide-slate-800 border-b xl:border-b-0 xl:border-r border-slate-800">
          {/* Band 1: Active Firewall Status Grid */}
          {(section === 'all' || section === 'firewall') && (
            <div className="p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Active Firewall Status Grid</span>
                </h3>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {filtered.rules.length} of {gridState.rules.length} rules
                </span>
              </div>

              {filtered.rules.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 border border-dashed border-slate-800 rounded-lg text-center">
                  No firewall rules match the current filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filtered.rules.map((rule) => {
                    const style = FIREWALL_MODE_STYLES[rule.mode];
                    const isSelected = selected?.kind === 'firewall' && selected.id === rule.id;
                    return (
                      <div
                        key={rule.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelected({ kind: 'firewall', id: rule.id })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelected({ kind: 'firewall', id: rule.id });
                          }
                        }}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 border-cyan-500/80'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-100 truncate">
                              {rule.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                              {rule.zone} · {rule.protocol} · {rule.portOrChannel}
                            </div>
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono shrink-0 ${style.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                            {style.label}
                          </span>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            BLK {rule.blockedCount.toLocaleString()} · ALW {rule.allowedCount.toLocaleString()}
                          </div>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() =>
                                setGridState((prev) => setFirewallRuleMode(prev, rule.id))
                              }
                              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 cursor-pointer"
                            >
                              Cycle
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setGridState((prev) => recordFirewallProbe(prev, rule.id))
                              }
                              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-cyan-300 cursor-pointer"
                            >
                              Probe
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Band 2: Cryptographic Keys Grid */}
          {(section === 'all' || section === 'keys') && (
            <div className="p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-cyan-400" />
                  <span>Cryptographic Keys Matrix</span>
                </h3>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {filtered.keys.length} of {gridState.keys.length} slots (fingerprints only)
                </span>
              </div>

              {filtered.keys.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 border border-dashed border-slate-800 rounded-lg text-center">
                  No cryptographic key slots match the current filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filtered.keys.map((tile) => {
                    const style = KEY_STATUS_STYLES[tile.status];
                    const isSelected = selected?.kind === 'key' && selected.id === tile.id;
                    const isRotating = rotatingKeyId === tile.id;
                    return (
                      <div
                        key={tile.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelected({ kind: 'key', id: tile.id })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelected({ kind: 'key', id: tile.id });
                          }
                        }}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 border-cyan-500/80'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-100 truncate">
                              {tile.label}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                              {tile.algorithm} · {tile.keySizeBits}-bit
                            </div>
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono shrink-0 ${style.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                            {style.label}
                          </span>
                        </div>

                        <div className="mt-2 font-mono text-xs text-cyan-200 truncate">
                          {tile.fingerprint}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            E{tile.epoch} · TTL {tile.ttlMinutes}m · {tile.source === 'live' ? 'Live' : 'Sim'}
                          </div>
                          <button
                            type="button"
                            disabled={isRotating}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRotateKey(tile);
                            }}
                            className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 border border-slate-700 text-[11px] text-amber-300 cursor-pointer"
                          >
                            {isRotating ? 'Rotating...' : 'Rotate'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Band 3: Encrypted Connection Streams Grid */}
          {(section === 'all' || section === 'streams') && (
            <div className="p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <span>Encrypted Connection Streams</span>
                </h3>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {filtered.streams.length} of {gridState.streams.length} streams
                </span>
              </div>

              {filtered.streams.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 border border-dashed border-slate-800 rounded-lg text-center">
                  No encrypted streams match the current filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filtered.streams.map((stream) => {
                    const style = STREAM_STATUS_STYLES[stream.status];
                    const isSelected = selected?.kind === 'stream' && selected.id === stream.id;
                    return (
                      <div
                        key={stream.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelected({ kind: 'stream', id: stream.id })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelected({ kind: 'stream', id: stream.id });
                          }
                        }}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 border-cyan-500/80'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-100 truncate">
                              {stream.label}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                              {stream.cipherSuite}
                            </div>
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono shrink-0 ${style.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                            {style.label}
                          </span>
                        </div>

                        <div className="mt-2 text-[11px] font-mono text-slate-300 truncate">
                          {stream.endpoint} · {stream.lineBinding}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            {stream.throughputKbps} kbps · {stream.latencyMs} ms ·{' '}
                            {stream.source === 'live' ? 'Live' : 'Sim'}
                          </div>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {stream.status === 'active' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setGridState((prev) => setStreamStatus(prev, stream.id, 'paused'))
                                  }
                                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-amber-300 cursor-pointer flex items-center gap-1"
                                >
                                  <Pause className="w-3 h-3" />
                                  Pause
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setGridState((prev) => setStreamStatus(prev, stream.id, 'isolated'))
                                  }
                                  className="px-2 py-1 rounded bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-600/60 text-[11px] text-rose-300 cursor-pointer"
                                >
                                  Isolate
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setGridState((prev) => setStreamStatus(prev, stream.id, 'active'))
                                }
                                className="px-2 py-1 rounded bg-slate-900 hover:bg-emerald-950/60 border border-slate-700 hover:border-emerald-600/60 text-[11px] text-emerald-300 cursor-pointer flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" />
                                Resume
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Detail Inspector + Tactical Event Log */}
        <aside className="xl:col-span-4 flex flex-col divide-y divide-slate-800 bg-slate-900/20">
          <div className="p-4 sm:p-5 space-y-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Tile Inspector
            </div>

            {selectedRule && (
              <div className="space-y-3">
                <div>
                  <div className="text-base font-semibold text-slate-100">{selectedRule.name}</div>
                  <div className="text-xs font-mono text-slate-400 mt-0.5">
                    {selectedRule.targetLabel} · {selectedRule.direction}
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs border-t border-b border-slate-800 py-3">
                  <dt className="text-slate-400">Zone</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedRule.zone}</dd>
                  <dt className="text-slate-400">Protocol</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedRule.protocol}</dd>
                  <dt className="text-slate-400">Channel / Port</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedRule.portOrChannel}</dd>
                  <dt className="text-slate-400">Mode</dt>
                  <dd className={`font-mono text-right ${FIREWALL_MODE_STYLES[selectedRule.mode].text}`}>
                    {FIREWALL_MODE_STYLES[selectedRule.mode].label}
                  </dd>
                  <dt className="text-slate-400">Source</dt>
                  <dd className="font-mono text-slate-200 text-right">
                    {selectedRule.source === 'live-policy' ? 'Live API policy' : 'Local simulation'}
                  </dd>
                </dl>
                <p className="text-xs text-slate-400 leading-relaxed">{selectedRule.note}</p>
                <div className="flex flex-wrap gap-2">
                  {(['enforcing', 'blocking', 'monitoring', 'disabled'] as FirewallMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        setGridState((prev) => setFirewallRuleMode(prev, selectedRule.id, mode))
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium capitalize cursor-pointer transition-colors ${
                        selectedRule.mode === mode
                          ? 'bg-slate-100 text-slate-950 border-slate-100'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setGridState((prev) => recordFirewallProbe(prev, selectedRule.id))
                  }
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {selectedRule.mode === 'disabled' ? (
                    <ShieldOff className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  <span>Run Local Policy Probe</span>
                </button>
              </div>
            )}

            {selectedKey && (
              <div className="space-y-3">
                <div>
                  <div className="text-base font-semibold text-slate-100">{selectedKey.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{selectedKey.purpose}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-cyan-200 break-all">
                    {selectedKey.fingerprint}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedKey.id, selectedKey.fingerprint)}
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-300 cursor-pointer shrink-0"
                    aria-label="Copy key fingerprint"
                  >
                    {copiedId === selectedKey.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs border-t border-b border-slate-800 py-3">
                  <dt className="text-slate-400">Algorithm</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedKey.algorithm}</dd>
                  <dt className="text-slate-400">Epoch</dt>
                  <dd className="font-mono text-slate-200 text-right tabular-nums">E{selectedKey.epoch}</dd>
                  <dt className="text-slate-400">Key Size</dt>
                  <dd className="font-mono text-slate-200 text-right tabular-nums">{selectedKey.keySizeBits} bits</dd>
                  <dt className="text-slate-400">Rotation Cadence</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedKey.rotationInterval}</dd>
                  <dt className="text-slate-400">Telemetry Source</dt>
                  <dd className="font-mono text-slate-200 text-right">
                    {selectedKey.source === 'live' ? 'Live server API' : 'Local metadata sim'}
                  </dd>
                </dl>
                <button
                  type="button"
                  disabled={rotatingKeyId === selectedKey.id}
                  onClick={() => void handleRotateKey(selectedKey)}
                  className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {rotatingKeyId === selectedKey.id ? 'Rotating Key...' : 'Rotate Key Epoch'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500">
                  Only public/non-secret fingerprints and epochs are displayed. Private key material never leaves the server boundary.
                </p>
              </div>
            )}

            {selectedStream && (
              <div className="space-y-3">
                <div>
                  <div className="text-base font-semibold text-slate-100">{selectedStream.label}</div>
                  <div className="text-xs font-mono text-slate-400 mt-0.5 break-all">
                    {selectedStream.endpoint}
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs border-t border-b border-slate-800 py-3">
                  <dt className="text-slate-400">Cipher Suite</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedStream.cipherSuite}</dd>
                  <dt className="text-slate-400">Protocol</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedStream.protocol}</dd>
                  <dt className="text-slate-400">Line Binding</dt>
                  <dd className="font-mono text-slate-200 text-right">{selectedStream.lineBinding}</dd>
                  <dt className="text-slate-400">Integrity</dt>
                  <dd className={`font-mono text-right ${selectedStream.integrityVerified ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {selectedStream.integrityVerified ? 'Verified' : 'Check Needed'}
                  </dd>
                  <dt className="text-slate-400">Drop Rate</dt>
                  <dd className="font-mono text-slate-200 text-right tabular-nums">
                    {selectedStream.packetDropRate.toFixed(2)}%
                  </dd>
                  <dt className="text-slate-400">Telemetry Source</dt>
                  <dd className="font-mono text-slate-200 text-right">
                    {selectedStream.source === 'live' ? 'Live server API' : 'Local simulation'}
                  </dd>
                </dl>
                <p className="text-xs text-slate-400 leading-relaxed">{selectedStream.note}</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['active', 'paused', 'isolated'] as StreamStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setGridState((prev) => setStreamStatus(prev, selectedStream.id, st))
                      }
                      className={`py-1.5 rounded-lg border text-xs font-medium capitalize cursor-pointer transition-colors ${
                        selectedStream.status === st
                          ? 'bg-slate-100 text-slate-950 border-slate-100'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!selectedRule && !selectedKey && !selectedStream && (
              <p className="text-xs text-slate-500">
                Select any firewall rule, cryptographic key tile, or encrypted connection stream to inspect details and run actions.
              </p>
            )}
          </div>

          {/* Recent Tactical Events */}
          <div className="p-4 sm:p-5 space-y-2.5 flex-1">
            <div className="flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Recent Activity
              </div>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {gridState.events.length} logged
              </span>
            </div>
            <ul className="divide-y divide-slate-800/80 max-h-72 overflow-y-auto pr-1">
              {gridState.events.slice(0, 12).map((ev) => (
                <li key={ev.id} className="py-2 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                    <span className="uppercase text-cyan-400/90">{ev.category}</span>
                    <span className="tabular-nums">
                      {new Date(ev.timestampIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="text-slate-300 leading-snug">{ev.summary}</div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* Honest Data Boundary Footnote */}
      <div className="px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950 text-[11px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          Tiles tagged <span className="font-mono text-slate-300">Live</span> pull real status metadata from backend routes; tiles tagged{' '}
          <span className="font-mono text-slate-300">Sim</span> and firewall packet counters represent local in-browser simulation.
        </span>
        <span className="font-mono tabular-nums shrink-0">
          {gridState.telemetry.lastSyncIso
            ? `Last sync ${new Date(gridState.telemetry.lastSyncIso).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}`
            : 'Not yet synced'}
        </span>
      </div>
    </section>
  );
};
