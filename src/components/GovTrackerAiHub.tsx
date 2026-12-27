import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Download,
  Lock,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Waves,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  GOV_CIPHER_PROFILES,
  GOV_CLASSIFICATION_TIERS,
  GOV_TRACKER_AI_REPORTS_STORAGE_KEY,
  GOV_TRACKER_CONFIG_STORAGE_KEY,
  GOV_TRACKER_EVENTS_STORAGE_KEY,
  GOV_TRACKER_LINE,
  GOV_TRACKER_UPDATED_EVENT,
  buildTamperedEnvelopeCopy,
  filterTrackerEvents,
  formatTrackerEventTypeLabel,
  getGovCipherProfileMeta,
  normalizeGovTrackerConfig,
  summarizeTrackerTelemetry,
  type GovChainVerificationResult,
  type GovCipherProfile,
  type GovClassificationTier,
  type GovCryptoEnvelope,
  type GovTrackerAiReport,
  type GovTrackerBeaconEvent,
  type GovTrackerConfig,
  type GovTrackerEventType,
} from '../utils/govTrackerCore';
import { SCRAMBLER_MODES, type ScramblerMode } from '../utils/voiceScrambler';

const EVENT_FILTERS: ReadonlyArray<{ id: 'all' | GovTrackerEventType; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'seal-and-track', label: 'Sealed' },
  { id: 'verify-ok', label: 'Verified' },
  { id: 'tamper-detected', label: 'Tamper Caught' },
  { id: 'ai-analysis', label: 'AI Audits' },
  { id: 'key-rotation', label: 'Key Rotations' },
  { id: 'line-mismatch-blocked', label: 'Blocked Lines' },
];

export const GovTrackerAiHub: React.FC = () => {
  const [config, setConfig] = useState<GovTrackerConfig>(() =>
    normalizeGovTrackerConfig(
      loadSavedState<Partial<GovTrackerConfig> | null>(GOV_TRACKER_CONFIG_STORAGE_KEY, null)
    )
  );
  const [events, setEvents] = useState<GovTrackerBeaconEvent[]>(() =>
    loadSavedState<GovTrackerBeaconEvent[]>(GOV_TRACKER_EVENTS_STORAGE_KEY, [])
  );
  const [aiReports, setAiReports] = useState<GovTrackerAiReport[]>(() =>
    loadSavedState<GovTrackerAiReport[]>(GOV_TRACKER_AI_REPORTS_STORAGE_KEY, [])
  );
  const [chainAudit, setChainAudit] = useState<GovChainVerificationResult | null>(null);

  // Composer state
  const [payloadText, setPayloadText] = useState(
    'Authorized command telemetry packet bound strictly to 512-568-4013.'
  );
  const [targetLineInput, setTargetLineInput] = useState(GOV_TRACKER_LINE);
  const [direction, setDirection] = useState<'outgoing' | 'incoming'>('outgoing');
  const [activeEnvelope, setActiveEnvelope] = useState<GovCryptoEnvelope | null>(null);
  const [lastScramblerHex, setLastScramblerHex] = useState<string>('');
  const [verifyOutcome, setVerifyOutcome] = useState<{
    verified: boolean;
    message: string;
    decryptedText?: string;
  } | null>(null);

  // AI Analyst state
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiError, setAiError] = useState<string | null>(null);
  const [busyAi, setBusyAi] = useState(false);

  // Ledger filtering
  const [filterType, setFilterType] = useState<'all' | GovTrackerEventType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Global status / error feedback
  const [busyAction, setBusyAction] = useState<'idle' | 'config' | 'seal' | 'verify' | 'audit'>(
    'idle'
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);

  useEffect(() => {
    saveState(GOV_TRACKER_CONFIG_STORAGE_KEY, config);
    window.dispatchEvent(new CustomEvent(GOV_TRACKER_UPDATED_EVENT, { detail: config }));
  }, [config]);

  useEffect(() => {
    saveState(GOV_TRACKER_EVENTS_STORAGE_KEY, events);
  }, [events]);

  useEffect(() => {
    saveState(GOV_TRACKER_AI_REPORTS_STORAGE_KEY, aiReports);
  }, [aiReports]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/gov-tracker/status');
        if (!res.ok) throw new Error('Could not sync tracker status from server.');
        const data = await res.json();
        if (!active) return;
        if (data.config) setConfig(normalizeGovTrackerConfig(data.config));
        if (Array.isArray(data.events)) setEvents(data.events);
        if (Array.isArray(data.aiReports)) setAiReports(data.aiReports);
        if (data.chainAudit) setChainAudit(data.chainAudit);
      } catch (err: any) {
        if (active) {
          setErrorMsg(err?.message || 'Unable to connect to tracker service.');
        }
      } finally {
        if (active) setLoadingInitial(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const telemetry = useMemo(() => summarizeTrackerTelemetry(events), [events]);
  const filteredEvents = useMemo(
    () => filterTrackerEvents(events, filterType, searchQuery),
    [events, filterType, searchQuery]
  );
  const activeProfileMeta = getGovCipherProfileMeta(config.cipherProfile);
  const latestAiReport = aiReports[0] || null;

  const updateConfigOnServer = async (patch: Record<string, unknown>, successText: string) => {
    setBusyAction('config');
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const res = await fetch('/api/gov-tracker/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not update configuration.');
      }
      if (data.config) setConfig(normalizeGovTrackerConfig(data.config));
      if (Array.isArray(data.events)) setEvents(data.events);
      if (data.chainAudit) setChainAudit(data.chainAudit);
      setStatusNotice(successText);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Configuration update failed.');
    } finally {
      setBusyAction('idle');
    }
  };

  const handleRunAiAnalysis = async (customQuestion?: string) => {
    setBusyAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/gov-tracker/ai-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: (customQuestion ?? aiQuestion).trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'AI analysis failed.');
      }
      if (Array.isArray(data.aiReports)) {
        setAiReports(data.aiReports);
      } else if (data.report) {
        setAiReports((prev) => [data.report, ...prev].slice(0, 12));
      }
      if (Array.isArray(data.events)) setEvents(data.events);
      if (data.chainAudit) setChainAudit(data.chainAudit);
      if (customQuestion === undefined) setAiQuestion('');
    } catch (err: any) {
      setAiError(err?.message || 'AI telemetry analysis is unavailable.');
    } finally {
      setBusyAi(false);
    }
  };

  const handleSealAndTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);
    setVerifyOutcome(null);

    if (!payloadText.trim()) {
      setErrorMsg('Enter a message payload before scrambling and encrypting.');
      return;
    }

    setBusyAction('seal');
    try {
      const res = await fetch('/api/gov-tracker/seal-and-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plaintext: payloadText.trim(),
          phoneNumber: targetLineInput.trim() || GOV_TRACKER_LINE,
          direction,
          classificationTier: config.classificationTier,
          cipherProfile: config.cipherProfile,
          scramblerMode: config.scramblerMode,
        }),
      });
      const data = await res.json();
      if (Array.isArray(data.events)) setEvents(data.events);
      if (data.chainAudit) setChainAudit(data.chainAudit);

      if (!res.ok) {
        throw new Error(data?.error || 'Payload was blocked by line-lock policy.');
      }

      setActiveEnvelope(data.envelope);
      setLastScramblerHex(data.scramblerPreviewHex || '');
      setStatusNotice(
        `Sealed ${data.envelope.envelopeId} and appended beacon #${data.trackerEvent.sequence} to the ${GOV_TRACKER_LINE} chain.`
      );

      if (config.autoFeedAi) {
        void handleRunAiAnalysis(
          `Review the newly sealed beacon #${data.trackerEvent.sequence} (${data.envelope.envelopeId}) and current chain integrity for ${GOV_TRACKER_LINE}.`
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Sealing failed.');
    } finally {
      setBusyAction('idle');
    }
  };

  const handleVerifyEnvelope = async (simulateTamper: boolean) => {
    if (!activeEnvelope) return;
    setBusyAction('verify');
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const candidate = simulateTamper
        ? buildTamperedEnvelopeCopy(activeEnvelope)
        : activeEnvelope;
      const res = await fetch('/api/gov-tracker/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelope: candidate }),
      });
      const data = await res.json();
      if (Array.isArray(data.events)) setEvents(data.events);
      if (data.chainAudit) setChainAudit(data.chainAudit);

      if (data.verified) {
        setVerifyOutcome({
          verified: true,
          message: 'All checks passed: line lock, MAC, dual AEAD tags, 8-stage descramble, and SHA-256.',
          decryptedText: data.decryptedText,
        });
        setStatusNotice(`Envelope ${activeEnvelope.envelopeId} verified intact.`);
      } else {
        setVerifyOutcome({
          verified: false,
          message: data.error || 'Integrity verification rejected this modified envelope.',
        });
        setStatusNotice(
          `Tamper test succeeded: integrity check caught the modified packet and logged beacon #${data.trackerEvent?.sequence}.`
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not verify envelope.');
    } finally {
      setBusyAction('idle');
    }
  };

  const handleAuditChain = async () => {
    setBusyAction('audit');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/gov-tracker/audit-chain', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Hash-chain audit failed.');
      setChainAudit(data.chainAudit);
      setStatusNotice(data.chainAudit.reason);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run hash-chain audit.');
    } finally {
      setBusyAction('idle');
    }
  };

  const handleExportAuditJson = () => {
    const bundle = {
      exportedAtIso: new Date().toISOString(),
      lockedLine: GOV_TRACKER_LINE,
      config,
      chainAudit,
      telemetry,
      events,
      aiReports,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tracker-audit-5125684013-e${config.keyEpoch}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice(`Exported ${events.length} chained beacons to JSON audit file.`);
  };

  // Build simple entropy SVG polyline from the most recent payload beacons
  const entropySeries = useMemo(() => {
    const payloadEvents = events
      .filter((e) => e.entropyBitsPerByte > 0)
      .slice(0, 16)
      .reverse();
    return payloadEvents;
  }, [events]);

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* Header Panel */}
      <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-slate-400">
              <span className="text-slate-100 font-semibold">{GOV_TRACKER_LINE}</span>
              <span aria-hidden="true">·</span>
              <span className={config.lineLocked ? 'text-emerald-400' : 'text-amber-300'}>
                {config.lineLocked ? 'Line Locked' : 'Unlocked'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{config.classificationTier}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Epoch {config.keyEpoch}</span>
              <span aria-hidden="true">·</span>
              <span>{config.keyFingerprint}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 text-balance">
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
              <span>Government-Grade Scrambler, Encryption &amp; AI Tracker</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              Combines the 8-stage scrambler, HKDF-SHA384 subkey derivation, dual-layer authenticated
              encryption (AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512), and a SHA-384 tamper-evident
              beacon chain fed to your server-side Gemini AI analyst strictly bound to{' '}
              <span className="font-mono text-slate-200">{GOV_TRACKER_LINE}</span>. Web apps cannot
              alter cellular carrier baseband radio or grant statutory government accreditation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                void updateConfigOnServer(
                  { rotateEpoch: true },
                  `Rotated HKDF-SHA384 key epoch to E${config.keyEpoch + 1}.`
                )
              }
              disabled={busyAction !== 'idle'}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'config' ? 'animate-spin' : ''}`} />
              <span>Rotate Keys</span>
            </button>
            <button
              type="button"
              onClick={handleAuditChain}
              disabled={busyAction !== 'idle'}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>Verify Chain</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void updateConfigOnServer(
                  { lineLocked: !config.lineLocked },
                  config.lineLocked
                    ? `Unlocked profile controls for adjustment (still bound to ${GOV_TRACKER_LINE}).`
                    : `Locked cipher profile and scrambler strictly onto ${GOV_TRACKER_LINE}.`
                )
              }
              disabled={busyAction !== 'idle'}
              aria-pressed={config.lineLocked}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors ${
                config.lineLocked
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {config.lineLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{config.lineLocked ? 'Profile Locked' : 'Lock Profile'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Flat KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Locked Phone Line</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">
              {GOV_TRACKER_LINE}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              Blocked attempts: {telemetry.blockedLineCount}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Active Cipher Suite</div>
            <div className="text-sm font-semibold text-cyan-300 leading-snug">
              {activeProfileMeta.label}
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {activeProfileMeta.kdf} · {activeProfileMeta.mac}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Hash-Chain Integrity</div>
            <div
              className={`text-lg font-bold tabular-nums ${
                chainAudit?.valid === false ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {chainAudit?.valid === false ? 'Chain Broken' : 'Verified Intact'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {telemetry.totalEvents} beacons · Avg {telemetry.avgEntropy} bits/B
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-400">AI Telemetry Feed</div>
            <div className="text-lg font-bold text-white tabular-nums">
              {config.autoFeedAi ? 'Auto-Feed On' : 'Manual Feed'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {aiReports.length} report{aiReports.length === 1 ? '' : 's'} · Peak risk{' '}
              {telemetry.maxRiskScore}/100
            </div>
          </div>
        </div>

        {(statusNotice || errorMsg) && (
          <div className="pt-1">
            {statusNotice && (
              <div
                role="status"
                className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusNotice}</span>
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

      {/* Main 2-Column Split: Scrambler & Encryption Lab | 512-568-4013 Locked AI Analyst */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Scrambler + Encryption Composer & Tamper Lab */}
        <section
          aria-labelledby="gov-composer-heading"
          className="lg:col-span-6 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1 border-b border-slate-800 pb-3">
            <h3 id="gov-composer-heading" className="text-base font-bold text-white flex items-center gap-2">
              <Waves className="w-4 h-4 text-cyan-400" />
              <span>Scrambler &amp; Encryption Composer</span>
            </h3>
            <p className="text-xs text-slate-400">
              {config.lineLocked
                ? 'Unlock Profile above to change cipher suite, scrambler mode, or classification tier.'
                : 'Profile unlocked — adjust parameters, then re-lock when ready.'}
            </p>
          </div>

          {/* Profile selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs block">
              <span className="text-slate-300 font-medium">Cipher Profile</span>
              <select
                value={config.cipherProfile}
                disabled={config.lineLocked || busyAction !== 'idle'}
                onChange={(e) =>
                  void updateConfigOnServer(
                    { cipherProfile: e.target.value as GovCipherProfile },
                    'Updated active cipher profile.'
                  )
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 disabled:opacity-50"
              >
                {GOV_CIPHER_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs block">
              <span className="text-slate-300 font-medium">Classification Handling Label</span>
              <select
                value={config.classificationTier}
                disabled={config.lineLocked || busyAction !== 'idle'}
                onChange={(e) =>
                  void updateConfigOnServer(
                    { classificationTier: e.target.value as GovClassificationTier },
                    'Updated classification handling label.'
                  )
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 disabled:opacity-50"
              >
                {GOV_CLASSIFICATION_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {tier}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs block">
              <span className="text-slate-300 font-medium">Scrambler Stage Mode</span>
              <select
                value={config.scramblerMode}
                disabled={config.lineLocked || busyAction !== 'idle'}
                onChange={(e) =>
                  void updateConfigOnServer(
                    { scramblerMode: e.target.value as ScramblerMode },
                    'Updated scrambler technique mode.'
                  )
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 disabled:opacity-50"
              >
                {SCRAMBLER_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.stageCount} st)
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1 text-xs">
              <span className="text-slate-300 font-medium block">Automatic AI Feed</span>
              <button
                type="button"
                aria-pressed={config.autoFeedAi}
                disabled={busyAction !== 'idle'}
                onClick={() =>
                  void updateConfigOnServer(
                    { autoFeedAi: !config.autoFeedAi },
                    config.autoFeedAi
                      ? 'Switched AI telemetry feed to manual mode.'
                      : 'Enabled automatic AI analysis on each new sealed beacon.'
                  )
                }
                className={`w-full px-3 py-2 rounded-lg border text-xs font-medium text-left cursor-pointer transition-colors ${
                  config.autoFeedAi
                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {config.autoFeedAi ? 'Enabled: Feed Every Beacon to AI' : 'Disabled: Manual AI Run'}
              </button>
            </div>
          </div>

          {/* Seal & Track Form */}
          <form onSubmit={handleSealAndTrack} className="space-y-3 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 space-y-1 text-xs block">
                <span className="text-slate-300 font-medium">Target Phone Line (Locked Check)</span>
                <input
                  type="text"
                  value={targetLineInput}
                  onChange={(e) => setTargetLineInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                />
              </label>
              <label className="space-y-1 text-xs block">
                <span className="text-slate-300 font-medium">Direction</span>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as 'outgoing' | 'incoming')}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
                >
                  <option value="outgoing">Outgoing</option>
                  <option value="incoming">Incoming</option>
                </select>
              </label>
            </div>

            <label className="space-y-1 text-xs block">
              <span className="text-slate-300 font-medium">Message Payload</span>
              <textarea
                rows={3}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
                placeholder="Enter payload to scramble, encrypt, and append to the hash chain..."
                className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 resize-none"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busyAction !== 'idle'}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {busyAction === 'seal' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>{busyAction === 'seal' ? 'Sealing...' : 'Scramble, Encrypt & Track'}</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== 'idle' || !activeEnvelope}
                onClick={() => void handleVerifyEnvelope(false)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-emerald-300 cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                Decrypt &amp; Verify
              </button>
              <button
                type="button"
                disabled={busyAction !== 'idle' || !activeEnvelope}
                onClick={() => void handleVerifyEnvelope(true)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-rose-700/60 text-xs font-medium text-rose-300 cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                Run Tamper Test
              </button>
            </div>
          </form>

          {/* Active Envelope Inspection */}
          {activeEnvelope ? (
            <div className="pt-3 border-t border-slate-800 space-y-2.5 text-xs font-mono">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                <span className="text-slate-200 font-semibold">{activeEnvelope.envelopeId}</span>
                <span className="tabular-nums">
                  {activeEnvelope.scramblerStages.length} stages · {activeEnvelope.entropyBitsPerByte} bits/B ·{' '}
                  {activeEnvelope.originalLengthBytes} B
                </span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div>
                  <span className="text-slate-500">Scrambled preview: </span>
                  <span className="text-cyan-300 break-all">{lastScramblerHex || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500">Ciphertext L2: </span>
                  <span className="text-slate-300 break-all">{activeEnvelope.ciphertextPreview}</span>
                </div>
                <div>
                  <span className="text-slate-500">MAC digest: </span>
                  <span className="text-slate-400 break-all">
                    {activeEnvelope.macHex.slice(0, 40)}…
                  </span>
                </div>
              </div>
              {verifyOutcome && (
                <div
                  role="status"
                  className={`p-3 rounded-lg border text-xs space-y-1 font-sans ${
                    verifyOutcome.verified
                      ? 'bg-emerald-950/40 border-emerald-600/40 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-600/40 text-rose-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    {verifyOutcome.verified ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{verifyOutcome.message}</span>
                  </div>
                  {verifyOutcome.decryptedText && (
                    <p className="font-mono text-[11px] text-emerald-300 break-words">
                      Recovered: {verifyOutcome.decryptedText}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-800 text-xs text-slate-500">
              Submit a payload above to inspect its scrambled hex frame, dual-AEAD ciphertext, and
              MAC digest. Trying a different phone number tests the 512-568-4013 line lock.
            </div>
          )}
        </section>

        {/* Right: 512-568-4013 Locked AI Telemetry Analyst */}
        <section
          aria-labelledby="gov-ai-heading"
          className="lg:col-span-6 rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <h3 id="gov-ai-heading" className="text-base font-bold text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-emerald-400" />
                <span>AI Telemetry Analyst (Locked to {GOV_TRACKER_LINE})</span>
              </h3>
              <p className="text-xs text-slate-400">
                Server-side Gemini analysis fed directly from the SHA-384 tracker chain.
              </p>
            </div>
            <button
              type="button"
              disabled={busyAi}
              onClick={() => void handleRunAiAnalysis()}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busyAi ? 'animate-spin' : ''}`} />
              <span>{busyAi ? 'Analyzing...' : 'Analyze Tracked Feed'}</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleRunAiAnalysis();
            }}
            className="flex gap-2"
          >
            <label htmlFor="gov-ai-question-input" className="sr-only">
              Ask the 512-568-4013 locked AI about tracker telemetry
            </label>
            <input
              id="gov-ai-question-input"
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder={`Ask about ${GOV_TRACKER_LINE} beacons, tampering, or entropy...`}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={busyAi}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask AI</span>
            </button>
          </form>

          {aiError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-950/40 border border-rose-600/40 text-xs text-rose-200 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {busyAi && !latestAiReport && (
            <div className="space-y-2 animate-pulse" aria-busy="true">
              <div className="h-4 w-1/3 rounded bg-slate-800" />
              <div className="h-14 w-full rounded bg-slate-900" />
              <div className="h-4 w-2/3 rounded bg-slate-800" />
            </div>
          )}

          {latestAiReport ? (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 font-mono">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-semibold uppercase ${
                      latestAiReport.threatLevel === 'critical'
                        ? 'text-rose-400'
                        : latestAiReport.threatLevel === 'elevated'
                        ? 'text-amber-300'
                        : latestAiReport.threatLevel === 'guarded'
                        ? 'text-cyan-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    Threat: {latestAiReport.threatLevel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{latestAiReport.modelUsed}</span>
                </div>
                <span className="tabular-nums">
                  {latestAiReport.eventsAnalyzed} beacons ·{' '}
                  {new Date(latestAiReport.generatedAtIso).toLocaleTimeString()}
                </span>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                {latestAiReport.executiveSummary}
              </p>

              {latestAiReport.findings.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="text-xs font-semibold text-slate-300">Key Findings</div>
                  <ul className="space-y-1 text-slate-300 list-disc pl-4">
                    {latestAiReport.findings.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {latestAiReport.recommendedActions.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="text-xs font-semibold text-slate-300">Recommended Actions</div>
                  <ul className="space-y-1 text-slate-300 list-disc pl-4">
                    {latestAiReport.recommendedActions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            !busyAi && (
              <div className="py-6 text-center space-y-2 border border-dashed border-slate-800 rounded-xl">
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No AI assessment yet. Click Analyze Tracked Feed or seal a new payload with
                  auto-feed enabled to brief the AI on your 512-568-4013 chain.
                </p>
              </div>
            )
          )}

          {/* Entropy Trend SVG */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-medium text-slate-300">Scrambled Frame Entropy (bits/B)</span>
              <span className="font-mono tabular-nums">Target 4.0–8.0</span>
            </div>
            {entropySeries.length === 0 ? (
              <div className="text-xs text-slate-500">
                Seal one or more payloads to chart scrambled entropy across recent beacons.
              </div>
            ) : (
              <svg
                viewBox="0 0 360 72"
                className="w-full h-20 rounded-lg bg-slate-900 border border-slate-800"
                role="img"
                aria-label="Scrambled payload entropy across recent tracker beacons"
              >
                <line x1="0" y1="36" x2="360" y2="36" stroke="#334155" strokeDasharray="3 3" />
                {entropySeries.map((ev, idx) => {
                  const barSlot = 340 / Math.max(1, entropySeries.length);
                  const w = Math.max(10, Math.min(28, barSlot - 6));
                  const x = 10 + idx * barSlot + (barSlot - w) / 2;
                  const h = Math.max(6, (Math.min(8, ev.entropyBitsPerByte) / 8) * 56);
                  const y = 64 - h;
                  return (
                    <g key={ev.eventId}>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx={3}
                        fill={ev.entropyBitsPerByte >= 4.0 ? '#10b981' : '#f59e0b'}
                      />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </section>
      </div>

      {/* Full-Width Tamper-Evident Hash-Chain Tracker Ledger */}
      <section
        aria-labelledby="gov-ledger-heading"
        className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="space-y-0.5">
            <h3 id="gov-ledger-heading" className="text-base font-bold text-white">
              Tamper-Evident Tracker Ledger{' '}
              <span className="text-slate-400 font-mono text-xs tabular-nums">
                ({filteredEvents.length} of {events.length})
              </span>
            </h3>
            <p className="text-xs text-slate-400 font-mono tabular-nums break-all">
              Chain Tip: {chainAudit?.tipHash ? `${chainAudit.tipHash.slice(0, 32)}…` : '—'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search tracker beacons"
                placeholder="Search hash, ID, summary..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 w-52"
              />
            </div>
            <button
              type="button"
              onClick={handleExportAuditJson}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Event Type Filter Buttons */}
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter tracker beacons by event type"
        >
          {EVENT_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filterType === f.id}
              onClick={() => setFilterType(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                filterType === f.id
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loadingInitial ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-9 bg-slate-900 rounded" />
            <div className="h-9 bg-slate-900 rounded" />
            <div className="h-9 bg-slate-900 rounded" />
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No tracker beacons match this filter. Adjust the filter or seal a new payload above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-2.5 pr-3 whitespace-nowrap">Seq</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Event</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Direction</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">Risk</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap text-right">Entropy</th>
                  <th className="py-2.5 pr-3">Summary</th>
                  <th className="py-2.5 pr-3 whitespace-nowrap">SHA-384 Hash</th>
                  <th className="py-2.5 whitespace-nowrap text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredEvents.map((ev) => (
                  <tr key={ev.eventId} className="hover:bg-slate-900/60 transition-colors">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      #{ev.sequence}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-100 whitespace-nowrap">
                      {formatTrackerEventTypeLabel(ev.eventType)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400 whitespace-nowrap">
                      {ev.direction}
                    </td>
                    <td
                      className={`py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap font-semibold ${
                        ev.riskLevel === 'critical'
                          ? 'text-rose-400'
                          : ev.riskLevel === 'elevated'
                          ? 'text-amber-300'
                          : ev.riskLevel === 'moderate'
                          ? 'text-cyan-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {ev.riskScore} ({ev.riskLevel})
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-right text-slate-300 whitespace-nowrap">
                      {ev.entropyBitsPerByte > 0 ? `${ev.entropyBitsPerByte.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300 max-w-md truncate" title={ev.summary}>
                      {ev.summary}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400 whitespace-nowrap">
                      {ev.eventHash.slice(0, 14)}…
                    </td>
                    <td className="py-2.5 font-mono tabular-nums text-slate-500 text-right whitespace-nowrap">
                      {new Date(ev.timestampIso).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
