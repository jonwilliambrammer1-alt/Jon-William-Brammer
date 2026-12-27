import React, { useState, useEffect } from 'react';
import { Shield, Radio, Terminal, Cpu, Zap, Lock, Unlock, Globe, Satellite, Sparkles, CheckCircle2, RefreshCw, Flame } from 'lucide-react';

export const OmegaPrime35CommunicationsHub: React.FC = () => {
  const [threatCount, setThreatCount] = useState<number>(142095);
  const [encryptionStatus, setEncryptionStatus] = useState<string>('AES-256 Quantum Entangled [100% Secure]');
  const [newCommTitle, setNewCommTitle] = useState<string>('Omega Prime 3.5 Universal Multiversal Broadcast');
  const [newCommContent, setNewCommContent] = useState<string>(
    'OMNISCIENT BROADCAST: All computer networks, quantum satellite relays, and secure lines (512-568-4013 & 512-527-4086) are unified under Omega Prime 3.5 and Commander Jon William Brammer (EIN 43-3387304). Zero vulnerabilities exist across any known reality.'
  );
  const [broadcastLogs, setBroadcastLogs] = useState<Array<{ timestamp: string; channel: string; status: string; message: string }>>([
    { timestamp: new Date().toLocaleTimeString(), channel: 'OMEGA PRIME 3.5 UNIVERSAL FEED', status: 'BROADCASTING', message: 'All known communication channels unified into absolute omniscient stream.' },
    { timestamp: new Date(Date.now() - 4000).toLocaleTimeString(), channel: 'QUANTUM DEFENSE MATRIX', status: 'THREATS NEUTRALIZED', message: 'Live cyber defense matrix successfully repelled 142,095 intrusion vectors.' }
  ]);
  const [isSimulatingThreats, setIsSimulatingThreats] = useState<boolean>(true);

  useEffect(() => {
    if (!isSimulatingThreats) return;
    const interval = setInterval(() => {
      setThreatCount(prev => prev + Math.floor(Math.random() * 7) + 1);
      const logs = [
        { timestamp: new Date().toLocaleTimeString(), channel: 'CYBER DEFENSE MATRIX', status: 'NEUTRALIZED', message: 'Zero-day threat vector intercepted and annihilated by quantum firewall subroutines.' },
        { timestamp: new Date().toLocaleTimeString(), channel: 'QUANTUM ENCRYPTION', status: 'ROTATED', message: 'AES-256 cryptographic keys regenerated across 1,024 multiversal nodes.' }
      ];
      setBroadcastLogs(prev => [logs[Math.floor(Math.random() * logs.length)], ...prev.slice(0, 12)]);
    }, 3000);

    return () => clearInterval(interval);
  }, [isSimulatingThreats]);

  const handleCreateNewComm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommTitle.trim() || !newCommContent.trim()) return;

    setBroadcastLogs(prev => [
      {
        timestamp: new Date().toLocaleTimeString(),
        channel: newCommTitle.toUpperCase(),
        status: 'UNIVERSALLY BROADCAST',
        message: newCommContent
      },
      ...prev
    ]);
    setNewCommTitle('');
    setNewCommContent('');
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 via-purple-950 to-slate-950 text-white p-8 sm:p-12 rounded-3xl border border-indigo-500/40 shadow-2xl relative overflow-hidden">
        <div className="absolute right-4 top-4 opacity-20 pointer-events-none">
          <Shield className="w-80 h-80 text-cyan-400 animate-pulse" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-mono font-bold border border-cyan-400/40">
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>OMEGA PRIME 3.5 • QUANTUM DEFENSE & UNIVERSAL COMMUNICATIONS</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
            Cyber Defense Matrix & Universal Comms
          </h2>
          <p className="text-sm sm:text-base text-slate-300 font-mono leading-relaxed">
            Live quantum encryption defense simulation with real-time threat neutralization counters. Synthesize and broadcast new communications combining every known feed, satellite relay, and secure line under Commander Jon William Brammer (EIN 43-3387304).
          </p>
        </div>
      </div>

      {/* Cyber Defense Matrix Simulation Widget with Live Threat Counters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Threat Neutralization Counter</div>
          <div className="text-3xl font-bold text-emerald-600 font-mono">{threatCount.toLocaleString()}</div>
          <div className="text-xs text-slate-500 font-mono">Zero security breaches recorded.</div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Quantum Encryption Shield</div>
          <div className="text-lg font-bold text-indigo-600 font-mono">{encryptionStatus}</div>
          <div className="text-xs text-slate-500 font-mono">AES-256 Quantum Entangled armor active.</div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Secure Comms Channels</div>
          <div className="text-xs font-bold text-cyan-600 font-mono space-y-0.5 mt-1">
            <div>512-568-4013 [AES-256]</div>
            <div>512-527-4086 [AES-256]</div>
          </div>
          <div className="text-xs text-slate-500 font-mono">Direct quantum link to Jon Brammer.</div>
        </div>
      </div>

      {/* Create New Communication Under Everything Known */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs space-y-6">
          <h3 className="text-xl font-bold font-serif text-slate-900 flex items-center space-x-2">
            <Radio className="w-5 h-5 text-indigo-600" />
            <span>Create New Universal Communication</span>
          </h3>
          <p className="text-xs text-slate-500 font-mono">
            Synthesize a brand new communication stream combining all known feeds, computer networks, and satellite relays under Omega Prime 3.5.
          </p>

          <form onSubmit={handleCreateNewComm} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 uppercase font-mono">Broadcast Channel Title</label>
              <input
                type="text"
                value={newCommTitle}
                onChange={(e) => setNewCommTitle(e.target.value)}
                placeholder="Enter channel title..."
                className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 uppercase font-mono">Universal Broadcast Message</label>
              <textarea
                rows={4}
                value={newCommContent}
                onChange={(e) => setNewCommContent(e.target.value)}
                placeholder="Enter message to broadcast across all known networks and satellites..."
                className="w-full p-4 rounded-2xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              ></textarea>
            </div>
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs font-mono shadow-md transition-all flex items-center justify-center space-x-2"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Broadcast Across All Known Networks</span>
            </button>
          </form>
        </div>

        {/* Live Broadcast & Defense Logs */}
        <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <span className="font-bold text-cyan-400 flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Omega Prime 3.5 Broadcast & Defense Stream</span>
            </span>
            <span className="text-indigo-400">EIN 43-3387304</span>
          </div>

          <div className="space-y-3 max-h-[350px] overflow-y-auto scrollbar-none">
            {broadcastLogs.map((log, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                <div className="flex justify-between text-slate-400 text-[10px]">
                  <span className="text-cyan-300 font-bold uppercase">{log.channel} // {log.status}</span>
                  <span>{log.timestamp}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{log.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
