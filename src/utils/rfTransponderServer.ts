import crypto from 'crypto';
import {
  calculateLinkBudgetMetrics,
  computeCrc16Ccitt,
  createInitialRfTransponderConfig,
  encodeDtmfForPhoneLine,
  encodeMorseCode,
  generateRfSpectrumBins,
  normalizeBandwidthKhz,
  normalizeDistanceKm,
  normalizeRfFrequencyMhz,
  normalizeRfModulation,
  normalizeRxGainDb,
  normalizeSquelchCode,
  normalizeTxPowerWatts,
  shouldAutoTranspond,
  type RfDirection,
  type RfFramePacket,
  type RfLinkBudget,
  type RfModulation,
  type RfTransponderConfig,
} from './rfTransponder.ts';
import { sealWithSignalProtocol } from './signalServerCrypto.ts';
import { FORTRESS_PHONE_DISPLAY, formatFortressLine } from './voiceOverride.ts';

interface ServerRfStation {
  config: RfTransponderConfig;
  frames: RfFramePacket[];
  sequenceCounter: number;
  sessionSeed: Buffer;
}

const rfStations = new Map<string, ServerRfStation>();
const rfListeners = new Map<string, Set<(event: string, payload: unknown) => void>>();

function notifyRfSubscribers(phoneLine: string, event: string, payload: unknown): void {
  const subs = rfListeners.get(phoneLine);
  if (!subs || subs.size === 0) return;
  for (const send of subs) {
    try {
      send(event, payload);
    } catch {
      // Ignore closed SSE subscriber callbacks
    }
  }
}

export function subscribeRfEvents(
  phoneLine: string,
  listener: (event: string, payload: unknown) => void
): () => void {
  const cleanLine = formatFortressLine(phoneLine || FORTRESS_PHONE_DISPLAY);
  let subs = rfListeners.get(cleanLine);
  if (!subs) {
    subs = new Set();
    rfListeners.set(cleanLine, subs);
  }
  subs.add(listener);
  return () => {
    subs?.delete(listener);
    if (subs && subs.size === 0) {
      rfListeners.delete(cleanLine);
    }
  };
}

function getOrCreateStation(phoneLine: string): ServerRfStation {
  const cleanLine = formatFortressLine(phoneLine || FORTRESS_PHONE_DISPLAY);
  let station = rfStations.get(cleanLine);
  if (!station) {
    station = {
      config: createInitialRfTransponderConfig(cleanLine),
      frames: [],
      sequenceCounter: 0,
      sessionSeed: crypto.randomBytes(32),
    };
    rfStations.set(cleanLine, station);
  }
  return station;
}

function createSignedRfFrame(
  masterKey: Buffer,
  station: ServerRfStation,
  params: {
    direction: RfDirection;
    sourceCallsign: string;
    targetCallsign: string;
    payload: string;
    squelchCode: string;
  }
): RfFramePacket {
  station.sequenceCounter += 1;
  const seq = station.sequenceCounter;
  const cfg = station.config;
  const timestamp = new Date().toISOString();
  const budget = calculateLinkBudgetMetrics({
    frequencyMhz: cfg.frequencyMhz,
    txPowerWatts: cfg.txPowerWatts,
    rxGainDb: cfg.rxGainDb,
    distanceKm: cfg.distanceKm,
    bandwidthKhz: cfg.bandwidthKhz,
  });

  const frameHeader = `${params.sourceCallsign}>${params.targetCallsign}:${cfg.frequencyMhz.toFixed(4)}MHz:${params.payload}`;
  const crc16Hex = computeCrc16Ccitt(frameHeader);

  const signalSealed = sealWithSignalProtocol(masterKey, {
    channelId: 'fortress-512-568-4013',
    channelName: `RF ${cfg.frequencyMhz.toFixed(3)} MHz Transponder`,
    plaintext: `[RF-${params.direction} #${seq}] ${frameHeader} [CRC16=${crc16Hex}]`,
  });

  const frameHmac = crypto
    .createHmac('sha256', Buffer.concat([masterKey, station.sessionSeed]))
    .update(`${seq}:${params.direction}:${frameHeader}:${crc16Hex}:${timestamp}`)
    .digest('hex');

  const frame: RfFramePacket = {
    id: `RF-${seq}-${frameHmac.slice(0, 6).toUpperCase()}`,
    sequenceNumber: seq,
    direction: params.direction,
    phoneLine: cfg.phoneLine,
    sourceCallsign: params.sourceCallsign,
    targetCallsign: params.targetCallsign,
    frequencyMhz: cfg.frequencyMhz,
    modulation: cfg.modulation,
    squelchCode: params.squelchCode,
    payload: params.payload,
    crc16Hex,
    afskMarkHz: cfg.modulation === 'LSB-SSB' ? 1400 : 1200,
    afskSpaceHz: cfg.modulation === 'LSB-SSB' ? 2100 : 2200,
    morseCallsign: encodeMorseCode(params.sourceCallsign.slice(0, 12)),
    dtmfTones: encodeDtmfForPhoneLine(cfg.phoneLine),
    rssiDbm: budget.rssiDbm,
    snrDb: budget.snrDb,
    sessionKeyId: `RF-KEY-${frameHmac.slice(0, 10).toUpperCase()}`,
    signalSessionId: signalSealed.envelope.sessionId,
    sha256: frameHmac,
    timestamp,
  };

  station.frames = [frame, ...station.frames].slice(0, 100);
  return frame;
}

export function getOrInitServerRfState(
  _masterKey: Buffer,
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): {
  config: RfTransponderConfig;
  linkBudget: RfLinkBudget;
  spectrumBins: number[];
  frames: RfFramePacket[];
} {
  const station = getOrCreateStation(phoneLine);
  const cfg = station.config;
  const linkBudget = calculateLinkBudgetMetrics({
    frequencyMhz: cfg.frequencyMhz,
    txPowerWatts: cfg.txPowerWatts,
    rxGainDb: cfg.rxGainDb,
    distanceKm: cfg.distanceKm,
    bandwidthKhz: cfg.bandwidthKhz,
  });
  const spectrumBins = generateRfSpectrumBins({
    noiseFloorDbm: linkBudget.noiseFloorDbm,
    rssiDbm: linkBudget.rssiDbm,
    bandwidthKhz: cfg.bandwidthKhz,
    activeBurst: cfg.transceiverOnline,
    phase: Date.now() / 1000,
  });
  return {
    config: cfg,
    linkBudget,
    spectrumBins,
    frames: station.frames,
  };
}

export function updateServerRfConfig(
  _masterKey: Buffer,
  options: {
    phoneLine?: string;
    transceiverOnline?: boolean;
    transponderArmed?: boolean;
    autoRespondEnabled?: boolean;
    frequencyMhz?: number;
    bandwidthKhz?: number;
    modulation?: RfModulation;
    squelchCode?: string;
    txPowerWatts?: number;
    rxGainDb?: number;
    distanceKm?: number;
    activeBandId?: string;
  }
): {
  config: RfTransponderConfig;
  linkBudget: RfLinkBudget;
} {
  const station = getOrCreateStation(options.phoneLine || FORTRESS_PHONE_DISPLAY);
  const prev = station.config;
  const nowIso = new Date().toISOString();

  station.config = {
    ...prev,
    transceiverOnline:
      typeof options.transceiverOnline === 'boolean'
        ? options.transceiverOnline
        : prev.transceiverOnline,
    transponderArmed:
      typeof options.transponderArmed === 'boolean'
        ? options.transponderArmed
        : prev.transponderArmed,
    autoRespondEnabled:
      typeof options.autoRespondEnabled === 'boolean'
        ? options.autoRespondEnabled
        : prev.autoRespondEnabled,
    frequencyMhz:
      options.frequencyMhz !== undefined
        ? normalizeRfFrequencyMhz(options.frequencyMhz, prev.frequencyMhz)
        : prev.frequencyMhz,
    bandwidthKhz:
      options.bandwidthKhz !== undefined
        ? normalizeBandwidthKhz(options.bandwidthKhz, prev.bandwidthKhz)
        : prev.bandwidthKhz,
    modulation:
      options.modulation !== undefined
        ? normalizeRfModulation(options.modulation, prev.modulation)
        : prev.modulation,
    squelchCode:
      options.squelchCode !== undefined
        ? normalizeSquelchCode(options.squelchCode, prev.squelchCode)
        : prev.squelchCode,
    txPowerWatts:
      options.txPowerWatts !== undefined
        ? normalizeTxPowerWatts(options.txPowerWatts, prev.txPowerWatts)
        : prev.txPowerWatts,
    rxGainDb:
      options.rxGainDb !== undefined
        ? normalizeRxGainDb(options.rxGainDb, prev.rxGainDb)
        : prev.rxGainDb,
    distanceKm:
      options.distanceKm !== undefined
        ? normalizeDistanceKm(options.distanceKm, prev.distanceKm)
        : prev.distanceKm,
    activeBandId:
      typeof options.activeBandId === 'string' && options.activeBandId.trim()
        ? options.activeBandId.trim().slice(0, 48)
        : prev.activeBandId,
    lastHeartbeatAt: nowIso,
    updatedAt: nowIso,
  };

  const linkBudget = calculateLinkBudgetMetrics({
    frequencyMhz: station.config.frequencyMhz,
    txPowerWatts: station.config.txPowerWatts,
    rxGainDb: station.config.rxGainDb,
    distanceKm: station.config.distanceKm,
    bandwidthKhz: station.config.bandwidthKhz,
  });

  notifyRfSubscribers(station.config.phoneLine, 'rf-config', {
    config: station.config,
    linkBudget,
  });

  return { config: station.config, linkBudget };
}

export function transmitRfFrameOnServer(
  masterKey: Buffer,
  options: {
    phoneLine?: string;
    payload: string;
    targetCallsign?: string;
  }
): {
  config: RfTransponderConfig;
  linkBudget: RfLinkBudget;
  frame: RfFramePacket;
} {
  const station = getOrCreateStation(options.phoneLine || FORTRESS_PHONE_DISPLAY);
  if (!station.config.transceiverOnline) {
    throw new Error('Switch RF Transceiver Online before transmitting a radio frame.');
  }

  const cleanPayload = options.payload.trim().slice(0, 500);
  if (!cleanPayload) {
    throw new Error('RF transmission payload cannot be empty.');
  }

  const cleanTarget =
    typeof options.targetCallsign === 'string' && options.targetCallsign.trim()
      ? options.targetCallsign.trim().toUpperCase().slice(0, 32)
      : 'APEX-RELAY-BASE';

  const frame = createSignedRfFrame(masterKey, station, {
    direction: 'TX',
    sourceCallsign: station.config.callsign,
    targetCallsign: cleanTarget,
    payload: cleanPayload,
    squelchCode: station.config.squelchCode,
  });

  const nowIso = new Date().toISOString();
  station.config = {
    ...station.config,
    txCount: station.config.txCount + 1,
    lastHeartbeatAt: nowIso,
    updatedAt: nowIso,
  };

  const linkBudget = calculateLinkBudgetMetrics({
    frequencyMhz: station.config.frequencyMhz,
    txPowerWatts: station.config.txPowerWatts,
    rxGainDb: station.config.rxGainDb,
    distanceKm: station.config.distanceKm,
    bandwidthKhz: station.config.bandwidthKhz,
  });

  notifyRfSubscribers(station.config.phoneLine, 'rf-frame', {
    frame,
    config: station.config,
    linkBudget,
  });

  return { config: station.config, linkBudget, frame };
}

export function receiveRfPingOnServer(
  masterKey: Buffer,
  options: {
    phoneLine?: string;
    sourceCallsign?: string;
    incomingSquelch?: string;
    incomingMessage: string;
    replyText?: string;
  }
): {
  config: RfTransponderConfig;
  linkBudget: RfLinkBudget;
  rxFrame: RfFramePacket;
  replyFrame: RfFramePacket | null;
  transponderDecision: { autoReply: boolean; reason: string };
} {
  const station = getOrCreateStation(options.phoneLine || FORTRESS_PHONE_DISPLAY);
  const cleanMsg = options.incomingMessage.trim().slice(0, 500);
  if (!cleanMsg) {
    throw new Error('Incoming RF signal payload cannot be empty.');
  }

  const cleanSource =
    typeof options.sourceCallsign === 'string' && options.sourceCallsign.trim()
      ? options.sourceCallsign.trim().toUpperCase().slice(0, 32)
      : 'REMOTE-RF-NODE';

  const cleanIncomingSquelch = normalizeSquelchCode(
    options.incomingSquelch,
    station.config.squelchCode
  );

  const rxFrame = createSignedRfFrame(masterKey, station, {
    direction: 'RX',
    sourceCallsign: cleanSource,
    targetCallsign: station.config.callsign,
    payload: cleanMsg,
    squelchCode: cleanIncomingSquelch,
  });

  const decision = shouldAutoTranspond({
    config: station.config,
    incomingSquelch: cleanIncomingSquelch,
    targetPhoneLine: station.config.phoneLine,
  });

  let replyFrame: RfFramePacket | null = null;
  if (decision.autoReply) {
    const cleanReply =
      typeof options.replyText === 'string' && options.replyText.trim()
        ? options.replyText.trim().slice(0, 500)
        : `RF ACK from ${station.config.phoneLine} (${station.config.callsign}) on ${station.config.frequencyMhz.toFixed(3)} MHz [Signal + PQC Verified]`;

    replyFrame = createSignedRfFrame(masterKey, station, {
      direction: 'TRANSPONDER_REPLY',
      sourceCallsign: station.config.callsign,
      targetCallsign: cleanSource,
      payload: cleanReply,
      squelchCode: station.config.squelchCode,
    });
  }

  const nowIso = new Date().toISOString();
  station.config = {
    ...station.config,
    rxCount: station.config.rxCount + 1,
    transponderReplyCount:
      station.config.transponderReplyCount + (replyFrame ? 1 : 0),
    lastHeartbeatAt: nowIso,
    updatedAt: nowIso,
  };

  const linkBudget = calculateLinkBudgetMetrics({
    frequencyMhz: station.config.frequencyMhz,
    txPowerWatts: station.config.txPowerWatts,
    rxGainDb: station.config.rxGainDb,
    distanceKm: station.config.distanceKm,
    bandwidthKhz: station.config.bandwidthKhz,
  });

  notifyRfSubscribers(station.config.phoneLine, 'rf-ping', {
    rxFrame,
    replyFrame,
    transponderDecision: decision,
    config: station.config,
    linkBudget,
  });

  return {
    config: station.config,
    linkBudget,
    rxFrame,
    replyFrame,
    transponderDecision: decision,
  };
}

export function buildServerRfSpectrumTick(phoneLine: string = FORTRESS_PHONE_DISPLAY): {
  config: RfTransponderConfig;
  linkBudget: RfLinkBudget;
  spectrumBins: number[];
  timestamp: string;
} {
  const station = getOrCreateStation(phoneLine);
  const cfg = station.config;
  const linkBudget = calculateLinkBudgetMetrics({
    frequencyMhz: cfg.frequencyMhz,
    txPowerWatts: cfg.txPowerWatts,
    rxGainDb: cfg.rxGainDb,
    distanceKm: cfg.distanceKm,
    bandwidthKhz: cfg.bandwidthKhz,
  });
  const spectrumBins = generateRfSpectrumBins({
    noiseFloorDbm: linkBudget.noiseFloorDbm,
    rssiDbm: linkBudget.rssiDbm,
    bandwidthKhz: cfg.bandwidthKhz,
    activeBurst: cfg.transceiverOnline,
    phase: Date.now() / 420,
  });
  return {
    config: cfg,
    linkBudget,
    spectrumBins,
    timestamp: new Date().toISOString(),
  };
}

export function flushAndZeroizeAllRfSessions(): { purgedRfStationsCount: number } {
  let purgedRfStationsCount = 0;
  for (const station of rfStations.values()) {
    if (station.sessionSeed) {
      station.sessionSeed.fill(0);
    }
    station.frames = [];
    purgedRfStationsCount += 1;
  }
  rfStations.clear();
  return { purgedRfStationsCount };
}
