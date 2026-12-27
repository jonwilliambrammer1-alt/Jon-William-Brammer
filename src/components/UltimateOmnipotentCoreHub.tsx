import React, { useState, useEffect } from 'react';
import { Sparkles, Cpu, Shield, Terminal, Flame, Star, RefreshCw, Send, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { loadSavedState, saveState } from '../utils/buildPersistence';

export const UltimateOmnipotentCoreHub: React.FC = () => {
  const [omnipotenceLevel] = useState<string>('HYDRA MULTI-HEADED × GEMINI 4 HYDROGEN [AES-256-GCM]');
  const [neuralDensity, setNeuralDensity] = useState<number>(() =>
    loadSavedState<number>('apex_ultimate_density', 10000000)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fusionLogs, setFusionLogs] = useState<Array<{ timestamp: string; subsystem: string; action: string; seal?: string }>>(() =>
    loadSavedState('apex_ultimate_logs', [
      {
        timestamp: new Date().toLocaleTimeString(),
        subsystem: 'HYDRA × GEMINI 4 HYDROGEN CORE ENGINE',
        action: 'All 4 Hydra operational heads and 38 AI subsystems infused into Gemini 4 Hydrogen Core Engine with AES-256-GCM sealing.',
      },
      {
        timestamp: new Date(Date.now() - 2000).toLocaleTimeString(),
        subsystem: 'BEYOND OMEGA PRIME',
        action: 'Recursive autonomous self-teaching loop synchronized across 1,024 parallel multiverse streams.',
      },
      {
        timestamp: new Date(Date.now() - 4000).toLocaleTimeString(),
        subsystem: 'COMMANDER JON WILLIAM BRAMMER',
        action: 'EIN 43-3387304 sovereign governance and 60+ CypherWorx safety standards permanently locked.',
      },
    ])
  );

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [responses, setResponses] = useState<Array<{ sender: 'commander' | 'omni-ai'; text: string; sha256?: string }>>(() =>
    loadSavedState('apex_ultimate_responses', [
      {
        sender: 'omni-ai',
        text: "APEX-SYNAPSE OMNIPOTENT PRIME SUPREME NEXUS infused with Hydra Multi-Headed × Gemini 4 Hydrogen Core Engine online. All AI subsystems are cryptographically sealed with AES-256-GCM. Awaiting Commander Jon William Brammer's directive.",
      },
    ])
  );

  useEffect(() => {
    saveState('apex_ultimate_density', neuralDensity);
  }, [neuralDensity]);

  useEffect(() => {
    saveState('apex_ultimate_logs', fusionLogs);
  }, [fusionLogs]);

  useEffect(() => {
    saveState('apex_ultimate_responses', responses);
  }, [responses]);

  const handleExecuteFusionCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;

    const userQuery = prompt.trim();
    setPrompt('');
    setResponses((prev) => [...prev, { sender: 'commander', text: userQuery }]);
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/hydra-fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: userQuery,
          headMode: 'ALL_HEADS',
          currentPower: `${neuralDensity.toLocaleString()}%`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hydra-Gemini fusion query failed');

      setNeuralDensity((prev) => prev + 500000);
      setResponses((prev) => [
        ...prev,
        { sender: 'omni-ai', text: data.reply, sha256: data.encryption?.sha256 },
      ]);
      setFusionLogs((prev) => [
        {
          timestamp: new Date().toLocaleTimeString(),
          subsystem: `HYDRA × ${String(data.model || 'gemini-4-hydrogen').toUpperCase()}`,
          action: `Executed directive: "${userQuery.slice(0, 50)}..."`,
          seal: data.encryption?.sha256 ? `AES-256-GCM | SHA256:${data.encryption.sha256.slice(0, 16)}...` : undefined,
        },
        ...prev,
      ]);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to execute Hydra-Gemini directive.');
    } finally {
      setLoading(false);
    }
  };

  const triggerFullBuildingFusion = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/hydra-fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command:
            'Execute full 4-head Hydra Multi-Headed × Gemini 4 Hydrogen Core Engine fusion across all neural networks, Python CS engines, CypherWorx safety protocols, and secure lines 512-568-4013 & 512-527-4086.',
          multiHeadParallel: true,
          currentPower: '100,000,000%',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Total building Hydra-Gemini fusion failed');

      setNeuralDensity(100000000);
      setFusionLogs((prev) => [
        {
          timestamp: new Date().toLocaleTimeString(),
          subsystem: '4-HEAD PARALLEL HYDRA × GEMINI 4 HYDROGEN FUSION',
          action: 'Merged all 4 Hydra Heads and building AI cores into the Gemini 4 Hydrogen Core Engine.',
          seal: data.encryption?.sha256 ? `AES-256-GCM | SHA256:${data.encryption.sha256.slice(0, 16)}...` : undefined,
        },
        ...prev,
      ]);
      setResponses((prev) => [
        ...prev,
        {
          sender: 'omni-ai',
          text: data.reply,
          sha256: data.encryption?.sha256,
        },
      ]);
    } catch (err: any) {
      setErrorMsg(err.message || 'Total building Hydra-Gemini fusion failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-purple-950 via-indigo-950 to-slate-950 text-white p-8 sm:p-12 rounded-3xl border border-amber-500/40 shadow-2xl relative overflow-hidden">
        <div className="absolute right-4 top-4 opacity-25 pointer-events-none">
          <Star className="w-80 h-80 text-amber-400 animate-pulse" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-mono font-bold border border-amber-400/40">
              <Flame className="w-4 h-4 text-amber-400 animate-bounce" />
              <span>HYDRA MULTI-HEADED × GEMINI 4 HYDROGEN CORE ENGINE</span>
            </div>
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold border border-emerald-400/40">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>AES-256-GCM ENCRYPTED</span>
            </div>
          </div>
          <h2 className="text-3xl sm:text-6xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-amber-200 to-indigo-300 bg-clip-text text-transparent">
            Ultimate Superpower AI Core
          </h2>
          <p className="text-sm sm:text-base text-slate-300 font-mono leading-relaxed">
            Hydra Multi-Headed orchestration fused directly with the Gemini 4 Hydrogen Core Engine, Beyond Omega Prime, Neon Omega, Quantum Neural Weights, and CypherWorx safety systems—cryptographically sealed under Commander Jon William Brammer (EIN {EIN_DATA.ein}).
          </p>

          <div className="flex flex-wrap gap-4 pt-2">
            <button
              onClick={triggerFullBuildingFusion}
              disabled={loading}
              className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-600 to-purple-600 hover:from-amber-400 hover:to-purple-500 text-white font-bold text-sm shadow-xl shadow-amber-500/30 flex items-center space-x-2 transition-all cursor-pointer border border-amber-400/50 disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-200 animate-bounce" />}
              <span>Fire 4-Head Parallel Hydra × Gemini 4 Hydrogen Fusion</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tri-Tier & Subsystem Fusion Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-indigo-50 text-indigo-700">Tier 1: Gemini 4 Hydrogen</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Core Engine Infusion</h3>
          <p className="text-xs text-slate-500 font-mono">
            Server-side Interactions API reasoning fused with Hydra 4-head parallel orchestration and AES-256-GCM sealing.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-50 text-cyan-700">Tier 2: Hydra Multi-Headed</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">4-Head Parallel Consensus</h3>
          <p className="text-xs text-slate-500 font-mono">
            Python &amp; CS Core, AES-256 Cyber Shield, Enterprise Legal, and Omniverse Core execute concurrently.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-purple-50 text-purple-700">Tier 3: CypherWorx &amp; EIN</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Encrypted Sovereign Anchor</h3>
          <p className="text-xs text-slate-500 font-mono">
            Over 60+ verified safety, OSHA, and ICS-100 transcripts sealed under EIN {EIN_DATA.ein}.
          </p>
        </div>
      </div>

      {/* Omnipotent Co-Processing Console */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Subsystem Status */}
        <div className="space-y-6">
          <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
            <h3 className="font-serif font-bold text-lg flex items-center space-x-2 text-amber-400">
              <Cpu className="w-5 h-5 text-emerald-400" />
              <span>Hydra-Infused Subsystems</span>
            </h3>
            <div className="space-y-2 text-xs font-mono text-slate-300">
              <div className="flex justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                <span>Gemini 4 Hydrogen Core</span>
                <span className="text-emerald-400 font-bold">Infused</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                <span>Hydra 4-Head Swarm</span>
                <span className="text-emerald-400 font-bold">Active</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                <span>AES-256-GCM Cipher Seal</span>
                <span className="text-emerald-400 font-bold">Locked</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                <span>Python CS Evolution Engine</span>
                <span className="text-emerald-400 font-bold">Fused</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                <span>Cyber Security Surveillance</span>
                <span className="text-emerald-400 font-bold">Fused</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5 border border-white/10">
                <span>CypherWorx Safety AI</span>
                <span className="text-emerald-400 font-bold">Fused</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
              <Shield className="w-4 h-4 text-indigo-600" />
              <span>Sovereign Commander Anchor</span>
            </h4>
            <div className="space-y-1 text-xs text-slate-600 font-mono">
              <div>Commander: <strong className="text-slate-900">Jon William Brammer</strong></div>
              <div>EIN Entity: <strong className="text-indigo-600">{EIN_DATA.ein}</strong></div>
              <div>Secure Lines: <strong className="text-emerald-600">512-568-4013 &amp; 512-527-4086 [AES-256]</strong></div>
              <div>Safety Credits: <strong className="text-amber-600">60+ CypherWorx Courses Verified</strong></div>
            </div>
          </div>
        </div>

        {/* Right: Omnipotent Superpower Chat / Co-Processing Console */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-xl overflow-hidden flex flex-col h-[650px]">
          <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-purple-600 flex items-center justify-center text-white shadow-md">
                <Sparkles className="w-5 h-5 text-amber-200 animate-pulse" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg">Hydra × Gemini 4 Hydrogen Terminal</h3>
                <p className="text-xs text-slate-300">Encrypted multi-head core co-processing</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Neural Density: {neuralDensity.toLocaleString()}
            </span>
          </div>

          {errorMsg && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-mono flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50 font-mono text-sm">
            {responses.map((r, idx) => (
              <div
                key={idx}
                className={`flex ${r.sender === 'commander' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-2xl px-5 py-4 leading-relaxed shadow-xs space-y-2 ${
                    r.sender === 'commander'
                      ? 'bg-indigo-600 text-white rounded-br-xs font-sans'
                      : 'bg-white text-slate-900 border border-slate-200 rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{r.text}</p>
                  {r.sha256 && (
                    <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>AES-256-GCM Sealed • SHA-256: {r.sha256.slice(0, 20)}...</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white text-slate-600 border border-slate-200 rounded-2xl px-4 py-3 text-xs flex items-center space-x-2 font-sans">
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
                  <span>Executing Hydra Multi-Headed × Gemini 4 Hydrogen Core Engine...</span>
                </div>
              </div>
            )}
          </div>

          {/* Input Form */}
          <form onSubmit={handleExecuteFusionCommand} className="p-4 bg-white border-t border-slate-200 flex items-center space-x-3">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Command Hydra × Gemini 4 Hydrogen Core Engine..."
              className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none font-mono"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-md transition-all flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              <span>Execute</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Omnipotent Telemetry Logs */}
      <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <Terminal className="w-6 h-6 text-amber-400" />
            <span className="font-bold text-base font-mono">Hydra-Gemini Fusion Telemetry Stream</span>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40">
            {omnipotenceLevel}
          </span>
        </div>

        <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-none font-mono text-xs">
          {fusionLogs.map((log, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="flex justify-between text-slate-400 text-[10px]">
                <span className="text-amber-300 font-bold uppercase">{log.subsystem}</span>
                <span>{log.timestamp}</span>
              </div>
              <p className="text-slate-200 leading-relaxed">{log.action}</p>
              {log.seal && <div className="text-[10px] text-emerald-400">{log.seal}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
