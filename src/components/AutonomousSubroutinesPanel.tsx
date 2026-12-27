import React, { useState } from 'react';
import { ShieldCheck, Sliders, CheckCircle2, Lock, RefreshCw, AlertTriangle, Cpu, Terminal, Zap, ShieldAlert } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { safeGetStorageItem, safeSetStorageItem } from '../utils/buildPersistence';

export const AutonomousSubroutinesPanel: React.FC = () => {
  // Threshold state stored in localStorage or defaults
  const [oshaThreshold, setOshaThreshold] = useState<number>(() => {
    return Number(safeGetStorageItem('apex_sub_osha') || 95);
  });
  const [hipaaThreshold, setHipaaThreshold] = useState<number>(() => {
    return Number(safeGetStorageItem('apex_sub_hipaa') || 99);
  });
  const [icsThreshold, setIcsThreshold] = useState<number>(() => {
    return Number(safeGetStorageItem('apex_sub_ics') || 90);
  });
  const [infoSecThreshold, setInfoSecThreshold] = useState<number>(() => {
    return Number(safeGetStorageItem('apex_sub_infosec') || 100);
  });

  const [autoOverrideActive, setAutoOverrideActive] = useState<boolean>(() => {
    return safeGetStorageItem('apex_sub_auto_override') !== 'false';
  });
  const [failSafeMode, setFailSafeMode] = useState<boolean>(() => {
    return safeGetStorageItem('apex_fail_safe_mode') === 'true';
  });
  const [lockdownEngaged, setLockdownEngaged] = useState<boolean>(false);

  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [subroutineLogs, setSubroutineLogs] = useState<string[]>([
    'CypherWorx Autonomous Subroutines initialized.',
    'Safety protocol override thresholds synchronized with Jon William Brammer Enterprise Government.',
    'All 60+ CypherWorx courses bound to real-time threshold monitors.',
  ]);

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    safeSetStorageItem('apex_sub_osha', String(oshaThreshold));
    safeSetStorageItem('apex_sub_hipaa', String(hipaaThreshold));
    safeSetStorageItem('apex_sub_ics', String(icsThreshold));
    safeSetStorageItem('apex_sub_infosec', String(infoSecThreshold));
    safeSetStorageItem('apex_sub_auto_override', String(autoOverrideActive));
    safeSetStorageItem('apex_fail_safe_mode', String(failSafeMode));

    setIsSaved(true);
    setSubroutineLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] Subroutine thresholds updated: OSHA(${oshaThreshold}%), HIPAA(${hipaaThreshold}%), ICS(${icsThreshold}%), InfoSec(${infoSecThreshold}%). Fail-Safe Mode: ${failSafeMode ? 'ARMED' : 'STANDBY'}.`,
      ...prev,
    ]);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleResetDefaults = () => {
    setOshaThreshold(95);
    setHipaaThreshold(99);
    setIcsThreshold(90);
    setInfoSecThreshold(100);
    setAutoOverrideActive(true);
    setFailSafeMode(false);
    setLockdownEngaged(false);
    safeSetStorageItem('apex_fail_safe_mode', 'false');
    setSubroutineLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] Reset all CypherWorx override thresholds and disengaged fail-safe interlocks.`,
      ...prev,
    ]);
  };

  const handleSimulateViolation = () => {
    setLockdownEngaged(true);
    setSubroutineLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] [VIOLATION DETECTED] Simulated CypherWorx safety protocol breach (OSHA / HIPAA threshold exceeded).`,
      `[${new Date().toLocaleTimeString()}] [EMERGENCY LOCKDOWN] Autonomous Fail-Safe Mode engaged. Neural core parameters locked. AES-256 quantum quarantine active.`,
      ...prev,
    ]);
  };

  const handleDisengageLockdown = () => {
    setLockdownEngaged(false);
    setSubroutineLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] [DISENGAGED] Emergency lockdown lifted by Commander Jon William Brammer. Neural core parameters restored.`,
      ...prev,
    ]);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Lockdown Warning Banner */}
      {lockdownEngaged && (
        <div className="bg-red-950 border-2 border-red-500 text-red-100 p-6 rounded-3xl shadow-2xl animate-pulse flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="p-3 rounded-2xl bg-red-600 text-white">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold font-serif uppercase tracking-wider">FAIL-SAFE LOCKDOWN ENGAGED</h3>
              <p className="text-xs text-red-200 font-mono mt-1">
                CypherWorx safety threshold violation detected. Neural core parameters locked under Jon William Brammer Enterprise Government command.
              </p>
            </div>
          </div>
          <button
            onClick={handleDisengageLockdown}
            className="px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg transition-all"
          >
            Disengage Lockdown & Restore
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-8 border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5 font-mono">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>AUTONOMOUS SUBROUTINES & FAIL-SAFE MODE</span>
            </span>
            <span className="text-xs font-mono text-indigo-300">EIN: {EIN_DATA.ein}</span>
          </div>
          <h2 className="text-3xl font-bold font-serif text-white">Autonomous Subroutines & Fail-Safe Control</h2>
          <p className="text-sm text-slate-300 max-w-2xl font-mono">
            Manage real-time CypherWorx safety protocol override thresholds and configure autonomous fail-safe mode interlocks.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={handleResetDefaults}
            className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider transition-all border border-slate-700"
          >
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Autonomous Fail-Safe Mode Dedicated Panel */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 border border-indigo-500/30 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center space-x-3">
            <div className={`p-3 rounded-2xl ${failSafeMode ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold font-serif">Autonomous Fail-Safe Mode Interlock</h3>
              <p className="text-xs text-slate-400 font-mono">Instantly locks neural core parameters upon detecting safety threshold violations.</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={handleSimulateViolation}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all"
            >
              Simulate Violation
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <label className="flex items-center space-x-4 p-5 rounded-2xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-all">
            <input
              type="checkbox"
              checked={failSafeMode}
              onChange={(e) => setFailSafeMode(e.target.checked)}
              className="w-5 h-5 text-indigo-600 rounded border-slate-700 focus:ring-indigo-500 bg-slate-900"
            />
            <div>
              <div className="font-bold text-sm">Enable Autonomous Fail-Safe Interlock Mode</div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">Locks neural parameters automatically on CypherWorx violations.</div>
            </div>
          </label>

          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300 space-y-1.5">
            <div className="flex justify-between">
              <span>Fail-Safe Status:</span>
              <span className={`font-bold ${failSafeMode ? 'text-emerald-400' : 'text-amber-400'}`}>
                {failSafeMode ? 'ARMED & MONITORING' : 'STANDBY'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Lockdown State:</span>
              <span className={`font-bold ${lockdownEngaged ? 'text-red-400 animate-pulse' : 'text-emerald-400'}`}>
                {lockdownEngaged ? 'ENGAGED (LOCKED)' : 'NORMAL'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Threshold Sliders Form */}
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
              <Sliders className="w-4 h-4" />
              <span>Real-Time CypherWorx Safety Protocol Thresholds</span>
            </div>
            <h3 className="text-xl font-bold font-serif text-slate-900 mt-1">Safety Subroutine Threshold Configuration</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust trigger sensitivity for autonomous AI safety monitoring and fail-safe interlocks.
            </p>
          </div>

          <span className={`px-3.5 py-1.5 rounded-full text-xs font-bold font-mono ${autoOverrideActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
            {autoOverrideActive ? 'Auto-Override Shield: ACTIVE' : 'Manual Mode'}
          </span>
        </div>

        <form onSubmit={handleSaveThresholds} className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* OSHA Safety Limit */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>OSHA Safety Compliance Limit</span>
                </span>
                <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-mono text-xs font-bold">
                  {oshaThreshold}%
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                value={oshaThreshold}
                onChange={(e) => setOshaThreshold(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <p className="text-xs text-slate-500 font-mono">
                Governs workplace safety protocols across CypherWorx training modules.
              </p>
            </div>

            {/* HIPAA Privacy Threshold */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                  <Lock className="w-4 h-4 text-indigo-600" />
                  <span>HIPAA Privacy Sensitivity</span>
                </span>
                <span className="px-3 py-1 rounded-xl bg-indigo-100 text-indigo-800 font-mono text-xs font-bold">
                  {hipaaThreshold}%
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                value={hipaaThreshold}
                onChange={(e) => setHipaaThreshold(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <p className="text-xs text-slate-500 font-mono">
                Ensures strict data confidentiality and authorized access boundaries.
              </p>
            </div>

            {/* ICS-100 Incident Command Alert */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Incident Command (ICS-100) Sensitivity</span>
                </span>
                <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-800 font-mono text-xs font-bold">
                  {icsThreshold}%
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                value={icsThreshold}
                onChange={(e) => setIcsThreshold(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <p className="text-xs text-slate-500 font-mono">
                Controls automated incident response and command hierarchy routing.
              </p>
            </div>

            {/* Information Security Encryption */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                  <Cpu className="w-4 h-4 text-cyan-600" />
                  <span>Information Security Encryption Enforcer</span>
                </span>
                <span className="px-3 py-1 rounded-xl bg-cyan-100 text-cyan-800 font-mono text-xs font-bold">
                  {infoSecThreshold}%
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                value={infoSecThreshold}
                onChange={(e) => setInfoSecThreshold(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <p className="text-xs text-slate-500 font-mono">
                Enforces AES-256 quantum encryption across all secure channels.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <label className="flex items-center space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoOverrideActive}
                onChange={(e) => setAutoOverrideActive(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
              />
              <span className="text-xs font-bold text-slate-800 font-mono">
                Enable Autonomous CypherWorx Override Shield Enforcement
              </span>
            </label>

            <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
              {isSaved && (
                <span className="text-xs text-emerald-600 font-bold flex items-center space-x-1 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Subroutine Thresholds & Fail-Safe Saved!</span>
                </span>
              )}
              <button
                type="submit"
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-2"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                <span>Apply Subroutine Thresholds</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Subroutine Execution Logs */}
      <div className="bg-slate-950 text-emerald-400 rounded-3xl p-6 border border-slate-800 shadow-xl font-mono space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center space-x-2">
            <Terminal className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-white text-sm">Autonomous Subroutines Event Stream</span>
          </div>
          <span className="text-xs text-slate-400">Jon William Brammer Enterprise Command</span>
        </div>
        <div className="space-y-1.5 text-xs">
          {subroutineLogs.map((log, idx) => (
            <p key={idx} className={idx === 0 ? 'text-amber-300 font-bold' : 'text-slate-300'}>{log}</p>
          ))}
        </div>
      </div>
    </div>
  );
};
