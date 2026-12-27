import crypto from 'crypto';
import {
  GOV_TRACKER_GENESIS_HASH,
  GOV_TRACKER_LINE,
  buildTrackerCanonicalPayload,
  computeTrackerRiskHeuristic,
  createDefaultGovTrackerConfig,
  getGovCipherProfileMeta,
  isAuthorizedTrackerLine,
  isValidGovCipherProfile,
  isValidGovClassificationTier,
  normalizeGovTrackerConfig,
  type GovChainVerificationResult,
  type GovCipherProfile,
  type GovClassificationTier,
  type GovCryptoEnvelope,
  type GovTrackerAiReport,
  type GovTrackerBeaconEvent,
  type GovTrackerConfig,
  type GovTrackerEventType,
} from './govTrackerCore.ts';
import {
  buildScramblerPacket,
  descrambleTextFrame,
  isValidScramblerMode,
  type ScramblerMode,
} from './voiceScrambler.ts';

function deriveSubkey(masterKey: Buffer, info: string, byteLength = 32): Buffer {
  const derived = crypto.hkdfSync(
    'sha384',
    masterKey,
    Buffer.from(`APEX-GOV-TRACKER-${GOV_TRACKER_LINE}`, 'utf8'),
    Buffer.from(info, 'utf8'),
    byteLength
  );
  return Buffer.from(derived);
}

function sha384Hex(input: string): string {
  return crypto.createHash('sha384').update(input, 'utf8').digest('hex');
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function deriveKeyFingerprint(masterKey: Buffer, epoch: number): string {
  const digest = deriveSubkey(masterKey, `FP:E${epoch}`, 16).toString('hex').toUpperCase();
  return `GOV-5125684013-E${epoch}-${digest.slice(0, 8)}`;
}

export function deriveGovScramblerSeedHex(masterKey: Buffer, epoch: number): string {
  return deriveSubkey(masterKey, `SCRAMBLER-SEED:${GOV_TRACKER_LINE}:E${epoch}`, 32).toString('hex');
}

export function computeEventHash(
  event: Omit<GovTrackerBeaconEvent, 'eventHash'>
): string {
  return sha384Hex(buildTrackerCanonicalPayload(event));
}

export function verifyGovTrackerHashChain(
  eventsAscending: ReadonlyArray<GovTrackerBeaconEvent>,
  options?: { startSequence?: number; anchorPrevHash?: string }
): GovChainVerificationResult {
  const startSequence = options?.startSequence ?? 1;
  const anchorPrevHash = options?.anchorPrevHash ?? GOV_TRACKER_GENESIS_HASH;
  if (eventsAscending.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSequence: null,
      reason: 'Genesis state intact (no events logged yet).',
      tipHash: anchorPrevHash,
    };
  }

  let expectedPrev = anchorPrevHash;
  let expectedSeq = startSequence;

  for (const ev of eventsAscending) {
    if (ev.sequence !== expectedSeq) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSequence: ev.sequence,
        reason: `Sequence gap detected: expected #${expectedSeq}, found #${ev.sequence}.`,
        tipHash: expectedPrev,
      };
    }
    if (ev.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSequence: ev.sequence,
        reason: `Previous hash mismatch at sequence #${ev.sequence}.`,
        tipHash: expectedPrev,
      };
    }
    const recomputed = computeEventHash(ev);
    if (ev.eventHash !== recomputed) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSequence: ev.sequence,
        reason: `SHA-384 event digest mismatch at sequence #${ev.sequence}.`,
        tipHash: expectedPrev,
      };
    }
    expectedPrev = ev.eventHash;
    expectedSeq += 1;
  }

  return {
    valid: true,
    checkedCount: eventsAscending.length,
    brokenAtSequence: null,
    reason: `All ${eventsAscending.length} tracker beacon link(s) verified from genesis to tip.`,
    tipHash: expectedPrev,
  };
}

export class GovTrackerServerStore {
  private config: GovTrackerConfig;
  private eventsAscending: GovTrackerBeaconEvent[] = [];
  private aiReports: GovTrackerAiReport[] = [];
  private readonly masterKey: Buffer;
  private readonly maxEvents = 250;
  private chainStartSequence = 1;
  private chainAnchorPrevHash = GOV_TRACKER_GENESIS_HASH;

  constructor(masterKey: Buffer) {
    this.masterKey = masterKey;
    const base = createDefaultGovTrackerConfig();
    this.config = {
      ...base,
      keyFingerprint: deriveKeyFingerprint(masterKey, base.keyEpoch),
    };
    this.appendEvent({
      eventType: 'policy-lock',
      direction: 'system',
      classificationTier: this.config.classificationTier,
      cipherProfile: this.config.cipherProfile,
      scramblerMode: this.config.scramblerMode,
      envelopeId: null,
      payloadSizeBytes: 0,
      entropyBitsPerByte: 0,
      lockedLineMatched: true,
      summary: `Genesis tracker locked to ${GOV_TRACKER_LINE} (${this.config.cipherProfile}, Epoch ${this.config.keyEpoch}).`,
    });
  }

  public getConfig(): GovTrackerConfig {
    return { ...this.config };
  }

  public getEventsDescending(limit = 100): GovTrackerBeaconEvent[] {
    return this.eventsAscending.slice(-limit).reverse();
  }

  public getAiReports(limit = 15): GovTrackerAiReport[] {
    return this.aiReports.slice(0, limit);
  }

  public getChainAudit(): GovChainVerificationResult {
    return verifyGovTrackerHashChain(this.eventsAscending, {
      startSequence: this.chainStartSequence,
      anchorPrevHash: this.chainAnchorPrevHash,
    });
  }

  public appendEvent(params: {
    eventType: GovTrackerEventType;
    direction: 'outgoing' | 'incoming' | 'system';
    classificationTier: GovClassificationTier;
    cipherProfile: GovCipherProfile;
    scramblerMode: ScramblerMode;
    envelopeId: string | null;
    payloadSizeBytes: number;
    entropyBitsPerByte: number;
    lockedLineMatched: boolean;
    summary: string;
  }): GovTrackerBeaconEvent {
    const prev = this.eventsAscending[this.eventsAscending.length - 1];
    const sequence = prev ? prev.sequence + 1 : 1;
    const prevHash = prev ? prev.eventHash : GOV_TRACKER_GENESIS_HASH;
    const timestampIso = new Date().toISOString();
    const { riskScore, riskLevel } = computeTrackerRiskHeuristic({
      eventType: params.eventType,
      entropyBitsPerByte: params.entropyBitsPerByte,
      payloadSizeBytes: params.payloadSizeBytes,
      classificationTier: params.classificationTier,
      lockedLineMatched: params.lockedLineMatched,
    });

    const partial: Omit<GovTrackerBeaconEvent, 'eventHash'> = {
      eventId: `TRK-${sequence.toString().padStart(4, '0')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      sequence,
      eventType: params.eventType,
      lockedLine: GOV_TRACKER_LINE,
      direction: params.direction,
      classificationTier: params.classificationTier,
      cipherProfile: params.cipherProfile,
      scramblerMode: params.scramblerMode,
      keyEpoch: this.config.keyEpoch,
      envelopeId: params.envelopeId,
      payloadSizeBytes: params.payloadSizeBytes,
      entropyBitsPerByte: params.entropyBitsPerByte,
      riskScore,
      riskLevel,
      summary: params.summary,
      prevHash,
      timestampIso,
    };

    const event: GovTrackerBeaconEvent = {
      ...partial,
      eventHash: computeEventHash(partial),
    };

    // Preserve continuous verifiable chain when rolling past maxEvents
    if (this.eventsAscending.length >= this.maxEvents) {
      const removed = this.eventsAscending.shift();
      if (removed) {
        this.chainAnchorPrevHash = removed.eventHash;
        this.chainStartSequence = removed.sequence + 1;
      }
    }
    this.eventsAscending.push(event);
    return event;
  }

  public recordAiReport(report: GovTrackerAiReport): void {
    this.aiReports.unshift(report);
    if (this.aiReports.length > 25) {
      this.aiReports = this.aiReports.slice(0, 25);
    }
    this.appendEvent({
      eventType: 'ai-analysis',
      direction: 'system',
      classificationTier: this.config.classificationTier,
      cipherProfile: this.config.cipherProfile,
      scramblerMode: this.config.scramblerMode,
      envelopeId: report.reportId,
      payloadSizeBytes: report.executiveSummary.length,
      entropyBitsPerByte: 0,
      lockedLineMatched: true,
      summary: `AI analyst (${report.modelUsed}) evaluated ${report.eventsAnalyzed} beacons: threat level ${report.threatLevel}.`,
    });
  }

  public updateConfig(patch: {
    lineLocked?: unknown;
    classificationTier?: unknown;
    cipherProfile?: unknown;
    scramblerMode?: unknown;
    autoFeedAi?: unknown;
    strictLineEnforcement?: unknown;
    rotateEpoch?: unknown;
  }): { ok: boolean; error?: string; status?: number; config: GovTrackerConfig; event?: GovTrackerBeaconEvent } {
    if (patch.rotateEpoch === true) {
      const nextEpoch = this.config.keyEpoch + 1;
      this.config = {
        ...this.config,
        keyEpoch: nextEpoch,
        keyFingerprint: deriveKeyFingerprint(this.masterKey, nextEpoch),
        updatedAtIso: new Date().toISOString(),
      };
      const event = this.appendEvent({
        eventType: 'key-rotation',
        direction: 'system',
        classificationTier: this.config.classificationTier,
        cipherProfile: this.config.cipherProfile,
        scramblerMode: this.config.scramblerMode,
        envelopeId: null,
        payloadSizeBytes: 0,
        entropyBitsPerByte: 0,
        lockedLineMatched: true,
        summary: `Rotated HKDF-SHA384 key epoch to E${nextEpoch} (${this.config.keyFingerprint}).`,
      });
      return { ok: true, config: this.getConfig(), event };
    }

    const wantsProfileChange =
      (patch.classificationTier !== undefined &&
        patch.classificationTier !== this.config.classificationTier) ||
      (patch.cipherProfile !== undefined && patch.cipherProfile !== this.config.cipherProfile) ||
      (patch.scramblerMode !== undefined && patch.scramblerMode !== this.config.scramblerMode);

    if (this.config.lineLocked && patch.lineLocked !== false && wantsProfileChange) {
      return {
        ok: false,
        status: 409,
        error: `Profile is locked to ${GOV_TRACKER_LINE}. Unlock controls before changing cipher or scrambler mode.`,
        config: this.getConfig(),
      };
    }

    this.config = normalizeGovTrackerConfig({
      ...this.config,
      lineLocked: typeof patch.lineLocked === 'boolean' ? patch.lineLocked : this.config.lineLocked,
      classificationTier: isValidGovClassificationTier(patch.classificationTier)
        ? patch.classificationTier
        : this.config.classificationTier,
      cipherProfile: isValidGovCipherProfile(patch.cipherProfile)
        ? patch.cipherProfile
        : this.config.cipherProfile,
      scramblerMode: isValidScramblerMode(patch.scramblerMode)
        ? patch.scramblerMode
        : this.config.scramblerMode,
      autoFeedAi: typeof patch.autoFeedAi === 'boolean' ? patch.autoFeedAi : this.config.autoFeedAi,
      strictLineEnforcement:
        typeof patch.strictLineEnforcement === 'boolean'
          ? patch.strictLineEnforcement
          : this.config.strictLineEnforcement,
      updatedAtIso: new Date().toISOString(),
    });

    const event = this.appendEvent({
      eventType: 'policy-lock',
      direction: 'system',
      classificationTier: this.config.classificationTier,
      cipherProfile: this.config.cipherProfile,
      scramblerMode: this.config.scramblerMode,
      envelopeId: null,
      payloadSizeBytes: 0,
      entropyBitsPerByte: 0,
      lockedLineMatched: true,
      summary: `Updated lock profile on ${GOV_TRACKER_LINE}: ${this.config.lineLocked ? 'LOCKED' : 'UNLOCKED'} · ${this.config.cipherProfile} · ${this.config.classificationTier}.`,
    });

    return { ok: true, config: this.getConfig(), event };
  }

  public sealAndTrackPayload(params: {
    plaintext: string;
    phoneNumber: string;
    direction: 'outgoing' | 'incoming';
    classificationTier?: GovClassificationTier;
    cipherProfile?: GovCipherProfile;
    scramblerMode?: ScramblerMode;
  }): {
    ok: boolean;
    status?: number;
    error?: string;
    envelope?: GovCryptoEnvelope;
    trackerEvent?: GovTrackerBeaconEvent;
    scramblerPreviewHex?: string;
  } {
    const cleanPhone = String(params.phoneNumber || GOV_TRACKER_LINE).trim();
    if (!isAuthorizedTrackerLine(cleanPhone)) {
      const blockedEvent = this.appendEvent({
        eventType: 'line-mismatch-blocked',
        direction: params.direction,
        classificationTier: this.config.classificationTier,
        cipherProfile: this.config.cipherProfile,
        scramblerMode: this.config.scramblerMode,
        envelopeId: null,
        payloadSizeBytes: Buffer.byteLength(params.plaintext || '', 'utf8'),
        entropyBitsPerByte: 0,
        lockedLineMatched: false,
        summary: `Rejected unauthorized phone line attempt (${cleanPhone.slice(0, 24)}); strictly locked to ${GOV_TRACKER_LINE}.`,
      });
      return {
        ok: false,
        status: 403,
        error: `Access blocked: this scrambler and tracker are locked strictly to ${GOV_TRACKER_LINE}.`,
        trackerEvent: blockedEvent,
      };
    }

    const tier =
      params.classificationTier && isValidGovClassificationTier(params.classificationTier)
        ? params.classificationTier
        : this.config.classificationTier;
    const profile =
      params.cipherProfile && isValidGovCipherProfile(params.cipherProfile)
        ? params.cipherProfile
        : this.config.cipherProfile;
    const scramblerMode =
      params.scramblerMode && isValidScramblerMode(params.scramblerMode)
        ? params.scramblerMode
        : this.config.scramblerMode;

    const epoch = this.config.keyEpoch;
    const scramblerSeedHex = deriveGovScramblerSeedHex(this.masterKey, epoch);
    const scramblerPacket = buildScramblerPacket({
      plaintext: params.plaintext,
      seedHex: scramblerSeedHex,
      config: {
        phoneLine: GOV_TRACKER_LINE,
        attached: true,
        mergedWithCryptoStack: true,
        allStrategiesCombined: true,
        fccStrategiesLocked: true,
        locked: this.config.lineLocked,
        mode: scramblerMode,
        epoch,
        bandCount: 16,
        slotFrameSize: 32,
        carrierFreqHz: 4800,
        hopChannels: 12,
        feistelRounds: 2,
        seedFingerprint: this.config.keyFingerprint,
        updatedAtIso: new Date().toISOString(),
      },
      direction: params.direction,
      phoneNumber: GOV_TRACKER_LINE,
    });

    const profileMeta = getGovCipherProfileMeta(profile);
    const keyL1 = deriveSubkey(this.masterKey, `L1:${profile}:E${epoch}`, 32);
    const keyL2 = deriveSubkey(this.masterKey, `L2:${profile}:E${epoch}`, 32);
    const keyMac = deriveSubkey(this.masterKey, `MAC:${profile}:E${epoch}`, 64);

    // Layer 1: AES-256-GCM over the already-scrambled frame + metadata AAD
    const ivLayer1 = crypto.randomBytes(12);
    const aad = Buffer.from(`${GOV_TRACKER_LINE}|${tier}|${profile}|E${epoch}`, 'utf8');
    const cipher1 = crypto.createCipheriv('aes-256-gcm', keyL1, ivLayer1);
    cipher1.setAAD(aad);
    const enc1 = Buffer.concat([
      cipher1.update(scramblerPacket.scrambledBase64, 'utf8'),
      cipher1.final(),
    ]);
    const authTagLayer1 = cipher1.getAuthTag();
    const layer1Base64 = enc1.toString('base64');

    // Layer 2: ChaCha20-Poly1305 (or secondary AES-256-GCM for FIPS 140-3 Dual-AEAD)
    const ivLayer2 = crypto.randomBytes(12);
    let enc2: Buffer;
    let authTagLayer2: Buffer;
    if (profile === 'fips140-3-dual-aead') {
      const cipher2 = crypto.createCipheriv('aes-256-gcm', keyL2, ivLayer2);
      cipher2.setAAD(aad);
      enc2 = Buffer.concat([cipher2.update(layer1Base64, 'utf8'), cipher2.final()]);
      authTagLayer2 = cipher2.getAuthTag();
    } else {
      const cipher2 = crypto.createCipheriv('chacha20-poly1305', keyL2, ivLayer2, {
        authTagLength: 16,
      });
      cipher2.setAAD(aad, { plaintextLength: Buffer.byteLength(layer1Base64, 'utf8') });
      enc2 = Buffer.concat([cipher2.update(layer1Base64, 'utf8'), cipher2.final()]);
      authTagLayer2 = cipher2.getAuthTag();
    }

    const ciphertextLayer2 = enc2.toString('base64');
    const macAlgo = profile === 'fips140-3-dual-aead' ? 'sha384' : 'sha512';
    const macHex = crypto
      .createHmac(macAlgo, keyMac)
      .update(
        `${GOV_TRACKER_LINE}|${tier}|${profile}|E${epoch}|${ivLayer1.toString('hex')}|${ivLayer2.toString('hex')}|${authTagLayer1.toString('hex')}|${authTagLayer2.toString('hex')}|${ciphertextLayer2}`
      )
      .digest('hex');

    const payloadSha256 = sha256Hex(params.plaintext);
    const envelopeId = `GOVENV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const envelope: GovCryptoEnvelope = {
      envelopeId,
      lockedLine: GOV_TRACKER_LINE,
      direction: params.direction,
      classificationTier: tier,
      cipherProfile: profile,
      cipherSuiteLabel: profileMeta.suiteSummary,
      kdf: profileMeta.kdf,
      keyEpoch: epoch,
      scramblerMode,
      scramblerStages: scramblerPacket.stagesApplied,
      seedFingerprint: scramblerPacket.seedFingerprint,
      permutationDigest: scramblerPacket.permutationDigest,
      entropyBitsPerByte: scramblerPacket.entropyBitsPerByte,
      originalLengthBytes: scramblerPacket.originalLengthBytes,
      ivLayer1: ivLayer1.toString('hex'),
      authTagLayer1: authTagLayer1.toString('hex'),
      ivLayer2: ivLayer2.toString('hex'),
      authTagLayer2: authTagLayer2.toString('hex'),
      ciphertextLayer2,
      ciphertextPreview: ciphertextLayer2.slice(0, 72),
      payloadSha256,
      macHex,
      sealedAtIso: new Date().toISOString(),
    };

    const trackerEvent = this.appendEvent({
      eventType: 'seal-and-track',
      direction: params.direction,
      classificationTier: tier,
      cipherProfile: profile,
      scramblerMode,
      envelopeId,
      payloadSizeBytes: scramblerPacket.originalLengthBytes,
      entropyBitsPerByte: scramblerPacket.entropyBitsPerByte,
      lockedLineMatched: true,
      summary: `Sealed ${scramblerPacket.originalLengthBytes} B ${params.direction} frame (${scramblerPacket.stagesApplied.length}-stage scrambler + ${profileMeta.label}).`,
    });

    return {
      ok: true,
      envelope,
      trackerEvent,
      scramblerPreviewHex: scramblerPacket.scrambledPreviewHex,
    };
  }

  public verifyAndUnsealEnvelope(envelope: GovCryptoEnvelope): {
    verified: boolean;
    decryptedText?: string;
    error?: string;
    checks: {
      lineLockedMatch: boolean;
      macValid: boolean;
      layer2Decrypted: boolean;
      layer1Decrypted: boolean;
      sha256Valid: boolean;
    };
    trackerEvent: GovTrackerBeaconEvent;
  } {
    const checks = {
      lineLockedMatch: false,
      macValid: false,
      layer2Decrypted: false,
      layer1Decrypted: false,
      sha256Valid: false,
    };

    try {
      if (!envelope || !isAuthorizedTrackerLine(envelope.lockedLine)) {
        throw new Error(`Envelope phone line mismatch; expected ${GOV_TRACKER_LINE}.`);
      }
      checks.lineLockedMatch = true;

      const epoch = envelope.keyEpoch;
      if (typeof epoch !== 'number' || !Number.isInteger(epoch) || epoch < 1) {
        throw new Error('Envelope keyEpoch must be a positive integer.');
      }
      const profile = isValidGovCipherProfile(envelope.cipherProfile)
        ? envelope.cipherProfile
        : this.config.cipherProfile;
      const tier = isValidGovClassificationTier(envelope.classificationTier)
        ? envelope.classificationTier
        : this.config.classificationTier;

      const keyL1 = deriveSubkey(this.masterKey, `L1:${profile}:E${epoch}`, 32);
      const keyL2 = deriveSubkey(this.masterKey, `L2:${profile}:E${epoch}`, 32);
      const keyMac = deriveSubkey(this.masterKey, `MAC:${profile}:E${epoch}`, 64);

      const macAlgo = profile === 'fips140-3-dual-aead' ? 'sha384' : 'sha512';
      const expectedMac = crypto
        .createHmac(macAlgo, keyMac)
        .update(
          `${GOV_TRACKER_LINE}|${tier}|${profile}|E${epoch}|${envelope.ivLayer1}|${envelope.ivLayer2}|${envelope.authTagLayer1}|${envelope.authTagLayer2}|${envelope.ciphertextLayer2}`
        )
        .digest('hex');

      const expectedBuf = Buffer.from(expectedMac, 'hex');
      const providedBuf =
        typeof envelope.macHex === 'string' && /^[a-f0-9]+$/i.test(envelope.macHex)
          ? Buffer.from(envelope.macHex, 'hex')
          : Buffer.alloc(0);

      if (
        expectedBuf.length === 0 ||
        expectedBuf.length !== providedBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, providedBuf)
      ) {
        throw new Error(`HMAC-${macAlgo.toUpperCase()} authentication tag mismatch (payload tampered).`);
      }
      checks.macValid = true;

      const aad = Buffer.from(`${GOV_TRACKER_LINE}|${tier}|${profile}|E${epoch}`, 'utf8');
      let layer1Base64 = '';
      if (profile === 'fips140-3-dual-aead') {
        const decipher2 = crypto.createDecipheriv(
          'aes-256-gcm',
          keyL2,
          Buffer.from(envelope.ivLayer2, 'hex')
        );
        decipher2.setAAD(aad);
        decipher2.setAuthTag(Buffer.from(envelope.authTagLayer2, 'hex'));
        layer1Base64 = Buffer.concat([
          decipher2.update(Buffer.from(envelope.ciphertextLayer2, 'base64')),
          decipher2.final(),
        ]).toString('utf8');
      } else {
        const ct2Buf = Buffer.from(envelope.ciphertextLayer2, 'base64');
        const decipher2 = crypto.createDecipheriv(
          'chacha20-poly1305',
          keyL2,
          Buffer.from(envelope.ivLayer2, 'hex'),
          { authTagLength: 16 }
        );
        decipher2.setAAD(aad, { plaintextLength: ct2Buf.length });
        decipher2.setAuthTag(Buffer.from(envelope.authTagLayer2, 'hex'));
        layer1Base64 = Buffer.concat([
          decipher2.update(ct2Buf),
          decipher2.final(),
        ]).toString('utf8');
      }
      checks.layer2Decrypted = true;

      const decipher1 = crypto.createDecipheriv(
        'aes-256-gcm',
        keyL1,
        Buffer.from(envelope.ivLayer1, 'hex')
      );
      decipher1.setAAD(aad);
      decipher1.setAuthTag(Buffer.from(envelope.authTagLayer1, 'hex'));
      const scrambledBase64 = Buffer.concat([
        decipher1.update(Buffer.from(layer1Base64, 'base64')),
        decipher1.final(),
      ]).toString('utf8');
      checks.layer1Decrypted = true;

      const scramblerSeedHex = deriveGovScramblerSeedHex(this.masterKey, epoch);
      const decryptedText = descrambleTextFrame(
        scrambledBase64,
        scramblerSeedHex,
        envelope.scramblerMode,
        {
          bandCount: 16,
          slotFrameSize: 32,
          carrierFreqHz: 4800,
          hopChannels: 12,
          feistelRounds: 2,
        }
      );

      if (sha256Hex(decryptedText) !== envelope.payloadSha256) {
        throw new Error('SHA-256 plaintext integrity digest mismatch.');
      }
      checks.sha256Valid = true;

      const trackerEvent = this.appendEvent({
        eventType: 'verify-ok',
        direction: envelope.direction,
        classificationTier: tier,
        cipherProfile: profile,
        scramblerMode: envelope.scramblerMode,
        envelopeId: envelope.envelopeId,
        payloadSizeBytes: envelope.originalLengthBytes,
        entropyBitsPerByte: envelope.entropyBitsPerByte,
        lockedLineMatched: true,
        summary: `Verified & unsealed ${envelope.envelopeId} (MAC + Dual AEAD + 8-stage descramble + SHA-256 intact).`,
      });

      return { verified: true, decryptedText, checks, trackerEvent };
    } catch (err: any) {
      const errorMessage = err?.message || 'Cryptographic integrity check failed.';
      const trackerEvent = this.appendEvent({
        eventType: 'tamper-detected',
        direction: envelope?.direction === 'incoming' ? 'incoming' : 'outgoing',
        classificationTier: isValidGovClassificationTier(envelope?.classificationTier)
          ? envelope.classificationTier
          : this.config.classificationTier,
        cipherProfile: isValidGovCipherProfile(envelope?.cipherProfile)
          ? envelope.cipherProfile
          : this.config.cipherProfile,
        scramblerMode: isValidScramblerMode(envelope?.scramblerMode)
          ? envelope.scramblerMode
          : this.config.scramblerMode,
        envelopeId: typeof envelope?.envelopeId === 'string' ? envelope.envelopeId : null,
        payloadSizeBytes:
          typeof envelope?.originalLengthBytes === 'number' &&
          Number.isFinite(envelope.originalLengthBytes) &&
          envelope.originalLengthBytes >= 0
            ? envelope.originalLengthBytes
            : 0,
        entropyBitsPerByte:
          typeof envelope?.entropyBitsPerByte === 'number' &&
          Number.isFinite(envelope.entropyBitsPerByte) &&
          envelope.entropyBitsPerByte >= 0
            ? envelope.entropyBitsPerByte
            : 0,
        lockedLineMatched: checks.lineLockedMatch,
        summary: `Integrity alert on ${typeof envelope?.envelopeId === 'string' ? envelope.envelopeId : 'unknown envelope'}: ${errorMessage}`,
      });

      return { verified: false, error: errorMessage, checks, trackerEvent };
    }
  }
}
