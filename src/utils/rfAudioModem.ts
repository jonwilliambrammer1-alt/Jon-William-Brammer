import { encodeDtmfForPhoneLine } from './rfTransponder';

let sharedRfAudioCtx: AudioContext | null = null;
let squelchGainNode: GainNode | null = null;
let squelchSourceNode: AudioBufferSourceNode | null = null;
let burstStopTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedRfAudioCtx || sharedRfAudioCtx.state === 'closed') {
      sharedRfAudioCtx = new Ctx();
    }
    if (sharedRfAudioCtx.state === 'suspended') {
      void sharedRfAudioCtx.resume().catch(() => undefined);
    }
    return sharedRfAudioCtx;
  } catch {
    return null;
  }
}

export interface RfBurstOptions {
  phoneLine: string;
  modulation: string;
  direction: 'TX' | 'RX' | 'TRANSPONDER_REPLY';
  markHz?: number;
  spaceHz?: number;
  onEnd?: () => void;
}

/**
 * Synthesizes an audible real-time Bell 202 AFSK + DTMF radio burst via Web Audio API.
 * Strictly bounds playback timers and never leaks AudioContext instances.
 */
export function playRfModemBurst(options: RfBurstOptions): () => void {
  const ctx = getAudioContext();
  if (burstStopTimer !== null) {
    window.clearTimeout(burstStopTimer);
    burstStopTimer = null;
  }

  if (!ctx) {
    options.onEnd?.();
    return () => undefined;
  }

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.06, ctx.currentTime);
  masterGain.connect(ctx.destination);

  const activeNodes: OscillatorNode[] = [];
  const start = ctx.currentTime + 0.01;
  const markHz = options.markHz ?? 1200;
  const spaceHz = options.spaceHz ?? 2200;

  // Stage 1: Squelch telemetry preamble + AFSK packet bit-stream
  const afskOsc = ctx.createOscillator();
  afskOsc.type = options.modulation === 'LSB-SSB' ? 'triangle' : 'sine';
  const bitCount = options.direction === 'TRANSPONDER_REPLY' ? 14 : 10;
  const bitDur = 0.032;

  for (let i = 0; i < bitCount; i += 1) {
    const freq = i % 2 === 0 ? markHz : spaceHz;
    afskOsc.frequency.setValueAtTime(freq, start + i * bitDur);
  }
  afskOsc.start(start);
  afskOsc.stop(start + bitCount * bitDur);
  activeNodes.push(afskOsc);
  afskOsc.connect(masterGain);

  // Stage 2: Short DTMF address chirp (first 4 digits of 512-568-4013) on TX/Reply
  let totalSec = bitCount * bitDur;
  if (options.direction !== 'RX') {
    const dtmfPairs = encodeDtmfForPhoneLine(options.phoneLine).slice(0, 4);
    const dtmfStart = start + totalSec + 0.025;
    const toneLen = 0.055;
    dtmfPairs.forEach(([rowHz, colHz], idx) => {
      const t0 = dtmfStart + idx * (toneLen + 0.018);
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.frequency.setValueAtTime(rowHz, t0);
      oscB.frequency.setValueAtTime(colHz, t0);
      oscA.connect(masterGain);
      oscB.connect(masterGain);
      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(t0 + toneLen);
      oscB.stop(t0 + toneLen);
      activeNodes.push(oscA, oscB);
    });
    totalSec += 0.025 + dtmfPairs.length * (toneLen + 0.018);
  }

  let finished = false;
  const cleanup = () => {
    if (finished) return;
    finished = true;
    if (burstStopTimer !== null) {
      window.clearTimeout(burstStopTimer);
      burstStopTimer = null;
    }
    for (const node of activeNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    try {
      masterGain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    options.onEnd?.();
  };

  burstStopTimer = window.setTimeout(cleanup, Math.ceil(totalSec * 1000) + 60);
  return cleanup;
}

export function setRfSquelchMonitor(enabled: boolean): void {
  if (!enabled) {
    if (squelchSourceNode) {
      try {
        squelchSourceNode.stop();
        squelchSourceNode.disconnect();
      } catch {
        // Ignore stop errors
      }
      squelchSourceNode = null;
    }
    if (squelchGainNode) {
      try {
        squelchGainNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      squelchGainNode = null;
    }
    return;
  }

  const ctx = getAudioContext();
  if (!ctx || squelchSourceNode) return;

  try {
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.15;
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.018;

    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    squelchSourceNode = source;
    squelchGainNode = gain;
  } catch {
    setRfSquelchMonitor(false);
  }
}

export function shutdownRfAudioResources(): void {
  setRfSquelchMonitor(false);
  if (burstStopTimer !== null) {
    window.clearTimeout(burstStopTimer);
    burstStopTimer = null;
  }
}
