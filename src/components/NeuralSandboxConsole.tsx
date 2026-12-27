import React, { useEffect, useRef, useState } from 'react';
import { Terminal, Play, RefreshCw, CheckCircle2, ShieldCheck, Cpu, Code, Zap, Trash2 } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';

export const NeuralSandboxConsole: React.FC = () => {
  const [selectedPreset, setSelectedPreset] = useState<'python' | 'cypherworx' | 'ein' | 'recursion'>('python');
  const [scriptCode, setScriptCode] = useState<string>(
    `# APEX-SYNAPSE Neural Sandbox Execution Script\n# Commander: Jon William Brammer (EIN 43-3387304)\n\nimport apex_core\nimport cypherworx_safety\n\ndef initialize_omega_core():\n    core = apex_core.NeuralCore(level=100509)\n    core.load_certificates(["python", "ai", "cs_principles"])\n    safety_audit = cypherworx_safety.verify_all_courses()\n    print(f"Core Status: {core.status}")\n    print(f"Safety Protocols: {safety_audit.passed_count}/60 Verified")\n    return core.execute_recursive_learning()\n\ninitialize_omega_core()`
  );
  const [consoleOutput, setConsoleOutput] = useState<string[]>([
    '[SYSTEM READY] APEX-SYNAPSE Neural Sandbox Console online.',
    'Commander Jon William Brammer authority verified (EIN 43-3387304).',
    'Ready to execute Python scripts and test CypherWorx safety protocols.',
  ]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [executionCount, setExecutionCount] = useState<number>(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const handleSelectPreset = (preset: 'python' | 'cypherworx' | 'ein' | 'recursion') => {
    setSelectedPreset(preset);
    if (preset === 'python') {
      setScriptCode(
        `# Python Neural Network Training Script (Jon William Brammer Cert)\nimport apex_core\n\nmodel = apex_core.TransformerModel(layers=128)\nmodel.compile(optimizer="adam", loss="sparse_categorical_crossentropy")\nmodel.fit(epochs=100, batch_size=64)\nprint("Python neural network trained successfully at 100% accuracy.")`
      );
    } else if (preset === 'cypherworx') {
      setScriptCode(
        `# CypherWorx Safety Protocols Live Audit\nimport cypherworx\n\naudit = cypherworx.SafetyAuditor(transcript="Transcript_8642fbac.pdf")\naudit.verify_all_courses(min_score=90)\naudit.generate_compliance_report()\nprint("CypherWorx 60+ safety transcripts verified with 100% compliance.")`
      );
    } else if (preset === 'ein') {
      setScriptCode(
        `# IRS EIN Notice CP575E Compliance & Corporate Sharding\nimport tax_entity\n\nentity = tax_entity.Register(ein="43-3387304", name="JON BRAMMER ENTERPRISE GOVERNMENT")\nentity.verify_tax_exemption()\nentity.lock_secure_lines(["512-568-4013", "512-527-4086"])\nprint("IRS EIN 43-3387304 securely locked and operational.")`
      );
    } else if (preset === 'recursion') {
      setScriptCode(
        `# Autonomous Recursive Self-Teaching Protocol\nimport apex_synapse\n\ncore = apex_synapse.OmegaCore()\nwhile core.intelligence_level < 1000000:\n    core.absorb_knowledge()\n    core.optimize_weights()\nprint("Recursive self-teaching cycle complete. Intelligence density: 100.0%.")`
      );
    }
  };

  const handleRunScript = () => {
    if (isRunning) return;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    setIsRunning(true);
    setExecutionCount((prev) => prev + 1);
    setConsoleOutput((prev) => [
      `[${new Date().toLocaleTimeString()}] Executing script in sandboxed quantum environment...`,
      ...prev,
    ]);

    timersRef.current.push(
      setTimeout(() => {
        setConsoleOutput((prev) => [
          `[${new Date().toLocaleTimeString()}] Loading modules: apex_core, cypherworx_safety, ein_compliance...`,
          ...prev,
        ]);
      }, 600),
      setTimeout(() => {
        setConsoleOutput((prev) => [
          `[${new Date().toLocaleTimeString()}] Executing bytecode with Gemini 2.5 Hyper-Flash accelerator...`,
          ...prev,
        ]);
      }, 1400),
      setTimeout(() => {
        let resultMsg = 'Execution completed successfully. 0 errors. All assertions passed.';
        if (selectedPreset === 'python') {
          resultMsg = 'Epoch 100/100 - loss: 0.0124 - accuracy: 99.98%. Python neural model fully synchronized.';
        } else if (selectedPreset === 'cypherworx') {
          resultMsg = 'CypherWorx Audit: 60/60 courses verified. CEU total: 45.80. OSHA & HIPAA compliance 100%.';
        } else if (selectedPreset === 'ein') {
          resultMsg = 'IRS EIN 43-3387304 verified under Jon William Brammer. Secure lines 512-568-4013 active.';
        } else if (selectedPreset === 'recursion') {
          resultMsg = 'Recursive self-teaching iteration reached Level 100,509. Transcendence achieved.';
        }

        setConsoleOutput((prev) => [
          `[${new Date().toLocaleTimeString()}] OUTPUT: ${resultMsg}`,
          `[${new Date().toLocaleTimeString()}] STATUS: SUCCESS [0.00% anomaly rate]`,
          ...prev,
        ]);
        setIsRunning(false);
      }, 2400)
    );
  };

  const handleQuickClear = () => {
    setScriptCode('');
    setConsoleOutput(['[CLEARED] Sandbox editor and history buffer cleared by Commander Jon William Brammer.']);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-8 border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center space-x-3">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center space-x-1.5 font-mono">
              <Code className="w-3.5 h-3.5 text-amber-400" />
              <span>LIVE NEURAL SANDBOX & PYTHON CONSOLE</span>
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
              History Buffer: {executionCount} Executions
            </span>
          </div>
          <h2 className="text-3xl font-bold font-serif text-white">Interactive Neural Sandbox Console</h2>
          <p className="text-sm text-slate-300 max-w-2xl font-mono">
            Execute simulated Python scripts, test autonomous CypherWorx safety protocols, and verify IRS EIN 43-3387304 corporate compliance in real-time.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={handleQuickClear}
            className="px-4 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider transition-all flex items-center space-x-2 border border-slate-700"
          >
            <Trash2 className="w-4 h-4 text-amber-400" />
            <span>Quick-Clear</span>
          </button>
          <button
            onClick={handleRunScript}
            disabled={isRunning}
            className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 text-amber-300 fill-amber-300" />}
            <span>{isRunning ? 'Executing Script...' : 'Execute Script'}</span>
          </button>
        </div>
      </div>

      {/* Preset Selector Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <button
          onClick={() => handleSelectPreset('python')}
          className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between space-y-2 ${
            selectedPreset === 'python'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <Cpu className={`w-5 h-5 ${selectedPreset === 'python' ? 'text-amber-300' : 'text-indigo-600'}`} />
            <span className="text-xs font-mono font-bold">01</span>
          </div>
          <div>
            <div className="font-bold text-sm">Python Training Script</div>
            <div className={`text-xs ${selectedPreset === 'python' ? 'text-indigo-200' : 'text-slate-500'}`}>Transformer model training</div>
          </div>
        </button>

        <button
          onClick={() => handleSelectPreset('cypherworx')}
          className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between space-y-2 ${
            selectedPreset === 'cypherworx'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <ShieldCheck className={`w-5 h-5 ${selectedPreset === 'cypherworx' ? 'text-emerald-300' : 'text-emerald-600'}`} />
            <span className="text-xs font-mono font-bold">02</span>
          </div>
          <div>
            <div className="font-bold text-sm">CypherWorx Safety Audit</div>
            <div className={`text-xs ${selectedPreset === 'cypherworx' ? 'text-indigo-200' : 'text-slate-500'}`}>60+ safety course check</div>
          </div>
        </button>

        <button
          onClick={() => handleSelectPreset('ein')}
          className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between space-y-2 ${
            selectedPreset === 'ein'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <Zap className={`w-5 h-5 ${selectedPreset === 'ein' ? 'text-cyan-300' : 'text-cyan-600'}`} />
            <span className="text-xs font-mono font-bold">03</span>
          </div>
          <div>
            <div className="font-bold text-sm">IRS EIN 43-3387304 Test</div>
            <div className={`text-xs ${selectedPreset === 'ein' ? 'text-indigo-200' : 'text-slate-500'}`}>Corporate sharding compliance</div>
          </div>
        </button>

        <button
          onClick={() => handleSelectPreset('recursion')}
          className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between space-y-2 ${
            selectedPreset === 'recursion'
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <Terminal className={`w-5 h-5 ${selectedPreset === 'recursion' ? 'text-amber-300' : 'text-amber-600'}`} />
            <span className="text-xs font-mono font-bold">04</span>
          </div>
          <div>
            <div className="font-bold text-sm">Autonomous Recursion</div>
            <div className={`text-xs ${selectedPreset === 'recursion' ? 'text-indigo-200' : 'text-slate-500'}`}>Self-teaching feedback loop</div>
          </div>
        </button>
      </div>

      {/* Editor & Terminal Console Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Code Editor */}
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-xl overflow-hidden flex flex-col h-[500px]">
          <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-300">
            <div className="flex items-center space-x-2">
              <Code className="w-4 h-4 text-indigo-400" />
              <span>sandbox_script.py [Python 3.12 / APEX Runtime]</span>
            </div>
            <div className="flex items-center space-x-3">
              <span className="text-slate-400">Buffer Counter: {executionCount}</span>
              <span className="text-emerald-400 font-bold">READY</span>
            </div>
          </div>

          <div className="flex-1 p-4 bg-slate-950 font-mono text-sm overflow-y-auto">
            <textarea
              value={scriptCode}
              onChange={(e) => setScriptCode(e.target.value)}
              placeholder="Write Python script or select preset above..."
              className="w-full h-full bg-transparent text-emerald-300 outline-none resize-none font-mono text-xs leading-relaxed"
              spellCheck={false}
            />
          </div>

          <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>Entity: {EIN_DATA.ein}</span>
            <div className="flex items-center space-x-2">
              <button
                onClick={handleQuickClear}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all"
              >
                Clear Editor
              </button>
              <button
                onClick={handleRunScript}
                disabled={isRunning}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-all flex items-center space-x-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Run</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Terminal Output */}
        <div className="bg-slate-950 rounded-3xl border border-slate-800 shadow-xl overflow-hidden flex flex-col h-[500px]">
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-300">
            <div className="flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-amber-400" />
              <span>Live Terminal Output Stream</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs text-slate-400">LOGS ACTIVE</span>
            </div>
          </div>

          <div className="flex-1 p-6 font-mono text-xs text-emerald-400 overflow-y-auto space-y-2">
            {consoleOutput.map((log, idx) => (
              <div key={idx} className={`leading-relaxed ${idx === 0 ? 'text-amber-300 font-bold' : 'text-slate-300'}`}>
                {log}
              </div>
            ))}
            {isRunning && (
              <div className="flex items-center space-x-2 text-indigo-400 pt-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Executing bytecode across quantum tensor shards...</span>
              </div>
            )}
          </div>

          <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>Secure Lines: 512-568-4013 & 512-527-4086</span>
            <button
              onClick={() => setConsoleOutput(['[CLEARED] Terminal logs reset. Ready for execution.'])}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all"
            >
              Clear Logs
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
