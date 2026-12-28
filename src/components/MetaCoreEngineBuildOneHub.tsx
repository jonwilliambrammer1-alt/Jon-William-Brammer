import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Fingerprint,
  Layers,
  Loader2,
  Play,
  Power,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  formatFingerprintShort,
  type BuildDomainId,
  type BuildDomainSummary,
} from '../utils/buildIntegrationCore';
import { formatBytesCompact } from '../utils/githubBuildFeedCore';
import {
  ENGINE_BUILD_ONE_STAGES,
  META_CORE_UPDATED_EVENT,
  buildCombinedManifestMarkdown,
  type EngineBuildOneReceipt,
  type MetaCoreCombineMode,
  type MetaCoreSnapshot,
} from '../utils/metaCoreEngineCore';

function domainAccent(accent: string) {
  switch (accent) {
    case 'cyan':
      return { dot: 'bg-cyan-400', text: 'text-cyan-300', border: 'border-cyan-500/40' };
    case 'rose':
      return { dot: 'bg-rose-400', text: 'text-rose-300', border: 'border-rose-500/40' };
    case 'indigo':
      return { dot: 'bg-indigo-400', text: 'text-indigo-300', border: 'border-indigo-500/40' };
    case 'emerald':
      return { dot: 'bg-emerald-400', text: 'text-emerald-300', border: 'border-emerald-500/40' };
    case 'amber':
      return { dot: 'bg-amber-400', text: 'text-amber-300', border: 'border-amber-500/40' };
    case 'sky':
      return { dot: 'bg-sky-400', text: 'text-sky-300', border: 'border-sky-500/40' };
    case 'violet':
      return { dot: 'bg-violet-400', text: 'text-violet-300', border: 'border-violet-500/40' };
    default:
      return { dot: 'bg-teal-400', text: 'text-teal-300', border: 'border-teal-500/40' };
  }
}

function formatTimeLabel(iso: string | null): string {
  if (!iso) return 'Not yet run';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const MetaCoreEngineBuildOneHub: React.FC = () => {
  const [snapshot, setSnapshot] = useState<MetaCoreSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [runNote, setRunNote] = useState('');
  const [expandedDomainId, setExpandedDomainId] = useState<string | null>(null);
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBanner = useCallback((msg: string) => {
    setBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(null), 4000);
  }, []);

  const fetchState = useCallback(async (refresh = false) => {
    try {
      const res = await fetch(`/api/meta-core/state${refresh ? '?refresh=1' : ''}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as MetaCoreSnapshot;
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Meta Core state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState(false);

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/meta-core/stream');
      source.addEventListener('snapshot', (evt) => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as MetaCoreSnapshot;
          setSnapshot(parsed);
          setLoading(false);
          setError(null);
          window.dispatchEvent(new CustomEvent(META_CORE_UPDATED_EVENT, { detail: parsed }));
        } catch {
          // ignore malformed SSE chunk
        }
      });
    } catch {
      // Fallback already covered by initial fetch
    }

    return () => {
      if (source) source.close();
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [fetchState]);

  const handleToggleActive = async () => {
    if (!snapshot || busyAction) return;
    setBusyAction('toggle');
    setError(null);
    try {
      const res = await fetch('/api/meta-core/toggle-active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !snapshot.config.active }),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) throw new Error(data?.error || 'Could not toggle status.');
      setSnapshot(data.snapshot as MetaCoreSnapshot);
      window.dispatchEvent(new CustomEvent(META_CORE_UPDATED_EVENT, { detail: data.snapshot }));
      showBanner(
        data.snapshot.config.active
          ? 'Meta Core & Engine Build One activated.'
          : 'Meta Core & Engine Build One placed in standby.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle active state.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCombine = async () => {
    if (busyAction) return;
    setBusyAction('combine');
    setError(null);
    try {
      const res = await fetch('/api/meta-core/combine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: runNote.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) throw new Error(data?.error || 'Combine run failed.');
      setSnapshot(data.snapshot as MetaCoreSnapshot);
      setRunNote('');
      if (data.receipt?.runId) {
        setExpandedReceiptId(data.receipt.runId);
      }
      window.dispatchEvent(new CustomEvent(META_CORE_UPDATED_EVENT, { detail: data.snapshot }));
      showBanner(
        `Combined ${data.receipt.boundDomainsCount}/${data.receipt.totalDomainsCount} domains in ${data.receipt.runId} (SHA-256 sealed).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Engine Build One combine failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateConfig = async (patch: Record<string, unknown>, message: string) => {
    if (busyAction) return;
    setBusyAction('config');
    setError(null);
    try {
      const res = await fetch('/api/meta-core/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) throw new Error(data?.error || 'Config update failed.');
      setSnapshot(data.snapshot as MetaCoreSnapshot);
      window.dispatchEvent(new CustomEvent(META_CORE_UPDATED_EVENT, { detail: data.snapshot }));
      showBanner(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update configuration.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleDomain = (domainId: BuildDomainId) => {
    if (!snapshot) return;
    const current = new Set<BuildDomainId>(snapshot.config.enabledDomainIds);
    if (current.has(domainId)) {
      if (current.size <= 1) {
        setError('At least one workspace domain must remain bound to Engine Build One.');
        return;
      }
      current.delete(domainId);
    } else {
      current.add(domainId);
    }
    void handleUpdateConfig(
      { mode: 'custom-domains', enabledDomainIds: Array.from(current) },
      'Updated custom domain bindings for Engine Build One.'
    );
  };

  const handleVerify = async () => {
    if (busyAction) return;
    setBusyAction('verify');
    setError(null);
    try {
      const res = await fetch('/api/meta-core/verify', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) throw new Error(data?.error || 'Verification failed.');
      setSnapshot(data.snapshot as MetaCoreSnapshot);
      showBanner(data.verification?.detail || 'Verification complete.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chain verification failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetLog = async () => {
    if (busyAction) return;
    setBusyAction('reset');
    setError(null);
    try {
      const res = await fetch('/api/meta-core/reset-log', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) throw new Error(data?.error || 'Reset failed.');
      setSnapshot(data.snapshot as MetaCoreSnapshot);
      setExpandedReceiptId(null);
      showBanner('Execution receipt log cleared and genesis anchor reset.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear receipt log.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyMarkdown = () => {
    if (!snapshot) return;
    const md = buildCombinedManifestMarkdown(snapshot);
    navigator.clipboard?.writeText(md).catch(() => {});
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  const boundSet = useMemo(
    () => new Set<BuildDomainId>((snapshot?.boundDomains || []).map((d) => d.id)),
    [snapshot]
  );

  const latestReceipt: EngineBuildOneReceipt | null = snapshot?.receipts[0] || null;

  if (loading && !snapshot) {
    return (
      <section
        id="meta-core-build-one-hub"
        className="rounded-3xl bg-slate-950 border border-slate-800 p-8 text-center text-slate-300 space-y-3"
      >
        <Loader2 className="w-6 h-6 animate-spin text-cyan-400 mx-auto" />
        <p className="text-sm font-mono">Loading Meta Core &amp; Engine Build One…</p>
      </section>
    );
  }

  if (!snapshot) {
    return (
      <section
        id="meta-core-build-one-hub"
        className="rounded-3xl bg-slate-950 border border-rose-500/40 p-8 text-slate-200 space-y-3"
      >
        <div className="flex items-center gap-2 text-rose-300 font-bold">
          <AlertTriangle className="w-5 h-5" />
          <span>Meta Core &amp; Engine Build One unavailable</span>
        </div>
        <p className="text-sm text-slate-400">{error || 'Unable to fetch build snapshot.'}</p>
        <button
          type="button"
          onClick={() => void fetchState(true)}
          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer"
        >
          Retry
        </button>
      </section>
    );
  }

  const { config, summary, verification, inventory } = snapshot;
  const shortFp = formatFingerprintShort(summary.buildFingerprint);
  const modeOptions: Array<{ id: MetaCoreCombineMode; label: string; desc: string }> = [
    { id: 'full-combined', label: 'Full Combined', desc: 'All 8 workspace domains' },
    { id: 'core-only', label: 'Core Only', desc: 'Build, AI/ML, Security, App' },
    { id: 'custom-domains', label: 'Custom Domains', desc: 'Pick specific modules' },
  ];

  return (
    <div id="meta-core-build-one-hub" className="space-y-6">
      {/* Header Card */}
      <section className="rounded-3xl bg-slate-950 border border-cyan-500/30 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-5 border-b border-slate-800 pb-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  config.active ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    config.active ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {config.active ? 'ACTIVE · COMBINED' : 'STANDBY'}
              </span>
              <span className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1 text-cyan-300 tabular-nums">
                <Fingerprint className="w-3.5 h-3.5" />
                fp:{shortFp}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400 tabular-nums">
                Last combined: {formatTimeLabel(summary.lastCombinedAtIso)}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black font-serif text-white flex items-center gap-3">
              <Boxes className="w-7 h-7 text-cyan-400 shrink-0" />
              <span>Meta Core &amp; Engine Build One</span>
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              Unified build orchestration core combining live workspace components, utilities, test
              suites, and Express API route groups into deterministic, SHA-256 hash-chained Engine
              Build One manifests synced with the GitHub + Build feed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="meta-core-active-toggle"
              onClick={handleToggleActive}
              disabled={busyAction !== null}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border transition-colors disabled:opacity-50 ${
                config.active
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/30'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{config.active ? 'Active' : 'Activate'}</span>
            </button>

            <button
              type="button"
              data-testid="meta-core-combine-btn"
              onClick={handleCombine}
              disabled={busyAction !== null}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-cyan-500/20 disabled:opacity-50"
            >
              {busyAction === 'combine' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{busyAction === 'combine' ? 'Combining…' : 'Combine With Build'}</span>
            </button>

            <button
              type="button"
              onClick={handleVerify}
              disabled={busyAction !== null}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verify Chain</span>
            </button>

            <a
              href="/api/meta-core/manifest"
              download="meta-core-engine-build-one-manifest.json"
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>JSON Manifest</span>
            </a>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedMarkdown ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied Spec</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Copy Spec</span>
                </>
              )}
            </button>
          </div>
        </div>

        {(banner || error) && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-mono flex items-center gap-2 border ${
              error
                ? 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
            }`}
          >
            {error ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{error || banner}</span>
          </div>
        )}

        {/* Real Combined Build KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-400">Domains Bound</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {summary.boundDomainsCount}/{summary.totalDomainsCount}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-400">Source Files</div>
            <div className="text-xl font-bold font-mono tabular-nums text-cyan-300 mt-0.5">
              {summary.boundFilesCount}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-400">API Endpoints</div>
            <div className="text-xl font-bold font-mono tabular-nums text-indigo-300 mt-0.5">
              {summary.boundApiRoutesCount}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-400">Test Suites</div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
              {summary.boundTestsCount}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-400">Readiness Score</div>
            <div className="text-xl font-bold font-mono tabular-nums text-amber-300 mt-0.5">
              {summary.readinessScore}/100
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5">
            <div className="text-[11px] text-slate-400">SHA-256 Chain</div>
            <div
              className={`text-sm font-bold font-mono mt-1.5 ${
                verification.valid
                  ? verification.fingerprintMatchesLive
                    ? 'text-emerald-400'
                    : 'text-amber-300'
                  : 'text-rose-400'
              }`}
            >
              {verification.valid
                ? verification.fingerprintMatchesLive
                  ? 'VALID · SYNCED'
                  : 'VALID · DRIFT'
                : 'BROKEN'}
            </div>
          </div>
        </div>
      </section>

      {/* Engine Build One 6-Stage Pipeline */}
      <section className="rounded-3xl bg-slate-950 border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Engine Build One Pipeline (6 Stages)</span>
          </h3>
          <span className="text-xs font-mono text-slate-400">
            {latestReceipt
              ? `Latest run: ${latestReceipt.runId} · ${formatBytesCompact(summary.totalSourceBytes)} bound`
              : 'Ready for first combine run'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {ENGINE_BUILD_ONE_STAGES.map((spec) => {
            const result = latestReceipt?.stages.find((s) => s.id === spec.id) || null;
            const statusClass =
              result?.status === 'passed'
                ? 'border-emerald-500/40 bg-emerald-950/20'
                : result?.status === 'warned'
                ? 'border-amber-500/40 bg-amber-950/20'
                : result?.status === 'blocked'
                ? 'border-rose-500/40 bg-rose-950/20'
                : 'border-slate-800 bg-slate-900/60';
            const dotClass =
              result?.status === 'passed'
                ? 'text-emerald-400'
                : result?.status === 'warned'
                ? 'text-amber-400'
                : result?.status === 'blocked'
                ? 'text-rose-400'
                : 'text-slate-500';
            return (
              <div key={spec.id} className={`rounded-2xl border p-3.5 space-y-1.5 ${statusClass}`}>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">0{spec.order}</span>
                  <span className={dotClass}>{result ? result.status.toUpperCase() : 'IDLE'}</span>
                </div>
                <div className="text-xs font-bold text-white">{spec.label}</div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {result ? result.detail : spec.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mode Selector, Options & Domain Binding Matrix */}
      <section className="rounded-3xl bg-slate-950 border border-slate-800 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <span>Combined Workspace Domain Matrix</span>
            </h3>
            <p className="text-xs text-slate-400">
              Choose how Meta Core combines workspace domains into Engine Build One.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {modeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`meta-core-mode-${opt.id}`}
                onClick={() =>
                  void handleUpdateConfig({ mode: opt.id }, `Switched Engine Build One to ${opt.label}.`)
                }
                disabled={busyAction !== null}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors disabled:opacity-50 ${
                  config.mode === opt.id
                    ? 'bg-indigo-600 border-indigo-400/60 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Combine Run Note & Guard Toggles */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-6 flex items-center gap-2">
            <input
              type="text"
              value={runNote}
              onChange={(e) => setRunNote(e.target.value)}
              placeholder="Optional build combine note (e.g., Release candidate sync)…"
              className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              onClick={handleCombine}
              disabled={busyAction !== null}
              className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Seal Run
            </button>
          </div>
          <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-4 text-xs text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.autoBindOnBoot}
                onChange={(e) =>
                  void handleUpdateConfig(
                    { autoBindOnBoot: e.target.checked },
                    `Auto-bind on boot ${e.target.checked ? 'enabled' : 'disabled'}.`
                  )
                }
                className="accent-cyan-500"
              />
              <span>Auto-combine on boot</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.strictVerificationGate}
                onChange={(e) =>
                  void handleUpdateConfig(
                    { strictVerificationGate: e.target.checked },
                    `Strict SHA-256 gate ${e.target.checked ? 'enabled' : 'disabled'}.`
                  )
                }
                className="accent-cyan-500"
              />
              <span>Strict SHA-256 gate</span>
            </label>
          </div>
        </div>

        {/* 8-Domain Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {inventory.domains.map((domain: BuildDomainSummary) => {
            const isBound = boundSet.has(domain.id);
            const isExpanded = expandedDomainId === domain.id;
            const style = domainAccent(domain.accent);
            return (
              <div
                key={domain.id}
                className={`rounded-2xl border p-4 space-y-2.5 transition-opacity ${
                  isBound
                    ? `bg-slate-900/80 ${style.border}`
                    : 'bg-slate-900/30 border-slate-800/70 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isBound ? style.dot : 'bg-slate-600'}`} />
                      <span className={`text-xs font-bold truncate ${isBound ? style.text : 'text-slate-400'}`}>
                        {domain.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                      {domain.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Expand ${domain.label}`}
                    onClick={() => setExpandedDomainId(isExpanded ? null : domain.id)}
                    className="p-1 rounded-md hover:bg-slate-800 text-slate-400 cursor-pointer shrink-0"
                  >
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 pt-2 border-t border-slate-800/80 tabular-nums">
                  <span>
                    {domain.totalFiles} files · {domain.routesCount} API
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleDomain(domain.id)}
                    disabled={busyAction !== null}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer disabled:opacity-50 ${
                      isBound
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }`}
                  >
                    {isBound ? 'Bound' : 'Unbound'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-2 pt-2 border-t border-slate-800/80 text-[11px]">
                    <div className="font-mono text-slate-400">
                      {domain.componentsCount} ui · {domain.utilsCount} util · {domain.testsCount} test · {domain.dataCount} data
                    </div>
                    {domain.routePrefixes.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {domain.routePrefixes.map((p) => (
                          <code
                            key={p}
                            className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-cyan-300 font-mono"
                          >
                            {p}
                          </code>
                        ))}
                      </div>
                    )}
                    {domain.sampleFiles.length > 0 && (
                      <div className="text-slate-300 break-words leading-relaxed">
                        {domain.sampleFiles.join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Hash-Chained Execution Receipt Ledger */}
      <section className="rounded-3xl bg-slate-950 border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
              <span>Combined Build Execution Ledger ({snapshot.receipts.length})</span>
            </h3>
            <p className="text-xs text-slate-400">{verification.detail}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchState(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
              <span>Rescan</span>
            </button>
            <button
              type="button"
              onClick={handleResetLog}
              disabled={busyAction !== null || snapshot.receipts.length === 0}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-xs text-slate-300 hover:text-rose-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Log</span>
            </button>
          </div>
        </div>

        {snapshot.receipts.length === 0 ? (
          <p className="text-xs text-slate-400 font-mono py-4">
            No combine runs recorded yet. Click “Combine With Build” to seal the first Engine Build One receipt.
          </p>
        ) : (
          <div className="space-y-2">
            {snapshot.receipts.slice(0, 12).map((receipt) => {
              const isOpen = expandedReceiptId === receipt.runId;
              return (
                <div
                  key={receipt.runId}
                  className="rounded-2xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="font-bold text-cyan-300">{receipt.runId}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">{receipt.trigger.toUpperCase()}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-emerald-400 tabular-nums">
                        {receipt.boundDomainsCount}/{receipt.totalDomainsCount} domains
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-amber-300 tabular-nums">
                        {receipt.readinessScore}/100
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                      <span>{formatTimeLabel(receipt.executedAtIso)}</span>
                      <button
                        type="button"
                        onClick={() => setExpandedReceiptId(isOpen ? null : receipt.runId)}
                        className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                      >
                        {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300">{receipt.note}</div>
                  {isOpen && (
                    <div className="pt-2 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-slate-400">
                      <div>
                        <span className="text-slate-500">Fingerprint: </span>
                        <span className="text-cyan-300 break-all">{receipt.buildFingerprint}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Receipt SHA-256: </span>
                        <span className="text-emerald-300 break-all">{receipt.hash}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Prev Hash: </span>
                        <span className="text-slate-300 break-all">{receipt.prevHash}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Linked: </span>
                        <span className="text-slate-200">
                          {receipt.boundFilesCount} files · {receipt.boundTestsCount} tests ·{' '}
                          {receipt.boundApiRoutesCount} API routes
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
