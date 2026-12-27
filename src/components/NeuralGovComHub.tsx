import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Lock,
  Radio,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  NEURAL_GOV_COM_BROADCAST_CHANNEL,
  NEURAL_GOV_COM_PRIORITIES,
  NEURAL_GOV_COM_ROUTING_LABELS,
  createDefaultNeuralGovComChannels,
  filterNeuralGovComMessages,
  summarizeNeuralGovCom,
  type NeuralGovComChannel,
  type NeuralGovComChannelId,
  type NeuralGovComMessage,
  type NeuralGovComPriority,
  type NeuralGovComRoutingMode,
} from '../utils/neuralGovComCore';
import type { GovAccessEvaluationResult } from '../utils/govAccessPolicy';

type StreamState = 'connecting' | 'live' | 'reconnecting' | 'offline';

interface IntegritySnapshot {
  valid: boolean;
  checkedCount: number;
  brokenMessageId: string | null;
}

const PRESET_DISPATCHES: ReadonlyArray<{
  label: string;
  channelId: NeuralGovComChannelId;
  priority: NeuralGovComPriority;
  text: string;
}> = [
  {
    label: 'Federal Readiness Check',
    channelId: 'ngc-fed-core',
    priority: 'GOV-PRIORITY',
    text: 'NeuralGovCom readiness check: Federal mesh channels operational under local AES-256-GCM sealing.',
  },
  {
    label: 'Public Safety Alert Relay',
    channelId: 'ngc-state-ps',
    priority: 'GOV-CRITICAL',
    text: 'State & public safety coordination ping: confirm desk receipt across regional emergency links.',
  },
  {
    label: 'Allied Liaison Sync',
    channelId: 'ngc-allied-5e',
    priority: 'GOV-RESTRICTED',
    text: 'Allied ministry coordination notice: verify zero-trust relay routing posture and chain integrity.',
  },
];

function priorityBadgeClass(priority: NeuralGovComPriority): string {
  switch (priority) {
    case 'GOV-CRITICAL':
      return 'bg-rose-950/70 border-rose-500/40 text-rose-300';
    case 'GOV-PRIORITY':
      return 'bg-amber-950/70 border-amber-500/40 text-amber-300';
    case 'GOV-RESTRICTED':
      return 'bg-indigo-950/70 border-indigo-500/40 text-indigo-300';
    default:
      return 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300';
  }
}

export const NeuralGovComHub: React.FC = () => {
  const [channels, setChannels] = useState<NeuralGovComChannel[]>(() =>
    createDefaultNeuralGovComChannels()
  );
  const [messages, setMessages] = useState<NeuralGovComMessage[]>([]);
  const [integrity, setIntegrity] = useState<IntegritySnapshot>({
    valid: true,
    checkedCount: 0,
    brokenMessageId: null,
  });
  const [externalRelayConfigured, setExternalRelayConfigured] = useState(false);
  const [policyMode, setPolicyMode] = useState('gov-only-locked');
  const [activeWatchers, setActiveWatchers] = useState(1);
  const [streamState, setStreamState] = useState<StreamState>('connecting');

  // Gate verification
  const [gateInput, setGateInput] = useState('ops@dhs.gov');
  const [gateResult, setGateResult] = useState<GovAccessEvaluationResult | null>(null);
  const [isVerifyingGate, setIsVerifyingGate] = useState(false);

  // Composer
  const [selectedChannelId, setSelectedChannelId] =
    useState<NeuralGovComChannelId>('ngc-fed-core');
  const [senderIdentity, setSenderIdentity] = useState('ops@dhs.gov');
  const [priority, setPriority] = useState<NeuralGovComPriority>('GOV-PRIORITY');
  const [payload, setPayload] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [confirmFlushArmed, setConfirmFlushArmed] = useState(false);

  // Filters
  const [channelFilter, setChannelFilter] = useState<'all' | NeuralGovComChannelId>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | NeuralGovComPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applySnapshot = (data: any) => {
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.channels)) setChannels(data.channels);
    if (Array.isArray(data.messages)) setMessages(data.messages);
    if (data.integrity) setIntegrity(data.integrity);
    if (typeof data.externalRelayConfigured === 'boolean') {
      setExternalRelayConfigured(data.externalRelayConfigured);
    }
    if (typeof data.policyMode === 'string') setPolicyMode(data.policyMode);
    if (typeof data.activeWatchers === 'number') setActiveWatchers(data.activeWatchers);
  };

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const bc = new BroadcastChannel(NEURAL_GOV_COM_BROADCAST_CHANNEL);
    broadcastRef.current = bc;
    bc.onmessage = (evt) => {
      if (evt.data?.kind === 'snapshot' && evt.data.snapshot) {
        applySnapshot(evt.data.snapshot);
      }
    };
    return () => {
      bc.close();
      broadcastRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('EventSource' in window)) {
      setStreamState('offline');
      return;
    }
    let closed = false;
    setStreamState('connecting');
    const es = new EventSource('/api/neural-gov-com/stream');

    es.addEventListener('snapshot', (e) => {
      if (closed) return;
      try {
        setStreamState('live');
        applySnapshot(JSON.parse((e as MessageEvent).data));
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('update', (e) => {
      if (closed) return;
      try {
        setStreamState('live');
        applySnapshot(JSON.parse((e as MessageEvent).data));
      } catch {
        // Ignore
      }
    });

    es.addEventListener('subscribers', (e) => {
      if (closed) return;
      try {
        const d = JSON.parse((e as MessageEvent).data);
        if (typeof d.activeWatchers === 'number') setActiveWatchers(d.activeWatchers);
      } catch {
        // Ignore
      }
    });

    es.addEventListener('heartbeat', (e) => {
      if (closed) return;
      try {
        const d = JSON.parse((e as MessageEvent).data);
        setStreamState('live');
        if (typeof d.activeWatchers === 'number') setActiveWatchers(d.activeWatchers);
      } catch {
        // Ignore
      }
    });

    es.onerror = () => {
      if (closed) return;
      setStreamState(
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'reconnecting'
      );
    };

    return () => {
      closed = true;
      es.close();
    };
  }, []);

  const summary = useMemo(() => summarizeNeuralGovCom(channels, messages), [channels, messages]);
  const filteredMessages = useMemo(
    () => filterNeuralGovComMessages(messages, channelFilter, priorityFilter, searchQuery),
    [messages, channelFilter, priorityFilter, searchQuery]
  );

  const handleVerifyIdentity = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsVerifyingGate(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/neural-gov-com/verify-identity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identity: gateInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.evaluation) {
        setGateResult(data.evaluation);
        if (data.evaluation.allowed) {
          setSenderIdentity(gateInput.trim().toLowerCase());
        }
      } else {
        setErrorMsg(data.error || 'Could not evaluate identity.');
      }
    } catch {
      setErrorMsg('Could not reach NeuralGovCom server to verify identity.');
    } finally {
      setIsVerifyingGate(false);
    }
  };

  const handleTransmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    setIsSending(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/neural-gov-com/transmit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId: selectedChannelId,
          senderIdentity: senderIdentity.trim(),
          priority,
          payload: payload.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Transmission blocked.');
        return;
      }
      setPayload('');
      if (data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      }
      setStatusMsg(
        `Sealed & logged ${data.message.id} on ${data.message.channelCode} (${
          data.message.relayStatus === 'external-delivered'
            ? 'external relay delivered'
            : 'local AES-256-GCM vault'
        }).`
      );
    } catch {
      setErrorMsg('Could not reach NeuralGovCom server to transmit.');
    } finally {
      setIsSending(false);
    }
  };

  const handleChannelUpdate = async (
    channelId: NeuralGovComChannelId,
    patch: { status?: 'active' | 'standby-locked'; routingMode?: NeuralGovComRoutingMode }
  ) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/neural-gov-com/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId, ...patch }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      } else {
        setErrorMsg(data.error || 'Channel update failed.');
      }
    } catch {
      setErrorMsg('Could not update channel state.');
    }
  };

  const handleAcknowledge = async (messageId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/neural-gov-com/acknowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId,
          acknowledger: senderIdentity.trim() || 'ops@dhs.gov',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not acknowledge transmission.');
        return;
      }
      if (data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
      }
      setStatusMsg(`Acknowledged ${messageId} as ${senderIdentity.trim() || 'ops@dhs.gov'}.`);
    } catch {
      setErrorMsg('Could not reach server to acknowledge message.');
    }
  };

  const handleFlushBuffer = async () => {
    if (!confirmFlushArmed) {
      setConfirmFlushArmed(true);
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flushTimerRef.current = setTimeout(() => setConfirmFlushArmed(false), 5000);
      return;
    }
    setConfirmFlushArmed(false);
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    try {
      const res = await fetch('/api/neural-gov-com/flush', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.ok && data.snapshot) {
        applySnapshot(data.snapshot);
        broadcastRef.current?.postMessage({ kind: 'snapshot', snapshot: data.snapshot });
        setStatusMsg('Flushed NeuralGovCom buffer and placed all 5 channels in standby lock.');
      }
    } catch {
      setErrorMsg('Could not flush NeuralGovCom buffer.');
    }
  };

  const streamLabel =
    streamState === 'live'
      ? 'Live Stream Connected'
      : streamState === 'connecting'
      ? 'Connecting…'
      : streamState === 'reconnecting'
      ? 'Reconnecting…'
      : 'Offline';

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* Header & KPI Strip */}
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  streamState === 'live' ? 'text-emerald-400' : 'text-cyan-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    streamState === 'live' ? 'bg-emerald-400 animate-pulse' : 'bg-cyan-400'
                  }`}
                  aria-hidden="true"
                />
                {streamLabel}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300 tabular-nums">
                {activeWatchers} operator{activeWatchers === 1 ? '' : 's'}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-amber-300">
                {policyMode === 'gov-only-locked' ? 'Gov-Only Enforced' : policyMode}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className={integrity.valid ? 'text-emerald-400' : 'text-rose-400'}>
                {integrity.valid
                  ? `Chain Verified (${integrity.checkedCount})`
                  : `Chain Alert (${integrity.brokenMessageId})`}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 text-balance">
              <Cpu className="w-6 h-6 text-cyan-400 shrink-0" />
              <span>NeuralGovCom</span>
              <span className="text-xs font-mono uppercase px-2 py-0.5 rounded-full bg-amber-950/60 border border-amber-500/40 text-amber-300 whitespace-nowrap">
                Gov-Only Hub
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              Government-only neural communications hub with server-enforced domain gating
              (.gov, .mil, allied, and treaty zones), AES-256-GCM envelope sealing, and a
              tamper-evident SHA-256 transmission ledger.{' '}
              <span className="text-slate-500">
                {externalRelayConfigured
                  ? 'External HTTPS relay configured.'
                  : 'Running in local sealed vault mode (not connected to classified federal networks).'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleFlushBuffer}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                confirmFlushArmed
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmFlushArmed ? 'Confirm Flush & Lock' : 'Flush Buffer'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Active Channels</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
              {summary.activeChannels}/{summary.totalChannels}
            </div>
            <div className="text-xs text-slate-500">Jurisdiction-scoped</div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Sealed Transmissions</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">
              {summary.totalMessages}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.criticalMessages} critical priority
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Acknowledged</div>
            <div className="text-lg font-bold font-mono tabular-nums text-cyan-300">
              {summary.ackedMessages}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {summary.totalMessages > 0
                ? `${Math.round((summary.ackedMessages / summary.totalMessages) * 100)}% confirmed`
                : 'Awaiting traffic'}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Avg Neural Latency</div>
            <div className="text-lg font-bold font-mono tabular-nums text-indigo-300">
              {summary.avgLatencyMs} ms
            </div>
            <div className="text-xs text-slate-500">
              {externalRelayConfigured ? 'HTTPS Relay Ready' : 'Local Sealed Vault'}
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

      {/* Channels Grid */}
      <section aria-labelledby="ngc-channels-heading" className="space-y-3">
        <h3 id="ngc-channels-heading" className="text-base font-bold text-white flex items-center gap-2">
          <Radio className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>Government-Only Neural Channels</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {channels.map((ch) => {
            const isSelected = selectedChannelId === ch.id;
            const isActive = ch.status === 'active';
            return (
              <div
                key={ch.id}
                className={`rounded-xl bg-slate-950 border p-4 space-y-3 transition-colors ${
                  isSelected ? 'border-cyan-500/70' : 'border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedChannelId(ch.id)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-[11px] font-mono text-cyan-300 font-semibold">
                      {ch.code}
                    </div>
                    <div className="text-sm font-bold text-white leading-snug">{ch.name}</div>
                  </button>
                  <button
                    type="button"
                    aria-label={`${isActive ? 'Lock' : 'Activate'} ${ch.name}`}
                    onClick={() =>
                      void handleChannelUpdate(ch.id, {
                        status: isActive ? 'standby-locked' : 'active',
                      })
                    }
                    className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-amber-300'
                    }`}
                  >
                    {isActive ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug">{ch.description}</p>

                <select
                  aria-label={`Routing mode for ${ch.name}`}
                  value={ch.routingMode}
                  onChange={(e) =>
                    void handleChannelUpdate(ch.id, {
                      routingMode: e.target.value as NeuralGovComRoutingMode,
                    })
                  }
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  {(Object.keys(NEURAL_GOV_COM_ROUTING_LABELS) as NeuralGovComRoutingMode[]).map(
                    (mode) => (
                      <option key={mode} value={mode}>
                        {NEURAL_GOV_COM_ROUTING_LABELS[mode]}
                      </option>
                    )
                  )}
                </select>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums border-t border-slate-800/80 pt-2">
                  <span>{ch.latencyMs} ms</span>
                  <span>
                    {ch.packetCount} pkt · {ch.ackedCount} ack
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Split Gate Verifier + Encrypted Dispatch Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="ngc-gate-heading"
          className="lg:col-span-5 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-800 pb-3 space-y-1">
            <h3 id="ngc-gate-heading" className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Government-Only Access Gate</span>
            </h3>
            <p className="text-xs text-slate-400">
              Domain policy verification only (not PIV/CAC hardware authentication). Non-government
              senders are rejected with HTTP 403 by the server.
            </p>
          </div>

          <form onSubmit={handleVerifyIdentity} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="Government email or domain to verify"
              value={gateInput}
              onChange={(e) => setGateInput(e.target.value)}
              placeholder="ops@dhs.gov or nato.int"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            />
            <button
              type="submit"
              disabled={isVerifyingGate}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {isVerifyingGate ? 'Checking…' : 'Verify Gate'}
            </button>
          </form>

          {gateResult && (
            <div
              role="status"
              className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                gateResult.allowed
                  ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {gateResult.allowed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>
                  {gateResult.allowed ? 'AUTHORIZED' : 'DENIED'} ·{' '}
                  {gateResult.matchedScope || 'Unverified Domain'}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-90">{gateResult.reason}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
            {['ops@dhs.gov', 'cmd@army.mil', 'liaison@nato.int', 'user@gmail.com'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setGateInput(sample)}
                className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="ngc-composer-heading"
          className="lg:col-span-7 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-800 pb-3 space-y-1">
            <h3 id="ngc-composer-heading" className="text-base font-bold text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Encrypted Neural Dispatch</span>
            </h3>
            <p className="text-xs text-slate-400">
              Seals every transmission with AES-256-GCM and appends it to the SHA-256 hash chain.
            </p>
          </div>

          <form onSubmit={handleTransmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Channel</span>
                <select
                  value={selectedChannelId}
                  onChange={(e) => setSelectedChannelId(e.target.value as NeuralGovComChannelId)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.code} · {ch.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Sender (Gov Email/Domain)</span>
                <input
                  type="text"
                  value={senderIdentity}
                  onChange={(e) => setSenderIdentity(e.target.value)}
                  placeholder="ops@dhs.gov"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Priority</span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as NeuralGovComPriority)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  {NEURAL_GOV_COM_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <textarea
              rows={3}
              aria-label="NeuralGovCom transmission payload"
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              placeholder="Enter government-only neural transmission message…"
              maxLength={1500}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {PRESET_DISPATCHES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSelectedChannelId(preset.channelId);
                      setPriority(preset.priority);
                      setPayload(preset.text);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={isSending}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSending ? 'Sealing…' : 'Seal & Transmit'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Live Hash-Chained Transmission Ledger */}
      <section
        aria-labelledby="ngc-ledger-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <h3 id="ngc-ledger-heading" className="text-base font-bold text-white">
            Sealed Transmission Ledger{' '}
            <span className="text-xs text-slate-400 font-mono tabular-nums font-normal">
              ({filteredMessages.length} of {messages.length})
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter transmissions by channel"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'all' | NeuralGovComChannelId)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <option value="all">All Channels</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.code}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter transmissions by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | NeuralGovComPriority)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <option value="all">All Priorities</option>
              {NEURAL_GOV_COM_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search NeuralGovCom transmissions"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sender, payload, hash…"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-56"
              />
            </div>
          </div>
        </div>

        {filteredMessages.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No sealed transmissions match your filters. Send a dispatch from an authorized
            government domain above to populate the ledger.
          </div>
        ) : (
          <ul
            aria-label="NeuralGovCom sealed transmissions"
            className="divide-y divide-slate-800/80 max-h-[520px] overflow-y-auto pr-1"
          >
            {filteredMessages.map((msg) => (
              <li
                key={msg.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px]">
                    <span className="text-white font-bold">{msg.id}</span>
                    <span className="text-cyan-300">{msg.channelCode}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] ${priorityBadgeClass(
                        msg.priority
                      )}`}
                    >
                      {msg.priority}
                    </span>
                    <span className="text-slate-400">{msg.senderIdentity}</span>
                    <span className="text-slate-500">{msg.matchedScope}</span>
                  </div>
                  <p className="text-sm text-white break-words leading-relaxed">{msg.payload}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-slate-500">
                    <span>{msg.cipherSuite}</span>
                    <span>tag:{msg.authTagHex.slice(0, 12)}</span>
                    <span>hash:{msg.entryHash.slice(0, 12)}</span>
                    <span>
                      {msg.relayStatus === 'external-delivered'
                        ? 'Relay Delivered'
                        : msg.relayStatus === 'external-failed'
                        ? 'Relay Failed'
                        : 'Local Sealed Vault'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center sm:flex-col sm:items-end justify-between gap-2 shrink-0 whitespace-nowrap font-mono text-[11px]">
                  <span className="text-slate-500 tabular-nums">
                    {new Date(msg.timestampIso).toLocaleTimeString()}
                  </span>
                  {msg.acknowledged ? (
                    <span className="text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ack
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleAcknowledge(msg.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 cursor-pointer"
                    >
                      Acknowledge
                    </button>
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
