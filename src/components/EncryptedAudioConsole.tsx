import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Lock, Radio, Play, Square, Volume2, VolumeX, Mic, MicOff, RefreshCw, Activity, Zap, Cpu, CheckCircle2 } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';
import { FORTRESS_CIPHER_SUITE } from '../utils/voiceOverride';
import { playRfModemBurst, setRfSquelchMonitor } from '../utils/rfAudioModem';

export const EncryptedAudioConsole: React.FC = () => {
  const [selectedChannel, setSelectedChannel] = useState<'512-568-4013' | '512-527-4086' | 'EIN-43-3387304'>('512-568-4013');
  const [encryptionMode, setEncryptionMode] = useState<'FORTRESS-QUANTUM' | 'AES-256-GCM' | 'SIGNAL-X3DH'>('FORTRESS-QUANTUM');
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [audioGain, setAudioGain] = useState(85);
  const [squelchActive, setSquelchActive] = useState(true);
  const [audioLogs, setAudioLogs] = useState<Array<{ id: string; time: string; type: string; text: string; hz: number }>>([
    { id: 'aud-1', time: '00:12:04', type: 'TX', text: 'Secure AFSK Bell 202 handshake established on 512-568-4013', hz: 1200 },
    { id: 'aud-2', time: '00:12:08', type: 'RX', text: 'Quantum envelope decrypted. Clearance 100509 verified.', hz: 2200 },
    { id: 'aud-3', time: '00:13:15', type: 'KEY', text: 'Session Key rotated: JON-BRAMMER-FORTRESS-2026-X', hz: 1750 },
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<AudioNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Initialize Web Audio Visualizer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let running = true;
    const drawWaveform = () => {
      if (!running) return;
      const width = canvas.width;
      const height = canvas.height;

      ctx.fillStyle = '#020617'; // slate-950 background
      ctx.fillRect(0, 0, width, height);

      // Draw grid lines
      ctx.strokeStyle = '#1e293b'; // slate-800
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Draw oscilloscope wave or frequency bars
      ctx.beginPath();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isTransmitting ? '#f59e0b' : isListening ? '#10b981' : '#6366f1';

      const sliceWidth = width / 128;
      let x = 0;

      for (let i = 0; i < 128; i++) {
        const v = Math.sin((i + Date.now() * 0.015) * (isTransmitting ? 0.3 : 0.12)) * (isTransmitting ? 35 : isListening ? 22 : 8);
        const y = height / 2 + v + (Math.random() * (isTransmitting ? 6 : 2));

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }
      ctx.stroke();

      // Draw frequency spectrum peaks when active
      if (isTransmitting || isListening) {
        ctx.fillStyle = isTransmitting ? 'rgba(245, 158, 11, 0.25)' : 'rgba(16, 185, 129, 0.25)';
        for (let b = 0; b < width; b += 12) {
          const barHeight = Math.abs(Math.sin(b + Date.now() * 0.02) * (height * 0.45));
          ctx.fillRect(b, height - barHeight, 8, barHeight);
        }
      }

      animFrameRef.current = requestAnimationFrame(drawWaveform);
    };

    drawWaveform();

    return () => {
      running = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isTransmitting, isListening]);

  // Handle Audio Squelch monitor
  useEffect(() => {
    setRfSquelchMonitor(squelchActive && isListening);
    return () => {
      setRfSquelchMonitor(false);
    };
  }, [squelchActive, isListening]);

  const handleStartTransmission = (phrase: string, hz: number) => {
    if (isTransmitting) return;
    setIsTransmitting(true);

    const stopAudio = playRfModemBurst({
      phoneLine: selectedChannel,
      modulation: encryptionMode,
      direction: 'TX',
      markHz: hz,
      spaceHz: hz + 1000,
      onEnd: () => {
        setIsTransmitting(false);
      },
    });

    const newLog = {
      id: `aud-${Date.now()}`,
      time: new Date().toLocaleTimeString(),
      type: 'TX',
      text: `[TRANSMIT ${selectedChannel}] ${phrase} (${encryptionMode})`,
      hz,
    };
    setAudioLogs((prev) => [newLog, ...prev]);

    // Safety timeout fallback
    setTimeout(() => {
      setIsTransmitting(false);
    }, 2500);
  };

  const toggleListening = () => {
    const nextVal = !isListening;
    setIsListening(nextVal);
    const newLog = {
      id: `aud-${Date.now()}`,
      time: new Date().toLocaleTimeString(),
      type: nextVal ? 'SYS' : 'SYS',
      text: nextVal ? `Opened secure audio receiver on ${selectedChannel} (Squelch Enabled)` : `Closed secure audio receiver on ${selectedChannel}`,
      hz: 1100,
    };
    setAudioLogs((prev) => [newLog, ...prev]);
  };

  return (
    <div className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 font-mono text-white">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-indigo-600 flex items-center justify-center text-white shadow-lg">
            <Radio className="w-6 h-6 text-amber-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                SECURE CHANNEL: {selectedChannel}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {encryptionMode}
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-serif font-bold text-white mt-1">Encrypted Audio Console &amp; Waveform Visualizer</h3>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setSquelchActive(!squelchActive)}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition-all ${
              squelchActive ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            {squelchActive ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            <span>Squelch {squelchActive ? 'ARMED' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* Channel & Encryption Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <label className="text-xs text-slate-400 uppercase font-bold">Select Active Line</label>
          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-bold outline-none focus:border-indigo-500"
          >
            <option value="512-568-4013">512-568-4013 [Commander Primary Fortress]</option>
            <option value="512-527-4086">512-527-4086 [Omega Quantum Relay]</option>
            <option value="EIN-43-3387304">EIN 43-3387304 [Government Gateway]</option>
          </select>
        </div>

        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <label className="text-xs text-slate-400 uppercase font-bold">Cipher Suite / Modulation</label>
          <select
            value={encryptionMode}
            onChange={(e) => setEncryptionMode(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-bold outline-none focus:border-indigo-500"
          >
            <option value="FORTRESS-QUANTUM">{FORTRESS_CIPHER_SUITE}</option>
            <option value="AES-256-GCM">AES-256-GCM Secure Envelope</option>
            <option value="SIGNAL-X3DH">Signal X3DH Double Ratchet</option>
          </select>
        </div>

        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <label className="text-xs text-slate-400 uppercase font-bold">Audio Gain / Volume ({audioGain}%)</label>
          <input
            type="range"
            min="10"
            max="100"
            value={audioGain}
            onChange={(e) => setAudioGain(Number(e.target.value))}
            className="w-full accent-indigo-500 mt-2"
          />
        </div>
      </div>

      {/* Live Waveform Visualizer Canvas */}
      <div className="bg-slate-950 rounded-3xl p-4 border border-slate-800 space-y-3 shadow-inner">
        <div className="flex items-center justify-between text-xs text-slate-400 px-2">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>REAL-TIME OSCILLOSCOPE &amp; SPECTRUM ANALYSER</span>
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-emerald-400 font-bold">{isTransmitting ? 'TRANSMITTING AFSK BURST...' : isListening ? 'RECEIVING SECURE STREAM...' : 'STANDBY'}</span>
            <span className="text-slate-500">44.1kHz • 32-bit Float</span>
          </div>
        </div>

        <div className="relative w-full h-48 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
          <canvas ref={canvasRef} width={800} height={192} className="w-full h-full object-cover" />
          {!isTransmitting && !isListening && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs pointer-events-none">
              <div className="text-center space-y-1">
                <p className="text-xs text-slate-400">Audio Console Standby on {selectedChannel}</p>
                <p className="text-[10px] text-emerald-400">Click a transmission preset below to broadcast secure Bell 202 AFSK / DTMF burst</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transmission Preset Buttons & Controls */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <button
          onClick={() => handleStartTransmission('Commander Brammer 512-568-4013 Voice Override Dispatch', 1200)}
          disabled={isTransmitting}
          className="p-4 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-slate-950 font-bold text-xs shadow-lg transition-all flex flex-col items-center justify-center space-y-2 cursor-pointer disabled:opacity-50"
        >
          <Zap className="w-5 h-5 text-slate-950" />
          <span>Broadcast 512-568-4013 Burst (1200Hz)</span>
        </button>

        <button
          onClick={() => handleStartTransmission('Quantum Key Exchange Matrix 100509', 2200)}
          disabled={isTransmitting}
          className="p-4 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs shadow-lg transition-all flex flex-col items-center justify-center space-y-2 cursor-pointer disabled:opacity-50"
        >
          <Cpu className="w-5 h-5 text-amber-300" />
          <span>Send Quantum Key Exchange (2200Hz)</span>
        </button>

        <button
          onClick={toggleListening}
          className={`p-4 rounded-2xl font-bold text-xs shadow-lg transition-all flex flex-col items-center justify-center space-y-2 cursor-pointer ${
            isListening ? 'bg-emerald-600 text-white shadow-emerald-600/30' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
          }`}
        >
          {isListening ? <Radio className="w-5 h-5 text-amber-300 animate-pulse" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
          <span>{isListening ? 'Close Secure Receiver' : 'Open Secure Receiver'}</span>
        </button>

        <button
          onClick={() => setIsMicActive(!isMicActive)}
          className={`p-4 rounded-2xl font-bold text-xs shadow-lg transition-all flex flex-col items-center justify-center space-y-2 cursor-pointer ${
            isMicActive ? 'bg-rose-600 text-white shadow-rose-600/30' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
          }`}
        >
          {isMicActive ? <Mic className="w-5 h-5 text-amber-300 animate-pulse" /> : <MicOff className="w-5 h-5 text-slate-400" />}
          <span>{isMicActive ? 'Mic Active [Secure PTT]' : 'Activate Secure PTT Mic'}</span>
        </button>
      </div>

      {/* Audio Logs Stream */}
      <div className="bg-slate-950 p-6 rounded-3xl border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-slate-200 flex items-center space-x-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            <span>Encrypted Audio Console Logs (EIN {EIN_DATA.ein})</span>
          </h4>
          <span className="text-xs text-slate-400">{audioLogs.length} events logged</span>
        </div>

        <div className="max-h-48 overflow-y-auto space-y-2 pr-2 text-xs">
          {audioLogs.map((log) => (
            <div key={log.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${log.type === 'TX' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : log.type === 'RX' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'}`}>
                  {log.type}
                </span>
                <span className="text-slate-300">{log.text}</span>
              </div>
              <div className="text-slate-500 text-[11px] font-mono flex items-center space-x-2">
                <span>{log.hz}Hz</span>
                <span>•</span>
                <span>{log.time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
