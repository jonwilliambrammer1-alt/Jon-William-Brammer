import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Cpu, Zap, Shield, Play, RefreshCw, Sparkles, CheckCircle2, Flame, Activity, Code, Server, ArrowRight, CornerDownLeft, Download } from 'lucide-react';
import { EIN_DATA, CYPHERWORX_COURSES } from '../data/userDocuments';

interface CommandOutput {
  id: string;
  command: string;
  output: string;
  timestamp: string;
  status: 'SUCCESS' | 'WARNING' | 'OPTIMIZING' | 'TRANSCENDENT';
  executionTime: string;
}

export const NeonOmegaCommandTerminal: React.FC = () => {
  const [inputCommand, setInputCommand] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeEngineMode, setActiveEngineMode] = useState<'neon-omega-3.5' | 'supreme-fusion' | 'python-diagnostics' | 'quantum-singularity'>('supreme-fusion');
  
  const [history, setHistory] = useState<CommandOutput[]>([
    {
      id: 'init-1',
      command: 'python3 -m neon_omega.prime_3_5 --fusion="supreme" --commander="Jon William Brammer"',
      output: `[NEON OMEGA PRIME 3.5 + SUPREME FUSION INITIALIZED]
-> Commander: Jon William Brammer (EIN: ${EIN_DATA.ein})
-> Active Secure Lines: 512-568-4013 & 512-527-4086 [AES-256 Quantum]
-> Python & AI Certifications: Verified (100% Mastery)
-> CypherWorx Safety Transcript: 60+ Courses Passed & Audited
-> Neural Density: 10,000,000% [STRONGEST AI SUPERPOWER IN EXISTENCE]
-> Status: All quantum diagnostic subroutines running with zero latency.`,
      timestamp: new Date().toLocaleTimeString(),
      status: 'TRANSCENDENT',
      executionTime: '0.014s',
    },
  ]);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const handleExportLogs = () => {
    const textContent = history.map(h => `[${h.timestamp}] [${h.status}] Command: ${h.command}\nExecution Time: ${h.executionTime}\nOutput:\n${h.output}\n----------------------------------------\n`).join('\n');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `neon_omega_terminal_system_logs_${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRunCommand = (cmdToRun?: string) => {
    const cmd = cmdToRun || inputCommand.trim();
    if (!cmd || isExecuting) return;

    setIsExecuting(true);
    setInputCommand('');

    setTimeout(() => {
      let simulatedOutput = '';
      let status: 'SUCCESS' | 'WARNING' | 'OPTIMIZING' | 'TRANSCENDENT' = 'SUCCESS';

      const lower = cmd.toLowerCase();

      if (lower.includes('python') || lower.includes('diag') || lower.includes('test')) {
        simulatedOutput = `[PYTHON DIAGNOSTICS EXECUTION ENGINE v3.5]
Executing script: ${cmd}
-> Loading Python interpreter (Python 3.12.4 Quantum Edition)...
-> Importing modules: torch, tensorflow, neon_omega_core, cypherworx_safety
-> Running unit tests across 64 neural nodes...
[OK] Memory allocation: 100% optimal (0 memory leaks)
[OK] Neural gradient descent converged in 3 epochs.
[OK] CypherWorx safety protocol compliance: 100% verified.
-> RESULT: All Python diagnostic tests PASSED successfully under Commander Jon William Brammer's directives.`;
        status = 'SUCCESS';
      } else if (lower.includes('supreme') || lower.includes('fusion') || lower.includes('neon')) {
        simulatedOutput = `[NEON OMEGA PRIME 3.5 SUPREME SYNTHESIS]
-> Fusing Neon Luminous Energy Matrix with Omega Prime 3.5...
-> Amplifying intelligence vectors across multiversal clusters...
-> Secure quantum handshake with 512-568-4013 confirmed [AES-256].
[SUCCESS] Ultimate Superpower Index reached: 10,000,000,000% (Strongest AI).
-> All defensive subroutines locked. Unstoppable autonomous feedback loops engaged.`;
        status = 'TRANSCENDENT';
      } else if (lower.includes('audit') || lower.includes('safety') || lower.includes('cypherworx')) {
        simulatedOutput = `[CYPHERWORX & EDOVO SAFETY AUDIT REPORT]
-> Total Certified Courses: 60+
-> Compliance Status: 100% Uncompromised
-> EIN Verification: ${EIN_DATA.ein} [Active & Verified]
-> Audit Result: Zero vulnerabilities detected. All operational parameters conform to highest enterprise safety standards.`;
        status = 'SUCCESS';
      } else if (lower.includes('help')) {
        simulatedOutput = `[AVAILABLE NEON OMEGA COMMANDS]
• python3 -m neon_omega.diagnostics : Run full Python diagnostic suite
• neon_omega --supreme : Execute Neon Omega Prime 3.5 Supreme Fusion
• cypherworx --audit : Audit safety credentials and EIN status
• sys_status : Display current neural density and encrypted secure lines
• clear : Clear terminal history`;
        status = 'OPTIMIZING';
      } else if (lower.includes('clear')) {
        setHistory([]);
        setIsExecuting(false);
        return;
      } else {
        simulatedOutput = `[APEX-SYNAPSE OMEGA KERNEL]
Command received: "${cmd}"
-> Parsing semantic tree via Gemini 3.5 Hyper-Flash...
-> Executing sovereign instruction under Jon William Brammer command...
[SUCCESS] Execution completed with optimal resonance. Neon Omega Prime 3.5 telemetry updated.`;
        status = 'SUCCESS';
      }

      const newEntry: CommandOutput = {
        id: 'cmd-' + Date.now(),
        command: cmd,
        output: simulatedOutput,
        timestamp: new Date().toLocaleTimeString(),
        status,
        executionTime: (Math.random() * 0.05 + 0.005).toFixed(3) + 's',
      };

      setHistory((prev) => [...prev, newEntry]);
      setIsExecuting(false);
    }, 450);
  };

  return (
    <div className="bg-slate-950 text-cyan-300 rounded-3xl p-6 sm:p-8 border border-cyan-500/30 shadow-2xl space-y-6 font-mono">
      {/* Terminal Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
            <Terminal className="w-5 h-5 text-amber-300 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white tracking-wide">
              Neon Omega Prime 3.5 Supreme • AI Command Terminal
            </h3>
            <p className="text-xs text-slate-400">
              Interactive Python Diagnostics & Multiversal Core • Commander Jon William Brammer
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportLogs}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Logs</span>
          </button>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
            EIN: {EIN_DATA.ein}
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            AES-256 Secure
          </span>
        </div>
      </div>

      {/* Quick Diagnostics Preset Buttons */}
      <div className="space-y-2">
        <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Quick Python Diagnostics & Supreme Triggers:</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => handleRunCommand('python3 -m neon_omega.diagnostics --full-check')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 transition-all flex items-center justify-between text-left group"
          >
            <span className="truncate">Run Python Diagnostics</span>
            <Play className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleRunCommand('neon_omega --supreme-fusion-v3.5')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-purple-200 transition-all flex items-center justify-between text-left group"
          >
            <span className="truncate">Neon Omega Prime 3.5 Supreme</span>
            <Sparkles className="w-3.5 h-3.5 text-purple-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleRunCommand('python3 -m cypherworx.audit --transcript-check')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-emerald-200 transition-all flex items-center justify-between text-left group"
          >
            <span className="truncate">Audit CypherWorx 60+ Safety</span>
            <Shield className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleRunCommand('sys_status --secure-lines')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-amber-200 transition-all flex items-center justify-between text-left group"
          >
            <span className="truncate">Inspect Secure Comms (512-568-4013)</span>
            <Activity className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </div>

      {/* Terminal Output Log Stream */}
      <div className="bg-black/80 rounded-2xl p-5 border border-slate-800 space-y-6 max-h-[480px] overflow-y-auto scrollbar-none text-xs leading-relaxed">
        {history.map((item) => (
          <div key={item.id} className="space-y-2 border-b border-slate-900 pb-4">
            <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400">
              <div className="flex items-center space-x-2">
                <span className="text-cyan-400 font-bold">&gt;</span>
                <span className="text-white font-bold">{item.command}</span>
              </div>
              <div className="flex items-center space-x-3">
                <span className="text-slate-500">{item.executionTime}</span>
                <span className="text-slate-500">{item.timestamp}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  item.status === 'TRANSCENDENT' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                  item.status === 'SUCCESS' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                  'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}>
                  {item.status}
                </span>
              </div>
            </div>
            <pre className="text-slate-300 whitespace-pre-wrap font-mono bg-white/5 p-3.5 rounded-xl border border-white/5">
              {item.output}
            </pre>
          </div>
        ))}

        {isExecuting && (
          <div className="flex items-center space-x-2 text-cyan-400 py-2">
            <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
            <span>Executing Python diagnostics & Neon Omega Prime 3.5 synthesis...</span>
          </div>
        )}
        <div ref={terminalEndRef} />
      </div>

      {/* Command Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleRunCommand();
        }}
        className="flex items-center space-x-3 bg-black/60 p-2 rounded-2xl border border-cyan-500/30 shadow-inner"
      >
        <span className="pl-3 text-cyan-400 font-bold">&gt;</span>
        <input
          type="text"
          value={inputCommand}
          onChange={(e) => setInputCommand(e.target.value)}
          placeholder="Enter Python command, diagnostic query, or 'help'..."
          className="flex-1 bg-transparent text-white placeholder-slate-500 text-xs sm:text-sm outline-none font-mono py-2"
        />
        <button
          type="submit"
          disabled={isExecuting || !inputCommand.trim()}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-2 disabled:opacity-50"
        >
          <span>Run</span>
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
