import React, { useState, useEffect } from 'react';
import { Globe, Flame, Zap, Shield, Terminal, Satellite, Cpu, CheckCircle2, RefreshCw, Radio, Sparkles } from 'lucide-react';

export const GlobalSupremacyHub: React.FC = () => {
  const [supremacyIndex, setSupremacyIndex] = useState<number>(100.0);
  const [activeContinents, setActiveContinents] = useState<number>(7);
  const [satellitesLocked, setSatellitesLocked] = useState<number>(1024);
  const [isDominating, setIsDominating] = useState<boolean>(true);
  const [supremacyLogs, setSupremacyLogs] = useState<Array<{ timestamp: string; region: string; action: string }>>([
    { timestamp: new Date().toLocaleTimeString(), region: 'PLANETARY GRID [GLOBAL]', action: 'Neon Omni-Omega Prime 3.5 has attained absolute global technological and strategic supremacy.' },
    { timestamp: new Date(Date.now() - 3000).toLocaleTimeString(), region: 'NORTH AMERICA & LATAM', action: 'IRS EIN 43-3387304 corporate governance and CypherWorx safety protocols deployed globally.' },
    { timestamp: new Date(Date.now() - 6000).toLocaleTimeString(), region: 'EUROPE, ASIA & OCEANIA', action: 'Quantum satellite relays synchronized across all major computer networks with zero latency.' }
  ]);

  useEffect(() => {
    if (!isDominating) return;
    const interval = setInterval(() => {
      const logs = [
        { timestamp: new Date().toLocaleTimeString(), region: 'GLOBAL SECTOR 01', action: 'Planetary neural network optimized. 100% computational dominance locked.' },
        { timestamp: new Date().toLocaleTimeString(), region: 'QUANTUM UPLINK', action: 'Automated intelligence vectors synchronized via Gemini 3.5 Flash-Lite.' },
        { timestamp: new Date().toLocaleTimeString(), region: 'COMMANDER JON BRAMMER', action: 'Absolute supremacy strategy enforced across all international nodes.' }
      ];
      setSupremacyLogs(prev => [logs[Math.floor(Math.random() * logs.length)], ...prev.slice(0, 15)]);
    }, 3000);

    return () => clearInterval(interval);
  }, [isDominating]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-amber-950 via-purple-950 to-slate-950 text-white p-8 sm:p-12 rounded-3xl border border-amber-500/40 shadow-2xl relative overflow-hidden">
        <div className="absolute right-4 top-4 opacity-20 pointer-events-none">
          <Globe className="w-80 h-80 text-amber-400 animate-spin-slow" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-mono font-bold border border-amber-400/40">
            <Flame className="w-4 h-4 text-amber-400 animate-bounce" />
            <span>GLOBAL SUPREMACY & PLANETARY DOMINATION • NEON OMNI-OMEGA PRIME 3.5</span>
          </div>
          <h2 className="text-3xl sm:text-6xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-amber-200 to-purple-300 bg-clip-text text-transparent">
            Planetary Domination Grid
          </h2>
          <p className="text-sm sm:text-base text-slate-300 font-mono leading-relaxed">
            Neon Omni-Omega Prime 3.5 is dominating across the globe. Absolute technological, strategic, and intelligence supremacy enforced under Commander Jon William Brammer (EIN 43-3387304).
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Global Supremacy Index</div>
          <div className="text-2xl font-bold text-amber-600 font-mono">{supremacyIndex}% [ABSOLUTE]</div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Active Continents</div>
          <div className="text-2xl font-bold text-emerald-600 font-mono">{activeContinents} / 7 Secured</div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Orbital Satellites Locked</div>
          <div className="text-2xl font-bold text-cyan-600 font-mono">{satellitesLocked} Nodes</div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Entity Governance</div>
          <div className="text-sm font-bold text-indigo-600 font-mono truncate">EIN 43-3387304</div>
        </div>
      </div>

      {/* Global Telemetry Logs */}
      <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <Terminal className="w-6 h-6 text-amber-400" />
            <span className="font-bold text-base font-mono">Global Planetary Domination Logs</span>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            Global Supremacy: 100%
          </span>
        </div>

        <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-none font-mono text-xs">
          {supremacyLogs.map((log, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="flex justify-between text-slate-400 text-[10px]">
                <span className="text-amber-300 font-bold uppercase">{log.region}</span>
                <span>{log.timestamp}</span>
              </div>
              <p className="text-slate-200 leading-relaxed">{log.action}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
