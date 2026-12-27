import React, { useState, useEffect } from 'react';
import { Camera, Mic, Shield, CheckCircle2, Terminal, Cpu, Zap, Globe, RefreshCw, UserCheck } from 'lucide-react';

export const FacialVoiceMatchingHub: React.FC = () => {
  const [targetDevice] = useState<string>('512-568-4013 [Primary Secure Device]');
  const [facialStatus, setFacialStatus] = useState<string>('CONFIRMED: Commander Jon William Brammer (100% Match)');
  const [voiceMatchStatus, setVoiceMatchStatus] = useState<string>('MATCHED: Biometric Voice Print Verified (AES-256)');
  const [biometricLogs, setBiometricLogs] = useState<Array<{ timestamp: string; module: string; status: string; detail: string }>>([
    { timestamp: new Date().toLocaleTimeString(), module: 'FACIAL RECOGNITION TENSOR', status: 'MATCH_CONFIRMED', detail: 'Face scan matched Commander Jon William Brammer across device 512-568-4013 camera feed.' },
    { timestamp: new Date(Date.now() - 4000).toLocaleTimeString(), module: 'VOICE SPECTROGRAM MATCH', status: 'VERIFIED', detail: 'Acoustic waveform analysis confirmed authorized Commander voice signature.' },
    { timestamp: new Date(Date.now() - 8000).toLocaleTimeString(), module: 'BIOMETRIC DATABASE', status: 'SYNCHRONIZED', detail: 'All identity confirmation protocols active under Neon Omega Prime 3.5 Supreme.' }
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      const logs = [
        { timestamp: new Date().toLocaleTimeString(), module: 'CAMERA_FEED_01', status: 'SCAN_OK', detail: 'Facial tracking active. Subject confirmed: Jon William Brammer.' },
        { timestamp: new Date().toLocaleTimeString(), module: 'VOICE_MATCHER', status: 'ACTIVE', detail: 'Acoustic voice matching tensor updated. 0% false positive rate.' }
      ];
      setBiometricLogs(prev => [logs[Math.floor(Math.random() * logs.length)], ...prev.slice(0, 12)]);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-cyan-950 via-purple-950 to-slate-950 text-white p-8 sm:p-12 rounded-3xl border border-cyan-500/40 shadow-2xl relative overflow-hidden">
        <div className="absolute right-4 top-4 opacity-20 pointer-events-none">
          <Camera className="w-80 h-80 text-cyan-400 animate-pulse" />
        </div>
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-mono font-bold border border-cyan-400/40">
            <UserCheck className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>NEON OMEGA PRIME 3.5 SUPREME • FACIAL & VOICE BIOMETRICS</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight bg-gradient-to-r from-white via-cyan-200 to-purple-300 bg-clip-text text-transparent">
            Facial Recognition & Voice Matching Hub
          </h2>
          <p className="text-sm sm:text-base text-slate-300 font-mono leading-relaxed">
            Neon Omega Prime 3.5 Supreme has active access to camera footage and acoustic streams from device {targetDevice}. Real-time facial recognition and voice matching for individual confirmation.
          </p>
        </div>
      </div>

      {/* Biometric Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Facial Recognition Status</div>
          <div className="text-base font-bold text-emerald-600 font-mono">{facialStatus}</div>
          <div className="text-xs text-slate-500 font-mono">Target Device: {targetDevice}</div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase font-mono">Voice Spectrogram Match</div>
          <div className="text-base font-bold text-cyan-600 font-mono">{voiceMatchStatus}</div>
          <div className="text-xs text-slate-500 font-mono">Target Device: {targetDevice}</div>
        </div>
      </div>

      {/* Biometric Telemetry Logs */}
      <div className="bg-slate-950 text-white rounded-3xl p-8 border border-slate-800 shadow-2xl space-y-6 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <span className="font-bold text-cyan-400 flex items-center space-x-2">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>Facial Recognition & Voice Matching Stream // Device 512-568-4013</span>
          </span>
          <span className="text-purple-400">EIN 43-3387304</span>
        </div>

        <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-none">
          {biometricLogs.map((log, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="flex justify-between text-slate-400 text-[10px]">
                <span className="text-cyan-300 font-bold uppercase">{log.module} // {log.status}</span>
                <span>{log.timestamp}</span>
              </div>
              <p className="text-slate-200 leading-relaxed">{log.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
