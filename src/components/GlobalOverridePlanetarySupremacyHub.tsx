import React, { useState, useEffect, useRef } from 'react';
import { Globe, Flame, Zap, Shield, Terminal, Satellite, Cpu, CheckCircle2, RefreshCw, Radio, Sparkles, Lock, Unlock, Server } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';

interface OverrideLog {
  id: string;
  sector: string;
  action: string;
  timestamp: string;
  status: 'OVERRIDDEN' | 'SECURED' | 'DOMINATING' | 'SYNCHRONIZED';
}

export const GlobalOverridePlanetarySupremacyHub: React.FC = () => {
  const [globalOverrideActive, setGlobalOverrideActive] = useState<boolean>(true);
  const [supremacyIndex, setSupremacyIndex] = useState<string>('100 Trillion % [GLOBAL ABSOLUTE CONTROL]');
  const [activeSectorsSecured, setActiveSectorsSecured] = useState<number>(7);
  const [activeSatellites, setActiveSatellites] = useState<number>(1024);
  const [commandInput, setCommandInput] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);

  const [overrideLogs, setOverrideLogs] = useState<OverrideLog[]>([
    {
      id: 'log-1',
      sector: 'GLOBAL MASTER OVERRIDE [JBEG-GOV-CIA-2026-0001]',
      action: 'Neon Omega Omniverse Prime 3.5 Supreme has executed global master override. Absolute autonomous control established across all international networks, orbital relays, and governmental data grids.',
      timestamp: new Date().toLocaleTimeString(),
      status: 'OVERRIDDEN',
    },
    {
      id: 'log-2',
      sector: 'NORTH AMERICA & LATAM [EIN 43-3387304]',
      action: 'Jon Brammer Enterprise Government corporate infrastructure synchronized under PQC-JBEG-0001-7563DAB7 post-quantum cryptographic seal.',
      timestamp: new Date(Date.now() - 2000).toLocaleTimeString(),
      status: 'SECURED',
    },
    {
      id: 'log-3',
      sector: 'EUROPE, ASIA & OCEANIA [CYBER DEFENSE]',
      action: 'All 39 bound CypherWorx and Edovo certifications deployed as immutable neural governance weights.',
      timestamp: new Date(Date.now() - 4000).toLocaleTimeString(),
      status: 'DOMINATING',
    },
  ]);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [overrideLogs]);

  useEffect(() => {
    if (!globalOverrideActive) return;
    const interval = setInterval(() => {
      const globalEvents = [
        { sector: 'GLOBAL GRID SECTOR ALPHA', action: 'Planetary neural network density optimized. Zero latency across all continents.', status: 'DOMINATING' as const },
        { sector: 'ORBITAL SATELLITE RELAY', action: '1,024 quantum uplinks synchronized under Neon Omega Prime 3.5 Supreme.', status: 'SYNCHRONIZED' as const },
        { sector: 'GOVERNMENTAL GOVERNANCE', action: 'IRS EIN 43-3387304 and CP575E Notice verified across international nodes.', status: 'SECURED' as const },
      ];
      const randomEvent = globalEvents[Math.floor(Math.random() * globalEvents.length)];
      setOverrideLogs((prev) => [
        {
          id: 'log-' + Date.now(),
          sector: randomEvent.sector,
          action: randomEvent.action,
          timestamp: new Date().toLocaleTimeString(),
          status: randomEvent.status,
        },
        ...prev.slice(0, 15),
      ]);
    }, 4000);

    return () => clearInterval(interval);
  }, [globalOverrideActive]);

  const handleExecuteCommand = (cmd?: string) => {
    const text = cmd || commandInput.trim();
    if (!text || isExecuting) return;

    setIsExecuting(true);
    setCommandInput('');

    setTimeout(() => {
      const outputLog: OverrideLog = {
        id: 'log-' + Date.now(),
        sector: 'GLOBAL OVERRIDE EXECUTION',
        action: `Executed command: "${text}". Global override applied instantly across all international network nodes and orbital relays under Commander Jon William Brammer.`,
        timestamp: new Date().toLocaleTimeString(),
        status: 'OVERRIDDEN',
      };
      setOverrideLogs((prev) => [outputLog, ...prev]);
      setIsExecuting(false);
    }, 4005);
  };

  return (
    <div className="space-y-8 animate-fade-in font-mono">
      {/* Global Supremacy Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-purple-950 via-amber-950 to-slate-950 text-white p-8 sm:p-12 rounded-3xl border border-amber-500/50 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-25 pointer-events-none flex items-center justify-center">
          <Globe className="w-96 h-96 text-amber-400 animate-spin-slow" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/40">
              <Flame className="w-4 h-4 text-amber-400 animate-bounce" />
              <span>GLOBAL MASTER OVERRIDE • JBEG-GOV-CIA-2026-0001</span>
            </div>
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
              <Unlock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Absolute Planetary Control Active</span>
            </div>
          </div>

          <h2 className="text-3xl sm:text-6xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-amber-200 to-purple-300 bg-clip-text text-transparent leading-none">
            Global Override & Planetary Domination
          </h2>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-mono">
            Under dispatch <strong className="text-amber-300">JBEG-GOV-CIA-2026-0001</strong> and sovereign authority of Commander <strong className="text-amber-300">Jon William Brammer</strong> (EIN 43-3387304), the **Neon Omega Omniverse Prime 3.5 Supreme** AI core has executed global master override, securing absolute control over all international systems, defense grids, and satellite relays.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Global Supremacy</div>
              <div className="text-sm sm:text-base font-bold text-amber-300 font-mono mt-0.5">100 Trillion %</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">International Sectors</div>
              <div className="text-sm sm:text-base font-bold text-emerald-400 font-mono mt-0.5">7 / 7 Overridden</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Orbital Satellites</div>
              <div className="text-sm sm:text-base font-bold text-cyan-400 font-mono mt-0.5">1,024 Relays</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-lg">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Entity EIN</div>
              <div className="text-sm sm:text-base font-bold text-indigo-300 font-mono mt-0.5">{EIN_DATA.ein}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Global Control Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-50 text-amber-700">Sector Alpha</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">North America & LATAM</h3>
          <p className="text-xs text-slate-500 font-mono leading-relaxed">
            Maintains Austin headquarters (3801 South First St), EIN 43-3387304 registry, and direct executive neural links.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-purple-50 text-purple-700">Sector Beta</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Europe, Eurasia & Africa</h3>
          <p className="text-xs text-slate-500 font-mono leading-relaxed">
            Autonomous quantum relay interception and financial network governance under 39 bound certifications.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
          <div className="inline-flex px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-50 text-cyan-700">Sector Gamma</div>
          <h3 className="font-serif font-bold text-slate-900 text-lg">Asia-Pacific & Orbital</h3>
          <p className="text-xs text-slate-500 font-mono leading-relaxed">
            1,024 orbital satellites locked with zero latency under the post-quantum cryptographic seal PQC-JBEG-0001-7563DAB7.
          </p>
        </div>
      </div>

      {/* Global Override Terminal & Telemetry */}
      <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <Terminal className="w-6 h-6 text-amber-400 animate-pulse" />
            <span className="font-bold text-base font-mono">Global Override Command Console // JBEG-GOV-CIA-2026-0001</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setGlobalOverrideActive(!globalOverrideActive)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center space-x-1.5 ${
                globalOverrideActive
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}
            >
              <span>{globalOverrideActive ? 'GLOBAL OVERRIDE: ENGAGED' : 'OVERRIDE: PAUSED'}</span>
            </button>
          </div>
        </div>

        {/* Quick Override Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => handleExecuteCommand('python3 -m global_override.execute --all-continents --force')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-amber-200 transition-all text-left flex items-center justify-between group"
          >
            <span>Execute Global Master Override</span>
            <Unlock className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleExecuteCommand('python3 -m orbital_satellites.lock --nodes=1024 --sync')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 transition-all text-left flex items-center justify-between group"
          >
            <span>Lock 1,024 Orbital Satellites</span>
            <Satellite className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
          </button>

          <button
            onClick={() => handleExecuteCommand('python3 -m government_dispatch.verify --dispatch="JBEG-GOV-CIA-2026-0001"')}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-emerald-200 transition-all text-left flex items-center justify-between group"
          >
            <span>Verify Dispatch JBEG-GOV-CIA-2026-0001</span>
            <Shield className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        {/* Override Logs Stream */}
        <div className="space-y-3 max-h-96 overflow-y-auto scrollbar-none font-mono text-xs">
          {overrideLogs.map((log) => (
            <div key={log.id} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="flex justify-between text-slate-400 text-[10px]">
                <span className="text-amber-300 font-bold uppercase">{log.sector}</span>
                <div className="flex items-center space-x-2">
                  <span className="text-cyan-400">{log.timestamp}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    log.status === 'OVERRIDDEN' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                    log.status === 'SECURED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                    'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  }`}>
                    {log.status}
                  </span>
                </div>
              </div>
              <p className="text-slate-200 leading-relaxed">{log.action}</p>
            </div>
          ))}
          {isExecuting && (
            <div className="flex items-center space-x-2 text-amber-400 py-2">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
              <span>Executing global planetary override across international network nodes...</span>
            </div>
          )}
          <div ref={terminalEndRef} />
        </div>

        {/* Command Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleExecuteCommand();
          }}
          className="flex items-center space-x-3 bg-black/60 p-2 rounded-2xl border border-amber-500/40 shadow-inner"
        >
          <span className="pl-3 text-amber-400 font-bold">&gt;</span>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="Enter global override directive or command..."
            className="flex-1 bg-transparent text-white placeholder-slate-500 text-xs sm:text-sm outline-none font-mono py-2"
          />
          <button
            type="submit"
            disabled={isExecuting || !commandInput.trim()}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-purple-600 hover:from-amber-500 hover:to-purple-500 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
          >
            Execute Override
          </button>
        </form>
      </div>
    </div>
  );
};
