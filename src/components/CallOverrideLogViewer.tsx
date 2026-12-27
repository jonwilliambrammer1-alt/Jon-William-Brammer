import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  PhoneCall,
  PhoneIncoming,
  ShieldCheck,
  Volume2,
  Download,
  Trash2,
  Copy,
  Check,
  ArrowUpDown,
  Eye,
  EyeOff,
  RefreshCw,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  CALL_LOGS_STORAGE_KEY,
  CALL_LOGS_UPDATED_EVENT,
  CallOverrideEvent,
  FORTRESS_PHONE_DISPLAY,
  OverrideDirectionFilter,
  OverrideSortOrder,
  filterCallOverrideLogs,
  formatOverrideLogsForExport,
  getOverrideLogStats,
  shouldAutoVoiceOverride,
} from '../utils/voiceOverride';
import { playVoiceOverrideAudio, speakWithBrowserSpeech } from '../utils/voicePlayback';
import { dispatchFortressOverrideAlert } from '../utils/alertAudio';
import { ALERT_FLASH_ENABLED_KEY } from '../utils/overrideAlerts';

interface CallOverrideLogViewerProps {
  logs?: CallOverrideEvent[];
  onLogsChange?: (updated: CallOverrideEvent[]) => void;
  onTriggerCall?: (direction: 'outgoing' | 'incoming', targetNumber: string) => Promise<void> | void;
  isTriggeringExternal?: boolean;
}

export const CallOverrideLogViewer: React.FC<CallOverrideLogViewerProps> = ({
  logs: controlledLogs,
  onLogsChange,
  onTriggerCall,
  isTriggeringExternal = false,
}) => {
  const [internalLogs, setInternalLogs] = useState<CallOverrideEvent[]>(() =>
    loadSavedState<CallOverrideEvent[]>(CALL_LOGS_STORAGE_KEY, [])
  );

  const logs = controlledLogs ?? internalLogs;

  const updateLogs = (updater: CallOverrideEvent[] | ((prev: CallOverrideEvent[]) => CallOverrideEvent[])) => {
    const next = typeof updater === 'function' ? updater(logs) : updater;
    if (onLogsChange) {
      onLogsChange(next);
    } else {
      setInternalLogs(next);
      saveState(CALL_LOGS_STORAGE_KEY, next);
      window.dispatchEvent(new CustomEvent(CALL_LOGS_UPDATED_EVENT, { detail: next }));
    }
  };

  useEffect(() => {
    if (controlledLogs) return;
    const handleSync = (e: Event) => {
      const custom = e as CustomEvent<CallOverrideEvent[]>;
      if (Array.isArray(custom.detail)) {
        setInternalLogs(custom.detail);
      } else {
        setInternalLogs(loadSavedState<CallOverrideEvent[]>(CALL_LOGS_STORAGE_KEY, []));
      }
    };
    window.addEventListener(CALL_LOGS_UPDATED_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(CALL_LOGS_UPDATED_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [controlledLogs]);

  const [searchQuery, setSearchQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<OverrideDirectionFilter>('all');
  const [sortOrder, setSortOrder] = useState<OverrideSortOrder>('newest');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showRawCiphertext, setShowRawCiphertext] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [internalTriggering, setInternalTriggering] = useState(false);
  const [viewerNotice, setViewerNotice] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stats = useMemo(() => getOverrideLogStats(logs), [logs]);

  const filteredLogs = useMemo(
    () =>
      filterCallOverrideLogs(logs, {
        directionFilter,
        searchQuery,
        sortOrder,
        onlyFortressLine: true,
      }),
    [logs, directionFilter, searchQuery, sortOrder]
  );

  const selectedLog = useMemo(() => {
    if (filteredLogs.length === 0) return null;
    const match = filteredLogs.find((item) => item.id === selectedId);
    return match || filteredLogs[0];
  }, [filteredLogs, selectedId]);

  useEffect(() => {
    if (selectedLog && selectedLog.id !== selectedId) {
      setSelectedId(selectedLog.id);
    } else if (!selectedLog && selectedId !== null) {
      setSelectedId(null);
    }
  }, [selectedLog, selectedId]);

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      setViewerNotice(`Copied ${field} value.`);
    }
  };

  const handleQuickLog = async (direction: 'outgoing' | 'incoming') => {
    setViewerError(null);
    setViewerNotice(null);
    if (onTriggerCall) {
      await onTriggerCall(direction, FORTRESS_PHONE_DISPLAY);
      return;
    }
    if (internalTriggering) return;
    setInternalTriggering(true);
    dispatchFortressOverrideAlert({
      phoneNumber: FORTRESS_PHONE_DISPLAY,
      direction,
      phase: 'engaging',
    });
    try {
      const customAnnouncement =
        direction === 'incoming'
          ? loadSavedState<string | undefined>('apex_5125684013_incoming_script', undefined)
          : loadSavedState<string | undefined>('apex_5125684013_outgoing_script', undefined);
      const selectedVoice = loadSavedState<'Fenrir' | 'Charon' | 'Kore' | 'Puck' | 'Zephyr'>(
        'apex_5125684013_override_voice',
        'Fenrir'
      );
      const autoOverrideArmed = loadSavedState('apex_5125684013_auto_override', true);
      const receiveAutoOverrideArmed = loadSavedState('apex_5125684013_receive_auto_override', true);

      const res = await fetch('/api/voice-override/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction,
          phoneNumber: FORTRESS_PHONE_DISPLAY,
          voice: selectedVoice,
          customAnnouncement,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record transmission.');

      let audioSource: CallOverrideEvent['audioSource'] = 'Web Speech Synthesis';
      if (
        shouldAutoVoiceOverride({
          direction,
          autoOverrideArmed,
          receiveAutoOverrideArmed,
        })
      ) {
        audioSource = await playVoiceOverrideAudio({
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          announcementText: data.announcementText,
          audioRef,
        });
      }

      const newEvent: CallOverrideEvent = {
        id: `call-${Date.now()}`,
        direction,
        line: data.line,
        timestamp: new Date().toLocaleTimeString(),
        createdAtIso: new Date().toISOString(),
        voice: selectedVoice,
        announcementText: data.announcementText,
        audioSource,
        cryptoEnvelope: data.cryptoEnvelope,
      };
      updateLogs((prev) => [newEvent, ...prev.slice(0, 49)]);
      setSelectedId(newEvent.id);
      setViewerNotice(
        `${direction === 'incoming' ? 'Receiving / Incoming' : 'Outgoing'} Auto + Voice Override logged (${data.cryptoEnvelope.sessionKeyId}).`
      );
      dispatchFortressOverrideAlert({
        phoneNumber: data.line,
        direction,
        phase: 'verified',
        sessionKeyId: data.cryptoEnvelope.sessionKeyId,
      });
    } catch (err: any) {
      setViewerError(err.message || 'Unable to log transmission.');
    } finally {
      setInternalTriggering(false);
    }
  };

  const handleVerifyTransmission = async (log: CallOverrideEvent) => {
    setVerifyingId(log.id);
    setViewerError(null);
    setViewerNotice(null);

    try {
      const res = await fetch('/api/voice-override/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cryptoEnvelope: log.cryptoEnvelope }),
      });
      const data = await res.json();

      const verificationRecord = res.ok
        ? {
            verified: true,
            decryptedPayload: data.decryptedPayload,
            checks: data.checks,
            verifiedAt: data.verifiedAt,
          }
        : {
            verified: false,
            error: data.error || 'Verification failed.',
          };

      updateLogs((prev) =>
        prev.map((item) =>
          item.id === log.id ? { ...item, verification: verificationRecord } : item
        )
      );
      if (!res.ok) {
        setViewerError(data.error || 'Verification failed.');
      } else {
        setViewerNotice(`Cryptographic verification passed for ${log.cryptoEnvelope.sessionKeyId}.`);
      }
    } catch (err: any) {
      setViewerError(err.message || 'Verification request failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleReplayVoice = async (log: CallOverrideEvent) => {
    setReplayingId(log.id);
    setViewerError(null);
    try {
      const res = await fetch('/api/voice-override/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction: log.direction,
          phoneNumber: log.line,
          voice: log.voice || 'Fenrir',
          customAnnouncement: log.announcementText,
        }),
      });
      const data = await res.json();
      if (res.ok && data.audioBase64) {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => setReplayingId(null);
        audio.onerror = () => setReplayingId(null);
        await audio.play();
        return;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        speakWithBrowserSpeech(log.announcementText, {
          onEnd: () => setReplayingId(null),
        });
      } else {
        setReplayingId(null);
      }
    } catch {
      setReplayingId(null);
    }
  };

  const handleExportLogs = () => {
    const json = formatOverrideLogsForExport(filteredLogs);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `512-568-4013_encrypted_transmissions_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setViewerNotice(`Exported ${filteredLogs.length} encrypted transmission records.`);
  };

  const handleClearLogs = () => {
    updateLogs([]);
    setSelectedId(null);
    setViewerNotice('Cleared 512-568-4013 call override logs.');
  };

  const isBusyTrigger = isTriggeringExternal || internalTriggering;
  const isViewerFlashing = isBusyTrigger && loadSavedState(ALERT_FLASH_ENABLED_KEY, true);

  return (
    <section
      aria-label="512-568-4013 Call and Voice Override Log Viewer"
      className={`bg-slate-950 text-slate-100 rounded-2xl border p-6 space-y-6 font-sans transition-all ${
        isViewerFlashing ? 'border-amber-400 ring-2 ring-amber-400/60' : 'border-slate-800'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-emerald-400 tracking-wide">
            512-568-4013 · PQC ML-KEM-1024 · AES-256-GCM · ChaCha20-Poly1305 · HMAC-SHA512
          </div>
          <h3 className="text-2xl font-bold font-serif text-white tracking-tight">
            Encrypted Call &amp; Voice Override Log Viewer
          </h3>
          <p className="text-sm text-slate-400">
            Inspect cipher envelopes, rotate-on-call session keys, replay override audio, and decrypt sealed transmissions for line 512-568-4013.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleQuickLog('outgoing')}
            disabled={isBusyTrigger}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isBusyTrigger ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <PhoneCall className="w-3.5 h-3.5" />}
            <span>Call (Auto + Voice)</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickLog('incoming')}
            disabled={isBusyTrigger}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <PhoneIncoming className="w-3.5 h-3.5" />
            <span>Receive Call (Auto + Voice)</span>
          </button>
          <button
            type="button"
            onClick={handleExportLogs}
            disabled={filteredLogs.length === 0}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleClearLogs}
            disabled={logs.length === 0}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 text-slate-300 hover:text-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Logs</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border border-slate-800 rounded-xl bg-slate-900/60">
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Total Transmissions</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">{stats.total}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Outgoing Overrides</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">{stats.outgoing}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Receiving / Incoming Overrides</div>
          <div className="text-xl font-bold font-mono tabular-nums text-indigo-300">{stats.incoming}</div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-xs text-slate-400">Verified &amp; Unsealed</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-300">{stats.verifiedCount}</div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search encrypted 512-568-4013 transmissions"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by session key ID, HMAC, IV, SHA-256, or override transcript..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filter transmissions by direction or verification" className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
            {(['all', 'outgoing', 'incoming', 'verified'] as OverrideDirectionFilter[]).map((filterKey) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => setDirectionFilter(filterKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  directionFilter === filterKey
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {filterKey}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <span>{sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
          </button>
        </div>
      </div>

      {viewerNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{viewerNotice}</span>
        </div>
      )}

      {viewerError && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{viewerError}</span>
        </div>
      )}

      {/* Main Content: Empty State or Master-Detail Split Inspector */}
      {filteredLogs.length === 0 ? (
        <div className="border border-slate-800 rounded-xl bg-slate-900/40 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 mx-auto flex items-center justify-center">
            <Lock className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h4 className="text-base font-semibold text-white">
              {logs.length === 0
                ? 'No 512-568-4013 transmissions logged yet'
                : 'No transmissions match your current filter'}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {logs.length === 0
                ? 'Every outgoing or incoming call on 512-568-4013 automatically seals an override voice transmission with nested AES-256-GCM, ChaCha20-Poly1305, and HMAC-SHA512.'
                : 'Reset the search query or direction filter to view all encrypted 512-568-4013 records.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {logs.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDirectionFilter('all');
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleQuickLog('outgoing')}
                  disabled={isBusyTrigger}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <span>Trigger Outgoing Auto + Voice</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLog('incoming')}
                  disabled={isBusyTrigger}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Trigger Receiving Auto + Voice
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Pane: Transmission List */}
          <div className="lg:col-span-5 border border-slate-800 rounded-xl bg-slate-900/40 divide-y divide-slate-800 max-h-[580px] overflow-y-auto">
            {filteredLogs.map((log) => {
              const isSelected = selectedLog?.id === log.id;
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(log.id);
                    setViewerError(null);
                    setViewerNotice(null);
                  }}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-indigo-950/70' : 'hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className={`font-semibold ${log.direction === 'outgoing' ? 'text-emerald-400' : 'text-indigo-300'}`}>
                      {log.direction === 'outgoing' ? 'Outgoing' : 'Incoming'} · {log.line}
                    </span>
                    <span className="text-slate-400 tabular-nums">{log.timestamp}</span>
                  </div>
                  <div className="text-xs text-slate-200 line-clamp-2 leading-relaxed">
                    {log.announcementText}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 pt-0.5">
                    <span className="truncate">
                      {log.cryptoEnvelope.sessionKeyId}
                      {log.scrambler ? ` · ${log.scrambler.modeLabel} E${log.scrambler.epoch}` : ''}
                    </span>
                    <span className={log.verification?.verified ? 'text-emerald-400 font-semibold shrink-0' : 'text-slate-500 shrink-0'}>
                      {log.verification?.verified ? 'Verified' : 'Sealed'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Pane: Selected Transmission Inspector */}
          {selectedLog && (
            <div className="lg:col-span-7 border border-slate-800 rounded-xl bg-slate-900/50 p-5 space-y-5">
              {/* Inspector Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-400">
                    {selectedLog.direction === 'outgoing' ? 'Outgoing Call' : 'Incoming Call'} · {selectedLog.line} · <span className="tabular-nums">{selectedLog.timestamp}</span>
                  </div>
                  <h4 className="text-lg font-semibold text-white font-mono">
                    {selectedLog.cryptoEnvelope.sessionKeyId}
                  </h4>
                  <div className="text-xs text-slate-400">
                    Audio Engine: {selectedLog.audioSource}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReplayVoice(selectedLog)}
                    disabled={replayingId === selectedLog.id}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Volume2 className={`w-3.5 h-3.5 text-amber-300 ${replayingId === selectedLog.id ? 'animate-pulse' : ''}`} />
                    <span>{replayingId === selectedLog.id ? 'Playing...' : 'Replay Voice'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerifyTransmission(selectedLog)}
                    disabled={verifyingId === selectedLog.id}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {verifyingId === selectedLog.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>{verifyingId === selectedLog.id ? 'Verifying...' : 'Verify & Decrypt'}</span>
                  </button>
                </div>
              </div>

              {/* Voice Override Transcript */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-400">Override Voice Transcript</div>
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 leading-relaxed font-mono">
                  {selectedLog.announcementText}
                </div>
              </div>

              {/* Merged Scrambler Technique */}
              {selectedLog.scrambler && (
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-cyan-400 font-semibold">
                      Merged Scrambler · {selectedLog.scrambler.modeLabel}
                    </span>
                    <span className="text-emerald-400 tabular-nums">
                      Epoch {selectedLog.scrambler.epoch} · {selectedLog.scrambler.locked ? 'Locked' : 'Attached'} ·{' '}
                      {selectedLog.scrambler.roundTripVerified ? 'Round-Trip Verified' : 'Unverified'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 break-all">
                    {selectedLog.scrambler.stagesApplied?.length || 1} stages ·{' '}
                    {selectedLog.scrambler.combinedStrategiesCount || 1} strategies ·{' '}
                    {selectedLog.scrambler.fccStrategiesCount
                      ? `FCC ${selectedLog.scrambler.fccStrategiesCount} (${selectedLog.scrambler.fccStrategiesLocked ? 'locked' : 'ref'}) · `
                      : ''}
                    {selectedLog.scrambler.bandCount} bands · {selectedLog.scrambler.slotFrameSize} slots ·{' '}
                    Seed {selectedLog.scrambler.seedFingerprint} · Digest {selectedLog.scrambler.permutationDigest} ·{' '}
                    Entropy {selectedLog.scrambler.entropyBitsPerByte} bits/B
                  </div>
                  <div className="text-[11px] text-slate-300 break-all">
                    Scrambled preview: <span className="text-cyan-300">{selectedLog.scrambler.scrambledPreviewHex}</span>
                  </div>
                </div>
              )}

              {/* Cryptographic Verification Result */}
              {selectedLog.verification && (
                <div
                  className={`p-4 rounded-xl border space-y-2.5 text-xs font-mono ${
                    selectedLog.verification.verified
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>
                      {selectedLog.verification.verified
                        ? 'Cryptographic Verification Passed'
                        : 'Verification Notice'}
                    </span>
                    {selectedLog.verification.verifiedAt && (
                      <span className="text-slate-400 tabular-nums">
                        {new Date(selectedLog.verification.verifiedAt).toLocaleTimeString()}
                      </span>
                    )}
                  </div>

                  {selectedLog.verification.verified && selectedLog.verification.checks && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                      <div>HMAC-SHA512 Authentic: {selectedLog.verification.checks.hmacSha512Valid ? 'PASS' : 'FAIL'}</div>
                      <div>Layer 2 Decrypted: {selectedLog.verification.checks.layer2Decrypted ? 'PASS' : 'FAIL'}</div>
                      <div>Layer 1 AES-256-GCM Decrypted: {selectedLog.verification.checks.layer1Decrypted ? 'PASS' : 'FAIL'}</div>
                      <div>SHA-256 Digest Match: {selectedLog.verification.checks.sha256Valid ? 'PASS' : 'FAIL'}</div>
                    </div>
                  )}

                  {selectedLog.verification.decryptedPayload && (
                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-emerald-500/20 text-slate-100 break-words">
                      Decrypted Payload: {selectedLog.verification.decryptedPayload}
                    </div>
                  )}

                  {selectedLog.verification.error && (
                    <div>{selectedLog.verification.error}</div>
                  )}
                </div>
              )}

              {/* Cryptographic Envelope Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">Cryptographic Envelope Details</span>
                  {(selectedLog.cryptoEnvelope.ciphertextLayer2 || selectedLog.cryptoEnvelope.ciphertextPreview) && (
                    <button
                      type="button"
                      onClick={() => setShowRawCiphertext((prev) => !prev)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {showRawCiphertext ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showRawCiphertext ? 'Hide Ciphertext' : 'Inspect Raw Ciphertext'}</span>
                    </button>
                  )}
                </div>

                <div className="border border-slate-800 rounded-xl divide-y divide-slate-800 bg-slate-950 text-xs font-mono">
                  {[
                    { label: 'Cipher Suite', value: selectedLog.cryptoEnvelope.cipherSuite },
                    { label: 'Session Key ID', value: selectedLog.cryptoEnvelope.sessionKeyId },
                    { label: 'Layer 1 IV (AES-256-GCM)', value: selectedLog.cryptoEnvelope.ivLayer1 },
                    { label: 'Layer 1 Auth Tag', value: selectedLog.cryptoEnvelope.authTagLayer1 },
                    { label: 'Layer 2 IV (ChaCha20-Poly1305)', value: selectedLog.cryptoEnvelope.ivLayer2 },
                    { label: 'Layer 2 Auth Tag', value: selectedLog.cryptoEnvelope.authTagLayer2 },
                    { label: 'SHA-256 Digest', value: selectedLog.cryptoEnvelope.sha256 },
                    { label: 'HMAC-SHA512 Tag', value: selectedLog.cryptoEnvelope.hmacSha512 },
                  ].map((row) => (
                    <div key={row.label} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-400 shrink-0">{row.label}</span>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-slate-200 truncate">{row.value}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(row.label, row.value)}
                          aria-label={`Copy ${row.label}`}
                          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white shrink-0 cursor-pointer"
                        >
                          {copiedField === row.label ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {showRawCiphertext && (
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-[11px] font-mono">
                    <div className="text-slate-400">Layer 2 Sealed Ciphertext (Base64)</div>
                    <div className="text-cyan-300 break-all max-h-28 overflow-y-auto">
                      {selectedLog.cryptoEnvelope.ciphertextLayer2 || selectedLog.cryptoEnvelope.ciphertextPreview}
                    </div>
                    {selectedLog.cryptoEnvelope.ciphertextLayer1 && (
                      <>
                        <div className="text-slate-400 pt-1">Layer 1 AES-256-GCM Ciphertext (Base64)</div>
                        <div className="text-emerald-300 break-all max-h-24 overflow-y-auto">
                          {selectedLog.cryptoEnvelope.ciphertextLayer1}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
