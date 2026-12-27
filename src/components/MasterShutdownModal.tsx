import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Power,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import {
  MASTER_SHUTDOWN_CONFIRM_TOKEN,
  MASTER_SHUTDOWN_STORAGE_KEY,
  emitMasterShutdownBroadcast,
  inspectActiveCommunicationLogs,
  resetCommunicationLogsInStorage,
  type CommunicationLogSummary,
  type MasterShutdownReceipt,
} from '../utils/masterShutdown';
import { getSafeStorageOrNoop, loadSavedState, saveState } from '../utils/buildPersistence';

interface MasterShutdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShutdownExecuted: (receipt: MasterShutdownReceipt) => void;
  onRestoreOnline: () => void;
}

export const MasterShutdownModal: React.FC<MasterShutdownModalProps> = ({
  isOpen,
  onClose,
  onShutdownExecuted,
  onRestoreOnline,
}) => {
  const [summary, setSummary] = useState<CommunicationLogSummary>(() =>
    inspectActiveCommunicationLogs(getSafeStorageOrNoop())
  );
  const [isArmed, setIsArmed] = useState(false);
  const [countdown, setCountdown] = useState<number>(7);
  const [isExecuting, setIsExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<MasterShutdownReceipt | null>(() =>
    loadSavedState<MasterShutdownReceipt | null>(MASTER_SHUTDOWN_STORAGE_KEY, null)
  );

  useEffect(() => {
    if (!isOpen) {
      setIsArmed(false);
      setCountdown(7);
      setErrorMsg(null);
      return;
    }
    setSummary(inspectActiveCommunicationLogs(getSafeStorageOrNoop()));
    setReceipt(loadSavedState<MasterShutdownReceipt | null>(MASTER_SHUTDOWN_STORAGE_KEY, null));
  }, [isOpen]);

  // Countdown timer when armed
  useEffect(() => {
    if (!isArmed) {
      setCountdown(7);
      return;
    }
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isArmed]);

  if (!isOpen) return null;

  const isShutdownLocked = receipt?.status === 'shutdown-locked';

  const handleExecuteMasterShutdown = async () => {
    if (!isArmed || countdown > 0 || isExecuting) return;
    setIsExecuting(true);
    setErrorMsg(null);

    try {
      const clientReset = resetCommunicationLogsInStorage(getSafeStorageOrNoop());

      const res = await fetch('/api/master-shutdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmAction: true,
          confirmToken: MASTER_SHUTDOWN_CONFIRM_TOKEN,
          clientClearedKeysCount: clientReset.clearedKeysCount,
          clearedEntriesCount: clientReset.clearedEntriesCount,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.receipt) {
        throw new Error(data?.error || 'AES-256 master shutdown execution failed.');
      }

      const nextReceipt = data.receipt as MasterShutdownReceipt;
      saveState(MASTER_SHUTDOWN_STORAGE_KEY, nextReceipt);
      setReceipt(nextReceipt);
      setIsArmed(false);
      setCountdown(7);
      setSummary(inspectActiveCommunicationLogs(getSafeStorageOrNoop()));
      emitMasterShutdownBroadcast();
      onShutdownExecuted(nextReceipt);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to complete AES-256 master shutdown.');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRestore = () => {
    if (receipt) {
      const restored: MasterShutdownReceipt = {
        ...receipt,
        status: 'online-ready',
      };
      saveState(MASTER_SHUTDOWN_STORAGE_KEY, restored);
      setReceipt(restored);
    }
    onRestoreOnline();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="master-shutdown-modal-title"
    >
      <div
        className={`w-full max-w-2xl bg-slate-950 border rounded-3xl p-6 sm:p-8 text-slate-100 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto transition-all ${
          isArmed ? 'border-rose-500 animate-emergency-strobe' : 'border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-start space-x-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isShutdownLocked
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/60'
                  : isArmed
                  ? 'bg-rose-900 text-rose-200 border border-rose-500 animate-bounce'
                  : 'bg-rose-950 text-rose-400 border border-rose-700/60'
              }`}
            >
              {isShutdownLocked ? <Lock className="w-6 h-6" /> : <PowerOff className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold uppercase tracking-widest">
                  AI Kill Switch Protocol
                </span>
                {isArmed && (
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold uppercase tracking-widest animate-pulse">
                    Armed · Strobe Active
                  </span>
                )}
              </div>
              <h3
                id="master-shutdown-modal-title"
                className="text-xl font-bold font-serif text-white tracking-tight mt-1"
              >
                Interactive Emergency Override &amp; Kill Switch
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 font-mono">
                Mandatory countdown security lock. Zeroizes server Signal/Quantum keys and flushes memory.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Master Shutdown Switch modal"
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Communication Log Inventory */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-slate-300 font-semibold">Active Communication Logs to Purge</span>
            <span className="text-amber-300 font-bold tabular-nums shrink-0">
              {summary.totalActiveEntries} active records
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Call Override Logs</span>
              <span className="text-white font-semibold tabular-nums">{summary.callOverrideLogs}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">512-568-4013 Events</span>
              <span className="text-white font-semibold tabular-nums">{summary.certifiedLineEvents}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Secure Comms</span>
              <span className="text-white font-semibold tabular-nums">
                {summary.secureCommsMessages + summary.securePhoneContacts}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Signal Packets</span>
              <span className="text-white font-semibold tabular-nums">{summary.signalPackets}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Social &amp; Radar</span>
              <span className="text-white font-semibold tabular-nums">
                {summary.socialShieldRecords + summary.tacticalRadarProbes}
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-slate-400">Quantum &amp; VPN</span>
              <span className="text-white font-semibold tabular-nums">
                {summary.quantumRotationLogs + summary.hydraExecutions + summary.hyperTerminalMessages + summary.vpnHopLogs + summary.masterOverrideLogs}
              </span>
            </div>
          </div>
        </div>

        {/* Guarded Two-Stage Switch Control & Countdown Strobe */}
        <div className={`border rounded-2xl p-5 space-y-4 transition-all ${isArmed ? 'bg-rose-950/30 border-rose-500/60' : 'bg-slate-900 border-slate-800'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white flex items-center space-x-2">
                <ShieldAlert className={`w-4 h-4 ${isArmed ? 'text-rose-400 animate-pulse' : 'text-slate-400'}`} />
                <span>Emergency AI Kill Switch Guard</span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                {isArmed
                  ? `[KILL SWITCH ARMED] Visual alarm strobe active. Mandatory countdown timer: T-Minus ${countdown}s.`
                  : 'Arm the kill switch to initiate emergency countdown and strobe verification.'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isArmed}
              onClick={() => {
                const next = !isArmed;
                setIsArmed(next);
                if (next) setCountdown(7);
              }}
              className={`px-5 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center space-x-2 cursor-pointer shrink-0 transition-all ${
                isArmed
                  ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-600/40 animate-pulse'
                  : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-600'
              }`}
            >
              {isArmed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isArmed ? 'Kill Switch Armed · Disarm' : 'Arm Kill Switch'}</span>
            </button>
          </div>

          {/* Interactive Countdown Timer Banner */}
          {isArmed && (
            <div className="bg-black/60 border border-rose-500/50 rounded-xl p-4 space-y-3 font-mono">
              <div className="flex items-center justify-between text-xs">
                <span className="text-rose-300 font-bold flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-rose-400 animate-spin" />
                  <span>EMERGENCY COUNTDOWN STROBE IN PROGRESS</span>
                </span>
                <span className="text-2xl font-black text-rose-400 tabular-nums">
                  00:0{countdown}
                </span>
              </div>
              
              {/* Progress Bar */}
              <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                <div
                  className="bg-gradient-to-r from-amber-500 via-rose-600 to-red-600 h-full transition-all duration-1000 ease-linear"
                  style={{ width: `${(countdown / 7) * 100}%` }}
                ></div>
              </div>

              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>{countdown > 0 ? `Unlocks in ${countdown}s...` : 'Countdown Complete · Ready to Execute'}</span>
                <span className="text-amber-300">Strobe Active</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="bg-rose-950/60 border border-rose-700/60 text-rose-200 rounded-xl px-4 py-3 text-xs font-mono">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleExecuteMasterShutdown}
              disabled={!isArmed || countdown > 0 || isExecuting}
              className={`px-5 py-3 rounded-xl font-bold text-sm flex items-center space-x-2.5 transition-all ${
                isArmed && countdown === 0 && !isExecuting
                  ? 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer border border-rose-400/70 shadow-xl shadow-rose-600/40 animate-pulse'
                  : 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed opacity-60'
              }`}
            >
              {isExecuting ? (
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Trash2 className="w-4 h-4 text-rose-300" />
              )}
              <span>
                {isExecuting
                  ? 'Executing AES-256 Memory Flush...'
                  : countdown > 0
                  ? `Wait for Countdown (${countdown}s)...`
                  : 'Execute AI Kill Switch & Flush Memory'}
              </span>
            </button>

            {isShutdownLocked && (
              <button
                type="button"
                onClick={handleRestore}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center space-x-2.5 cursor-pointer shadow-lg shadow-emerald-600/30"
              >
                <Power className="w-4 h-4 text-emerald-200" />
                <span>Restore Core Online</span>
              </button>
            )}
          </div>
        </div>

        {/* Cryptographic Flush Verification Receipt */}
        {receipt && (
          <div className="bg-emerald-950/35 border border-emerald-700/60 rounded-2xl p-5 space-y-3 font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-300 font-semibold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>AI Kill Switch &amp; AES-256 Memory Flush Verified</span>
              </span>
              <span className="text-slate-300 tabular-nums">
                {receipt.shutdownId} · SHA-256 {receipt.vaultDigestSha256.slice(0, 12)}
              </span>
            </div>

            <ol className="space-y-2 text-xs text-slate-300">
              {receipt.stepsCompleted.map((step, idx) => (
                <li key={idx} className="flex items-start space-x-2.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};
