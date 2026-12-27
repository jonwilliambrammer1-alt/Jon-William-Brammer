import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Link2,
  Lock,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  CHAIN_LINK_LOGS_STORAGE_KEY,
  CHAIN_LINK_STATE_STORAGE_KEY,
  CHAIN_LINK_UPDATED_EVENT,
} from '../utils/chainLinkCore';
import {
  GEMINI_HELIUM_LOGS_STORAGE_KEY,
  GEMINI_HELIUM_STORAGE_KEY,
  GEMINI_HELIUM_UPDATED_EVENT,
  HELIUM_THINKING_OPTIONS,
  createInitialGeminiHeliumStatus,
  filterHeliumAccessScopes,
  type GeminiHeliumStatusSnapshot,
  type HeliumExecutionReceipt,
  type HeliumScopeDomain,
  type HeliumThinkingLevel,
} from '../utils/geminiHeliumCore';

const QUICK_DIRECTIVES = [
  'Audit full 512-568-4013 build integrity across all 14 chained subsystems, EIN 43-3387403 brackets, 90 certs & training, and 3 Cricket gateways.',
  'Coordinate Gemini Helium with FirstNet Band 14, NeuroGovComms, Minute VPN, and 700 MHz RF Transponder.',
  'Summarize Python, CS Principles, and security posture linked to locked EIN 43-3387403 (CP575E ref 43-3387304) and line 512-568-4013.',
] as const;

const DOMAIN_FILTERS: ReadonlyArray<{ id: 'all' | HeliumScopeDomain; label: string }> = [
  { id: 'all', label: 'All Scopes' },
  { id: 'ai-core', label: 'AI & Core' },
  { id: 'comms-rf', label: 'Comms & RF' },
  { id: 'security-gov', label: 'Security & Gov' },
  { id: 'credentials', label: 'Certs & Vault' },
  { id: 'workspace-apps', label: 'Apps' },
];

export const GeminiHeliumHub: React.FC = () => {
  const [status, setStatus] = useState<GeminiHeliumStatusSnapshot>(() =>
    loadSavedState<GeminiHeliumStatusSnapshot>(
      GEMINI_HELIUM_STORAGE_KEY,
      createInitialGeminiHeliumStatus()
    )
  );
  const [receipts, setReceipts] = useState<HeliumExecutionReceipt[]>(() =>
    loadSavedState<HeliumExecutionReceipt[]>(GEMINI_HELIUM_LOGS_STORAGE_KEY, [])
  );
  const [thinkingLevel, setThinkingLevel] = useState<HeliumThinkingLevel>('low');
  const [directive, setDirective] = useState('');
  const [domainFilter, setDomainFilter] = useState<'all' | HeliumScopeDomain>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/gemini-helium/status');
      const data = await res.json();
      if (!res.ok || !data?.status) {
        throw new Error(data?.error || 'Unable to load Gemini Helium status.');
      }
      setStatus(data.status as GeminiHeliumStatusSnapshot);
      saveState(GEMINI_HELIUM_STORAGE_KEY, data.status);
      if (Array.isArray(data.receipts)) {
        setReceipts(data.receipts as HeliumExecutionReceipt[]);
        saveState(GEMINI_HELIUM_LOGS_STORAGE_KEY, data.receipts);
      }
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Unable to reach Gemini Helium status route.' });
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const handleSync = () => fetchStatus();
    window.addEventListener(CHAIN_LINK_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(CHAIN_LINK_UPDATED_EVENT, handleSync);
  }, [fetchStatus]);

  const handleSyncAndLock = async () => {
    if (syncing) return;
    setSyncing(true);
    setBanner(null);
    try {
      const res = await fetch('/api/gemini-helium/sync-lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneLine: '512-568-4013' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.status) {
        throw new Error(data?.error || 'Failed to sync & lock Gemini Helium.');
      }
      setStatus(data.status as GeminiHeliumStatusSnapshot);
      saveState(GEMINI_HELIUM_STORAGE_KEY, data.status);
      if (data.snapshot) {
        saveState(CHAIN_LINK_STATE_STORAGE_KEY, data.snapshot);
      }
      if (Array.isArray(data.logs)) {
        saveState(CHAIN_LINK_LOGS_STORAGE_KEY, data.logs);
      }
      window.dispatchEvent(new CustomEvent(CHAIN_LINK_UPDATED_EVENT));
      window.dispatchEvent(new CustomEvent(GEMINI_HELIUM_UPDATED_EVENT));
      setBanner({
        kind: 'success',
        text: `Gemini Helium (gemini-helium) synced, chain-linked, and locked into 512-568-4013 (5125684013) with full access to all ${data.status.syncedScopesCount} build domains and ${data.status.credentialsBoundCount} credentials.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Sync & lock failed.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleExecute = async (promptOverride?: string) => {
    const clean = (promptOverride ?? directive).trim();
    if (!clean || executing) return;
    setExecuting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/gemini-helium/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directive: clean, thinkingLevel }),
      });
      const data = await res.json();
      if (!res.ok || !data?.receipt) {
        throw new Error(data?.error || 'Gemini Helium execution failed.');
      }
      const nextReceipts = Array.isArray(data.receipts)
        ? (data.receipts as HeliumExecutionReceipt[])
        : [data.receipt as HeliumExecutionReceipt, ...receipts];
      setReceipts(nextReceipts);
      saveState(GEMINI_HELIUM_LOGS_STORAGE_KEY, nextReceipts);
      setDirective('');
      setBanner({
        kind: 'success',
        text: `Executed ${data.receipt.receiptId} on ${data.receipt.modelUsed} (${data.receipt.latencyMs} ms) · Sealed for 512-568-4013.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Gemini Helium command failed.' });
    } finally {
      setExecuting(false);
    }
  };

  const filteredScopes = useMemo(
    () => filterHeliumAccessScopes(status.accessScopes, { domain: domainFilter, search: searchQuery }),
    [status.accessScopes, domainFilter, searchQuery]
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Command Header */}
      <div className="bg-gradient-to-br from-slate-950 via-cyan-950/90 to-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-cyan-500/40 shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
              <span className="text-emerald-300 font-bold tracking-wide">
                {status.chainLocked ? 'LOCKED TO 512-568-4013 (5125684013)' : 'STANDBY · READY TO LOCK'}
              </span>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-cyan-300 font-semibold">{status.model}</span>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className={status.apiReady ? 'text-emerald-300' : 'text-amber-300'}>
                {status.apiReady ? 'LIVE API READY' : 'API KEY STANDBY'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight flex items-center gap-3">
              <Sparkles className="w-7 h-7 text-cyan-400 shrink-0" />
              <span>Gemini Helium Full-Access Core</span>
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed font-mono">
              Integrated, synced, chain-linked, and locked into {status.lockedToPhoneLine} ({status.lockedToPhoneDigits}) under Commander {status.commander} (EIN {status.ein}) for complete build-wide orchestration across every subsystem, certificate, and Cricket Wireless gateway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchStatus}
              aria-label="Refresh Gemini Helium status"
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSyncAndLock}
              disabled={syncing}
              className="px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/25 cursor-pointer transition-colors whitespace-nowrap"
            >
              {syncing ? <Activity className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{syncing ? 'Syncing & Locking...' : 'Sync, Link & Lock to 512-568-4013'}</span>
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Model Engine</div>
            <div className="text-sm sm:text-base font-bold text-cyan-300 mt-1 whitespace-nowrap">{status.model}</div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">Epoch {status.syncEpoch}</div>
          </div>
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Locked Line</div>
            <div className="text-sm sm:text-base font-bold text-emerald-300 mt-1 tabular-nums whitespace-nowrap">{status.lockedToPhoneLine}</div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{status.lockedToPhoneDigits}</div>
          </div>
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Full-Build Access</div>
            <div className="text-sm sm:text-base font-bold text-white mt-1 tabular-nums whitespace-nowrap">
              {status.syncedScopesCount} / {status.totalAccessScopes} Scopes
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {status.credentialsBoundCount} Certs &amp; Training
            </div>
          </div>
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Chain Root SHA-256</div>
            <div className="text-xs sm:text-sm font-bold text-indigo-300 mt-1.5 truncate tabular-nums">
              {status.chainRootSha256.slice(0, 14)}…
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              Cricket {status.cricketServersOnline}/3 · Vault {status.buildLocked ? 'LOCKED' : 'WAIT'}
            </div>
          </div>
        </div>

        {banner && (
          <div
            role={banner.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 text-xs font-mono flex items-start gap-2.5 border ${
              banner.kind === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
            }`}
          >
            {banner.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{banner.text}</span>
          </div>
        )}
      </div>

      {/* Live Command Console */}
      <div className="bg-slate-950 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Cpu className="w-5 h-5 text-cyan-400" />
              <span>Gemini Helium Command Console</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Direct server-side Interactions API execution sealed with AES-256-GCM + Signal X3DH for 512-568-4013.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            {HELIUM_THINKING_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThinkingLevel(opt.id)}
                title={opt.description}
                className={`px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                  thinkingLevel === opt.id
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_DIRECTIVES.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleExecute(prompt)}
              disabled={executing}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-cyan-200 font-mono cursor-pointer transition-colors text-left"
            >
              {idx === 0 ? 'Audit Full 512-568-4013 Build' : idx === 1 ? 'Sync Comms & RF Mesh' : 'Brief EIN & Cert Posture'}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleExecute();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={directive}
            onChange={(e) => setDirective(e.target.value)}
            placeholder="Send full-access command to Gemini Helium (512-568-4013)..."
            className="flex-1 px-4 py-3 rounded-xl bg-black/60 border border-slate-700 text-sm text-white font-mono outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={executing || !directive.trim()}
            className="px-5 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            {executing ? <Activity className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{executing ? 'Running...' : 'Execute on Helium'}</span>
          </button>
        </form>

        {/* Execution History */}
        <div className="space-y-3 pt-2">
          {receipts.length === 0 ? (
            <div className="rounded-xl bg-black/40 border border-slate-800 px-4 py-5 text-center text-xs text-slate-400 font-mono">
              No Gemini Helium command receipts recorded yet. Run a quick command or enter a directive above.
            </div>
          ) : (
            receipts.slice(0, 8).map((r) => (
              <div
                key={r.receiptId}
                className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-2 text-xs font-mono"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                  <span className="text-cyan-300 font-bold">
                    {r.receiptId} · {r.modelUsed} · Thinking: {r.thinkingLevel}
                  </span>
                  <span>
                    {r.latencyMs} ms · {r.anchorPhoneLine} · {new Date(r.executedAt).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-amber-300">&gt; {r.directive}</div>
                <div className="text-slate-100 whitespace-pre-wrap leading-relaxed font-sans text-sm">
                  {r.responseText}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {r.encryptionAlgorithm} · SHA-256: {r.sha256.slice(0, 20)}…
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Full-Access Subsystem Matrix */}
      <div className="bg-slate-950 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Linked Full-Access Build Domains ({filteredScopes.length})</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Every module synced and locked to Gemini Helium via line 512-568-4013 (5125684013).
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scopes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/60 border border-slate-700 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-xs">
          {DOMAIN_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDomainFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                domainFilter === f.id
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredScopes.map((scope) => (
            <div
              key={scope.id}
              className="rounded-2xl bg-black/45 border border-slate-800 p-4 space-y-1.5 font-mono"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold text-xs text-white leading-snug">{scope.label}</div>
                <span
                  className={`text-[10px] font-bold uppercase shrink-0 ${
                    scope.synced ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {scope.synced ? 'LOCKED' : 'WAIT'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate" title={scope.endpointOrModule}>
                {scope.endpointOrModule}
              </div>
              <div className="flex items-center justify-between text-[10px] text-cyan-300 pt-1 tabular-nums">
                <span>{scope.accessLevel}</span>
                <span className="flex items-center gap-1 text-slate-400">
                  <Link2 className="w-3 h-3" />
                  {scope.boundLine}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
