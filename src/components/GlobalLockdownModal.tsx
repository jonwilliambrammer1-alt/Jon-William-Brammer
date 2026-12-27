import React, { useState, useEffect, useRef } from 'react';
import { Shield, AlertTriangle, CheckCircle2, X, Lock } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';

interface GlobalLockdownModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalLockdownModal: React.FC<GlobalLockdownModalProps> = ({ isOpen, onClose }) => {
  const [lockdownPhase, setLockdownPhase] = useState<'scanning' | 'overriding' | 'secured'>('scanning');
  const [progress, setProgress] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Play Cybernetic Sound Effects using a single reused Web Audio API context
  const playCyberneticSound = (type: 'beep' | 'alarm' | 'success') => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'beep') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === 'alarm') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } else if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2);
        osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      }
    } catch {
      // Ignore Web Audio autoplay/hardware unavailability safely
    }
  };

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      setLockdownPhase('scanning');
      return;
    }

    playCyberneticSound('alarm');
    let currentProgress = 0;
    const interval = setInterval(() => {
      currentProgress += 5;
      if (currentProgress <= 50) {
        setLockdownPhase('scanning');
        if (currentProgress % 15 === 0) playCyberneticSound('beep');
      } else if (currentProgress <= 90) {
        setLockdownPhase('overriding');
        if (currentProgress % 20 === 0) playCyberneticSound('alarm');
      } else {
        setLockdownPhase('secured');
        playCyberneticSound('success');
      }

      setProgress(Math.min(currentProgress, 100));
      if (currentProgress >= 100) {
        clearInterval(interval);
      }
    }, 120);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in font-mono">
      <div className="relative w-full max-w-2xl bg-slate-950 border-2 border-amber-500/60 rounded-3xl p-8 shadow-2xl shadow-amber-500/20 text-white space-y-6 overflow-hidden">
        {/* Background Cyber Pulse */}
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none animate-pulse"></div>
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-600 to-rose-600 flex items-center justify-center shadow-lg shadow-amber-500/30 animate-pulse">
              <Lock className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-amber-400 tracking-wide">
                GLOBAL SIMULATION OVERRIDE &amp; NODE LOCKDOWN [512-568-4013]
              </h3>
              <p className="text-xs text-slate-400">
                Commander Jon William Brammer • EIN {EIN_DATA.ein} • Primary Line 512-568-4013
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress & State */}
        <div className="space-y-4 relative z-10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold uppercase tracking-wider">
              Status: {lockdownPhase === 'scanning' ? 'Scanning 512-568-4013 Chained Subsystems...' : lockdownPhase === 'overriding' ? 'Executing Master 512-568-4013 Simulation Lockdown...' : '512-568-4013 Lockdown Complete'}
            </span>
            <span className="font-bold text-amber-400 font-mono text-sm">{progress}%</span>
          </div>

          <div className="w-full bg-slate-900 h-4 rounded-full overflow-hidden p-0.5 border border-amber-500/30">
            <div
              className="bg-gradient-to-r from-amber-500 via-purple-500 to-emerald-500 h-full rounded-full transition-all duration-150 shadow-lg"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {/* Live Simulation Terminal Stream */}
        <div className="bg-black/80 rounded-2xl p-5 border border-slate-800 space-y-2 text-xs font-mono max-h-60 overflow-y-auto scrollbar-none relative z-10">
          <div className="text-slate-500">&gt; initializing neon omega prime 3.5 supreme simulation lockdown anchored to 512-568-4013...</div>
          {progress >= 20 && <div className="text-cyan-400">&gt; locking all 14 subsystem nodes and 90 certified records to 5125684013... [OK]</div>}
          {progress >= 45 && <div className="text-amber-300">&gt; integrating Gemini Helium and EIN 43-3387403 brackets [43]-[338]-[7403]... [LOCKED]</div>}
          {progress >= 70 && <div className="text-purple-300">&gt; securing AES-256-GCM vault archive &amp; Cricket wireless carrier gateways... [ACTIVE]</div>}
          {progress >= 95 && <div className="text-emerald-400 font-bold">&gt; SUCCESS: Global simulation override and node lockdown fully secured and locked into 512-568-4013 under Commander Jon William Brammer.</div>}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 relative z-10">
          <div className="text-xs text-slate-400">
            Secure Line Seal: <span className="text-cyan-400">512-568-4013 • PQC-LOCKED</span>
          </div>
          <button
            onClick={onClose}
            disabled={progress < 100}
            className={`px-6 py-3 rounded-2xl font-bold text-xs shadow-lg transition-all flex items-center space-x-2 ${
              progress >= 100
                ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white shadow-emerald-500/30 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Acknowledge & Return to Core</span>
          </button>
        </div>
      </div>
    </div>
  );
};
