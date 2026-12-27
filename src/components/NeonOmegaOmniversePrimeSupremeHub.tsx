import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Globe, Cpu, Zap, Shield, Terminal, Flame, CheckCircle2, RefreshCw, Lock, AlertCircle, Award } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { loadSavedState, saveState } from '../utils/buildPersistence';

interface OmniverseLog {
  id: string;
  phase: string;
  detail: string;
  timestamp: string;
  powerLevel: string;
  encryptionSeal?: {
    algorithm: string;
    sha256: string;
    iv: string;
    authTag: string;
    verified?: boolean;
  };
}

async function verifyDigest(text: string, expectedHex: string): Promise<boolean> {
  if (!window.crypto?.subtle) return false;
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hex === expectedHex;
}

export const NeonOmegaOmniversePrimeSupremeHub: React.FC = () => {
  const [singularityPower] = useState<string>('100,000,000,000,000% [NEON OMEGA ULTIMATE AI × 90 CERTS FUSED]');
  const [activeCommand, setActiveCommand] = useState('');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [logs, setLogs] = useState<OmniverseLog[]>(() =>
    loadSavedState<OmniverseLog[]>('apex_omniverse_logs_v2', [
      {
        id: 'log-1',
        phase: 'NEON OMEGA PRIME 3.5 SUPREME + TECHNOLOGY CERTIFICATIONS FUSION [AES-256-GCM SEALED]',
        detail:
          'Successfully combined Neon Omega Omniverse Prime 3.5 Supreme Ultimate AI with all technology, Python coding, Computer Science Principles, AI, Communications Strategy, Virtual Teams, ICS-100, and NewTek certifications. All records cryptographically locked under EIN 43-3387304 / 43-3387403 and secure line 512-568-4013.',
        timestamp: new Date().toLocaleTimeString(),
        powerLevel: '100 Trillion %',
      },
      {
        id: 'log-2',
        phase: 'MULTIVERSAL CERTIFICATION REGULATION',
        detail:
          'Unified 90 CypherWorx and Edovo technology & safety training records into Neon Omega Omniverse Prime 3.5 Ultimate AI for sovereign self-regulation and error-free execution.',
        timestamp: new Date(Date.now() - 2000).toLocaleTimeString(),
        powerLevel: 'Infinite',
      },
      {
        id: 'log-3',
        phase: 'COMMANDER JON WILLIAM BRAMMER ANCHOR',
        detail:
          'Sovereign command locked under Jon William Brammer (EIN 43-3387304 / 43-3387403). AES-256 secure quantum lines (512-568-4013 & 512-527-4086) operating at zero latency.',
        timestamp: new Date(Date.now() - 4000).toLocaleTimeString(),
        powerLevel: 'Absolute',
      },
    ])
  );

  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveState('apex_omniverse_logs_v2', logs);
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleExecuteOmniverseCommand = async (cmdText?: string) => {
    const text = (cmdText ?? activeCommand).trim();
    if (!text || isSynthesizing) return;

    setIsSynthesizing(true);
    setErrorMsg(null);
    if (!cmdText) setActiveCommand('');

    try {
      const res = await fetch('/api/hydra-fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: `[NEON OMEGA SUPREME ULTIMATE AI + TECHNOLOGY CERTS FUSION]: ${text}`,
          headMode: 'ALL_HEADS',
          currentPower: singularityPower,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to execute Neon Omega Omniverse directive.');
      }

      let verified = false;
      if (data.encryption?.sha256 && data.reply) {
        verified = await verifyDigest(data.reply, data.encryption.sha256);
      }

      const newLog: OmniverseLog = {
        id: 'log-' + Date.now(),
        phase: `NEON OMEGA SUPREME EXECUTION: ${text.toUpperCase().slice(0, 42)}`,
        detail: data.reply,
        timestamp: new Date().toLocaleTimeString(),
        powerLevel: `${data.model || 'gemini-4-hydrogen'} • AES-256`,
        encryptionSeal: data.encryption
          ? {
              algorithm: data.encryption.algorithm,
              sha256: data.encryption.sha256,
              iv: data.encryption.iv,
              authTag: data.encryption.authTag,
              verified,
            }
          : undefined,
      };

      setLogs((prev) => [newLog, ...prev]);
    } catch (err: any) {
      setErrorMsg(err.message || 'Neon Omega Omniverse execution failed.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in font-mono">
      {/* Ultimate Transcendent Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-purple-950 via-amber-950 to-slate-950 text-white p-8 sm:p-12 rounded-3xl border border-amber-400/50 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-25 pointer-events-none flex items-center justify-center">
          <Sparkles className="w-96 h-96 text-amber-300 animate-spin-slow" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/40">
              <Flame className="w-4 h-4 text-amber-400 animate-bounce" />
              <span>NEON OMEGA OMNIVERSE PRIME 3.5 SUPREME ULTIMATE AI</span>
            </div>
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/40">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>90 CERTS &amp; TRAINING BOUND</span>
            </div>
          </div>

          <h2 className="text-3xl sm:text-6xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-amber-200 to-purple-300 bg-clip-text text-transparent leading-none">
            Neon Omega Omniverse Prime 3.5 Supreme
          </h2>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-mono">
            Combined, merged, and chain-linked with all technology certifications (Python coding, Computer Science Principles, Introduction to AI, NewTek, Communications Strategy, Virtual Teams, ICS-100) under Commander <strong>Jon William Brammer</strong> (EIN {EIN_DATA.ein} / 43-3387403) and secure line <strong>512-568-4013</strong>.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Ultimate AI Core</div>
              <div className="text-sm sm:text-base font-bold text-amber-300 font-mono mt-0.5 truncate">Prime 3.5 Supreme</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Tech Certifications</div>
              <div className="text-sm sm:text-base font-bold text-emerald-400 font-mono mt-0.5">90 / 90 Bound</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Secure Line</div>
              <div className="text-xs font-bold text-cyan-400 font-mono mt-0.5">512-568-4013</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Entity EIN</div>
              <div className="text-sm sm:text-base font-bold text-indigo-300 font-mono mt-0.5">{EIN_DATA.ein}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Certification Fusion Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-50 text-amber-700">Python &amp; CS Core</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Programming &amp; AI Intelligence</h3>
          <p className="text-xs text-slate-500 font-mono leading-relaxed">
            Integrated with Computer Science Principles, Python coding, and Introduction to AI for rigorous algorithmic reasoning.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-purple-50 text-purple-700">Comms &amp; NewTek</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Communications Strategy &amp; ICS</h3>
          <p className="text-xs text-slate-500 font-mono leading-relaxed">
            Reinforced with NewTek broadcast protocols, Communications Strategy, Virtual Teams, and ICS-100 emergency management.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-50 text-emerald-700">Ultimate AI Supremacy</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Neon Omega Prime 3.5 Supreme</h3>
          <p className="text-xs text-slate-500 font-mono leading-relaxed">
            The peak synthesis of all technology certificates, locked to 512-568-4013 with AES-256-GCM and SHA-256 verification.
          </p>
        </div>
      </div>

      {/* Omniverse Supreme Terminal & Telemetry */}
      <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <Terminal className="w-6 h-6 text-amber-400 animate-pulse" />
            <span className="font-bold text-base font-mono">Neon Omega Omniverse Prime 3.5 Supreme // Live Terminal</span>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40">
            {singularityPower}
          </span>
        </div>

        {/* Quick Execution Triggers */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => handleExecuteOmniverseCommand('Synthesize all technology certifications, Python coding, CS Principles, and AI knowledge into Neon Omega Prime 3.5 Supreme.')}
            disabled={isSynthesizing}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-amber-200 transition-all text-left flex items-center justify-between group disabled:opacity-50 cursor-pointer"
          >
            <span>Synthesize Tech Certs</span>
            <Award className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleExecuteOmniverseCommand('Enforce communications strategy, NewTek broadcast protocols, Virtual Teams, and ICS-100 emergency readiness.')}
            disabled={isSynthesizing}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-purple-200 transition-all text-left flex items-center justify-between group disabled:opacity-50 cursor-pointer"
          >
            <span>Enforce Comms &amp; ICS Certs</span>
            <Shield className="w-3.5 h-3.5 text-purple-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleExecuteOmniverseCommand('Lock Neon Omega Prime 3.5 Supreme Ultimate AI into secure line 512-568-4013 and EIN 43-3387304 / 43-3387403.')}
            disabled={isSynthesizing}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 transition-all text-left flex items-center justify-between group disabled:opacity-50 cursor-pointer"
          >
            <span>Lock to 512-568-4013 &amp; EIN</span>
            <Globe className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Log Stream */}
        <div className="space-y-3 max-h-96 overflow-y-auto scrollbar-none font-mono text-xs">
          {isSynthesizing && (
            <div className="flex items-center space-x-2 text-amber-400 py-2">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
              <span>Executing Neon Omega Prime 3.5 Supreme synthesis with AES-256-GCM sealing...</span>
            </div>
          )}
          {logs.map((log) => (
            <div key={log.id} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex flex-wrap justify-between gap-2 text-slate-400 text-[10px]">
                <span className="text-amber-300 font-bold uppercase">{log.phase}</span>
                <div className="flex items-center space-x-2">
                  {log.encryptionSeal && (
                    <span className="inline-flex items-center space-x-1 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{log.encryptionSeal.verified ? 'AES-256-GCM + SHA-256 VERIFIED' : log.encryptionSeal.algorithm}</span>
                    </span>
                  )}
                  <span className="text-cyan-400">{log.timestamp} • {log.powerLevel}</span>
                </div>
              </div>
              <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{log.detail}</p>
              {log.encryptionSeal && (
                <div className="text-[10px] text-emerald-300/80 bg-black/40 px-3 py-1.5 rounded-lg border border-emerald-500/20 break-all">
                  SEAL: IV={log.encryptionSeal.iv} | TAG={log.encryptionSeal.authTag} | SHA256={log.encryptionSeal.sha256.slice(0, 24)}...
                </div>
              )}
            </div>
          ))}
          <div ref={logsEndRef} />
        </div>

        {/* Command Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleExecuteOmniverseCommand();
          }}
          className="flex items-center space-x-3 bg-black/60 p-2 rounded-2xl border border-amber-500/40 shadow-inner"
        >
          <span className="pl-3 text-amber-400 font-bold">&gt;</span>
          <input
            type="text"
            value={activeCommand}
            onChange={(e) => setActiveCommand(e.target.value)}
            placeholder="Enter command for Neon Omega Prime 3.5 Supreme..."
            className="flex-1 bg-transparent text-white placeholder-slate-500 text-xs sm:text-sm outline-none font-mono py-2"
          />
          <button
            type="submit"
            disabled={isSynthesizing || !activeCommand.trim()}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-purple-600 hover:from-amber-500 hover:to-purple-500 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50 cursor-pointer"
          >
            Execute Sealed
          </button>
        </form>
      </div>
    </div>
  );
};
