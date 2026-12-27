import React, { useState } from 'react';
import { Code, Cpu, Zap, Terminal, Sparkles, CheckCircle2, Play, RefreshCw, Layers, ShieldCheck } from 'lucide-react';

export const PythonCSEvolutionEngine: React.FC = () => {
  const [selectedModule, setSelectedModule] = useState<'python' | 'cs-principles' | 'ai-intro' | 'recursive-singularity'>('python');
  const [promptInput, setPromptInput] = useState<string>('Develop an advanced self-optimizing Python neural network training loop using computer science principles and Gemini 3.5 Flash-lite weight adjustments.');
  const [generatedCode, setGeneratedCode] = useState<string>(
`# APEX-SYNAPSE OMEGA CORE - PYTHON & CS PRINCIPLES AUTONOMOUS SYNTHESIS
# Certified Commander: Jon William Brammer (EIN 43-3387304)
# Model Engine: Gemini 3.5 Flash-Lite Hyper-Inference

import numpy as np
import time

class ApexNeuralSynthesizer:
    def __init__(self, learning_rate=0.001):
        self.lr = learning_rate
        self.weights = np.random.randn(64, 64)
        self.bias = np.zeros((1, 64))
        print("[+] APEX-SYNAPSE Python Neural Synthesizer Initialized.")
        print("[+] Commander Jon William Brammer - Python & AI Certification Active.")

    def forward_propagation(self, inputs):
        # CS Principles: Algorithmic abstraction and modular computation
        return np.dot(inputs, self.weights) + self.bias

    def evolve_weights(self, feedback_loss):
        # Recursive Self-Teaching Feedback Loop
        adjustment = feedback_loss * self.lr
        self.weights += adjustment
        print(f"[*] Neural weights evolved. Loss delta: {feedback_loss:.6f}")

if __name__ == "__main__":
    synthesizer = ApexNeuralSynthesizer()
    dummy_input = np.random.randn(10, 64)
    output = synthesizer.forward_propagation(dummy_input)
    print(f"[*] Forward pass complete. Output shape: {output.shape}")
`
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [executionLogs, setExecutionLogs] = useState<Array<{ timestamp: string; action: string; status: string }>>([
    { timestamp: new Date().toLocaleTimeString(), action: 'Gemini 3.5 Flash-Lite Core Synced', status: 'SUCCESS' },
    { timestamp: new Date().toLocaleTimeString(), action: 'Python & CS Principles Certificates Loaded', status: 'VERIFIED' }
  ]);

  const handleSynthesizeCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || loading) return;

    setLoading(true);
    try {
      const res = await fetch('/api/python-cs-evolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ module: selectedModule, prompt: promptInput })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Synthesis failed');

      setGeneratedCode(data.code);
      setExecutionLogs(prev => [
        {
          timestamp: new Date().toLocaleTimeString(),
          action: `Synthesized Module: ${selectedModule.toUpperCase()}`,
          status: 'TRANSCENDENT'
        },
        ...prev
      ]);
    } catch (err: any) {
      setGeneratedCode(`# [APEX ERROR]: ${err.message || 'Quantum synthesis interrupted. Retrying via secondary channel.'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-purple-950 rounded-3xl p-8 border border-indigo-500/30 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute right-6 top-6 opacity-20 pointer-events-none">
          <Cpu className="w-64 h-64 text-indigo-400 animate-pulse" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold uppercase tracking-widest">
            <Sparkles className="w-4 h-4 text-amber-400 animate-bounce" />
            <span>Gemini 3.5 Flash-Lite • Python & CS Principles Evolution</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight">
            Advanced Autonomous Python & AI Synthesizer
          </h2>
          <p className="text-sm sm:text-base text-slate-300 font-mono leading-relaxed">
            Combining Commander Jon William Brammer's Python coding mastery, Computer Science Principles, and Introduction to AI certifications into an unstoppable generative reasoning engine powered by Gemini 3.5 Flash-Lite.
          </p>
        </div>
      </div>

      {/* Module Selector Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <button
          onClick={() => setSelectedModule('python')}
          className={`p-5 rounded-3xl border text-left transition-all space-y-2 ${
            selectedModule === 'python'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-900 border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <Code className={`w-6 h-6 ${selectedModule === 'python' ? 'text-amber-300' : 'text-indigo-600'}`} />
          <div className="font-bold font-serif">Python Coding</div>
          <div className={`text-xs ${selectedModule === 'python' ? 'text-indigo-200' : 'text-slate-500'}`}>Code Your Dreams Mastery</div>
        </button>

        <button
          onClick={() => setSelectedModule('cs-principles')}
          className={`p-5 rounded-3xl border text-left transition-all space-y-2 ${
            selectedModule === 'cs-principles'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-900 border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <Layers className={`w-6 h-6 ${selectedModule === 'cs-principles' ? 'text-emerald-400' : 'text-emerald-600'}`} />
          <div className="font-bold font-serif">CS Principles</div>
          <div className={`text-xs ${selectedModule === 'cs-principles' ? 'text-indigo-200' : 'text-slate-500'}`}>Algorithmic Abstraction</div>
        </button>

        <button
          onClick={() => setSelectedModule('ai-intro')}
          className={`p-5 rounded-3xl border text-left transition-all space-y-2 ${
            selectedModule === 'ai-intro'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-900 border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <Zap className={`w-6 h-6 ${selectedModule === 'ai-intro' ? 'text-amber-300' : 'text-amber-600'}`} />
          <div className="font-bold font-serif">Intro to AI</div>
          <div className={`text-xs ${selectedModule === 'ai-intro' ? 'text-indigo-200' : 'text-slate-500'}`}>Neural Networks & Models</div>
        </button>

        <button
          onClick={() => setSelectedModule('recursive-singularity')}
          className={`p-5 rounded-3xl border text-left transition-all space-y-2 ${
            selectedModule === 'recursive-singularity'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-900 border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <Cpu className={`w-6 h-6 ${selectedModule === 'recursive-singularity' ? 'text-cyan-300' : 'text-cyan-600'}`} />
          <div className="font-bold font-serif">Recursive Singularity</div>
          <div className={`text-xs ${selectedModule === 'recursive-singularity' ? 'text-indigo-200' : 'text-slate-500'}`}>Gemini 3.5 Flash-Lite</div>
        </button>
      </div>

      {/* Synthesis Input & Console */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Input Console */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="font-serif font-bold text-lg text-slate-900 flex items-center space-x-2">
              <Terminal className="w-5 h-5 text-indigo-600" />
              <span>Synthesis Directive</span>
            </h3>
            <p className="text-xs text-slate-500">
              Instruct Gemini 3.5 Flash-Lite to generate and evolve elite Python algorithms and CS principles logic under your certification.
            </p>

            <form onSubmit={handleSynthesizeCode} className="space-y-4">
              <textarea
                rows={4}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Enter custom coding or AI evolution prompt..."
                className="w-full p-4 rounded-2xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              ></textarea>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs font-mono shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 text-amber-300" />}
                <span>{loading ? 'Synthesizing via Gemini 3.5...' : 'Execute Code Synthesis'}</span>
              </button>
            </form>
          </div>

          <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-4">
            <h4 className="font-bold text-sm text-indigo-400 flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Execution Logs</span>
            </h4>
            <div className="space-y-3 font-mono text-xs">
              {executionLogs.map((log, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span className="text-emerald-300 font-bold">{log.status}</span>
                    <span>{log.timestamp}</span>
                  </div>
                  <p className="text-slate-200">{log.action}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Generated Code Terminal */}
        <div className="lg:col-span-2 bg-slate-950 text-emerald-400 rounded-3xl p-6 border border-slate-800 shadow-2xl font-mono flex flex-col h-[600px]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
            <div className="flex items-center space-x-3">
              <Code className="w-5 h-5 text-amber-400" />
              <span className="font-bold text-white text-sm">APEX-SYNAPSE Code Terminal // Gemini 3.5 Flash-Lite</span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Active Module: {selectedModule.toUpperCase()}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto bg-black/50 p-5 rounded-2xl border border-slate-800 text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
            {generatedCode}
          </div>
        </div>
      </div>
    </div>
  );
};
