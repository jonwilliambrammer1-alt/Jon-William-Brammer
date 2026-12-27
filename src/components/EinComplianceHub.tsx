import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Download,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import { downloadEnterpriseJsonReport } from '../utils/enterpriseExport';
import { VaultEncryptedBackupPanel } from './VaultEncryptedBackupPanel';
import {
  CHAIN_LINK_LOGS_STORAGE_KEY,
  CHAIN_LINK_STATE_STORAGE_KEY,
  CHAIN_LINK_UPDATED_EVENT,
  buildAllLockedCertificatesAndTraining,
} from '../utils/chainLinkCore';
import {
  EIN_COMPLIANCE_STORAGE_KEY,
  EIN_COMPLIANCE_UPDATED_EVENT,
  LOCKED_COMPLIANCE_EIN,
  LOCKED_COMPLIANCE_EIN_DIGITS,
  buildEinBracketEnforcementMatrix,
  filterEinBracketRecords,
  type EinBracketId,
  type EinComplianceSnapshot,
} from '../utils/einComplianceCore';

const BRACKET_FILTER_OPTIONS: ReadonlyArray<{ id: 'all' | EinBracketId; label: string }> = [
  { id: 'all', label: 'All 90' },
  { id: 'bracket-43', label: 'Bracket [43]' },
  { id: 'bracket-338', label: 'Bracket [338]' },
  { id: 'bracket-7403', label: 'Bracket [7403]' },
];

export const EinComplianceHub: React.FC = () => {
  const [snapshot, setSnapshot] = useState<EinComplianceSnapshot>(() =>
    loadSavedState<EinComplianceSnapshot>(
      EIN_COMPLIANCE_STORAGE_KEY,
      buildEinBracketEnforcementMatrix(
        buildAllLockedCertificatesAndTraining('512-568-4013').items,
        { locked: false, buildLocked: false, lockEpoch: 0 }
      )
    )
  );
  const [bracketFilter, setBracketFilter] = useState<'all' | EinBracketId>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'Certificate' | 'Training'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [locking, setLocking] = useState(false);
  const [showEncryptedBackup, setShowEncryptedBackup] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ein-compliance/status');
      const data = await res.json();
      if (!res.ok || !data?.compliance) {
        throw new Error(data?.error || 'Unable to load EIN compliance status.');
      }
      setSnapshot(data.compliance as EinComplianceSnapshot);
      saveState(EIN_COMPLIANCE_STORAGE_KEY, data.compliance);
    } catch (err: any) {
      setBanner({
        kind: 'error',
        text: err?.message || 'Unable to reach EIN compliance route.',
      });
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const handleSync = () => fetchStatus();
    window.addEventListener(CHAIN_LINK_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(CHAIN_LINK_UPDATED_EVENT, handleSync);
  }, [fetchStatus]);

  const handleLockEin = async () => {
    if (locking) return;
    setLocking(true);
    setBanner(null);
    try {
      const res = await fetch('/api/ein-compliance/lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ein: LOCKED_COMPLIANCE_EIN,
          phoneLine: '512-568-4013',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.compliance) {
        throw new Error(data?.error || 'Failed to reinforce and lock EIN 43-3387403.');
      }
      setSnapshot(data.compliance as EinComplianceSnapshot);
      saveState(EIN_COMPLIANCE_STORAGE_KEY, data.compliance);
      if (data.snapshot) {
        saveState(CHAIN_LINK_STATE_STORAGE_KEY, data.snapshot);
      }
      if (Array.isArray(data.logs)) {
        saveState(CHAIN_LINK_LOGS_STORAGE_KEY, data.logs);
      }
      window.dispatchEvent(new CustomEvent(CHAIN_LINK_UPDATED_EVENT));
      window.dispatchEvent(new CustomEvent(EIN_COMPLIANCE_UPDATED_EVENT));
      setBanner({
        kind: 'success',
        text: `EIN ${data.compliance.ein} (${data.compliance.bracketNotation}) reinforced and locked into the build across all ${data.compliance.enforcedBracketsCount}/3 brackets and ${data.compliance.coveredCredentials}/${data.compliance.totalCredentials} certificates & training records.`,
      });
    } catch (err: any) {
      setBanner({
        kind: 'error',
        text: err?.message || 'EIN lock failed.',
      });
    } finally {
      setLocking(false);
    }
  };

  const filteredRecords = useMemo(
    () =>
      filterEinBracketRecords(snapshot.records, {
        bracketId: bracketFilter,
        kindFilter,
        searchQuery,
      }),
    [snapshot.records, bracketFilter, kindFilter, searchQuery]
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-slate-950 via-amber-950/75 to-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-amber-500/40 shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
              <span className={snapshot.locked ? 'text-emerald-300 font-bold tracking-wide' : 'text-amber-300 font-bold'}>
                {snapshot.locked
                  ? `LOCKED TO BUILD · ${LOCKED_COMPLIANCE_EIN} (${LOCKED_COMPLIANCE_EIN_DIGITS})`
                  : 'STANDBY · READY TO LOCK'}
              </span>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-amber-300 font-semibold">{snapshot.bracketNotation}</span>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-slate-300 tabular-nums">
                CP575E Ref: {snapshot.legacyCp575eEin}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight flex items-center gap-3">
              <ShieldCheck className="w-7 h-7 text-amber-400 shrink-0" />
              <span>EIN 43-3387403 Bracket Compliance Lock</span>
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed font-mono">
              Every structural bracket of EIN {snapshot.ein} ({snapshot.bracketNotation}) enforces SHA-256 chain attestation across all {snapshot.totalCredentials} CypherWorx and Edovo certificates and training records ({snapshot.passedCertificatesCount} Passed Certificates + {snapshot.trainingOnlyCount} Training) bound to {snapshot.anchorPhoneLine}. Internal software attestation tracks records inside this build and does not replace official IRS or external regulatory certification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowEncryptedBackup((prev) => !prev)}
              aria-expanded={showEncryptedBackup}
              className="px-4 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shadow-md"
            >
              <Lock className="w-4 h-4" />
              <span>{showEncryptedBackup ? 'Hide Encrypted Backup' : 'Encrypted Backup'}</span>
            </button>
            <button
              type="button"
              onClick={downloadEnterpriseJsonReport}
              className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shadow-md"
            >
              <Download className="w-4 h-4 text-cyan-400" />
              <span>Export JSON Report</span>
            </button>
            <button
              type="button"
              onClick={fetchStatus}
              aria-label="Refresh EIN compliance status"
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLockEin}
              disabled={locking}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-amber-500/25 cursor-pointer transition-colors whitespace-nowrap"
            >
              {locking ? <Activity className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{locking ? 'Locking Brackets...' : 'Reinforce & Lock EIN 43-3387403'}</span>
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Locked EIN</div>
            <div className="text-sm sm:text-base font-bold text-amber-300 mt-1 tabular-nums whitespace-nowrap">
              {snapshot.ein}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{snapshot.einDigits}</div>
          </div>
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Bracket Locks</div>
            <div className="text-sm sm:text-base font-bold text-emerald-300 mt-1 tabular-nums whitespace-nowrap">
              {snapshot.enforcedBracketsCount} / {snapshot.totalBrackets} Enforced
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">[43] · [338] · [7403]</div>
          </div>
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Certs Covered</div>
            <div className="text-sm sm:text-base font-bold text-white mt-1 tabular-nums whitespace-nowrap">
              {snapshot.coveredCredentials} / {snapshot.totalCredentials} ({snapshot.coveragePercent}%)
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {snapshot.passedCertificatesCount} Passed · {snapshot.trainingOnlyCount} Training
            </div>
          </div>
          <div className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 sm:p-4 min-w-0">
            <div className="text-[11px] uppercase text-slate-400">Manifest SHA-256</div>
            <div className="text-xs sm:text-sm font-bold text-cyan-300 mt-1.5 truncate tabular-nums">
              {snapshot.complianceManifestSha256.slice(0, 14)}…
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              Epoch {snapshot.lockEpoch} · Vault {snapshot.buildLocked ? 'LOCKED' : 'WAIT'}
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

      {/* Password-Protected Encrypted Backup Utility */}
      {showEncryptedBackup && (
        <VaultEncryptedBackupPanel
          defaultScope="full-vault"
          complianceSnapshot={snapshot}
          onComplianceRestored={(restored) => {
            setSnapshot(restored);
            setBanner({
              kind: 'success',
              text: `Restored EIN compliance bracket snapshot (${restored.totalCredentials} records) from verified encrypted backup.`,
            });
          }}
        />
      )}

      {/* 3 Structural EIN Bracket Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {snapshot.brackets.map((b) => {
          const isSelected = bracketFilter === b.bracketId;
          return (
            <button
              key={b.bracketId}
              type="button"
              onClick={() =>
                setBracketFilter((prev) => (prev === b.bracketId ? 'all' : b.bracketId))
              }
              className={`text-left rounded-3xl p-5 border transition-colors cursor-pointer space-y-3 ${
                isSelected
                  ? 'bg-slate-900 border-amber-400 ring-1 ring-amber-400/50 text-white'
                  : 'bg-slate-950 border-slate-800 hover:border-amber-500/50 text-white'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xl font-bold font-mono text-amber-300 tabular-nums">
                    {b.bracketLabel}
                  </div>
                  <h3 className="text-base font-bold text-white mt-0.5">{b.title}</h3>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold uppercase shrink-0 ${
                    b.status === 'enforced-locked' ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {b.status === 'enforced-locked' ? 'ENFORCED' : 'STANDBY'}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{b.scopeSummary}</p>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] tabular-nums">
                <div className="rounded-xl bg-black/45 border border-slate-800 px-3 py-2">
                  <div className="text-slate-400">Primary Certs</div>
                  <div className="text-white font-bold mt-0.5">{b.primaryCount} records</div>
                </div>
                <div className="rounded-xl bg-black/45 border border-slate-800 px-3 py-2">
                  <div className="text-slate-400">Reinforced</div>
                  <div className="text-emerald-300 font-bold mt-0.5">
                    {b.reinforcedCount} ({b.coveragePercent}%)
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-slate-400 space-y-1">
                <div>{b.passedCertificatesCount} Passed · {b.trainingOnlyCount} Training · {b.totalCeus} CEUs</div>
                <div className="text-cyan-300 truncate" title={b.bracketDigestSha256}>
                  SHA-256: {b.bracketDigestSha256.slice(0, 18)}…
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Full 90-Credential Enforcement Ledger */}
      <div className="bg-slate-950 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-400" />
              <span>EIN 43-3387403 Credential Enforcement Ledger ({filteredRecords.length})</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Every certificate and training record bound to brackets [43], [338], [7403] and line {snapshot.anchorPhoneLine}.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search certifications..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/60 border border-slate-700 text-xs text-white font-mono outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
          <div className="flex flex-wrap gap-1.5">
            {BRACKET_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBracketFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                  bracketFilter === opt.id
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'Certificate', 'Training'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                  kindFilter === k
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
              >
                {k === 'all' ? 'All Types' : k === 'Certificate' ? 'Certificates' : 'Training'}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Stacked Card Ledger */}
        <div className="space-y-2.5 md:hidden">
          {filteredRecords.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl bg-black/45 border border-slate-800 p-3.5 space-y-1.5 font-mono text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-white font-sans text-sm leading-snug">
                  {rec.title}
                </div>
                <span className="text-amber-300 font-bold shrink-0">{rec.primaryBracketLabel}</span>
              </div>
              <div className="text-[11px] text-slate-400">
                {rec.categoryLabel} · {rec.recordType} · {rec.source}
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                <span className="text-emerald-300">{rec.completionStatus}</span>
                <span className="text-slate-400">+{rec.enforcingBrackets.length} locks</span>
              </div>
              <div className="text-[10px] text-cyan-300 truncate tabular-nums">
                EIN {rec.einBound} · SHA-256: {rec.chainLinkHash.slice(0, 14)}…
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table Ledger */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2.5 pr-3">Certification / Training</th>
                <th className="py-2.5 pr-3 whitespace-nowrap">Bracket</th>
                <th className="py-2.5 pr-3 whitespace-nowrap">Source &amp; Status</th>
                <th className="py-2.5 whitespace-nowrap">SHA-256 Digest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredRecords.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-900/60">
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-white font-sans text-sm leading-snug">
                      {rec.title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {rec.categoryLabel} · {rec.recordType} · EIN {rec.einBound}
                    </div>
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap align-top">
                    <span className="text-amber-300 font-bold">{rec.primaryBracketLabel}</span>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      +{rec.enforcingBrackets.length} locks
                    </div>
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap align-top">
                    <div className="text-slate-200">{rec.source}</div>
                    <div className="text-[11px] text-emerald-300 mt-0.5">{rec.completionStatus}</div>
                  </td>
                  <td className="py-3 whitespace-nowrap align-top text-[11px] text-cyan-300 tabular-nums">
                    {rec.chainLinkHash.slice(0, 14)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
