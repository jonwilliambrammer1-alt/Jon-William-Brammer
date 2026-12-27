import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Radio, RefreshCw, Send } from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  CHAIN_LINK_LOGS_STORAGE_KEY,
  CHAIN_LINK_STATE_STORAGE_KEY,
  CHAIN_LINK_UPDATED_EVENT,
  createInitialChainLinkSnapshot,
  type ChainLinkReinforcementLog,
  type MasterChainLinkSnapshot,
} from '../utils/chainLinkCore';
import {
  buildQuantumHandshakeViewModel,
  computeQuantumWaveSample,
  formatHandshakeSummaryLine,
} from '../utils/quantumVisualizer';

interface QuantumHandshakeVisualizerProps {
  isEnabled: boolean;
  isModalOpen: boolean;
}

const NODE_COLORS = ['#34d399', '#22d3ee', '#a5b4fc'] as const;

export const QuantumHandshakeVisualizer: React.FC<QuantumHandshakeVisualizerProps> = ({
  isEnabled,
  isModalOpen,
}) => {
  const [snapshot, setSnapshot] = useState<MasterChainLinkSnapshot>(() => {
    const saved = loadSavedState<MasterChainLinkSnapshot | null>(
      CHAIN_LINK_STATE_STORAGE_KEY,
      null
    );
    return saved && Array.isArray(saved.nodes) ? saved : createInitialChainLinkSnapshot();
  });
  const [loading, setLoading] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPulseLabel, setLastPulseLabel] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseBoostRef = useRef<number>(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const fetchHandshakeStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/chain-link/status?phoneLine=512-568-4013');
      const data = await res.json();
      if (!res.ok || !data?.snapshot) {
        throw new Error(data?.error || 'Unable to read 512-568-4013 carrier handshakes.');
      }
      if (!mountedRef.current) return;
      setSnapshot(data.snapshot as MasterChainLinkSnapshot);
      saveState(CHAIN_LINK_STATE_STORAGE_KEY, data.snapshot);
      if (Array.isArray(data.logs)) {
        saveState(CHAIN_LINK_LOGS_STORAGE_KEY, data.logs as ChainLinkReinforcementLog[]);
      }
    } catch (err: any) {
      if (!mountedRef.current) return;
      setErrorMsg(err?.message || 'Carrier handshake telemetry unavailable.');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isEnabled || !isModalOpen) return;
    fetchHandshakeStatus();

    const syncFromEvent = () => {
      const latest = loadSavedState<MasterChainLinkSnapshot | null>(
        CHAIN_LINK_STATE_STORAGE_KEY,
        null
      );
      if (latest && Array.isArray(latest.nodes)) {
        setSnapshot(latest);
      }
    };
    window.addEventListener(CHAIN_LINK_UPDATED_EVENT, syncFromEvent);
    const poll = window.setInterval(fetchHandshakeStatus, 10000);
    return () => {
      window.removeEventListener(CHAIN_LINK_UPDATED_EVENT, syncFromEvent);
      window.clearInterval(poll);
    };
  }, [isEnabled, isModalOpen, fetchHandshakeStatus]);

  const vm = useMemo(() => buildQuantumHandshakeViewModel(snapshot), [snapshot]);

  const handleSendHandshakePulse = async () => {
    if (pulsing) return;
    setPulsing(true);
    setErrorMsg(null);
    setLastPulseLabel(null);
    try {
      const res = await fetch('/api/chain-link/reinforce-pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetServerId: 'all-cricket-servers',
          phoneLine: '512-568-4013',
          directive:
            'SECURITY BADGE QUANTUM HANDSHAKE: Verify active ML-KEM-1024 + Signal X3DH carrier handshake across all 3 Cricket Wireless nodes for 512-568-4013.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.snapshot) {
        throw new Error(data?.error || 'Handshake pulse failed.');
      }
      if (!mountedRef.current) return;
      setSnapshot(data.snapshot as MasterChainLinkSnapshot);
      saveState(CHAIN_LINK_STATE_STORAGE_KEY, data.snapshot);
      if (Array.isArray(data.logs)) {
        saveState(CHAIN_LINK_LOGS_STORAGE_KEY, data.logs);
      }
      window.dispatchEvent(new CustomEvent(CHAIN_LINK_UPDATED_EVENT));
      pulseBoostRef.current = 1.0;
      setLastPulseLabel(
        `Handshake #${data.logEntry?.sequenceNumber ?? ''} verified · ${data.logEntry?.latencyMs ?? vm.avgRttMs} ms`
      );
    } catch (err: any) {
      if (!mountedRef.current) return;
      setErrorMsg(err?.message || 'Unable to send handshake pulse.');
    } finally {
      if (mountedRef.current) {
        setPulsing(false);
      }
    }
  };

  useEffect(() => {
    if (!isEnabled || !isModalOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.max(240, canvas.clientWidth || 560);
      const height = Math.max(110, canvas.clientHeight || 132);
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const timeSec = (nowMs - startMs) / 1000;
      if (pulseBoostRef.current > 0) {
        pulseBoostRef.current = Math.max(0, pulseBoostRef.current - 0.015);
      }
      const pulseBoost = pulseBoostRef.current;

      // Clear background
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, width, height);

      // Subtle reference grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 1; gx < 8; gx += 1) {
        const x = (width / 8) * gx;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const midY = height / 2;
      const samples = 110;
      const padX = 24;
      const usableW = Math.max(120, width - padX * 2);

      // Draw entangled quantum waveform for each Cricket carrier node
      vm.nodes.forEach((node, idx) => {
        const color =
          node.status === 'reinforced-online'
            ? NODE_COLORS[idx % NODE_COLORS.length]
            : node.status === 'standby'
            ? '#fbbf24'
            : '#f87171';
        const amplitude = (height * 0.28) * node.signalStrength;

        ctx.beginPath();
        for (let i = 0; i <= samples; i += 1) {
          const normX = i / samples;
          const x = padX + normX * usableW;
          const yOffset = computeQuantumWaveSample({
            normalizedX: normX,
            timeSec,
            phaseOffset: node.phaseOffset,
            amplitude,
            pulseBoost,
            reducedMotion,
          });
          if (i === 0) ctx.moveTo(x, midY + yOffset);
          else ctx.lineTo(x, midY + yOffset);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = node.status === 'reinforced-online' ? 2 : 1.25;
        ctx.globalAlpha = node.status === 'reinforced-online' ? 0.92 : 0.55;
        ctx.stroke();

        // Moving handshake packet dot along each active carrier wave
        if (node.status === 'reinforced-online') {
          const speed = 0.26 + idx * 0.05;
          const tPos = reducedMotion ? 0.28 + idx * 0.22 : (timeSec * speed + idx * 0.33) % 1;
          const dotX = padX + tPos * usableW;
          const dotY =
            midY +
            computeQuantumWaveSample({
              normalizedX: tPos,
              timeSec,
              phaseOffset: node.phaseOffset,
              amplitude,
              pulseBoost,
              reducedMotion,
            });
          ctx.globalAlpha = 1;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 3.5 + pulseBoost * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.globalAlpha = 1;

      // Left anchor node (512-568-4013) & Right carrier endpoint
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(padX, midY, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = vm.activeHandshakesCount > 0 ? '#22d3ee' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(width - padX, midY, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText('512-568-4013', padX, 16);
      const rightLabel = `CRICKET ${vm.activeHandshakesCount}/${vm.totalHandshakesCount}`;
      const labelW = ctx.measureText(rightLabel).width;
      ctx.fillText(rightLabel, width - padX - labelW, 16);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isEnabled, isModalOpen, vm, reducedMotion]);

  if (!isEnabled) {
    return (
      <div
        data-testid="quantum-visualizer-paused"
        className="rounded-xl bg-black/40 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-400 font-mono flex flex-wrap items-center justify-between gap-2"
      >
        <span>Visualizer paused · Toggle on to stream live 512-568-4013 carrier handshakes.</span>
        <span className="text-slate-500 tabular-nums">
          {vm.activeHandshakesCount}/{vm.totalHandshakesCount} Carriers Ready
        </span>
      </div>
    );
  }

  return (
    <div data-testid="quantum-visualizer-active" className="space-y-3">
      {/* Live Handshake Canvas */}
      <div className="rounded-xl border border-cyan-500/30 bg-slate-950 overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="quantum-handshake-canvas"
          aria-label={formatHandshakeSummaryLine(vm)}
          className="w-full h-[132px] block"
        />
        <div className="px-3.5 py-2 bg-slate-900/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-slate-300 tabular-nums">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-emerald-300 font-semibold whitespace-nowrap">
              {vm.lockStatus === 'locked-activated'
                ? 'LOCKED & ACTIVE'
                : vm.lockStatus === 'shutdown-locked'
                ? 'SHUTDOWN LOCKED'
                : 'STANDBY'}
            </span>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <span className="whitespace-nowrap">{vm.quantumKeyId}</span>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <span className="whitespace-nowrap">Epoch {vm.signalEpoch}</span>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <span className="whitespace-nowrap">VPN {vm.vpnExitCode}</span>
          </div>
          <span className="text-cyan-300 font-semibold whitespace-nowrap">Integrity {vm.securityScore}%</span>
        </div>
      </div>

      {/* 3 Active Cricket Carrier Handshake Nodes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {vm.nodes.map((node, idx) => {
          const isOnline = node.status === 'reinforced-online';
          const isShutdown = node.status === 'shutdown-locked';
          return (
            <div
              key={node.id}
              className="rounded-xl bg-black/45 border border-slate-800 px-3 py-2.5 space-y-1 text-[11px] font-mono"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-100 truncate">{node.shortLabel}</span>
                <span
                  className={`font-semibold uppercase shrink-0 ${
                    isOnline
                      ? idx === 0
                        ? 'text-emerald-400'
                        : idx === 1
                        ? 'text-cyan-400'
                        : 'text-indigo-300'
                      : isShutdown
                      ? 'text-rose-400'
                      : 'text-amber-300'
                  }`}
                >
                  {isOnline ? 'SYNCED' : isShutdown ? 'LOCKED' : 'WAIT'}
                </span>
              </div>
              <div className="text-slate-400 truncate" title={node.host}>
                {node.host}
              </div>
              <div className="text-slate-300 tabular-nums">
                {node.rttMs} ms · {node.packetsReinforced} pkts
              </div>
            </div>
          );
        })}
      </div>

      {/* Actions & Feedback */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
        <div className="min-w-0 text-[11px] font-mono text-slate-400 tabular-nums leading-relaxed">
          <div className="truncate">
            Chain Root: <span className="text-indigo-300">{vm.masterChainRootPrefix}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            HMAC: <span className="text-slate-300">{vm.hmacSha512Prefix.slice(0, 12)}</span>
          </div>
          <div className="text-slate-400">{vm.boundCredentialsCount} Certs/Training Bound</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchHandshakeStatus}
            disabled={loading}
            aria-label="Refresh carrier handshake telemetry"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleSendHandshakePulse}
            disabled={pulsing}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {pulsing ? <Activity className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{pulsing ? 'Pulsing...' : 'Send Handshake Pulse'}</span>
          </button>
        </div>
      </div>

      {lastPulseLabel && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/30 px-3 py-2 text-[11px] font-mono text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{lastPulseLabel}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg bg-rose-950/60 border border-rose-500/30 px-3 py-2 text-[11px] font-mono text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
