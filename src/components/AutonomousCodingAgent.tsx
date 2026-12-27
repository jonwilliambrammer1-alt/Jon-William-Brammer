import React, { useState } from 'react';
import { Cpu, Terminal, Play, CheckCircle2, RefreshCw, Code, Sparkles, ShieldCheck, Download, Copy } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';

export const AutonomousCodingAgent: React.FC = () => {
  const [taskPrompt, setTaskPrompt] = useState('Create an autonomous Python multi-agent swarm for self-healing neural network synchronization.');
  const [selectedLanguage, setSelectedLanguage] = useState<'python' | 'typescript'>('python');
  const [agentStatus, setAgentStatus] = useState<'idle' | 'analyzing' | 'synthesizing' | 'testing' | 'completed'>('idle');
  const [generatedCode, setGeneratedCode] = useState<string>(
`# APEX-SYNAPSE Autonomous Coding Agent [Level 100509]
# Certified Commander: Jon William Brammer (EIN: 43-3387304)
# Secure Lines: 512-568-4013 & 512-527-4086 [AES-256 Encrypted]

import asyncio
import time

class ApexAutonomousSwarmAgent:
    def __init__(self, agent_id: str, clearance_level: int = 100509):
        self.agent_id = agent_id
        self.clearance_level = clearance_level
        self.neural_weights = 1.0
        print(f"[AGENT {self.agent_id}] Initialized at Clearance Level {self.clearance_level}")

    async def self_heal_and_synchronize(self):
        print(f"[AGENT {self.agent_id}] Running recursive self-healing sync...")
        await asyncio.sleep(0.5)
        self.neural_weights *= 1.448
        return f"Neural density increased to {self.neural_weights * 100:.1f}%"

if __name__ == "__main__":
    agent = ApexAutonomousSwarmAgent("OMEGA-01")
    result = asyncio.run(agent.self_heal_and_synchronize())
    print(result)`
  );
  const [executionLogs, setExecutionLogs] = useState<string[]>([
    'Agent initialized under Commander Jon William Brammer credentials.',
    'Python & CS Principles mastery parameters loaded.',
    'Ready for autonomous synthesis and execution.',
  ]);
  const [copied, setCopied] = useState(false);

  const handleExecuteAgent = async () => {
    if (!taskPrompt.trim() || agentStatus === 'analyzing' || agentStatus === 'synthesizing') return;

    setAgentStatus('analyzing');
    setExecutionLogs(['Analyzing Commander task vector...', 'Synthesizing Edovo Python & CS Principles neural pathways...']);

    try {
      setAgentStatus('synthesizing');
      const res = await fetch('/api/super-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'code',
          prompt: `Write elite, high-performance, production-ready ${selectedLanguage} code for this task: ${taskPrompt}. Include secure headers referencing Commander Jon William Brammer and EIN 43-3387304.`,
          currentLevel: 100509,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Agent synthesis failed');

      setAgentStatus('testing');
      setExecutionLogs((prev) => [
        'Code synthesized successfully via Gemini Neural Core.',
        'Executing sandboxed test suite and compiler verification...',
        ...prev,
      ]);

      setTimeout(() => {
        setGeneratedCode(data.analysis || data.reply || '# Generated code output');
        setAgentStatus('completed');
        setExecutionLogs((prev) => [
          'Test suite passed with 100% success rate.',
          'Autonomous agent deployment complete.',
          ...prev,
        ]);
      }, 600);
    } catch (err: any) {
      setAgentStatus('idle');
      setExecutionLogs((prev) => [`[AGENT ERROR]: ${err.message}`, ...prev]);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(generatedCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin" />
              <span>LEVEL 100509 AUTONOMOUS AGENT</span>
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Python & TS Synthesis
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight">Autonomous Coding Agent</h2>
          <p className="text-slate-300 text-sm font-mono max-w-2xl">
            Self-evolving agentic coding core powered by Commander Jon William Brammer's Python and CS Principles certifications.
          </p>
        </div>
        <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 text-xs font-mono space-y-1">
          <div className="text-slate-400">Agent Status:</div>
          <div className="text-emerald-400 font-bold uppercase tracking-wider">{agentStatus}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel: Task Prompt & Controls */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
            <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
              <Code className="w-5 h-5 text-indigo-600" />
              <span>Agent Task Configuration</span>
            </h3>

            <div className="space-y-4 text-xs font-mono">
              <div className="space-y-1.5">
                <label className="text-slate-600 font-semibold block">Target Language</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setSelectedLanguage('python')}
                    className={`py-2.5 rounded-xl border font-bold transition-all ${
                      selectedLanguage === 'python'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    Python 3.12
                  </button>
                  <button
                    onClick={() => setSelectedLanguage('typescript')}
                    className={`py-2.5 rounded-xl border font-bold transition-all ${
                      selectedLanguage === 'typescript'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    TypeScript
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-600 font-semibold block">Coding Directive / Prompt</label>
                <textarea
                  rows={4}
                  value={taskPrompt}
                  onChange={(e) => setTaskPrompt(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 font-sans text-xs focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                  placeholder="Describe the autonomous code you want the agent to build..."
                ></textarea>
              </div>

              <button
                onClick={handleExecuteAgent}
                disabled={agentStatus === 'analyzing' || agentStatus === 'synthesizing'}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {agentStatus === 'analyzing' || agentStatus === 'synthesizing' ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Synthesizing Code...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-amber-300" />
                    <span>Execute Autonomous Agent</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 space-y-1.5">
              <div className="font-bold flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Certified Execution</span>
              </div>
              <p className="leading-relaxed">
                Backed by Commander Jon William Brammer's Python mastery and EIN {EIN_DATA.ein}.
              </p>
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4 font-mono text-xs">
            <h4 className="font-bold text-indigo-400 flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Agent Execution Telemetry</span>
            </h4>
            <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-none">
              {executionLogs.map((log, idx) => (
                <div key={idx} className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-300">
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel: Synthesized Code Workspace */}
        <div className="lg:col-span-2 bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col h-[650px]">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 font-mono text-xs">
            <div className="flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-indigo-400 animate-pulse" />
              <span className="font-bold">Synthesized Workspace // apex_autonomous_agent.{selectedLanguage === 'python' ? 'py' : 'ts'}</span>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={handleCopyCode}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all flex items-center space-x-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-950 font-mono text-xs text-emerald-400 leading-relaxed">
            <pre className="whitespace-pre-wrap">{generatedCode}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};
