import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Radio,
  RadioTower,
  RefreshCw,
  Send,
  ShieldCheck,
  Sliders,
  UploadCloud,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { loadSavedState, saveEntireBuildToVault, saveState } from '../utils/buildPersistence';
import {
  RF_BAND_PRESETS,
  RF_TRANSPONDER_FRAMES_STORAGE_KEY,
  RF_TRANSPONDER_STATE_STORAGE_KEY,
  RF_TRANSPONDER_UPDATED_EVENT,
  calculateLinkBudgetMetrics,
  createInitialRfTransponderConfig,
  encodeMorseCode,
  generateRfSpectrumBins,
  type RfBandPreset,
  type RfFramePacket,
  type RfLinkBudget,
  type RfModulation,
  type RfTransponderConfig,
} from '../utils/rfTransponder';
import {
  playRfModemBurst,
  setRfSquelchMonitor,
  shutdownRfAudioResources,
} from '../utils/rfAudioModem';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import { FORTRESS_PHONE_DISPLAY } from '../utils/voiceOverride';

export const RfTransponderHub: React.FC = () => {
  const [config, setConfig] = useState<RfTransponderConfig>(() => {
    const saved = loadSavedState<RfTransponderConfig | null>(
      RF_TRANSPONDER_STATE_STORAGE_KEY,
      null
    );
    return saved && saved.transponderId
      ? { ...createInitialRfTransponderConfig(), ...saved }
      : createInitialRfTransponderConfig();
  });

  const [frames, setFrames] = useState<RfFramePacket[]>(() => {
    const saved = loadSavedState<RfFramePacket[]>(RF_TRANSPONDER_FRAMES_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [linkBudget, setLinkBudget] = useState<RfLinkBudget>(() =>
    calculateLinkBudgetMetrics({
      frequencyMhz: config.frequencyMhz,
      txPowerWatts: config.txPowerWatts,
      rxGainDb: config.rxGainDb,
      distanceKm: config.distanceKm,
      bandwidthKhz: config.bandwidthKhz,
    })
  );

  const [streamConnected, setStreamConnected] = useState(false);
  const [audioBurstEnabled, setAudioBurstEnabled] = useState(true);
  const [squelchMonitorOn, setSquelchMonitorOn] = useState(false);
  const [frequencyDraft, setFrequencyDraft] = useState<string>(() =>
    config.frequencyMhz.toFixed(4)
  );
  const [targetCallsign, setTargetCallsign] = useState('APEX-RELAY-BASE');
  const [txPayload, setTxPayload] = useState(
    '512-568-4013 RF Carrier Active · Phone telemetry standing by for transponder interrogation.'
  );
  const [rxSourceCallsign, setRxSourceCallsign] = useState('BASE-DISPATCH-01');
  const [rxSquelchInput, setRxSquelchInput] = useState(config.squelchCode);
  const [rxIncomingMsg, setRxIncomingMsg] = useState(
    'Requesting RF transponder confirmation and channel telemetry from 512-568-4013.'
  );
  const [rxCustomReply, setRxCustomReply] = useState('');
  const [isUpdatingConfig, setIsUpdatingConfig] = useState(false);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [isReceivingPing, setIsReceivingPing] = useState(false);
  const [isSavingBuild, setIsSavingBuild] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [hoverProbe, setHoverProbe] = useState<{ freqMhz: number; dbm: number } | null>(null);

  // Refs for real-time canvas FFT & waterfall rendering without 60Hz React state updates
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const latestBinsRef = useRef<number[]>(
    generateRfSpectrumBins({
      noiseFloorDbm: linkBudget.noiseFloorDbm,
      rssiDbm: linkBudget.rssiDbm,
      bandwidthKhz: config.bandwidthKhz,
      activeBurst: config.transceiverOnline,
      phase: 0,
    })
  );
  const waterfallRef = useRef<number[][]>([]);
  const burstUntilMsRef = useRef<number>(0);
  const configRef = useRef(config);
  const budgetRef = useRef(linkBudget);

  useEffect(() => {
    configRef.current = config;
    saveState(RF_TRANSPONDER_STATE_STORAGE_KEY, config);
  }, [config]);

  useEffect(() => {
    budgetRef.current = linkBudget;
  }, [linkBudget]);

  useEffect(() => {
    saveState(RF_TRANSPONDER_FRAMES_STORAGE_KEY, frames);
  }, [frames]);

  // Initial sync from /api/rf/status
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/rf/status?phoneLine=${encodeURIComponent(FORTRESS_PHONE_DISPLAY)}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.config) return;
        const serverCfg = data.config as RfTransponderConfig;
        setConfig(serverCfg);
        setFrequencyDraft(serverCfg.frequencyMhz.toFixed(4));
        setRxSquelchInput(serverCfg.squelchCode);
        if (data.linkBudget) setLinkBudget(data.linkBudget as RfLinkBudget);
        if (Array.isArray(data.spectrumBins)) latestBinsRef.current = data.spectrumBins;
        if (Array.isArray(data.frames) && data.frames.length > 0) {
          setFrames((prev) => {
            const byId = new Map<string, RfFramePacket>();
            for (const f of data.frames as RfFramePacket[]) byId.set(f.id, f);
            for (const f of prev) {
              if (!byId.has(f.id)) byId.set(f.id, f);
            }
            return Array.from(byId.values())
              .sort((a, b) => b.sequenceNumber - a.sequenceNumber)
              .slice(0, 100);
          });
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to real-time SSE RF stream (/api/rf/stream)
  useEffect(() => {
    const es = new EventSource(
      `/api/rf/stream?phoneLine=${encodeURIComponent(FORTRESS_PHONE_DISPLAY)}`
    );

    const onOpen = () => setStreamConnected(true);
    const onError = () => setStreamConnected(false);

    const onTick = (evt: MessageEvent) => {
      try {
        const data = JSON.parse(evt.data);
        if (Array.isArray(data.spectrumBins)) {
          latestBinsRef.current = data.spectrumBins;
          waterfallRef.current = [data.spectrumBins, ...waterfallRef.current].slice(0, 48);
        }
        if (data.linkBudget) {
          setLinkBudget(data.linkBudget as RfLinkBudget);
        }
        if (data.config) {
          setConfig(data.config as RfTransponderConfig);
        }
      } catch {
        // Ignore malformed SSE ticks
      }
    };

    es.addEventListener('open', onOpen);
    es.addEventListener('error', onError);
    es.addEventListener('rf-tick', onTick);

    return () => {
      es.removeEventListener('open', onOpen);
      es.removeEventListener('error', onError);
      es.removeEventListener('rf-tick', onTick);
      es.close();
    };
  }, []);

  // Master Shutdown + cross-hub sync
  useEffect(() => {
    const handleMasterShutdown = () => {
      const fresh = createInitialRfTransponderConfig();
      setConfig(fresh);
      setFrames([]);
      setFrequencyDraft(fresh.frequencyMhz.toFixed(4));
      setRxSquelchInput(fresh.squelchCode);
      setSquelchMonitorOn(false);
      shutdownRfAudioResources();
      setStatusNotice('Master Shutdown executed: RF transceiver memory zeroized and frame ledger cleared.');
    };
    const handleUpdated = () => {
      const latestCfg = loadSavedState<RfTransponderConfig | null>(
        RF_TRANSPONDER_STATE_STORAGE_KEY,
        null
      );
      const latestFrames = loadSavedState<RfFramePacket[]>(
        RF_TRANSPONDER_FRAMES_STORAGE_KEY,
        []
      );
      if (latestCfg && latestCfg.transponderId) setConfig(latestCfg);
      if (Array.isArray(latestFrames)) setFrames(latestFrames);
    };

    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    window.addEventListener(RF_TRANSPONDER_UPDATED_EVENT, handleUpdated);
    return () => {
      window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
      window.removeEventListener(RF_TRANSPONDER_UPDATED_EVENT, handleUpdated);
    };
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      shutdownRfAudioResources();
    };
  }, []);

  // Sync optional live squelch audio monitor
  useEffect(() => {
    setRfSquelchMonitor(squelchMonitorOn && config.transceiverOnline);
  }, [squelchMonitorOn, config.transceiverOnline]);

  // Real-time Canvas FFT Spectrum + Waterfall Renderer (throttled cleanly to ~16fps for headless efficiency)
  useEffect(() => {
    const drawSpectrum = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = canvas.width;
      const height = canvas.height;
      const specHeight = Math.floor(height * 0.58);
      const waterfallTop = specHeight + 6;
      const waterfallHeight = height - waterfallTop - 16;

      const cfg = configRef.current;
      const budget = budgetRef.current;
      const now = Date.now();
      const burstActive = now < burstUntilMsRef.current;

      const bins = generateRfSpectrumBins({
        noiseFloorDbm: budget.noiseFloorDbm,
        rssiDbm: budget.rssiDbm,
        bandwidthKhz: cfg.bandwidthKhz,
        activeBurst: cfg.transceiverOnline && burstActive,
        phase: now / 400,
        binCount: 72,
      });
      latestBinsRef.current = bins;

      // Dark obsidian background
      ctx.fillStyle = '#07090E';
      ctx.fillRect(0, 0, width, height);

      // Subtle coordinate grid in spectrum half
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.75)';
      ctx.lineWidth = 1;
      for (let row = 1; row <= 4; row += 1) {
        const y = Math.round((specHeight / 5) * row) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      for (let col = 1; col < 6; col += 1) {
        const x = Math.round((width / 6) * col) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, specHeight);
        ctx.stroke();
      }

      // Draw spectrum curve (-130 dBm bottom to -20 dBm top)
      const mapDbmToY = (dbm: number) => {
        const clamped = Math.max(-130, Math.min(-20, dbm));
        const norm = (clamped - -130) / 110;
        return specHeight - norm * (specHeight - 16) - 6;
      };

      ctx.beginPath();
      bins.forEach((dbm, idx) => {
        const x = (idx / (bins.length - 1)) * width;
        const y = mapDbmToY(dbm);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = cfg.transceiverOnline ? (burstActive ? '#F59E0B' : '#06B6D4') : '#475569';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle phosphor fill under curve
      ctx.lineTo(width, specHeight);
      ctx.lineTo(0, specHeight);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, specHeight);
      grad.addColorStop(
        0,
        cfg.transceiverOnline
          ? burstActive
            ? 'rgba(245, 158, 11, 0.35)'
            : 'rgba(6, 182, 212, 0.30)'
          : 'rgba(71, 85, 105, 0.15)'
      );
      grad.addColorStop(1, 'rgba(6, 182, 212, 0.01)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Center frequency marker line
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, specHeight);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw waterfall spectrogram history below separator
      const rows = waterfallRef.current.length > 0 ? waterfallRef.current : [bins];
      const rowHeight = Math.max(2, waterfallHeight / Math.max(rows.length, 24));
      const cellWidth = width / bins.length;
      rows.slice(0, 32).forEach((rowBins, rIdx) => {
        const y = waterfallTop + rIdx * rowHeight;
        if (y + rowHeight > waterfallTop + waterfallHeight) return;
        rowBins.forEach((dbm, cIdx) => {
          const intensity = Math.max(0, Math.min(1, (dbm - -120) / 85));
          if (intensity > 0.72) {
            ctx.fillStyle = `rgba(245, 158, 11, ${0.45 + intensity * 0.5})`;
          } else if (intensity > 0.35) {
            ctx.fillStyle = `rgba(6, 182, 212, ${0.22 + intensity * 0.65})`;
          } else {
            ctx.fillStyle = `rgba(15, 23, 42, ${0.5 + intensity * 0.4})`;
          }
          ctx.fillRect(cIdx * cellWidth, y, Math.ceil(cellWidth), Math.ceil(rowHeight));
        });
      });

      // Bottom frequency axis legend
      ctx.fillStyle = '#94A3B8';
      ctx.font = '11px monospace';
      const spanMhz = Math.max(0.05, (cfg.bandwidthKhz * 4) / 1000);
      const lowFreq = (cfg.frequencyMhz - spanMhz / 2).toFixed(3);
      const midFreq = cfg.frequencyMhz.toFixed(3);
      const highFreq = (cfg.frequencyMhz + spanMhz / 2).toFixed(3);
      ctx.fillText(`${lowFreq} MHz`, 8, height - 3);
      ctx.fillText(`${midFreq} MHz (CENTER)`, width / 2 - 64, height - 3);
      ctx.fillText(`${highFreq} MHz`, width - 86, height - 3);
    };

    drawSpectrum();
    const timer = window.setInterval(() => {
      waterfallRef.current = [latestBinsRef.current, ...waterfallRef.current].slice(0, 32);
      drawSpectrum();
    }, 120);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const applyServerConfigUpdate = useCallback(
    async (patch: Partial<RfTransponderConfig>, successLabel?: string) => {
      setIsUpdatingConfig(true);
      setErrorNotice(null);
      try {
        const res = await fetch('/api/rf/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneLine: FORTRESS_PHONE_DISPLAY,
            ...patch,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.config) {
          throw new Error(data?.error || 'Failed to update RF transponder configuration.');
        }
        const nextCfg = data.config as RfTransponderConfig;
        setConfig(nextCfg);
        saveState(RF_TRANSPONDER_STATE_STORAGE_KEY, nextCfg);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(RF_TRANSPONDER_UPDATED_EVENT));
        }
        setFrequencyDraft(nextCfg.frequencyMhz.toFixed(4));
        if (data.linkBudget) setLinkBudget(data.linkBudget as RfLinkBudget);
        if (successLabel) setStatusNotice(successLabel);
      } catch (err: any) {
        setErrorNotice(err?.message || 'Unable to apply RF configuration.');
      } finally {
        setIsUpdatingConfig(false);
      }
    },
    []
  );

  const handleSelectPreset = (preset: RfBandPreset) => {
    setRxSquelchInput(preset.squelchCode);
    void applyServerConfigUpdate(
      {
        activeBandId: preset.id,
        frequencyMhz: preset.frequencyMhz,
        bandwidthKhz: preset.bandwidthKhz,
        modulation: preset.modulation,
        squelchCode: preset.squelchCode,
        txPowerWatts: preset.defaultPowerWatts,
      },
      `Tuned ${FORTRESS_PHONE_DISPLAY} RF transceiver to ${preset.name} (${preset.shortLabel}).`
    );
  };

  const handleApplyFrequency = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(frequencyDraft);
    if (!Number.isFinite(parsed) || parsed < 0.5 || parsed > 6000) {
      setErrorNotice('Frequency must be between 0.5 MHz and 6000 MHz.');
      return;
    }
    void applyServerConfigUpdate(
      { frequencyMhz: parsed },
      `Center frequency locked at ${parsed.toFixed(4)} MHz on ${FORTRESS_PHONE_DISPLAY}.`
    );
  };

  const handleTransmitFrame = async (customMessage?: string) => {
    if (isTransmitting) return;
    const msg = (customMessage ?? txPayload).trim();
    if (!msg) {
      setErrorNotice('Enter an RF message payload before transmitting.');
      return;
    }
    setIsTransmitting(true);
    setErrorNotice(null);
    burstUntilMsRef.current = Date.now() + 1400;

    try {
      const res = await fetch('/api/rf/transmit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLine: FORTRESS_PHONE_DISPLAY,
          payload: msg,
          targetCallsign,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.frame) {
        throw new Error(data?.error || 'Failed to transmit RF signal.');
      }

      const txFrame = data.frame as RfFramePacket;
      setConfig(data.config as RfTransponderConfig);
      if (data.linkBudget) setLinkBudget(data.linkBudget as RfLinkBudget);
      setFrames((prev) => [txFrame, ...prev.filter((f) => f.id !== txFrame.id)].slice(0, 100));
      setStatusNotice(
        `Transmitted RF frame ${txFrame.id} on ${txFrame.frequencyMhz.toFixed(4)} MHz (${txFrame.modulation} · CRC16 ${txFrame.crc16Hex}).`
      );

      if (audioBurstEnabled) {
        playRfModemBurst({
          phoneLine: FORTRESS_PHONE_DISPLAY,
          modulation: txFrame.modulation,
          direction: 'TX',
          markHz: txFrame.afskMarkHz,
          spaceHz: txFrame.afskSpaceHz,
        });
      }
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to transmit RF packet.');
    } finally {
      setIsTransmitting(false);
    }
  };

  const handleReceivePing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReceivingPing) return;
    if (!rxIncomingMsg.trim()) {
      setErrorNotice('Enter an incoming RF signal message to interrogate the transponder.');
      return;
    }
    setIsReceivingPing(true);
    setErrorNotice(null);
    burstUntilMsRef.current = Date.now() + 1800;

    try {
      const res = await fetch('/api/rf/receive-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneLine: FORTRESS_PHONE_DISPLAY,
          sourceCallsign: rxSourceCallsign,
          incomingSquelch: rxSquelchInput,
          incomingMessage: rxIncomingMsg,
          replyText: rxCustomReply.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.rxFrame) {
        throw new Error(data?.error || 'Failed to process incoming RF signal.');
      }

      const rxFrame = data.rxFrame as RfFramePacket;
      const replyFrame = (data.replyFrame as RfFramePacket | null) || null;
      setConfig(data.config as RfTransponderConfig);
      if (data.linkBudget) setLinkBudget(data.linkBudget as RfLinkBudget);

      setFrames((prev) => {
        const additions = replyFrame ? [replyFrame, rxFrame] : [rxFrame];
        const ids = new Set(additions.map((a) => a.id));
        return [...additions, ...prev.filter((f) => !ids.has(f.id))].slice(0, 100);
      });

      if (replyFrame) {
        setStatusNotice(
          `Receiver captured ${rxFrame.id} from ${rxFrame.sourceCallsign} — Phone Transponder auto-replied in RF (${replyFrame.id} · ${replyFrame.frequencyMhz.toFixed(4)} MHz).`
        );
        if (audioBurstEnabled) {
          playRfModemBurst({
            phoneLine: FORTRESS_PHONE_DISPLAY,
            modulation: replyFrame.modulation,
            direction: 'TRANSPONDER_REPLY',
            markHz: replyFrame.afskMarkHz,
            spaceHz: replyFrame.afskSpaceHz,
          });
        }
      } else {
        setStatusNotice(
          `Receiver captured ${rxFrame.id}. Auto-reply skipped: ${data.transponderDecision?.reason || 'Monitor only.'}`
        );
        if (audioBurstEnabled) {
          playRfModemBurst({
            phoneLine: FORTRESS_PHONE_DISPLAY,
            modulation: rxFrame.modulation,
            direction: 'RX',
            markHz: rxFrame.afskMarkHz,
            spaceHz: rxFrame.afskSpaceHz,
          });
        }
      }
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to process incoming RF ping.');
    } finally {
      setIsReceivingPing(false);
    }
  };

  const handleSaveBuild = async () => {
    if (isSavingBuild) return;
    setIsSavingBuild(true);
    try {
      const receipt = await saveEntireBuildToVault();
      setStatusNotice(`Saved RF transponder state & encrypted vault (${receipt.sha256.slice(0, 12)}).`);
    } catch (err: any) {
      setErrorNotice(err?.message || 'Unable to save build.');
    } finally {
      setIsSavingBuild(false);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const spanMhz = Math.max(0.05, (config.bandwidthKhz * 4) / 1000);
    const freqMhz = config.frequencyMhz - spanMhz / 2 + xRatio * spanMhz;
    const bins = latestBinsRef.current;
    const binIdx = Math.min(bins.length - 1, Math.max(0, Math.round(xRatio * (bins.length - 1))));
    setHoverProbe({ freqMhz, dbm: bins[binIdx] ?? linkBudget.noiseFloorDbm });
  };

  const morsePreview = useMemo(() => encodeMorseCode(config.phoneLine.replace(/-/g, '')), [config.phoneLine]);

  const qualityToneClass =
    linkBudget.quality === 'STRONG'
      ? 'text-emerald-400'
      : linkBudget.quality === 'NOMINAL'
      ? 'text-cyan-400'
      : linkBudget.quality === 'MARGINAL'
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div className="bg-[#07090E] border border-slate-800 rounded-2xl text-slate-100 overflow-hidden shadow-xl">
      {/* Top Telemetry Ribbon */}
      <div className="px-5 py-3 bg-[#0B0E17] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              streamConnected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            <span aria-hidden="true">{streamConnected ? '●' : '○'}</span>
            <span>{streamConnected ? 'RF STREAM LIVE' : 'SYNCING'}</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-cyan-300 font-semibold">
            {config.frequencyMhz.toFixed(4)} MHz
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-300">{config.modulation}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-300">Callsign {config.callsign}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className={qualityToneClass}>LINK {linkBudget.quality}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleTransmitFrame(`RF Callsign Beacon from ${config.phoneLine} (${config.callsign})`)}
            disabled={isTransmitting || !config.transceiverOnline}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
          >
            <RadioTower className="w-3.5 h-3.5" />
            <span>Transmit RF Beacon</span>
          </button>
          <button
            type="button"
            onClick={handleSaveBuild}
            disabled={isSavingBuild}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isSavingBuild ? 'Saving...' : 'Save Build'}</span>
          </button>
        </div>
      </div>

      {/* Main Header & Status Notices */}
      <div className="px-5 pt-5 pb-3 border-b border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span>Line {config.phoneLine}</span>
            <span aria-hidden="true">·</span>
            <span>Transponder ID {config.transponderId}</span>
            <span aria-hidden="true">·</span>
            <span>CTCSS {config.squelchCode}</span>
            <span aria-hidden="true">·</span>
            <span>EIN 43-3387304</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-1">
            512-568-4013 Real-Time RF Radio Signal Transponder &amp; RX/TX Transceiver
          </h2>
        </div>
        <div className="text-xs font-mono text-slate-400 shrink-0">
          Morse ID: <span className="text-amber-300">{morsePreview}</span>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="mx-5 mt-4 px-4 py-2.5 rounded-lg bg-slate-900 border border-cyan-500/40 text-xs font-mono text-cyan-300"
        >
          {statusNotice}
        </div>
      )}
      {errorNotice && (
        <div
          role="alert"
          className="mx-5 mt-4 px-4 py-2.5 rounded-lg bg-rose-950/50 border border-rose-500/50 text-xs font-mono text-rose-300"
        >
          {errorNotice}
        </div>
      )}

      {/* Asymmetric Split Instrument Console */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Control & Parameter Column */}
        <div className="lg:col-span-4 space-y-4">
          {/* Operational Hardware Toggles */}
          <div className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Transponder Controls</span>
              </h3>
              <span className="text-xs font-mono text-slate-400">
                {isUpdatingConfig ? 'Tuning...' : 'Calibrated'}
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium text-slate-200">RF Transceiver Power</div>
                  <div className="text-slate-400">Enables 512-568-4013 carrier RX &amp; TX.</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.transceiverOnline}
                  aria-label="Toggle RF Transceiver Power"
                  onClick={() =>
                    applyServerConfigUpdate(
                      { transceiverOnline: !config.transceiverOnline },
                      `RF transceiver switched ${!config.transceiverOnline ? 'online' : 'offline'}.`
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold border cursor-pointer shrink-0 ${
                    config.transceiverOnline
                      ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {config.transceiverOnline ? 'Online' : 'Offline'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium text-slate-200">Transponder Armed Lock</div>
                  <div className="text-slate-400">Accepts matched-squelch RF interrogations.</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.transponderArmed}
                  aria-label="Toggle Transponder Armed Lock"
                  onClick={() =>
                    applyServerConfigUpdate(
                      { transponderArmed: !config.transponderArmed },
                      `RF transponder ${!config.transponderArmed ? 'armed' : 'disarmed'}.`
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold border cursor-pointer shrink-0 ${
                    config.transponderArmed
                      ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {config.transponderArmed ? 'Armed' : 'Standby'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium text-slate-200">Auto-Respond in RF</div>
                  <div className="text-slate-400">Phone transmits RF reply on ping capture.</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.autoRespondEnabled}
                  aria-label="Toggle Auto-Respond in RF"
                  onClick={() =>
                    applyServerConfigUpdate(
                      { autoRespondEnabled: !config.autoRespondEnabled },
                      `Automatic RF responder ${!config.autoRespondEnabled ? 'enabled' : 'paused'}.`
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold border cursor-pointer shrink-0 ${
                    config.autoRespondEnabled
                      ? 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {config.autoRespondEnabled ? 'Auto RF' : 'RX Only'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-slate-800/80">
                <div className="font-medium text-slate-200">AFSK/DTMF Audio Burst</div>
                <button
                  type="button"
                  onClick={() => setAudioBurstEnabled((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer flex items-center gap-1.5"
                >
                  {audioBurstEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>{audioBurstEnabled ? 'Audio On' : 'Muted'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="font-medium text-slate-200">Live Squelch Carrier</div>
                <button
                  type="button"
                  onClick={() => setSquelchMonitorOn((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-mono cursor-pointer ${
                    squelchMonitorOn
                      ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {squelchMonitorOn ? 'Monitor Live' : 'Silent'}
                </button>
              </div>
            </div>
          </div>

          {/* Band Presets */}
          <div className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Band Presets
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {RF_BAND_PRESETS.map((preset) => {
                const active = config.activeBandId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-mono font-semibold tabular-nums">{preset.shortLabel}</div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{preset.modulation}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fine RF Tuning Parameters */}
          <form
            onSubmit={handleApplyFrequency}
            className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 space-y-3"
          >
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Frequency &amp; Carrier Calibration
            </h3>

            <div>
              <label
                htmlFor="rf-freq-input"
                className="block text-xs font-mono text-slate-300 mb-1"
              >
                Center Frequency (MHz)
              </label>
              <div className="flex gap-2">
                <input
                  id="rf-freq-input"
                  type="number"
                  step="0.0001"
                  min="0.5"
                  max="6000"
                  value={frequencyDraft}
                  onChange={(e) => setFrequencyDraft(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono tabular-nums text-cyan-300 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Tune
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="rf-modulation-select"
                  className="block text-xs font-mono text-slate-300 mb-1"
                >
                  Modulation
                </label>
                <select
                  id="rf-modulation-select"
                  value={config.modulation}
                  onChange={(e) =>
                    applyServerConfigUpdate({
                      modulation: e.target.value as RfModulation,
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                >
                  <option value="OFDM-5G">OFDM-5G</option>
                  <option value="AFSK-1200">AFSK-1200</option>
                  <option value="FM">FM Narrowband</option>
                  <option value="FSK-Encrypted">FSK-Encrypted</option>
                  <option value="LSB-SSB">LSB / SSB</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="rf-squelch-input"
                  className="block text-xs font-mono text-slate-300 mb-1"
                >
                  CTCSS Squelch
                </label>
                <input
                  id="rf-squelch-input"
                  type="text"
                  value={config.squelchCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setConfig((prev) => ({ ...prev, squelchCode: val }));
                  }}
                  onBlur={() => applyServerConfigUpdate({ squelchCode: config.squelchCode })}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>TX Power</span>
                  <span className="text-amber-300 tabular-nums">{config.txPowerWatts} W</span>
                </div>
                <input
                  aria-label="RF Transmit Power Watts"
                  type="range"
                  min="0.5"
                  max="50"
                  step="0.5"
                  value={config.txPowerWatts}
                  onChange={(e) => {
                    const watts = Number(e.target.value);
                    setConfig((prev) => ({ ...prev, txPowerWatts: watts }));
                  }}
                  onMouseUp={() => applyServerConfigUpdate({ txPowerWatts: config.txPowerWatts })}
                  onTouchEnd={() => applyServerConfigUpdate({ txPowerWatts: config.txPowerWatts })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>RX Gain</span>
                  <span className="text-cyan-300 tabular-nums">+{config.rxGainDb} dB</span>
                </div>
                <input
                  aria-label="RF Receiver Gain Decibels"
                  type="range"
                  min="0"
                  max="48"
                  step="2"
                  value={config.rxGainDb}
                  onChange={(e) => {
                    const gain = Number(e.target.value);
                    setConfig((prev) => ({ ...prev, rxGainDb: gain }));
                  }}
                  onMouseUp={() => applyServerConfigUpdate({ rxGainDb: config.rxGainDb })}
                  onTouchEnd={() => applyServerConfigUpdate({ rxGainDb: config.rxGainDb })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>
            </div>
          </form>
        </div>

        {/* Main Viewport Stage & RX/TX Transponder Deck */}
        <div className="lg:col-span-8 space-y-4">
          {/* Live FFT Spectrum & Waterfall Canvas */}
          <div className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                <Waves className="w-4 h-4 text-cyan-400" />
                <span>Real-Time FFT Spectrum &amp; Rolling Waterfall</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400">
                {hoverProbe
                  ? `Probe: ${hoverProbe.freqMhz.toFixed(4)} MHz · ${hoverProbe.dbm.toFixed(1)} dBm`
                  : `Span: ${((config.bandwidthKhz * 4) / 1000).toFixed(3)} MHz · BW ${config.bandwidthKhz} kHz`}
              </div>
            </div>

            <div className="rounded-lg overflow-hidden border border-slate-800 bg-[#07090E]">
              <canvas
                ref={canvasRef}
                width={760}
                height={250}
                data-testid="rf-spectrum-canvas"
                onMouseMove={handleCanvasMouseMove}
                onMouseLeave={() => setHoverProbe(null)}
                className="w-full h-[220px] sm:h-[250px] block cursor-crosshair"
              />
            </div>

            {/* Link Budget Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  RX Signal RSSI
                </div>
                <div className="mt-1 flex items-baseline">
                  <span className="text-xl font-bold font-mono tabular-nums text-cyan-300">
                    {linkBudget.rssiDbm.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-slate-400 ml-1">dBm</span>
                </div>
              </div>

              <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Signal-to-Noise
                </div>
                <div className="mt-1 flex items-baseline">
                  <span className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                    {linkBudget.snrDb.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-slate-400 ml-1">dB</span>
                </div>
              </div>

              <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Path Loss (FSPL)
                </div>
                <div className="mt-1 flex items-baseline">
                  <span className="text-xl font-bold font-mono tabular-nums text-slate-200">
                    {linkBudget.fsplDb.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-slate-400 ml-1">dB</span>
                </div>
              </div>

              <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  RF Replies Sent
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl font-bold font-mono tabular-nums text-amber-300">
                      {config.transponderReplyCount}
                    </span>
                    <span className="text-xs font-mono text-slate-400 ml-1.5">
                      / {config.txCount} TX
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Transmitter & Receiver Interrogation Deck */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Transmitter Panel */}
            <div className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-cyan-400" />
                  <span>RF Transmitter (TX · 512-568-4013)</span>
                </h3>
                <span className="text-xs font-mono text-cyan-300 tabular-nums">
                  {config.txPowerWatts} W
                </span>
              </div>

              <div>
                <label
                  htmlFor="rf-tx-target"
                  className="block text-xs font-mono text-slate-400 mb-1"
                >
                  Target Station Callsign
                </label>
                <input
                  id="rf-tx-target"
                  type="text"
                  value={targetCallsign}
                  onChange={(e) => setTargetCallsign(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label
                  htmlFor="rf-tx-payload"
                  className="block text-xs font-mono text-slate-400 mb-1"
                >
                  Radio Frequency Payload
                </label>
                <textarea
                  id="rf-tx-payload"
                  rows={3}
                  value={txPayload}
                  onChange={(e) => setTxPayload(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              <button
                type="button"
                onClick={() => handleTransmitFrame()}
                disabled={isTransmitting || !config.transceiverOnline}
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer flex items-center justify-center gap-2 transition-colors"
              >
                {isTransmitting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RadioTower className="w-3.5 h-3.5" />
                )}
                <span>{isTransmitting ? 'Modulating RF Frame...' : 'Transmit RF Signal'}</span>
              </button>
            </div>

            {/* Receiver & Phone Auto-Transponder Panel */}
            <form
              onSubmit={handleReceivePing}
              className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Radio className="w-4 h-4 text-amber-400" />
                  <span>Receiver &amp; Phone RF Transponder</span>
                </h3>
                <span className="text-xs font-mono text-amber-300">
                  {config.autoRespondEnabled ? 'AUTO REPLY' : 'MONITOR'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="rf-rx-source"
                    className="block text-xs font-mono text-slate-400 mb-1"
                  >
                    Incoming Caller ID
                  </label>
                  <input
                    id="rf-rx-source"
                    type="text"
                    value={rxSourceCallsign}
                    onChange={(e) => setRxSourceCallsign(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="rf-rx-squelch"
                    className="block text-xs font-mono text-slate-400 mb-1"
                  >
                    Incoming Squelch
                  </label>
                  <input
                    id="rf-rx-squelch"
                    type="text"
                    value={rxSquelchInput}
                    onChange={(e) => setRxSquelchInput(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="rf-rx-message"
                  className="block text-xs font-mono text-slate-400 mb-1"
                >
                  Incoming RF Interrogation Signal
                </label>
                <input
                  id="rf-rx-message"
                  type="text"
                  value={rxIncomingMsg}
                  onChange={(e) => setRxIncomingMsg(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label
                  htmlFor="rf-rx-reply"
                  className="block text-xs font-mono text-slate-400 mb-1"
                >
                  Phone RF Auto-Response Text (Optional Override)
                </label>
                <input
                  id="rf-rx-reply"
                  type="text"
                  value={rxCustomReply}
                  onChange={(e) => setRxCustomReply(e.target.value)}
                  placeholder={`Default: RF ACK from 512-568-4013 on ${config.frequencyMhz.toFixed(3)} MHz`}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={isReceivingPing}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer flex items-center justify-center gap-2 transition-colors"
              >
                {isReceivingPing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Activity className="w-3.5 h-3.5" />
                )}
                <span>
                  {isReceivingPing
                    ? 'Processing RF Interrogation...'
                    : 'Receive RF Ping & Auto-Respond'}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Time-Series / RX-TX RF Packet Ledger */}
      <div className="px-5 pb-5">
        <div className="bg-[#0B0E17] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>RF Transponder Packet &amp; Telemetry Ledger</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {frames.length} sealed frames
            </span>
          </div>

          {frames.length === 0 ? (
            <div className="p-6 text-center text-xs font-mono text-slate-400">
              No RF packets logged yet in this session. Transmit a carrier frame or trigger an incoming RF interrogation ping to test live 512-568-4013 RF auto-response.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-900/80 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Frame ID</th>
                    <th className="py-2.5 px-3">Dir</th>
                    <th className="py-2.5 px-3">Freq / Mod</th>
                    <th className="py-2.5 px-3">Route</th>
                    <th className="py-2.5 px-3">CRC16 · AFSK</th>
                    <th className="py-2.5 px-3">Payload</th>
                    <th className="py-2.5 px-3 text-right">Modem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {frames.slice(0, 25).map((frame) => (
                    <tr key={frame.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 px-3 text-slate-200 whitespace-nowrap">
                        <div>{frame.id}</div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(frame.timestamp).toLocaleTimeString()}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            frame.direction === 'TRANSPONDER_REPLY'
                              ? 'text-amber-300'
                              : frame.direction === 'TX'
                              ? 'text-cyan-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {frame.direction === 'TRANSPONDER_REPLY'
                            ? 'RF REPLY'
                            : frame.direction}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                        <div>{frame.frequencyMhz.toFixed(4)} MHz</div>
                        <div className="text-[11px] text-slate-400">
                          {frame.modulation} · {frame.snrDb.toFixed(1)} dB
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                        {frame.sourceCallsign} → {frame.targetCallsign}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                        <div>CRC {frame.crc16Hex}</div>
                        <div className="text-[11px] text-slate-500">
                          {frame.afskMarkHz}/{frame.afskSpaceHz} Hz
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-200 max-w-xs truncate">
                        {frame.payload}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            playRfModemBurst({
                              phoneLine: frame.phoneLine,
                              modulation: frame.modulation,
                              direction: frame.direction,
                              markHz: frame.afskMarkHz,
                              spaceHz: frame.afskSpaceHz,
                            })
                          }
                          aria-label={`Play RF burst for ${frame.id}`}
                          className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-cyan-300 cursor-pointer"
                        >
                          Burst
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
