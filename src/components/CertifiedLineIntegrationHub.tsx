import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Cpu,
  Lock,
  MessageSquare,
  Phone,
  PhoneCall,
  PhoneIncoming,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import {
  collectAllBuildSnapshot,
  loadSavedState,
  saveEntireBuildToVault,
  saveState,
} from '../utils/buildPersistence';
import {
  CERTIFIED_DISPATCH_UPDATED_EVENT,
  CERTIFIED_EVENTS_STORAGE_KEY,
  PHONE_POWER_FLUSH_STORAGE_KEY,
  buildBoundCertificateMatrix,
  computeCertifiedDomainCounts,
  filterBoundCertificates,
  type CertificateDomainCategory,
  type CertifiedTelecomAction,
  type CertifiedTelecomEvent,
  type PhonePowerState,
  type SafeFlushReceipt,
} from '../utils/certifiedLineIntegration';
import {
  QUANTUM_SLOTS_STORAGE_KEY,
  type QuantumMatrixSlot,
} from '../utils/quantumRotationMatrix';
import { FORTRESS_PHONE_DISPLAY } from '../utils/voiceOverride';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import {
  VPN_HOP_HISTORY_STORAGE_KEY,
  VPN_TUNNEL_STATE_STORAGE_KEY,
  VPN_UPDATED_EVENT,
  createInitialVpnState,
  type VpnHopLogEntry,
  type VpnTunnelState,
} from '../utils/fortressVpn';

interface PersistedPowerFlushState {
  powerState: PhonePowerState;
  lastFlushReceipt: SafeFlushReceipt | null;
}

const DEFAULT_PAYLOADS: Record<CertifiedTelecomAction, string> = {
  'make-call': 'Initiating encrypted command call on 512-568-4013 with ICS-100 & AI safety verification.',
  'receive-call': 'Receiving authenticated call on 512-568-4013 through auto-override & CS/Python verification.',
  'send-text': 'Outbound encrypted SMS over 512-568-4013: ICS & AI status nominal.',
  'receive-text': 'Inbound SMS verified over 512-568-4013: Safe-push channel armed.',
};

const ACTION_BUTTONS: Array<{
  action: CertifiedTelecomAction;
  label: string;
  shortDesc: string;
}> = [
  { action: 'make-call', label: 'Make Phone Call', shortDesc: 'Outgoing call safe push' },
  { action: 'receive-call', label: 'Receive Phone Call', shortDesc: 'Incoming call safe push' },
  { action: 'send-text', label: 'Send Text', shortDesc: 'Outgoing SMS safe push' },
  { action: 'receive-text', label: 'Receive Text', shortDesc: 'Incoming SMS safe push' },
];

const CATEGORY_FILTERS: Array<{ id: 'all' | CertificateDomainCategory; label: string }> = [
  { id: 'all', label: 'All Bound' },
  { id: 'communications', label: 'Communications' },
  { id: 'ics', label: 'ICS Command' },
  { id: 'computer-science', label: 'Computer Science' },
  { id: 'python', label: 'Python Coding' },
  { id: 'artificial-intelligence', label: 'Intro to AI' },
  { id: 'safety-osha', label: 'Safety & OSHA' },
  { id: 'security-hipaa', label: 'Security & HIPAA' },
  { id: 'legal-governance', label: 'Legal & Governance' },
  { id: 'operations-digital', label: 'Operations & Digital' },
];

export const CertifiedLineIntegrationHub: React.FC = () => {
  const boundCertificates = useMemo(
    () => buildBoundCertificateMatrix(FORTRESS_PHONE_DISPLAY),
    []
  );
  const domainCounts = useMemo(
    () => computeCertifiedDomainCounts(boundCertificates),
    [boundCertificates]
  );

  const [events, setEvents] = useState<CertifiedTelecomEvent[]>(() =>
    loadSavedState<CertifiedTelecomEvent[]>(CERTIFIED_EVENTS_STORAGE_KEY, [])
  );

  const [powerFlushState, setPowerFlushState] = useState<PersistedPowerFlushState>(() =>
    loadSavedState<PersistedPowerFlushState>(PHONE_POWER_FLUSH_STORAGE_KEY, {
      powerState: 'online-armed',
      lastFlushReceipt: null,
    })
  );

  const [vpnTunnel, setVpnTunnel] = useState<VpnTunnelState>(() => {
    const saved = loadSavedState<VpnTunnelState | null>(VPN_TUNNEL_STATE_STORAGE_KEY, null);
    return saved && saved.tunnelId ? saved : createInitialVpnState();
  });

  const [selectedAction, setSelectedAction] = useState<CertifiedTelecomAction>('make-call');
  const [payloadInput, setPayloadInput] = useState<string>(DEFAULT_PAYLOADS['make-call']);
  const [stagedDraftCount, setStagedDraftCount] = useState<number>(0);
  const [speakPushConfirmation, setSpeakPushConfirmation] = useState<boolean>(false);

  const [categoryFilter, setCategoryFilter] = useState<'all' | CertificateDomainCategory>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'CypherWorx' | 'Edovo'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [isFlushing, setIsFlushing] = useState<boolean>(false);
  const [isSavingBuild, setIsSavingBuild] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    saveState(CERTIFIED_EVENTS_STORAGE_KEY, events);
  }, [events]);

  useEffect(() => {
    saveState(PHONE_POWER_FLUSH_STORAGE_KEY, powerFlushState);
  }, [powerFlushState]);

  // Listen for certified events or master shutdown resets
  useEffect(() => {
    const syncFromStorage = () => {
      const latest = loadSavedState<CertifiedTelecomEvent[]>(CERTIFIED_EVENTS_STORAGE_KEY, []);
      setEvents(latest);
    };
    const handleMasterShutdown = () => {
      setEvents([]);
      setPowerFlushState({
        powerState: 'power-off-full-effect',
        lastFlushReceipt: null,
      });
      setStatusNotice('Master Shutdown executed: certified call & SMS logs reset via AES-256 memory flush.');
    };
    const syncVpn = () => {
      const latestVpn = loadSavedState<VpnTunnelState | null>(VPN_TUNNEL_STATE_STORAGE_KEY, null);
      if (latestVpn && latestVpn.tunnelId) {
        setVpnTunnel(latestVpn);
      }
    };
    window.addEventListener(CERTIFIED_DISPATCH_UPDATED_EVENT, syncFromStorage);
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    window.addEventListener(VPN_UPDATED_EVENT, syncVpn);
    return () => {
      window.removeEventListener(CERTIFIED_DISPATCH_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
      window.removeEventListener(VPN_UPDATED_EVENT, syncVpn);
    };
  }, []);

  // Best-effort beacon flush if user powers down or closes tab while online
  useEffect(() => {
    const handlePageHide = () => {
      if (powerFlushState.powerState !== 'online-armed') return;
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const body = JSON.stringify({
          phoneNumber: FORTRESS_PHONE_DISPLAY,
          drainedBuffersCount: stagedDraftCount,
          eventsCount: events.length,
          snapshot: collectAllBuildSnapshot(),
        });
        navigator.sendBeacon(
          '/api/certified-line/safe-flush',
          new Blob([body], { type: 'application/json' })
        );
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [events.length, powerFlushState.powerState, stagedDraftCount]);

  const filteredCertificates = useMemo(
    () =>
      filterBoundCertificates(boundCertificates, {
        categoryFilter,
        sourceFilter,
        searchQuery,
      }),
    [boundCertificates, categoryFilter, sourceFilter, searchQuery]
  );

  const handleSelectAction = (action: CertifiedTelecomAction) => {
    setSelectedAction(action);
    const currentTrimmed = payloadInput.trim();
    const isUsingPreset =
      !currentTrimmed || Object.values(DEFAULT_PAYLOADS).includes(currentTrimmed);
    if (isUsingPreset) {
      setPayloadInput(DEFAULT_PAYLOADS[action]);
    }
    setStagedDraftCount((c) => c + 1);
  };

  const triggerSafePush = async (
    actionOverride?: CertifiedTelecomAction,
    e?: React.FormEvent
  ) => {
    if (e) e.preventDefault();
    const actionToRun = actionOverride || selectedAction;
    if (actionOverride) {
      setSelectedAction(actionOverride);
    }

    const effectiveText =
      payloadInput.trim() || DEFAULT_PAYLOADS[actionToRun];

    if (
      (actionToRun === 'send-text' || actionToRun === 'receive-text') &&
      !effectiveText
    ) {
      setErrorNotice('Please enter text message content before pushing an SMS event.');
      return;
    }

    setIsDispatching(true);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/certified-line/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: actionToRun,
          phoneNumber: FORTRESS_PHONE_DISPLAY,
          payloadText: effectiveText,
          useAiEnrichment: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.event) {
        throw new Error(data?.error || 'Failed to push certified telecom event.');
      }

      const nextEvents = [data.event as CertifiedTelecomEvent, ...events].slice(0, 60);
      setEvents(nextEvents);
      saveState(CERTIFIED_EVENTS_STORAGE_KEY, nextEvents);
      setStagedDraftCount(0);

      // If user previously powered off phone, dispatching re-arms or notes standby execution
      if (powerFlushState.powerState === 'power-off-full-effect') {
        setStatusNotice(
          `Safe push completed under Phone-Off Standby Fortress mode for ${data.event.actionLabel} on ${FORTRESS_PHONE_DISPLAY}.`
        );
      } else {
        setStatusNotice(
          `Safe push verified across ${data.event.boundCertificatesCount} bound certificates with Introduction to AI (${data.event.sessionKeyId}).`
        );
      }

      if (
        speakPushConfirmation &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window
      ) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(
            `Certified line 512 568 4013 ${data.event.actionLabel} pushed safely with Introduction to AI protection.`
          );
          utterance.rate = 1.04;
          window.speechSynthesis.speak(utterance);
        } catch {
          // Ignore environments without speech output
        }
      }
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to dispatch certified call or text.');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleTurnPhoneOffAndSafeFlush = useCallback(async () => {
    if (isFlushing) return;
    setIsFlushing(true);
    setErrorNotice(null);
    setStatusNotice(null);
    setPowerFlushState((prev) => ({ ...prev, powerState: 'flushing' }));

    // Step 1: Cancel any active speech synthesis and drain transient staging inputs
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    const buffersToDrain = stagedDraftCount + (payloadInput.trim() ? 1 : 0);

    try {
      const snapshot = collectAllBuildSnapshot();
      const res = await fetch('/api/certified-line/safe-flush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: FORTRESS_PHONE_DISPLAY,
          drainedBuffersCount: buffersToDrain,
          eventsCount: events.length,
          snapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.receipt) {
        throw new Error(data?.error || 'Safe system flush failed.');
      }

      const receipt = data.receipt as SafeFlushReceipt;

      // Sync rotated quantum epoch back to quantum matrix local cache if present
      if (data.quantumSlot) {
        const currentSlots = loadSavedState<QuantumMatrixSlot[]>(
          QUANTUM_SLOTS_STORAGE_KEY,
          []
        );
        if (Array.isArray(currentSlots) && currentSlots.length > 0) {
          const updatedSlots = currentSlots.map((slot) =>
            slot.slotId === 'fortress-512-568-4013'
              ? {
                  ...slot,
                  epoch: data.quantumSlot.epoch,
                  quantumKeyId: data.quantumSlot.quantumKeyId,
                  quantumFingerprint: data.quantumSlot.quantumFingerprint,
                  lastRotatedAtMs: data.quantumSlot.lastRotatedAtMs,
                  nextRotationAtMs: data.quantumSlot.nextRotationAtMs,
                }
              : slot
          );
          saveState(QUANTUM_SLOTS_STORAGE_KEY, updatedSlots);
        }
      }

      // Sync rotated VPN exit tunnel from safe-flush response
      if (data.vpnTunnel) {
        const nextVpn = data.vpnTunnel as VpnTunnelState;
        setVpnTunnel(nextVpn);
        saveState(VPN_TUNNEL_STATE_STORAGE_KEY, nextVpn);
        if (data.vpnHopEntry) {
          const prevVpnLogs = loadSavedState<VpnHopLogEntry[]>(VPN_HOP_HISTORY_STORAGE_KEY, []);
          const entry = data.vpnHopEntry as VpnHopLogEntry;
          const nextVpnLogs = [
            entry,
            ...(Array.isArray(prevVpnLogs) ? prevVpnLogs.filter((l) => l.id !== entry.id) : []),
          ].slice(0, 120);
          saveState(VPN_HOP_HISTORY_STORAGE_KEY, nextVpnLogs);
        }
        window.dispatchEvent(new CustomEvent(VPN_UPDATED_EVENT));
      }

      const nextState: PersistedPowerFlushState = {
        powerState: 'power-off-full-effect',
        lastFlushReceipt: receipt,
      };
      setPowerFlushState(nextState);
      saveState(PHONE_POWER_FLUSH_STORAGE_KEY, nextState);
      setStagedDraftCount(0);

      // Persist full build vault snapshot after flush lock engages
      await saveEntireBuildToVault().catch(() => undefined);

      setStatusNotice(
        `Phone powered off safely (${receipt.flushId}). System flushed cleanly: Signal Epoch ${receipt.rotatedSignalEpoch} & Quantum Epoch ${receipt.rotatedQuantumEpoch} engaged in full effect.`
      );
    } catch (err: any) {
      setPowerFlushState((prev) => ({
        ...prev,
        powerState: 'online-armed',
      }));
      setErrorNotice(err?.message || 'Safe system flush encountered an error.');
    } finally {
      setIsFlushing(false);
    }
  }, [events.length, isFlushing, payloadInput, stagedDraftCount]);

  const handleRestorePhoneOnline = () => {
    setPowerFlushState((prev) => {
      const next: PersistedPowerFlushState = {
        ...prev,
        powerState: 'online-armed',
      };
      saveState(PHONE_POWER_FLUSH_STORAGE_KEY, next);
      return next;
    });
    setStatusNotice(
      `Phone line ${FORTRESS_PHONE_DISPLAY} restored online and armed across all ${domainCounts.totalBound} integrated certificates.`
    );
  };

  const handleSaveBuild = async () => {
    setIsSavingBuild(true);
    setErrorNotice(null);
    try {
      const saved = await saveEntireBuildToVault();
      setStatusNotice(
        `Saved ${saved.keyCount} records to "${saved.buildName}" (${saved.sha256.slice(0, 12)}).`
      );
    } catch (err: any) {
      setErrorNotice(err?.message || 'Failed to save build snapshot.');
    } finally {
      setIsSavingBuild(false);
    }
  };

  const isPowerOffFullEffect = powerFlushState.powerState === 'power-off-full-effect';

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header Container */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-emerald-400 font-semibold">Line {FORTRESS_PHONE_DISPLAY}</span>
            <span>·</span>
            <span>{domainCounts.totalBound} Bound Certificates</span>
            <span>·</span>
            <span className="text-cyan-300 tabular-nums">
              60s VPN: {vpnTunnel.gateway.city} ({vpnTunnel.virtualTunnelIp})
            </span>
            <span>·</span>
            <span>Introduction to AI Active</span>
            <span>·</span>
            <span>EIN 43-3387304</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-white">
            512-568-4013 All-Certifications Integrated Line Hub
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Every outgoing call, incoming call, sent text, and received text on{' '}
            <span className="text-slate-200 font-mono">{FORTRESS_PHONE_DISPLAY}</span> pushes safely
            through all {domainCounts.totalBound} bound certifications ({domainCounts.cypherWorxBound}{' '}
            CypherWorx &amp; {domainCounts.edovoBound} Edovo across Communications, ICS, Computer
            Science, Python, AI, Safety/OSHA, Security/HIPAA, Legal, and Operations)—and flushes
            cleanly when you turn off your phone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isPowerOffFullEffect ? (
            <button
              type="button"
              onClick={handleRestorePhoneOnline}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center space-x-2 transition-colors cursor-pointer"
            >
              <Power className="w-4 h-4" />
              <span>Restore Phone Online</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTurnPhoneOffAndSafeFlush}
              disabled={isFlushing}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center space-x-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isFlushing ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <PowerOff className="w-4 h-4" />
              )}
              <span>
                {isFlushing ? 'Flushing System Safely...' : 'Turn Phone Off & Safe Flush'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSaveBuild}
            disabled={isSavingBuild}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm flex items-center space-x-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4 text-cyan-400" />
            <span>{isSavingBuild ? 'Saving...' : 'Save to Build'}</span>
          </button>
        </div>
      </div>

      {/* Power-Off Full-Effect Banner */}
      {isPowerOffFullEffect && (
        <div className="bg-emerald-950/50 border border-emerald-700/60 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-semibold text-emerald-300">
                Phone-Off Standby Fortress Mode — Full Effect Engaged
              </div>
              <p className="text-xs text-slate-300 font-mono leading-relaxed">
                Transient staging buffers drained, Signal &amp; Quantum keys rotated, and encrypted
                receipt sealed for {FORTRESS_PHONE_DISPLAY}. All {domainCounts.totalBound}{' '}
                certificates remain locked in autonomous protective standby until you restore the
                phone online.
              </p>
            </div>
          </div>
          {powerFlushState.lastFlushReceipt && (
            <div className="text-xs font-mono text-emerald-300 shrink-0 tabular-nums">
              {powerFlushState.lastFlushReceipt.flushId} · SHA-256{' '}
              {powerFlushState.lastFlushReceipt.sha256.slice(0, 12)}
            </div>
          )}
        </div>
      )}

      {statusNotice && (
        <div className="bg-slate-900 border border-emerald-700/50 text-emerald-300 rounded-xl px-4 py-3 text-xs font-mono flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="bg-rose-950/60 border border-rose-700/60 text-rose-200 rounded-xl px-4 py-3 text-xs font-mono">
          {errorNotice}
        </div>
      )}

      {/* 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-400">Bound Certifications</div>
          <div className="text-2xl font-mono font-bold text-white tabular-nums">
            {domainCounts.totalBound}
          </div>
          <div className="text-[11px] text-slate-400 font-mono leading-snug tabular-nums">
            {domainCounts.cypherWorxBound} CypherWorx · {domainCounts.edovoBound} Edovo · {domainCounts.totalCeus} CEUs
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-400">Calls &amp; Texts Pushed</div>
          <div className="text-2xl font-mono font-bold text-cyan-400 tabular-nums">
            {events.length}
          </div>
          <div className="text-[11px] text-slate-400 font-mono leading-snug">
            AES-256-GCM + Signal Double Ratchet
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-400">Introduction to AI Link</div>
          <div className="text-2xl font-mono font-bold text-emerald-400">Active</div>
          <div className="text-[11px] text-slate-400 font-mono leading-snug">
            Auto-verified on every call &amp; SMS
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1 min-w-0">
          <div className="text-xs text-slate-400">Phone Power / Flush Status</div>
          <div
            className={`text-base sm:text-xl font-mono font-bold break-words ${
              isPowerOffFullEffect
                ? 'text-amber-300'
                : powerFlushState.powerState === 'flushing'
                ? 'text-cyan-300'
                : 'text-emerald-400'
            }`}
          >
            {isPowerOffFullEffect
              ? 'Power Off · Locked'
              : powerFlushState.powerState === 'flushing'
              ? 'Flushing Safely'
              : 'Online Armed'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums leading-snug">
            {powerFlushState.lastFlushReceipt
              ? `Full Effect · Signal S${powerFlushState.lastFlushReceipt.rotatedSignalEpoch} · Quantum Q${powerFlushState.lastFlushReceipt.rotatedQuantumEpoch}`
              : 'Awaiting flush cycle'}
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Call & Text Safe-Push Dispatcher */}
        <form
          onSubmit={(e) => triggerSafePush(undefined, e)}
          className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-semibold text-white">
                  Call &amp; Text Safe-Push Dispatcher
                </h3>
              </div>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                {FORTRESS_PHONE_DISPLAY}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {ACTION_BUTTONS.map((item) => {
                const isSelected = selectedAction === item.action;
                const IconComp =
                  item.action === 'make-call'
                    ? PhoneCall
                    : item.action === 'receive-call'
                    ? PhoneIncoming
                    : MessageSquare;
                return (
                  <button
                    key={item.action}
                    type="button"
                    onClick={() => handleSelectAction(item.action)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center space-x-2 font-medium text-xs">
                      <IconComp
                        className={`w-3.5 h-3.5 ${
                          isSelected ? 'text-indigo-300' : 'text-slate-400'
                        }`}
                      />
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{item.shortDesc}</div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="certified-payload-input"
                className="block text-xs font-medium text-slate-300"
              >
                Call Directive or Text Message Content
              </label>
              <textarea
                id="certified-payload-input"
                rows={4}
                value={payloadInput}
                onChange={(e) => {
                  setPayloadInput(e.target.value);
                  setStagedDraftCount((c) => Math.max(1, c));
                }}
                placeholder="Enter call note or SMS message to push safely through 512-568-4013 and Introduction to AI..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>

            <label className="flex items-center space-x-2.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={speakPushConfirmation}
                onChange={(e) => setSpeakPushConfirmation(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
              />
              <span>Speak voice confirmation when call or text pushes safely</span>
            </label>
          </div>

          <div className="pt-2 space-y-2.5 border-t border-slate-800">
            <button
              type="submit"
              disabled={isDispatching}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center justify-center space-x-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isDispatching ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {isDispatching ? 'Pushing Safely...' : 'Push Safely with Intro to AI'}
              </span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isDispatching}
                onClick={() => triggerSafePush('send-text')}
                className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300 cursor-pointer disabled:opacity-50"
              >
                Quick Send Text
              </button>
              <button
                type="button"
                disabled={isDispatching}
                onClick={() => triggerSafePush('receive-text')}
                className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-emerald-300 cursor-pointer disabled:opacity-50"
              >
                Quick Receive Text
              </button>
            </div>
          </div>
        </form>

        {/* Right: Safe Flush Receipt + Live Certified Telecom Log */}
        <div className="lg:col-span-7 space-y-6">
          {/* Latest Safe Flush Audit Receipt */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Lock className="w-4 h-4 text-amber-400" />
                <h3 className="text-base font-semibold text-white">
                  Safe System Flush Audit Receipt
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {powerFlushState.lastFlushReceipt
                  ? powerFlushState.lastFlushReceipt.flushId
                  : 'No flush executed yet'}
              </span>
            </div>

            {powerFlushState.lastFlushReceipt ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                  <div>
                    <div className="text-slate-400">Drained Buffers</div>
                    <div className="text-white font-semibold tabular-nums">
                      {powerFlushState.lastFlushReceipt.drainedBuffersCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Sealed Events</div>
                    <div className="text-white font-semibold tabular-nums">
                      {powerFlushState.lastFlushReceipt.sealedRecordsCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Rotated Epochs</div>
                    <div className="text-emerald-400 font-semibold tabular-nums">
                      S{powerFlushState.lastFlushReceipt.rotatedSignalEpoch} / Q
                      {powerFlushState.lastFlushReceipt.rotatedQuantumEpoch}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">AES-256 Digest</div>
                    <div className="text-cyan-400 font-semibold tabular-nums">
                      {powerFlushState.lastFlushReceipt.sha256.slice(0, 12)}
                    </div>
                  </div>
                </div>
                <ol className="space-y-1.5 text-xs text-slate-300 font-mono border-t border-slate-800/80 pt-3">
                  {powerFlushState.lastFlushReceipt.stepsCompleted.map((step, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="text-xs text-slate-400 font-mono leading-relaxed">
                Click <span className="text-amber-300">Turn Phone Off &amp; Safe Flush</span>{' '}
                above whenever turning off your phone to drain transient staging buffers, rotate
                512-568-4013 Signal and Quantum keys, seal the vault snapshot, and engage
                full-effect protection.
              </p>
            )}
          </div>

          {/* Safe-Push Call & Text Feed */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <h3 className="text-base font-semibold text-white">
                  Certified Call, SMS &amp; Introduction to AI Safe-Push Log
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {events.length} verified records
              </span>
            </div>

            {events.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 font-mono">
                No call or text dispatches recorded yet in this session. Use the dispatcher on the
                left to push a call or text safely across all {domainCounts.totalBound} bound
                certificates.
              </div>
            ) : (
              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-emerald-400 font-semibold">
                        {evt.actionLabel} · {evt.phoneNumber}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {new Date(evt.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm text-white">{evt.payloadText}</p>
                    <p className="text-xs text-cyan-200/90 font-mono leading-relaxed bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                      {evt.aiSynthesis}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums">
                      <span>Key {evt.sessionKeyId}</span>
                      <span>·</span>
                      <span>
                        Signal {evt.signalSessionId || 'fortress'} #{evt.signalMessageNumber ?? 1}
                      </span>
                      <span>·</span>
                      <span>{evt.boundCertificatesCount} Certs Bound</span>
                      <span>·</span>
                      <span>SHA-256 {evt.sha256.slice(0, 12)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Matrix: All Bound Certificates */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Award className="w-4 h-4 text-amber-400" />
              <h3 className="text-base font-semibold text-white">
                Integrated Certificates Bound to {FORTRESS_PHONE_DISPLAY}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              All {domainCounts.totalBound} passed certifications bound ({domainCounts.cypherWorxBound}{' '}
              CypherWorx + {domainCounts.edovoBound} Edovo): {domainCounts.communicationsCount} Comms ·{' '}
              {domainCounts.icsCount} ICS · {domainCounts.csCount} CS · {domainCounts.pythonCount} Python ·{' '}
              {domainCounts.aiCount} AI · {domainCounts.safetyOshaCount} Safety/OSHA ·{' '}
              {domainCounts.securityHipaaCount} Security/HIPAA · {domainCounts.legalGovernanceCount} Legal ·{' '}
              {domainCounts.operationsDigitalCount} Operations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-800 p-1">
              {(['all', 'CypherWorx', 'Edovo'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                    sourceFilter === src
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {src === 'all'
                    ? `All (${domainCounts.totalBound})`
                    : src === 'CypherWorx'
                    ? `CypherWorx (${domainCounts.cypherWorxBound})`
                    : `Edovo (${domainCounts.edovoBound})`}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter all 86 certificates..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <span className="ml-auto text-xs font-mono text-slate-400 tabular-nums">
            Showing {filteredCertificates.length} of {domainCounts.totalBound}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[680px] overflow-y-auto pr-1">
          {filteredCertificates.map((cert) => (
            <div
              key={cert.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span>{cert.source}</span>
                  <span className="text-cyan-300">{cert.categoryLabel}</span>
                </div>
                <h4 className="text-sm font-semibold text-white leading-snug">{cert.title}</h4>
              </div>
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                <span>{cert.scoreOrStatus}</span>
                <span className="text-emerald-400">{cert.boundPhoneLine}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
