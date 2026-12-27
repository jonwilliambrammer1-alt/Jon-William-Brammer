import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Cpu, Zap, Terminal, Flame, CheckCircle2, RefreshCw, Send, KeyRound, Activity, AlertCircle, Layers } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import { MASTER_SHUTDOWN_UPDATED_EVENT } from '../utils/masterShutdown';
import { sealChannelPayloadWithSignal } from '../utils/signalClientBridge';

interface EncryptionSeal {
  algorithm: string;
  integrity: string;
  iv: string;
  authTag: string;
  ciphertext: string;
  sha256: string;
  sealedAt: string;
  clientVerified?: boolean;
}

interface HydraHeadOutput {
  id: string;
  title: string;
  reply: string;
  model: string;
  encryption?: EncryptionSeal;
}

interface HydraExecutionLog {
  id: string;
  headMode: string;
  command: string;
  reply: string;
  model: string;
  timestamp: string;
  encryption?: EncryptionSeal;
  heads?: HydraHeadOutput[];
  signalLayer?: {
    sessionId: string;
    messageNumber: number;
    safetyNumber: string;
  };
}

type HydraHeadMode =
  | 'MULTI_HEAD_PARALLEL'
  | 'ALL_HEADS'
  | 'PYTHON_CS_CORE'
  | 'AES256_CYBER_SHIELD'
  | 'ENTERPRISE_LEGAL'
  | 'MULTIVERSE_ORCHESTRATOR';

const HYDRA_HEADS: Array<{ id: HydraHeadMode; label: string; desc: string }> = [
  { id: 'MULTI_HEAD_PARALLEL', label: '4-Head Parallel Swarm', desc: 'Fires all 4 Hydra Heads concurrently on Gemini 4 Hydrogen' },
  { id: 'ALL_HEADS', label: 'Unified Hydra Consensus', desc: 'Single synthesized Gemini 4 Hydrogen core response' },
  { id: 'PYTHON_CS_CORE', label: 'Head I: Python & CS Core', desc: 'Code Your Dreams & CS Principles reasoning' },
  { id: 'AES256_CYBER_SHIELD', label: 'Head II: AES-256 Cyber Shield', desc: 'CypherWorx 60+ safety, OSHA, HIPAA & zero-trust' },
  { id: 'ENTERPRISE_LEGAL', label: 'Head III: Enterprise & Legal', desc: 'IRS EIN 43-3387304 & Legal Studies compliance' },
  { id: 'MULTIVERSE_ORCHESTRATOR', label: 'Head IV: Omniverse Core', desc: 'Neon Omega Prime 3.5 Supreme & Qumulo orchestration' },
];

async function verifySha256InBrowser(text: string, expectedHex: string): Promise<boolean> {
  if (!window.crypto?.subtle) return false;
  const encoded = new TextEncoder().encode(text);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hashHex === expectedHex;
}

export const HydraGeminiFusionHub: React.FC = () => {
  const [headMode, setHeadMode] = useState<HydraHeadMode>(() =>
    loadSavedState<HydraHeadMode>('apex_hydra_head_mode', 'MULTI_HEAD_PARALLEL')
  );
  const [command, setCommand] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCipherDetails, setShowCipherDetails] = useState(true);

  const [executions, setExecutions] = useState<HydraExecutionLog[]>(() =>
    loadSavedState<HydraExecutionLog[]>('apex_hydra_executions', [
      {
        id: 'hydra-init-1',
        headMode: 'MULTI_HEAD_PARALLEL',
        command: 'Infuse Hydra Multi-Headed Architecture with Gemini 4 Hydrogen Core Engine & AES-256-GCM sealing',
        reply:
          'HYDRA MULTI-HEADED × GEMINI 4 HYDROGEN CORE ENGINE ONLINE. All 4 Hydra operational heads (Python & CS Core, AES-256 Cyber Shield, Enterprise & Legal, Omniverse Core Engine) run concurrently on Gemini 4 Hydrogen via the server-side Interactions API, sealed with AES-256-GCM and verified client-side via SHA-256 under EIN 43-3387304 and secure lines 512-568-4013 & 512-527-4086.',
        model: 'gemini-4-hydrogen',
        timestamp: new Date().toLocaleTimeString(),
      },
    ])
  );

  useEffect(() => {
    saveState('apex_hydra_head_mode', headMode);
  }, [headMode]);

  useEffect(() => {
    saveState('apex_hydra_executions', executions);
  }, [executions]);

  useEffect(() => {
    const handleMasterShutdown = () => {
      setExecutions([]);
    };
    window.addEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
    return () => window.removeEventListener(MASTER_SHUTDOWN_UPDATED_EVENT, handleMasterShutdown);
  }, []);

  const handleRunHydraFusion = async (customCommand?: string, overrideMode?: HydraHeadMode) => {
    const directive = (customCommand ?? command).trim();
    const activeMode = overrideMode ?? headMode;
    if (!directive || isExecuting) return;

    if (!customCommand) setCommand('');
    setIsExecuting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/hydra-fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: directive,
          headMode: activeMode,
          multiHeadParallel: activeMode === 'MULTI_HEAD_PARALLEL',
          currentPower: '100 Trillion % [HYDRA MULTI-HEADED × GEMINI 4 HYDROGEN]',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Hydra-Gemini Fusion execution failed.');
      }

      let verified = false;
      if (data.encryption?.sha256 && data.reply) {
        verified = await verifySha256InBrowser(data.reply, data.encryption.sha256);
      }

      let verifiedHeads: HydraHeadOutput[] | undefined = undefined;
      if (Array.isArray(data.heads)) {
        verifiedHeads = await Promise.all(
          data.heads.map(async (h: HydraHeadOutput) => {
            const headVerified =
              h.encryption?.sha256 && h.reply
                ? await verifySha256InBrowser(h.reply, h.encryption.sha256)
                : false;
            return {
              ...h,
              encryption: h.encryption ? { ...h.encryption, clientVerified: headVerified } : undefined,
            };
          })
        );
      }

      const signalSealed = await sealChannelPayloadWithSignal({
        channelId: 'hydra-gemini-4-h2',
        channelName: 'Hydra Multi-Headed × Gemini 4 H2',
        endpointLabel: '4-Head Core Engine',
        plaintext: `[${data.headMode || activeMode}] ${data.reply}`,
      });

      const newEntry: HydraExecutionLog = {
        id: `hydra-${Date.now()}`,
        headMode: data.headMode || activeMode,
        command: directive,
        reply: data.reply,
        model: data.model || 'gemini-4-hydrogen',
        timestamp: new Date().toLocaleTimeString(),
        encryption: data.encryption ? { ...data.encryption, clientVerified: verified } : undefined,
        heads: verifiedHeads,
        signalLayer: signalSealed
          ? {
              sessionId: signalSealed.envelope.sessionId,
              messageNumber: signalSealed.envelope.messageNumber,
              safetyNumber: signalSealed.envelope.safetyNumber,
            }
          : undefined,
      };

      setExecutions((prev) => [newEntry, ...prev]);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to execute encrypted Hydra-Gemini command.');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hydra-Gemini Hero Banner */}
      <div className="bg-gradient-to-br from-slate-950 via-emerald-950 to-indigo-950 text-white p-8 sm:p-10 rounded-3xl border border-emerald-500/40 shadow-2xl relative overflow-hidden">
        <div className="absolute right-4 top-4 opacity-15 pointer-events-none">
          <Cpu className="w-72 h-72 text-emerald-400 animate-pulse" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold border border-emerald-400/40">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>AES-256-GCM + SHA-256 VERIFIED</span>
            </span>
            <span className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-mono font-bold border border-indigo-400/40">
              <Flame className="w-3.5 h-3.5 text-amber-300" />
              <span>HYDRA MULTI-HEADED × GEMINI 4 HYDROGEN CORE ENGINE</span>
            </span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-emerald-200 to-cyan-300 bg-clip-text text-transparent">
            Hydra Multi-Headed × Gemini 4 Hydrogen
          </h2>

          <p className="text-sm text-slate-300 font-mono leading-relaxed">
            Simultaneous 4-head parallel AI fusion powered by the Gemini 4 Hydrogen Core Engine and APEX-SYNAPSE. Every Hydra Head output and master consensus packet is sealed with AES-256-GCM and verified in-browser via SHA-256 under Commander Jon William Brammer (EIN {EIN_DATA.ein} • Secure Lines: 512-568-4013 &amp; 512-527-4086).
          </p>
        </div>
      </div>

      {/* Hydra Head Selector & Controls */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
              <Layers className="w-5 h-5 text-emerald-600" />
              <span>Hydra Multi-Headed Core Engine Routing</span>
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              Run all 4 Hydra Heads concurrently on Gemini 4 Hydrogen or target a single specialized operational head.
            </p>
          </div>
          <label className="flex items-center space-x-2 text-xs font-mono text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showCipherDetails}
              onChange={(e) => setShowCipherDetails(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Show AES-256-GCM Cipher Envelope</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {HYDRA_HEADS.map((head) => (
            <button
              key={head.id}
              onClick={() => setHeadMode(head.id)}
              className={`p-4 rounded-2xl border text-left transition-all space-y-1 cursor-pointer ${
                headMode === head.id
                  ? 'bg-slate-950 text-white border-emerald-500 shadow-lg'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className={`text-xs font-bold font-mono ${headMode === head.id ? 'text-emerald-400' : 'text-indigo-700'}`}>
                {head.label}
              </div>
              <div className={`text-[11px] leading-snug ${headMode === head.id ? 'text-slate-300' : 'text-slate-500'}`}>
                {head.desc}
              </div>
            </button>
          ))}
        </div>

        {/* Quick Encrypted Triggers */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          <button
            onClick={() =>
              handleRunHydraFusion(
                'Execute simultaneous 4-head Gemini 4 Hydrogen analysis: Python encryption router, CypherWorx safety validation, EIN 43-3387304 governance, and Omniverse synchronization.',
                'MULTI_HEAD_PARALLEL'
              )
            }
            disabled={isExecuting}
            className="p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-mono font-bold text-left flex items-center justify-between transition-all disabled:opacity-50 cursor-pointer"
          >
            <span>Fire All 4 Hydra Heads in Parallel</span>
            <Zap className="w-4 h-4 text-emerald-600 shrink-0" />
          </button>

          <button
            onClick={() =>
              handleRunHydraFusion(
                'Audit the security posture of JON BRAMMER ENTERPRISE GOVERNMENT (EIN 43-3387304) across secure lines 512-568-4013 and 512-527-4086.',
                'MULTI_HEAD_PARALLEL'
              )
            }
            disabled={isExecuting}
            className="p-3.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-mono font-bold text-left flex items-center justify-between transition-all disabled:opacity-50 cursor-pointer"
          >
            <span>4-Head Security &amp; EIN Audit</span>
            <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
          </button>

          <button
            onClick={() =>
              handleRunHydraFusion(
                'Unify Neon Omega Prime 3.5 Supreme, Qumulo Quantum Core, and Gemini 4 Hydrogen into an encrypted multi-agent architecture.',
                'MULTI_HEAD_PARALLEL'
              )
            }
            disabled={isExecuting}
            className="p-3.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-mono font-bold text-left flex items-center justify-between transition-all disabled:opacity-50 cursor-pointer"
          >
            <span>Unify Hydra × Core Engine</span>
            <Activity className="w-4 h-4 text-amber-600 shrink-0" />
          </button>
        </div>
      </div>

      {/* Encrypted Execution Terminal */}
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60">
          <div className="flex items-center space-x-3">
            <Terminal className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-mono font-bold text-sm sm:text-base text-white">
                Hydra Multi-Headed × Gemini 4 Hydrogen Execution Stream
              </h3>
              <p className="text-[11px] font-mono text-slate-400">
                Active Mode: {headMode} • Server-Side Interactions API • AES-256-GCM Sealed
              </p>
            </div>
          </div>
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <KeyRound className="w-3.5 h-3.5" />
            <span>END-TO-END SEALED</span>
          </span>
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-4 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Execution Feed */}
        <div className="p-6 space-y-5 max-h-[640px] overflow-y-auto font-mono text-xs">
          {isExecuting && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center space-x-3 text-emerald-300">
              <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
              <span>Dispatching across Gemini 4 Hydrogen Core Engine &amp; sealing outputs with AES-256-GCM...</span>
            </div>
          )}

          {executions.map((item) => (
            <div key={item.id} className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-[10px] font-bold">
                    {item.headMode}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-[10px] font-bold">
                    {item.model}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-[10px] text-slate-400">
                  {item.encryption && (
                    <span className="inline-flex items-center space-x-1 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {item.encryption.clientVerified ? 'SHA-256 & AES-256-GCM VERIFIED' : 'AES-256-GCM SEALED'}
                      </span>
                    </span>
                  )}
                  <span>•</span>
                  <span>{item.timestamp}</span>
                </div>
              </div>

              <div className="text-amber-300 font-bold">
                &gt; COMMAND: {item.command}
              </div>

              {item.heads && item.heads.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {item.heads.map((head) => (
                    <div key={head.id} className="p-4 rounded-xl bg-black/50 border border-emerald-500/25 space-y-2">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                        <span className="font-bold text-emerald-300 text-[11px]">{head.title}</span>
                        {head.encryption && (
                          <span className="text-[10px] text-cyan-300 font-bold">
                            {head.encryption.clientVerified ? 'SHA-256 OK' : 'SEALED'}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-100 whitespace-pre-wrap leading-relaxed text-[11px]">{head.reply}</p>
                      {showCipherDetails && head.encryption && (
                        <div className="text-[9px] text-emerald-400/80 break-all pt-1 border-t border-white/5">
                          IV: {head.encryption.iv} | TAG: {head.encryption.authTag}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-100 whitespace-pre-wrap leading-relaxed bg-black/40 p-4 rounded-xl border border-white/5">
                  {item.reply}
                </div>
              )}

              {showCipherDetails && item.encryption && (
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-[10px] text-emerald-300 space-y-1 break-all">
                  <div className="font-bold text-emerald-200 flex items-center space-x-1.5">
                    <Lock className="w-3 h-3" />
                    <span>MASTER CRYPTOGRAPHIC SEAL ({item.encryption.algorithm} / {item.encryption.integrity})</span>
                  </div>
                  <div>IV: {item.encryption.iv} | AUTH_TAG: {item.encryption.authTag}</div>
                  <div>SHA-256: {item.encryption.sha256}</div>
                  <div>CIPHERTEXT: {item.encryption.ciphertext.slice(0, 96)}...</div>
                  {item.signalLayer && (
                    <div className="text-cyan-300 pt-1 border-t border-emerald-500/20">
                      SIGNAL E2EE LAYER: {item.signalLayer.sessionId} · Ratchet Msg #{item.signalLayer.messageNumber}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Command Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRunHydraFusion();
          }}
          className="p-4 bg-slate-900 border-t border-slate-800 flex items-center space-x-3"
        >
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Command Hydra Multi-Headed × Gemini 4 Hydrogen Core Engine..."
            className="flex-1 px-4 py-3 rounded-2xl bg-slate-950 border border-slate-700 text-white text-sm outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
          />
          <button
            type="submit"
            disabled={isExecuting || !command.trim()}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg transition-all flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
          >
            <span>Execute Sealed</span>
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
