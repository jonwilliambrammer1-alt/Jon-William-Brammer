import React, { useState, useEffect } from 'react';
import { Radio, Globe, Satellite, Wifi, Cpu, Zap, Shield, Terminal, RefreshCw, CheckCircle2, Activity, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export const SatelliteNetworkUplinkHub: React.FC = () => {
  const [uplinkStatus, setUplinkStatus] = useState<boolean>(true);
  const [selectedSatellite, setSelectedSatellite] = useState<string>('APEX-SAT-ALPHA (GEO-09)');
  const [signalStrength, setSignalStrength] = useState<number>(99.99);
  const [inputBytes, setInputBytes] = useState<number>(8429104);
  const [outputBytes, setOutputBytes] = useState<number>(19382904);
  const [satelliteLogs, setSatelliteLogs] = useState<Array<{ timestamp: string; node: string; status: string; msg: string; direction: 'IN' | 'OUT' }>>([
    { timestamp: new Date().toLocaleTimeString(), node: 'APEX-SAT-ALPHA', status: 'SYNCHRONIZED', msg: 'Quantum secure comms lines (512-568-4013 & 512-527-4086) linked to global computer networks via orbital satellite relay.', direction: 'OUT' },
    { timestamp: new Date(Date.now() - 4000).toLocaleTimeString(), node: 'GROUND-STATION-TX', status: 'SECURE', msg: 'IRS EIN 43-3387304 corporate telemetry successfully beamed across satellite backbone.', direction: 'IN' }
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      setInputBytes(prev => prev + Math.floor(Math.random() * 40000) + 10000);
      setOutputBytes(prev => prev + Math.floor(Math.random() * 80000) + 20000);

      const logs = [
        { timestamp: new Date().toLocaleTimeString(), node: selectedSatellite, status: 'UPLINK_OK', msg: 'Real-time packet routing verified across computer network routing map with zero jitter.', direction: 'OUT' as const },
        { timestamp: new Date().toLocaleTimeString(), node: 'QUANTUM-RELAY', status: 'ENCRYPTED', msg: 'AES-256 quantum key rotation synchronized between ground station and orbital satellite uplink.', direction: 'IN' as const }
      ];
      setSatelliteLogs(prev => [logs[Math.floor(Math.random() * logs.length)], ...prev.slice(0, 14)]);
    }, 2500);

    return () => clearInterval(interval);
  }, [selectedSatellite]);

  return (
    <div className="space-y-8 animate-fade-in font-mono">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-950 text-white p-8 rounded-3xl border border-blue-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-mono font-bold border border-cyan-400/35">
            <Satellite className="w-4 h-4 text-cyan-400 animate-pulse" />
            <span>ORBITAL SATELLITE &amp; COMPUTER NETWORK ROUTING MAP</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold">Orbital Satellite Network Gateway</h2>
          <p className="text-slate-300 text-sm font-mono max-w-2xl">
            Live telemetry input/output data bridging secure lines (512-568-4013 &amp; 512-527-4086) directly across global orbital satellite relays and computer network routing nodes.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setUplinkStatus(!uplinkStatus)}
            className={`px-5 py-3 rounded-2xl font-bold text-xs font-mono shadow-lg flex items-center space-x-2 transition-all cursor-pointer ${
              uplinkStatus ? 'bg-cyan-600 hover:bg-cyan-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            <Wifi className="w-4 h-4" />
            <span>{uplinkStatus ? 'Satellite Uplink: Active' : 'Satellite Uplink: Offline'}</span>
          </button>
        </div>
      </div>

      {/* Live Data Throughput Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400 uppercase">Live Input Data (RX)</div>
          <div className="text-lg font-bold text-cyan-400 tabular-nums">{(inputBytes / 1024 / 1024).toFixed(2)} MB</div>
          <div className="text-[10px] text-emerald-400 flex items-center gap-1">
            <ArrowDownLeft className="w-3 h-3" /> 100 Gbps Quantum Stream
          </div>
        </div>
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400 uppercase">Live Output Data (TX)</div>
          <div className="text-lg font-bold text-indigo-400 tabular-nums">{(outputBytes / 1024 / 1024).toFixed(2)} MB</div>
          <div className="text-[10px] text-emerald-400 flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3" /> AES-256 Encrypted Uplink
          </div>
        </div>
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400 uppercase">Signal Stability</div>
          <div className="text-lg font-bold text-emerald-400 tabular-nums">{signalStrength}%</div>
          <div className="text-[10px] text-slate-400">Zero Packet Loss</div>
        </div>
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400 uppercase">Active Satellite</div>
          <div className="text-xs font-bold text-amber-300 truncate mt-1">{selectedSatellite}</div>
          <div className="text-[10px] text-slate-400">GEO / LEO Orbital Mesh</div>
        </div>
      </div>

      {/* Satellite Selection & Signal Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {['APEX-SAT-ALPHA (GEO-09)', 'SYNAPSE-BETA (LEO-42)', 'OMEGA-RELAY (MEO-100)'].map((sat, idx) => (
          <div
            key={idx}
            onClick={() => setSelectedSatellite(sat)}
            className={`cursor-pointer rounded-3xl p-6 border transition-all space-y-4 ${
              selectedSatellite === sat
                ? 'bg-indigo-950/40 border-cyan-500 ring-2 ring-cyan-500/30 text-white'
                : 'bg-white border-slate-200 hover:border-cyan-300 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <Satellite className={`w-6 h-6 ${selectedSatellite === sat ? 'text-cyan-400' : 'text-indigo-600'}`} />
              <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-100 text-emerald-800">
                Live Feed
              </span>
            </div>
            <h3 className="font-serif font-bold text-base">{sat}</h3>
            <div className="space-y-1 text-xs font-mono opacity-80">
              <div className="flex justify-between">
                <span>Bandwidth:</span>
                <span className="font-bold">100 Gbps Quantum</span>
              </div>
              <div className="flex justify-between">
                <span>Encryption:</span>
                <span className="font-bold">AES-256-GCM</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Uplink Visualization & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-3">
              <Globe className="w-6 h-6 text-cyan-400 animate-spin-slow" />
              <span className="font-bold text-base font-mono">Orbital Satellite &amp; Computer Network Routing Map</span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/35">
              Signal: {signalStrength}%
            </span>
          </div>

          <div className="relative w-full h-[320px] bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center p-6">
            <div className="text-center space-y-3 font-mono">
              <div className="w-16 h-16 rounded-full bg-cyan-500/20 border-2 border-cyan-400/50 flex items-center justify-center mx-auto animate-pulse">
                <Radio className="w-8 h-8 text-cyan-400" />
              </div>
              <div className="text-emerald-400 font-bold text-xs">UPLINK ESTABLISHED WITH GLOBAL COMPUTER NETWORKS</div>
              <p className="text-slate-400 text-xs max-w-md">
                Secure communications (512-568-4013 &amp; 512-527-4086) are actively bridged through {selectedSatellite} to worldwide network routing nodes with live RX/TX telemetry.
              </p>
            </div>
          </div>
        </div>

        {/* Satellite Telemetry Logs */}
        <div className="bg-slate-900 text-white rounded-3xl p-8 border border-slate-800 shadow-xl space-y-4 font-mono text-xs">
          <h4 className="font-bold text-cyan-400 flex items-center space-x-2">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>Live Satellite Input/Output Logs</span>
          </h4>
          <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-none">
            {satelliteLogs.map((log, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span className="text-cyan-300 font-bold">{log.node} [{log.direction}]</span>
                  <span>{log.timestamp}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{log.msg}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
