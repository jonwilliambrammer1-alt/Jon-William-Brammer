import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Globe2, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  ALL_GOV_ACCESS_SCOPES,
  GOV_ACCESS_BOUND_LINE,
  GOV_ACCESS_STORAGE_KEY,
  GOV_ACCESS_TIERS,
  createDefaultGovAccessPolicy,
  evaluateGovAccessRequest,
  filterGovAccessTiers,
  normalizeGovAccessPolicy,
  type GovAccessEvaluationResult,
  type GovAccessPolicyConfig,
  type GovAccessScope,
} from '../utils/govAccessPolicy';

const FILTER_SCOPES: ReadonlyArray<'All' | GovAccessScope> = ['All', ...ALL_GOV_ACCESS_SCOPES];
const SAMPLE_IDENTITIES = [
  'ops@state.gov',
  'command@mail.mil',
  'liaison@nato.int',
  'user@gmail.com',
];

export const GovAccessPolicySection: React.FC = () => {
  const [policy, setPolicy] = useState<GovAccessPolicyConfig>(() =>
    normalizeGovAccessPolicy(
      loadSavedState<Partial<GovAccessPolicyConfig> | null>(GOV_ACCESS_STORAGE_KEY, null)
    )
  );
  const [scopeFilter, setScopeFilter] = useState<'All' | GovAccessScope>('All');
  const [checkInput, setCheckInput] = useState<string>('ops@state.gov');
  const [evalResult, setEvalResult] = useState<GovAccessEvaluationResult | null>(null);
  const [busy, setBusy] = useState<'idle' | 'config' | 'check'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    saveState(GOV_ACCESS_STORAGE_KEY, policy);
  }, [policy]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/gov-access/status');
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.policy) {
          setPolicy(normalizeGovAccessPolicy(data.policy));
        }
      } catch {
        // Keep local policy snapshot if offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredTiers = useMemo(
    () => filterGovAccessTiers(GOV_ACCESS_TIERS, scopeFilter),
    [scopeFilter]
  );

  const handleToggleGovLock = async () => {
    const nextEnabled = !(policy.enabled && policy.locked);
    setBusy('config');
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/gov-access/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: nextEnabled,
          locked: nextEnabled,
          enforceHeaderGate: nextEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not update government access policy.');
      }
      if (data.policy) setPolicy(normalizeGovAccessPolicy(data.policy));
      setNotice(
        nextEnabled
          ? `US & International government access-only policy locked onto ${GOV_ACCESS_BOUND_LINE}.`
          : 'Government access-only policy unlocked (open mode inside this app).'
      );
      setEvalResult(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to update policy state.');
    } finally {
      setBusy('idle');
    }
  };

  const runEvaluation = async (candidate: string) => {
    setBusy('check');
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/gov-access/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identity: candidate.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.evaluation) {
        throw new Error(data?.error || 'Evaluation failed.');
      }
      setEvalResult(data.evaluation as GovAccessEvaluationResult);
      if (data.policy) setPolicy(normalizeGovAccessPolicy(data.policy));
    } catch {
      // Fallback cleanly to identical local pure evaluator
      const fallbackPolicy = policy || createDefaultGovAccessPolicy();
      setEvalResult(evaluateGovAccessRequest(candidate.trim(), fallbackPolicy));
    } finally {
      setBusy('idle');
    }
  };

  const handleSubmitCheck = (e: React.FormEvent) => {
    e.preventDefault();
    void runEvaluation(checkInput);
  };

  const isLockedActive = policy.enabled && policy.locked;

  return (
    <div
      id="gov-access-policy-section"
      className="pt-4 border-t border-slate-800 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-mono text-slate-400">
            {GOV_ACCESS_BOUND_LINE} ·{' '}
            <span className={isLockedActive ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {isLockedActive ? 'Gov-Only Locked' : 'Policy Unlocked'}
            </span>{' '}
            · <span className="text-slate-200 tabular-nums">{GOV_ACCESS_TIERS.length} Tiers</span> ·{' '}
            <span className="text-cyan-400 tabular-nums">{policy.allowedScopes.length} Jurisdictions</span>
          </div>
          <h5 className="text-xs font-semibold text-white flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>US &amp; International Government Access-Only Policy ({GOV_ACCESS_TIERS.length})</span>
          </h5>
          <p className="text-[11px] text-slate-400 max-w-2xl leading-relaxed">
            In-app domain allowlist restricting test-gate requests to recognized US federal, military,
            state/public-safety, allied-nation, and international treaty domains (with your workspace
            owner email kept allowlisted so you are never locked out). This does not perform
            cryptographic PIV/CAC/PKI verification or confer real government accreditation.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleGovLock}
          disabled={busy !== 'idle'}
          aria-pressed={isLockedActive}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors ${
            isLockedActive
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200'
          }`}
        >
          {isLockedActive ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          <span>{isLockedActive ? 'Gov Access Locked' : 'Lock Gov Access Only'}</span>
        </button>
      </div>

      {/* Interactive Access Evaluator */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">Check Domain or Email Eligibility</span>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_IDENTITIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setCheckInput(sample);
                  void runEvaluation(sample);
                }}
                className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] font-mono text-slate-300 cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmitCheck} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="gov-access-check-input" className="sr-only">
            Email or domain to check against government access policy
          </label>
          <input
            id="gov-access-check-input"
            type="text"
            value={checkInput}
            onChange={(e) => setCheckInput(e.target.value)}
            placeholder="Enter email or domain (e.g., ops@state.gov or liaison@nato.int)"
            className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={busy !== 'idle'}
            className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{busy === 'check' ? 'Checking...' : 'Check Access'}</span>
          </button>
        </form>

        {evalResult && (
          <div
            role="status"
            className={`px-3 py-2 rounded-lg bg-slate-950 border text-xs flex items-start gap-2 ${
              evalResult.allowed
                ? 'border-emerald-500/40 text-emerald-300'
                : 'border-rose-500/40 text-rose-300'
            }`}
          >
            {evalResult.allowed ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold">
                {evalResult.allowed ? 'Access Allowed' : 'Access Denied'}
                {evalResult.matchedScope ? (
                  <span className="font-mono font-normal text-slate-400">
                    {' '}· {evalResult.matchedScope}
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">{evalResult.reason}</p>
            </div>
          </div>
        )}

        {notice && !evalResult && (
          <div
            role="status"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-emerald-500/40 text-xs text-emerald-300"
          >
            {notice}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-rose-500/40 text-xs text-rose-300"
          >
            {errorMsg}
          </div>
        )}
      </div>

      {/* Scope Filters */}
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter government access tiers by jurisdiction"
      >
        {FILTER_SCOPES.map((scope) => (
          <button
            key={scope}
            type="button"
            aria-pressed={scopeFilter === scope}
            onClick={() => setScopeFilter(scope)}
            className={`px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
              scopeFilter === scope
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
            }`}
          >
            {scope}
          </button>
        ))}
      </div>

      {/* Jurisdiction Allowlist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {filteredTiers.map((tier) => (
          <div
            key={tier.id}
            className="p-3 rounded-lg bg-slate-900/50 border border-slate-800 flex items-start justify-between gap-3 text-xs"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="font-semibold text-slate-100 leading-snug">{tier.name}</div>
              <div className="text-[10px] font-mono text-cyan-400 break-words">
                {tier.suffixes.join(', ')}
                <span className="text-slate-600 mx-1.5">·</span>
                <span className="text-slate-400">{tier.scope}</span>
              </div>
              <div className="text-[10px] text-slate-500 font-mono">{tier.authorityReference}</div>
              <p className="text-[11px] text-slate-400 leading-snug pt-0.5">{tier.description}</p>
            </div>
            <span
              className={`text-[10px] font-mono shrink-0 pt-0.5 ${
                isLockedActive ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {isLockedActive ? 'Locked' : 'Open'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
