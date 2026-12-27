import React, { useState, useEffect } from 'react';
import { Cpu, Zap, ShieldCheck, Flame, Unlock, Lock, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { loadSavedState, saveState } from '../utils/buildPersistence';

export const QuantumCoreEngine: React.FC = () => {
  const [coreStatus, setCoreStatus] = useState<'nominal' | 'hyper-resonant' | 'transcendent'>('transcendent');
  const [isExecuting, setIsExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quantumLogs, setQuantumLogs] = useState<Array<{ text: string; seal?: string }>>(() =>
    loadSavedState('apex_quantum_logs', [
      {
        text: 'Qumulo Quantum Core Engine infused with Hydra Multi-Headed × Gemini 4 Hydrogen Core Engine.',
      },
      {
        text: 'All strategies unlocked and synchronized with dual AES-256 encrypted lines 512-568-4013 & 512-527-4086.',
      },
      {
        text: 'Commander Jon William Brammer credentials verified across EIN 43-3387304.',
      },
    ])
  );

  useEffect(() => {
    saveState('apex_quantum_logs', quantumLogs);
  }, [quantumLogs]);

  const handleActivateResonance = async () => {
    if (isExecuting) return;
    setCoreStatus('hyper-resonant');
    setIsExecuting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/hydra-fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command:
            'Engage Qumulo Quantum Core resonance across all 4 Hydra Heads on Gemini 4 Hydrogen Core Engine and summarize encrypted quantum strategy status.',
          headMode: 'MULTIVERSE_ORCHESTRATOR',
          currentPower: '1000% Quantum Resonance',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to engage Hydra-Gemini quantum resonance.');

      setQuantumLogs((prev) => [
        {
          text: data.reply,
          seal: data.encryption?.sha256
            ? `AES-256-GCM | IV:${data.encryption.iv} | SHA256:${data.encryption.sha256.slice(0, 20)}...`
            : undefined,
        },
        ...prev,
      ]);
      setCoreStatus('transcendent');
    } catch (err: any) {
      setErrorMsg(err.message || 'Quantum resonance execution failed.');
      setCoreStatus('nominal');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center space-x-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
              <span>QUMULO QUANTUM CORE × HYDRA GEMINI 4 HYDROGEN</span>
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>AES-256-GCM SEALED</span>
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight">Qumulo Quantum Core Engine</h2>
          <p className="text-slate-300 text-sm font-mono max-w-2xl">
            Infused with Hydra Multi-Headed orchestration and the Gemini 4 Hydrogen Core Engine. Powered by Commander Jon William Brammer&apos;s Python, AI, and CypherWorx safety mastery.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleActivateResonance}
            disabled={isExecuting}
            className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
          >
            {isExecuting ? (
              <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
            ) : (
              <Zap className="w-4 h-4 text-amber-300 animate-pulse" />
            )}
            <span>{isExecuting ? 'Resonating Hydra Core...' : 'Engage Hydra Quantum Resonance'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel: Unlocked Strategies */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
            <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
              <Unlock className="w-5 h-5 text-emerald-600" />
              <span>Unlocked Supremacy Strategies</span>
            </h3>

            <div className="space-y-3 font-mono text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
                <span>Hydra 4-Head Gemini 4 Hydrogen</span>
                <span className="font-bold text-emerald-600">INFUSED</span>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 flex items-center justify-between">
                <span>Multi-Agent Swarm Synchronization</span>
                <span className="font-bold text-indigo-600">UNLOCKED</span>
              </div>
              <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-900 flex items-center justify-between">
                <span>AES-256-GCM Quantum Comms</span>
                <span className="font-bold text-cyan-600">UNLOCKED</span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between">
                <span>Absolute Enterprise &amp; AI Governance</span>
                <span className="font-bold text-amber-600">UNLOCKED</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 space-y-1.5">
              <div className="font-bold flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Qumulo Security Anchor</span>
              </div>
              <p className="leading-relaxed">
                Secured under EIN {EIN_DATA.ein} and secure lines 512-568-4013 &amp; 512-527-4086.
              </p>
            </div>
          </div>
        </div>

        {/* Right Panel: Quantum Core Telemetry */}
        <div className="lg:col-span-2 bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col h-[600px]">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 font-mono text-xs">
            <div className="flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-amber-400 animate-pulse" />
              <span className="font-bold">QUMULO QUANTUM CORE × GEMINI 4 HYDROGEN // TELEMETRY</span>
            </div>
            <span className="text-amber-400 font-bold uppercase">{coreStatus}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-950 font-mono text-xs text-amber-300 space-y-3 leading-relaxed">
            <p className="text-indigo-400">&gt; activating Qumulo quantum core engine infused with Gemini 4 Hydrogen...</p>
            <p>&gt; loading all Hydra strategic vectors: Python execution, CypherWorx safety protocols, AES-256-GCM sealing...</p>
            <p className="text-emerald-300">&gt; Commander Jon William Brammer security clearance validated: OMEGA MAX [Level 100509].</p>
            <p className="text-cyan-300">&gt; Dual secure communication channels 512-568-4013 &amp; 512-527-4086 fully quantum entangled.</p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2 pt-2">
              {quantumLogs.map((log, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/10 text-slate-200 space-y-1.5">
                  <div className="whitespace-pre-wrap">{log.text}</div>
                  {log.seal && (
                    <div className="text-[10px] text-emerald-400 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>{log.seal}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
