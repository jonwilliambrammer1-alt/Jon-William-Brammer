import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  KeyRound,
  Lock,
  Network,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  GOV_COMMS_CONNECTIONS_KEY,
  GOV_COMMS_PACKETS_KEY,
  GOV_COMMS_UPDATED_EVENT,
  buildGovCommsBoundCertificates,
  computeGovCommsSummary,
  filterGovCommsPackets,
  normalizeSavedGovCommsConnections,
  type FirstNetPriorityProfile,
  type GovCommsBindingGroup,
  type GovCommsCertificateBundle,
  type GovCommsConnectionState,
  type GovCommsNetworkId,
  type GovCommsPacketRecord,
  type NeuroGovTier,
} from '../utils/govCommsNetwork';

const QUICK_DISPATCHES: ReadonlyArray<{
  label: string;
  target: GovCommsNetworkId | 'dual-mesh';
  priority: 'EMERGENCY_PREEMPT' | 'PRIORITY_GOV' | 'STANDARD';
  text: string;
}> = [
  {
    label: 'Band 14 FirstNet Emergency Priority Check',
    target: 'firstnet-band14',
    priority: 'EMERGENCY_PREEMPT',
    text: 'FIRSTNET BAND 14 PRIORITY BEACON: 512-568-4013 responder uplink verified at QCI-65 MCPTT with active RF 700 MHz fail-safe.',
  },
  {
    label: 'NeuroGovComms EIN 43-3387304 Telemetry Sync',
    target: 'neurogov-comms',
    priority: 'PRIORITY_GOV',
    text: 'NEUROGOVCOMMS SOVEREIGN RELAY: JON BRAMMER ENTERPRISE GOVERNMENT (EIN 43-3387304) NIST SP 800-53 & CypherWorx posture nominal.',
  },
  {
    label: 'Dual-Mesh Simultaneous Dispatch (FirstNet + NeuroGov)',
    target: 'dual-mesh',
    priority: 'EMERGENCY_PREEMPT',
    text: 'DUAL-MESH SYNCHRONIZED TRANSMISSION: Binding FirstNet Communications Band 14 with NeuroGovComms across 512-568-4013 & 512-527-4086.',
  },
];

export const FirstNetNeuroGovHub: React.FC = () => {
  const [connections, setConnections] = useState<GovCommsConnectionState[]>(() => {
    const saved = loadSavedState<GovCommsConnectionState[] | null>(
      GOV_COMMS_CONNECTIONS_KEY,
      null
    );
    return normalizeSavedGovCommsConnections(saved);
  });

  const [packets, setPackets] = useState<GovCommsPacketRecord[]>(() => {
    const saved = loadSavedState<GovCommsPacketRecord[]>(GOV_COMMS_PACKETS_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [syncingBridge, setSyncingBridge] = useState<boolean>(false);
  const [dispatching, setDispatching] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [targetScope, setTargetScope] = useState<GovCommsNetworkId | 'dual-mesh'>('dual-mesh');
  const [priorityLevel, setPriorityLevel] = useState<
    'EMERGENCY_PREEMPT' | 'PRIORITY_GOV' | 'STANDARD'
  >('PRIORITY_GOV');
  const [dispatchText, setDispatchText] = useState<string>('');

  const [networkFilter, setNetworkFilter] = useState<'all' | GovCommsNetworkId>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [certBundle, setCertBundle] = useState<GovCommsCertificateBundle>(() =>
    buildGovCommsBoundCertificates()
  );
  const [certDigestSha256, setCertDigestSha256] = useState<string>('');
  const [certGroupFilter, setCertGroupFilter] = useState<'all' | GovCommsBindingGroup>('all');
  const [certSearchQuery, setCertSearchQuery] = useState<string>('');

  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshFromServer = useCallback(async () => {
    setLoadingStatus(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gov-comms/status');
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.connections)) {
        throw new Error(data?.error || 'Unable to query FirstNet / NeuroGovComms status.');
      }
      if (!isMountedRef.current) return;
      setConnections(data.connections as GovCommsConnectionState[]);
      saveState(GOV_COMMS_CONNECTIONS_KEY, data.connections);
      if (data?.certificateBundle) {
        setCertBundle(data.certificateBundle as GovCommsCertificateBundle);
      }
      if (typeof data?.certificateDigestSha256 === 'string') {
        setCertDigestSha256(data.certificateDigestSha256);
      }
      if (Array.isArray(data.packets)) {
        setPackets(data.packets as GovCommsPacketRecord[]);
        saveState(GOV_COMMS_PACKETS_KEY, data.packets);
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || 'Status fetch failed.');
    } finally {
      if (isMountedRef.current) {
        setLoadingStatus(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshFromServer();
  }, [refreshFromServer]);

  useEffect(() => {
    saveState(GOV_COMMS_CONNECTIONS_KEY, connections);
  }, [connections]);

  useEffect(() => {
    saveState(GOV_COMMS_PACKETS_KEY, packets);
  }, [packets]);

  useEffect(() => {
    const handleShutdownReset = () => {
      const latestConns = loadSavedState<GovCommsConnectionState[] | null>(
        GOV_COMMS_CONNECTIONS_KEY,
        null
      );
      const latestPackets = loadSavedState<GovCommsPacketRecord[]>(GOV_COMMS_PACKETS_KEY, []);
      setConnections(normalizeSavedGovCommsConnections(latestConns));
      setPackets(Array.isArray(latestPackets) ? latestPackets : []);
      setErrorMsg(null);
    };
    window.addEventListener(GOV_COMMS_UPDATED_EVENT, handleShutdownReset);
    return () => {
      window.removeEventListener(GOV_COMMS_UPDATED_EVENT, handleShutdownReset);
    };
  }, []);

  const summary = useMemo(
    () => computeGovCommsSummary(connections, packets),
    [connections, packets]
  );

  const filteredPackets = useMemo(
    () => filterGovCommsPackets(packets, { networkFilter, searchQuery }),
    [packets, networkFilter, searchQuery]
  );

  const filteredCerts = useMemo(() => {
    const query = certSearchQuery.trim().toLowerCase();
    return certBundle.certificates.filter((cert) => {
      if (certGroupFilter !== 'all' && cert.bindingGroup !== certGroupFilter) {
        return false;
      }
      if (!query) return true;
      return (
        cert.title.toLowerCase().includes(query) ||
        cert.source.toLowerCase().includes(query) ||
        cert.categoryLabel.toLowerCase().includes(query)
      );
    });
  }, [certBundle.certificates, certGroupFilter, certSearchQuery]);

  const handleUpdateLink = async (
    networkId: GovCommsNetworkId,
    payload: {
      connect?: boolean;
      firstNetPriority?: FirstNetPriorityProfile;
      neuroGovTier?: NeuroGovTier;
      rekey?: boolean;
    }
  ) => {
    setBusyActionId(networkId);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gov-comms/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ networkId, ...payload }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.connections)) {
        throw new Error(data?.error || 'Connection update failed.');
      }
      if (!isMountedRef.current) return;
      setConnections(data.connections as GovCommsConnectionState[]);
      saveState(GOV_COMMS_CONNECTIONS_KEY, data.connections);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || 'Unable to update connection state.');
    } finally {
      if (isMountedRef.current) {
        setBusyActionId(null);
      }
    }
  };

  const handleSyncRfVpn = async () => {
    setSyncingBridge(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gov-comms/sync-rf-vpn', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.connections)) {
        throw new Error(data?.error || 'RF/VPN sync failed.');
      }
      if (!isMountedRef.current) return;
      setConnections(data.connections as GovCommsConnectionState[]);
      saveState(GOV_COMMS_CONNECTIONS_KEY, data.connections);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || 'Unable to synchronize RF & VPN uplink.');
    } finally {
      if (isMountedRef.current) {
        setSyncingBridge(false);
      }
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = dispatchText.trim();
    if (!clean || dispatching) return;

    setDispatching(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gov-comms/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetScope,
          payload: clean,
          priorityLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.dispatched)) {
        throw new Error(data?.error || 'Packet transmission failed.');
      }
      if (!isMountedRef.current) return;

      const updatedConns = data.connections as GovCommsConnectionState[];
      const addedPackets = data.dispatched as GovCommsPacketRecord[];
      setConnections(updatedConns);
      saveState(GOV_COMMS_CONNECTIONS_KEY, updatedConns);
      setPackets((prev) => {
        const next = [...addedPackets, ...prev].slice(0, 100);
        saveState(GOV_COMMS_PACKETS_KEY, next);
        return next;
      });
      setDispatchText('');
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || 'Encrypted transmission failed.');
    } finally {
      if (isMountedRef.current) {
        setDispatching(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & KPI Overview */}
      <div className="bg-slate-950 text-slate-100 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 text-xs font-mono uppercase tracking-widest text-cyan-400">
              <Network className="w-4 h-4" />
              <span>Public Safety Band 14 &amp; Sovereign Governance Mesh</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white">
              FirstNet Communications &amp; NeuroGovComms
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              Encrypted priority uplinks uniting AT&amp;T FirstNet Band 14 (700 MHz MCPTT preemption)
              and JON BRAMMER ENTERPRISE GOVERNMENT NeuroGovComms (EIN 43-3387304) across lines
              512-568-4013 and 512-527-4086.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSyncRfVpn}
              disabled={syncingBridge}
              className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center space-x-2 cursor-pointer transition-colors disabled:opacity-50"
            >
              <Radio className={`w-4 h-4 ${syncingBridge ? 'animate-spin' : ''}`} />
              <span>Sync RF 700 MHz &amp; Minute VPN</span>
            </button>
            <button
              type="button"
              onClick={refreshFromServer}
              disabled={loadingStatus}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center space-x-2 cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 text-cyan-400 ${loadingStatus ? 'animate-spin' : ''}`} />
              <span>Refresh Connections</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Active Connections
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {summary.connectedCount} / {summary.totalConnections}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              FirstNet + NeuroGovComms
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Avg Link Latency
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-cyan-300">
              {summary.avgLatencyMs} ms
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">QCI-65 &amp; Executive SLA</div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Sealed Packets
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-indigo-300">
              {summary.ackedPackets} / {summary.totalPackets}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              Signal X3DH Verified
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Primary Telecom Line
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-300">
              512-568-4013
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              Sec: 512-527-4086
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-700/70 text-xs font-mono text-rose-200 flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Dual Connection Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {connections.map((conn) => {
          const isConnected = conn.status === 'connected';
          const isBusy = busyActionId === conn.id;
          const isFirstNet = conn.id === 'firstnet-band14';
          return (
            <div
              key={conn.id}
              className="bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-cyan-300">
                      {conn.shortCode}
                    </span>
                    <h3 className="text-lg font-bold font-serif text-white">{conn.name}</h3>
                  </div>
                  <p className="text-xs text-slate-400">{conn.networkSpec}</p>
                </div>

                <span
                  className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg text-[11px] font-mono font-semibold border ${
                    isConnected
                      ? 'bg-emerald-950 border-emerald-700/60 text-emerald-300'
                      : 'bg-amber-950 border-amber-700/60 text-amber-300'
                  }`}
                >
                  {isConnected ? (
                    <Wifi className="w-3.5 h-3.5" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5" />
                  )}
                  <span className="uppercase">{conn.status}</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Primary Line</div>
                  <div className="mt-0.5 font-semibold text-white">{conn.primaryLine}</div>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Latency / Signal</div>
                  <div className="mt-0.5 font-semibold text-cyan-300">
                    {conn.latencyMs}ms · {conn.signalDbm} dBm
                  </div>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-400 uppercase">Signal Epoch</div>
                  <div className="mt-0.5 font-semibold text-emerald-400">
                    Epoch {conn.signalEpoch} · {conn.packetsSent} TX
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2 text-slate-400 font-mono">
                  <span>Band: {conn.frequencyBand}</span>
                  <span>
                    Bridge: {conn.rfSyncedMhz ? `${conn.rfSyncedMhz.toFixed(1)} MHz · ` : ''}
                    VPN {conn.vpnExitCode || 'SYNCED'}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-400 font-mono">
                  <span className="text-emerald-400 inline-flex items-center space-x-1">
                    <Lock className="w-3 h-3" />
                    <span>{conn.encryptionSuite}</span>
                  </span>
                  <span>
                    Relay:{' '}
                    {conn.externalGatewayConfigured
                      ? 'External HTTPS Gateway Live'
                      : 'Internal Encrypted Core'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 font-mono">
                  <span className="inline-flex items-center space-x-1.5 text-amber-300">
                    <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {conn.boundCertificatesCount} Certs Bound ({conn.communicationsCertCount}{' '}
                      Comms · {conn.csAndCodingCertCount} CS/Coding · {conn.icsAndAiCertCount}{' '}
                      ICS/AI · {conn.safetyAndSecurityCertCount + conn.legalAndOpsCertCount}{' '}
                      Safety/Legal/Ops)
                    </span>
                  </span>
                  {conn.certificateDigestSha256 && (
                    <span className="text-[11px] text-cyan-300">
                      SHA {conn.certificateDigestSha256.slice(0, 10)}
                    </span>
                  )}
                </div>
              </div>

              {/* Priority / Tier Controls */}
              <div className="space-y-2">
                <label
                  htmlFor={`${conn.id}-mode-select`}
                  className="block text-[11px] uppercase tracking-wider font-semibold text-slate-400"
                >
                  {isFirstNet ? 'FirstNet Band 14 Priority Profile' : 'NeuroGovComms Clearance Tier'}
                </label>
                {isFirstNet ? (
                  <select
                    id={`${conn.id}-mode-select`}
                    value={conn.firstNetPriority || 'mcptt-preemption'}
                    onChange={(e) =>
                      handleUpdateLink('firstnet-band14', {
                        firstNetPriority: e.target.value as FirstNetPriorityProfile,
                      })
                    }
                    disabled={isBusy}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
                  >
                    <option value="mcptt-preemption">QCI-65 MCPTT · Ruthless Preemption</option>
                    <option value="disaster-response">QCI-66 Public Safety Emergency Incident</option>
                    <option value="standard-patrol">QCI-69 Tactical Responder Standby</option>
                  </select>
                ) : (
                  <select
                    id={`${conn.id}-mode-select`}
                    value={conn.neuroGovTier || 'sovereign-omega'}
                    onChange={(e) =>
                      handleUpdateLink('neurogov-comms', {
                        neuroGovTier: e.target.value as NeuroGovTier,
                      })
                    }
                    disabled={isBusy}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
                  >
                    <option value="sovereign-omega">
                      NIST SP 800-53 · Sovereign Executive Relay
                    </option>
                    <option value="ein-audit">
                      IRS CP575E · Legal &amp; Enterprise Audit Channel
                    </option>
                    <option value="cognitive-telemetry">Neuro-Telemetry Adaptive AI Sync</option>
                  </select>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleUpdateLink(conn.id, { connect: !isConnected })}
                  disabled={isBusy}
                  className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-2 cursor-pointer transition-colors disabled:opacity-50 ${
                    isConnected
                      ? 'bg-slate-900 hover:bg-slate-800 border border-rose-700/60 text-rose-300'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {isConnected ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
                  <span>{isConnected ? 'Disconnect Link' : 'Connect Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleUpdateLink(conn.id, { rekey: true })}
                  disabled={isBusy || !isConnected}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center space-x-1.5 cursor-pointer disabled:opacity-40"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Rekey X3DH</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dispatch Composer & Telemetry Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
          <h3 className="text-base font-bold font-serif text-white flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Encrypted Dispatch Composer</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="gov-target-scope"
                className="block text-[11px] uppercase tracking-wider font-semibold text-slate-400"
              >
                Target Network
              </label>
              <select
                id="gov-target-scope"
                value={targetScope}
                onChange={(e) =>
                  setTargetScope(e.target.value as GovCommsNetworkId | 'dual-mesh')
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
              >
                <option value="dual-mesh">Dual Mesh (FirstNet + NeuroGovComms)</option>
                <option value="firstnet-band14">FirstNet Band 14 Only</option>
                <option value="neurogov-comms">NeuroGovComms Only</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="gov-priority-level"
                className="block text-[11px] uppercase tracking-wider font-semibold text-slate-400"
              >
                Priority Tag
              </label>
              <select
                id="gov-priority-level"
                value={priorityLevel}
                onChange={(e) =>
                  setPriorityLevel(
                    e.target.value as 'EMERGENCY_PREEMPT' | 'PRIORITY_GOV' | 'STANDARD'
                  )
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:ring-2 focus:ring-cyan-500 outline-none"
              >
                <option value="EMERGENCY_PREEMPT">EMERGENCY_PREEMPT (QCI-65)</option>
                <option value="PRIORITY_GOV">PRIORITY_GOV (Executive)</option>
                <option value="STANDARD">STANDARD</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
              Quick Presets
            </div>
            <div className="space-y-2">
              {QUICK_DISPATCHES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTargetScope(preset.target);
                    setPriorityLevel(preset.priority);
                    setDispatchText(preset.text);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-cyan-200 transition-colors cursor-pointer truncate"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleDispatch} className="space-y-3">
            <label
              htmlFor="gov-dispatch-input"
              className="block text-[11px] uppercase tracking-wider font-semibold text-slate-400"
            >
              Encrypted Dispatch Payload
            </label>
            <textarea
              id="gov-dispatch-input"
              rows={4}
              value={dispatchText}
              onChange={(e) => setDispatchText(e.target.value)}
              placeholder="Enter mission-critical FirstNet or NeuroGovComms payload..."
              className="w-full px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:ring-2 focus:ring-cyan-500 outline-none font-mono resize-y"
            />
            <button
              type="submit"
              disabled={dispatching || !dispatchText.trim() || summary.connectedCount === 0}
              className="w-full px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-sm flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
            >
              {dispatching ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Sealing &amp; Dispatching...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Transmit Encrypted Packet</span>
                </>
              )}
            </button>
          </form>
        </div>

        <div className="xl:col-span-7 bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              <h3 className="text-base sm:text-lg font-bold font-serif text-white">
                FirstNet &amp; NeuroGovComms Packet Ledger
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search packets..."
                  aria-label="Search packets"
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 outline-none w-44"
                />
              </div>

              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'firstnet-band14', label: 'FirstNet' },
                  { id: 'neurogov-comms', label: 'NeuroGov' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setNetworkFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                    networkFilter === tab.id
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredPackets.length === 0 ? (
            <div className="py-14 px-4 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/40 space-y-2">
              <Network className="w-7 h-7 text-cyan-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">
                No Dispatched Packets Yet
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Use the Encrypted Dispatch Composer on the left to transmit AES-256-GCM + Signal
                X3DH sealed frames across FirstNet Communications Band 14 or NeuroGovComms.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Network</th>
                    <th className="py-2.5 px-3">Priority &amp; Payload</th>
                    <th className="py-2.5 px-3">Crypto Digest</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredPackets.map((pkt) => (
                    <tr key={pkt.id} className="hover:bg-slate-900/50">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-white">{pkt.networkName}</div>
                        <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                          #{pkt.sequenceNumber} · {pkt.latencyMs}ms
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-sm">
                        <div className="text-[11px] font-mono text-cyan-300">
                          {pkt.priorityLevel} · {pkt.boundCertificatesCount} Certs Attested
                        </div>
                        <div className="text-slate-200 break-words mt-0.5">{pkt.payload}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        <div>SHA {pkt.aes256Sha256.slice(0, 10)}</div>
                        <div>SIG {pkt.signalSha256.slice(0, 10)}</div>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-700/60 text-emerald-300 font-mono text-[11px]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{pkt.acknowledged ? 'SEALED ACK' : 'BUFFERED'}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Full 86-Certificate Bound Training Matrix */}
      <div className="bg-slate-950 text-slate-100 rounded-3xl p-6 border border-slate-800 shadow-xl space-y-5">
        <div className="flex flex-col gap-4 border-b border-slate-800 pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <Award className="w-5 h-5 text-amber-400" />
                <h3 className="text-base sm:text-lg font-bold font-serif text-white">
                  All Bound Certifications &amp; Training Credentials ({certBundle.totalCount})
                </h3>
              </div>
              <p className="text-xs text-slate-400">
                Complete verified Jon William Brammer training portfolio ({certBundle.cypherWorxCount}{' '}
                CypherWorx · {certBundle.edovoCount} Edovo · {certBundle.totalCeus} CEUs ·{' '}
                {certBundle.totalClockHours} Clock Hours) attested across FirstNet Communications
                Band 14 and NeuroGovComms.
                {certDigestSha256 ? ` Manifest SHA-256: ${certDigestSha256.slice(0, 16)}` : ''}
              </p>
            </div>

            <div className="relative self-start lg:self-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={certSearchQuery}
                onChange={(e) => setCertSearchQuery(e.target.value)}
                placeholder="Search all 86 certificates..."
                aria-label="Filter bound certificates"
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 outline-none w-56"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All (${certBundle.totalCount})` },
                { id: 'communications', label: `Comms (${certBundle.communicationsCount})` },
                {
                  id: 'cs-coding',
                  label: `CS & Coding (${
                    certBundle.computerScienceCount + certBundle.codingProgrammingCount
                  })`,
                },
                { id: 'ics-ai', label: `ICS & AI (${certBundle.icsAndAiCount})` },
                {
                  id: 'safety-security',
                  label: `Safety & Security (${certBundle.safetyAndSecurityCount})`,
                },
                {
                  id: 'legal-operations',
                  label: `Legal & Ops (${certBundle.legalAndOpsCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCertGroupFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  certGroupFilter === tab.id
                    ? 'bg-amber-600 border-amber-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px] overflow-y-auto pr-1">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-950 z-10">
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3">Certificate of Training ({filteredCerts.length})</th>
                <th className="py-2.5 px-3">Domain &amp; Source</th>
                <th className="py-2.5 px-3">Score &amp; Issued</th>
                <th className="py-2.5 px-3 text-right">Bound Connections</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredCerts.map((cert) => (
                <tr key={cert.id} className="hover:bg-slate-900/50">
                  <td className="py-3 px-3 font-semibold text-white max-w-md">{cert.title}</td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <div className="text-amber-300">{cert.categoryLabel}</div>
                    <div className="text-slate-400">
                      {cert.source}
                      {typeof cert.ceu === 'number' && cert.ceu > 0 ? ` · ${cert.ceu} CEU` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap tabular-nums">
                    <div>{cert.scoreOrStatus}</div>
                    <div className="text-slate-500">{cert.issuedDate}</div>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap font-mono text-[11px]">
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-cyan-950 border border-cyan-700/60 text-cyan-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>FirstNet B14 + NeuroGov</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredCerts.length === 0 && (
            <div className="py-8 text-center text-xs font-mono text-slate-400">
              No certificates match the active search or category filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
