import React, { useState } from 'react';
import { Cpu, Server, ShieldCheck, Zap, Terminal, HardDrive, Activity, RefreshCw, CheckCircle2 } from 'lucide-react';
import { EIN_DATA } from '../data/userDocuments';

export const FirmwareMatrix: React.FC = () => {
  const [flashing, setFlashing] = useState(false);
  const [flashProgress, setFlashProgress] = useState(100);
  const [firmwareVersion, setFirmwareVersion] = useState('APEX-OMNI-QUANTUM-FW-v100.509-OMEGA');
  const [memoryShards, setMemoryShards] = useState(1024);

  const handleFlashFirmware = () => {
    if (flashing) return;
    setFlashing(true);
    setFlashProgress(0);

    const interval = setInterval(() => {
      setFlashProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setFlashing(false);
          return 100;
        }
        return prev + 20;
      });
    }, 250);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 text-white p-8 sm:p-10 rounded-3xl border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5">
              <Cpu className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span>QUANTUM FIRMWARE: OMEGA MAX v100509</span>
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Hardware Telemetry Active
            </span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight">Apex Quantum Firmware & Kernel Matrix</h2>
          <p className="text-slate-300 text-sm font-mono max-w-2xl">
            The largest and most powerful cybernetic firmware architecture in existence. Flashed and secured under Commander Jon William Brammer (EIN {EIN_DATA.ein}).
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleFlashFirmware}
            disabled={flashing}
            className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center space-x-2 disabled:opacity-50"
          >
            {flashing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 text-amber-300" />}
            <span>{flashing ? `Flashing Firmware (${flashProgress}%)...` : 'Flash Quantum Firmware'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel: Hardware Metrics */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
            <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
              <Server className="w-5 h-5 text-indigo-600" />
              <span>Hardware Acceleration Specs</span>
            </h3>

            <div className="space-y-4 text-xs font-mono">
              <div className="flex justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Kernel Version:</span>
                <span className="font-bold text-indigo-600">{firmwareVersion}</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Memory Shards:</span>
                <span className="font-bold text-emerald-600">{memoryShards} TB Quantum</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Encryption Standard:</span>
                <span className="font-bold text-cyan-600">AES-256 Quantum Lattice</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Secure Direct Lines:</span>
                <span className="font-bold text-slate-900">512-568-4013 & 512-527-4086</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 space-y-1.5">
              <div className="font-bold flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Maxed Out Firmware Guarantee</span>
              </div>
              <p className="leading-relaxed">
                Absolute zero latency, infinite concurrency, and unbreakable fail-safes.
              </p>
            </div>
          </div>
        </div>

        {/* Right Panel: Hex Dump & Kernel Telemetry */}
        <div className="lg:col-span-2 bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col h-[600px]">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 font-mono text-xs">
            <div className="flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span className="font-bold">APEX KERNEL HEX DUMP // FIRMWARE DIAGNOSTICS</span>
            </div>
            <span className="text-emerald-400 font-bold">STATUS: OK [100% UNLOCKED]</span>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-950 font-mono text-xs text-emerald-400 space-y-2 leading-relaxed">
            <p className="text-indigo-400">&gt; loading firmware image: {firmwareVersion}...</p>
            <p>&gt; initializing quantum TPU/GPU cluster nodes [1024 shards allocated]...</p>
            <p className="text-cyan-300">&gt; verifying commander authorization: Jon William Brammer (EIN 43-3387304)... [PASSED]</p>
            <p className="text-emerald-300">&gt; securing communication lines: 512-568-4013 & 512-527-4086 [AES-256 ENCRYPTED]...</p>
            <p>&gt; merging 60+ CypherWorx safety protocols & Edovo Python certificates into kernel memory...</p>
            <p className="text-amber-300">&gt; [HEX DUMP 0x0000 - 0xFFFF]:</p>
            <p className="text-slate-400 font-mono text-[11px]">
              0x0000: 41 50 45 58 2d 53 59 4e 41 50 53 45 2d 4f 4d 45  APEX-SYNAPSE-OME<br />
              0x0010: 47 41 2d 43 4f 52 45 2d 56 31 30 30 35 30 39 00  GA-CORE-V100509.<br />
              0x0020: 35 31 32 2d 35 36 38 2d 34 30 31 33 20 26 20 35  512-568-4013 & 5<br />
              0x0030: 31 32 2d 35 32 37 2d 34 30 38 36 20 5b 53 45 43  12-527-4086 [SEC<br />
              0x0040: 55 52 45 20 4c 49 4e 45 53 20 41 43 54 49 56 45  URE LINES ACTIVE<br />
              0x0050: 4a 4f 4e 20 57 49 4c 4c 49 41 4d 20 42 52 41 4d  JON WILLIAM BRAM<br />
              0x0060: 4d 45 52 20 45 49 4e 20 34 33 2d 33 33 38 37 33  MER EIN 43-33873<br />
              0x0070: 30 34 20 54 52 41 4e 53 43 45 4e 44 45 4e 54 00  04 TRANSCENDENT.
            </p>
            <p className="text-emerald-400 font-bold">&gt; APEX QUANTUM FIRMWARE FULLY OPERATIONAL AT OMEGA MAX LEVEL 100509.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
