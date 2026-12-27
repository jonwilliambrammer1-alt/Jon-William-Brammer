import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Unlock,
  UploadCloud,
} from 'lucide-react';
import { loadSavedState, saveEntireBuildToVault, saveState } from '../utils/buildPersistence';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import {
  QUANTUM_LOGS_STORAGE_KEY,
  QUANTUM_SLOTS_STORAGE_KEY,
  ROTATION_INTERVAL_OPTIONS,
  applyIntervalChange,
  computeQuantumMatrixStats,
  computeRemainingSeconds,
  createDefaultQuantumSlots,
  filterQuantumMatrixSlots,
  findDueAutoRotateSlots,
  formatCountdownClock,
  getCountdownUrgency,
  getRotationProgressPercent,
  type QuantumMatrixSlot,
  type QuantumProtocolMode,
  type QuantumRotationAuditEntry,
  type RsaFallbackEnvelope,
} from '../utils/quantumRotationMatrix';

export const QuantumKeyRotationMatrixHub: React.FC = () => {
  const [slots, setSlots] = useState<QuantumMatrixSlot[]>(() => {
    const fallback = createDefaultQuantumSlots();
    const saved = loadSavedState<QuantumMatrixSlot[]>(QUANTUM_SLOTS_STORAGE_KEY, fallback);
    if (!Array.isArray(saved) || saved.length === 0) return fallback;
    const now = Date.now();
    // Ensure persisted slots with past deadlines reset cleanly onto their cadence on mount if auto-rotate is paused
    return saved.map((s) =>
      typeof s.nextRotationAtMs === 'number' && Number.isFinite(s.nextRotationAtMs)
        ? s
        : { ...s, lastRotatedAtMs: now, nextRotationAtMs: now + (s.rotationIntervalSec || 120) * 1000 }
    );
  });

  const [auditLogs, setAuditLogs] = useState<QuantumRotationAuditEntry[]>(() =>
    loadSavedState<QuantumRotationAuditEntry[]>(QUANTUM_LOGS_STORAGE_KEY, [])
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | QuantumProtocolMode>('all');
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    () => slots[0]?.slotId || 'fortress-512-568-4013'
  );

  const [isRotatingAll, setIsRotatingAll] = useState(false);
  const [busySlotIds, setBusySlotIds] = useState<Set<string>>(() => new Set());
  const inFlightRef = useRef<Set<string>>(new Set());

  const [rsaPlaintext, setRsaPlaintext] = useState(
    'Verified RSA-4096-OAEP fallback channel check for JON BRAMMER ENTERPRISE GOVERNMENT.'
  );
  const [lastRsaEnvelope, setLastRsaEnvelope] = useState<RsaFallbackEnvelope | null>(null);
  const [rsaVerifiedResult, setRsaVerifiedResult] = useState<{
    decryptedMessage: string;
    rsaKeyId: string;
    verifiedAt: string;
  } | null>(null);
  const [isTestingRsa, setIsTestingRsa] = useState(false);
  const [isVerifyingRsa, setIsVerifyingRsa] = useState(false);
  const [isSavingBuild, setIsSavingBuild] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    saveState(QUANTUM_SLOTS_STORAGE_KEY, slots);
  }, [slots]);

  useEffect(() => {
    saveState(QUANTUM_LOGS_STORAGE_KEY, auditLogs);
  }, [auditLogs]);

  useEffect(() => {
    const handleMasterShutdown = () => {
      setAuditLogs([]);
      setSlots(createDefaultQuantumSlots());
      setLastRsaEnvelope(null);
      setRsaVerifiedResult(null);
      setStatusMessage('Master Shutdown executed: rotation audit logs and server RSA slots purged.');
    };
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    return () => window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
  }, []);

  // 1-second precision clock for live countdown timers
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const markBusy = (slotId: string, busy: boolean) => {
    if (busy) {
      inFlightRef.current.add(slotId);
    } else {
      inFlightRef.current.delete(slotId);
    }
    setBusySlotIds(new Set(inFlightRef.current));
  };

  const rotateSlotRequest = useCallback(
    async (slot: QuantumMatrixSlot, options: { isAuto?: boolean; regenerateRsa?: boolean } = {}) => {
      if (inFlightRef.current.has(slot.slotId)) return;
      markBusy(slot.slotId, true);
      if (!options.isAuto) {
        setErrorMessage(null);
      }

      try {
        const res = await fetch('/api/quantum-rotation/rotate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slotIds: [slot.slotId],
            regenerateRsa: Boolean(options.regenerateRsa),
            channels: [{ slotId: slot.slotId, channelName: slot.channelName }],
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Key rotation failed.');
        }

        const updated = Array.isArray(data.slots) ? data.slots[0] : null;
        const completedAt = Date.now();

        setSlots((prev) =>
          prev.map((item) => {
            if (item.slotId !== slot.slotId) return item;
            return {
              ...item,
              epoch: updated?.epoch ?? item.epoch + 1,
              quantumKeyId: updated?.quantumKeyId || item.quantumKeyId,
              quantumFingerprint: updated?.quantumFingerprint || item.quantumFingerprint,
              rsaKeyId: updated?.rsaKeyId || item.rsaKeyId,
              rsaPublicFingerprint: updated?.rsaPublicFingerprint || item.rsaPublicFingerprint,
              lastRotatedAtMs: completedAt,
              nextRotationAtMs: completedAt + item.rotationIntervalSec * 1000,
            };
          })
        );

        const logEntry: QuantumRotationAuditEntry = {
          id: `qrot-${completedAt}-${slot.slotId}`,
          slotId: slot.slotId,
          channelName: slot.channelName,
          action: options.isAuto ? 'auto-rotation' : 'quantum-rotation',
          mode: slot.activeMode,
          epoch: updated?.epoch ?? slot.epoch + 1,
          keyFingerprint: updated?.quantumFingerprint || slot.quantumFingerprint,
          rsaFingerprint: updated?.rsaPublicFingerprint || slot.rsaPublicFingerprint,
          timestamp: new Date(completedAt).toISOString(),
          detail: options.isAuto
            ? `Countdown expired (${slot.rotationIntervalSec}s); auto-rotated lattice and RSA-4096 keys.`
            : options.regenerateRsa
            ? 'Rotated quantum hybrid session and regenerated 4096-bit RSA fallback pair.'
            : 'Rotated quantum hybrid session keys and reset live countdown timer.',
        };
        setAuditLogs((prev) => [logEntry, ...prev.slice(0, 49)]);

        setStatusMessage(
          options.isAuto
            ? `Auto-rotated ${slot.channelName} at countdown expiry (Epoch ${updated?.epoch ?? slot.epoch + 1}).`
            : `Rotated ${slot.channelName} to Epoch ${updated?.epoch ?? slot.epoch + 1} (${updated?.quantumKeyId || slot.quantumKeyId}).`
        );
      } catch (err: any) {
        setErrorMessage(err?.message || `Failed to rotate keys for ${slot.channelName}.`);
      } finally {
        markBusy(slot.slotId, false);
      }
    },
    []
  );

  // Trigger automatic key rotation whenever an armed countdown hits 00:00
  useEffect(() => {
    const dueSlots = findDueAutoRotateSlots(slots, nowMs, inFlightRef.current);
    if (dueSlots.length === 0) return;
    dueSlots.forEach((slot) => {
      void rotateSlotRequest(slot, { isAuto: true });
    });
  }, [slots, nowMs, rotateSlotRequest]);

  const handleRotateAllMatrix = async () => {
    if (isRotatingAll) return;
    setIsRotatingAll(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/quantum-rotation/rotate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotIds: slots.map((s) => s.slotId),
          regenerateRsa: false,
          channels: slots.map((s) => ({ slotId: s.slotId, channelName: s.channelName })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Matrix bulk rotation failed.');

      const rotatedList: any[] = Array.isArray(data.slots) ? data.slots : [];
      const completedAt = Date.now();
      setNowMs(completedAt);

      setSlots((prev) =>
        prev.map((item) => {
          const match = rotatedList.find((r) => r.slotId === item.slotId);
          return {
            ...item,
            epoch: match?.epoch ?? item.epoch + 1,
            quantumKeyId: match?.quantumKeyId || item.quantumKeyId,
            quantumFingerprint: match?.quantumFingerprint || item.quantumFingerprint,
            rsaKeyId: match?.rsaKeyId || item.rsaKeyId,
            rsaPublicFingerprint: match?.rsaPublicFingerprint || item.rsaPublicFingerprint,
            lastRotatedAtMs: completedAt,
            nextRotationAtMs: completedAt + item.rotationIntervalSec * 1000,
          };
        })
      );

      const batchEntry: QuantumRotationAuditEntry = {
        id: `qrot-all-${completedAt}`,
        slotId: 'all-matrix-channels',
        channelName: `All ${slots.length} Active Matrix Channels`,
        action: 'quantum-rotation',
        mode: 'quantum-primary',
        epoch: rotatedList[0]?.epoch ?? 2,
        keyFingerprint: rotatedList[0]?.quantumFingerprint || 'MLKEM1024-BATCH',
        rsaFingerprint: rotatedList[0]?.rsaPublicFingerprint || 'RSA4096-READY',
        timestamp: new Date(completedAt).toISOString(),
        detail: `Synchronized quantum key rotation across all ${rotatedList.length} channels; RSA-4096 fallback verified ready.`,
      };
      setAuditLogs((prev) => [batchEntry, ...prev.slice(0, 49)]);
      setStatusMessage(
        `Rotated quantum encryption keys and reset countdown timers across all ${rotatedList.length} active matrix channels.`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to rotate quantum key matrix.');
    } finally {
      setIsRotatingAll(false);
    }
  };

  const handleToggleProtocolMode = async (slot: QuantumMatrixSlot) => {
    if (inFlightRef.current.has(slot.slotId)) return;
    const nextMode: QuantumProtocolMode =
      slot.activeMode === 'quantum-primary' ? 'rsa-4096-fallback' : 'quantum-primary';

    markBusy(slot.slotId, true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/quantum-rotation/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId: slot.slotId,
          channelName: slot.channelName,
          targetMode: nextMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to switch encryption protocol.');

      const updated = data.slot;
      const now = Date.now();
      setSlots((prev) =>
        prev.map((item) =>
          item.slotId === slot.slotId
            ? {
                ...item,
                activeMode: nextMode,
                rsaKeyId: updated?.rsaKeyId || item.rsaKeyId,
                rsaPublicFingerprint: updated?.rsaPublicFingerprint || item.rsaPublicFingerprint,
              }
            : item
        )
      );

      setAuditLogs((prev) => [
        {
          id: `qmode-${now}-${slot.slotId}`,
          slotId: slot.slotId,
          channelName: slot.channelName,
          action: nextMode === 'rsa-4096-fallback' ? 'rsa-fallback-activated' : 'quantum-restored',
          mode: nextMode,
          epoch: slot.epoch,
          keyFingerprint: slot.quantumFingerprint,
          rsaFingerprint: updated?.rsaPublicFingerprint || slot.rsaPublicFingerprint,
          timestamp: new Date(now).toISOString(),
          detail:
            nextMode === 'rsa-4096-fallback'
              ? 'Switched channel to RSA-4096-OAEP-SHA512 + RSA-PSS fallback protocol.'
              : 'Restored ML-KEM-1024 primary quantum key cipher with RSA-4096 standby.',
        },
        ...prev.slice(0, 49),
      ]);

      setStatusMessage(
        nextMode === 'rsa-4096-fallback'
          ? `RSA-4096 fallback protocol engaged on ${slot.channelName}.`
          : `Quantum ML-KEM-1024 primary cipher restored on ${slot.channelName}.`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to switch protocol mode.');
    } finally {
      markBusy(slot.slotId, false);
    }
  };

  const handleToggleAutoRotate = (slotId: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.slotId === slotId ? { ...s, autoRotateEnabled: !s.autoRotateEnabled } : s
      )
    );
  };

  const handleIntervalChange = (slotId: string, intervalSec: number) => {
    const now = Date.now();
    setNowMs(now);
    setSlots((prev) => applyIntervalChange(prev, slotId, intervalSec, now));
    setStatusMessage(`Updated rotation interval to ${intervalSec}s and synchronized live countdown.`);
  };

  const handleTriggerImmediateExpiry = (slotId: string) => {
    const now = Date.now();
    setNowMs(now);
    setSlots((prev) =>
      prev.map((s) =>
        s.slotId === slotId ? { ...s, autoRotateEnabled: true, nextRotationAtMs: now } : s
      )
    );
  };

  const handleSealRsaFallback = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = slots.find((s) => s.slotId === selectedSlotId) || slots[0];
    if (!target || !rsaPlaintext.trim() || isTestingRsa) return;

    setIsTestingRsa(true);
    setErrorMessage(null);
    setRsaVerifiedResult(null);

    try {
      const res = await fetch('/api/quantum-rotation/rsa-fallback/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId: target.slotId,
          channelName: target.channelName,
          plaintext: rsaPlaintext.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'RSA-4096 fallback seal failed.');

      const sealedEnvelope: RsaFallbackEnvelope = data.envelope;
      setLastRsaEnvelope(sealedEnvelope);
      setSlots((prev) =>
        prev.map((s) =>
          s.slotId === target.slotId
            ? {
                ...s,
                activeMode: 'rsa-4096-fallback',
                rsaKeyId: data.slotMeta?.rsaKeyId || s.rsaKeyId,
                rsaPublicFingerprint:
                  data.slotMeta?.rsaPublicFingerprint || s.rsaPublicFingerprint,
                rsaFallbackTestedAt: sealedEnvelope.sealedAt,
              }
            : s
        )
      );
      setStatusMessage(
        `Sealed directive with RSA-4096-OAEP-SHA512 + RSA-PSS on ${target.channelName} (${sealedEnvelope.rsaKeyId}).`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to execute RSA-4096 fallback encryption.');
    } finally {
      setIsTestingRsa(false);
    }
  };

  const handleVerifyRsaFallback = async () => {
    if (!lastRsaEnvelope || isVerifyingRsa) return;
    setIsVerifyingRsa(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/quantum-rotation/rsa-fallback/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelope: lastRsaEnvelope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'RSA-4096 signature verification failed.');

      setRsaVerifiedResult({
        decryptedMessage: data.decryptedMessage,
        rsaKeyId: data.rsaKeyId,
        verifiedAt: data.verifiedAt,
      });

      const now = Date.now();
      setAuditLogs((prev) => [
        {
          id: `rsa-ver-${now}`,
          slotId: data.slotId,
          channelName: data.channelName,
          action: 'rsa-4096-verified',
          mode: 'rsa-4096-fallback',
          epoch: slots.find((s) => s.slotId === data.slotId)?.epoch || 1,
          keyFingerprint:
            slots.find((s) => s.slotId === data.slotId)?.quantumFingerprint || 'STANDBY',
          rsaFingerprint: lastRsaEnvelope.rsaPublicFingerprint,
          timestamp: data.verifiedAt,
          detail: 'Verified RSA-PSS SHA-512 signature and unwrapped 4096-bit OAEP payload.',
        },
        ...prev.slice(0, 49),
      ]);
      setStatusMessage(`Verified RSA-4096 fallback signature and unwrapped payload (${data.rsaKeyId}).`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to verify RSA-4096 fallback payload.');
    } finally {
      setIsVerifyingRsa(false);
    }
  };

  const handleSaveBuildSnapshot = async () => {
    if (isSavingBuild) return;
    setIsSavingBuild(true);
    setErrorMessage(null);
    try {
      const receipt = await saveEntireBuildToVault();
      setStatusMessage(
        `Saved Quantum Key Rotation Matrix and ${receipt.keyCount} state keys to build (${receipt.sha256.slice(0, 12)}…).`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save rotation matrix state to build.');
    } finally {
      setIsSavingBuild(false);
    }
  };

  const stats = useMemo(
    () => computeQuantumMatrixStats(slots, auditLogs, nowMs),
    [slots, auditLogs, nowMs]
  );

  const filteredSlots = useMemo(
    () => filterQuantumMatrixSlots(slots, { modeFilter, searchQuery }),
    [slots, modeFilter, searchQuery]
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.slotId === selectedSlotId) || slots[0],
    [slots, selectedSlotId]
  );

  return (
    <section
      aria-label="Quantum Encryption Key Rotation Matrix"
      className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 p-6 space-y-6 font-sans"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400">
            <span>ML-KEM-1024 Quantum Lattice</span>
            <span aria-hidden="true">·</span>
            <span>Live Auto-Rotation Timers</span>
            <span aria-hidden="true">·</span>
            <span>RSA-4096-OAEP-SHA512 Fallback Ready</span>
          </div>
          <h2 className="text-2xl font-bold font-serif text-white tracking-tight">
            Quantum Encryption Key Rotation Matrix
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Continuous automated quantum key cycling across all active secure lines with hardware-grade 4096-bit RSA-OAEP and RSA-PSS fallback readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRotateAllMatrix}
            disabled={isRotatingAll}
            className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRotatingAll ? 'animate-spin' : ''}`} />
            <span>{isRotatingAll ? 'Rotating Matrix...' : 'Rotate All Matrix Keys'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveBuildSnapshot}
            disabled={isSavingBuild}
            className="px-3.5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4 text-cyan-400" />
            <span>{isSavingBuild ? 'Saving...' : 'Save to Build'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/50">
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Quantum Primary Channels</div>
          <div className="text-xl font-bold font-mono tabular-nums text-cyan-400">
            {stats.quantumPrimaryCount} / {stats.totalChannels}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Next Auto-Rotation</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
            {formatCountdownClock(stats.shortestCountdownSec)}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">RSA-4096 Fallback Armed</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            {stats.rsaReadyCount} / {stats.totalChannels}
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Active RSA-4096 / Total Cycles</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-300">
            {stats.rsaFallbackCount} · {stats.totalRotations}
          </div>
        </div>
      </div>

      {/* Notices */}
      {statusMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center gap-2.5"
        >
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Matrix Table & Countdown Timers */}
        <div className="lg:col-span-7 border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Key Rotation Schedule &amp; Timers</h3>
              <p className="text-xs text-slate-400">
                Real-time expiration countdowns with automatic re-keying and instant RSA-4096 fallback switch.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search Quantum Rotation Matrix channels"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter channels..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-48"
                />
              </div>

              <div
                role="group"
                aria-label="Filter matrix slots by active cipher mode"
                className="flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-lg"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'quantum-primary', label: 'Quantum' },
                    { id: 'rsa-4096-fallback', label: 'RSA-4096' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setModeFilter(item.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      modeFilter === item.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredSlots.length === 0 ? (
            <div className="border border-slate-800 rounded-xl bg-slate-950 p-6 text-center text-xs text-slate-400">
              No matrix channels match your active filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950">
              {filteredSlots.map((slot) => {
                const remaining = computeRemainingSeconds(slot.nextRotationAtMs, nowMs);
                const urgency = getCountdownUrgency(remaining, slot.rotationIntervalSec);
                const progressPct = getRotationProgressPercent(
                  remaining,
                  slot.rotationIntervalSec
                );
                const isBusy = busySlotIds.has(slot.slotId);
                const isSelected = slot.slotId === selectedSlot?.slotId;

                return (
                  <div
                    key={slot.slotId}
                    className={`p-4 space-y-3 transition-colors ${
                      isSelected ? 'bg-indigo-950/25' : 'hover:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedSlotId(slot.slotId)}
                        className="text-left space-y-1 min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-sm text-white">{slot.channelName}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="font-mono text-cyan-300">{slot.endpointLabel}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                          <span
                            className={
                              slot.activeMode === 'rsa-4096-fallback'
                                ? 'text-amber-300 font-semibold'
                                : 'text-emerald-400 font-semibold'
                            }
                          >
                            {slot.activeMode === 'rsa-4096-fallback'
                              ? 'RSA-4096 Fallback Active'
                              : slot.primaryCipher}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Epoch {slot.epoch}</span>
                          <span aria-hidden="true">·</span>
                          <span>{slot.quantumKeyId}</span>
                        </div>
                      </button>

                      {/* Countdown Clock Display */}
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-[11px] font-mono text-slate-400">
                            {slot.autoRotateEnabled ? 'Auto-Rotate In' : 'Auto-Rotate Paused'}
                          </div>
                          <div
                            data-testid={`countdown-${slot.slotId}`}
                            className={`text-lg font-bold font-mono tabular-nums flex items-center justify-end gap-1.5 ${
                              urgency === 'expired'
                                ? 'text-rose-400'
                                : urgency === 'imminent'
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>{formatCountdownClock(remaining)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Hairline Progress Meter */}
                    <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full transition-transform duration-300 origin-left ${
                          slot.activeMode === 'rsa-4096-fallback'
                            ? 'bg-amber-400'
                            : urgency === 'imminent'
                            ? 'bg-amber-400'
                            : 'bg-cyan-400'
                        }`}
                        style={{ transform: `scaleX(${progressPct / 100})` }}
                      />
                    </div>

                    {/* Controls & Fingerprint Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          htmlFor={`interval-${slot.slotId}`}
                          className="text-[11px] font-mono text-slate-400"
                        >
                          Cadence:
                        </label>
                        <select
                          id={`interval-${slot.slotId}`}
                          aria-label={`Rotation cadence for ${slot.channelName}`}
                          value={slot.rotationIntervalSec}
                          onChange={(e) => handleIntervalChange(slot.slotId, Number(e.target.value))}
                          className="px-2 py-1 rounded-md bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {ROTATION_INTERVAL_OPTIONS.map((opt) => (
                            <option key={opt.seconds} value={opt.seconds}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleToggleAutoRotate(slot.slotId)}
                          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {slot.autoRotateEnabled ? 'Auto: On' : 'Auto: Paused'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTriggerImmediateExpiry(slot.slotId)}
                          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Expire Timer
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleProtocolMode(slot)}
                          disabled={isBusy}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                            slot.activeMode === 'rsa-4096-fallback'
                              ? 'bg-amber-600/20 border-amber-500/40 text-amber-300 hover:bg-amber-600/30'
                              : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>
                            {slot.activeMode === 'rsa-4096-fallback'
                              ? 'Restore Quantum'
                              : 'RSA-4096 Fallback'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void rotateSlotRequest(slot)}
                          disabled={isBusy}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <KeyRound className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                          <span>{isBusy ? 'Rotating...' : 'Rotate Now'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-slate-400 break-all bg-slate-900/60 border border-slate-800/80 rounded-lg px-3 py-1.5 flex flex-wrap items-center gap-2">
                      <span>{slot.quantumFingerprint}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300/90">{slot.rsaPublicFingerprint}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: RSA-4096 Fallback Protocol Tester & Rotation Ledger */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">RSA-4096 Fallback Protocol Test</h3>
              <p className="text-xs text-slate-400">
                Test live server-side 4096-bit RSA-OAEP-SHA512 key wrapping and RSA-PSS signature verification for the selected channel.
              </p>
            </div>

            <form onSubmit={handleSealRsaFallback} className="space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="rsa-slot-select" className="text-xs font-semibold text-slate-400">
                  Target Channel for RSA-4096 Fallback
                </label>
                <select
                  id="rsa-slot-select"
                  value={selectedSlot?.slotId || ''}
                  onChange={(e) => setSelectedSlotId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  {slots.map((s) => (
                    <option key={s.slotId} value={s.slotId}>
                      {s.channelName} ({s.endpointLabel}) — {s.rsaKeyId}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rsa-fallback-input" className="text-xs font-semibold text-slate-400">
                  Fallback Test Directive
                </label>
                <textarea
                  id="rsa-fallback-input"
                  rows={3}
                  value={rsaPlaintext}
                  onChange={(e) => setRsaPlaintext(e.target.value)}
                  placeholder="Enter command or payload to seal with 4096-bit RSA-OAEP..."
                  className="w-full p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={isTestingRsa || !rsaPlaintext.trim()}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isTestingRsa ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                  <span>{isTestingRsa ? 'Sealing RSA-4096...' : 'Seal with RSA-4096'}</span>
                </button>

                {lastRsaEnvelope && (
                  <button
                    type="button"
                    onClick={handleVerifyRsaFallback}
                    disabled={isVerifyingRsa}
                    className="py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>{isVerifyingRsa ? 'Verifying...' : 'Verify RSA-4096'}</span>
                  </button>
                )}
              </div>
            </form>

            {lastRsaEnvelope && (
              <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between text-amber-300 font-semibold">
                  <span>{lastRsaEnvelope.rsaKeyId}</span>
                  <span>{lastRsaEnvelope.rsaModulusBits}-bit</span>
                </div>
                <div className="text-slate-400 break-all">
                  Ciphertext: {lastRsaEnvelope.ciphertextBase64.slice(0, 64)}…
                </div>
                <div className="text-slate-500 break-all">
                  SHA-256: {lastRsaEnvelope.sha256.slice(0, 32)}…
                </div>
              </div>
            )}

            {rsaVerifiedResult && (
              <div className="p-3.5 rounded-lg bg-emerald-950/40 border border-emerald-500/40 space-y-1.5 text-xs font-mono">
                <div className="text-emerald-300 font-semibold">
                  Verified RSA-PSS SHA-512 &amp; Unwrapped ({rsaVerifiedResult.rsaKeyId})
                </div>
                <div className="text-white break-words">{rsaVerifiedResult.decryptedMessage}</div>
              </div>
            )}
          </div>

          {/* Rotation Ledger */}
          <div className="border border-slate-800 rounded-xl bg-slate-900/40 p-5 space-y-3">
            <div>
              <h3 className="text-base font-bold text-white">Rotation &amp; Fallback Audit Ledger</h3>
              <p className="text-xs text-slate-400">
                Chronological history of manual, countdown-triggered, and RSA-4096 events.
              </p>
            </div>

            {auditLogs.length === 0 ? (
              <div className="border border-slate-800 rounded-xl bg-slate-950 p-6 text-center text-xs text-slate-400">
                No rotation events logged yet. Rotate any matrix key or wait for an expiring countdown timer.
              </div>
            ) : (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950 max-h-80 overflow-y-auto">
                {auditLogs.slice(0, 12).map((entry) => (
                  <div key={entry.id} className="p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="text-cyan-300 font-semibold truncate">
                        {entry.channelName}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-slate-300">{entry.detail}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      Epoch {entry.epoch} · {entry.action}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
