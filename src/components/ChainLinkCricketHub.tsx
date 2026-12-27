import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  KeyRound,
  Link2,
  Lock,
  Radio,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  collectAllBuildSnapshot,
  getSavedBuildArchiveName,
  loadSavedState,
  saveState,
} from '../utils/buildPersistence';
import {
  CHAIN_LINK_LOGS_STORAGE_KEY,
  CHAIN_LINK_STATE_STORAGE_KEY,
  CHAIN_LINK_UPDATED_EVENT,
  buildAllLockedCertificatesAndTraining,
  computeChainLinkMetrics,
  createInitialChainLinkSnapshot,
  filterChainNodes,
  filterLockedCredentials,
  filterReinforcementLogs,
  type ChainLinkNode,
  type ChainLinkReinforcementLog,
  type LockedCredentialEntry,
  type MasterChainLinkSnapshot,
} from '../utils/chainLinkCore';
import { VPN_UPDATED_EVENT } from '../utils/fortressVpn';
import { RF_TRANSPONDER_UPDATED_EVENT } from '../utils/rfTransponder';
import { GOV_COMMS_UPDATED_EVENT } from '../utils/govCommsNetwork';

const QUICK_CRICKET_DIRECTIVES: ReadonlyArray<{
  label: string;
  targetServerId: string;
  directive: string;
}> = [
  {
    label: 'Reinforce 512-568-4013 VoLTE & IMS Anchor',
    targetServerId: 'cricket-aus-tx-ims',
    directive:
      'CRICKET IMS REINFORCEMENT: Anchor 512-568-4013 VoLTE SIP-TLS session and lock SHA-256 chain root to Austin TX Edge IMS Core.',
  },
  {
    label: 'Dallas SMSC & Signal Double-Ratchet Sync',
    targetServerId: 'cricket-dal-volte-smsc',
    directive:
      'CRICKET SMSC TUNNEL SYNC: Mirror Signal X3DH + ML-KEM-1024 control digest across Dallas Regional VoLTE & SMSC Relay.',
  },
  {
    label: 'All 3 Cricket Servers + FirstNet Failover Lock',
    targetServerId: 'all-cricket-servers',
    directive:
      'FULL CARRIER CHAIN REINFORCEMENT: Lock all 12 APEX-SYNAPSE subsystems, all 90 certs & training, and the build archive to 512-568-4013 across Austin IMS, Dallas VoLTE/SMSC, and National 5G NR / FirstNet Band 14.',
  },
];

const NODE_GROUP_OPTIONS: ReadonlyArray<{
  id: 'all' | ChainLinkNode['subsystemGroup'];
  label: string;
}> = [
  { id: 'all', label: 'All 14 Nodes' },
  { id: 'identity', label: 'Identity & 90 Creds' },
  { id: 'crypto-network', label: 'VPN, RF & Quantum' },
  { id: 'gov-safety', label: 'Override, FirstNet & AI' },
  { id: 'carrier-reinforcement', label: 'Build & Cricket Core' },
];

export const ChainLinkCricketHub: React.FC = () => {
  const [snapshot, setSnapshot] = useState<MasterChainLinkSnapshot>(() => {
    const saved = loadSavedState<MasterChainLinkSnapshot | null>(
      CHAIN_LINK_STATE_STORAGE_KEY,
      null
    );
    return saved && Array.isArray(saved.nodes) && saved.nodes.length >= 12
      ? saved
      : createInitialChainLinkSnapshot();
  });

  const [lockedCredentials, setLockedCredentials] = useState<LockedCredentialEntry[]>(
    () => buildAllLockedCertificatesAndTraining('512-568-4013').items
  );

  const [logs, setLogs] = useState<ChainLinkReinforcementLog[]>(() => {
    const saved = loadSavedState<ChainLinkReinforcementLog[]>(CHAIN_LINK_LOGS_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [lockingBuild, setLockingBuild] = useState<boolean>(false);
  const [togglingLock, setTogglingLock] = useState<boolean>(false);
  const [sendingPulse, setSendingPulse] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [groupFilter, setGroupFilter] = useState<'all' | ChainLinkNode['subsystemGroup']>('all');
  const [nodeSearch, setNodeSearch] = useState<string>('');

  const [credKindFilter, setCredKindFilter] = useState<'all' | 'Certificate' | 'Training'>('all');
  const [credSourceFilter, setCredSourceFilter] = useState<'all' | 'CypherWorx' | 'Edovo'>('all');
  const [credSearch, setCredSearch] = useState<string>('');

  const [targetServerId, setTargetServerId] = useState<string>('all-cricket-servers');
  const [directive, setDirective] = useState<string>('');
  const [logSearch, setLogSearch] = useState<string>('');

  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const broadcastStateSync = useCallback((includeSubsystems: boolean = false) => {
    window.dispatchEvent(new CustomEvent(CHAIN_LINK_UPDATED_EVENT));
    if (includeSubsystems) {
      window.dispatchEvent(new CustomEvent(VPN_UPDATED_EVENT));
      window.dispatchEvent(new CustomEvent(RF_TRANSPONDER_UPDATED_EVENT));
      window.dispatchEvent(new CustomEvent(GOV_COMMS_UPDATED_EVENT));
    }
  }, []);

  const applyServerPayload = useCallback(
    (data: {
      snapshot?: MasterChainLinkSnapshot;
      lockedCredentials?: LockedCredentialEntry[];
      logs?: ChainLinkReinforcementLog[];
    }) => {
      if (data.snapshot) {
        setSnapshot(data.snapshot);
        saveState(CHAIN_LINK_STATE_STORAGE_KEY, data.snapshot);
      }
      if (Array.isArray(data.lockedCredentials)) {
        setLockedCredentials(data.lockedCredentials);
      }
      if (Array.isArray(data.logs)) {
        setLogs(data.logs);
        saveState(CHAIN_LINK_LOGS_STORAGE_KEY, data.logs);
      }
    },
    []
  );

  const refreshFromServer = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/chain-link/status?phoneLine=512-568-4013');
      const data = await res.json();
      if (!res.ok || !data?.snapshot) {
        throw new Error(data?.error || 'Unable to query 512-568-4013 chain-link status.');
      }
      if (!mountedRef.current) return;
      applyServerPayload(data);
      broadcastStateSync(false);
    } catch (err: any) {
      if (!mountedRef.current) return;
      setErrorMsg(err?.message || 'Chain-link status request failed.');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [applyServerPayload, broadcastStateSync]);

  useEffect(() => {
    refreshFromServer();
  }, [refreshFromServer]);

  useEffect(() => {
    const handleExternalUpdate = () => {
      const latestSnap = loadSavedState<MasterChainLinkSnapshot | null>(
        CHAIN_LINK_STATE_STORAGE_KEY,
        null
      );
      const latestLogs = loadSavedState<ChainLinkReinforcementLog[]>(
        CHAIN_LINK_LOGS_STORAGE_KEY,
        []
      );
      if (latestSnap && Array.isArray(latestSnap.nodes)) {
        setSnapshot(latestSnap);
      }
      if (Array.isArray(latestLogs)) {
        setLogs(latestLogs);
      }
    };
    window.addEventListener(CHAIN_LINK_UPDATED_EVENT, handleExternalUpdate);
    return () => {
      window.removeEventListener(CHAIN_LINK_UPDATED_EVENT, handleExternalUpdate);
    };
  }, []);

  const handleLockEverythingAndBuild = async () => {
    setLockingBuild(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const buildSnapshot = collectAllBuildSnapshot();
      const buildName = getSavedBuildArchiveName();
      const res = await fetch('/api/chain-link/lock-build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLine: '512-568-4013',
          buildName,
          snapshot: buildSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) {
        throw new Error(data?.error || 'Failed to lock everything into build for 512-568-4013.');
      }
      applyServerPayload(data);
      saveState('apex_last_build_save', {
        savedAt: data.snapshot.buildLockedAt || data.snapshot.updatedAt,
        keyCount: data.snapshot.buildLockedKeysCount,
        sha256: data.snapshot.buildLockSha256,
        algorithm: 'AES-256-GCM',
        buildName,
        archiveFile: 'build-lock-5125684013.enc.json',
      });
      broadcastStateSync(true);
      setStatusNotice(
        `All ${data.snapshot.totalLinkedNodes} subsystems, all ${data.snapshot.totalTrainingAndCertsCount} certificates & training courses, Cricket servers, and Build Vault (${data.snapshot.buildLockId}) locked and activated to 512-568-4013 (5125684013).`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to lock everything into build.');
    } finally {
      if (mountedRef.current) {
        setLockingBuild(false);
      }
    }
  };

  const handleToggleLock = async () => {
    setTogglingLock(true);
    setErrorMsg(null);
    setStatusNotice(null);
    const shouldLock = snapshot.lockStatus !== 'locked-activated';
    try {
      const res = await fetch('/api/chain-link/lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneLine: '512-568-4013', lock: shouldLock }),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) {
        throw new Error(data?.error || 'Failed to update chain lock state.');
      }
      applyServerPayload(data);
      broadcastStateSync(shouldLock);
      setStatusNotice(
        shouldLock
          ? '512-568-4013 (5125684013) Master Chain-Link & Build Lock engaged.'
          : '512-568-4013 Master Chain-Link placed into unlocked standby.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to toggle chain lock.');
    } finally {
      if (mountedRef.current) {
        setTogglingLock(false);
      }
    }
  };

  const handleSendReinforcementPulse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directive.trim() || sendingPulse) return;
    setSendingPulse(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const res = await fetch('/api/chain-link/reinforce-pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetServerId,
          directive: directive.trim(),
          phoneLine: '512-568-4013',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) {
        throw new Error(data?.error || 'Cricket reinforcement pulse dispatch failed.');
      }
      applyServerPayload(data);
      broadcastStateSync(false);
      setDirective('');
      setStatusNotice(
        `Reinforcement pulse #${data.logEntry?.sequenceNumber ?? ''} sealed and acknowledged by ${
          data.logEntry?.targetServerName || 'Cricket Carrier Core'
        }.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to dispatch reinforcement pulse.');
    } finally {
      if (mountedRef.current) {
        setSendingPulse(false);
      }
    }
  };

  const metrics = useMemo(() => computeChainLinkMetrics(snapshot), [snapshot]);

  const filteredNodes = useMemo(
    () => filterChainNodes(snapshot.nodes, { groupFilter, searchQuery: nodeSearch }),
    [snapshot.nodes, groupFilter, nodeSearch]
  );

  const filteredCredentials = useMemo(
    () =>
      filterLockedCredentials(lockedCredentials, {
        kindFilter: credKindFilter,
        sourceFilter: credSourceFilter,
        searchQuery: credSearch,
      }),
    [lockedCredentials, credKindFilter, credSourceFilter, credSearch]
  );

  const filteredLogs = useMemo(
    () => filterReinforcementLogs(logs, logSearch),
    [logs, logSearch]
  );

  const lockLabel =
    snapshot.lockStatus === 'locked-activated'
      ? 'LOCKED & ACTIVATED'
      : snapshot.lockStatus === 'shutdown-locked'
      ? 'SHUTDOWN LOCKED'
      : 'STANDBY UNLOCKED';

  return (
    <div className="space-y-6">
      {/* Primary Sovereign Chain-Link & Build Lock Control Header */}
      <div className="rounded-3xl bg-slate-950 text-slate-100 border border-emerald-500/30 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-300">
              <Link2 className="w-4 h-4 text-emerald-400" />
              <span>CHAIN ID: {snapshot.chainId}</span>
              <span className="text-slate-600">·</span>
              <span>
                ANCHOR LINE: {snapshot.anchorPhoneLine} ({snapshot.anchorPhoneDigits})
              </span>
              <span className="text-slate-600">·</span>
              <span>EIN: {snapshot.ein}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              5125684013 Master Chain-Link, Certificates, Training &amp; Build Lock
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Connects and locks all {snapshot.totalLinkedNodes} APEX-SYNAPSE subsystems, all{' '}
              {snapshot.totalTrainingAndCertsCount} certificates &amp; training courses (
              {snapshot.passedCertificatesCount} Passed Certificates +{' '}
              {snapshot.trainingPortfolioCount} Training Courses), the persistent build archive, and
              3 Cricket Wireless IMS/VoLTE/5G NR servers into {snapshot.anchorPhoneLine} (
              {snapshot.anchorPhoneDigits}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleLockEverythingAndBuild}
              disabled={lockingBuild}
              className="px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-sm shadow-xl shadow-emerald-600/25 flex items-center space-x-2.5 transition-all cursor-pointer border border-emerald-400/50"
            >
              {lockingBuild ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4 text-emerald-100" />
              )}
              <span>
                {lockingBuild
                  ? 'Locking Build & Chain...'
                  : 'Lock Everything & Build into 512-568-4013'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleLock}
              disabled={togglingLock}
              className="px-4 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm flex items-center space-x-2 transition-all cursor-pointer disabled:opacity-60"
            >
              {snapshot.lockStatus === 'locked-activated' ? (
                <Unlock className="w-4 h-4 text-amber-400" />
              ) : (
                <Lock className="w-4 h-4 text-emerald-400" />
              )}
              <span>
                {snapshot.lockStatus === 'locked-activated' ? 'Release Lock' : 'Engage Lock'}
              </span>
            </button>

            <button
              type="button"
              onClick={refreshFromServer}
              disabled={loading}
              aria-label="Refresh Chain-Link telemetry"
              className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 4 Key Telemetry Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Chain &amp; Build Lock
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                snapshot.lockStatus === 'locked-activated'
                  ? 'text-emerald-400'
                  : snapshot.lockStatus === 'shutdown-locked'
                  ? 'text-rose-400'
                  : 'text-amber-300'
              }`}
            >
              {lockLabel}
            </div>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              {snapshot.buildLocked ? `Build Sealed · ${snapshot.buildLockId}` : 'Build Standby'}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Linked Subsystems
            </div>
            <div className="text-lg font-bold font-mono text-cyan-300 tabular-nums">
              {metrics.lockedNodesCount} / {snapshot.nodes.length} LOCKED
            </div>
            <div className="text-xs font-mono text-slate-400 truncate tabular-nums">
              Root: {snapshot.masterChainRootSha256.slice(0, 12)}… · {snapshot.buildLockedKeysCount} Keys
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              All Certs &amp; Training
            </div>
            <div className="text-lg font-bold font-mono text-emerald-300 tabular-nums">
              {snapshot.totalTrainingAndCertsCount} / {snapshot.totalTrainingAndCertsCount} BOUND
            </div>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              {snapshot.passedCertificatesCount} Passed Certs · {snapshot.trainingPortfolioCount} Training
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Cricket Carrier Servers
            </div>
            <div className="text-lg font-bold font-mono text-indigo-300 tabular-nums">
              {metrics.reinforcedServersCount} / {snapshot.cricketServers.length} REINFORCED
            </div>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              {metrics.totalReinforcementPulses} Pulses · HMAC {snapshot.hmacSha512SealPrefix.slice(0, 10)}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl bg-rose-950/70 border border-rose-500/40 px-4 py-3 text-sm text-rose-200 flex items-center space-x-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusNotice && (
          <div className="rounded-2xl bg-emerald-950/70 border border-emerald-500/40 px-4 py-3 text-sm text-emerald-200 flex items-center space-x-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}
      </div>

      {/* Cricket Wireless Communication Servers Grid */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <Server className="w-5 h-5 text-emerald-600" />
              <span>Cricket Wireless Communication Servers (Carrier Reinforcement)</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              AT&amp;T Mobility / Cricket IMS, VoLTE/SMSC, and 5G NR Failover gateways anchored to{' '}
              {snapshot.anchorPhoneLine} ({snapshot.anchorPhoneDigits}) · VPN Exit{' '}
              {snapshot.vpnExitCode} · RF {snapshot.rfFrequencyMhz.toFixed(3)} MHz.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 tabular-nums">
            Signal Epoch {snapshot.signalEpoch} · {snapshot.quantumKeyId}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {snapshot.cricketServers.map((srv) => {
            const isOnline = srv.status === 'reinforced-online';
            const isShutdown = srv.status === 'shutdown-locked';
            return (
              <div
                key={srv.id}
                className={`rounded-2xl border p-5 space-y-3 transition-all ${
                  isOnline
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : isShutdown
                    ? 'bg-rose-50/50 border-rose-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{srv.name}</div>
                    <div className="text-xs font-mono text-slate-500 mt-0.5">{srv.host}</div>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-bold uppercase tracking-wider shrink-0 ${
                      isOnline
                        ? 'text-emerald-700'
                        : isShutdown
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {isOnline ? 'REINFORCED' : isShutdown ? 'LOCKED OFF' : 'STANDBY'}
                  </span>
                </div>

                <div className="text-xs text-slate-700 space-y-1">
                  <div>
                    <span className="font-semibold text-slate-800">Region:</span> {srv.region}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Stack:</span> {srv.carrierStack}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Bands:</span> {srv.bands}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-mono text-slate-600 tabular-nums">
                  <span>Token: {srv.registrationToken}</span>
                  <span>
                    {srv.rttMs} ms · {srv.packetsReinforced} pkts
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sequential Cryptographic Hash-Chain Table */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <span>Sequential 12-Node Cryptographic Chain-Link Matrix</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Every node hash chains sequentially (prevHashSha256 → linkHashSha256) and locks the
              entire build + all credentials to {snapshot.anchorPhoneLine} ({snapshot.anchorPhoneDigits}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {NODE_GROUP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGroupFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  groupFilter === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={nodeSearch}
            onChange={(e) => setNodeSearch(e.target.value)}
            placeholder="Filter chained nodes by name, protocol, summary, or SHA-256 hash..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>

        {filteredNodes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No chain-link nodes match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">#</th>
                  <th className="py-3 pr-4">Subsystem Node</th>
                  <th className="py-3 pr-4">Protocol / Binding</th>
                  <th className="py-3 pr-4">SHA-256 Chain Link</th>
                  <th className="py-3 text-right">Lock State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredNodes.map((node) => (
                  <tr key={node.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 pr-3 font-mono text-xs text-slate-500 tabular-nums">
                      {String(node.index).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-slate-900">{node.name}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{node.summary}</div>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {node.endpointOrProtocol}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                      <div>prev: {node.prevHashSha256.slice(0, 14)}…</div>
                      <div className="text-indigo-700 font-semibold">
                        link: {node.linkHashSha256.slice(0, 14)}…
                      </div>
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap font-mono text-xs font-bold">
                      {node.status === 'linked-locked' ? (
                        <span className="text-emerald-700">LOCKED · {node.anchorLine}</span>
                      ) : node.status === 'locked-off' ? (
                        <span className="text-rose-700">SHUTDOWN LOCKED</span>
                      ) : (
                        <span className="text-amber-700">LINKED STANDBY</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All 90 Certificates & Training Courses Locked to 512-568-4013 */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <Award className="w-5 h-5 text-emerald-600" />
              <span>
                All {lockedCredentials.length} Certificates &amp; Training Locked to 5125684013
              </span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Every CypherWorx (78) and Edovo (12) certificate and training record is individually
              SHA-256 chain-linked and locked to {snapshot.anchorPhoneLine} (
              {snapshot.anchorPhoneDigits}) · Manifest {snapshot.credentialsManifestSha256.slice(0, 14)}…
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All (${lockedCredentials.length})` },
                {
                  id: 'Certificate',
                  label: `Certificates (${lockedCredentials.filter((c) => c.recordType === 'Certificate').length})`,
                },
                {
                  id: 'Training',
                  label: `Training (${lockedCredentials.filter((c) => c.recordType === 'Training').length})`,
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCredKindFilter(btn.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  credKindFilter === btn.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
            {(
              [
                { id: 'all', label: 'All Providers' },
                { id: 'CypherWorx', label: 'CypherWorx (78)' },
                { id: 'Edovo', label: 'Edovo (12)' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCredSourceFilter(btn.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  credSourceFilter === btn.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={credSearch}
            onChange={(e) => setCredSearch(e.target.value)}
            placeholder="Search all 90 locked certificates & training courses by title, provider, category, or SHA-256 link..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>

        {filteredCredentials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No locked certificates or training records match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-100 rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Certificate / Training Course</th>
                  <th className="py-2.5 px-3">Type · Provider</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">SHA-256 Chain Link</th>
                  <th className="py-2.5 px-3 text-right">Bound Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCredentials.map((cred) => (
                  <tr key={cred.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                      {String(cred.index).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{cred.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {cred.categoryLabel} · {cred.issuedOrAccessedDate}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {cred.recordType} · {cred.source}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {cred.completionStatus}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-indigo-700 tabular-nums whitespace-nowrap">
                      {cred.chainLinkHash.slice(0, 14)}…
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                      {cred.lockedToChain ? (
                        <span className="text-emerald-700">LOCKED · {cred.boundPhoneDigits}</span>
                      ) : (
                        <span className="text-rose-700">FLUSHED</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cricket Reinforcement Pulse Composer & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleSendReinforcementPulse}
          className="lg:col-span-2 rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <Radio className="w-5 h-5 text-emerald-600" />
              <span>Dispatch Cricket Reinforcement Pulse</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Seals the chain root through Signal X3DH ({snapshot.signalChannelId}) and relays to the
              selected Cricket Wireless server node.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cricket-server-select"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Target Cricket Server
            </label>
            <select
              id="cricket-server-select"
              value={targetServerId}
              onChange={(e) => setTargetServerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              <option value="all-cricket-servers">All 3 Cricket Communication Servers</option>
              {snapshot.cricketServers.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.name} ({srv.host})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Quick Carrier Presets
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_CRICKET_DIRECTIVES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTargetServerId(preset.targetServerId);
                    setDirective(preset.directive);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 transition-colors cursor-pointer text-left"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cricket-directive-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Reinforcement Directive
            </label>
            <textarea
              id="cricket-directive-input"
              rows={3}
              value={directive}
              onChange={(e) => setDirective(e.target.value)}
              placeholder="Enter carrier reinforcement directive for 512-568-4013..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <button
            type="submit"
            disabled={!directive.trim() || sendingPulse}
            className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center space-x-2 transition-all cursor-pointer"
          >
            {sendingPulse ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4 text-emerald-400" />
            )}
            <span>{sendingPulse ? 'Dispatching Pulse...' : 'Send Cricket Reinforcement Pulse'}</span>
          </button>
        </form>

        <div className="lg:col-span-3 rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <Activity className="w-5 h-5 text-indigo-600" />
                <span>Cricket Reinforcement Audit Ledger ({logs.length})</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Verified Signal X3DH &amp; HMAC-SHA512 receipts bound to {snapshot.anchorPhoneLine} (
                {snapshot.anchorPhoneDigits}).
              </p>
            </div>
            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search pulse receipts..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2">
              <KeyRound className="w-6 h-6 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">
                No Cricket reinforcement pulses recorded yet
              </div>
              <p className="text-xs text-slate-500">
                Click &ldquo;Lock Everything &amp; Build into 512-568-4013&rdquo; or dispatch a
                reinforcement directive to generate cryptographic carrier receipts.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {filteredLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-bold text-slate-900">
                      #{entry.sequenceNumber} · {entry.id} · {entry.targetServerName}
                    </span>
                    <span className="text-emerald-700 font-semibold tabular-nums">
                      ACK · {entry.latencyMs} ms · {entry.deliveryMode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{entry.directive}</p>
                  <div className="text-[11px] font-mono text-slate-500 flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                    <span>Root: {entry.chainRootSha256.slice(0, 14)}…</span>
                    <span>Signal SHA: {entry.signalSha256.slice(0, 14)}…</span>
                    <span>HMAC: {entry.hmacSha512Prefix}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
