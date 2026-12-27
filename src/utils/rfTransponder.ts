import { FORTRESS_PHONE_DISPLAY, formatFortressLine } from './voiceOverride.ts';

export const RF_TRANSPONDER_STATE_STORAGE_KEY = 'apex_5125684013_rf_state';
export const RF_TRANSPONDER_FRAMES_STORAGE_KEY = 'apex_5125684013_rf_frames';
export const RF_TRANSPONDER_UPDATED_EVENT = 'apex-5125684013-rf-updated';

export type RfModulation = 'AFSK-1200' | 'FM' | 'FSK-Encrypted' | 'OFDM-5G' | 'LSB-SSB';
export type RfDirection = 'TX' | 'RX' | 'TRANSPONDER_REPLY';

export interface RfBandPreset {
  id: string;
  name: string;
  shortLabel: string;
  frequencyMhz: number;
  bandwidthKhz: number;
  modulation: RfModulation;
  squelchCode: string;
  defaultPowerWatts: number;
  description: string;
}

export interface RfLinkBudget {
  frequencyMhz: number;
  fsplDb: number;
  txPowerDbm: number;
  rssiDbm: number;
  noiseFloorDbm: number;
  snrDb: number;
  channelCapacityKbps: number;
  quality: 'STRONG' | 'NOMINAL' | 'MARGINAL' | 'WEAK';
}

export interface RfTransponderConfig {
  transponderId: string;
  phoneLine: string;
  callsign: string;
  transceiverOnline: boolean;
  transponderArmed: boolean;
  autoRespondEnabled: boolean;
  frequencyMhz: number;
  bandwidthKhz: number;
  modulation: RfModulation;
  squelchCode: string;
  txPowerWatts: number;
  rxGainDb: number;
  distanceKm: number;
  activeBandId: string;
  txCount: number;
  rxCount: number;
  transponderReplyCount: number;
  lastHeartbeatAt: string;
  updatedAt: string;
}

export interface RfFramePacket {
  id: string;
  sequenceNumber: number;
  direction: RfDirection;
  phoneLine: string;
  sourceCallsign: string;
  targetCallsign: string;
  frequencyMhz: number;
  modulation: RfModulation;
  squelchCode: string;
  payload: string;
  crc16Hex: string;
  afskMarkHz: number;
  afskSpaceHz: number;
  morseCallsign: string;
  dtmfTones: number[][];
  rssiDbm: number;
  snrDb: number;
  sessionKeyId: string;
  signalSessionId: string;
  sha256: string;
  timestamp: string;
}

export const RF_BAND_PRESETS: readonly RfBandPreset[] = [
  {
    id: 'band-700-lte',
    name: '700 MHz Cellular / FirstNet Responder',
    shortLabel: '700.000 MHz',
    frequencyMhz: 700.0,
    bandwidthKhz: 200,
    modulation: 'OFDM-5G',
    squelchCode: '156.7 Hz',
    defaultPowerWatts: 10,
    description: 'Primary cellular RF responder bridge synchronized to line 512-568-4013.',
  },
  {
    id: 'band-433-ism',
    name: '433.92 MHz ISM Digital Transponder',
    shortLabel: '433.920 MHz',
    frequencyMhz: 433.92,
    bandwidthKhz: 25,
    modulation: 'AFSK-1200',
    squelchCode: '141.3 Hz',
    defaultPowerWatts: 5,
    description: 'Bell 202 AFSK packet radio telemetry and short-burst phone transponder carrier.',
  },
  {
    id: 'band-146-vhf',
    name: '146.52 MHz VHF Tactical Simplex',
    shortLabel: '146.520 MHz',
    frequencyMhz: 146.52,
    bandwidthKhz: 12.5,
    modulation: 'FM',
    squelchCode: '100.0 Hz',
    defaultPowerWatts: 25,
    description: 'Long-range VHF calling simplex with CTCSS tone-coded phone response.',
  },
  {
    id: 'band-462-uhf',
    name: '462.5625 MHz UHF GMRS Repeater',
    shortLabel: '462.5625 MHz',
    frequencyMhz: 462.5625,
    bandwidthKhz: 20,
    modulation: 'FSK-Encrypted',
    squelchCode: '156.7 Hz',
    defaultPowerWatts: 15,
    description: 'UHF encrypted voice/text packet transponder bridge.',
  },
  {
    id: 'band-850-cell',
    name: '850 MHz Cellular Uplink / Downlink',
    shortLabel: '850.000 MHz',
    frequencyMhz: 850.0,
    bandwidthKhz: 200,
    modulation: 'OFDM-5G',
    squelchCode: '167.9 Hz',
    defaultPowerWatts: 12,
    description: 'Band 5 cellular RF carrier bridge for real-time phone signal response.',
  },
  {
    id: 'band-1900-pcs',
    name: '1900 MHz PCS Band 2 Transceiver',
    shortLabel: '1900.000 MHz',
    frequencyMhz: 1900.0,
    bandwidthKhz: 200,
    modulation: 'FSK-Encrypted',
    squelchCode: '203.5 Hz',
    defaultPowerWatts: 8,
    description: 'High-band PCS digital packet transponder link.',
  },
];

const DTMF_FREQ_MAP: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

const MORSE_MAP: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
};

export function normalizeRfFrequencyMhz(value: unknown, fallback = 700.0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(0.5, Math.min(6000, num));
  return Math.round(clamped * 10000) / 10000;
}

export function normalizeTxPowerWatts(value: unknown, fallback = 10): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(0.1, Math.min(100, num));
  return Math.round(clamped * 10) / 10;
}

export function normalizeRxGainDb(value: unknown, fallback = 24): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.max(0, Math.min(60, num)));
}

export function normalizeBandwidthKhz(value: unknown, fallback = 25): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(3, Math.min(5000, num));
  return Math.round(clamped * 10) / 10;
}

export function normalizeDistanceKm(value: unknown, fallback = 4.2): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(0.05, Math.min(500, num));
  return Math.round(clamped * 100) / 100;
}

export function normalizeSquelchCode(value: unknown, fallback = '156.7 Hz'): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function normalizeRfModulation(value: unknown, fallback: RfModulation = 'OFDM-5G'): RfModulation {
  const allowed: RfModulation[] = ['AFSK-1200', 'FM', 'FSK-Encrypted', 'OFDM-5G', 'LSB-SSB'];
  return typeof value === 'string' && allowed.includes(value as RfModulation)
    ? (value as RfModulation)
    : fallback;
}

export function buildPhoneCallsign(phoneLine: string = FORTRESS_PHONE_DISPLAY): string {
  const digits = formatFortressLine(phoneLine).replace(/\D/g, '');
  return `BRAMMER-${digits || '5125684013'}`;
}

export function computeCrc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function encodeDtmfForPhoneLine(phoneLine: string = FORTRESS_PHONE_DISPLAY): number[][] {
  const clean = phoneLine.replace(/[^0-9*#]/g, '');
  const tones: number[][] = [];
  for (const ch of clean) {
    const pair = DTMF_FREQ_MAP[ch];
    if (pair) tones.push([pair[0], pair[1]]);
  }
  return tones;
}

export function encodeMorseCode(text: string): string {
  const upper = text.toUpperCase();
  const tokens: string[] = [];
  for (const ch of upper) {
    if (ch === ' ') {
      tokens.push('/');
    } else if (MORSE_MAP[ch]) {
      tokens.push(MORSE_MAP[ch]);
    }
  }
  return tokens.join(' ');
}

export function calculateLinkBudgetMetrics(params: {
  frequencyMhz: number;
  txPowerWatts: number;
  rxGainDb: number;
  distanceKm: number;
  bandwidthKhz: number;
}): RfLinkBudget {
  const frequencyMhz = normalizeRfFrequencyMhz(params.frequencyMhz, 700.0);
  const txPowerWatts = normalizeTxPowerWatts(params.txPowerWatts, 10);
  const rxGainDb = normalizeRxGainDb(params.rxGainDb, 24);
  const distanceKm = normalizeDistanceKm(params.distanceKm, 4.2);
  const bandwidthKhz = normalizeBandwidthKhz(params.bandwidthKhz, 25);

  // Free-space path loss: FSPL(dB) = 32.44 + 20*log10(f_MHz) + 20*log10(d_km)
  const fsplDb =
    32.44 + 20 * Math.log10(Math.max(0.5, frequencyMhz)) + 20 * Math.log10(Math.max(0.05, distanceKm));

  const txPowerDbm = 10 * Math.log10(txPowerWatts * 1000);
  // Tx antenna gain 3 dBi + configurable Rx gain - moderate urban fade margin (14 dB)
  const antennaAndFadeNetDb = 3 + rxGainDb * 0.45 - 14;
  const rssiDbm = txPowerDbm - fsplDb + antennaAndFadeNetDb;

  // Thermal noise floor kTB = -174 dBm/Hz + 10*log10(BW_Hz) + 5 dB receiver noise figure
  const bwHz = bandwidthKhz * 1000;
  const noiseFloorDbm = -174 + 10 * Math.log10(bwHz) + 5;
  const snrDb = rssiDbm - noiseFloorDbm;

  // Shannon-Hartley spectral throughput estimate
  const snrLinear = Math.pow(10, Math.max(-10, snrDb) / 10);
  const channelCapacityKbps = (bwHz * Math.log2(1 + snrLinear)) / 1000;

  let quality: RfLinkBudget['quality'] = 'STRONG';
  if (snrDb < 8) {
    quality = 'WEAK';
  } else if (snrDb < 18) {
    quality = 'MARGINAL';
  } else if (snrDb < 30) {
    quality = 'NOMINAL';
  }

  return {
    frequencyMhz,
    fsplDb: Math.round(fsplDb * 10) / 10,
    txPowerDbm: Math.round(txPowerDbm * 10) / 10,
    rssiDbm: Math.round(rssiDbm * 10) / 10,
    noiseFloorDbm: Math.round(noiseFloorDbm * 10) / 10,
    snrDb: Math.round(snrDb * 10) / 10,
    channelCapacityKbps: Math.round(channelCapacityKbps * 10) / 10,
    quality,
  };
}

export function shouldAutoTranspond(params: {
  config: Pick<
    RfTransponderConfig,
    'transceiverOnline' | 'transponderArmed' | 'autoRespondEnabled' | 'squelchCode' | 'phoneLine'
  >;
  incomingSquelch: string;
  targetPhoneLine: string;
}): { autoReply: boolean; reason: string } {
  const { config, incomingSquelch, targetPhoneLine } = params;
  if (!config.transceiverOnline) {
    return { autoReply: false, reason: 'RF transceiver is switched offline.' };
  }
  if (!config.transponderArmed) {
    return { autoReply: false, reason: 'Transponder armed lock is disabled.' };
  }
  if (!config.autoRespondEnabled) {
    return { autoReply: false, reason: 'Automatic RF reply is paused (RX monitor only).' };
  }
  const normalizedTarget = formatFortressLine(targetPhoneLine || config.phoneLine);
  const normalizedOwn = formatFortressLine(config.phoneLine);
  if (normalizedTarget !== normalizedOwn) {
    return {
      autoReply: false,
      reason: `Incoming frame addressed to ${normalizedTarget}, not ${normalizedOwn}.`,
    };
  }
  const cleanOwnSquelch = normalizeSquelchCode(config.squelchCode).toLowerCase();
  const cleanIncomingSquelch = normalizeSquelchCode(incomingSquelch, '').toLowerCase();
  if (cleanIncomingSquelch && cleanIncomingSquelch !== cleanOwnSquelch) {
    return {
      autoReply: false,
      reason: `Squelch mismatch (${cleanIncomingSquelch} != ${cleanOwnSquelch}).`,
    };
  }
  return {
    autoReply: true,
    reason: `Squelch ${config.squelchCode} matched — transmitting signed RF responder frame.`,
  };
}

export function generateRfSpectrumBins(params: {
  noiseFloorDbm: number;
  rssiDbm: number;
  bandwidthKhz: number;
  activeBurst: boolean;
  phase: number;
  binCount?: number;
}): number[] {
  const binCount = Math.max(16, Math.min(256, Math.floor(params.binCount ?? 72)));
  const centerIdx = (binCount - 1) / 2;
  const spreadBins = Math.max(2.2, Math.min(12, params.bandwidthKhz / 24));
  const peakHeight = Math.max(8, params.rssiDbm - params.noiseFloorDbm + (params.activeBurst ? 14 : 0));

  const bins: number[] = [];
  for (let i = 0; i < binCount; i += 1) {
    const dist = i - centerIdx;
    // Calibrated Lorentzian carrier + sideband lobes
    const mainLobe = peakHeight / (1 + Math.pow(dist / spreadBins, 2));
    const sideLobe =
      (peakHeight * 0.22) / (1 + Math.pow((Math.abs(dist) - spreadBins * 2.1) / 1.4, 2));
    const deterministicRipple =
      Math.sin(params.phase * 1.7 + i * 0.85) * 1.8 +
      Math.cos(params.phase * 0.9 - i * 1.3) * 1.1;

    const dbm = params.noiseFloorDbm + mainLobe + sideLobe + deterministicRipple;
    bins.push(Math.round(Math.max(-135, Math.min(-5, dbm)) * 10) / 10);
  }
  return bins;
}

export function createInitialRfTransponderConfig(
  phoneLine: string = FORTRESS_PHONE_DISPLAY,
  nowMs: number = Date.now()
): RfTransponderConfig {
  const cleanLine = formatFortressLine(phoneLine);
  const preset = RF_BAND_PRESETS[0];
  const timestamp = new Date(nowMs).toISOString();
  return {
    transponderId: `RF-TXP-${cleanLine.replace(/\D/g, '')}`,
    phoneLine: cleanLine,
    callsign: buildPhoneCallsign(cleanLine),
    transceiverOnline: true,
    transponderArmed: true,
    autoRespondEnabled: true,
    frequencyMhz: preset.frequencyMhz,
    bandwidthKhz: preset.bandwidthKhz,
    modulation: preset.modulation,
    squelchCode: preset.squelchCode,
    txPowerWatts: preset.defaultPowerWatts,
    rxGainDb: 24,
    distanceKm: 4.2,
    activeBandId: preset.id,
    txCount: 0,
    rxCount: 0,
    transponderReplyCount: 0,
    lastHeartbeatAt: timestamp,
    updatedAt: timestamp,
  };
}
