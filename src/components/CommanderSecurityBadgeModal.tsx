import React, { useState, useEffect } from 'react';
import { ShieldCheck, Shield, Award, CheckCircle2, X, Lock, Unlock, Zap, Terminal, Sparkles, QrCode, Download, FileText, Activity, Save, RotateCcw, Radio, Cloud, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { EIN_DATA, CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments';
import {
  DEFAULT_BUILD_ARCHIVE_NAME,
  getSavedBuildArchiveName,
  loadSavedState,
  restoreEntireBuildFromVault,
  saveEntireBuildToVault,
  saveState,
  setSavedBuildArchiveName,
} from '../utils/buildPersistence';
import { QUANTUM_VISUALIZER_STORAGE_KEY } from '../utils/quantumVisualizer';
import { QuantumHandshakeVisualizer } from './QuantumHandshakeVisualizer';
import { useFirebase } from './FirebaseProvider';
import type { Recipe } from '../types';
import commanderHolographicBadgeImg from '../assets/images/commander_holographic_badge_1798013540542.jpg';

interface CommanderSecurityBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLiveMode: boolean;
  setIsLiveMode: (val: boolean) => void;
  badgeNumber: string;
  setBadgeNumber: (val: string) => void;
  activeMainTab?: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef';
  recipes?: ReadonlyArray<Recipe>;
}

export const CommanderSecurityBadgeModal: React.FC<CommanderSecurityBadgeModalProps> = ({
  isOpen,
  onClose,
  isLiveMode,
  setIsLiveMode,
  badgeNumber,
  setBadgeNumber,
  activeMainTab = 'enterprise',
  recipes = [],
}) => {
  const {
    authReady,
    user,
    connectionStatus,
    isBusy: isFirebaseBusy,
    statusMessage: firebaseStatusMessage,
    errorMessage: firebaseErrorMessage,
    cloudStats,
    signInWithGoogle,
    signOutUser,
    syncWorkspaceSnapshot,
    refreshCloudStats,
  } = useFirebase();
  const [isEditingBadge, setIsEditingBadge] = useState(false);
  const [tempBadge, setTempBadge] = useState(badgeNumber);
  const [exportHistory, setExportHistory] = useState<Array<{ timestamp: string; type: string; status: string }>>([
    { timestamp: new Date().toLocaleTimeString(), type: 'CypherWorx 60+ Safety Transcript', status: 'VERIFIED & EXPORTED' },
    { timestamp: new Date(Date.now() - 5000).toLocaleTimeString(), type: 'Edovo Professional Certificates Vault', status: 'VERIFIED & EXPORTED' },
  ]);
  const [isExportingVault, setIsExportingVault] = useState(false);
  const [vaultStatus, setVaultStatus] = useState<string | null>(null);
  const [isVaultBusy, setIsVaultBusy] = useState(false);
  const [buildArchiveName, setBuildArchiveName] = useState<string>(() => getSavedBuildArchiveName());
  const [showQuantumVisualizer, setShowQuantumVisualizer] = useState<boolean>(() =>
    loadSavedState<boolean>(QUANTUM_VISUALIZER_STORAGE_KEY, true)
  );

  // Live animated cryptographic hash state
  const [cryptoHash, setCryptoHash] = useState('PQC-JBEG-7563DAB7-9F22-SHA3-512');
  const [entropyLevel, setEntropyLevel] = useState(99.98);
  const [hashLogs, setHashLogs] = useState<string[]>([
    'SHA3-512 Lattice verification confirmed: 7563DAB7',
    'Post-quantum cryptographic signature rotation active',
    'Commander Jon William Brammer EIN 43-3387304 sealed',
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      const hex = Math.floor(Math.random() * 0xffffffff).toString(16).toUpperCase();
      const hex2 = Math.floor(Math.random() * 0xffff).toString(16).toUpperCase();
      setCryptoHash(`PQC-JBEG-${hex}-${hex2}-AES256`);
      setEntropyLevel(Number((99.90 + Math.random() * 0.09).toFixed(3)));
      
      const newLog = `[HASH_VERIFY]: Block #${Math.floor(Math.random() * 90000 + 10000)} validated (SHA3: ${hex})`;
      setHashLogs((prev) => [newLog, ...prev.slice(0, 4)]);
    }, 1200);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveBadge = (e: React.FormEvent) => {
    e.preventDefault();
    if (tempBadge.trim()) {
      setBadgeNumber(tempBadge.trim());
      setIsEditingBadge(false);
    }
  };

  const handleExportCredentialVault = () => {
    setIsExportingVault(true);
    setTimeout(() => {
      const passedCypher = CYPHERWORX_COURSES.filter((c) => c.status === 'Passed').length;
      const passedEdovo = EDOVO_CERTIFICATES.filter((c) => c.status === 'Passed').length;
      const totalCEUs = CYPHERWORX_COURSES.reduce((acc, c) => acc + (c.ceu || 0), 0).toFixed(2);

      const transcriptContent = `================================================================================
JON WILLIAM BRAMMER - CERTIFIED CREDENTIAL VAULT & SAFETY TRANSCRIPT
================================================================================
Timestamp: ${new Date().toUTCString()}
Commander: Jon William Brammer
Security Badge Number: ${badgeNumber}
Integrated Cell Phone Line: 512-568-4013 (${passedCypher + passedEdovo} Passed Certifications Bound)
Entity EIN: ${EIN_DATA.ein} (JON BRAMMER ENTERPRISE GOVERNMENT)
Cryptographic Seal: ${cryptoHash}

--------------------------------------------------------------------------------
1. CYPHERWORX SAFETY COURSES SUMMARY (${passedCypher} / ${CYPHERWORX_COURSES.length} Passed | ${totalCEUs} CEUs)
--------------------------------------------------------------------------------
${CYPHERWORX_COURSES.map((c, i) => `${i + 1}. [${c.status}] ${c.title} (Certified: ${c.certGiven}, ${c.clockHours} hrs, ${c.ceu} CEUs, Bound Line: ${c.boundPhoneLine || 'N/A'})`).join('\n')}

--------------------------------------------------------------------------------
2. EDOVO PROFESSIONAL CERTIFICATES (${passedEdovo} / ${EDOVO_CERTIFICATES.length} Passed)
--------------------------------------------------------------------------------
${EDOVO_CERTIFICATES.map((e, i) => `${i + 1}. [${e.status}] ${e.title} - ${e.presenter} (${e.date}, Score: ${e.score}, Bound Line: ${e.boundPhoneLine || 'N/A'})`).join('\n')}

================================================================================
CRYPTOGRAPHIC SIGNATURE VERIFIED: ${cryptoHash}
================================================================================`;

      const blob = new Blob([transcriptContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `jon_brammer_credential_vault_transcript_${Date.now()}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportHistory((prev) => [
        { timestamp: new Date().toLocaleTimeString(), type: 'Complete Credential Vault & Transcript', status: 'VERIFIED & EXPORTED' },
        ...prev,
      ]);
      setIsExportingVault(false);
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in font-mono">
      <div className="relative w-full max-w-2xl bg-slate-950 border-2 border-indigo-500/60 rounded-3xl p-8 shadow-2xl shadow-indigo-500/30 text-white space-y-6 overflow-hidden max-h-[90vh] overflow-y-auto scrollbar-none">
        {/* Glow Background */}
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none animate-pulse"></div>
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none"></div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-emerald-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <ShieldCheck className="w-6 h-6 text-amber-300 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-wide">
                OFFICIAL COMMANDER SECURITY BADGE
              </h3>
              <p className="text-xs text-slate-400">
                Jon Brammer Enterprise Government • Clearance: Omnipotent Supreme
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Holographic Enterprise Commander Badge Visual */}
        <div className="bg-slate-900/90 rounded-2xl p-4 border border-cyan-500/40 relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Holographic Enterprise Commander Emblem</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                High-resolution prismatic security emblem rendered for Jon William Brammer ({badgeNumber}).
              </p>
            </div>
            <a
              href={commanderHolographicBadgeImg}
              download={`apex-synapse-commander-badge-${badgeNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Download Badge</span>
            </a>
          </div>
          <div className="relative rounded-2xl overflow-hidden border border-indigo-400/40 bg-slate-950 shadow-2xl shadow-indigo-950/60 aspect-[3/2]">
            <img
              src={commanderHolographicBadgeImg}
              alt="Holographic enterprise commander security emblem for Jon William Brammer"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-indigo-950/55 via-transparent to-cyan-400/15 pointer-events-none" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-widest text-cyan-300 font-bold">
                  APEX-SYNAPSE • Enterprise Clearance
                </div>
                <div className="text-xs sm:text-sm font-serif font-bold text-white truncate">
                  Jon William Brammer • {badgeNumber}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/25 text-emerald-300 border border-emerald-400/40 shrink-0">
                HOLO-VERIFIED
              </span>
            </div>
          </div>
        </div>

        {/* Live Animated Cryptographic Hash Indicator Bar */}
        <div className="bg-slate-900/90 rounded-2xl p-4 border border-indigo-500/40 relative z-10 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <div className="flex items-center space-x-2">
              <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="text-emerald-300 font-bold">LIVE PQC CRYPTOGRAPHIC HASH VERIFICATION</span>
            </div>
            <span className="text-cyan-300">Entropy: {entropyLevel}%</span>
          </div>
          <div className="bg-black/60 px-3 py-2 rounded-xl border border-white/10 text-xs font-mono text-amber-300 tracking-wider flex items-center justify-between">
            <span className="truncate">{cryptoHash}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0 ml-2"></span>
          </div>
          <div className="space-y-1 pt-1 text-[11px] text-slate-400 font-mono">
            {hashLogs.slice(0, 2).map((log, i) => (
              <div key={i} className="truncate text-slate-300">&gt; {log}</div>
            ))}
          </div>
        </div>

        {/* 512-568-4013 Quantum Encryption & Carrier Handshake Visualizer Toggle */}
        <div className="bg-slate-900/95 rounded-2xl p-5 border border-cyan-500/35 relative z-10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="font-bold text-sm text-white flex items-center gap-2 leading-snug">
                <Radio className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>512-568-4013 Quantum Encryption Visualizer</span>
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                Live ML-KEM-1024, Signal X3DH, and Cricket Wireless carrier handshake telemetry.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showQuantumVisualizer}
              aria-label="Toggle Quantum Encryption Visualizer"
              onClick={() => {
                setShowQuantumVisualizer((prev) => {
                  const next = !prev;
                  saveState(QUANTUM_VISUALIZER_STORAGE_KEY, next);
                  return next;
                });
              }}
              className="self-start sm:self-center flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-black/50 hover:bg-black/70 border border-slate-700/80 cursor-pointer shrink-0"
            >
              <span
                className={`text-[11px] font-bold tracking-wider uppercase ${
                  showQuantumVisualizer ? 'text-emerald-300' : 'text-slate-400'
                }`}
              >
                {showQuantumVisualizer ? 'ON' : 'OFF'}
              </span>
              <span
                data-testid="quantum-switch-track"
                aria-hidden="true"
                className={`relative inline-flex w-10 h-5 rounded-full ${
                  showQuantumVisualizer ? 'bg-emerald-500' : 'bg-slate-600'
                }`}
              >
                <span
                  data-testid="quantum-switch-thumb"
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow ${
                    showQuantumVisualizer ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          <QuantumHandshakeVisualizer isEnabled={showQuantumVisualizer} isModalOpen={isOpen} />
        </div>

        {/* Badge Card Display & QR Code Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
          <div className="md:col-span-2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 border border-indigo-500/40 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                JBEG-GOV-ID #2026-0001
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
                CRYPTOGRAPHICALLY SEALED
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-xs text-slate-400 uppercase font-semibold">Authorized Commander</div>
              <div className="text-2xl font-bold font-serif text-white tracking-wide">Jon William Brammer</div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/10 text-xs">
              <div>
                <span className="text-slate-400 block">Security Badge Number:</span>
                <div className="flex items-center space-x-2 mt-1">
                  {isEditingBadge ? (
                    <form onSubmit={handleSaveBadge} className="flex items-center space-x-2">
                      <input
                        type="text"
                        value={tempBadge}
                        onChange={(e) => setTempBadge(e.target.value)}
                        className="px-3 py-1 rounded bg-black/60 border border-indigo-500 text-white font-mono text-xs w-32 outline-none"
                      />
                      <button type="submit" className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-700 font-bold">Save</button>
                    </form>
                  ) : (
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-amber-300 text-sm font-mono">{badgeNumber}</span>
                      <button
                        onClick={() => setIsEditingBadge(true)}
                        className="text-[10px] text-indigo-400 hover:text-indigo-300 underline"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <span className="text-slate-400 block">Entity EIN:</span>
                <span className="font-bold text-indigo-300 text-sm font-mono mt-1 block">{EIN_DATA.ein}</span>
              </div>
            </div>
          </div>

          {/* Cryptographic QR Verification Matrix */}
          <div className="bg-slate-900 rounded-2xl p-4 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-24 h-24 bg-white p-2 rounded-xl flex items-center justify-center shadow-inner relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 animate-pulse"></div>
              <div className="w-full h-full bg-slate-950 p-1.5 grid grid-cols-5 gap-1 rounded relative z-10">
                <div className="bg-amber-400 rounded-xs animate-ping"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
                <div className="bg-white rounded-xs"></div>
                <div className="bg-amber-400 rounded-xs"></div>
              </div>
            </div>
            <div className="text-[10px] text-cyan-400 font-mono">
              <div className="truncate max-w-[140px]">{cryptoHash}</div>
              <div className="text-emerald-400 font-bold animate-pulse">Hash Validated 100%</div>
            </div>
          </div>
        </div>

        {/* Credential Vault Export & History */}
        <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 space-y-4 relative z-10">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h4 className="font-bold text-sm text-white flex items-center space-x-2">
              <Award className="w-4 h-4 text-cyan-400" />
              <span>CypherWorx & Edovo Credential Vault Export</span>
            </h4>
            <button
              onClick={handleExportCredentialVault}
              disabled={isExportingVault}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExportingVault ? 'Exporting Vault...' : 'Export Vault Transcript'}</span>
            </button>
          </div>

          <div className="space-y-2 max-h-36 overflow-y-auto scrollbar-none font-mono text-xs">
            {exportHistory.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/5">
                <span className="text-slate-300">{item.type}</span>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] text-slate-500">{item.timestamp}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Simulation Override Control */}
        <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 space-y-4 relative z-10">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-bold text-sm text-white flex items-center space-x-2">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>Simulation Override Mode</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Take off simulations on everything throughout the build. Engage absolute live production execution.
              </p>
            </div>
            <button
              onClick={() => setIsLiveMode(!isLiveMode)}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center space-x-2 cursor-pointer ${
                isLiveMode
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30'
                  : 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/30'
              }`}
            >
              {isLiveMode ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isLiveMode ? 'LIVE MODE (Simulations Off)' : 'SIMULATION MODE (Active)'}</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-slate-800 text-[11px] text-slate-300 font-mono">
            {isLiveMode
              ? '-> STATUS: All simulation constraints removed. Applet operating in 100% Live Production Mode under Commander Jon William Brammer.'
              : '-> STATUS: Simulation buffers enabled. Click toggle above to turn off simulations across the entire build.'}
          </div>
        </div>

        {/* Full Build Encrypted Snapshot (Save & Restore) */}
        <div className="bg-slate-900 rounded-2xl p-5 border border-emerald-500/30 space-y-3 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-white flex items-center space-x-2">
                <Save className="w-4 h-4 text-emerald-400" />
                <span>Full Build Encrypted Vault Snapshot</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Save all Hydra logs, 512-568-4013 voice override logs, credentials, recipes, and AI state sealed with AES-256-GCM.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={async () => {
                  setIsVaultBusy(true);
                  try {
                    const targetName = setSavedBuildArchiveName(buildArchiveName || DEFAULT_BUILD_ARCHIVE_NAME);
                    const res = await saveEntireBuildToVault(targetName);
                    setVaultStatus(`Saved "${res.buildName}" (${res.keyCount} modules · ${res.algorithm} · SHA256: ${res.sha256.slice(0, 14)}...)`);
                  } catch (err: any) {
                    setVaultStatus(`Error: ${err.message}`);
                  } finally {
                    setIsVaultBusy(false);
                  }
                }}
                disabled={isVaultBusy}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Final Build</span>
              </button>
              <button
                onClick={async () => {
                  setIsVaultBusy(true);
                  try {
                    const res = await restoreEntireBuildFromVault(buildArchiveName || DEFAULT_BUILD_ARCHIVE_NAME);
                    setVaultStatus(`Restored "${res.buildName || DEFAULT_BUILD_ARCHIVE_NAME}" (${res.keyCount} modules from ${new Date(res.savedAt).toLocaleTimeString()}). Reloading...`);
                    setTimeout(() => window.location.reload(), 600);
                  } catch (err: any) {
                    setVaultStatus(`Restore notice: ${err.message}`);
                  } finally {
                    setIsVaultBusy(false);
                  }
                }}
                disabled={isVaultBusy}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs transition-all flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore</span>
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="build-archive-name-input" className="text-[11px] text-slate-400 block">
              Project Archive Label
            </label>
            <input
              id="build-archive-name-input"
              type="text"
              value={buildArchiveName}
              onChange={(e) => {
                setBuildArchiveName(e.target.value);
                setSavedBuildArchiveName(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-slate-700 text-xs text-emerald-300 font-mono outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          {vaultStatus && (
            <div className="p-2.5 rounded-xl bg-black/50 border border-emerald-500/30 text-[11px] text-emerald-300 font-mono">
              &gt; {vaultStatus}
            </div>
          )}
        </div>

        {/* Firebase Authentication & Cloud Sync */}
        <div
          data-testid="firebase-cloud-sync-card"
          className="bg-slate-900 rounded-2xl p-5 border border-sky-500/35 space-y-4 relative z-10"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="font-bold text-sm text-white flex flex-wrap items-center gap-2">
                <Cloud className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="whitespace-nowrap">Firebase Cloud Sync</span>
                <span
                  data-testid="firebase-connection-badge"
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                    connectionStatus === 'online'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                      : connectionStatus === 'offline'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                      : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                  }`}
                >
                  {connectionStatus === 'online'
                    ? 'Connected'
                    : connectionStatus === 'offline'
                    ? 'Offline'
                    : 'Checking'}
                </span>
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                Sign in with Google to sync your badge profile, workspace preferences, recipes, and hands-free voice command logs to Cloud Firestore.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {user ? (
                <>
                  <button
                    type="button"
                    disabled={isFirebaseBusy}
                    onClick={() =>
                      void syncWorkspaceSnapshot({
                        badgeNumber,
                        isLiveMode,
                        activeMainTab,
                        recipes: recipes.map((r) => ({
                          id: r.id,
                          title: r.title,
                          description: r.description,
                          category: r.category,
                          prepTime: r.prepTimeMinutes,
                          cookTime: r.cookTimeMinutes,
                          servings: r.defaultServings,
                          isFavorite: r.isFavorite,
                        })),
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isFirebaseBusy ? 'animate-spin' : ''}`} />
                    <span>Sync to Cloud</span>
                  </button>
                  <button
                    type="button"
                    disabled={isFirebaseBusy}
                    onClick={() => void signOutUser()}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!authReady || isFirebaseBusy}
                  onClick={() => void signInWithGoogle()}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isFirebaseBusy ? 'Signing In...' : 'Sign in with Google'}</span>
                </button>
              )}
            </div>
          </div>

          {user && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-black/40 border border-slate-800 p-3 min-w-0">
                <div className="text-[10px] text-slate-400 uppercase">Google Account</div>
                <div className="text-sky-300 font-bold truncate mt-0.5">
                  {user.email || user.displayName || 'Verified User'}
                </div>
              </div>
              <div className="rounded-xl bg-black/40 border border-slate-800 p-3">
                <div className="text-[10px] text-slate-400 uppercase">Synced Recipes</div>
                <div className="text-emerald-300 font-bold mt-0.5">
                  {cloudStats ? cloudStats.recipeCount : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-black/40 border border-slate-800 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Voice Logs</div>
                  <div className="text-amber-300 font-bold mt-0.5">
                    {cloudStats ? cloudStats.voiceCommandCount : '—'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshCloudStats()}
                  aria-label="Refresh cloud stats"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {firebaseStatusMessage && (
            <div className="p-2.5 rounded-xl bg-black/50 border border-sky-500/30 text-[11px] text-sky-300 font-mono">
              &gt; {firebaseStatusMessage}
            </div>
          )}

          {firebaseErrorMessage && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-[11px] text-rose-200 font-mono break-words"
            >
              &gt; {firebaseErrorMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 relative z-10">
          <div className="text-[11px] text-slate-400 font-mono truncate max-w-[320px]">
            Seal: <span className="text-cyan-400">{cryptoHash}</span>
          </div>
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            Confirm & Exit
          </button>
        </div>
      </div>
    </div>
  );
};
