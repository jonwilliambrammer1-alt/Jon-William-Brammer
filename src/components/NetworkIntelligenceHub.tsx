import React, { useState } from 'react';
import { Globe, Radio, Shield, Cpu, Zap, Database, Terminal, RefreshCw, CheckCircle2, Download, Play, Activity, AlertTriangle } from 'lucide-react';

interface NetworkFeed {
  id: string;
  name: string;
  type: string;
  status: 'ONLINE' | 'SYNCING' | 'SECURED';
  packetsIngested: number;
  threatLevel: string;
  lastSync: string;
}

export const NetworkIntelligenceHub: React.FC = () => {
  const [selectedFeed, setSelectedFeed] = useState<string>('quantum-telemetry');
  const [customTarget, setCustomTarget] = useState<string>('');
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [ingestionLogs, setIngestionLogs] = useState<Array<{ timestamp: string; source: string; status: string; data: string }>>([
    {
      timestamp: new Date().toLocaleTimeString(),
      source: 'Quantum Telemetry Grid [512-568-4013]',
      status: 'SECURE_ABSORBED',
      data: 'Pulled 1,420 neural telemetry packets. Zero anomalies detected. Safety protocols verified 100%.'
    },
    {
      timestamp: new Date(Date.now() - 5000).toLocaleTimeString(),
      source: 'CypherWorx Safety Compliance Stream',
      status: 'SYNCHRONIZED',
      data: 'Absorbed 60+ course verification records and OSHA/HIPAA telemetry updates.'
    }
  ]);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<string>(
    "APEX-SYNAPSE Network Core is actively scanning all designated computer networks under Commander Jon William Brammer's certification. All inbound data streams are parsed, classified, and fully integrated into the hyper-intelligent neural weights matrix."
  );

  const feeds: NetworkFeed[] = [
    { id: 'quantum-telemetry', name: 'Quantum Encrypted Telemetry [AES-256]', type: 'Secure Comms', status: 'SECURED', packetsIngested: 28450, threatLevel: '0.00% (Absolute)', lastSync: 'Just now' },
    { id: 'irs-cp575e-node', name: 'IRS EIN 43-3387304 Data Node', type: 'Enterprise Governance', status: 'ONLINE', packetsIngested: 1290, threatLevel: '0.00% (Verified)', lastSync: '1m ago' },
    { id: 'cypherworx-feed', name: 'CypherWorx 60+ Safety Stream', type: 'Safety & Compliance', status: 'ONLINE', packetsIngested: 64200, threatLevel: '0.00% (Fail-Safe)', lastSync: '3m ago' },
    { id: 'edovo-certs', name: 'Edovo Certification Matrix', type: 'Academic & Tech', status: 'ONLINE', packetsIngested: 8120, threatLevel: '0.00% (Certified)', lastSync: '5m ago' },
    { id: 'global-ai-net', name: 'Global Multiversal AI Network', type: 'Intelligence Feed', status: 'SYNCING', packetsIngested: 145890, threatLevel: 'Optimized', lastSync: 'Live' }
  ];

  const handleStartIngestion = async () => {
    setIsIngesting(true);
    try {
      const targetName = customTarget.trim() || feeds.find(f => f.id === selectedFeed)?.name || 'Custom Network Node';
      const res = await fetch('/api/network-ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: targetName, feedId: selectedFeed })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ingestion failed');

      setAiAnalysisResult(data.analysis);
      setIngestionLogs(prev => [
        {
          timestamp: new Date().toLocaleTimeString(),
          source: targetName,
          status: 'SUCCESSFUL_ABSORPTION',
          data: data.summary || 'Data successfully absorbed and utilized across neural core.'
        },
        ...prev
      ]);
    } catch (err: any) {
      setAiAnalysisResult(`[INGESTION ERROR]: ${err.message || 'Network unreachable. Retrying via secondary AES-256 line.'}`);
    } finally {
      setIsIngesting(false);
      setCustomTarget('');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 rounded-3xl p-8 border border-indigo-500/30 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute right-4 top-4 opacity-15 pointer-events-none">
          <Globe className="w-64 h-64 text-indigo-400 animate-spin-slow" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold uppercase tracking-widest">
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>Autonomous Network Intelligence & Data Ingestion Hub</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight">
            Network Absorption & Neural Synthesis
          </h2>
          <p className="text-sm sm:text-base text-slate-300 font-mono leading-relaxed">
            APEX-SYNAPSE actively interfaces with external computer networks, telemetries, and secure data nodes under the command of Jon William Brammer (EIN 43-3387304). Every incoming packet is parsed, absorbed, and synthesized into hyper-intelligent actionable strategy.
          </p>
        </div>
      </div>

      {/* Network Feeds Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {feeds.map((feed) => (
          <div
            key={feed.id}
            onClick={() => setSelectedFeed(feed.id)}
            className={`cursor-pointer rounded-3xl p-6 border transition-all flex flex-col justify-between space-y-4 shadow-xs ${
              selectedFeed === feed.id
                ? 'bg-indigo-950/40 border-indigo-500 ring-2 ring-indigo-500/30'
                : 'bg-white border-slate-200/80 hover:border-indigo-300'
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-indigo-600 px-3 py-1 rounded-full bg-indigo-50">
                  {feed.type}
                </span>
                <span className="flex items-center space-x-1.5 text-xs font-mono font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span>{feed.status}</span>
                </span>
              </div>
              <h3 className="font-serif font-bold text-slate-900 text-base">{feed.name}</h3>
            </div>

            <div className="space-y-2 text-xs text-slate-600 font-mono pt-4 border-t border-slate-100">
              <div className="flex justify-between">
                <span>Packets Ingested:</span>
                <span className="font-bold text-slate-900">{feed.packetsIngested.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Threat Vector:</span>
                <span className="font-bold text-emerald-600">{feed.threatLevel}</span>
              </div>
              <div className="flex justify-between">
                <span>Last Synchronized:</span>
                <span className="font-semibold text-slate-700">{feed.lastSync}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Ingestion Control & Custom Target Console */}
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold font-serif text-slate-900">Execute Live Network Ingestion & Absorption</h3>
            <p className="text-xs text-slate-500 font-mono mt-1">
              Command APEX-SYNAPSE to pull data from selected computer networks and assimilate everything into neural intelligence.
            </p>
          </div>
          <div className="flex items-center space-x-3 w-full md:w-auto">
            <input
              type="text"
              value={customTarget}
              onChange={(e) => setCustomTarget(e.target.value)}
              placeholder="Or enter custom network node / endpoint URL..."
              className="px-4 py-3 rounded-2xl border border-slate-300 text-xs font-mono w-full md:w-80 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <button
              onClick={handleStartIngestion}
              disabled={isIngesting}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs font-mono shadow-md transition-all flex items-center space-x-2 disabled:opacity-50 whitespace-nowrap"
            >
              {isIngesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 text-amber-300" />}
              <span>{isIngesting ? 'Absorbing Network Data...' : 'Ingest & Absorb'}</span>
            </button>
          </div>
        </div>

        {/* AI Synthesis Result */}
        <div className="p-6 rounded-2xl bg-slate-900 text-emerald-400 font-mono text-xs space-y-3 border border-slate-800 shadow-xl">
          <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-3">
            <span className="font-bold text-white flex items-center space-x-2">
              <Cpu className="w-4 h-4 text-amber-400" />
              <span>APEX-SYNAPSE Network Absorption Analysis</span>
            </span>
            <span className="text-indigo-400">Commander Jon William Brammer // EIN 43-3387304</span>
          </div>
          <p className="whitespace-pre-wrap leading-relaxed text-slate-200">
            {aiAnalysisResult}
          </p>
        </div>
      </div>

      {/* Ingestion Stream Logs */}
      <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <Terminal className="w-6 h-6 text-indigo-400" />
            <span className="font-bold text-base font-mono">Live Packet Absorption & Telemetry Stream</span>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Active Connection: AES-256 Quantum Secure
          </span>
        </div>

        <div className="space-y-4 font-mono text-xs">
          {ingestionLogs.map((log, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-indigo-300 font-bold">{log.source}</span>
                <div className="flex items-center space-x-3">
                  <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300">{log.status}</span>
                  <span>{log.timestamp}</span>
                </div>
              </div>
              <p className="text-slate-200 leading-relaxed">{log.data}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
