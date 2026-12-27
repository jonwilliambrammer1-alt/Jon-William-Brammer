import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  SYNTHESIS_MODE_OPTIONS,
  UNIFIED_AI_HISTORY_STORAGE_KEY,
  UNIFIED_AI_MODE_STORAGE_KEY,
  UNIFIED_AI_SELECTION_STORAGE_KEY,
  UNIFIED_AI_UPDATED_EVENT,
  buildUnifiedAiRegistry,
  filterRegistryEngines,
  selectEnginesForSynthesis,
  type UnifiedAiConsensusReceipt,
  type UnifiedAiRegistrySnapshot,
  type UnifiedSynthesisMode,
} from '../utils/unifiedAiFusion';

const QUICK_DIRECTIVES: ReadonlyArray<{ label: string; mode: UnifiedSynthesisMode; directive: string }> = [
  {
    label: 'Full-Stack Autonomous Defense & Python Core Audit',
    mode: 'all-active-sync',
    directive:
      'Audit and unify our live Python autonomous coding agents, 512-568-4013 minute-rotating VPN, RF transponder fail-safes, and IRS EIN 43-3387304 governance into one prioritized action blueprint.',
  },
  {
    label: 'Multi-Developer Cloud Model Cross-Check',
    mode: 'cloud-providers-consensus',
    directive:
      'Design a fault-tolerant, zero-trust message bus combining AES-256-GCM encryption, Signal X3DH ratcheting, and real-time voice/RF override confirmation.',
  },
  {
    label: '512-568-4013 Comms, Override & RF Signal Hardening',
    mode: 'security-comms-defense',
    directive:
      'Verify how the 512-568-4013 voice & biometric override interacts with minute-rotating VPN hops, RF AFSK frame squelch, and AES-256 secure memory flush on shutdown.',
  },
];

export const UnifiedAiSingularityHub: React.FC = () => {
  const [registry, setRegistry] = useState<UnifiedAiRegistrySnapshot>(() =>
    buildUnifiedAiRegistry({})
  );
  const [loadingRegistry, setLoadingRegistry] = useState<boolean>(true);
  const [registryError, setRegistryError] = useState<string | null>(null);

  const [mode, setMode] = useState<UnifiedSynthesisMode>(() =>
    loadSavedState<UnifiedSynthesisMode>(UNIFIED_AI_MODE_STORAGE_KEY, 'all-active-sync')
  );
  const [customSelectedIds, setCustomSelectedIds] = useState<string[] | null>(() =>
    loadSavedState<string[] | null>(UNIFIED_AI_SELECTION_STORAGE_KEY, null)
  );

  const [directive, setDirective] = useState<string>('');
  const [synthesizing, setSynthesizing] = useState<boolean>(false);
  const [synthError, setSynthError] = useState<string | null>(null);

  const [history, setHistory] = useState<UnifiedAiConsensusReceipt[]>(() =>
    loadSavedState<UnifiedAiConsensusReceipt[]>(UNIFIED_AI_HISTORY_STORAGE_KEY, [])
  );
  const [activeReceiptId, setActiveReceiptId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'standby'>('all');
  const [expandedContributionId, setExpandedContributionId] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const synthAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      synthAbortRef.current?.abort();
    };
  }, []);

  const fetchLiveRegistry = useCallback(async () => {
    setLoadingRegistry(true);
    setRegistryError(null);
    try {
      const res = await fetch('/api/unified-ai/status');
      const data = await res.json();
      if (!res.ok || !data?.registry) {
        throw new Error(data?.error || 'Failed to inspect live developer AI status.');
      }
      if (!isMountedRef.current) return;
      setRegistry(data.registry as UnifiedAiRegistrySnapshot);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setRegistryError(err?.message || 'Unable to query unified AI status endpoint.');
    } finally {
      if (isMountedRef.current) {
        setLoadingRegistry(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchLiveRegistry();
  }, [fetchLiveRegistry]);

  useEffect(() => {
    saveState(UNIFIED_AI_MODE_STORAGE_KEY, mode);
  }, [mode]);

  useEffect(() => {
    saveState(UNIFIED_AI_SELECTION_STORAGE_KEY, customSelectedIds);
  }, [customSelectedIds]);

  useEffect(() => {
    saveState(UNIFIED_AI_HISTORY_STORAGE_KEY, history);
  }, [history]);

  useEffect(() => {
    const handleReset = () => {
      const latest = loadSavedState<UnifiedAiConsensusReceipt[]>(
        UNIFIED_AI_HISTORY_STORAGE_KEY,
        []
      );
      setHistory(Array.isArray(latest) ? latest : []);
      setActiveReceiptId(null);
      setSynthError(null);
      fetchLiveRegistry();
    };
    window.addEventListener(UNIFIED_AI_UPDATED_EVENT, handleReset);
    return () => {
      window.removeEventListener(UNIFIED_AI_UPDATED_EVENT, handleReset);
    };
  }, [fetchLiveRegistry]);

  const effectiveSelectedEngines = useMemo(
    () =>
      selectEnginesForSynthesis({
        registry,
        mode,
        requestedEngineIds: customSelectedIds ?? undefined,
      }),
    [registry, mode, customSelectedIds]
  );

  const selectedIdSet = useMemo(
    () => new Set(effectiveSelectedEngines.map((e) => e.id)),
    [effectiveSelectedEngines]
  );

  const filteredEngines = useMemo(
    () => filterRegistryEngines(registry.engines, searchQuery, statusFilter),
    [registry.engines, searchQuery, statusFilter]
  );

  const activeReceipt = useMemo(() => {
    if (history.length === 0) return null;
    if (activeReceiptId) {
      const found = history.find((item) => item.synthesisId === activeReceiptId);
      if (found) return found;
    }
    return history[0];
  }, [history, activeReceiptId]);

  const handleToggleEngine = (engineId: string, isLive: boolean) => {
    if (!isLive) return;
    const baseIds = new Set(effectiveSelectedEngines.map((e) => e.id));
    if (baseIds.has(engineId)) {
      baseIds.delete(engineId);
    } else {
      baseIds.add(engineId);
    }
    setCustomSelectedIds(Array.from(baseIds));
  };

  const handleSelectMode = (nextMode: UnifiedSynthesisMode) => {
    setMode(nextMode);
    setCustomSelectedIds(null);
  };

  const handleSynthesize = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = directive.trim();
    if (!clean || synthesizing) return;

    synthAbortRef.current?.abort();
    const controller = new AbortController();
    synthAbortRef.current = controller;

    setSynthesizing(true);
    setSynthError(null);

    try {
      const res = await fetch('/api/unified-ai/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directive: clean,
          mode,
          enabledEngineIds: effectiveSelectedEngines.map((eng) => eng.id),
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!isMountedRef.current) return;

      if (data?.registry) {
        setRegistry(data.registry as UnifiedAiRegistrySnapshot);
      }

      if (!res.ok || !data?.receipt) {
        throw new Error(data?.error || 'Unified AI consensus synthesis failed.');
      }

      const receipt = data.receipt as UnifiedAiConsensusReceipt;
      setHistory((prev) => {
        const next = [receipt, ...prev].slice(0, 20);
        saveState(UNIFIED_AI_HISTORY_STORAGE_KEY, next);
        return next;
      });
      setActiveReceiptId(receipt.synthesisId);
    } catch (err: any) {
      if (err?.name === 'AbortError' || !isMountedRef.current) return;
      setSynthError(err?.message || 'Unable to execute unified multi-developer synthesis.');
    } finally {
      if (isMountedRef.current) {
        setSynthesizing(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Telemetry & Status Card */}
      <div className="bg-slate-950 text-slate-100 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 text-xs font-mono uppercase tracking-widest text-emerald-400">
              <Layers className="w-4 h-4" />
              <span>Unified Multi-Developer AI Consensus Mesh</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white">
              APEX-SYNAPSE Unified AI Singularity
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              Integrates every live server-configured cloud developer API and every active
              APEX-SYNAPSE core engine into one consensus intelligence verified by AES-256-GCM and
              Signal Protocol.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchLiveRegistry}
            disabled={loadingRegistry}
            className="self-start lg:self-auto px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center space-x-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-cyan-400 ${loadingRegistry ? 'animate-spin' : ''}`} />
            <span>Refresh Live Status</span>
          </button>
        </div>

        {/* 4 Concise Telemetry KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Live Developers
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {registry.activeDevelopersCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              Verified Server Runtime
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Active / Standby Engines
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-cyan-300">
              {registry.liveEngineCount}{' '}
              <span className="text-sm text-slate-500">/ {registry.standbyEngineCount} standby</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              {registry.totalRegisteredEngines} Total Registered
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Selected Swarm Size
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-indigo-300">
              {effectiveSelectedEngines.length}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono truncate">
              Mode: {mode}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Core Runtime &amp; Seal
            </div>
            <div
              className={`mt-1 text-xl font-bold font-mono ${
                registry.masterStatus === 'online' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {registry.masterStatus === 'online' ? 'ACTIVE & LIVE' : 'OFFLINE'}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              AES-256-GCM + Signal X3DH
            </div>
          </div>
        </div>

        {registryError && (
          <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-700/60 text-xs font-mono text-rose-200 flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{registryError}</span>
          </div>
        )}
      </div>

      {/* Unified Command Composer & Synthesis Output Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Directive & Synthesis Configuration */}
        <div className="xl:col-span-5 bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold font-serif text-white flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span>Unified Directive Composer</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {effectiveSelectedEngines.length} live selected
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="unified-mode-select"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Synthesis Strategy
            </label>
            <select
              id="unified-mode-select"
              value={mode}
              onChange={(e) => handleSelectMode(e.target.value as UnifiedSynthesisMode)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
            >
              {SYNTHESIS_MODE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-400 leading-relaxed">
              {SYNTHESIS_MODE_OPTIONS.find((opt) => opt.id === mode)?.description}
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Presets
            </div>
            <div className="space-y-2">
              {QUICK_DIRECTIVES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    handleSelectMode(preset.mode);
                    setDirective(preset.directive);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-cyan-200 font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{preset.label}</span>
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSynthesize} className="space-y-3 pt-1">
            <label
              htmlFor="unified-directive-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Unified Prompt Directive
            </label>
            <textarea
              id="unified-directive-input"
              rows={5}
              value={directive}
              onChange={(e) => setDirective(e.target.value)}
              placeholder="Enter any technical, security, Python, RF communications, or enterprise directive to fuse every live developer AI into one unified answer..."
              className="w-full px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:ring-2 focus:ring-cyan-500 outline-none font-mono resize-y"
            />

            {synthError && (
              <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-700/70 text-xs font-mono text-rose-200 flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{synthError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={synthesizing || !directive.trim() || effectiveSelectedEngines.length === 0}
              className="w-full px-5 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-cyan-900/30 flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {synthesizing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Unifying {effectiveSelectedEngines.length} Live Engines...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Synthesize Unified AI Consensus</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right: Unified Consensus Output + Individual Developer Breakdown */}
        <div className="xl:col-span-7 bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-2">
              <Cpu className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base sm:text-lg font-bold font-serif text-white">
                One Unified Consensus Response
              </h3>
            </div>
            {activeReceipt && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-700/60 text-emerald-300">
                  {activeReceipt.synthesisId}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-cyan-300">
                  {activeReceipt.masterModelUsed} · {activeReceipt.totalLatencyMs}ms
                </span>
              </div>
            )}
          </div>

          {!activeReceipt ? (
            <div className="py-16 px-4 text-center space-y-3 border border-dashed border-slate-800 rounded-2xl bg-slate-900/40">
              <Activity className="w-8 h-8 text-cyan-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                Ready for Unified Multi-Developer Synthesis
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Submit a directive on the left or pick a preset. All live developer APIs and active
                APEX-SYNAPSE subsystems will compute in parallel and fuse into one verified response.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span>
                    Contributors: {activeReceipt.successfulContributors}/
                    {activeReceipt.liveEnginesEvaluated} fulfilled
                  </span>
                  <span className="inline-flex items-center space-x-1 text-emerald-400">
                    <Lock className="w-3 h-3" />
                    <span>AES-256 SHA {activeReceipt.encryption.sha256.slice(0, 12)}</span>
                  </span>
                </div>
                <div className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap font-sans">
                  {activeReceipt.unifiedResponse}
                </div>
              </div>

              {/* Per-Developer & Per-Engine Contributions */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Active Engine Contributions ({activeReceipt.contributions.length})
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {activeReceipt.contributions.map((contrib) => {
                    const isOpen = expandedContributionId === contrib.engineId;
                    return (
                      <div
                        key={contrib.engineId}
                        className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {contrib.developer} · {contrib.engineName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                              {contrib.modelUsed} · {contrib.latencyMs}ms
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                                contrib.status === 'ok'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                                  : 'bg-rose-950 text-rose-300 border border-rose-700/60'
                              }`}
                            >
                              {contrib.status === 'ok' ? 'VERIFIED' : 'UPSTREAM ERROR'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedContributionId(isOpen ? null : contrib.engineId)
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer"
                            >
                              {isOpen ? 'Collapse' : 'Inspect'}
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="pt-2 border-t border-slate-800 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                            {contrib.status === 'ok'
                              ? contrib.summary
                              : contrib.errorMessage || 'Upstream execution failed.'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {history.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recent Unified Syntheses ({history.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {history.slice(0, 6).map((item) => (
                      <button
                        key={item.synthesisId}
                        type="button"
                        onClick={() => setActiveReceiptId(item.synthesisId)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                          activeReceipt.synthesisId === item.synthesisId
                            ? 'bg-cyan-950 border-cyan-500 text-cyan-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {item.synthesisId} ({item.successfulContributors} live)
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Developer & Engine Registry Table */}
      <div className="bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold font-serif text-white flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Live Developer &amp; Engine Registry</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Only engines marked LIVE have active credentials or live internal execution on the
              server. Configure optional vendor secrets on the server host to activate standby
              external providers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const allIds = registry.engines.map((e) => e.id);
                setCustomSelectedIds(allIds);
                saveState(UNIFIED_AI_SELECTION_STORAGE_KEY, allIds);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold font-mono transition-all shadow-md cursor-pointer flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Activate All Cores</span>
            </button>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search developer or engine..."
                aria-label="Search developer or engine"
                className="pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:ring-2 focus:ring-cyan-500 outline-none w-56"
              />
            </div>

            {(['all', 'live', 'standby'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                  statusFilter === tab
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3">Include</th>
                <th className="py-3 px-3">Developer / Engine</th>
                <th className="py-3 px-3">Model &amp; Runtime</th>
                <th className="py-3 px-3">Capability</th>
                <th className="py-3 px-3 text-right">Live Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredEngines.map((engine) => {
                const isLive = engine.status === 'live';
                const isChecked = isLive && selectedIdSet.has(engine.id);
                return (
                  <tr key={engine.id} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-3.5 px-3">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!isLive}
                        onChange={() => handleToggleEngine(engine.id, isLive)}
                        aria-label={`Include ${engine.name}`}
                        className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-cyan-500 focus:ring-cyan-500 disabled:opacity-40 cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-white">{engine.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{engine.developer}</div>
                    </td>
                    <td className="py-3.5 px-3 font-mono">
                      <div className="text-cyan-300">{engine.model}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                        {engine.liveEndpointLabel}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-300 max-w-sm">{engine.specialty}</td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      {isLive ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-emerald-950 border border-emerald-700/60 text-emerald-300 font-mono text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>LIVE</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-400 font-mono text-[11px]">
                          <span>STANDBY ({engine.envVarHint})</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredEngines.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-400 font-mono">
              No developer engines match the current filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
