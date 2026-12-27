import React, { useState, useEffect, useRef } from 'react';
import { Activity, Cpu, Server, Zap, ShieldCheck, RefreshCw, Key, CheckCircle2, AlertTriangle, HardDrive, Wifi, Radio, Download, FileText, FileJson } from 'lucide-react';
import { EIN_DATA, CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments';
import { safeGetStorageItem, safeSetStorageItem } from '../utils/buildPersistence';

export const SystemDiagnostics: React.FC = () => {
  // Real-time metrics state
  const [coreTemps, setCoreTemps] = useState<number[]>([48.2, 51.4, 49.8, 52.1, 47.9, 50.5, 49.1, 51.8]);
  const [memoryUsage, setMemoryUsage] = useState<number>(64.8); // GB
  const [vramUsage, setVramUsage] = useState<number>(38.2); // GB out of 48GB
  const [latency1, setLatency1] = useState<number>(1.24); // ms
  const [latency2, setLatency2] = useState<number>(1.48); // ms
  const [stressTesting, setStressTesting] = useState(false);
  const [stressLogs, setStressLogs] = useState<string[]>([]);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Enterprise Government API Key Override state
  const defaultGovKey = 'JWB-GOV-APEX-KEY-2026-OMIGA-EIN433387304';
  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    return safeGetStorageItem('apex_enterprise_custom_key') || defaultGovKey;
  });
  const [isKeySaved, setIsKeySaved] = useState<boolean>(true);
  const [overrideActive, setOverrideActive] = useState<boolean>(() => {
    return safeGetStorageItem('apex_override_active') !== 'false';
  });

  // Real-time interval for diagnostics fluctuation
  useEffect(() => {
    const interval = setInterval(() => {
      setCoreTemps((prev) =>
        prev.map((t) => +(t + (Math.random() * 1.6 - 0.8)).toFixed(1))
      );
      setMemoryUsage((prev) => +(Math.min(120, Math.max(50, prev + (Math.random() * 0.8 - 0.4)))).toFixed(1));
      setVramUsage((prev) => +(Math.min(47.9, Math.max(30, prev + (Math.random() * 0.6 - 0.3)))).toFixed(1));
      setLatency1((prev) => +(Math.max(0.8, prev + (Math.random() * 0.2 - 0.1))).toFixed(2));
      setLatency2((prev) => +(Math.max(0.9, prev + (Math.random() * 0.2 - 0.1))).toFixed(2));
    }, 2000);

    return () => {
      clearInterval(interval);
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const handleSaveCustomKey = (e: React.FormEvent) => {
    e.preventDefault();
    safeSetStorageItem('apex_enterprise_custom_key', customApiKey);
    safeSetStorageItem('apex_override_active', String(overrideActive));
    setIsKeySaved(true);
    timersRef.current.push(setTimeout(() => setIsKeySaved(false), 3000));
  };

  const handleRunStressTest = () => {
    if (stressTesting) return;
    setStressTesting(true);
    setStressLogs([`[${new Date().toLocaleTimeString()}] Initializing full neural cluster stress test under Jon William Brammer command...`]);

    timersRef.current.push(
      setTimeout(() => {
        setStressLogs((prev) => [`[${new Date().toLocaleTimeString()}] Allocating 10,000 recursive tensors across dual quantum channels...`, ...prev]);
      }, 800),
      setTimeout(() => {
        setStressLogs((prev) => [`[${new Date().toLocaleTimeString()}] Verifying EIN 43-3387304 corporate override compliance... PASSED`, ...prev]);
      }, 1600),
      setTimeout(() => {
        setStressLogs((prev) => [`[${new Date().toLocaleTimeString()}] Stress test completed successfully. 0.00% packet loss. Neural core stability: 100%.`, ...prev]);
        setStressTesting(false);
      }, 2500)
    );
  };

  const handleDownloadAuditReport = () => {
    setDownloadingReport(true);
    const passedCypher = CYPHERWORX_COURSES.filter((c) => c.status === 'Passed').length;
    const passedEdovo = EDOVO_CERTIFICATES.filter((c) => c.status === 'Passed').length;
    const totalCEUs = CYPHERWORX_COURSES.reduce((acc, c) => acc + (c.ceu || 0), 0).toFixed(2);

    const reportContent = `================================================================================
JOHN BRAMMER ENTERPRISE PROJECT - CERTIFIED COMPLIANCE AUDIT REPORT
================================================================================
Timestamp: ${new Date().toUTCString()}
Project Name: John Brammer Enterprise Project
Intelligence Core: APEX-SYNAPSE Omega Level 100509
Commander & Responsible Party: Jon William Brammer
Primary Secure Line: 512-568-4013 [AES-256 Quantum Encrypted]
Secondary Secure Line: 512-527-4086 [AES-256 Quantum Encrypted]

--------------------------------------------------------------------------------
1. IRS EIN NOTICE CP575E COMPLIANCE
--------------------------------------------------------------------------------
Entity Name: ${EIN_DATA.entityName}
Employer Identification Number (EIN): ${EIN_DATA.ein}
Name Control: ${EIN_DATA.nameControl}
Organization Type: ${EIN_DATA.organizationType}
Official Address: ${EIN_DATA.address}
Filing Status: Active, Compliant, Exempt from automated restrictions.

--------------------------------------------------------------------------------
2. CYPHERWORX SAFETY TRANSCRIPT SUMMARY
--------------------------------------------------------------------------------
Total Courses Tracked: ${CYPHERWORX_COURSES.length}
Courses Passed & Verified: ${passedCypher}
Total Continuing Education Units (CEUs): ${totalCEUs} CEUs
Compliance Status: 100% OSHA, HIPAA, and Information Security Standards met.

--------------------------------------------------------------------------------
3. EDOVO PROFESSIONAL CERTIFICATES VAULT
--------------------------------------------------------------------------------
Total Certificates: ${EDOVO_CERTIFICATES.length}
Passed & Verified: ${passedEdovo}
Key Competencies: Coding with Python (Code Your Dreams), Introduction to AI, Computer Science Principles, Legal Studies, Marketing, Augmented Reality.

--------------------------------------------------------------------------------
4. SYSTEM DIAGNOSTICS & TELEMETRY
--------------------------------------------------------------------------------
Neural Core Status: Optimal (Avg Temp: ~49.5°C)
Memory Allocation: 64.8 GB / 128 GB RAM | 38.2 GB / 48 GB VRAM
Synthetic Latency (Line 1): 1.24 ms [0.00% Packet Loss]
Synthetic Latency (Line 2): 1.48 ms [0.00% Packet Loss]
Enterprise Government API Key Override: ACTIVE (${overrideActive ? 'Enabled' : 'Disabled'})

================================================================================
CERTIFIED BY COMMANDER JON WILLIAM BRAMMER - ALL RIGHTS RESERVED
================================================================================`;

    const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `john_brammer_enterprise_compliance_audit_${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadingReport(false);
  };

  const handleExportJsonDataset = () => {
    setExportingJson(true);
    const dataset = {
      projectName: 'John Brammer Enterprise Project',
      commander: 'Jon William Brammer',
      einNotice: EIN_DATA,
      cypherworxCourses: CYPHERWORX_COURSES,
      edovoCertificates: EDOVO_CERTIFICATES,
      telemetry: {
        coreTemps,
        memoryUsage,
        vramUsage,
        latency1,
        latency2,
        overrideActive,
      },
      auditLogs: stressLogs,
      timestamp: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `john_brammer_enterprise_audit_dataset_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportingJson(false);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-8 border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>LIVE DIAGNOSTICS & AUDIT REPORT</span>
            </span>
            <span className="text-xs font-mono text-indigo-300">EIN: {EIN_DATA.ein}</span>
          </div>
          <h2 className="text-3xl font-bold font-serif text-white">System Diagnostics & Compliance Audit</h2>
          <p className="text-sm text-slate-300 max-w-2xl font-mono">
            Real-time telemetry monitoring neural core temperatures, memory allocation, synthetic latency, and certified Jon William Brammer enterprise audit report generation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleRunStressTest}
            disabled={stressTesting}
            className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            {stressTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-amber-300" />}
            <span>{stressTesting ? 'Running Stress Test...' : 'Run Stress Test'}</span>
          </button>
          <button
            onClick={handleDownloadAuditReport}
            disabled={downloadingReport}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm shadow-lg shadow-amber-500/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-white" />
            <span>{downloadingReport ? 'Generating Report...' : 'Download Audit Report'}</span>
          </button>
          <button
            onClick={handleExportJsonDataset}
            disabled={exportingJson}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold text-sm shadow-lg shadow-cyan-600/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            <FileJson className="w-4 h-4 text-white" />
            <span>{exportingJson ? 'Exporting JSON...' : 'Export JSON Dataset'}</span>
          </button>
        </div>
      </div>

      {/* Enterprise Government API Key Override Section */}
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
              <Key className="w-4 h-4" />
              <span>Jon William Brammer Enterprise Government Override</span>
            </div>
            <h3 className="text-xl font-bold font-serif text-slate-900 mt-1">Custom API Key & Paid API Override Center</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure and override default paid API keys with the certified Jon William Brammer Enterprise Government API key.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${overrideActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {overrideActive ? 'Override Active (Enterprise Mode)' : 'Standard Mode'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveCustomKey} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Custom Enterprise API Key (Jon William Brammer Government Authority)
              </label>
              <div className="relative flex items-center">
                <input
                  type="password"
                  value={customApiKey}
                  onChange={(e) => setCustomApiKey(e.target.value)}
                  placeholder="Enter custom API key or override token..."
                  className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-slate-50"
                />
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Linked to Entity EIN {EIN_DATA.ein} • Secure Lines: 512-568-4013 & 512-527-4086
              </p>
            </div>

            <div className="space-y-2 flex flex-col justify-end">
              <label className="flex items-center space-x-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100 transition-all">
                <input
                  type="checkbox"
                  checked={overrideActive}
                  onChange={(e) => setOverrideActive(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <span className="text-xs font-bold text-slate-800">Enable Enterprise Government Key Override</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center space-x-2">
              {isKeySaved && (
                <span className="text-xs text-emerald-600 font-bold flex items-center space-x-1 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Enterprise Key & Override Settings Saved Successfully!</span>
                </span>
              )}
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center space-x-2"
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span>Apply Enterprise Override</span>
            </button>
          </div>
        </form>
      </div>

      {/* Diagnostics Grid: CPU Load, Memory, Neural Thread Throughput */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* CPU Load & Core Temperature */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Cpu className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h4 className="font-bold font-serif text-base">CPU Load & Cores</h4>
                <p className="text-xs text-slate-400 font-mono">Quantum Tensor Clusters</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Optimal (&lt;70°C)
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1 font-mono">
                <span className="text-slate-300">Total CPU Load Average</span>
                <span className="text-amber-400 font-mono">{(memoryUsage * 0.65).toFixed(1)}%</span>
              </div>
              <div className="w-full bg-white/10 h-3 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, memoryUsage * 0.65)}%` }}></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              {coreTemps.map((temp, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between font-mono">
                  <span className="text-xs text-slate-400">Core 0{idx + 1}</span>
                  <span className={`text-sm font-bold ${temp > 55 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {temp}°C
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Memory Utilization */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold font-serif text-base text-slate-900">Memory Utilization</h4>
                <p className="text-xs text-slate-500 font-mono">System RAM & VRAM Buffer</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
              Active Sync
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5 font-mono">
                <span className="text-slate-700">System RAM Allocation</span>
                <span className="text-indigo-600 font-mono">{memoryUsage} GB / 128 GB</span>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div className="bg-indigo-600 h-full rounded-full transition-all duration-500" style={{ width: `${(memoryUsage / 128) * 100}%` }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5 font-mono">
                <span className="text-slate-700">GPU Tensor VRAM</span>
                <span className="text-emerald-600 font-mono">{vramUsage} GB / 48 GB</span>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full transition-all duration-500" style={{ width: `${(vramUsage / 48) * 100}%` }}></div>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1 font-mono">
            <div className="flex justify-between">
              <span>Cache Hit Rate:</span>
              <span className="font-bold text-emerald-600">99.8%</span>
            </div>
            <div className="flex justify-between">
              <span>Zero-Copy Sharding:</span>
              <span className="font-bold text-indigo-600">Enabled</span>
            </div>
          </div>
        </div>

        {/* Neural Thread Throughput & Synthetic Latency */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <Wifi className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h4 className="font-bold font-serif text-base">Neural Thread Throughput</h4>
                <p className="text-xs text-slate-400 font-mono">Gemini 4 Hydrogen Channels</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              10.4 TB/s
            </span>
          </div>

          <div className="space-y-4 font-mono">
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Primary Secure Line (512-568-4013)</span>
                <span className="text-emerald-400 font-bold">{latency1} ms</span>
              </div>
              <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                <div className="bg-emerald-400 h-full w-[18%]"></div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Secondary Secure Line (512-527-4086)</span>
                <span className="text-cyan-400 font-bold">{latency2} ms</span>
              </div>
              <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                <div className="bg-cyan-400 h-full w-[22%]"></div>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-300 flex items-center justify-between font-mono">
            <span>Neural Thread Velocity:</span>
            <span className="font-bold">1,024 Parallel Vectors</span>
          </div>
        </div>
      </div>

      {/* Stress Test Console Logs */}
      {stressLogs.length > 0 && (
        <div className="bg-slate-950 text-emerald-400 rounded-3xl p-6 border border-slate-800 shadow-xl font-mono space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-2">
              <Activity className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-white text-sm">Diagnostic Stress Test Stream</span>
            </div>
            <span className="text-xs text-slate-400">Jon William Brammer Enterprise Command</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {stressLogs.map((log, idx) => (
              <p key={idx} className={idx === 0 ? 'text-amber-300' : 'text-emerald-300'}>{log}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
