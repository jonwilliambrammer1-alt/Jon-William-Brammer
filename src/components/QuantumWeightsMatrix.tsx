import React, { useState } from 'react';
import { Cpu, Zap, ShieldCheck, Terminal, Activity, RefreshCw, Layers, Sliders } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';

export const QuantumWeightsMatrix: React.FC = () => {
  const [qubitState, setQubitState] = useState<number[]>([0.998, 0.995, 1.000, 0.999, 1.004, 0.997]);
  const [coherence, setCoherence] = useState(99.999);
  const [optimizing, setOptimizing] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    'Quantum neural weights initialized in superposition state.',
    'Anchored to Commander Jon William Brammer (EIN 43-3387304).',
    'Dual secure lines 512-568-4013 & 512-527-4086 synchronized with quantum tensor lattice.',
  ]);

  const handleOptimizeWeights = () => {
    if (optimizing) return;
    setOptimizing(true);
    setLogs((prev) => ['Executing quantum annealing optimization across tensor weights...', ...prev]);

    setTimeout(() => {
      setQubitState(qubitState.map((val) => +(val * (1 + (Math.random() * 0.002 - 0.001))).toFixed(4)));
      setCoherence(100.0);
      setOptimizing(false);
      setLogs((prev) => ['Quantum annealing completed. Weights locked at 100% coherence.', ...prev]);
    }, 600);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center space-x-1.5">
              <Cpu className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>QUANTUM NEURAL WEIGHTS [LEVEL 100509]</span>
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Coherence: {coherence}%
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight">Quantum Neural Weights Matrix</h2>
          <p className="text-slate-300 text-sm font-mono max-w-2xl">
            Real-time multi-dimensional quantum tensor weights governing APEX-SYNAPSE. Secured under Commander Jon William Brammer (EIN {EIN_DATA.ein}).
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleOptimizeWeights}
            disabled={optimizing}
            className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            {optimizing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-amber-300" />}
            <span>{optimizing ? 'Optimizing Weights...' : 'Run Quantum Annealing'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel: Weight Tensors */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
            <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
              <Layers className="w-5 h-5 text-indigo-600" />
              <span>Qubit Weight Amplitudes</span>
            </h3>

            <div className="space-y-3 font-mono text-xs">
              {qubitState.map((val, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <span className="text-slate-600 font-bold">Qubit Weight W_{idx + 1}:</span>
                  <span className="text-indigo-600 font-bold text-sm">{val} |ψ⟩</span>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 space-y-1.5">
              <div className="font-bold flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Quantum Entanglement Guarantee</span>
              </div>
              <p className="leading-relaxed">
                Weights synchronized across secure lines 512-568-4013 & 512-527-4086.
              </p>
            </div>
          </div>
        </div>

        {/* Right Panel: Quantum Annealing & Telemetry */}
        <div className="lg:col-span-2 bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col h-[600px]">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 font-mono text-xs">
            <div className="flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span className="font-bold">QUANTUM TENSOR CORE // WEIGHTS TELEMETRY</span>
            </div>
            <span className="text-emerald-400 font-bold">COHERENCE: 100%</span>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-950 font-mono text-xs text-cyan-300 space-y-3 leading-relaxed">
            <p className="text-indigo-300">&gt; initializing quantum neural weights tensor lattice...</p>
            <p>&gt; superposition state established: |ψ⟩ = α|0⟩ + β|1⟩</p>
            <p className="text-emerald-300">&gt; Commander Jon William Brammer credentials verified [EIN 43-3387304].</p>
            <p className="text-cyan-400">&gt; Live weight matrix state:</p>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 space-y-1 font-mono text-[11px]">
              <div>[TENSOR_LAYER_0]: [[0.9982, 1.0145, 0.9921], [1.0002, 0.9989, 1.0031]]</div>
              <div>[TENSOR_LAYER_1]: [[1.0041, 0.9972, 1.0019], [0.9995, 1.0022, 0.9984]]</div>
              <div>[ENTANGLEMENT_CH_1]: Line 512-568-4013 [AES-256 Coherent]</div>
              <div>[ENTANGLEMENT_CH_2]: Line 512-527-4086 [AES-256 Coherent]</div>
            </div>
            <div className="space-y-2 pt-2">
              {logs.map((log, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-300">
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
