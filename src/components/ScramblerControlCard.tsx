import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Volume2,
  Waves,
  Zap,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  COMBINED_COMMS_STRATEGIES,
  FCC_COMMS_STRATEGIES,
  MAX_SCRAMBLER_STAGES,
  SCRAMBLER_CONFIG_STORAGE_KEY,
  SCRAMBLER_FORTRESS_LINE,
  SCRAMBLER_LOGS_STORAGE_KEY,
  SCRAMBLER_MODES,
  SCRAMBLER_UPDATED_EVENT,
  deriveScramblerSchedule,
  filterFccStrategies,
  getScramblerModeMeta,
  normalizeScramblerConfig,
  type FccStrategyDomain,
  type ScramblerEventLog,
  type ScramblerLockConfig,
  type ScramblerMode,
  type ScramblerPacket,
} from '../utils/voiceScrambler';
import { GovAccessPolicySection } from './GovAccessPolicySection';

const FCC_FILTER_DOMAINS: ReadonlyArray<'All' | FccStrategyDomain> = [
  'All',
  'Caller Auth',
  'Privacy',
  'Public Safety',
  'Spectrum & RF',
  'Resilience',
];

interface ScramblerControlCardProps {
  latestCallPacket?: ScramblerPacket | null;
  defaultTestText?: string;
  onConfigChange?: (config: ScramblerLockConfig) => void;
}

export const ScramblerControlCard: React.FC<ScramblerControlCardProps> = ({
  latestCallPacket = null,
  defaultTestText = 'Automatic Override Engaged. Placing encrypted call from 512-568-4013.',
  onConfigChange,
}) => {
  const [config, setConfig] = useState<ScramblerLockConfig>(() =>
    normalizeScramblerConfig(
      loadSavedState<Partial<ScramblerLockConfig> | null>(SCRAMBLER_CONFIG_STORAGE_KEY, null)
    )
  );
  const [logs, setLogs] = useState<ScramblerEventLog[]>(() =>
    loadSavedState<ScramblerEventLog[]>(SCRAMBLER_LOGS_STORAGE_KEY, [])
  );
  const [testPhrase, setTestPhrase] = useState<string>(defaultTestText);
  const [busyAction, setBusyAction] = useState<'idle' | 'config' | 'execute'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [lastExecution, setLastExecution] = useState<{
    original: string;
    packet: ScramblerPacket;
    descrambledText: string;
    exactMatch: boolean;
    sessionKeyId?: string;
    cipherSuite?: string;
  } | null>(null);
  const [serverSchedule, setServerSchedule] = useState<ReturnType<typeof deriveScramblerSchedule> | null>(null);
  const [fccDomainFilter, setFccDomainFilter] = useState<'All' | FccStrategyDomain>('All');
  const [isPlayingBurst, setIsPlayingBurst] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    saveState(SCRAMBLER_CONFIG_STORAGE_KEY, config);
    onConfigChange?.(config);
    window.dispatchEvent(new CustomEvent(SCRAMBLER_UPDATED_EVENT, { detail: config }));
  }, [config, onConfigChange]);

  useEffect(() => {
    saveState(SCRAMBLER_LOGS_STORAGE_KEY, logs);
  }, [logs]);

  // Sync with server-authoritative scrambler state (evolved Full-Spectrum Max by default)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/voice-scrambler/status');
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.config) return;
        setConfig(normalizeScramblerConfig(data.config));
        if (data.schedule) setServerSchedule(data.schedule);
      } catch {
        // Keep local locked config if server status cannot be reached
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Append newly attached outgoing call packet from VoiceOverridePanel
  useEffect(() => {
    if (!latestCallPacket) return;
    const entry: ScramblerEventLog = {
      id: latestCallPacket.packetId,
      timestamp: new Date().toLocaleTimeString(),
      direction: latestCallPacket.direction,
      phoneLine: latestCallPacket.phoneLine,
      mode: latestCallPacket.mode,
      modeLabel: latestCallPacket.modeLabel,
      stageCount: latestCallPacket.stagesApplied?.length ?? 1,
      combinedStrategiesCount:
        latestCallPacket.combinedStrategiesCount ?? COMBINED_COMMS_STRATEGIES.length,
      epoch: latestCallPacket.epoch,
      locked: latestCallPacket.locked,
      merged: latestCallPacket.mergedWithCryptoStack,
      roundTripVerified: latestCallPacket.roundTripVerified,
      entropyBitsPerByte: latestCallPacket.entropyBitsPerByte,
      seedFingerprint: latestCallPacket.seedFingerprint,
      permutationDigest: latestCallPacket.permutationDigest,
      previewHex: latestCallPacket.scrambledPreviewHex,
      sampleLabel: `${latestCallPacket.direction === 'outgoing' ? 'Outgoing call' : 'Incoming call'} (${latestCallPacket.originalLengthBytes} B)`,
    };
    setLogs((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 20));
    setStatusNotice(
      `Merged ${latestCallPacket.modeLabel} (${entry.stageCount} stages · ${entry.combinedStrategiesCount} strategies · Epoch ${latestCallPacket.epoch}) onto ${latestCallPacket.phoneLine} ${latestCallPacket.direction} call.`
    );
  }, [latestCallPacket]);

  const activeSchedule = useMemo(() => {
    if (serverSchedule) return serverSchedule;
    return deriveScramblerSchedule(`${config.seedFingerprint}:E${config.epoch}`, {
      bandCount: config.bandCount,
      slotFrameSize: config.slotFrameSize,
      carrierFreqHz: config.carrierFreqHz,
      hopChannels: config.hopChannels,
    });
  }, [
    serverSchedule,
    config.seedFingerprint,
    config.epoch,
    config.bandCount,
    config.slotFrameSize,
    config.carrierFreqHz,
    config.hopChannels,
  ]);

  const activeModeMeta = getScramblerModeMeta(config.mode);
  const isMaxTier = config.mode === 'apex-full-spectrum-max';

  const updateServerConfig = async (payload: Record<string, unknown>, successText: string) => {
    setBusyAction('config');
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const res = await fetch('/api/voice-scrambler/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not update scrambler configuration.');
      }
      if (data.config) setConfig(normalizeScramblerConfig(data.config));
      if (data.schedule) setServerSchedule(data.schedule);
      setStatusNotice(successText);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to update scrambler settings.');
    } finally {
      setBusyAction('idle');
    }
  };

  const handleToggleLock = () => {
    const nextLocked = !config.locked;
    void updateServerConfig(
      { locked: nextLocked, attached: true, mergedWithCryptoStack: true },
      nextLocked
        ? `Scrambler locked onto outgoing calls from ${SCRAMBLER_FORTRESS_LINE}.`
        : 'Scrambler unlocked for technique adjustments (still attached to outgoing calls).'
    );
  };

  const handleSelectMode = (mode: ScramblerMode) => {
    if (config.locked || mode === config.mode) return;
    void updateServerConfig(
      { mode },
      `Switched scrambler technique to ${getScramblerModeMeta(mode).label}. Re-lock to freeze.`
    );
  };

  const handleRotateSeed = () => {
    void updateServerConfig(
      { rotateSeed: true },
      `Rotated scrambler seed to Epoch ${config.epoch + 1} while keeping lock on ${SCRAMBLER_FORTRESS_LINE}.`
    );
  };

  const handleEvolveToMax = () => {
    void updateServerConfig(
      { evolveMax: true },
      `Evolved to Full-Spectrum Max (8-Stage) with all ${COMBINED_COMMS_STRATEGIES.length} communication strategy groups and ${FCC_COMMS_STRATEGIES.length} FCC reference standards locked on ${SCRAMBLER_FORTRESS_LINE}.`
    );
  };

  const handleToggleFccLock = () => {
    const nextFccLock = !config.fccStrategiesLocked;
    void updateServerConfig(
      { fccStrategiesLocked: nextFccLock },
      nextFccLock
        ? `Locked all ${FCC_COMMS_STRATEGIES.length} FCC telecom & spectrum reference standards to ${SCRAMBLER_FORTRESS_LINE}.`
        : 'Unlocked FCC reference standards profile.'
    );
  };

  const filteredFccStrategies = useMemo(
    () => filterFccStrategies(FCC_COMMS_STRATEGIES, fccDomainFilter),
    [fccDomainFilter]
  );

  const handleExecuteTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);
    if (!testPhrase.trim()) {
      setErrorMsg('Enter a communication phrase before testing the scrambler.');
      return;
    }

    setBusyAction('execute');
    try {
      const res = await fetch('/api/voice-scrambler/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plaintext: testPhrase.trim(),
          direction: 'outgoing',
          phoneNumber: SCRAMBLER_FORTRESS_LINE,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.packet) {
        throw new Error(data?.error || 'Scrambler verification failed.');
      }

      const pkt = data.packet as ScramblerPacket;
      if (data.config) setConfig(normalizeScramblerConfig(data.config));
      setLastExecution({
        original: testPhrase.trim(),
        packet: pkt,
        descrambledText: data.descrambledText,
        exactMatch: Boolean(data.exactMatch),
        sessionKeyId: data.cryptoEnvelope?.sessionKeyId,
        cipherSuite: data.cryptoEnvelope?.cipherSuite,
      });

      const logEntry: ScramblerEventLog = {
        id: pkt.packetId,
        timestamp: new Date().toLocaleTimeString(),
        direction: 'self-test',
        phoneLine: pkt.phoneLine,
        mode: pkt.mode,
        modeLabel: pkt.modeLabel,
        stageCount: pkt.stagesApplied?.length ?? 1,
        combinedStrategiesCount:
          pkt.combinedStrategiesCount ?? COMBINED_COMMS_STRATEGIES.length,
        epoch: pkt.epoch,
        locked: pkt.locked,
        merged: pkt.mergedWithCryptoStack,
        roundTripVerified: Boolean(data.exactMatch),
        entropyBitsPerByte: pkt.entropyBitsPerByte,
        seedFingerprint: pkt.seedFingerprint,
        permutationDigest: pkt.permutationDigest,
        previewHex: pkt.scrambledPreviewHex,
        sampleLabel: testPhrase.trim().slice(0, 48),
        sessionKeyId: data.cryptoEnvelope?.sessionKeyId,
      };
      setLogs((prev) => [logEntry, ...prev].slice(0, 20));
      setStatusNotice(
        data.exactMatch
          ? `Round-trip verified (${pkt.modeLabel} · ${logEntry.stageCount} stages · ${logEntry.combinedStrategiesCount} strategies · E${pkt.epoch}) into ${data.cryptoEnvelope?.sessionKeyId}.`
          : 'Warning: descrambled output did not match original phrase.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to execute scrambler test.');
    } finally {
      setBusyAction('idle');
    }
  };

  const handlePlayScrambledBurst = () => {
    if (isPlayingBurst) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        setStatusNotice('Web Audio synthesis is unavailable in this browser.');
        return;
      }
      const ctx: AudioContext = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      setIsPlayingBurst(true);
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.connect(ctx.destination);

      const hops = activeSchedule.fhssHopSequence;
      const stepSec = 0.065;
      hops.forEach((channel, idx) => {
        const osc = ctx.createOscillator();
        const freq = 340 + channel * 210;
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * stepSec);
        osc.connect(gain);
        gain.gain.linearRampToValueAtTime(0.055, now + idx * stepSec + 0.012);
        gain.gain.linearRampToValueAtTime(0.001, now + (idx + 1) * stepSec);
        osc.start(now + idx * stepSec);
        osc.stop(now + (idx + 1) * stepSec + 0.01);
      });

      setTimeout(() => setIsPlayingBurst(false), Math.ceil(hops.length * stepSec * 1000) + 120);
    } catch {
      setIsPlayingBurst(false);
    }
  };

  return (
    <section
      aria-labelledby="scrambler-lock-heading"
      className="rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 space-y-6 font-sans"
    >
      {/* Header Row */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-mono text-slate-400">
            {SCRAMBLER_FORTRESS_LINE} ·{' '}
            <span className={config.locked ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {config.locked ? 'Attached · Merged · Locked' : 'Attached · Merged · Unlocked'}
            </span>{' '}
            · <span className="text-cyan-400 font-semibold tabular-nums">{activeModeMeta.stageCount}-Stage</span> ·{' '}
            <span className="text-slate-200 tabular-nums">{COMBINED_COMMS_STRATEGIES.length} Strategies</span> ·{' '}
            Epoch <span className="tabular-nums text-slate-200">{config.epoch}</span> ·{' '}
            <span className="text-slate-300">{config.seedFingerprint}</span>
          </div>
          <h4
            id="scrambler-lock-heading"
            className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5"
          >
            <Waves className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>Full-Spectrum Max Scrambler &amp; Unified Comms Stack</span>
          </h4>
          <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
            Combines {activeModeMeta.label} ({activeModeMeta.stageCount}{' '}
            {activeModeMeta.stageCount === 1 ? 'stage' : 'stages'}) with all{' '}
            {COMBINED_COMMS_STRATEGIES.length} communication strategies and security protocols on{' '}
            {SCRAMBLER_FORTRESS_LINE}. Browser apps cannot modify external cellular carrier baseband
            audio; this protects and verifies in-app call payloads, envelopes, and audio bursts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isMaxTier && (
            <button
              type="button"
              onClick={handleEvolveToMax}
              disabled={busyAction !== 'idle'}
              className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Evolve to Max</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRotateSeed}
            disabled={busyAction !== 'idle'}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'config' ? 'animate-spin' : ''}`} />
            <span>Rotate Seed</span>
          </button>
          <button
            type="button"
            onClick={handleToggleLock}
            disabled={busyAction !== 'idle'}
            aria-pressed={config.locked}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors ${
              config.locked
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            {config.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{config.locked ? 'Locked on Outgoing' : 'Lock Scrambler'}</span>
          </button>
        </div>
      </div>

      {/* Mode Selection Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">Scrambler Technique Mode</span>
          <span className="text-slate-500 font-mono">
            {config.locked ? 'Unlock to change mode' : 'Select mode, then lock'}
          </span>
        </div>
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
          role="group"
          aria-label="Scrambler technique modes"
        >
          {SCRAMBLER_MODES.map((mode) => {
            const isSelected = config.mode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={isSelected}
                disabled={config.locked || busyAction !== 'idle'}
                onClick={() => handleSelectMode(mode.id)}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-slate-900 border-cyan-500/70 text-white'
                    : config.locked
                    ? 'bg-slate-900/40 border-slate-800/80 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-600 text-slate-300 cursor-pointer'
                }`}
              >
                <div className="text-xs font-semibold flex items-center justify-between gap-1.5">
                  <span className="leading-snug">{mode.label}</span>
                  {isSelected && config.locked && (
                    <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                  )}
                </div>
                <div className="text-[10px] font-mono text-cyan-400/90 mt-0.5 tabular-nums">
                  {mode.stageCount} {mode.stageCount === 1 ? 'stage' : 'stages'}
                </div>
                <p className="text-[11px] text-slate-400 leading-snug mt-1 line-clamp-2">
                  {mode.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 8-Stage Pipeline Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">
            Active Full-Spectrum Pipeline{' '}
            <span className="text-slate-500 font-mono tabular-nums">
              ({activeModeMeta.stageCount}/{MAX_SCRAMBLER_STAGES.length})
            </span>
          </span>
          <span className="text-[11px] text-slate-400 font-mono tabular-nums">
            {config.bandCount} Bands · {config.slotFrameSize} Slots · {config.hopChannels} FHSS Ch · {config.feistelRounds}R Feistel
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {MAX_SCRAMBLER_STAGES.map((stage) => {
            const active =
              isMaxTier ||
              (config.mode === 'hybrid-locked' &&
                (stage.order === 1 || stage.order === 3 || stage.order === 8)) ||
              (config.mode === 'frequency-inversion' && stage.order === 1) ||
              (config.mode === 'time-slot-hop' && stage.order === 3) ||
              (config.mode === 'rolling-keystream' && stage.order === 8);
            return (
              <div
                key={stage.id}
                className={`p-2.5 rounded-lg border text-xs ${
                  active
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-slate-900/30 border-slate-800/60 text-slate-500'
                }`}
              >
                <div className="font-semibold flex items-center gap-2">
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-cyan-400' : 'text-slate-600'
                    }`}
                  >
                    {stage.order}
                  </span>
                  <span className="truncate">{stage.name}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 truncate">{stage.detail}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: 16-Band Spectrum + FHSS/Slot Map & Round-Trip Verifier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h5 className="text-xs font-semibold text-white">
                {config.bandCount}-Band Inversion &amp; {config.hopChannels}-Ch FHSS
              </h5>
              <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                300–{config.carrierFreqHz} Hz · Digest {activeSchedule.permutationDigest}
              </p>
            </div>
            <button
              type="button"
              onClick={handlePlayScrambledBurst}
              disabled={isPlayingBurst}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-cyan-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isPlayingBurst ? 'Playing...' : 'FHSS Burst'}</span>
            </button>
          </div>

          <svg
            viewBox="0 0 320 92"
            className="w-full h-24 rounded-lg bg-slate-950 border border-slate-800"
            role="img"
            aria-label={`${config.bandCount}-band frequency inversion mapping diagram`}
          >
            {activeSchedule.bandAllocations.map((band, idx) => {
              const step = 304 / Math.max(1, config.bandCount);
              const barW = Math.max(8, step - 4);
              const x = 8 + idx * step + 2;
              const barHeight = 16 + ((band.mappedBandIndex + 1) / config.bandCount) * 52;
              const y = 74 - barHeight;
              return (
                <g key={band.bandIndex}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barHeight}
                    rx={3}
                    fill={band.invertedPolarity ? '#06b6d4' : '#334155'}
                    fillOpacity={band.invertedPolarity ? 0.9 : 0.85}
                  />
                  {config.bandCount <= 16 && idx % 2 === 0 && (
                    <text
                      x={x + barW / 2}
                      y={86}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="8"
                      fontFamily="ui-monospace, monospace"
                    >
                      B{band.bandIndex}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div className="space-y-1">
            <div className="text-[11px] text-slate-400">FHSS Channel Hop Sequence (16 Hops)</div>
            <div className="grid grid-cols-8 gap-1 font-mono text-[10px] tabular-nums">
              {activeSchedule.fhssHopSequence.map((ch, pos) => (
                <div
                  key={pos}
                  className="text-center py-0.5 rounded bg-slate-950 border border-slate-800 text-cyan-300"
                  title={`Hop ${pos + 1} -> Channel ${ch}`}
                >
                  C{ch}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-slate-400">
              {config.slotFrameSize}-Slot Permutation Preview (First 16)
            </div>
            <div className="grid grid-cols-8 gap-1 font-mono text-[10px] tabular-nums">
              {activeSchedule.slotPermutation.slice(0, 16).map((slot, pos) => (
                <div
                  key={pos}
                  className="text-center py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300"
                  title={`Input slot ${pos} -> frame index ${slot}`}
                >
                  {slot}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Test Scramble & Descramble Round-Trip */}
        <div className="lg:col-span-7 rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3.5">
          <div className="space-y-0.5">
            <h5 className="text-xs font-semibold text-white">Test Scrambler &amp; Verify Descramble</h5>
            <p className="text-[11px] text-slate-400">
              Runs server HMAC-SHA512 seed derivation through all {activeModeMeta.stageCount}{' '}
              active stages, confirms lossless descrambling, and merges into the 512-568-4013 PQC
              crypto envelope.
            </p>
          </div>

          <form onSubmit={handleExecuteTest} className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="scrambler-test-input" className="sr-only">
              Communication phrase to scramble
            </label>
            <input
              id="scrambler-test-input"
              type="text"
              value={testPhrase}
              onChange={(e) => setTestPhrase(e.target.value)}
              placeholder="Enter message to scramble for 512-568-4013..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            />
            <button
              type="submit"
              disabled={busyAction !== 'idle'}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {busyAction === 'execute' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>{busyAction === 'execute' ? 'Verifying...' : 'Scramble & Verify'}</span>
            </button>
          </form>

          {statusNotice && (
            <div
              role="status"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="px-3 py-2 rounded-lg bg-slate-950 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {lastExecution ? (
            <div className="space-y-2.5 text-xs font-mono border-t border-slate-800 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>
                  {lastExecution.packet.modeLabel} · {lastExecution.packet.stagesApplied.length} stages ·{' '}
                  {lastExecution.packet.combinedStrategiesCount} strategies ·{' '}
                  <span className="tabular-nums">{lastExecution.packet.entropyBitsPerByte}</span> bits/B
                </span>
                <span
                  className={
                    lastExecution.exactMatch
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }
                >
                  {lastExecution.exactMatch ? 'Round-Trip Exact Match' : 'Mismatch'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1 min-w-0">
                  <div className="text-[10px] text-slate-500">Scrambled Frame (Hex)</div>
                  <div className="text-[11px] text-cyan-300 break-all line-clamp-2">
                    {lastExecution.packet.scrambledPreviewHex}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1 min-w-0">
                  <div className="text-[10px] text-slate-500">Descrambled Recovery</div>
                  <div className="text-[11px] text-emerald-300 break-words line-clamp-2">
                    {lastExecution.descrambledText}
                  </div>
                </div>
              </div>
              {lastExecution.sessionKeyId && (
                <div className="text-[10px] text-slate-400 truncate">
                  Merged Envelope: <span className="text-slate-200">{lastExecution.sessionKeyId}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 pt-1">
              Click <strong className="text-slate-300">Scramble &amp; Verify</strong> or place a call
              below to verify all {activeModeMeta.stageCount} stages and confirm lossless recovery.
            </div>
          )}
        </div>
      </div>

      {/* Unified Communication Strategies & Techniques Matrix bound to 512-568-4013 */}
      <div className="pt-4 border-t border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <h5 className="text-xs font-semibold text-white">
            Combined Communication Strategies &amp; Techniques ({COMBINED_COMMS_STRATEGIES.length})
          </h5>
          <span className="text-[11px] font-mono text-emerald-400">
            All Bound &amp; Locked to {SCRAMBLER_FORTRESS_LINE}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {COMBINED_COMMS_STRATEGIES.map((strat) => (
            <div
              key={strat.id}
              className="p-3 rounded-lg bg-slate-900/50 border border-slate-800 flex items-start justify-between gap-3 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="font-semibold text-slate-100 truncate">
                  {strat.name}
                  <span className="text-slate-500 font-normal mx-1.5">·</span>
                  <span className="text-[10px] font-mono text-cyan-400">{strat.layer}</span>
                </div>
                <div className="text-[11px] text-slate-400 leading-snug">{strat.technique}</div>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 shrink-0 pt-0.5">
                Locked
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* FCC Telecom & Spectrum Standards Profile bound to 512-568-4013 */}
      <div className="pt-4 border-t border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <h5 className="text-xs font-semibold text-white">
              FCC Telecom &amp; Spectrum Strategies ({FCC_COMMS_STRATEGIES.length})
            </h5>
            <p className="text-[11px] text-slate-400 max-w-2xl leading-relaxed">
              Reference Federal Communications Commission rules and telecom standards checklist
              attached to your {SCRAMBLER_FORTRESS_LINE} profile inside this app. This organizes
              compliance metadata and does not confer FCC licensing or regulatory authority.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleFccLock}
            disabled={busyAction !== 'idle'}
            aria-pressed={config.fccStrategiesLocked}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
              config.fccStrategiesLocked
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200'
            }`}
          >
            {config.fccStrategiesLocked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
            <span>
              {config.fccStrategiesLocked ? 'FCC Standards Locked' : 'Lock FCC Standards'}
            </span>
          </button>
        </div>

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter FCC strategies by domain"
        >
          {FCC_FILTER_DOMAINS.map((domain) => (
            <button
              key={domain}
              type="button"
              aria-pressed={fccDomainFilter === domain}
              onClick={() => setFccDomainFilter(domain)}
              className={`px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                fccDomainFilter === domain
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {domain}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {filteredFccStrategies.map((fcc) => (
            <div
              key={fcc.id}
              className="p-3 rounded-lg bg-slate-900/50 border border-slate-800 flex items-start justify-between gap-3 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="font-semibold text-slate-100 leading-snug">{fcc.name}</div>
                <div className="text-[10px] font-mono text-cyan-400">
                  {fcc.citation}
                  <span className="text-slate-600 mx-1.5">·</span>
                  <span className="text-slate-400">{fcc.domain}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug pt-0.5">{fcc.summary}</p>
              </div>
              <span
                className={`text-[10px] font-mono shrink-0 pt-0.5 ${
                  config.fccStrategiesLocked ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {config.fccStrategiesLocked ? 'Locked' : 'Unlocked'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* US & International Government Access-Only Policy */}
      <GovAccessPolicySection />

      {/* Recent Scrambled Events */}
      {logs.length > 0 && (
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-300">
            Recent Scrambled Transmissions{' '}
            <span className="text-slate-500 font-mono tabular-nums">({logs.length})</span>
          </div>
          <ul className="divide-y divide-slate-800 border-t border-slate-800 max-h-40 overflow-y-auto">
            {logs.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono"
              >
                <div className="min-w-0 truncate text-slate-200">
                  <span
                    className={
                      item.direction === 'outgoing' ? 'text-emerald-400' : 'text-cyan-400'
                    }
                  >
                    {item.direction === 'self-test'
                      ? 'Verified'
                      : item.direction === 'outgoing'
                      ? 'Outgoing'
                      : 'Incoming'}
                  </span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span>{item.modeLabel}</span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="text-slate-400">
                    E{item.epoch}
                    {item.stageCount ? ` · ${item.stageCount}st` : ''}
                    {item.combinedStrategiesCount ? ` · ${item.combinedStrategiesCount}str` : ''}
                  </span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="text-slate-300">{item.sampleLabel}</span>
                </div>
                <div className="text-slate-500 tabular-nums shrink-0">
                  {item.locked ? 'Locked' : 'Unlocked'} · {item.timestamp}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
