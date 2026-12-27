import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMBINED_COMMS_STRATEGIES,
  FCC_COMMS_STRATEGIES,
  MAX_SCRAMBLER_STAGES,
  SCRAMBLER_FORTRESS_LINE,
  SCRAMBLER_MODES,
  buildBijectiveSBox,
  buildScramblerPacket,
  computeMergedCipherSuiteLabel,
  createDefaultScramblerConfig,
  deriveScramblerSchedule,
  descrambleTextFrame,
  filterFccStrategies,
  generateFhssHopSequence,
  normalizeScramblerConfig,
  scrambleTextFrame,
  shouldAttachScramblerToCall,
} from './voiceScrambler';

test('default scrambler config is evolved to Full-Spectrum Max (8-Stage), locked, and combines all strategies on 512-568-4013', () => {
  const cfg = createDefaultScramblerConfig();
  assert.equal(cfg.phoneLine, SCRAMBLER_FORTRESS_LINE);
  assert.equal(cfg.attached, true);
  assert.equal(cfg.mergedWithCryptoStack, true);
  assert.equal(cfg.allStrategiesCombined, true);
  assert.equal(cfg.fccStrategiesLocked, true);
  assert.equal(cfg.locked, true);
  assert.equal(cfg.mode, 'apex-full-spectrum-max');
  assert.equal(cfg.bandCount, 16);
  assert.equal(cfg.slotFrameSize, 32);
  assert.equal(cfg.carrierFreqHz, 4800);
  assert.equal(cfg.hopChannels, 12);
  assert.equal(cfg.feistelRounds, 2);
  assert.equal(MAX_SCRAMBLER_STAGES.length, 8);
  assert.equal(COMBINED_COMMS_STRATEGIES.length, 11);
  assert.equal(FCC_COMMS_STRATEGIES.length, 12);
  assert.ok(COMBINED_COMMS_STRATEGIES.every((s) => s.boundLine === SCRAMBLER_FORTRESS_LINE));
  assert.ok(FCC_COMMS_STRATEGIES.every((s) => s.boundLine === SCRAMBLER_FORTRESS_LINE && s.status === 'locked'));
});

test('shouldAttachScramblerToCall enforces outgoing lock on 512-568-4013', () => {
  const cfg = createDefaultScramblerConfig();
  assert.equal(
    shouldAttachScramblerToCall({ phoneNumber: '512-568-4013', direction: 'outgoing', config: cfg }),
    true
  );
  assert.equal(
    shouldAttachScramblerToCall({ phoneNumber: '+1 (512) 568-4013', direction: 'outgoing', config: cfg }),
    true
  );
  assert.equal(
    shouldAttachScramblerToCall({ phoneNumber: '512-568-4013', direction: 'incoming', config: cfg }),
    true
  );
  assert.equal(
    shouldAttachScramblerToCall({ phoneNumber: '512-555-0199', direction: 'outgoing', config: cfg }),
    false
  );

  const unlockedUnattached = normalizeScramblerConfig({
    attached: false,
    mergedWithCryptoStack: false,
    locked: false,
  });
  assert.equal(
    shouldAttachScramblerToCall({
      phoneNumber: '512-568-4013',
      direction: 'outgoing',
      config: unlockedUnattached,
    }),
    false
  );
});

test('buildBijectiveSBox and generateFhssHopSequence satisfy mathematical invariants', () => {
  const { sbox, invSbox } = buildBijectiveSBox('5125684013deadbeef');
  assert.equal(sbox.length, 256);
  assert.equal(new Set(sbox).size, 256);
  for (let i = 0; i < 256; i += 1) {
    assert.equal(invSbox[sbox[i]], i);
    assert.equal(sbox[invSbox[i]], i);
  }

  const hops = generateFhssHopSequence('5125684013deadbeef', 16, 12);
  assert.equal(hops.length, 16);
  for (let i = 0; i < hops.length; i += 1) {
    assert.ok(hops[i] >= 0 && hops[i] < 12);
    if (i > 0) assert.notEqual(hops[i], hops[i - 1], 'Consecutive FHSS hops must change channel');
  }
});

test('deriveScramblerSchedule creates valid 16-band inversion map, 32-slot permutation, and FHSS hops', () => {
  const schedule = deriveScramblerSchedule('deadbeef5125684013', {
    bandCount: 16,
    slotFrameSize: 32,
    carrierFreqHz: 4800,
    hopChannels: 12,
  });

  assert.equal(schedule.slotPermutation.length, 32);
  assert.equal(new Set(schedule.slotPermutation).size, 32);
  for (let i = 0; i < 32; i += 1) {
    assert.equal(schedule.inverseSlotPermutation[schedule.slotPermutation[i]], i);
  }
  assert.equal(schedule.bandAllocations.length, 16);
  assert.equal(new Set(schedule.bandAllocations.map((b) => b.mappedBandIndex)).size, 16);
  assert.equal(schedule.fhssHopSequence.length, 16);
});

test('all 5 scrambler modes round-trip single byte, odd lengths, exact multiples, punctuation, and Unicode', () => {
  const samples = [
    'A',
    'Hi',
    'Odd',
    '0123456789abcdef0123456789abcdef', // exact 32-byte frame
    '0123456789abcdef0123456789abcdefX', // 33 bytes (odd tail)
    'Automatic Override Engaged. Placing call from 512-568-4013!',
    'Commander Jon William Brammer — EIN 43-3387304 · AES-256 + ChaCha20 + HMAC-SHA512 🔒',
  ];
  const seed = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';

  for (const mode of SCRAMBLER_MODES) {
    for (const sample of samples) {
      const scrambled = scrambleTextFrame(sample, seed, mode.id, {
        bandCount: 16,
        slotFrameSize: 32,
        carrierFreqHz: 4800,
        hopChannels: 12,
        feistelRounds: 2,
      });
      const recovered = descrambleTextFrame(scrambled.scrambledBase64, seed, mode.id, {
        bandCount: 16,
        slotFrameSize: 32,
        carrierFreqHz: 4800,
        hopChannels: 12,
        feistelRounds: 2,
      });
      assert.equal(recovered, sample, `Round-trip failed for mode ${mode.id} on "${sample}"`);
      assert.notEqual(scrambled.scrambledBase64, sample);
    }
  }
});

test('wrong seed fails to recover plaintext on apex-full-spectrum-max and single-char change alters output', () => {
  const msgA = 'Sensitive command channel transmission from 512-568-4013';
  const msgB = 'Sensitive command channel transmission from 512-568-4014';

  const scrambledA = scrambleTextFrame(msgA, 'seed-one-111111', 'apex-full-spectrum-max');
  const scrambledB = scrambleTextFrame(msgB, 'seed-one-111111', 'apex-full-spectrum-max');
  assert.notEqual(scrambledA.scrambledBase64, scrambledB.scrambledBase64);

  const wrongRecovery = descrambleTextFrame(
    scrambledA.scrambledBase64,
    'seed-two-222222',
    'apex-full-spectrum-max'
  );
  assert.notEqual(wrongRecovery, msgA);
});

test('buildScramblerPacket and computeMergedCipherSuiteLabel include all 8 stages and 10 combined strategies', () => {
  const cfg = createDefaultScramblerConfig();
  const pkt = buildScramblerPacket({
    plaintext: 'Outgoing call protection active on 512-568-4013',
    seedHex: '00112233445566778899aabbccddeeff',
    config: cfg,
    direction: 'outgoing',
    phoneNumber: '512-568-4013',
  });

  assert.equal(pkt.attached, true);
  assert.equal(pkt.mergedWithCryptoStack, true);
  assert.equal(pkt.allStrategiesCombined, true);
  assert.equal(pkt.locked, true);
  assert.equal(pkt.roundTripVerified, true);
  assert.equal(pkt.mode, 'apex-full-spectrum-max');
  assert.equal(pkt.stagesApplied.length, 8);
  assert.equal(pkt.combinedStrategiesCount, 11);
  assert.equal(pkt.fccStrategiesLocked, true);
  assert.equal(pkt.fccStrategiesCount, 12);
  assert.equal(pkt.fhssHopSequence.length, 16);
  assert.ok(pkt.entropyBitsPerByte > 0);

  const label = computeMergedCipherSuiteLabel(
    'PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512',
    'apex-full-spectrum-max',
    true
  );
  assert.ok(label.includes('FULL-SPECTRUM-MAX-8STAGE[LOCKED]'));
  assert.equal(computeMergedCipherSuiteLabel(label, 'apex-full-spectrum-max', true), label);
});

test('FCC_COMMS_STRATEGIES filters cleanly by domain and includes valid citations', () => {
  assert.equal(filterFccStrategies(FCC_COMMS_STRATEGIES, 'All').length, 12);
  assert.equal(filterFccStrategies(FCC_COMMS_STRATEGIES, 'Caller Auth').length, 3);
  assert.equal(filterFccStrategies(FCC_COMMS_STRATEGIES, 'Public Safety').length, 3);
  assert.equal(filterFccStrategies(FCC_COMMS_STRATEGIES, 'Privacy').length, 2);
  assert.equal(filterFccStrategies(FCC_COMMS_STRATEGIES, 'Spectrum & RF').length, 2);
  assert.equal(filterFccStrategies(FCC_COMMS_STRATEGIES, 'Resilience').length, 2);
  assert.ok(FCC_COMMS_STRATEGIES.every((s) => s.citation.length > 4 && s.summary.length > 15));
});
