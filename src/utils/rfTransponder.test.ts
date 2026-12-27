import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RF_BAND_PRESETS,
  buildPhoneCallsign,
  calculateLinkBudgetMetrics,
  computeCrc16Ccitt,
  createInitialRfTransponderConfig,
  encodeDtmfForPhoneLine,
  encodeMorseCode,
  generateRfSpectrumBins,
  normalizeRfFrequencyMhz,
  shouldAutoTranspond,
} from './rfTransponder';
import {
  flushAndZeroizeAllRfSessions,
  getOrInitServerRfState,
  receiveRfPingOnServer,
  transmitRfFrameOnServer,
  updateServerRfConfig,
} from './rfTransponderServer';
import crypto from 'crypto';

test('normalizeRfFrequencyMhz clamps valid RF bands and preserves precision', () => {
  assert.equal(normalizeRfFrequencyMhz(433.92), 433.92);
  assert.equal(normalizeRfFrequencyMhz(462.5625), 462.5625);
  assert.equal(normalizeRfFrequencyMhz(99999), 6000);
  assert.equal(normalizeRfFrequencyMhz(-10), 0.5);
  assert.equal(normalizeRfFrequencyMhz('not-a-freq', 700), 700);
});

test('computeCrc16Ccitt returns deterministic 4-char uppercase hex checksum', () => {
  const crcA = computeCrc16Ccitt('123456789');
  assert.equal(crcA, '29B1');
  const crcB = computeCrc16Ccitt('BRAMMER-5125684013:700.000');
  assert.match(crcB, /^[0-9A-F]{4}$/);
  assert.notEqual(crcB, computeCrc16Ccitt('BRAMMER-5125684013:700.001'));
});

test('encodeDtmfForPhoneLine and encodeMorseCode map 512-568-4013 accurately', () => {
  const tones = encodeDtmfForPhoneLine('512-568-4013');
  assert.equal(tones.length, 10);
  assert.deepEqual(tones[0], [770, 1336]); // '5'
  assert.deepEqual(tones[9], [697, 1477]); // '3'

  const callsign = buildPhoneCallsign('512-568-4013');
  assert.equal(callsign, 'BRAMMER-5125684013');
  const morse = encodeMorseCode('512');
  assert.equal(morse, '..... .---- ..---');
});

test('calculateLinkBudgetMetrics computes coherent FSPL, RSSI, SNR, and capacity', () => {
  const closeBudget = calculateLinkBudgetMetrics({
    frequencyMhz: 700,
    txPowerWatts: 10,
    rxGainDb: 24,
    distanceKm: 1.5,
    bandwidthKhz: 200,
  });
  const farBudget = calculateLinkBudgetMetrics({
    frequencyMhz: 700,
    txPowerWatts: 10,
    rxGainDb: 24,
    distanceKm: 30,
    bandwidthKhz: 200,
  });

  assert.ok(closeBudget.fsplDb < farBudget.fsplDb);
  assert.ok(closeBudget.rssiDbm > farBudget.rssiDbm);
  assert.ok(closeBudget.snrDb > farBudget.snrDb);
  assert.ok(closeBudget.channelCapacityKbps > 0);
  assert.ok(RF_BAND_PRESETS.length >= 6);
});

test('shouldAutoTranspond enforces transceiver power, armed flag, target line, and squelch match', () => {
  const cfg = createInitialRfTransponderConfig('512-568-4013');

  assert.equal(
    shouldAutoTranspond({
      config: cfg,
      incomingSquelch: '156.7 Hz',
      targetPhoneLine: '512-568-4013',
    }).autoReply,
    true
  );

  assert.equal(
    shouldAutoTranspond({
      config: cfg,
      incomingSquelch: '999.9 Hz',
      targetPhoneLine: '512-568-4013',
    }).autoReply,
    false
  );

  assert.equal(
    shouldAutoTranspond({
      config: { ...cfg, transponderArmed: false },
      incomingSquelch: '156.7 Hz',
      targetPhoneLine: '512-568-4013',
    }).autoReply,
    false
  );
});

test('generateRfSpectrumBins emits centered spectral peak above noise floor', () => {
  const bins = generateRfSpectrumBins({
    noiseFloorDbm: -115,
    rssiDbm: -62,
    bandwidthKhz: 25,
    activeBurst: true,
    phase: 1.2,
    binCount: 65,
  });
  assert.equal(bins.length, 65);
  const center = bins[32];
  const edge = bins[0];
  assert.ok(center > edge + 20, `expected center ${center} > edge ${edge}`);
});

test('server RF controller transmits, receives RF ping, auto-transponds, and flushes cleanly', () => {
  const masterKey = crypto.randomBytes(32);
  flushAndZeroizeAllRfSessions();

  const initial = getOrInitServerRfState(masterKey, '512-568-4013');
  assert.equal(initial.config.phoneLine, '512-568-4013');
  assert.equal(initial.config.transceiverOnline, true);

  const updated = updateServerRfConfig(masterKey, {
    phoneLine: '512-568-4013',
    frequencyMhz: 433.92,
    modulation: 'AFSK-1200',
    squelchCode: '141.3 Hz',
    txPowerWatts: 8,
  });
  assert.equal(updated.config.frequencyMhz, 433.92);
  assert.equal(updated.config.modulation, 'AFSK-1200');

  const txResult = transmitRfFrameOnServer(masterKey, {
    phoneLine: '512-568-4013',
    payload: 'Beacon test check on 433.92 MHz',
    targetCallsign: 'APEX-RELAY-01',
  });
  assert.equal(txResult.frame.direction, 'TX');
  assert.equal(txResult.config.txCount, 1);

  const pingResult = receiveRfPingOnServer(masterKey, {
    phoneLine: '512-568-4013',
    sourceCallsign: 'UNIT-ALPHA-7',
    incomingSquelch: '141.3 Hz',
    incomingMessage: 'Request radio check on 512-568-4013',
    replyText: '512-568-4013 Loud and clear on RF carrier.',
  });
  assert.equal(pingResult.rxFrame.direction, 'RX');
  assert.ok(pingResult.replyFrame, 'expected automatic transponder reply frame');
  assert.equal(pingResult.replyFrame?.direction, 'TRANSPONDER_REPLY');
  assert.equal(pingResult.config.rxCount, 1);
  assert.equal(pingResult.config.transponderReplyCount, 1);

  const flushed = flushAndZeroizeAllRfSessions();
  assert.equal(flushed.purgedRfStationsCount, 1);
});
