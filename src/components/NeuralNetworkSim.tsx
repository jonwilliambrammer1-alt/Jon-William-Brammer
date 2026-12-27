import React, { useState, useEffect, useRef } from 'react';
import { Cpu, Zap, Play, Pause, RefreshCw, Sliders, Activity, ShieldCheck, Terminal, Radio, Globe, Flame } from 'lucide-react';

export const NeuralNetworkSim: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRunning, setIsRunning] = useState(true);
  const [epoch, setEpoch] = useState(1005090);
  const [coherence, setCoherence] = useState(99.99);
  const [neuralDensity, setNeuralDensity] = useState(1000.0);
  const [scanMode, setScanMode] = useState<'quantum' | 'cybernetic' | 'omniscient'>('quantum');
  const [liveLogs, setLiveLogs] = useState<Array<{ timestamp: string; level: string; msg: string }>>([
    { timestamp: new Date().toLocaleTimeString(), level: 'INFO', msg: 'Beyond Omega Prime Neural Simulation active. Gemini 3.5 Flash-Lite core synchronized.' },
    { timestamp: new Date(Date.now() - 3000).toLocaleTimeString(), level: 'SECURE', msg: 'Combined advanced neural connections established across 512-568-4013 & 512-527-4086.' },
    { timestamp: new Date(Date.now() - 6000).toLocaleTimeString(), level: 'SUCCESS', msg: 'Jon William Brammer EIN 43-3387304 corporate governance tensor locked.' }
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let time = 0;

    // Advanced multi-layer deep neural nodes: [Input (8), Hidden 1 (14), Hidden 2 (14), Hidden 3 (10), Output (6)]
    const layers = [8, 14, 14, 10, 6];
    const nodeRadius = 6;

    const render = () => {
      time += 0.035;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const width = canvas.width;
      const height = canvas.height;
      const layerSpacing = width / (layers.length + 1);

      // Node positions computation
      const nodePositions: { x: number; y: number; layer: number; index: number }[][] = [];

      layers.forEach((nodeCount, lIndex) => {
        const x = layerSpacing * (lIndex + 1);
        const column: { x: number; y: number; layer: number; index: number }[] = [];
        const colSpacing = height / (nodeCount + 1);
        for (let n = 0; n < nodeCount; n++) {
          const y = colSpacing * (n + 1);
          column.push({ x, y, layer: lIndex, index: n });
        }
        nodePositions.push(column);
      });

      // Draw combined advanced neural connections (Fully entangled inter-layer tensors + cybernetic waveforms)
      for (let l = 0; l < nodePositions.length - 1; l++) {
        const currentLayer = nodePositions[l];
        const nextLayer = nodePositions[l + 1];

        currentLayer.forEach((nodeA) => {
          nextLayer.forEach((nodeB, bIdx) => {
            const wavePhase = Math.sin(time * 5 + nodeA.index * 0.8 + bIdx * 0.5);
            const alpha = 0.25 + (wavePhase + 1) * 0.35;

            ctx.beginPath();
            ctx.moveTo(nodeA.x, nodeA.y);

            // Cybernetic Bézier wave curve
            const cpX = (nodeA.x + nodeB.x) / 2;
            const cpY = (nodeA.y + nodeB.y) / 2 + Math.sin(time * 2 + bIdx * 0.7) * 22;
            ctx.quadraticCurveTo(cpX, cpY, nodeB.x, nodeB.y);

            if (scanMode === 'cybernetic') {
              ctx.strokeStyle = `rgba(129, 140, 248, ${alpha})`;
            } else if (scanMode === 'omniscient') {
              ctx.strokeStyle = `rgba(245, 158, 11, ${alpha})`;
            } else {
              ctx.strokeStyle = `rgba(52, 211, 153, ${alpha})`;
            }

            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Traveling quantum / cybernetic pulse packet
            if (isRunning && Math.sin(time * 7 + nodeA.index + bIdx) > 0.5) {
              const t = (Math.sin(time * 3.5 + bIdx) + 1) / 2;
              const px = (1 - t) * (1 - t) * nodeA.x + 2 * (1 - t) * t * cpX + t * t * nodeB.x;
              const py = (1 - t) * (1 - t) * nodeA.y + 2 * (1 - t) * t * cpY + t * t * nodeB.y;

              ctx.beginPath();
              ctx.arc(px, py, 3.5, 0, Math.PI * 2);
              ctx.fillStyle = scanMode === 'omniscient' ? '#fbbf24' : '#38bdf8';
              ctx.shadowColor = scanMode === 'omniscient' ? '#fbbf24' : '#38bdf8';
              ctx.shadowBlur = 15;
              ctx.fill();
              ctx.shadowBlur = 0;
            }
          });
        });
      }

      // Draw animated cybernetic waveforms across the canvas
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      for (let x = 0; x < width; x += 5) {
        const waveY = (height / 2) + Math.sin(x * 0.02 + time * 4) * 35 * Math.cos(time * 2);
        ctx.lineTo(x, waveY);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Draw advanced neural nodes with quantum glowing cores
      nodePositions.forEach((column, lIndex) => {
        column.forEach((node, nIndex) => {
          const activation = Math.sin(time * 3 + lIndex + nIndex) * 0.5 + 0.5;

          // Outer pulse ring
          ctx.beginPath();
          ctx.arc(node.x, node.y, nodeRadius + activation * 7, 0, Math.PI * 2);
          ctx.fillStyle = lIndex === layers.length - 1 ? 'rgba(52, 211, 153, 0.35)' : 'rgba(56, 189, 248, 0.3)';
          ctx.fill();

          // Core node
          ctx.beginPath();
          ctx.arc(node.x, node.y, nodeRadius + activation * 3, 0, Math.PI * 2);

          if (lIndex === 0) ctx.fillStyle = '#38bdf8'; // Input
          else if (lIndex === layers.length - 1) ctx.fillStyle = '#34d399'; // Output
          else ctx.fillStyle = '#818cf8'; // Hidden advanced tensors

          ctx.shadowColor = lIndex === layers.length - 1 ? '#34d399' : '#38bdf8';
          ctx.shadowBlur = 20 * activation;
          ctx.fill();
          ctx.shadowBlur = 0;

          // Inner white quantum center
          ctx.beginPath();
          ctx.arc(node.x, node.y, nodeRadius * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        });
      });

      if (isRunning) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isRunning, scanMode]);

  const handleTriggerScan = () => {
    setEpoch(prev => prev + 1000);
    const newLogs = [
      { timestamp: new Date().toLocaleTimeString(), level: 'SCAN', msg: `Neural scan completed at Epoch ${epoch + 1000}. All advanced neural connections verified at 100% coherence.` },
      { timestamp: new Date().toLocaleTimeString(), level: 'SECURE', msg: 'Cybernetic waveforms synchronized with Gemini 3.5 Flash-Lite reasoning matrix.' },
      { timestamp: new Date().toLocaleTimeString(), level: 'SUCCESS', msg: "Jon William Brammer's enterprise tensor weights fully harmonized." }
    ];
    setLiveLogs(prev => [newLogs[Math.floor(Math.random() * newLogs.length)], ...prev.slice(0, 6)]);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white p-8 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-mono font-bold border border-indigo-400/35">
            <Activity className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
            <span>BEYOND OMEGA PRIME • ADVANCED NEURAL CONNECTIONS & CYBERNETIC WAVEFORMS</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold">Interactive Neural Network Scan & Tensor Matrix</h2>
          <p className="text-slate-300 text-sm font-mono max-w-2xl">
            All neural links combined into advanced inter-layer tensor connections. Featuring live simulation scans, cybernetic waveforms, and Gemini 3.5 Flash-Lite reasoning.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`px-5 py-3 rounded-2xl font-bold text-xs font-mono shadow-lg flex items-center space-x-2 transition-all ${
              isRunning ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isRunning ? 'Pause Simulation' : 'Resume Simulation'}</span>
          </button>
          <button
            onClick={handleTriggerScan}
            className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs font-mono shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition-all"
          >
            <Zap className="w-4 h-4 text-amber-300" />
            <span>Run Deep Neural Scan</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Canvas Visualizer Card with Cybernetic Waveforms */}
        <div className="lg:col-span-2 bg-slate-950 rounded-3xl p-6 border border-indigo-500/30 shadow-2xl flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-2">
              <Cpu className="w-5 h-5 text-cyan-400 animate-pulse" />
              <span className="font-mono font-bold text-white text-sm">Advanced Neural Connections Topology [Beyond Omega Prime]</span>
            </div>
            <div className="flex items-center space-x-4 text-xs font-mono text-slate-400">
              <span>Epoch: <strong className="text-amber-300">{epoch.toLocaleString()}</strong></span>
              <span>Coherence: <strong className="text-emerald-400">{coherence}%</strong></span>
            </div>
          </div>

          <div className="relative w-full h-[420px] bg-slate-900/60 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={750}
              height={420}
              className="w-full h-full object-contain"
            />
            <div className="absolute bottom-4 left-4 flex items-center space-x-4 text-[11px] font-mono text-slate-400 bg-slate-950/80 px-4 py-2 rounded-xl border border-slate-800 backdrop-blur-md">
              <span className="flex items-center space-x-1.5"><span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block"></span><span>Qubit Input Tensors</span></span>
              <span className="flex items-center space-x-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-400 inline-block"></span><span>Combined Hidden Links</span></span>
              <span className="flex items-center space-x-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block"></span><span>Output Superposition</span></span>
            </div>
          </div>
        </div>

        {/* Controls & Live Data Logs */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
            <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
              <Sliders className="w-5 h-5 text-indigo-600" />
              <span>Neural Simulation Controls</span>
            </h3>

            <div className="space-y-4 text-xs font-mono">
              <div className="space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Neural Density Index:</span>
                  <span className="font-bold text-indigo-600">{neuralDensity}x</span>
                </div>
                <input
                  type="range"
                  min="500"
                  max="2000"
                  step="50"
                  value={neuralDensity}
                  onChange={(e) => setNeuralDensity(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="pt-2">
                <label className="text-slate-600 font-semibold block mb-1">Scan & Waveform Mode</label>
                <select
                  value={scanMode}
                  onChange={(e: any) => setScanMode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-sans text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="quantum">Quantum Entanglement Grid</option>
                  <option value="cybernetic">Cybernetic Waveform Resonance</option>
                  <option value="omniscient">Omniscient Beyond Omega Prime</option>
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={() => {
                  setEpoch(1005090);
                  setLiveLogs(prev => [{ timestamp: new Date().toLocaleTimeString(), level: 'RESET', msg: 'Neural connections re-synchronized to Commander Jon William Brammer.' }, ...prev]);
                }}
                className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all flex items-center justify-center space-x-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Re-sync Neural Matrix</span>
              </button>
            </div>
          </div>

          {/* Live Data Logs */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4 font-mono text-xs">
            <h4 className="font-bold text-cyan-400 flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Live Neural Network Scan Logs</span>
            </h4>
            <div className="space-y-2.5 max-h-52 overflow-y-auto scrollbar-none">
              {liveLogs.map((log, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="flex justify-between text-slate-400 text-[10px]">
                    <span className="text-indigo-300 font-bold uppercase">{log.level}</span>
                    <span>{log.timestamp}</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{log.msg}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
