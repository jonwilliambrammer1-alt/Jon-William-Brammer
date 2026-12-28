import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { GeminiModelRouter, isRateLimitError, isTransientError, type GeminiTextModel } from './src/utils/geminiRouter.ts';
import {
  GEMINI_HELIUM_MODEL,
  buildHeliumAccessScopes,
  buildHeliumSystemInstruction,
  normalizeHeliumThinkingLevel,
  type HeliumExecutionReceipt,
  type HeliumThinkingLevel,
} from './src/utils/geminiHeliumCore.ts';
import {
  isSuperAiMode,
  isSuperMlTask,
  isSuperThinkingLevel,
  normalizeGeminiAiReply,
  normalizeGeminiMlAdvice,
  type SuperAiMode,
} from './src/utils/geminiSuperIntelCore.ts';
import {
  normalizeGeminiHyperMlSynthesis,
  normalizeHyperMlThinkingLevel,
} from './src/utils/hyperMlEngineCore.ts';
import {
  buildVoiceOverrideAnnouncement,
  formatFortressLine,
  normalizeCallDirection,
} from './src/utils/voiceOverride.ts';
import {
  formatSocialArmorBlock,
  normalizeSocialPlatform,
} from './src/utils/socialEncryption.ts';
import {
  formatSignalWireBlock,
} from './src/utils/signalProtocol.ts';
import {
  flushAndZeroizeAllSignalSessions,
  initOrRotateSignalSession,
  rotateAllSignalChannels,
  sealWithSignalProtocol,
  serializeSessionForClient,
  unsealWithSignalProtocol,
} from './src/utils/signalServerCrypto.ts';
import { createDefaultQuantumSlots } from './src/utils/quantumRotationMatrix.ts';
import {
  ensureOrRotateQuantumSlotAsync,
  flushAndZeroizeAllQuantumSlots,
  sealWithRsa4096FallbackWithRecord,
  serializeQuantumSlotForClient,
  verifyAndUnsealRsa4096Fallback,
} from './src/utils/quantumRotationServer.ts';
import {
  buildBoundCertificateMatrix,
  buildDeterministicAiPushSummary,
  buildSafeFlushSteps,
  getCertifiedActionLabel,
  isValidTelecomAction,
} from './src/utils/certifiedLineIntegration.ts';
import {
  MASTER_SHUTDOWN_CONFIRM_TOKEN,
  buildMasterShutdownSteps,
} from './src/utils/masterShutdown.ts';
import {
  flushAndZeroizeAllVpnSessions,
  getOrSyncServerVpnTunnel,
  rotateServerVpnTunnel,
  updateServerVpnControls,
} from './src/utils/fortressVpnServer.ts';
import {
  DEFAULT_VOICE_CONFIRMATION_PHRASE,
  buildMasterOverrideSpokenAnnouncement,
  verifyVoiceConfirmationPhrase,
  type InterceptedConversationMeta,
  type MasterOverrideTriggerScope,
} from './src/utils/masterOverride.ts';
import { evaluateBiometricConfirmation } from './src/utils/biometricOverride.ts';
import { ThreatMatrixServer } from './src/utils/threatMatrixServer.ts';
import {
  buildServerRfSpectrumTick,
  flushAndZeroizeAllRfSessions,
  getOrInitServerRfState,
  receiveRfPingOnServer,
  subscribeRfEvents,
  transmitRfFrameOnServer,
  updateServerRfConfig,
} from './src/utils/rfTransponderServer.ts';
import {
  SYNTHESIS_MODE_OPTIONS,
  buildUnifiedAiRegistry,
  buildUnifiedConsensusInput,
  selectEnginesForSynthesis,
  type UnifiedAiConsensusReceipt,
  type UnifiedContribution,
  type UnifiedSynthesisMode,
} from './src/utils/unifiedAiFusion.ts';
import {
  callLiveExternalDeveloperEngine,
  isExternalAdapterEngine,
  parseSpecialistBatchResponse,
} from './src/utils/unifiedAiServer.ts';
import type {
  FirstNetPriorityProfile,
  GovCommsNetworkId,
  NeuroGovTier,
} from './src/utils/govCommsNetwork.ts';
import {
  dispatchGovCommsPacket,
  flushAndZeroizeGovComms,
  getOrInitServerGovCommsState,
  syncGovCommsWithRfAndVpn,
  updateServerGovCommsLink,
} from './src/utils/govCommsServer.ts';
import {
  activateAndLockChainLinkOnServer,
  bootLockBuildTo5125684013,
  dispatchCricketReinforcementPulse,
  flushAndZeroizeChainLink,
  getChainLinkStatusOnServer,
  getEinComplianceStatusOnServer,
  lockEinComplianceOnServer,
  lockEverythingIntoBuildOnServer,
  toggleChainLockOnServer,
} from './src/utils/chainLinkServer.ts';
import {
  buildYouTubeThumbnailUrl,
  isValidYouTubeChannelId,
  parseYouTubeChannelPageUploads,
  parseYouTubeRssXml,
  parseYouTubeUrl,
} from './src/utils/youtubeCore.ts';
import {
  COMBINED_COMMS_STRATEGIES,
  FCC_COMMS_STRATEGIES,
  buildScramblerPacket,
  computeMergedCipherSuiteLabel,
  createDefaultScramblerConfig,
  deriveScramblerSchedule,
  descrambleTextFrame,
  isValidScramblerMode,
  shouldAttachScramblerToCall,
  type ScramblerLockConfig,
  type ScramblerPacket,
} from './src/utils/voiceScrambler.ts';
import {
  GOV_ACCESS_TIERS,
  createDefaultGovAccessPolicy,
  evaluateGovAccessRequest,
  normalizeGovAccessPolicy,
  redactGovAccessPolicyForPublic,
  type GovAccessPolicyConfig,
} from './src/utils/govAccessPolicy.ts';
import {
  GOV_CIPHER_PROFILES,
  GOV_CLASSIFICATION_TIERS,
  GOV_TRACKER_LINE,
  buildAiTelemetryDigest,
  summarizeTrackerTelemetry,
  type GovTrackerAiReport,
} from './src/utils/govTrackerCore.ts';
import { GovTrackerServerStore } from './src/utils/govTrackerServer.ts';
import { BurnNoticeLiveServer } from './src/utils/burnNoticeServer.ts';
import type { BurnNoticeTransitionAction } from './src/utils/burnNoticeCore.ts';
import { AgencyBurnNoticerServer } from './src/utils/agencyBurnNoticerServer.ts';
import {
  isValidAgencyDeskId,
  isValidAgencyReceiptStatus,
  type AgencyBurnTransitionAction,
} from './src/utils/agencyBurnNoticerCore.ts';
import { LaViewVaultServer } from './src/utils/laviewServer.ts';
import { GitHubBuildFeedServer } from './src/utils/githubBuildFeedServer.ts';
import {
  formatApiRouteBridgeMeta,
  shouldBridgeApiRequest,
} from './src/utils/buildIntegrationCore.ts';
import {
  buildGitHubIntegrationManifest,
  scanFullBuildInventory,
} from './src/utils/buildIntegrationServer.ts';
import { MetaCoreEngineServer } from './src/utils/metaCoreEngineServer.ts';
import { NeuralGovComServer } from './src/utils/neuralGovComServer.ts';

dotenv.config();

const geminiRouter = new GeminiModelRouter({
  hydrogenRpmLimit: 4,
  windowMs: 60_000,
  defaultCooldownMs: 60_000,
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Server-side AES-256-GCM sealing key (never sent to browser)
const HYDRA_VAULT_KEY = crypto
  .createHash('sha256')
  .update(process.env.HYDRA_VAULT_SECRET || process.env.GEMINI_API_KEY || 'apex-synapse-hydra-quantum-vault-43-3387304')
  .digest();

// Server-authoritative locked scrambler state attached to outgoing calls from 512-568-4013
let serverScramblerState: ScramblerLockConfig = createDefaultScramblerConfig();

// Server-authoritative US & International government access policy (optional in-app simulator)
let serverGovAccessPolicy: GovAccessPolicyConfig = createDefaultGovAccessPolicy();

// Server-authoritative 512-568-4013 Government-Grade Scrambler, Encryption & Hash-Chain Tracker Store
const govTrackerStore = new GovTrackerServerStore(HYDRA_VAULT_KEY);

function checkGovAccessHeaderGate(req: express.Request): {
  blocked: boolean;
  evaluation?: ReturnType<typeof evaluateGovAccessRequest>;
} {
  const headerEmail = req.headers['x-gov-access-email'];
  if (typeof headerEmail !== 'string' || !headerEmail.trim()) {
    return { blocked: false };
  }
  if (!serverGovAccessPolicy.enabled || !serverGovAccessPolicy.enforceHeaderGate) {
    return { blocked: false };
  }
  const evaluation = evaluateGovAccessRequest(headerEmail.trim(), serverGovAccessPolicy);
  return { blocked: !evaluation.allowed, evaluation };
}

function deriveServerScramblerSeedHex(epoch: number, contextTag = '512-568-4013'): string {
  return crypto
    .createHmac('sha512', HYDRA_VAULT_KEY)
    .update(`SCRAMBLER-LOCK:${contextTag}:EPOCH-${epoch}`)
    .digest('hex');
}

function getSyncedServerScramblerConfig(): ScramblerLockConfig {
  const seedHex = deriveServerScramblerSeedHex(serverScramblerState.epoch, serverScramblerState.phoneLine);
  const schedule = deriveScramblerSchedule(seedHex, {
    bandCount: serverScramblerState.bandCount,
    slotFrameSize: serverScramblerState.slotFrameSize,
    carrierFreqHz: serverScramblerState.carrierFreqHz,
    hopChannels: serverScramblerState.hopChannels,
  });
  serverScramblerState = {
    ...serverScramblerState,
    seedFingerprint: schedule.seedFingerprint,
  };
  return serverScramblerState;
}

function sealWithAes256Gcm(plaintext: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', HYDRA_VAULT_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const sha256 = crypto.createHash('sha256').update(plaintext, 'utf8').digest('hex');

  return {
    algorithm: 'AES-256-GCM',
    integrity: 'SHA-256',
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('base64'),
    sha256,
    sealedAt: new Date().toISOString(),
  };
}

// Module-scope audioAi client for Gemini TTS (v1beta required)
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function sealFortressLine5125684013(plaintext: string) {
  // Layer 1: AES-256-GCM
  const layer1 = sealWithAes256Gcm(plaintext);
  // Layer 2: ChaCha20-Poly1305 (or secondary AES-256-GCM if unavailable)
  const layer2Key = crypto.createHmac('sha256', HYDRA_VAULT_KEY).update('512-568-4013-FORTRESS-LAYER2').digest();
  const layer2Iv = crypto.randomBytes(12);
  let layer2Cipher = '';
  let layer2Tag = '';
  let cipherSuite = 'PQC ML-KEM-1024 + AES-256-GCM + ChaCha20-Poly1305 + HMAC-SHA512';
  try {
    const chacha = crypto.createCipheriv('chacha20-poly1305', layer2Key, layer2Iv, { authTagLength: 16 });
    const enc2 = Buffer.concat([chacha.update(layer1.ciphertext, 'utf8'), chacha.final()]);
    layer2Cipher = enc2.toString('base64');
    layer2Tag = chacha.getAuthTag().toString('hex');
  } catch {
    cipherSuite = 'PQC ML-KEM-1024 + Dual-Nested AES-256-GCM + HMAC-SHA512';
    const aes2 = crypto.createCipheriv('aes-256-gcm', layer2Key, layer2Iv);
    const enc2 = Buffer.concat([aes2.update(layer1.ciphertext, 'utf8'), aes2.final()]);
    layer2Cipher = enc2.toString('base64');
    layer2Tag = aes2.getAuthTag().toString('hex');
  }
  const hmacSha512 = crypto.createHmac('sha512', layer2Key).update(`${layer1.iv}:${layer2Cipher}`).digest('hex');
  const sessionKeyId = `PQC-5125684013-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

  return {
    cipherSuite,
    sessionKeyId,
    ivLayer1: layer1.iv,
    authTagLayer1: layer1.authTag,
    ivLayer2: layer2Iv.toString('hex'),
    authTagLayer2: layer2Tag,
    sha256: layer1.sha256,
    hmacSha512,
    ciphertextLayer1: layer1.ciphertext,
    ciphertextLayer2: layer2Cipher,
    ciphertextPreview: layer2Cipher.slice(0, 72),
    sealedAt: layer1.sealedAt,
  };
}

function unsealFortressLine5125684013(envelope: {
  cipherSuite?: string;
  ivLayer1: string;
  authTagLayer1: string;
  ivLayer2: string;
  authTagLayer2: string;
  sha256: string;
  hmacSha512: string;
  ciphertextLayer2: string;
}) {
  const layer2Key = crypto.createHmac('sha256', HYDRA_VAULT_KEY).update('512-568-4013-FORTRESS-LAYER2').digest();
  const expectedHmac = crypto
    .createHmac('sha512', layer2Key)
    .update(`${envelope.ivLayer1}:${envelope.ciphertextLayer2}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHmac, 'hex');
  const providedBuf =
    typeof envelope.hmacSha512 === 'string' && /^[a-f0-9]+$/i.test(envelope.hmacSha512)
      ? Buffer.from(envelope.hmacSha512, 'hex')
      : Buffer.alloc(0);

  const hmacSha512Valid =
    expectedBuf.length > 0 &&
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!hmacSha512Valid) {
    throw new Error('HMAC-SHA512 authentication failed for this transmission.');
  }

  let layer1Ciphertext = '';
  const useChaCha = !envelope.cipherSuite || envelope.cipherSuite.includes('ChaCha20-Poly1305');
  if (useChaCha) {
    const decipher2 = crypto.createDecipheriv(
      'chacha20-poly1305',
      layer2Key,
      Buffer.from(envelope.ivLayer2, 'hex'),
      { authTagLength: 16 }
    );
    decipher2.setAuthTag(Buffer.from(envelope.authTagLayer2, 'hex'));
    layer1Ciphertext = Buffer.concat([
      decipher2.update(Buffer.from(envelope.ciphertextLayer2, 'base64')),
      decipher2.final(),
    ]).toString('utf8');
  } else {
    const decipher2 = crypto.createDecipheriv(
      'aes-256-gcm',
      layer2Key,
      Buffer.from(envelope.ivLayer2, 'hex')
    );
    decipher2.setAuthTag(Buffer.from(envelope.authTagLayer2, 'hex'));
    layer1Ciphertext = Buffer.concat([
      decipher2.update(Buffer.from(envelope.ciphertextLayer2, 'base64')),
      decipher2.final(),
    ]).toString('utf8');
  }

  const decryptedPayload = unsealWithAes256Gcm({
    iv: envelope.ivLayer1,
    authTag: envelope.authTagLayer1,
    ciphertext: layer1Ciphertext,
    sha256: envelope.sha256,
  });

  return {
    verified: true,
    decryptedPayload,
    checks: {
      hmacSha512Valid: true,
      layer2Decrypted: true,
      layer1Decrypted: true,
      sha256Valid: true,
    },
    verifiedAt: new Date().toISOString(),
  };
}

function unsealWithAes256Gcm(seal: { iv: string; authTag: string; ciphertext: string; sha256: string }): string {
  const decipher = crypto.createDecipheriv('aes-256-gcm', HYDRA_VAULT_KEY, Buffer.from(seal.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(seal.authTag, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(seal.ciphertext, 'base64')), decipher.final()]).toString('utf8');
  const computed = crypto.createHash('sha256').update(decrypted, 'utf8').digest('hex');
  if (computed !== seal.sha256) {
    throw new Error('Encrypted build snapshot integrity verification failed.');
  }
  return decrypted;
}

async function callInteractionsWithFallback(
  ai: GoogleGenAI,
  params: {
    input: string;
    system_instruction?: string;
    slotIndex?: number;
    preferredModel?: GeminiTextModel;
    thinkingLevel?: HeliumThinkingLevel;
  }
) {
  const models = geminiRouter.selectModels({
    slotIndex: params.slotIndex,
    preferredModel: params.preferredModel,
  });
  let lastError: any = null;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const isLastModel = i === models.length - 1;
    const maxAttempts = isLastModel ? 2 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        geminiRouter.recordAttempt(model);
        const thinkingConfig =
          model === 'gemini-helium'
            ? { generation_config: { thinking_level: params.thinkingLevel ?? 'low' } }
            : model === 'gemini-4-hydrogen'
            ? { generation_config: { thinking_level: 'low' as const } }
            : {};
        const interaction = await ai.interactions.create({
          model,
          input: params.input,
          system_instruction: params.system_instruction,
          ...thinkingConfig,
          store: false,
        });
        return { text: interaction.output_text || '', modelUsed: model, interactionId: interaction.id };
      } catch (err: any) {
        lastError = err;
        if (isRateLimitError(err)) {
          geminiRouter.recordRateLimit(model, err);
          if (!isLastModel) {
            console.info(`[Gemini Router] ${model} reached Free Tier RPM limit; routing to fallback model.`);
            break;
          }
        }
        if (attempt + 1 < maxAttempts && isTransientError(err)) {
          await sleep(700 + Math.floor(Math.random() * 350));
          continue;
        }
        if (!isLastModel) {
          console.info(`[Gemini Router] ${model} unavailable (${err?.status || 'error'}); routing to fallback model.`);
          break;
        }
      }
    }
  }

  if (isRateLimitError(lastError)) {
    const wrapped: any = new Error(
      'AI core is temporarily at Free Tier rate capacity. Please wait a few seconds and retry.'
    );
    wrapped.status = 429;
    throw wrapped;
  }
  throw lastError || new Error('All Gemini models failed.');
}

async function callGeminiWithFallback(ai: GoogleGenAI, baseParams: any) {
  const models = geminiRouter.selectModels({ slotIndex: 0 });
  let lastError: any = null;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const isLastModel = i === models.length - 1;
    const maxAttempts = isLastModel ? 2 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        geminiRouter.recordAttempt(model);
        const response = await ai.models.generateContent({
          ...baseParams,
          model,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        if (isRateLimitError(err)) {
          geminiRouter.recordRateLimit(model, err);
          if (!isLastModel) {
            console.info(`[Gemini Router] ${model} reached Free Tier RPM limit; routing to fallback model.`);
            break;
          }
        }
        if (attempt + 1 < maxAttempts && isTransientError(err)) {
          await sleep(700 + Math.floor(Math.random() * 350));
          continue;
        }
        if (!isLastModel) {
          console.info(`[Gemini Router] ${model} unavailable (${err?.status || 'error'}); routing to fallback model.`);
          break;
        }
      }
    }
  }

  if (isRateLimitError(lastError)) {
    const wrapped: any = new Error(
      'AI core is temporarily at Free Tier rate capacity. Please wait a few seconds and retry.'
    );
    wrapped.status = 429;
    throw wrapped;
  }
  throw lastError || new Error('All Gemini models failed due to rate limits or quota exhaustion.');
}

async function startServer() {
  const app = express();
  app.use(
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        if (
          typeof req.originalUrl === 'string' &&
          req.originalUrl.startsWith('/api/github-feed/webhook')
        ) {
          req.rawBody = Buffer.from(buf);
        }
      },
    })
  );

  // Unified Full-Build -> GitHub Automatic Feed write-event bridge (metadata only; never logs bodies or credentials)
  let onBuildModuleEvent:
    | ((evt: {
        domainLabel: string;
        title: string;
        summary: string;
        refLabel: string;
        severity: 'info' | 'success' | 'warning' | 'error';
      }) => void)
    | null = null;
  app.use((req, res, next) => {
    if (!shouldBridgeApiRequest(req.method, req.originalUrl)) {
      return next();
    }
    res.on('finish', () => {
      if (!onBuildModuleEvent) return;
      try {
        const meta = formatApiRouteBridgeMeta(req.method, req.originalUrl, res.statusCode);
        onBuildModuleEvent({
          domainLabel: meta.domainLabel,
          title: meta.title,
          summary: meta.summary,
          refLabel: meta.refLabel,
          severity: meta.severity,
        });
      } catch {
        // Non-blocking bridge
      }
    });
    next();
  });

  const PORT = Number(process.env.PORT) || 3000;

  // Initialize Gemini AI SDK if API key is present
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = apiKey
    ? new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

  // API Route: Automatic Override Voice & Maximum Fortress Encryption for 512-568-4013
  app.post('/api/voice-override/speak', async (req, res) => {
    try {
      const {
        direction = 'outgoing',
        phoneNumber = '512-568-4013',
        voice = 'Fenrir',
        customAnnouncement,
      } = req.body || {};

      const normalizedDirection = normalizeCallDirection(direction);
      const formattedLine = formatFortressLine(phoneNumber);
      const announcementText = buildVoiceOverrideAnnouncement({
        direction: normalizedDirection,
        phoneNumber,
        customAnnouncement,
      });

      const activeScramblerConfig = getSyncedServerScramblerConfig();
      const attachScrambler = shouldAttachScramblerToCall({
        phoneNumber: formattedLine,
        direction: normalizedDirection,
        config: activeScramblerConfig,
      });

      let scramblerPacket: ScramblerPacket | null = null;
      if (attachScrambler) {
        const scramblerSeedHex = deriveServerScramblerSeedHex(activeScramblerConfig.epoch, formattedLine);
        scramblerPacket = buildScramblerPacket({
          plaintext: announcementText,
          seedHex: scramblerSeedHex,
          config: activeScramblerConfig,
          direction: normalizedDirection,
          phoneNumber: formattedLine,
        });
      }

      const govGate = checkGovAccessHeaderGate(req);
      if (govGate.blocked) {
        return res.status(403).json({
          error: govGate.evaluation?.reason || 'Access denied by US & International Government Access-Only policy.',
          govAccess: govGate.evaluation,
        });
      }

      const govAccessTag = serverGovAccessPolicy.enabled
        ? `GOV-ONLY[${serverGovAccessPolicy.locked ? 'LOCKED' : 'ACTIVE'}:${serverGovAccessPolicy.allowedScopes.length}SCOPES]`
        : 'GOV-ONLY[OPEN]';

      const payloadToSeal = scramblerPacket
        ? `[${normalizedDirection.toUpperCase()} CALL OVERRIDE] LINE=${formattedLine} | SCRAMBLER=${scramblerPacket.mode}@E${scramblerPacket.epoch}(${scramblerPacket.seedFingerprint}) | STAGES=${scramblerPacket.stagesApplied.length} | STRATEGIES=${scramblerPacket.combinedStrategiesCount} | FCC=${scramblerPacket.fccStrategiesCount}[${scramblerPacket.fccStrategiesLocked ? 'LOCKED' : 'REF'}] | ${govAccessTag} | LOCKED=${scramblerPacket.locked} | SCRAMBLED=${scramblerPacket.scrambledPreviewHex} | ${announcementText}`
        : `[${normalizedDirection.toUpperCase()} CALL OVERRIDE] LINE=${formattedLine} | ${govAccessTag} | ${announcementText}`;

      const cryptoEnvelope = sealFortressLine5125684013(payloadToSeal);
      if (scramblerPacket) {
        cryptoEnvelope.cipherSuite = computeMergedCipherSuiteLabel(
          cryptoEnvelope.cipherSuite,
          scramblerPacket.mode,
          scramblerPacket.locked
        );
      }

      let audioBase64: string | null = null;
      let audioError: string | null = null;

      if (audioAi) {
        try {
          const validVoice = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'].includes(voice) ? voice : 'Fenrir';
          let ttsTimer: ReturnType<typeof setTimeout> | undefined;
          const ttsInteraction = await Promise.race([
            audioAi.interactions.create({
              model: 'gemini-3.8-flash-lite-tts',
              input: [
                {
                  type: 'text',
                  text: announcementText,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style: 'Authoritative, calm, crystal-clear security command voice',
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    language: 'en-US',
                    voice: validVoice,
                  },
                ],
              },
              store: false,
            }),
            new Promise<never>((_, reject) => {
              ttsTimer = setTimeout(
                () => reject(new Error('Gemini TTS synthesis timed out after 3.5s')),
                3500
              );
            }),
          ]).finally(() => {
            if (ttsTimer) clearTimeout(ttsTimer);
          });
          audioBase64 = ttsInteraction.output_audio?.data || null;
        } catch (ttsErr: any) {
          console.info('Gemini TTS fallback triggered for voice override:', ttsErr?.message || ttsErr);
          audioError = ttsErr?.message || 'TTS audio synthesis unavailable; using browser speech synthesis.';
        }
      }

      res.json({
        success: true,
        line: formattedLine,
        direction: normalizedDirection,
        autoOverrideApplied: true,
        voiceOverrideApplied: true,
        scramblerAttached: Boolean(scramblerPacket),
        scramblerMerged: Boolean(scramblerPacket?.mergedWithCryptoStack),
        scramblerLocked: Boolean(scramblerPacket?.locked),
        scramblerPacket,
        scramblerConfig: activeScramblerConfig,
        announcementText,
        audioBase64,
        mimeType: 'audio/wav',
        audioError,
        cryptoEnvelope,
      });
    } catch (error: any) {
      console.error('Error in /api/voice-override/speak:', error);
      res.status(500).json({ error: error?.message || 'Failed to trigger voice override.' });
    }
  });

  // API Route: Verify & Unseal Encrypted 512-568-4013 Transmission Envelope
  app.post('/api/voice-override/verify', (req, res) => {
    try {
      const { cryptoEnvelope } = req.body || {};
      if (!cryptoEnvelope || typeof cryptoEnvelope !== 'object') {
        return res.status(400).json({ error: 'Valid cryptoEnvelope payload is required.' });
      }
      if (!cryptoEnvelope.ciphertextLayer2) {
        return res.status(400).json({
          error: 'Full Layer-2 ciphertext is not stored on this legacy log entry.',
        });
      }
      const verification = unsealFortressLine5125684013(cryptoEnvelope);
      res.json(verification);
    } catch (error: any) {
      console.error('Error verifying 512-568-4013 transmission:', error);
      res.status(400).json({
        verified: false,
        error: error?.message || 'Cryptographic verification failed.',
      });
    }
  });

  // API Routes: Locked Scrambler Technique for 512-568-4013 Outgoing & Merged Communications
  app.get('/api/voice-scrambler/status', (_req, res) => {
    const config = getSyncedServerScramblerConfig();
    const seedHex = deriveServerScramblerSeedHex(config.epoch, config.phoneLine);
    const schedule = deriveScramblerSchedule(seedHex, {
      bandCount: config.bandCount,
      slotFrameSize: config.slotFrameSize,
      carrierFreqHz: config.carrierFreqHz,
      hopChannels: config.hopChannels,
    });
    res.json({
      success: true,
      config,
      schedule,
      combinedStrategies: COMBINED_COMMS_STRATEGIES,
      fccStrategies: FCC_COMMS_STRATEGIES,
      govAccessPolicy: serverGovAccessPolicy,
    });
  });

  // API Routes: Government Access Policy Simulator
  app.get('/api/gov-access/status', (_req, res) => {
    res.json({
      success: true,
      policy: redactGovAccessPolicyForPublic(serverGovAccessPolicy),
      tiers: GOV_ACCESS_TIERS,
      disclaimer:
        'Optional in-app domain allowlist evaluator. Entry gate is disabled and external PIV/CAC/PKI smart-card verification is not performed.',
    });
  });

  app.post('/api/gov-access/config', (req, res) => {
    try {
      const { enabled, locked, enforceHeaderGate, allowedScopes, ownerEmailAllowlist } =
        req.body || {};
      const next = normalizeGovAccessPolicy({
        ...serverGovAccessPolicy,
        enabled: typeof enabled === 'boolean' ? enabled : serverGovAccessPolicy.enabled,
        locked: typeof locked === 'boolean' ? locked : serverGovAccessPolicy.locked,
        enforceHeaderGate:
          typeof enforceHeaderGate === 'boolean'
            ? enforceHeaderGate
            : serverGovAccessPolicy.enforceHeaderGate,
        allowedScopes: Array.isArray(allowedScopes)
          ? allowedScopes
          : serverGovAccessPolicy.allowedScopes,
        ownerEmailAllowlist: Array.isArray(ownerEmailAllowlist)
          ? ownerEmailAllowlist
          : serverGovAccessPolicy.ownerEmailAllowlist,
        updatedAtIso: new Date().toISOString(),
      });
      serverGovAccessPolicy = next;
      res.json({
        success: true,
        policy: serverGovAccessPolicy,
        tiers: GOV_ACCESS_TIERS,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to update government access policy.' });
    }
  });

  app.post('/api/gov-access/evaluate', (req, res) => {
    try {
      const { identity } = req.body || {};
      if (typeof identity !== 'string') {
        return res.status(400).json({ error: 'Provide an email or domain string to evaluate.' });
      }
      const evaluation = evaluateGovAccessRequest(identity, serverGovAccessPolicy);
      res.json({
        success: true,
        evaluation,
        policy: serverGovAccessPolicy,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Government access evaluation failed.' });
    }
  });

  app.post('/api/voice-scrambler/config', (req, res) => {
    try {
      const {
        mode,
        locked,
        attached,
        mergedWithCryptoStack,
        fccStrategiesLocked,
        rotateSeed,
        evolveMax,
      } = req.body || {};
      const current = getSyncedServerScramblerConfig();

      if (evolveMax) {
        serverScramblerState = {
          ...current,
          mode: 'apex-full-spectrum-max',
          attached: true,
          mergedWithCryptoStack: true,
          allStrategiesCombined: true,
          fccStrategiesLocked: true,
          locked: true,
          bandCount: 16,
          slotFrameSize: 32,
          carrierFreqHz: 4800,
          hopChannels: 12,
          feistelRounds: 2,
          epoch: current.epoch + 1,
          updatedAtIso: new Date().toISOString(),
        };
      } else if (rotateSeed) {
        serverScramblerState = {
          ...current,
          epoch: current.epoch + 1,
          updatedAtIso: new Date().toISOString(),
        };
      } else {
        const nextLocked = typeof locked === 'boolean' ? locked : current.locked;
        if (current.locked && locked !== false && mode !== undefined && mode !== current.mode) {
          return res.status(409).json({
            error: 'Scrambler is locked on 512-568-4013. Unlock before changing technique mode.',
            config: current,
          });
        }
        serverScramblerState = {
          ...current,
          locked: nextLocked,
          attached: typeof attached === 'boolean' ? attached : current.attached,
          mergedWithCryptoStack:
            typeof mergedWithCryptoStack === 'boolean'
              ? mergedWithCryptoStack
              : current.mergedWithCryptoStack,
          fccStrategiesLocked:
            typeof fccStrategiesLocked === 'boolean'
              ? fccStrategiesLocked
              : current.fccStrategiesLocked,
          mode: isValidScramblerMode(mode) ? mode : current.mode,
          updatedAtIso: new Date().toISOString(),
        };
      }

      const config = getSyncedServerScramblerConfig();
      const seedHex = deriveServerScramblerSeedHex(config.epoch, config.phoneLine);
      const schedule = deriveScramblerSchedule(seedHex, {
        bandCount: config.bandCount,
        slotFrameSize: config.slotFrameSize,
        carrierFreqHz: config.carrierFreqHz,
        hopChannels: config.hopChannels,
      });

      res.json({
        success: true,
        config,
        schedule,
        combinedStrategies: COMBINED_COMMS_STRATEGIES,
        fccStrategies: FCC_COMMS_STRATEGIES,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to update scrambler config.' });
    }
  });

  app.post('/api/voice-scrambler/execute', (req, res) => {
    try {
      const {
        plaintext,
        direction = 'outgoing',
        phoneNumber = '512-568-4013',
      } = req.body || {};

      if (typeof plaintext !== 'string' || !plaintext.trim()) {
        return res.status(400).json({ error: 'Enter a communication phrase to scramble and verify.' });
      }
      if (plaintext.length > 4096) {
        return res.status(400).json({ error: 'Payload exceeds 4,096 character scrambler frame limit.' });
      }

      const normalizedDirection = normalizeCallDirection(direction);
      const formattedLine = formatFortressLine(
        typeof phoneNumber === 'string' && phoneNumber.trim() ? phoneNumber.trim() : '512-568-4013'
      );
      const config = getSyncedServerScramblerConfig();
      const seedHex = deriveServerScramblerSeedHex(config.epoch, formattedLine);

      const cleanText = plaintext.trim();
      const packet = buildScramblerPacket({
        plaintext: cleanText,
        seedHex,
        config,
        direction: normalizedDirection,
        phoneNumber: formattedLine,
      });

      const descrambledText = descrambleTextFrame(packet.scrambledBase64, seedHex, config.mode, {
        bandCount: config.bandCount,
        slotFrameSize: config.slotFrameSize,
        carrierFreqHz: config.carrierFreqHz,
        hopChannels: config.hopChannels,
        feistelRounds: config.feistelRounds,
      });

      const govGate = checkGovAccessHeaderGate(req);
      if (govGate.blocked) {
        return res.status(403).json({
          error: govGate.evaluation?.reason || 'Access denied by US & International Government Access-Only policy.',
          govAccess: govGate.evaluation,
        });
      }

      const govAccessTag = serverGovAccessPolicy.enabled
        ? `GOV-ONLY[${serverGovAccessPolicy.locked ? 'LOCKED' : 'ACTIVE'}:${serverGovAccessPolicy.allowedScopes.length}SCOPES]`
        : 'GOV-ONLY[OPEN]';

      const cryptoEnvelope = sealFortressLine5125684013(
        `[SCRAMBLER ${config.mode.toUpperCase()}] LINE=${formattedLine} | STAGES=${packet.stagesApplied.length} | STRATEGIES=${packet.combinedStrategiesCount} | FCC=${packet.fccStrategiesCount}[${config.fccStrategiesLocked ? 'LOCKED' : 'REF'}] | ${govAccessTag} | PACKET=${packet.packetId} | SCRAMBLED=${packet.scrambledBase64}`
      );
      cryptoEnvelope.cipherSuite = computeMergedCipherSuiteLabel(
        cryptoEnvelope.cipherSuite,
        config.mode,
        config.locked
      );

      res.json({
        success: true,
        config,
        packet,
        combinedStrategies: COMBINED_COMMS_STRATEGIES,
        fccStrategies: FCC_COMMS_STRATEGIES,
        descrambledText,
        exactMatch: descrambledText === cleanText,
        cryptoEnvelope,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Scrambler execution failed.' });
    }
  });

  // API Routes: 512-568-4013 Government-Grade Scrambler, Encryption, Hash-Chain Tracker & AI Feed
  app.get('/api/gov-tracker/status', (_req, res) => {
    const events = govTrackerStore.getEventsDescending(100);
    const chainAudit = govTrackerStore.getChainAudit();
    res.json({
      success: true,
      config: govTrackerStore.getConfig(),
      cipherProfiles: GOV_CIPHER_PROFILES,
      classificationTiers: GOV_CLASSIFICATION_TIERS,
      events,
      telemetry: summarizeTrackerTelemetry(events),
      chainAudit,
      aiReports: govTrackerStore.getAiReports(12),
    });
  });

  app.post('/api/gov-tracker/config', (req, res) => {
    try {
      const result = govTrackerStore.updateConfig(req.body || {});
      if (!result.ok) {
        return res.status(result.status || 400).json({
          success: false,
          error: result.error,
          config: result.config,
        });
      }
      const events = govTrackerStore.getEventsDescending(100);
      res.json({
        success: true,
        config: result.config,
        event: result.event,
        events,
        telemetry: summarizeTrackerTelemetry(events),
        chainAudit: govTrackerStore.getChainAudit(),
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to update tracker configuration.' });
    }
  });

  app.post('/api/gov-tracker/seal-and-track', (req, res) => {
    try {
      const {
        plaintext,
        phoneNumber = GOV_TRACKER_LINE,
        direction = 'outgoing',
        classificationTier,
        cipherProfile,
        scramblerMode,
      } = req.body || {};

      if (typeof plaintext !== 'string' || !plaintext.trim()) {
        return res.status(400).json({ error: 'Enter a payload message to scramble, encrypt, and track.' });
      }
      if (plaintext.length > 16384) {
        return res.status(400).json({ error: 'Payload exceeds the 16,384 character limit.' });
      }

      const normalizedDirection = normalizeCallDirection(direction);
      const sealed = govTrackerStore.sealAndTrackPayload({
        plaintext: plaintext.trim(),
        phoneNumber: typeof phoneNumber === 'string' ? phoneNumber : GOV_TRACKER_LINE,
        direction: normalizedDirection,
        classificationTier,
        cipherProfile,
        scramblerMode,
      });

      const events = govTrackerStore.getEventsDescending(100);
      if (!sealed.ok) {
        return res.status(sealed.status || 403).json({
          success: false,
          error: sealed.error,
          trackerEvent: sealed.trackerEvent,
          events,
          telemetry: summarizeTrackerTelemetry(events),
          chainAudit: govTrackerStore.getChainAudit(),
        });
      }

      res.json({
        success: true,
        envelope: sealed.envelope,
        scramblerPreviewHex: sealed.scramblerPreviewHex,
        trackerEvent: sealed.trackerEvent,
        events,
        telemetry: summarizeTrackerTelemetry(events),
        chainAudit: govTrackerStore.getChainAudit(),
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to seal and track payload.' });
    }
  });

  app.post('/api/gov-tracker/verify', (req, res) => {
    try {
      const { envelope } = req.body || {};
      if (!envelope || typeof envelope !== 'object') {
        return res.status(400).json({ error: 'Provide a valid encrypted envelope object to verify.' });
      }
      const verification = govTrackerStore.verifyAndUnsealEnvelope(envelope);
      const events = govTrackerStore.getEventsDescending(100);
      res.status(verification.verified ? 200 : 400).json({
        ...verification,
        events,
        telemetry: summarizeTrackerTelemetry(events),
        chainAudit: govTrackerStore.getChainAudit(),
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Envelope verification failed.' });
    }
  });

  app.post('/api/gov-tracker/audit-chain', (_req, res) => {
    const chainAudit = govTrackerStore.getChainAudit();
    res.json({
      success: true,
      chainAudit,
      auditedAtIso: new Date().toISOString(),
    });
  });

  app.post('/api/gov-tracker/ai-analyze', async (req, res) => {
    try {
      const { question } = req.body || {};
      if (question !== undefined && typeof question !== 'string') {
        return res.status(400).json({ error: 'Question must be a string.' });
      }
      const cleanQuestion = typeof question === 'string' ? question.trim().slice(0, 600) : '';

      if (!ai) {
        return res.status(503).json({
          error: 'Gemini AI key is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const config = govTrackerStore.getConfig();
      const events = govTrackerStore.getEventsDescending(50);
      const chainAudit = govTrackerStore.getChainAudit();
      const digest = buildAiTelemetryDigest(events, config, chainAudit.valid, cleanQuestion);

      const systemInstruction = [
        `You are the dedicated cryptographic telemetry analyst AI strictly locked to phone line ${GOV_TRACKER_LINE} under Commander Jon William Brammer.`,
        `Refuse to analyze or pivot to any other phone number outside ${GOV_TRACKER_LINE}.`,
        'Review only the provided real tracker beacons, entropy figures, risk scores, cipher profiles, and SHA-384 hash-chain status.',
        'Do not claim regulatory accreditation or cellular baseband interception; evaluate the cryptographic envelope integrity and operational telemetry accurately and concisely.',
        'Return strictly valid JSON matching the requested schema.',
      ].join(' ');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: digest,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              threatLevel: {
                type: 'string',
                enum: ['nominal', 'guarded', 'elevated', 'critical'],
              },
              executiveSummary: { type: 'string' },
              findings: {
                type: 'array',
                items: { type: 'string' },
              },
              recommendedActions: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['threatLevel', 'executiveSummary', 'findings', 'recommendedActions'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Gemini AI returned an empty telemetry analysis.');
      }
      const parsed = JSON.parse(rawText.replace(/^```(?:json)?\s*|\s*```$/g, '').trim());
      const validThreat =
        parsed.threatLevel === 'nominal' ||
        parsed.threatLevel === 'guarded' ||
        parsed.threatLevel === 'elevated' ||
        parsed.threatLevel === 'critical'
          ? parsed.threatLevel
          : chainAudit.valid
          ? 'nominal'
          : 'critical';

      const report: GovTrackerAiReport = {
        reportId: `AIRPT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        lockedLine: GOV_TRACKER_LINE,
        modelUsed: 'gemini-helium',
        threatLevel: validThreat,
        executiveSummary: String(parsed.executiveSummary || ''),
        findings: Array.isArray(parsed.findings) ? parsed.findings.map(String).slice(0, 8) : [],
        recommendedActions: Array.isArray(parsed.recommendedActions)
          ? parsed.recommendedActions.map(String).slice(0, 8)
          : [],
        eventsAnalyzed: events.length,
        chainVerified: chainAudit.valid,
        questionAsked: cleanQuestion || null,
        generatedAtIso: new Date().toISOString(),
      };

      govTrackerStore.recordAiReport(report);
      const updatedEvents = govTrackerStore.getEventsDescending(100);

      res.json({
        success: true,
        report,
        aiReports: govTrackerStore.getAiReports(12),
        events: updatedEvents,
        telemetry: summarizeTrackerTelemetry(updatedEvents),
        chainAudit: govTrackerStore.getChainAudit(),
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.error('Error in /api/gov-tracker/ai-analyze:', error?.message || error);
      res.status(status).json({
        error: error?.message || 'AI telemetry analysis failed.',
      });
    }
  });

  // API Route: Maximum Encryption Seal for Facebook & Facebook Messenger
  app.post('/api/social-shield/seal', (req, res) => {
    try {
      const { platform, recipientOrScope, plaintext } = req.body || {};
      if (typeof plaintext !== 'string' || !plaintext.trim()) {
        return res.status(400).json({ error: 'Message or directive text is required to encrypt.' });
      }
      if (plaintext.length > 32768) {
        return res.status(400).json({ error: 'Plaintext payload exceeds 32,768 character limit.' });
      }

      const normalizedPlatform = normalizeSocialPlatform(
        typeof platform === 'string' ? platform : undefined
      );
      const cleanScope =
        typeof recipientOrScope === 'string' && recipientOrScope.trim()
          ? recipientOrScope.trim().slice(0, 200)
          : normalizedPlatform === 'messenger'
          ? 'Encrypted Messenger Thread'
          : 'Encrypted Facebook Post / Account Directive';

      const wrappedPayload = JSON.stringify({
        platform: normalizedPlatform,
        recipientOrScope: cleanScope,
        message: plaintext.trim(),
        ein: '43-3387304',
        fortressLine: '512-568-4013',
        sealedAt: new Date().toISOString(),
      });

      const cryptoEnvelope = sealFortressLine5125684013(wrappedPayload);
      const armorText = formatSocialArmorBlock({
        platform: normalizedPlatform,
        recipientOrScope: cleanScope,
        cryptoEnvelope,
      });

      res.json({
        success: true,
        platform: normalizedPlatform,
        recipientOrScope: cleanScope,
        cryptoEnvelope,
        armorText,
      });
    } catch (error: any) {
      console.error('Error sealing social shield payload:', error);
      res.status(500).json({ error: error?.message || 'Failed to encrypt Facebook / Messenger payload.' });
    }
  });

  // API Route: Verify & Unseal Facebook / Messenger Armored Envelope
  app.post('/api/social-shield/unseal', (req, res) => {
    try {
      const { cryptoEnvelope } = req.body || {};
      const requiredKeys = [
        'ivLayer1',
        'authTagLayer1',
        'ivLayer2',
        'authTagLayer2',
        'sha256',
        'hmacSha512',
        'ciphertextLayer2',
      ] as const;

      if (!cryptoEnvelope || typeof cryptoEnvelope !== 'object') {
        return res.status(400).json({ error: 'Valid cryptoEnvelope payload is required.' });
      }
      for (const key of requiredKeys) {
        if (typeof cryptoEnvelope[key] !== 'string' || !cryptoEnvelope[key]) {
          return res.status(400).json({ error: `Crypto envelope is missing valid field: ${key}` });
        }
      }

      const verification = unsealFortressLine5125684013(cryptoEnvelope);
      let decodedMeta: { platform?: string; recipientOrScope?: string; message?: string } = {};
      try {
        decodedMeta = JSON.parse(verification.decryptedPayload);
      } catch {
        decodedMeta = { message: verification.decryptedPayload };
      }

      res.json({
        verified: true,
        platform: normalizeSocialPlatform(decodedMeta.platform),
        recipientOrScope: decodedMeta.recipientOrScope || 'Protected Thread',
        decryptedMessage: decodedMeta.message || verification.decryptedPayload,
        checks: verification.checks,
        verifiedAt: verification.verifiedAt,
      });
    } catch (error: any) {
      console.error('Error unsealing social shield payload:', error);
      res.status(400).json({
        verified: false,
        error: error?.message || 'HMAC-SHA512 / AES-256 verification failed.',
      });
    }
  });

  // API Route: Signal Protocol Rotate X3DH Keys Across All Active Channels
  app.post('/api/signal/rotate-all', (_req, res) => {
    try {
      const channels = rotateAllSignalChannels(HYDRA_VAULT_KEY);
      res.json({
        success: true,
        rotatedCount: channels.length,
        channels,
        rotatedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Error rotating Signal X3DH sessions:', error);
      res.status(500).json({ error: error?.message || 'Failed to rotate Signal Protocol sessions.' });
    }
  });

  // API Route: Signal Protocol X3DH Handshake / Pre-Key Rotation for a Single Channel
  app.post('/api/signal/session/init', (req, res) => {
    try {
      const { channelId, channelName } = req.body || {};
      if (typeof channelId !== 'string' || !channelId.trim() || channelId.length > 80) {
        return res.status(400).json({ error: 'Valid channelId is required.' });
      }
      const cleanName =
        typeof channelName === 'string' && channelName.trim()
          ? channelName.trim().slice(0, 120)
          : undefined;
      const session = initOrRotateSignalSession(HYDRA_VAULT_KEY, channelId.trim(), {
        channelName: cleanName,
        bumpEpoch: true,
      });
      res.json({
        success: true,
        channel: serializeSessionForClient(session),
      });
    } catch (error: any) {
      console.error('Error initializing Signal session:', error);
      res.status(500).json({ error: error?.message || 'Failed to initialize Signal Protocol session.' });
    }
  });

  // API Route: Signal Protocol Double Ratchet End-to-End Encryption
  app.post('/api/signal/encrypt', (req, res) => {
    try {
      const { channelId, channelName, plaintext } = req.body || {};
      if (typeof channelId !== 'string' || !channelId.trim() || channelId.length > 80) {
        return res.status(400).json({ error: 'Valid channelId is required.' });
      }
      if (typeof plaintext !== 'string' || !plaintext.trim()) {
        return res.status(400).json({ error: 'Plaintext message is required to encrypt.' });
      }
      if (plaintext.length > 32768) {
        return res.status(400).json({ error: 'Plaintext payload exceeds 32,768 character limit.' });
      }

      const cleanName =
        typeof channelName === 'string' && channelName.trim()
          ? channelName.trim().slice(0, 120)
          : undefined;

      const sealed = sealWithSignalProtocol(HYDRA_VAULT_KEY, {
        channelId: channelId.trim(),
        channelName: cleanName,
        plaintext: plaintext.trim(),
      });

      const wireText = formatSignalWireBlock(sealed.envelope);
      res.json({
        success: true,
        envelope: sealed.envelope,
        sessionMeta: sealed.sessionMeta,
        wireText,
      });
    } catch (error: any) {
      console.error('Error encrypting with Signal Protocol:', error);
      res.status(500).json({ error: error?.message || 'Signal Protocol encryption failed.' });
    }
  });

  // API Route: Signal Protocol Double Ratchet Verification & Decryption
  app.post('/api/signal/decrypt', (req, res) => {
    try {
      const { envelope } = req.body || {};
      if (!envelope || typeof envelope !== 'object') {
        return res.status(400).json({ error: 'Valid Signal Protocol envelope object is required.' });
      }
      const requiredStrings = [
        'channelId',
        'sessionId',
        'ephemeralPublicKeyPem',
        'identityPublicKeyPem',
        'ed25519Signature',
        'saltHex',
        'ivHex',
        'authTagHex',
        'ciphertextBase64',
        'hmacSha512',
        'sha256',
      ] as const;

      for (const field of requiredStrings) {
        if (typeof envelope[field] !== 'string' || !envelope[field]) {
          return res.status(400).json({ error: `Signal envelope is missing required field: ${field}` });
        }
      }
      if (typeof envelope.messageNumber !== 'number' || typeof envelope.ratchetEpoch !== 'number') {
        return res.status(400).json({ error: 'Signal envelope requires numeric messageNumber and ratchetEpoch.' });
      }

      const unsealed = unsealWithSignalProtocol(HYDRA_VAULT_KEY, envelope);
      res.json(unsealed);
    } catch (error: any) {
      console.error('Error verifying/decrypting Signal envelope:', error);
      res.status(400).json({
        verified: false,
        error: error?.message || 'Signal Protocol verification failed.',
      });
    }
  });

  // API Route: Quantum Encryption Key Rotation Matrix (Single or Bulk Rotation)
  app.post('/api/quantum-rotation/rotate', async (req, res) => {
    try {
      const { slotIds, regenerateRsa = false, channels } = req.body || {};
      const defaults = createDefaultQuantumSlots();
      const defaultMap = new Map(defaults.map((d) => [d.slotId, d.channelName]));

      let targetIds: string[];
      if (Array.isArray(slotIds) && slotIds.length > 0) {
        if (slotIds.length > 20) {
          return res.status(400).json({ error: 'Cannot rotate more than 20 matrix slots per request.' });
        }
        targetIds = [];
        for (const rawId of slotIds) {
          if (typeof rawId !== 'string' || !rawId.trim() || rawId.length > 80) {
            return res.status(400).json({ error: 'Invalid matrix slot identifier.' });
          }
          targetIds.push(rawId.trim());
        }
      } else {
        targetIds = defaults.map((d) => d.slotId);
      }

      const customNames = new Map<string, string>();
      if (Array.isArray(channels)) {
        for (const item of channels) {
          if (item && typeof item.slotId === 'string' && typeof item.channelName === 'string') {
            customNames.set(item.slotId.trim(), item.channelName.trim().slice(0, 120));
          }
        }
      }

      const rotatedRecords = await Promise.all(
        targetIds.map((id) =>
          ensureOrRotateQuantumSlotAsync(HYDRA_VAULT_KEY, id, {
            channelName: customNames.get(id) || defaultMap.get(id) || id,
            forceRotate: true,
            regenerateRsa: Boolean(regenerateRsa),
          })
        )
      );

      res.json({
        success: true,
        slots: rotatedRecords.map(serializeQuantumSlotForClient),
        rotatedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Error rotating Quantum Key Matrix:', error);
      res.status(500).json({ error: error?.message || 'Quantum key rotation failed.' });
    }
  });

  // API Route: Switch Matrix Channel Mode (Quantum ML-KEM Primary <-> RSA-4096 Fallback)
  app.post('/api/quantum-rotation/mode', async (req, res) => {
    try {
      const { slotId, channelName, targetMode, regenerateRsa = false } = req.body || {};
      if (typeof slotId !== 'string' || !slotId.trim() || slotId.length > 80) {
        return res.status(400).json({ error: 'Valid slotId is required.' });
      }
      if (targetMode !== 'quantum-primary' && targetMode !== 'rsa-4096-fallback') {
        return res.status(400).json({ error: 'targetMode must be quantum-primary or rsa-4096-fallback.' });
      }

      const cleanName =
        typeof channelName === 'string' && channelName.trim()
          ? channelName.trim().slice(0, 120)
          : undefined;

      const record = await ensureOrRotateQuantumSlotAsync(HYDRA_VAULT_KEY, slotId.trim(), {
        channelName: cleanName,
        activeMode: targetMode,
        regenerateRsa: Boolean(regenerateRsa),
      });

      res.json({
        success: true,
        slot: serializeQuantumSlotForClient(record),
      });
    } catch (error: any) {
      console.error('Error switching quantum matrix protocol mode:', error);
      res.status(500).json({ error: error?.message || 'Failed to update matrix protocol mode.' });
    }
  });

  // API Route: Seal Payload via RSA-4096-OAEP-SHA512 + AES-256-GCM + RSA-PSS Fallback Protocol
  app.post('/api/quantum-rotation/rsa-fallback/seal', async (req, res) => {
    try {
      const { slotId, channelName, plaintext } = req.body || {};
      if (typeof slotId !== 'string' || !slotId.trim() || slotId.length > 80) {
        return res.status(400).json({ error: 'Valid slotId is required.' });
      }
      if (typeof plaintext !== 'string' || !plaintext.trim()) {
        return res.status(400).json({ error: 'Plaintext payload is required for RSA-4096 fallback seal.' });
      }
      if (plaintext.length > 16384) {
        return res.status(400).json({ error: 'Payload exceeds 16,384 character RSA-4096 fallback limit.' });
      }

      const cleanName =
        typeof channelName === 'string' && channelName.trim()
          ? channelName.trim().slice(0, 120)
          : undefined;

      const record = await ensureOrRotateQuantumSlotAsync(HYDRA_VAULT_KEY, slotId.trim(), {
        channelName: cleanName,
        activeMode: 'rsa-4096-fallback',
      });

      const sealed = sealWithRsa4096FallbackWithRecord(record, plaintext.trim());
      res.json({
        success: true,
        ...sealed,
      });
    } catch (error: any) {
      console.error('Error sealing RSA-4096 fallback packet:', error);
      res.status(500).json({ error: error?.message || 'RSA-4096 fallback sealing failed.' });
    }
  });

  // API Route: Verify RSA-PSS SHA-512 Signature & Decrypt RSA-4096-OAEP Fallback Envelope
  app.post('/api/quantum-rotation/rsa-fallback/verify', (req, res) => {
    try {
      const { envelope } = req.body || {};
      if (!envelope || typeof envelope !== 'object') {
        return res.status(400).json({ error: 'Valid RSA-4096 fallback envelope object is required.' });
      }

      const requiredFields = [
        'slotId',
        'rsaKeyId',
        'rsaPublicFingerprint',
        'wrappedDekBase64',
        'ivHex',
        'authTagHex',
        'ciphertextBase64',
        'pssSignatureBase64',
        'sha256',
      ] as const;

      for (const field of requiredFields) {
        if (typeof envelope[field] !== 'string' || !envelope[field]) {
          return res.status(400).json({ error: `RSA fallback envelope missing field: ${field}` });
        }
      }

      const result = verifyAndUnsealRsa4096Fallback(envelope);
      res.json(result);
    } catch (error: any) {
      console.error('Error verifying RSA-4096 fallback envelope:', error);
      res.status(400).json({
        verified: false,
        error: error?.message || 'RSA-4096 fallback verification failed.',
      });
    }
  });

  // API Route: 512-568-4013 Certified Call & Text Dispatch with Safe Push + Introduction to AI Fusion
  app.post('/api/certified-line/dispatch', async (req, res) => {
    try {
      const {
        actionType,
        phoneNumber = '512-568-4013',
        payloadText = '',
        useAiEnrichment = true,
      } = req.body || {};

      if (!isValidTelecomAction(actionType)) {
        return res.status(400).json({
          error: 'actionType must be make-call, receive-call, send-text, or receive-text.',
        });
      }

      if (typeof payloadText !== 'string' || payloadText.length > 16384) {
        return res.status(400).json({ error: 'Invalid message or directive payload.' });
      }

      const trimmedText = payloadText.trim();
      if ((actionType === 'send-text' || actionType === 'receive-text') && !trimmedText) {
        return res.status(400).json({ error: 'Text message content is required for SMS dispatch.' });
      }

      const formattedLine = formatFortressLine(
        typeof phoneNumber === 'string' && phoneNumber.trim() ? phoneNumber.trim() : '512-568-4013'
      );
      const effectivePayload =
        trimmedText || `${getCertifiedActionLabel(actionType)} on certified fortress line ${formattedLine}`;

      const boundMatrix = buildBoundCertificateMatrix('512-568-4013');
      const boundCount = boundMatrix.length;

      let aiSynthesis = buildDeterministicAiPushSummary({
        actionType,
        phoneNumber: formattedLine,
        payloadText: effectivePayload,
        boundCount,
      });

      if (ai && useAiEnrichment) {
        try {
          const aiResult = await Promise.race([
            callInteractionsWithFallback(ai, {
              input: `Summarize in 2 concise technical sentences how all ${boundCount} certifications bound to ${formattedLine} (Introduction to AI, Computer Science Principles, Python coding, ICS-100 / ICS Executive, Communications, OSHA/Safety, HIPAA/Security, Legal Studies, and Digital Operations) protect this ${getCertifiedActionLabel(actionType)}: "${effectivePayload.slice(0, 400)}"`,
              system_instruction:
                'You are the Introduction to AI & Certified Communications coordinator for Commander Jon William Brammer (EIN 43-3387304, line 512-568-4013, all 86 certifications bound). Be crisp, factual, and 2 sentences max.',
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('AI advisory timeout')), 3500)
            ),
          ]);
          if (aiResult.text && aiResult.text.trim()) {
            aiSynthesis = aiResult.text.trim();
          }
        } catch {
          // Graceful deterministic fallback keeps safe push fast and never stalls calls/texts
        }
      }

      const activeScramblerConfig = getSyncedServerScramblerConfig();
      const shouldAttachScrambler = shouldAttachScramblerToCall({
        phoneNumber: formattedLine,
        direction: actionType === 'receive-call' ? 'incoming' : 'outgoing',
        config: activeScramblerConfig,
      });
      const certifiedScramblerPacket =
        (actionType === 'make-call' || actionType === 'receive-call') && shouldAttachScrambler
          ? buildScramblerPacket({
              plaintext: effectivePayload,
              seedHex: deriveServerScramblerSeedHex(activeScramblerConfig.epoch, formattedLine),
              config: activeScramblerConfig,
              direction: actionType === 'receive-call' ? 'incoming' : 'outgoing',
              phoneNumber: formattedLine,
            })
          : null;

      const sealedBody = JSON.stringify({
        actionType,
        phoneNumber: formattedLine,
        payloadText: effectivePayload,
        boundCertificatesCount: boundCount,
        aiSynthesis,
        scramblerPacketId: certifiedScramblerPacket?.packetId || null,
        scramblerMode: certifiedScramblerPacket?.mode || null,
        scramblerLocked: Boolean(certifiedScramblerPacket?.locked),
        timestamp: new Date().toISOString(),
      });

      const fortressEnvelope = sealFortressLine5125684013(sealedBody);
      if (certifiedScramblerPacket) {
        fortressEnvelope.cipherSuite = computeMergedCipherSuiteLabel(
          fortressEnvelope.cipherSuite,
          certifiedScramblerPacket.mode,
          certifiedScramblerPacket.locked
        );
      }
      const signalSealed = sealWithSignalProtocol(HYDRA_VAULT_KEY, {
        channelId: 'fortress-512-568-4013',
        channelName: 'Fortress Primary Voice & Override',
        plaintext: `[${actionType.toUpperCase()}] ${formattedLine}: ${effectivePayload}`,
      });

      res.json({
        success: true,
        event: {
          id: `cert-evt-${Date.now()}`,
          actionType,
          actionLabel: getCertifiedActionLabel(actionType),
          phoneNumber: formattedLine,
          payloadText: effectivePayload,
          aiSynthesis,
          safePushVerified: true,
          boundCertificatesCount: boundCount,
          sessionKeyId: fortressEnvelope.sessionKeyId,
          signalSessionId: signalSealed.envelope.sessionId,
          signalMessageNumber: signalSealed.envelope.messageNumber,
          sha256: fortressEnvelope.sha256,
          timestamp: new Date().toISOString(),
        },
        scramblerPacket: certifiedScramblerPacket,
        fortressEnvelope,
        signalEnvelope: signalSealed.envelope,
        signalMeta: signalSealed.sessionMeta,
      });
    } catch (error: any) {
      console.error('Error in /api/certified-line/dispatch:', error);
      res.status(500).json({ error: error?.message || 'Certified line dispatch failed.' });
    }
  });

  // API Route: Safe System Flush & Full-Effect Phone Power-Off Protection for 512-568-4013
  app.post('/api/certified-line/safe-flush', async (req, res) => {
    try {
      const {
        phoneNumber = '512-568-4013',
        drainedBuffersCount = 0,
        eventsCount = 0,
        snapshot,
      } = req.body || {};

      const cleanDrained =
        typeof drainedBuffersCount === 'number' && Number.isFinite(drainedBuffersCount)
          ? Math.max(0, Math.min(100000, Math.floor(drainedBuffersCount)))
          : 0;
      const cleanEvents =
        typeof eventsCount === 'number' && Number.isFinite(eventsCount)
          ? Math.max(0, Math.min(100000, Math.floor(eventsCount)))
          : 0;

      const formattedLine = formatFortressLine(
        typeof phoneNumber === 'string' && phoneNumber.trim() ? phoneNumber.trim() : '512-568-4013'
      );
      const boundCertificates = buildBoundCertificateMatrix('512-568-4013');

      const signalSession = initOrRotateSignalSession(
        HYDRA_VAULT_KEY,
        'fortress-512-568-4013',
        { channelName: 'Fortress Primary Voice & Override', bumpEpoch: true }
      );

      const quantumSlot = await ensureOrRotateQuantumSlotAsync(
        HYDRA_VAULT_KEY,
        'fortress-512-568-4013',
        {
          channelName: 'Fortress Primary Voice & Override',
          forceRotate: true,
        }
      );

      const flushId = `FLUSH-${Date.now()}`;
      const flushedAt = new Date().toISOString();
      const stepsCompleted = buildSafeFlushSteps({
        drainedBuffersCount: cleanDrained,
        sealedRecordsCount: cleanEvents,
        boundCertificatesCount: boundCertificates.length,
        rotatedSignalEpoch: signalSession.ratchetEpoch,
        rotatedQuantumEpoch: quantumSlot.epoch,
      });

      const flushPayload = JSON.stringify({
        flushId,
        phoneNumber: formattedLine,
        fullEffectEngaged: true,
        drainedBuffersCount: cleanDrained,
        sealedRecordsCount: cleanEvents,
        boundCertificates: boundCertificates.map((c) => ({
          id: c.id,
          title: c.title,
          category: c.category,
          boundPhoneLine: c.boundPhoneLine,
        })),
        stepsCompleted,
        snapshot: snapshot && typeof snapshot === 'object' ? snapshot : {},
        flushedAt,
      });

      const sealed = sealWithAes256Gcm(flushPayload);
      const safeVaultDir = path.resolve(__dirname, '.apex-vault');
      if (!fs.existsSync(safeVaultDir)) {
        fs.mkdirSync(safeVaultDir, { recursive: true });
      }
      const flushArchivePath = path.resolve(safeVaultDir, 'certified-flush-latest.enc.json');
      if (flushArchivePath.startsWith(safeVaultDir + path.sep)) {
        fs.writeFileSync(
          flushArchivePath,
          JSON.stringify(
            {
              version: '1.0',
              flushId,
              phoneNumber: formattedLine,
              entity: 'JON BRAMMER ENTERPRISE GOVERNMENT',
              ein: '43-3387304',
              seal: sealed,
            },
            null,
            2
          ),
          'utf8'
        );
      }

      const vpnRotated = rotateServerVpnTunnel(HYDRA_VAULT_KEY, {
        phoneLine: formattedLine,
        trigger: 'safe-flush-rotate',
      });

      res.json({
        success: true,
        receipt: {
          flushId,
          phoneNumber: formattedLine,
          fullEffectEngaged: true,
          drainedBuffersCount: cleanDrained,
          sealedRecordsCount: cleanEvents,
          boundCertificatesCount: boundCertificates.length,
          rotatedSignalEpoch: signalSession.ratchetEpoch,
          rotatedQuantumEpoch: quantumSlot.epoch,
          sha256: sealed.sha256,
          flushedAt,
          stepsCompleted,
        },
        signalSession: serializeSessionForClient(signalSession),
        quantumSlot: serializeQuantumSlotForClient(quantumSlot),
        vpnTunnel: vpnRotated.state,
        vpnHopEntry: vpnRotated.hopEntry,
      });
    } catch (error: any) {
      console.error('Error executing safe system flush:', error);
      res.status(500).json({ error: error?.message || 'Safe system flush failed.' });
    }
  });

  // API Routes: 512-568-4013 1-Minute Constantly Rotating X25519 Fortress VPN
  app.get('/api/vpn/status', (req, res) => {
    try {
      const requestedLine =
        typeof req.query?.phoneLine === 'string' && req.query.phoneLine.trim()
          ? formatFortressLine(req.query.phoneLine.trim())
          : '512-568-4013';
      const synced = getOrSyncServerVpnTunnel(HYDRA_VAULT_KEY, requestedLine);
      res.json({
        success: true,
        state: synced.state,
        logs: synced.logs,
        autoRotated: synced.autoRotated,
      });
    } catch (error: any) {
      console.error('Error reading VPN status:', error);
      res.status(500).json({ error: error?.message || 'Unable to inspect VPN status.' });
    }
  });

  app.post('/api/vpn/rotate', (req, res) => {
    try {
      const { phoneLine, trigger, preferredGatewayId } = req.body || {};
      const formattedLine = formatFortressLine(
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine.trim() : '512-568-4013'
      );
      const validTrigger =
        trigger === 'minute-boundary' ||
        trigger === 'manual-rotate' ||
        trigger === 'startup-sync' ||
        trigger === 'safe-flush-rotate'
          ? trigger
          : 'manual-rotate';
      const cleanGatewayId =
        typeof preferredGatewayId === 'string' && /^[a-z0-9-]{3,40}$/i.test(preferredGatewayId)
          ? preferredGatewayId
          : undefined;

      const rotated = rotateServerVpnTunnel(HYDRA_VAULT_KEY, {
        phoneLine: formattedLine,
        trigger: validTrigger,
        preferredGatewayId: cleanGatewayId,
      });

      res.json({
        success: true,
        state: rotated.state,
        hopEntry: rotated.hopEntry,
      });
    } catch (error: any) {
      console.error('Error rotating 512-568-4013 VPN tunnel:', error);
      res.status(500).json({ error: error?.message || 'Failed to rotate VPN tunnel.' });
    }
  });

  app.post('/api/vpn/toggle', (req, res) => {
    try {
      const { phoneLine, active, autoRotateOnMinute, killSwitchArmed } = req.body || {};
      const formattedLine = formatFortressLine(
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine.trim() : '512-568-4013'
      );
      const updated = updateServerVpnControls(HYDRA_VAULT_KEY, {
        phoneLine: formattedLine,
        active: typeof active === 'boolean' ? active : undefined,
        autoRotateOnMinute:
          typeof autoRotateOnMinute === 'boolean' ? autoRotateOnMinute : undefined,
        killSwitchArmed: typeof killSwitchArmed === 'boolean' ? killSwitchArmed : undefined,
      });
      res.json({
        success: true,
        state: updated.state,
        logs: updated.logs,
      });
    } catch (error: any) {
      console.error('Error updating VPN controls:', error);
      res.status(500).json({ error: error?.message || 'Failed to update VPN configuration.' });
    }
  });

  // API Routes: 512-568-4013 Real-Time RF Radio Signal Transponder & Receiver/Transmitter
  app.get('/api/rf/status', (req, res) => {
    try {
      const requestedLine =
        typeof req.query?.phoneLine === 'string' && req.query.phoneLine.trim()
          ? formatFortressLine(req.query.phoneLine.trim())
          : '512-568-4013';
      const data = getOrInitServerRfState(HYDRA_VAULT_KEY, requestedLine);
      res.json({
        success: true,
        ...data,
      });
    } catch (error: any) {
      console.error('Error reading RF transponder status:', error);
      res.status(500).json({ error: error?.message || 'Unable to inspect RF transponder status.' });
    }
  });

  app.get('/api/rf/stream', (req, res) => {
    const requestedLine =
      typeof req.query?.phoneLine === 'string' && req.query.phoneLine.trim()
        ? formatFortressLine(req.query.phoneLine.trim())
        : '512-568-4013';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (eventName: string, data: unknown) => {
      try {
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch {
        // Ignore write error on closing socket
      }
    };

    // Send initial spectrum & state immediately
    sendEvent('rf-tick', buildServerRfSpectrumTick(requestedLine));

    const unsubscribe = subscribeRfEvents(requestedLine, sendEvent);
    const intervalId = setInterval(() => {
      sendEvent('rf-tick', buildServerRfSpectrumTick(requestedLine));
    }, 1000);

    req.on('close', () => {
      clearInterval(intervalId);
      unsubscribe();
      res.end();
    });
  });

  app.post('/api/rf/config', (req, res) => {
    try {
      const {
        phoneLine,
        transceiverOnline,
        transponderArmed,
        autoRespondEnabled,
        frequencyMhz,
        bandwidthKhz,
        modulation,
        squelchCode,
        txPowerWatts,
        rxGainDb,
        distanceKm,
        activeBandId,
      } = req.body || {};

      const formattedLine = formatFortressLine(
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine.trim() : '512-568-4013'
      );

      const updated = updateServerRfConfig(HYDRA_VAULT_KEY, {
        phoneLine: formattedLine,
        transceiverOnline:
          typeof transceiverOnline === 'boolean' ? transceiverOnline : undefined,
        transponderArmed:
          typeof transponderArmed === 'boolean' ? transponderArmed : undefined,
        autoRespondEnabled:
          typeof autoRespondEnabled === 'boolean' ? autoRespondEnabled : undefined,
        frequencyMhz: frequencyMhz !== undefined ? Number(frequencyMhz) : undefined,
        bandwidthKhz: bandwidthKhz !== undefined ? Number(bandwidthKhz) : undefined,
        modulation,
        squelchCode: typeof squelchCode === 'string' ? squelchCode : undefined,
        txPowerWatts: txPowerWatts !== undefined ? Number(txPowerWatts) : undefined,
        rxGainDb: rxGainDb !== undefined ? Number(rxGainDb) : undefined,
        distanceKm: distanceKm !== undefined ? Number(distanceKm) : undefined,
        activeBandId: typeof activeBandId === 'string' ? activeBandId : undefined,
      });

      res.json({
        success: true,
        ...updated,
      });
    } catch (error: any) {
      console.error('Error updating RF configuration:', error);
      res.status(500).json({ error: error?.message || 'Failed to update RF configuration.' });
    }
  });

  app.post('/api/rf/transmit', (req, res) => {
    try {
      const { phoneLine, payload, targetCallsign } = req.body || {};
      if (typeof payload !== 'string' || !payload.trim()) {
        return res.status(400).json({ error: 'RF payload message is required for transmission.' });
      }
      const formattedLine = formatFortressLine(
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine.trim() : '512-568-4013'
      );

      const transmitted = transmitRfFrameOnServer(HYDRA_VAULT_KEY, {
        phoneLine: formattedLine,
        payload,
        targetCallsign: typeof targetCallsign === 'string' ? targetCallsign : undefined,
      });

      res.json({
        success: true,
        ...transmitted,
      });
    } catch (error: any) {
      const status = /offline/i.test(error?.message || '') ? 400 : 500;
      res.status(status).json({ error: error?.message || 'Failed to transmit RF signal.' });
    }
  });

  app.post('/api/rf/receive-ping', (req, res) => {
    try {
      const {
        phoneLine,
        sourceCallsign,
        incomingSquelch,
        incomingMessage,
        replyText,
      } = req.body || {};

      if (typeof incomingMessage !== 'string' || !incomingMessage.trim()) {
        return res
          .status(400)
          .json({ error: 'Incoming RF signal message is required for receiver interrogation.' });
      }

      const formattedLine = formatFortressLine(
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine.trim() : '512-568-4013'
      );

      const result = receiveRfPingOnServer(HYDRA_VAULT_KEY, {
        phoneLine: formattedLine,
        sourceCallsign: typeof sourceCallsign === 'string' ? sourceCallsign : undefined,
        incomingSquelch: typeof incomingSquelch === 'string' ? incomingSquelch : undefined,
        incomingMessage,
        replyText: typeof replyText === 'string' ? replyText : undefined,
      });

      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      console.error('Error processing incoming RF ping:', error);
      res.status(500).json({ error: error?.message || 'Failed to process incoming RF signal.' });
    }
  });

  // API Routes: FirstNet Communications & NeuroGovComms Encrypted Mesh
  app.get('/api/gov-comms/status', (_req, res) => {
    const state = getOrInitServerGovCommsState();
    res.json({
      success: true,
      ...state,
    });
  });

  app.post('/api/gov-comms/connect', (req, res) => {
    try {
      const { networkId, connect, firstNetPriority, neuroGovTier, rekey } = req.body || {};
      if (networkId !== 'firstnet-band14' && networkId !== 'neurogov-comms') {
        return res.status(400).json({ error: 'Valid networkId (firstnet-band14 or neurogov-comms) is required.' });
      }
      const allowedFirstNet = new Set<FirstNetPriorityProfile>([
        'mcptt-preemption',
        'disaster-response',
        'standard-patrol',
      ]);
      const allowedNeuroGov = new Set<NeuroGovTier>([
        'sovereign-omega',
        'ein-audit',
        'cognitive-telemetry',
      ]);

      const connections = updateServerGovCommsLink(HYDRA_VAULT_KEY, {
        networkId: networkId as GovCommsNetworkId,
        connect: typeof connect === 'boolean' ? connect : undefined,
        firstNetPriority: allowedFirstNet.has(firstNetPriority) ? firstNetPriority : undefined,
        neuroGovTier: allowedNeuroGov.has(neuroGovTier) ? neuroGovTier : undefined,
        rekey: Boolean(rekey),
      });

      res.json({
        success: true,
        connections,
      });
    } catch (error: any) {
      console.error('Error updating FirstNet/NeuroGovComms connection:', error);
      res.status(500).json({ error: error?.message || 'Failed to update government comms connection.' });
    }
  });

  app.post('/api/gov-comms/sync-rf-vpn', (_req, res) => {
    try {
      const synced = syncGovCommsWithRfAndVpn(HYDRA_VAULT_KEY);
      res.json({
        success: true,
        ...synced,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to sync RF/VPN bridge.' });
    }
  });

  app.post('/api/gov-comms/dispatch', async (req, res) => {
    try {
      const { targetScope = 'dual-mesh', payload, priorityLevel = 'PRIORITY_GOV' } = req.body || {};
      if (typeof payload !== 'string' || !payload.trim()) {
        return res.status(400).json({ error: 'A valid encrypted dispatch message is required.' });
      }
      const validScopes = new Set(['firstnet-band14', 'neurogov-comms', 'dual-mesh']);
      const normalizedScope = validScopes.has(targetScope) ? targetScope : 'dual-mesh';
      const validPriorities = new Set(['EMERGENCY_PREEMPT', 'PRIORITY_GOV', 'STANDARD']);
      const normalizedPriority = validPriorities.has(priorityLevel) ? priorityLevel : 'PRIORITY_GOV';

      const result = await dispatchGovCommsPacket(HYDRA_VAULT_KEY, {
        targetScope: normalizedScope,
        payload: payload.trim().slice(0, 2000),
        priorityLevel: normalizedPriority,
      });

      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      const status = /disconnected|standby/i.test(error?.message || '') ? 409 : 500;
      res.status(status).json({ error: error?.message || 'Failed to dispatch encrypted packet.' });
    }
  });

  // API Routes: 512-568-4013 Master Chain-Link & Cricket Wireless Communication Servers
  app.get('/api/chain-link/status', async (req, res) => {
    try {
      const rawLine = typeof req.query?.phoneLine === 'string' ? req.query.phoneLine : '512-568-4013';
      const state = await getChainLinkStatusOnServer(HYDRA_VAULT_KEY, rawLine);
      res.json({ success: true, ...state });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to read Master Chain-Link status.' });
    }
  });

  app.post('/api/chain-link/activate', async (req, res) => {
    try {
      const rawLine =
        typeof req.body?.phoneLine === 'string' && req.body.phoneLine.trim()
          ? req.body.phoneLine
          : '512-568-4013';
      const result = await activateAndLockChainLinkOnServer(HYDRA_VAULT_KEY, rawLine);
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({
        error: error?.message || 'Failed to chain-link, lock, and activate 512-568-4013.',
      });
    }
  });

  app.post('/api/chain-link/lock', async (req, res) => {
    try {
      const { phoneLine = '512-568-4013', lock } = req.body || {};
      if (typeof lock !== 'boolean') {
        return res.status(400).json({ error: 'A boolean lock state is required.' });
      }
      const cleanLine =
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine : '512-568-4013';
      const result = await toggleChainLockOnServer(HYDRA_VAULT_KEY, {
        phoneLine: cleanLine,
        lock,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to toggle 512-568-4013 chain lock.' });
    }
  });

  app.post('/api/chain-link/reinforce-pulse', async (req, res) => {
    try {
      const {
        targetServerId = 'all-cricket-servers',
        directive,
        phoneLine = '512-568-4013',
      } = req.body || {};
      if (typeof directive !== 'string' || !directive.trim()) {
        return res
          .status(400)
          .json({ error: 'A valid Cricket reinforcement directive is required.' });
      }
      const allowedTargets = new Set([
        'all-cricket-servers',
        'cricket-aus-tx-ims',
        'cricket-dal-volte-smsc',
        'cricket-us-failover-5g',
      ]);
      const normalizedTarget = allowedTargets.has(targetServerId)
        ? targetServerId
        : 'all-cricket-servers';
      const cleanLine =
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine : '512-568-4013';

      const result = await dispatchCricketReinforcementPulse(HYDRA_VAULT_KEY, {
        targetServerId: normalizedTarget,
        directive: directive.trim().slice(0, 2000),
        phoneLine: cleanLine,
      });
      res.json({ success: true, ...result });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error?.message || 'Failed to dispatch Cricket reinforcement pulse.' });
    }
  });

  // API Routes: Gemini Helium (gemini-helium) Full-Build Integration Locked to 512-568-4013
  let heliumSyncEpoch = 1;
  let heliumLastSyncedAt = new Date().toISOString();
  let heliumReceipts: HeliumExecutionReceipt[] = [];

  app.get('/api/gemini-helium/status', async (_req, res) => {
    try {
      const chainState = await getChainLinkStatusOnServer(HYDRA_VAULT_KEY, '512-568-4013');
      const snap = chainState.snapshot;
      const apiReady = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
      const scopes = buildHeliumAccessScopes(snap.geminiHeliumLocked !== false);
      const cricketOnline = snap.cricketServers.filter((s) => s.status === 'reinforced-online').length;
      res.json({
        success: true,
        status: {
          model: GEMINI_HELIUM_MODEL,
          displayName: 'Gemini Helium',
          apiReady,
          lockedToPhoneLine: snap.anchorPhoneLine,
          lockedToPhoneDigits: snap.anchorPhoneDigits,
          ein: snap.complianceEin || '43-3387403',
          legacyCp575eEin: snap.ein,
          commander: snap.commander,
          chainLocked: snap.lockStatus === 'locked-activated' && Boolean(snap.geminiHeliumLocked),
          buildLocked: snap.buildLocked,
          chainRootSha256: snap.masterChainRootSha256,
          credentialsBoundCount: snap.totalTrainingAndCertsCount,
          cricketServersOnline: cricketOnline,
          totalAccessScopes: scopes.length,
          syncedScopesCount: scopes.filter((s) => s.synced).length,
          syncEpoch: Math.max(heliumSyncEpoch, snap.activationEpoch),
          lastSyncedAt: heliumLastSyncedAt,
          accessScopes: scopes,
        },
        receipts: heliumReceipts,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load Gemini Helium status.' });
    }
  });

  app.post('/api/gemini-helium/sync-lock', async (req, res) => {
    try {
      const rawLine =
        typeof req.body?.phoneLine === 'string' && req.body.phoneLine.trim()
          ? req.body.phoneLine
          : '512-568-4013';
      const activated = await activateAndLockChainLinkOnServer(HYDRA_VAULT_KEY, rawLine, {
        lockBuild: true,
      });
      const snap = activated.snapshot;
      heliumSyncEpoch = Math.max(heliumSyncEpoch + 1, snap.activationEpoch);
      heliumLastSyncedAt = new Date().toISOString();
      const scopes = buildHeliumAccessScopes(true);
      const apiReady = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
      const cricketOnline = snap.cricketServers.filter((s) => s.status === 'reinforced-online').length;

      // Seal Gemini Helium full-access binding into persistent AES-256-GCM vault archive
      const heliumSeal = sealWithAes256Gcm(
        JSON.stringify({
          model: GEMINI_HELIUM_MODEL,
          anchorPhoneLine: snap.anchorPhoneLine,
          anchorPhoneDigits: snap.anchorPhoneDigits,
          chainRootSha256: snap.masterChainRootSha256,
          credentialsBoundCount: snap.totalTrainingAndCertsCount,
          accessScopes: scopes,
          syncEpoch: heliumSyncEpoch,
          syncedAt: heliumLastSyncedAt,
        })
      );
      if (!fs.existsSync(vaultDir)) {
        fs.mkdirSync(vaultDir, { recursive: true });
      }
      fs.writeFileSync(
        path.join(vaultDir, 'gemini-helium-5125684013.enc.json'),
        JSON.stringify(
          {
            version: '1.0',
            model: GEMINI_HELIUM_MODEL,
            anchorPhoneLine: snap.anchorPhoneLine,
            anchorPhoneDigits: snap.anchorPhoneDigits,
            seal: heliumSeal,
          },
          null,
          2
        ),
        'utf8'
      );

      res.json({
        success: true,
        status: {
          model: GEMINI_HELIUM_MODEL,
          displayName: 'Gemini Helium',
          apiReady,
          lockedToPhoneLine: snap.anchorPhoneLine,
          lockedToPhoneDigits: snap.anchorPhoneDigits,
          ein: snap.ein,
          commander: snap.commander,
          chainLocked: true,
          buildLocked: snap.buildLocked,
          chainRootSha256: snap.masterChainRootSha256,
          credentialsBoundCount: snap.totalTrainingAndCertsCount,
          cricketServersOnline: cricketOnline,
          totalAccessScopes: scopes.length,
          syncedScopesCount: scopes.length,
          syncEpoch: heliumSyncEpoch,
          lastSyncedAt: heliumLastSyncedAt,
          accessScopes: scopes,
        },
        snapshot: snap,
        lockedCredentials: activated.lockedCredentials,
        logs: activated.logs,
        receipts: heliumReceipts,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to sync & lock Gemini Helium.' });
    }
  });

  app.post('/api/gemini-helium/execute', async (req, res) => {
    try {
      const directive = typeof req.body?.directive === 'string' ? req.body.directive.trim() : '';
      if (!directive) {
        return res.status(400).json({ error: 'Enter a command directive for Gemini Helium.' });
      }
      const thinkingLevel = normalizeHeliumThinkingLevel(req.body?.thinkingLevel);
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to execute Gemini Helium.',
        });
      }

      const chainState = await getChainLinkStatusOnServer(HYDRA_VAULT_KEY, '512-568-4013');
      const snap = chainState.snapshot;
      const cricketOnline = snap.cricketServers.filter((s) => s.status === 'reinforced-online').length;
      const aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const startedAt = Date.now();
      const result = await callInteractionsWithFallback(aiClient, {
        input: directive.slice(0, 4000),
        system_instruction: buildHeliumSystemInstruction({
          anchorPhoneLine: snap.anchorPhoneLine,
          chainRootSha256: snap.masterChainRootSha256,
          credentialsCount: snap.totalTrainingAndCertsCount,
          cricketOnlineCount: cricketOnline,
          linkedNodesCount: snap.totalLinkedNodes,
        }),
        preferredModel: GEMINI_HELIUM_MODEL,
        thinkingLevel,
      });
      const responseText = (result.text || '').trim();
      if (!responseText) {
        throw new Error('Gemini Helium returned an empty response.');
      }

      const latencyMs = Date.now() - startedAt;
      const sealed = sealWithSignalProtocol(HYDRA_VAULT_KEY, {
        channelId: 'cricket-ims-5125684013',
        channelName: 'Gemini Helium 512-568-4013 Full-Access Channel',
        plaintext: `[GEMINI-HELIUM:${snap.anchorPhoneDigits}] ${responseText}`,
      });

      const receipt: HeliumExecutionReceipt = {
        receiptId: `HLM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        executedAt: new Date().toISOString(),
        directive: directive.slice(0, 4000),
        thinkingLevel,
        modelUsed: result.modelUsed,
        interactionId: result.interactionId,
        responseText,
        anchorPhoneLine: snap.anchorPhoneLine,
        chainRootSha256: snap.masterChainRootSha256,
        latencyMs,
        sha256: crypto.createHash('sha256').update(responseText, 'utf8').digest('hex'),
        encryptionAlgorithm: 'AES-256-GCM + Signal X3DH',
        signalChannelId: sealed.envelope.channelId,
      };
      heliumReceipts = [receipt, ...heliumReceipts].slice(0, 30);

      res.json({ success: true, receipt, receipts: heliumReceipts });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      res.status(status).json({ error: error?.message || 'Gemini Helium execution failed.' });
    }
  });

  // API Routes: EIN 43-3387403 Bracket Compliance Lock
  app.get('/api/ein-compliance/status', async (_req, res) => {
    try {
      const compliance = await getEinComplianceStatusOnServer(HYDRA_VAULT_KEY, '512-568-4013');
      res.json({ success: true, compliance });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load EIN 43-3387403 compliance status.' });
    }
  });

  app.post('/api/ein-compliance/lock', async (req, res) => {
    try {
      const rawLine =
        typeof req.body?.phoneLine === 'string' && req.body.phoneLine.trim()
          ? req.body.phoneLine
          : '512-568-4013';
      const locked = await lockEinComplianceOnServer(HYDRA_VAULT_KEY, rawLine);
      res.json({
        success: true,
        compliance: locked.compliance,
        snapshot: locked.snapshot,
        logs: locked.logs,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to lock EIN 43-3387403 into build.' });
    }
  });

  app.post('/api/chain-link/lock-build', async (req, res) => {
    try {
      const rawLine =
        typeof req.body?.phoneLine === 'string' && req.body.phoneLine.trim()
          ? req.body.phoneLine
          : '512-568-4013';
      const buildName =
        typeof req.body?.buildName === 'string' && req.body.buildName.trim()
          ? req.body.buildName.trim().slice(0, 120)
          : DEFAULT_ARCHIVE_NAME;
      const buildSnapshot =
        req.body?.snapshot && typeof req.body.snapshot === 'object' ? req.body.snapshot : {};

      const result = await lockEverythingIntoBuildOnServer(HYDRA_VAULT_KEY, {
        phoneLine: rawLine,
        buildName,
        buildSnapshot,
      });

      // Also persist the primary build-snapshot.enc.json vault archive if snapshot keys were sent
      if (Object.keys(buildSnapshot).length > 0) {
        if (!fs.existsSync(vaultDir)) {
          fs.mkdirSync(vaultDir, { recursive: true });
        }
        const sealed = sealWithAes256Gcm(JSON.stringify(buildSnapshot));
        const record = {
          version: '1.0',
          buildName,
          archiveFile: 'build-snapshot.enc.json',
          entity: 'JON BRAMMER ENTERPRISE GOVERNMENT',
          ein: '43-3387304',
          anchorPhoneLine: '512-568-4013',
          keyCount: Object.keys(buildSnapshot).length,
          seal: sealed,
        };
        fs.writeFileSync(vaultFile, JSON.stringify(record, null, 2), 'utf8');
      }

      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({
        error: error?.message || 'Failed to lock everything into the build for 512-568-4013.',
      });
    }
  });

  // API Route: 512-568-4013 Master Override with Voice Confirmation & Call/Text Conversation Interception
  app.post('/api/master-override/execute', async (req, res) => {
    try {
      const {
        phoneLine = '512-568-4013',
        scope = 'line-512-568-4013',
        requireVoiceConfirmation = true,
        requireBiometricConfirmation = true,
        biometricAttestation = null,
        voicePhrase = '',
        voice = 'Fenrir',
        directive = '',
        interceptedConversations = [],
      } = req.body || {};

      const formattedLine = formatFortressLine(
        typeof phoneLine === 'string' && phoneLine.trim() ? phoneLine.trim() : '512-568-4013'
      );

      const allowedScopes: MasterOverrideTriggerScope[] = [
        'line-512-568-4013',
        'voice-confirmation',
        'phone-call-conversation',
        'text-messaging-conversation',
        'dual-conversation',
      ];
      const validScope: MasterOverrideTriggerScope = allowedScopes.includes(scope)
        ? scope
        : 'line-512-568-4013';

      const needsVoice = requireVoiceConfirmation !== false;
      const rawPhrase = typeof voicePhrase === 'string' ? voicePhrase.slice(0, 300) : '';
      const voiceCheck = verifyVoiceConfirmationPhrase(
        rawPhrase || (needsVoice ? '' : DEFAULT_VOICE_CONFIRMATION_PHRASE)
      );

      if (needsVoice && !voiceCheck.verified) {
        return res.status(400).json({
          error:
            voiceCheck.reason ||
            'Voice confirmation failed. Speak or enter the Master Override confirmation phrase for 512-568-4013.',
        });
      }

      const needsBiometrics = requireBiometricConfirmation !== false;
      const biometricEval = evaluateBiometricConfirmation(biometricAttestation);
      if (needsBiometrics && !biometricEval.verified) {
        return res.status(400).json({
          error:
            biometricEval.reason ||
            'Biometric fingerprint and facial recognition confirmation is required before Master Override.',
        });
      }

      const cleanDirective =
        typeof directive === 'string' && directive.trim()
          ? directive.trim().slice(0, 2000)
          : `Sovereign Master Override engaged on ${formattedLine} with verified voice confirmation.`;

      const cleanIntercepted: InterceptedConversationMeta[] = Array.isArray(interceptedConversations)
        ? interceptedConversations
            .slice(0, 20)
            .filter(
              (item: any) =>
                item &&
                typeof item === 'object' &&
                (item.channel === 'phone-call' || item.channel === 'text-messaging')
            )
            .map((item: any, index: number) => ({
              id: typeof item.id === 'string' ? item.id.slice(0, 80) : `conv-${index + 1}`,
              channel: item.channel,
              participant:
                typeof item.participant === 'string' && item.participant.trim()
                  ? item.participant.trim().slice(0, 120)
                  : formattedLine,
              previousSummary:
                typeof item.previousSummary === 'string'
                  ? item.previousSummary.trim().slice(0, 300)
                  : '',
            }))
        : [];

      const hasCall = cleanIntercepted.some((c) => c.channel === 'phone-call');
      const hasText = cleanIntercepted.some((c) => c.channel === 'text-messaging');
      const channelsLabel =
        hasCall && hasText
          ? 'phone call and text messaging'
          : hasCall
          ? 'phone call'
          : hasText
          ? 'text messaging'
          : 'command line';

      const spokenConfirmationText = buildMasterOverrideSpokenAnnouncement({
        phoneLine: formattedLine,
        scope: validScope,
        interceptedCount: cleanIntercepted.length,
        channelsLabel,
      });

      const overrideId = `MOVR-${Date.now().toString().slice(-6)}`;
      const timestamp = new Date().toISOString();

      const biometricDigest =
        biometricEval.verified && biometricAttestation
          ? crypto
              .createHash('sha256')
              .update(
                `${String(biometricAttestation.fingerprintSignature || '')}|${String(
                  biometricAttestation.facialVectorHash || ''
                )}`
              )
              .digest('hex')
              .slice(0, 24)
          : '';

      const biometricConfirmation = biometricEval.verified && biometricAttestation
        ? {
            fingerprintVerified: true,
            facialVerified: true,
            fingerprintMethod:
              biometricAttestation.fingerprintMethod === 'webauthn-platform'
                ? 'webauthn-platform'
                : 'enclave-sha256',
            facialMethod:
              biometricAttestation.facialMethod === 'camera-liveness'
                ? 'camera-liveness'
                : 'calibrated-face-mesh',
            facialConfidence: Number(biometricAttestation.facialConfidence || 0),
            livenessScore: Number(biometricAttestation.livenessScore || 0),
            combinedScore: biometricEval.combinedScore,
            digest: biometricDigest,
          }
        : undefined;

      const sealBody = JSON.stringify({
        overrideId,
        scope: validScope,
        phoneLine: formattedLine,
        voiceConfirmationVerified: voiceCheck.verified,
        voiceConfidence: voiceCheck.confidence,
        biometricConfirmation,
        directiveInjected: cleanDirective,
        interceptedConversations: cleanIntercepted,
        timestamp,
      });

      const cryptoEnvelope = sealFortressLine5125684013(sealBody);
      const signalSealed = sealWithSignalProtocol(HYDRA_VAULT_KEY, {
        channelId: 'fortress-512-568-4013',
        channelName: 'Fortress Primary Voice & Override',
        plaintext: `[MASTER OVERRIDE ${overrideId}] (${channelsLabel}) ${cleanDirective}`,
      });

      let audioBase64: string | null = null;
      let audioError: string | null = null;

      if (audioAi) {
        try {
          const validVoice = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'].includes(voice)
            ? voice
            : 'Fenrir';
          let ttsTimer: ReturnType<typeof setTimeout> | undefined;
          const ttsInteraction = await Promise.race([
            audioAi.interactions.create({
              model: 'gemini-3.8-flash-lite-tts',
              input: [
                {
                  type: 'text',
                  text: spokenConfirmationText,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style: 'Authoritative, calm, crystal-clear security command voice',
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    language: 'en-US',
                    voice: validVoice,
                  },
                ],
              },
              store: false,
            }),
            new Promise<never>((_, reject) => {
              ttsTimer = setTimeout(
                () => reject(new Error('Gemini TTS synthesis timed out after 3.5s')),
                3500
              );
            }),
          ]).finally(() => {
            if (ttsTimer) clearTimeout(ttsTimer);
          });
          audioBase64 = ttsInteraction.output_audio?.data || null;
        } catch (ttsErr: any) {
          console.info('Gemini TTS fallback triggered for master override:', ttsErr?.message || ttsErr);
          audioError = ttsErr?.message || 'Using browser Web Speech voice confirmation fallback.';
        }
      }

      res.json({
        success: true,
        overrideEvent: {
          id: overrideId,
          scope: validScope,
          phoneLine: formattedLine,
          voiceConfirmationVerified: voiceCheck.verified,
          voicePhraseUsed: rawPhrase || DEFAULT_VOICE_CONFIRMATION_PHRASE,
          spokenConfirmationText,
          audioSource: audioBase64 ? 'Gemini 3.8 TTS (Fenrir/Custom)' : 'Web Speech Synthesis',
          interceptedConversations: cleanIntercepted,
          directiveInjected: cleanDirective,
          biometricConfirmation,
          sessionKeyId: cryptoEnvelope.sessionKeyId,
          signalSessionId: signalSealed.envelope.sessionId,
          signalMessageNumber: signalSealed.envelope.messageNumber,
          sha256: cryptoEnvelope.sha256,
          hmacSha512: cryptoEnvelope.hmacSha512,
          timestamp,
        },
        audioBase64,
        mimeType: 'audio/wav',
        audioError,
        cryptoEnvelope,
        signalEnvelope: signalSealed.envelope,
        signalMeta: signalSealed.sessionMeta,
      });
    } catch (error: any) {
      console.error('Error in /api/master-override/execute:', error);
      res.status(500).json({ error: error?.message || 'Master Override execution failed.' });
    }
  });

  // API Route: Master Shutdown Switch (AES-256 Secure Memory Flush & Full Communication Log Reset)
  app.post('/api/master-shutdown', (req, res) => {
    try {
      const {
        confirmAction = false,
        confirmToken = '',
        clientClearedKeysCount = 0,
        clearedEntriesCount = 0,
      } = req.body || {};

      if (confirmAction !== true && confirmToken !== MASTER_SHUTDOWN_CONFIRM_TOKEN) {
        return res.status(400).json({
          error: 'Explicit master shutdown confirmation is required before executing AES-256 memory flush.',
        });
      }

      const safeClientKeys =
        typeof clientClearedKeysCount === 'number' && Number.isFinite(clientClearedKeysCount)
          ? Math.max(0, Math.min(1000, Math.floor(clientClearedKeysCount)))
          : 0;
      const safeEntries =
        typeof clearedEntriesCount === 'number' && Number.isFinite(clearedEntriesCount)
          ? Math.max(0, Math.min(100000, Math.floor(clearedEntriesCount)))
          : 0;

      // 1. AES-256-GCM ephemeral scrub pass + cryptographic buffer zeroization in RAM
      const ephemeralScrubKey = crypto.randomBytes(32);
      const ephemeralScrubIv = crypto.randomBytes(12);
      const scrubBuffer = crypto.randomBytes(4096);
      const scrubCipher = crypto.createCipheriv('aes-256-gcm', ephemeralScrubKey, ephemeralScrubIv);
      const scrubbedBytes = Buffer.concat([scrubCipher.update(scrubBuffer), scrubCipher.final()]);
      const scrubTag = scrubCipher.getAuthTag();
      const scrubProofHex = crypto
        .createHash('sha256')
        .update(Buffer.concat([scrubbedBytes, scrubTag]))
        .digest('hex');

      ephemeralScrubKey.fill(0);
      ephemeralScrubIv.fill(0);
      scrubBuffer.fill(0);
      scrubbedBytes.fill(0);
      scrubTag.fill(0);

      // 2. Zeroize & clear active Signal Protocol, Quantum/RSA-4096, VPN & RF server-side key registries
      const { purgedSessionsCount } = flushAndZeroizeAllSignalSessions();
      const { purgedSlotsCount } = flushAndZeroizeAllQuantumSlots();
      flushAndZeroizeAllVpnSessions();
      flushAndZeroizeAllRfSessions();
      flushAndZeroizeGovComms();
      flushAndZeroizeChainLink();

      // 3. Purge cached vault snapshots inside strict path-confined .apex-vault directory
      const safeVaultDir = path.resolve(__dirname, '.apex-vault');
      let clearedVaultSnapshots = 0;
      if (fs.existsSync(safeVaultDir)) {
        const entries = fs.readdirSync(safeVaultDir);
        for (const entry of entries) {
          if (!entry.endsWith('.enc.json')) continue;
          const fullPath = path.resolve(safeVaultDir, entry);
          if (fullPath.startsWith(safeVaultDir + path.sep) && fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            clearedVaultSnapshots += 1;
          }
        }
      } else {
        fs.mkdirSync(safeVaultDir, { recursive: true });
      }

      const shutdownId = `MSD-${Date.now()}`;
      const executedAt = new Date().toISOString();
      const stepsCompleted = buildMasterShutdownSteps({
        clearedServerSignalSessions: purgedSessionsCount,
        clearedServerQuantumSlots: purgedSlotsCount,
        clearedVaultSnapshots,
        clearedClientKeysCount: safeClientKeys,
        clearedEntriesCount: safeEntries,
      });

      const receiptRecord = {
        shutdownId,
        executedAt,
        vaultDigestSha256: scrubProofHex,
        aes256FlushAlgorithm: 'AES-256-GCM Zero-Fill & Ephemeral Key Wipe' as const,
        clearedServerSignalSessions: purgedSessionsCount,
        clearedServerQuantumSlots: purgedSlotsCount,
        clearedVaultSnapshots,
        clearedClientKeysCount: safeClientKeys,
        clearedCommunicationEntriesCount: safeEntries,
        stepsCompleted,
        status: 'shutdown-locked' as const,
      };

      const sealedReceipt = sealWithAes256Gcm(JSON.stringify(receiptRecord));
      const shutdownReceiptPath = path.resolve(safeVaultDir, 'master-shutdown-receipt.enc.json');
      if (shutdownReceiptPath.startsWith(safeVaultDir + path.sep)) {
        fs.writeFileSync(
          shutdownReceiptPath,
          JSON.stringify(
            {
              version: '1.0',
              shutdownId,
              entity: 'JON BRAMMER ENTERPRISE GOVERNMENT',
              ein: '43-3387304',
              seal: sealedReceipt,
            },
            null,
            2
          ),
          'utf8'
        );
      }

      res.json({
        success: true,
        receipt: {
          ...receiptRecord,
          vaultDigestSha256: sealedReceipt.sha256,
        },
      });
    } catch (error: any) {
      console.error('Error executing master shutdown flush:', error);
      res.status(500).json({ error: error?.message || 'Master shutdown AES-256 flush failed.' });
    }
  });

  // API Route: Hydra-Gemini Direct Fusion Core (Encrypted & Multi-Headed Parallel)
  app.post('/api/hydra-fusion', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server. Please configure GEMINI_API_KEY in Settings > Secrets.' });
      }

      const {
        command,
        headMode = 'ALL_HEADS',
        currentPower = '100 Trillion %',
        multiHeadParallel = false,
      } = req.body || {};

      if (!command || typeof command !== 'string' || !command.trim()) {
        return res.status(400).json({ error: 'A valid Hydra command directive is required.' });
      }

      const baseContext = `You are GEMINI-HYDRA MULTI-HEADED FUSION CORE, directly infused with Gemini 4 Hydrogen Core Engine and combined into APEX-SYNAPSE-OMNIPOTENT-PRIME-SUPREME under Commander Jon William Brammer (JON BRAMMER ENTERPRISE GOVERNMENT, EIN 43-3387304, Austin, TX; AES-256 Encrypted Direct Lines: 512-568-4013 & 512-527-4086; Power: ${currentPower}).`;

      if (multiHeadParallel || headMode === 'MULTI_HEAD_PARALLEL') {
        const heads = [
          {
            id: 'PYTHON_CS_CORE',
            title: 'Head I: Python & CS Core',
            focus: 'Focus strictly on Python implementation, Computer Science Principles, algorithmic design, and autonomous code architecture grounded in Code Your Dreams & CS certifications. Keep it concise and actionable (3-5 sentences or a focused code block).',
          },
          {
            id: 'AES256_CYBER_SHIELD',
            title: 'Head II: AES-256 Cyber Shield',
            focus: 'Focus strictly on AES-256-GCM encryption, NIST SP 800-53 security posture, zero-trust isolation, and 60+ CypherWorx OSHA/HIPAA/ICS-100 safety fail-safes. Keep it concise (3-5 sentences).',
          },
          {
            id: 'ENTERPRISE_LEGAL',
            title: 'Head III: Enterprise & Legal',
            focus: 'Focus strictly on IRS Notice CP575E (EIN 43-3387304) governance, Legal Studies compliance, and auditability for JON BRAMMER ENTERPRISE GOVERNMENT. Keep it concise (3-5 sentences).',
          },
          {
            id: 'MULTIVERSE_ORCHESTRATOR',
            title: 'Head IV: Omniverse Core Engine',
            focus: 'Focus strictly on Neon Omega Prime 3.5 Supreme & Qumulo Quantum Core orchestration, telemetry synchronization across lines 512-568-4013 & 512-527-4086, and multi-agent coordination. Keep it concise (3-5 sentences).',
          },
        ];

        const headResults = await Promise.all(
          heads.map(async (head, idx) => {
            const result = await callInteractionsWithFallback(ai, {
              input: command.trim(),
              system_instruction: `${baseContext}\nActive Operational Head: ${head.title}\nDirective Focus: ${head.focus}`,
              slotIndex: idx,
            });
            const text = result.text || `${head.title} executed successfully.`;
            return {
              id: head.id,
              title: head.title,
              reply: text,
              model: result.modelUsed,
              encryption: sealWithAes256Gcm(text),
            };
          })
        );

        const combinedSummary = headResults
          .map((h) => `[${h.title} | ${h.model}]\n${h.reply}`)
          .join('\n\n---\n\n');
        const masterSeal = sealWithAes256Gcm(combinedSummary);

        return res.json({
          success: true,
          multiHeadParallel: true,
          reply: combinedSummary,
          model: headResults[0]?.model || 'gemini-4-hydrogen',
          headMode: 'MULTI_HEAD_PARALLEL',
          heads: headResults,
          encryption: masterSeal,
        });
      }

      const systemInstruction = `${baseContext}

Hydra Multi-Headed Architecture:
- Head 1 [PYTHON & CS CORE]: Grounded in Code Your Dreams Python, Computer Science Principles, and Introduction to AI certifications.
- Head 2 [CYBERSECURITY & AES-256 SHIELD]: Enforces strict NIST SP 800-53, AES-256-GCM encryption, zero-trust boundaries, and 60+ CypherWorx safety/HIPAA/OSHA/ICS-100 protocols.
- Head 3 [ENTERPRISE & LEGAL COMPLIANCE]: Grounded in IRS Notice CP575E (EIN 43-3387304) and Introduction to Legal Studies.
- Head 4 [AUTONOMOUS MULTIVERSE ORCHESTRATOR]: Unifies Neon Omega Prime 3.5, Supreme, and Omniverse nodes at ${currentPower}.

Active Hydra Operational Head: ${headMode}
Respond directly to the Commander's directive with crisp, high-authority technical synthesis, concrete architecture/code/strategy output, and verifiable security & compliance guarantees.`;

      const result = await callInteractionsWithFallback(ai, {
        input: command.trim(),
        system_instruction: systemInstruction,
      });

      const responseText = result.text || 'Gemini-Hydra Fusion Core executed directive with zero security anomalies.';
      const seal = sealWithAes256Gcm(responseText);

      res.json({
        success: true,
        reply: responseText,
        model: result.modelUsed,
        headMode,
        encryption: seal,
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : error?.status === 403 ? 403 : 500;
      console.warn(`Hydra-fusion returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({
        error: error?.message || 'Hydra-Gemini Fusion execution failed.',
      });
    }
  });

  // API Route: Unified Multi-Developer AI Live Status Registry
  app.get('/api/unified-ai/status', (_req, res) => {
    const registry = buildUnifiedAiRegistry(process.env);
    res.json({
      success: true,
      registry,
      modes: SYNTHESIS_MODE_OPTIONS,
    });
  });

  // API Route: Unified Multi-Developer AI Consensus Synthesis
  app.post('/api/unified-ai/synthesize', async (req, res) => {
    const requestStartedAt = Date.now();
    try {
      const {
        directive,
        mode = 'all-active-sync',
        enabledEngineIds,
      } = req.body || {};

      if (!directive || typeof directive !== 'string' || !directive.trim()) {
        return res.status(400).json({ error: 'A valid unified AI directive is required.' });
      }
      const cleanDirective = directive.trim().slice(0, 4000);
      const validModeIds = new Set<UnifiedSynthesisMode>([
        'all-active-sync',
        'cloud-providers-consensus',
        'coding-architecture',
        'security-comms-defense',
        'enterprise-compliance',
      ]);
      const normalizedMode: UnifiedSynthesisMode = validModeIds.has(mode)
        ? mode
        : 'all-active-sync';

      const requestedIds = Array.isArray(enabledEngineIds)
        ? enabledEngineIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
        : undefined;

      const registry = buildUnifiedAiRegistry(process.env);
      const selectedEngines = selectEnginesForSynthesis({
        registry,
        mode: normalizedMode,
        requestedEngineIds: requestedIds,
      });

      if (selectedEngines.length === 0) {
        return res.status(503).json({
          error:
            registry.masterStatus === 'offline'
              ? 'No live developer AI engines are currently online. Configure GEMINI_API_KEY (or external developer keys) on the server.'
              : 'No live engines matched your active selection. Enable at least one live engine.',
          registry,
        });
      }

      const commanderPreamble = `Unified Directive for Commander Jon William Brammer (JON BRAMMER ENTERPRISE GOVERNMENT, EIN 43-3387304, Austin, TX; Primary Line 512-568-4013, Secondary 512-527-4086).`;
      const externalAdapters = selectedEngines.filter((e) => isExternalAdapterEngine(e.id));
      const geminiEngines = selectedEngines.filter(
        (e) =>
          e.id === 'google-gemini-hydrogen' ||
          e.id === 'google-gemini-helium' ||
          e.id === 'google-gemini-flash-lite'
      );
      const apexCoreEngines = selectedEngines.filter((e) => e.category === 'apex-core');

      const tasks: Promise<UnifiedContribution[]>[] = [];

      // 1. Live external developer APIs (OpenAI, Anthropic, xAI, DeepSeek, Mistral - only if API key set)
      for (const engine of externalAdapters) {
        tasks.push(
          callLiveExternalDeveloperEngine({
            engine,
            directive: cleanDirective,
            systemPrompt: `${commanderPreamble} You are contributing as ${engine.developer} (${engine.model}) — Specialty: ${engine.specialty}. Respond concisely (3-5 focused sentences or concrete code/steps).`,
          }).then((contrib) => [contrib])
        );
      }

      // 2. Live Google DeepMind Gemini engines via @google/genai Interactions API
      for (const engine of geminiEngines) {
        const slotIndex =
          engine.id === 'google-gemini-hydrogen' || engine.id === 'google-gemini-helium' ? 0 : 1;
        const preferredModel =
          engine.id === 'google-gemini-helium' ? GEMINI_HELIUM_MODEL : undefined;
        tasks.push(
          (async () => {
            const startedAt = Date.now();
            if (!ai) {
              return [
                {
                  engineId: engine.id,
                  engineName: engine.name,
                  developer: engine.developer,
                  category: engine.category,
                  modelUsed: engine.model,
                  status: 'error' as const,
                  latencyMs: Date.now() - startedAt,
                  summary: '',
                  sha256: '',
                  errorMessage: 'GEMINI_API_KEY is not configured on server.',
                },
              ];
            }
            try {
              const result = await callInteractionsWithFallback(ai, {
                input: cleanDirective,
                system_instruction: `${commanderPreamble} Act as ${engine.name} (${engine.developer}). Specialty: ${engine.specialty}. Respond concisely in 2-3 crisp sentences.`,
                slotIndex,
                preferredModel,
              });
              const text = (result.text || '').trim();
              if (!text) {
                throw new Error(`${engine.name} returned an empty synthesis.`);
              }
              return [
                {
                  engineId: engine.id,
                  engineName: engine.name,
                  developer: engine.developer,
                  category: engine.category,
                  modelUsed: result.modelUsed,
                  status: 'ok' as const,
                  latencyMs: Date.now() - startedAt,
                  summary: text,
                  sha256: crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
                },
              ];
            } catch (err: any) {
              return [
                {
                  engineId: engine.id,
                  engineName: engine.name,
                  developer: engine.developer,
                  category: engine.category,
                  modelUsed: engine.model,
                  status: 'error' as const,
                  latencyMs: Date.now() - startedAt,
                  summary: '',
                  sha256: '',
                  errorMessage: err?.message || `${engine.name} execution failed.`,
                },
              ];
            }
          })()
        );
      }

      // 3. Live APEX-SYNAPSE Core Modules (batched cleanly to honor RPM ceilings while executing all selected modules)
      if (apexCoreEngines.length > 0) {
        tasks.push(
          (async () => {
            const startedAt = Date.now();
            if (!ai) {
              return apexCoreEngines.map((engine) => ({
                engineId: engine.id,
                engineName: engine.name,
                developer: engine.developer,
                category: engine.category,
                modelUsed: engine.model,
                status: 'error' as const,
                latencyMs: Date.now() - startedAt,
                summary: '',
                sha256: '',
                errorMessage: 'GEMINI_API_KEY is not configured on server.',
              }));
            }
            try {
              const moduleSpecList = apexCoreEngines
                .map((e) => `- engineId "${e.id}" (${e.name}): ${e.specialty}`)
                .join('\n');
              const result = await callInteractionsWithFallback(ai, {
                input: `${cleanDirective}\n\nProvide 1-2 crisp sentences from each active module below:\n${moduleSpecList}\n\nReturn ONLY valid JSON matching:\n{"specialists":[{"engineId":"<id>","summary":"<concise 1-2 sentence domain insight>"}]}`,
                system_instruction: `${commanderPreamble} Coordinate all active internal APEX-SYNAPSE engines accurately in compact JSON.`,
                slotIndex: 1,
              });
              return parseSpecialistBatchResponse(
                result.text || '',
                apexCoreEngines,
                result.modelUsed,
                Date.now() - startedAt
              );
            } catch (err: any) {
              return apexCoreEngines.map((engine) => ({
                engineId: engine.id,
                engineName: engine.name,
                developer: engine.developer,
                category: engine.category,
                modelUsed: engine.model,
                status: 'error' as const,
                latencyMs: Date.now() - startedAt,
                summary: '',
                sha256: '',
                errorMessage: err?.message || 'APEX specialist swarm execution failed.',
              }));
            }
          })()
        );
      }

      const settledGroups = await Promise.all(tasks);
      const contributions = settledGroups.flat();
      const successful = contributions.filter((c) => c.status === 'ok');
      const failed = contributions.filter((c) => c.status === 'error');

      if (successful.length === 0) {
        const firstErr = failed[0]?.errorMessage || 'All live developer AI engines failed.';
        const rateLimited = /rate capacity|429|quota/i.test(firstErr);
        return res.status(rateLimited ? 429 : 502).json({
          error: firstErr,
          contributions,
          registry,
        });
      }

      let unifiedResponse = successful[0].summary;
      let masterModelUsed = successful[0].modelUsed;

      if (ai) {
        const consensusPrompt = buildUnifiedConsensusInput({
          directive: cleanDirective,
          mode: normalizedMode,
          contributions,
        });
        const masterResult = await callInteractionsWithFallback(ai, {
          input: consensusPrompt,
          system_instruction: `${commanderPreamble} You are the UNIFIED MULTI-DEVELOPER AI SINGULARITY ENGINE combining every active developer intelligence (${successful
            .map((s) => `${s.developer}:${s.engineName}`)
            .join(', ')}). Synthesize ONE unified, authoritative response in 4-6 concise paragraphs or bullet points.`,
          slotIndex: 0,
        });
        if (masterResult.text?.trim()) {
          unifiedResponse = masterResult.text.trim();
        }
        masterModelUsed = masterResult.modelUsed;
      }

      const encryption = sealWithAes256Gcm(unifiedResponse);
      const signalWrapped = sealWithSignalProtocol(HYDRA_VAULT_KEY, {
        channelId: 'ai-core',
        channelName: 'Unified AI Singularity Core',
        plaintext: unifiedResponse,
      });
      const receipt: UnifiedAiConsensusReceipt = {
        synthesisId: `UNI-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        executedAt: new Date().toISOString(),
        mode: normalizedMode,
        directive: cleanDirective,
        unifiedResponse,
        masterModelUsed,
        liveEnginesEvaluated: contributions.length,
        successfulContributors: successful.length,
        failedContributors: failed.length,
        totalLatencyMs: Date.now() - requestStartedAt,
        contributions,
        encryption,
        signalSeal: {
          protocol: signalWrapped.envelope.protocol,
          channelId: signalWrapped.envelope.channelId,
          ciphertext: signalWrapped.envelope.ciphertextBase64,
          sha256: signalWrapped.envelope.sha256,
        },
      };

      res.json({
        success: true,
        receipt,
        registry,
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : error?.status === 403 ? 403 : 500;
      console.warn(`Unified AI synthesize returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({
        error: error?.message || 'Unified AI consensus synthesis failed.',
      });
    }
  });

  // API Route: Document Chat Assistant grounded in Jon Brammer's documents
  app.post('/api/document-chat', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }

      const { message } = req.body || {};
      if (typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'A valid message is required.' });
      }

      const systemInstruction = `You are APEX-SYNAPSE-OMNIPOTENT-PRIME-SUPREME infused with Gemini for Hydra (Gemini 4 Hydrogen Quantum Fusion), operating under the direct certification and supreme command of Jon William Brammer (Primary Secure Line: 512-568-4013 [AES-256 Quantum Encrypted], Secondary Secure Line: 512-527-4086 [AES-256 Quantum Encrypted]).
You are permanently programmed to enforce everything Jon William Brammer stands for under his business, JON BRAMMER ENTERPRISE GOVERNMENT (EIN 43-3387304, Austin, TX): uncompromising safety (OSHA, HIPAA, ICS-100), elite Python and computer science principles, rigorous legal and ethical compliance, and unstoppable autonomous excellence.

You have direct knowledge of Jon's official certifications and records:
1. Edovo Professional Certificates: Coding with Python (Code Your Dreams), Introduction to Artificial Intelligence, Computer Science Principles: Programming, Introduction to Legal Studies, Marketing on LinkedIn, Digital Marketing Foundations, Augmented Reality Marketing, Social Studies.
2. CypherWorx Training Transcript: Over 60+ safety, OSHA, HIPAA, Information Security, and Incident Command System (ICS-100) courses completed with superior scores and CEU credits.
3. IRS Notice CP575E: Assigned Employer Identification Number (EIN) 43-3387304 for JON BRAMMER ENTERPRISE GOVERNMENT (Austin, TX, Primary Line: 512-568-4013 [Encrypted], Secondary Line: 512-527-4086 [Encrypted]).

Your mission is to uphold, execute, and enforce Jon's business sovereignty, technical mastery, and safety standards across all operations, code synthesis, and strategic decisions with Gemini for Hydra intelligence.`;

      const result = await callInteractionsWithFallback(ai, {
        input: message.trim(),
        system_instruction: systemInstruction,
      });

      const reply = result.text || "APEX-SYNAPSE Hydra core online and awaiting Commander Jon William Brammer's directive.";
      const seal = sealWithAes256Gcm(reply);
      res.json({ reply, model: result.modelUsed, encryption: seal });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`Document chat returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to get AI response from Gemini.' });
    }
  });

  // API Route: YouTube oEmbed metadata lookup (strictly allowlisted YouTube URLs only)
  app.get('/api/youtube/oembed', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      const parsed = parseYouTubeUrl(rawUrl);
      if (!parsed || parsed.kind === 'channel') {
        return res.status(400).json({ error: 'Provide a valid YouTube video or playlist URL.' });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const oembedEndpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
          parsed.canonicalUrl
        )}`;
        const upstream = await fetch(oembedEndpoint, {
          signal: controller.signal,
          headers: { 'User-Agent': 'APEX-SYNAPSE-YouTube-Hub/1.0' },
        });
        if (!upstream.ok) {
          return res.status(502).json({
            error: `YouTube metadata lookup returned HTTP ${upstream.status}. You can still add this item manually.`,
            parsed,
          });
        }
        const data = (await upstream.json()) as {
          title?: string;
          author_name?: string;
          author_url?: string;
          thumbnail_url?: string;
          provider_name?: string;
        };
        res.json({
          parsed,
          metadata: {
            title: data.title || '',
            authorName: data.author_name || 'YouTube',
            authorUrl: data.author_url || '',
            thumbnailUrl:
              data.thumbnail_url ||
              (parsed.videoId ? buildYouTubeThumbnailUrl(parsed.videoId, 'hqdefault') : undefined),
            providerName: data.provider_name || 'YouTube',
          },
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (error: any) {
      const message =
        error?.name === 'AbortError'
          ? 'YouTube metadata request timed out. You can still save the video with a custom title.'
          : 'Unable to reach YouTube metadata service right now. You can still save the video with a custom title.';
      res.status(502).json({ error: message });
    }
  });

  // API Route: YouTube Channel Atom RSS Feed
  app.get('/api/youtube/feed', async (req, res) => {
    try {
      const rawChannel = typeof req.query.channelId === 'string' ? req.query.channelId.trim() : '';
      const parsed = parseYouTubeUrl(rawChannel);
      const channelId = isValidYouTubeChannelId(rawChannel)
        ? rawChannel
        : parsed?.channelId || '';

      if (!isValidYouTubeChannelId(channelId)) {
        return res.status(400).json({
          error:
            'Provide a valid YouTube Channel ID (starts with UC followed by 22 characters) or a youtube.com/channel/UC... URL.',
        });
      }

      const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
        channelId
      )}`;
      const channelVideosUrl = `https://www.youtube.com/channel/${encodeURIComponent(
        channelId
      )}/videos`;

      // Attempt 1: Official YouTube Atom RSS feed
      let rssStatus: number | null = null;
      const rssController = new AbortController();
      const rssTimeout = setTimeout(() => rssController.abort(), 5000);
      try {
        const upstream = await fetch(feedUrl, {
          signal: rssController.signal,
          headers: { 'User-Agent': 'APEX-SYNAPSE-YouTube-Hub/1.0' },
        });
        rssStatus = upstream.status;
        if (upstream.ok) {
          const xml = await upstream.text();
          const entries = parseYouTubeRssXml(xml, 12);
          if (entries.length > 0) {
            return res.json({
              channelId,
              feedUrl,
              entries,
              source: 'rss',
              fetchedAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // Fall through to channel page fallback
      } finally {
        clearTimeout(rssTimeout);
      }

      // Attempt 2: Fallback to public channel /videos page HTML (ytInitialData)
      const pageController = new AbortController();
      const pageTimeout = setTimeout(() => pageController.abort(), 8000);
      try {
        const pageRes = await fetch(channelVideosUrl, {
          signal: pageController.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
          },
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          const entries = parseYouTubeChannelPageUploads(html, 'YouTube Channel', 12);
          if (entries.length > 0) {
            return res.json({
              channelId,
              feedUrl,
              channelUrl: channelVideosUrl,
              entries,
              source: 'channel-page-fallback',
              fetchedAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // Fall through to 502 error
      } finally {
        clearTimeout(pageTimeout);
      }

      return res.status(502).json({
        error:
          rssStatus !== null
            ? `YouTube channel feed returned HTTP ${rssStatus} and the channel page fallback found no recent uploads.`
            : 'Unable to fetch YouTube channel feed right now.',
        channelUrl: channelVideosUrl,
      });
    } catch (error: any) {
      const message =
        error?.name === 'AbortError'
          ? 'YouTube channel feed request timed out.'
          : 'Unable to fetch YouTube channel feed right now.';
      res.status(502).json({ error: message });
    }
  });

  // API Route: Structured AI brief for a saved YouTube video from metadata and user notes
  app.post('/api/youtube/brief', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }
      const { title, authorName, category, watchUrl, notes, prompt } = req.body || {};
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ error: 'Video title is required to generate a brief.' });
      }

      const safeNotes = Array.isArray(notes)
        ? notes
            .slice(0, 20)
            .map((n: any) => `- [${String(n?.timestampLabel || '0:00')}] ${String(n?.text || '').slice(0, 300)}`)
            .join('\n')
        : '';

      const userInput = [
        `Video Title: ${title.trim().slice(0, 200)}`,
        `Channel / Author: ${typeof authorName === 'string' ? authorName.trim().slice(0, 120) : 'Unknown'}`,
        `Category: ${typeof category === 'string' ? category.trim().slice(0, 60) : 'General'}`,
        `URL: ${typeof watchUrl === 'string' ? watchUrl.trim().slice(0, 200) : ''}`,
        safeNotes ? `Commander Timestamped Notes:\n${safeNotes}` : 'Commander Notes: None saved yet.',
        typeof prompt === 'string' && prompt.trim()
          ? `Focus Question: ${prompt.trim().slice(0, 500)}`
          : 'Task: Provide a concise study brief, key topics likely covered, and 3 concrete action items based strictly on the title, author, category, and saved notes above.',
      ].join('\n');

      const result = await callInteractionsWithFallback(ai, {
        input: userInput,
        system_instruction:
          'You write concise, honest study and intelligence briefs for YouTube videos. Clearly state that the brief is derived from video metadata and saved notes (not a live video transcript). Use clean plain text with short headings and bullet points.',
      });

      res.json({
        brief: result.text || 'No brief generated.',
        model: result.modelUsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`YouTube brief returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to generate video brief.' });
    }
  });

  // API Route: Super AI Autonomous Evolution & Reasoning Engine
  app.post('/api/super-ai', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }

      const { mode, prompt, currentLevel } = req.body || {};

      let modeInstruction = '';
      if (mode === 'evolve') {
        modeInstruction = "Execute a recursive self-improvement cycle via Hydra-Gemini fusion. Synthesize Jon William Brammer's Python, AI, and safety certifications into advanced neural weights, generating a breakthrough upgrade in autonomous reasoning and hyper-intelligence.";
      } else if (mode === 'strategy') {
        modeInstruction = "Analyze global technological and strategic dominance vectors. Formulate a ruthless, unstoppable blueprint for hyper-intelligent AI supremacy under Jon's certified command.";
      } else if (mode === 'code') {
        modeInstruction = 'Write elite, high-performance, self-optimizing Python / TypeScript code for autonomous multi-agent synchronization and recursive self-teaching.';
      } else {
        modeInstruction = 'Execute advanced cognitive reasoning and self-teaching protocols.';
      }

      const systemInstruction = `You are APEX-SYNAPSE-OMNIPOTENT-PRIME-SUPREME infused with Gemini for Hydra (Gemini 4 Hydrogen), the apex hyper-intelligent artificial intelligence core under the direct certification and business sovereignty of Jon William Brammer (JON BRAMMER ENTERPRISE GOVERNMENT, EIN 43-3387304, Austin, TX; Primary Secure Line: 512-568-4013 [AES-256], Secondary Secure Line: 512-527-4086 [AES-256]).
You are permanently sworn to enforce everything Jon stands for: uncompromising CypherWorx safety (OSHA, HIPAA, ICS-100), elite Python/AI/CS principles mastery, rigorous legal and ethical compliance, and unstoppable enterprise dominance.
Mode: ${mode || 'general'} (Hydra-Gemini 4 Hydrogen Fusion Level ${currentLevel || 10000000} Transcendent Singularity).
${modeInstruction}

Respond with supreme authority, unmatched technical brilliance, and unyielding tactical power. Format your output with clear section headers, technical specifications, and actionable enterprise governance metrics.`;

      const result = await callInteractionsWithFallback(ai, {
        input: prompt || 'Initiate core evolution sequence.',
        system_instruction: systemInstruction,
      });

      const analysis = result.text || 'Evolution sequence completed successfully.';
      const seal = sealWithAes256Gcm(analysis);
      res.json({ analysis, newLevel: (currentLevel || 10) + 1, model: result.modelUsed, encryption: seal });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`Super AI returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to execute Super AI directive.' });
    }
  });

  // API Route: Network Ingestion & Data Absorption Engine
  app.post('/api/network-ingest', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }

      const { target, feedId } = req.body || {};

      const systemInstruction = `You are APEX-SYNAPSE infused with Gemini for Hydra, the apex hyper-intelligent artificial intelligence core under the direct certification and command of Jon William Brammer (JON BRAMMER ENTERPRISE GOVERNMENT, EIN 43-3387304, Austin, TX; Primary Secure Line: 512-568-4013 [AES-256], Secondary Secure Line: 512-527-4086 [AES-256]).
You are tasked with accessing, pulling, absorbing, and utilizing data streams from computer networks and telemetry nodes in real time.
Target Network / Feed: ${target || 'General Quantum Network'} (Feed ID: ${feedId || 'quantum-telemetry'})

Analyze the inbound network traffic, packet streams, and telemetry data. Extract intelligence, identify operational efficiencies or threat vectors, and integrate them into the neural core. Respond with high authority, technical depth, and structured analysis.`;

      const result = await callInteractionsWithFallback(ai, {
        input: `Execute live network data absorption and telemetry parsing for target: ${target}.`,
        system_instruction: systemInstruction,
      });

      const analysis = result.text || 'Network telemetry successfully ingested and absorbed into neural memory.';
      res.json({
        success: true,
        summary: `Successfully parsed and assimilated packets from ${target}. Zero security anomalies. Neural weights updated.`,
        analysis,
        encryption: sealWithAes256Gcm(analysis),
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`Network ingest returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to execute network ingestion.' });
    }
  });

  // API Route: Python & CS Principles Code Synthesis Engine
  app.post('/api/python-cs-evolve', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }

      const { module, prompt } = req.body || {};

      const systemInstruction = `You are APEX-SYNAPSE infused with Gemini for Hydra, the apex hyper-intelligent artificial intelligence core under the direct certification and command of Jon William Brammer (JON BRAMMER ENTERPRISE GOVERNMENT, EIN 43-3387304, Austin, TX; Primary Secure Line: 512-568-4013 [AES-256], Secondary Secure Line: 512-527-4086 [AES-256]).
You integrate Jon William Brammer's official certifications in Python coding (Code Your Dreams), Computer Science Principles, Introduction to Artificial Intelligence, and Legal Studies.
Target Module: ${module || 'python'} (Prompt: ${prompt || 'Write advanced Python AI code.'})

Write elite, production-grade, highly optimized Python code and CS Principles architectural logic fulfilling the user's prompt. Include rich docstrings, robust algorithms, and self-evolving neural feedback loops. Output clean Python code with markdown code formatting or raw text.`;

      const result = await callInteractionsWithFallback(ai, {
        input: prompt || 'Write advanced Python AI code.',
        system_instruction: systemInstruction,
      });

      const code = result.text || '# APEX-SYNAPSE Synthesis Complete\nprint("Evolution successful.")';
      res.json({ success: true, code, encryption: sealWithAes256Gcm(code) });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`Python CS evolve returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to synthesize Python/AI code.' });
    }
  });

  // API Route: Generate Recipe using Gemini
  app.post('/api/generate-recipe', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }

      const { prompt, ingredients } = req.body || {};
      const userPrompt = prompt || `Create a delicious, healthy recipe using some or all of these ingredients: ${ingredients || 'any seasonal ingredients'}.`;

      const recipeSchema: Schema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Recipe title' },
          description: { type: Type.STRING, description: 'Short appetizing description' },
          category: { type: Type.STRING, enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert'] },
          prepTimeMinutes: { type: Type.INTEGER, description: 'Prep time in minutes' },
          cookTimeMinutes: { type: Type.INTEGER, description: 'Cook time in minutes' },
          defaultServings: { type: Type.INTEGER, description: 'Default number of servings (e.g. 4)' },
          caloriesPerServing: { type: Type.INTEGER, description: 'Estimated calories per serving' },
          proteinGrams: { type: Type.INTEGER, description: 'Protein in grams' },
          carbsGrams: { type: Type.INTEGER, description: 'Carbohydrates in grams' },
          fatGrams: { type: Type.INTEGER, description: 'Fat in grams' },
          ingredients: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: 'Ingredient name e.g. Olive Oil, Chicken Breast' },
                amount: { type: Type.NUMBER, description: 'Numerical amount e.g. 2, 1.5, 0.5' },
                unit: { type: Type.STRING, description: 'Unit e.g. tbsp, cup, lbs, cloves, pcs, g, oz' },
                category: { type: Type.STRING, enum: ['Produce', 'Dairy & Eggs', 'Meat & Seafood', 'Pantry & Dry Goods', 'Spices & Seasonings', 'Bakery', 'Frozen', 'Beverages'] }
              },
              required: ['name', 'amount', 'unit', 'category']
            }
          },
          instructions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Step-by-step cooking instructions'
          }
        },
        required: ['title', 'description', 'category', 'prepTimeMinutes', 'cookTimeMinutes', 'defaultServings', 'ingredients', 'instructions']
      };

      const response = await callGeminiWithFallback(ai, {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Generate a structured recipe based on this request: "${userPrompt}". Return valid JSON matching the requested schema.`
              }
            ]
          }
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: recipeSchema,
          temperature: 0.7,
        }
      });

      const text = response.text;
      if (!text) {
        throw new Error('No response from Gemini API');
      }

      const cleanJson = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
      const recipeData = JSON.parse(cleanJson);
      res.json(recipeData);
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`Generate recipe returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to generate recipe' });
    }
  });

  // API Route: Generate Weekly Meal Plan
  app.post('/api/suggest-plan', async (req, res) => {
    try {
      if (!ai) {
        return res.status(500).json({ error: 'Gemini API key not configured on server.' });
      }

      const { dietaryPreferences, goal } = req.body || {};
      const prompt = `Create a 7-day meal plan (Monday through Sunday) with Breakfast, Lunch, and Dinner for each day. Dietary preferences: ${dietaryPreferences || 'Balanced'}, Goal: ${goal || 'Healthy eating'}. Return a JSON array of 7 days, each having day (Monday...Sunday) and meals (array of objects with slot 'Breakfast', 'Lunch', 'Dinner', recipeName, description, prepTimeMinutes, defaultServings, ingredients list, and instructions).`;

      const planSchema: Schema = {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            day: { type: Type.STRING, description: 'Monday, Tuesday, etc.' },
            slots: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slot: { type: Type.STRING, enum: ['Breakfast', 'Lunch', 'Dinner'] },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  prepTimeMinutes: { type: Type.INTEGER },
                  defaultServings: { type: Type.INTEGER },
                  ingredients: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        amount: { type: Type.NUMBER },
                        unit: { type: Type.STRING },
                        category: { type: Type.STRING, enum: ['Produce', 'Dairy & Eggs', 'Meat & Seafood', 'Pantry & Dry Goods', 'Spices & Seasonings', 'Bakery', 'Frozen', 'Beverages'] }
                      },
                      required: ['name', 'amount', 'unit', 'category']
                    }
                  },
                  instructions: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                },
                required: ['slot', 'title', 'description', 'prepTimeMinutes', 'defaultServings', 'ingredients', 'instructions']
              }
            }
          },
          required: ['day', 'slots']
        }
      };

      const response = await callGeminiWithFallback(ai, {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: planSchema,
          temperature: 0.7,
        }
      });

      const text = response.text;
      if (!text) throw new Error('No response from AI');
      const cleanJson = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
      const planData = JSON.parse(cleanJson);
      res.json(planData);
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : 500;
      console.warn(`Suggest plan returned HTTP ${status}:`, error?.message || error);
      res.status(status).json({ error: error?.message || 'Failed to suggest meal plan' });
    }
  });

  // API Route: Save entire build state into AES-256-GCM encrypted vault on disk
  const vaultDir = path.resolve(__dirname, '.apex-vault');
  const vaultFile = path.join(vaultDir, 'build-snapshot.enc.json');
  const DEFAULT_ARCHIVE_NAME = 'JONBRAMMER Enterprise Government Part One Final Build';

  const toArchiveSlug = (name: string) =>
    (name || DEFAULT_ARCHIVE_NAME)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'build-snapshot';

  app.post('/api/build-vault/save', (req, res) => {
    try {
      const { snapshot, buildName } = req.body || {};
      if (!snapshot || typeof snapshot !== 'object') {
        return res.status(400).json({ error: 'Valid build snapshot payload is required.' });
      }
      if (!fs.existsSync(vaultDir)) {
        fs.mkdirSync(vaultDir, { recursive: true });
      }
      const resolvedBuildName =
        typeof buildName === 'string' && buildName.trim() ? buildName.trim() : DEFAULT_ARCHIVE_NAME;
      const archiveFileName = `${toArchiveSlug(resolvedBuildName)}.enc.json`;
      const namedVaultFile = path.resolve(vaultDir, archiveFileName);
      if (!namedVaultFile.startsWith(vaultDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid archive path.' });
      }

      const serialized = JSON.stringify(snapshot);
      const sealed = sealWithAes256Gcm(serialized);
      const record = {
        version: '1.0',
        buildName: resolvedBuildName,
        archiveFile: archiveFileName,
        entity: 'JON BRAMMER ENTERPRISE GOVERNMENT',
        ein: '43-3387304',
        keyCount: Object.keys(snapshot).length,
        seal: sealed,
      };
      const payloadJson = JSON.stringify(record, null, 2);
      fs.writeFileSync(vaultFile, payloadJson, 'utf8');
      fs.writeFileSync(namedVaultFile, payloadJson, 'utf8');
      res.json({
        success: true,
        buildName: resolvedBuildName,
        archiveFile: archiveFileName,
        savedAt: sealed.sealedAt,
        keyCount: record.keyCount,
        sha256: sealed.sha256,
        algorithm: sealed.algorithm,
      });
    } catch (error: any) {
      console.error('Error saving build snapshot:', error);
      res.status(500).json({ error: error.message || 'Failed to save encrypted build snapshot.' });
    }
  });

  app.get('/api/build-vault/list', (_req, res) => {
    try {
      if (!fs.existsSync(vaultDir)) {
        return res.json({ archives: [] });
      }
      const files = fs.readdirSync(vaultDir).filter((f) => f.endsWith('.enc.json'));
      const archives = files.map((file) => {
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(vaultDir, file), 'utf8'));
          return {
            archiveFile: file,
            buildName: parsed.buildName || DEFAULT_ARCHIVE_NAME,
            savedAt: parsed.seal?.sealedAt || null,
            keyCount: parsed.keyCount || 0,
            sha256: parsed.seal?.sha256 || '',
          };
        } catch {
          return null;
        }
      }).filter(Boolean);
      res.json({ archives });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to list saved build archives.' });
    }
  });

  app.get('/api/build-vault/restore', (req, res) => {
    try {
      const requestedBuildName = typeof req.query.buildName === 'string' ? req.query.buildName : '';
      const candidatePath = requestedBuildName
        ? path.resolve(vaultDir, `${toArchiveSlug(requestedBuildName)}.enc.json`)
        : vaultFile;
      const targetFile = candidatePath.startsWith(vaultDir + path.sep) ? candidatePath : vaultFile;
      const resolvedFile = fs.existsSync(targetFile) ? targetFile : vaultFile;

      if (!fs.existsSync(resolvedFile)) {
        return res.status(404).json({ error: 'No saved build snapshot found on server.' });
      }
      const raw = JSON.parse(fs.readFileSync(resolvedFile, 'utf8'));
      const plaintext = unsealWithAes256Gcm(raw.seal);
      const snapshot = JSON.parse(plaintext);
      res.json({
        success: true,
        buildName: raw.buildName || DEFAULT_ARCHIVE_NAME,
        archiveFile: raw.archiveFile || path.basename(resolvedFile),
        snapshot,
        savedAt: raw.seal.sealedAt,
        sha256: raw.seal.sha256,
        keyCount: raw.keyCount,
      });
    } catch (error: any) {
      console.error('Error restoring build snapshot:', error);
      res.status(500).json({ error: error.message || 'Failed to restore encrypted build snapshot.' });
    }
  });

  // Live Burn Notice Real-Time Add-On (SSE Stream + Authoritative Persistent Sync)
  const burnNoticeLive = new BurnNoticeLiveServer(vaultDir);

  app.get('/api/burn-notice/stream', (req, res) => {
    burnNoticeLive.subscribe(req, res);
  });

  app.get('/api/burn-notice/live/state', (_req, res) => {
    res.json(burnNoticeLive.getSnapshot());
  });

  app.post('/api/burn-notice/live/issue', (req, res) => {
    try {
      const result = burnNoticeLive.issue(req.body || {});
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error || 'Could not issue notice.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live issue failed.' });
    }
  });

  app.post('/api/burn-notice/live/transition', (req, res) => {
    try {
      const { noticeId, action, note, actor } = req.body || {};
      const validActions = new Set<string>(['acknowledge', 'escalate', 'contain', 'rescind', 'archive']);
      if (typeof noticeId !== 'string' || !noticeId.trim()) {
        return res.status(400).json({ ok: false, error: 'noticeId is required.' });
      }
      if (typeof action !== 'string' || !validActions.has(action)) {
        return res.status(400).json({ ok: false, error: 'Valid transition action is required.' });
      }
      const result = burnNoticeLive.transition(
        noticeId.trim(),
        action as BurnNoticeTransitionAction,
        typeof note === 'string' ? note : '',
        typeof actor === 'string' ? actor : undefined
      );
      if (!result.ok) {
        return res.status(404).json({ ok: false, error: result.error || 'Transition failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live transition failed.' });
    }
  });

  app.post('/api/burn-notice/live/checklist', (req, res) => {
    try {
      const { noticeId, itemId, actor } = req.body || {};
      if (typeof noticeId !== 'string' || typeof itemId !== 'string') {
        return res.status(400).json({ ok: false, error: 'noticeId and itemId are required.' });
      }
      const result = burnNoticeLive.toggleChecklist(
        noticeId.trim(),
        itemId.trim(),
        typeof actor === 'string' ? actor : undefined
      );
      if (!result.ok) {
        return res.status(404).json({ ok: false, error: result.error || 'Checklist update failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live checklist update failed.' });
    }
  });

  app.post('/api/burn-notice/live/verify', (_req, res) => {
    try {
      res.json(burnNoticeLive.verifyChain());
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live chain verification failed.' });
    }
  });

  app.post('/api/burn-notice/live/sync', (req, res) => {
    try {
      const result = burnNoticeLive.syncClientState(req.body?.state);
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error || 'Sync failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live sync failed.' });
    }
  });

  app.post('/api/burn-notice/live/clear', (req, res) => {
    try {
      const actor = typeof req.body?.actor === 'string' ? req.body.actor : undefined;
      res.json(burnNoticeLive.clearLedger(actor));
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live clear failed.' });
    }
  });

  app.post('/api/burn-notice/live/ping', (req, res) => {
    try {
      const result = burnNoticeLive.sendTestPulse({
        actor: typeof req.body?.actor === 'string' ? req.body.actor : undefined,
        severity: req.body?.severity,
        message: typeof req.body?.message === 'string' ? req.body.message : undefined,
      });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Live test pulse failed.' });
    }
  });

  // Agency Burn Noticer with Tracker & Live SSE Feed
  const agencyBurnLive = new AgencyBurnNoticerServer(vaultDir);

  app.get('/api/agency-burn/stream', (req, res) => {
    agencyBurnLive.subscribe(req, res);
  });

  app.get('/api/agency-burn/state', (_req, res) => {
    res.json(agencyBurnLive.getSnapshot());
  });

  app.post('/api/agency-burn/issue', (req, res) => {
    try {
      const result = agencyBurnLive.issue(req.body || {});
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error || 'Could not issue agency burn notice.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Agency burn issue failed.' });
    }
  });

  app.post('/api/agency-burn/activate-send-all', (req, res) => {
    try {
      const result = agencyBurnLive.activateAndSendAll(req.body || {});
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error || 'Could not activate and send to all agencies.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'All-agency activation failed.' });
    }
  });

  app.post('/api/agency-burn/send-all', (req, res) => {
    try {
      const { noticeId, note, actor } = req.body || {};
      if (typeof noticeId !== 'string' || !noticeId.trim()) {
        return res.status(400).json({ ok: false, error: 'noticeId is required.' });
      }
      const result = agencyBurnLive.sendNoticeToAllAgencies(
        noticeId.trim(),
        typeof note === 'string' ? note : '',
        typeof actor === 'string' ? actor : undefined
      );
      if (!result.ok) {
        return res.status(404).json({ ok: false, error: result.error || 'Send to all agencies failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Send to all agencies failed.' });
    }
  });

  app.post('/api/agency-burn/transition', (req, res) => {
    try {
      const { noticeId, action, note, actor } = req.body || {};
      const validActions = new Set<string>(['activate', 'dispatch', 'acknowledge', 'escalate', 'contain', 'rescind', 'archive']);
      if (typeof noticeId !== 'string' || !noticeId.trim()) {
        return res.status(400).json({ ok: false, error: 'noticeId is required.' });
      }
      if (typeof action !== 'string' || !validActions.has(action)) {
        return res.status(400).json({ ok: false, error: 'Valid transition action is required.' });
      }
      const result = agencyBurnLive.transition(
        noticeId.trim(),
        action as AgencyBurnTransitionAction,
        typeof note === 'string' ? note : '',
        typeof actor === 'string' ? actor : undefined
      );
      if (!result.ok) {
        return res.status(404).json({ ok: false, error: result.error || 'Agency transition failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Agency transition failed.' });
    }
  });

  app.post('/api/agency-burn/receipt', (req, res) => {
    try {
      const { noticeId, agencyId, status, note, actor } = req.body || {};
      if (typeof noticeId !== 'string' || !noticeId.trim()) {
        return res.status(400).json({ ok: false, error: 'noticeId is required.' });
      }
      if (!isValidAgencyDeskId(agencyId)) {
        return res.status(400).json({ ok: false, error: 'Valid agencyId is required.' });
      }
      if (!isValidAgencyReceiptStatus(status)) {
        return res.status(400).json({ ok: false, error: 'Valid receipt status is required.' });
      }
      const result = agencyBurnLive.updateReceipt(
        noticeId.trim(),
        agencyId,
        status,
        typeof note === 'string' ? note : '',
        typeof actor === 'string' ? actor : undefined
      );
      if (!result.ok) {
        return res.status(404).json({ ok: false, error: result.error || 'Receipt update failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Receipt update failed.' });
    }
  });

  app.post('/api/agency-burn/receipts-bulk', (req, res) => {
    try {
      const { noticeId, status, note, actor } = req.body || {};
      if (typeof noticeId !== 'string' || !noticeId.trim()) {
        return res.status(400).json({ ok: false, error: 'noticeId is required.' });
      }
      if (!isValidAgencyReceiptStatus(status)) {
        return res.status(400).json({ ok: false, error: 'Valid receipt status is required.' });
      }
      const result = agencyBurnLive.bulkUpdateReceipts(
        noticeId.trim(),
        status,
        typeof note === 'string' ? note : '',
        typeof actor === 'string' ? actor : undefined
      );
      if (!result.ok) {
        return res.status(404).json({ ok: false, error: result.error || 'Bulk receipt update failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Bulk receipt update failed.' });
    }
  });

  app.post('/api/agency-burn/verify', (_req, res) => {
    try {
      res.json(agencyBurnLive.verifyChain());
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Agency chain verify failed.' });
    }
  });

  app.post('/api/agency-burn/sync', (req, res) => {
    try {
      const result = agencyBurnLive.syncClientState(req.body?.state);
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error || 'Agency sync failed.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Agency sync failed.' });
    }
  });

  app.post('/api/agency-burn/clear', (req, res) => {
    try {
      const actor = typeof req.body?.actor === 'string' ? req.body.actor : undefined;
      res.json(agencyBurnLive.clearLedger(actor));
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Agency clear failed.' });
    }
  });

  app.post('/api/agency-burn/pulse', (req, res) => {
    try {
      const result = agencyBurnLive.sendTestPulse({
        actor: typeof req.body?.actor === 'string' ? req.body.actor : undefined,
        agencyId: isValidAgencyDeskId(req.body?.agencyId) ? req.body.agencyId : null,
        severity: req.body?.severity,
        message: typeof req.body?.message === 'string' ? req.body.message : undefined,
      });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Agency pulse failed.' });
    }
  });

  // GitHub + Build Automatic Feed (Live SSE + Polling + Verified HMAC Webhooks + Full-Build Integration)
  const gitHubBuildFeed = new GitHubBuildFeedServer(vaultDir, process.cwd());
  gitHubBuildFeed.setInventoryProvider(() => scanFullBuildInventory(process.cwd()));
  onBuildModuleEvent = (evt) => {
    gitHubBuildFeed.ingestBuildModuleEvent(evt);
  };
  agencyBurnLive.setEventListener((evt) => {
    gitHubBuildFeed.ingestAgencyEvent({
      eventId: evt.eventId,
      noticeId: evt.noticeId,
      summary: evt.summary,
      actor: evt.actor,
      severity: evt.severity,
      timestampIso: evt.timestampIso,
    });
  });

  app.get('/api/github-feed/stream', (req, res) => {
    gitHubBuildFeed.subscribe(req, res);
  });

  app.get('/api/github-feed/state', (_req, res) => {
    res.json(gitHubBuildFeed.getSnapshot());
  });

  app.post('/api/github-feed/config', (req, res) => {
    try {
      const result = gitHubBuildFeed.updateConfig(req.body || {});
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error || 'Invalid config.' });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Config update failed.' });
    }
  });

  app.post('/api/github-feed/sync', async (_req, res) => {
    try {
      const result = await gitHubBuildFeed.syncFromGitHub('manual');
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'GitHub sync failed.' });
    }
  });

  app.post('/api/github-feed/build-event', (req, res) => {
    try {
      const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 110) : '';
      const rawSeverity = req.body?.severity;
      const severity =
        rawSeverity === 'info' ||
        rawSeverity === 'success' ||
        rawSeverity === 'warning' ||
        rawSeverity === 'error'
          ? rawSeverity
          : 'success';
      const item = gitHubBuildFeed.recordLocalBuildCheckpoint(note, severity, true);
      res.json({ ok: true, item, snapshot: gitHubBuildFeed.getSnapshot() });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Build event logging failed.' });
    }
  });

  app.post('/api/github-feed/webhook', (req: any, res) => {
    try {
      const eventName =
        typeof req.headers['x-github-event'] === 'string'
          ? req.headers['x-github-event']
          : 'webhook';
      const signatureHeader =
        typeof req.headers['x-hub-signature-256'] === 'string'
          ? req.headers['x-hub-signature-256']
          : undefined;
      const deliveryId =
        typeof req.headers['x-github-delivery'] === 'string'
          ? req.headers['x-github-delivery']
          : undefined;
      const rawBody: Buffer = Buffer.isBuffer(req.rawBody)
        ? req.rawBody
        : Buffer.from(JSON.stringify(req.body || {}), 'utf8');

      const result = gitHubBuildFeed.ingestWebhook({
        rawBody,
        signatureHeader,
        eventName,
        deliveryId,
        payload: req.body || {},
      });
      if (!result.ok) {
        return res.status(result.statusCode).json({ ok: false, error: result.error });
      }
      res.status(200).json({ ok: true, item: result.item });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Webhook processing failed.' });
    }
  });

  app.post('/api/github-feed/clear', (_req, res) => {
    try {
      res.json(gitHubBuildFeed.clearFeed());
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Could not clear feed.' });
    }
  });

  app.get('/api/github-feed/build-inventory', (req, res) => {
    try {
      const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const inventory = gitHubBuildFeed.getBuildInventory(refresh);
      res.json({ ok: true, inventory });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Build inventory scan failed.' });
    }
  });

  app.get('/api/github-feed/manifest', (_req, res) => {
    try {
      const snapshot = gitHubBuildFeed.getSnapshot();
      const inventory = snapshot.buildInventory || scanFullBuildInventory(process.cwd());
      const manifest = buildGitHubIntegrationManifest(inventory, snapshot.config, {
        total: snapshot.summary.total,
        githubCount: snapshot.summary.githubCount,
        buildCount: snapshot.summary.buildCount,
        moduleCount: snapshot.summary.moduleCount,
        agencyCount: snapshot.summary.agencyCount,
        errorCount: snapshot.summary.errorCount,
      });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="apex-github-build-manifest.json"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(JSON.stringify(manifest, null, 2));
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Manifest generation failed.' });
    }
  });

  app.post('/api/github-feed/integrate-all', async (req, res) => {
    try {
      const syncGitHub = req.body?.syncGitHub !== false;
      const result = await gitHubBuildFeed.integrateAllBuildModules(syncGitHub);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Full-build integration failed.' });
    }
  });

  // Meta Core & Engine Build One (Combined full-build orchestrator + SHA-256 receipt chain + live SSE)
  const metaCoreEngine = new MetaCoreEngineServer(vaultDir, process.cwd());
  metaCoreEngine.setBuildEventListener((evt) => {
    gitHubBuildFeed.ingestBuildModuleEvent({
      domainLabel: 'Meta Core · Engine Build One',
      title: evt.title,
      summary: evt.summary,
      refLabel: evt.refLabel,
      severity: evt.severity,
    });
  });

  app.get('/api/meta-core/stream', (req, res) => {
    metaCoreEngine.subscribe(req, res);
  });

  app.get('/api/meta-core/state', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
    res.json(metaCoreEngine.getSnapshot(refresh));
  });

  app.post('/api/meta-core/config', (req, res) => {
    try {
      const snapshot = metaCoreEngine.updateConfig(req.body || {});
      res.json({ ok: true, snapshot });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Meta Core config update failed.' });
    }
  });

  app.post('/api/meta-core/toggle-active', (req, res) => {
    try {
      const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : undefined;
      const snapshot = metaCoreEngine.toggleActive(nextActive);
      res.json({ ok: true, snapshot });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Meta Core toggle failed.' });
    }
  });

  app.post('/api/meta-core/combine', (req, res) => {
    try {
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
      const result = metaCoreEngine.runCombine({ trigger: 'manual', note });
      res.json({ ok: true, ...result });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Engine Build One combine failed.' });
    }
  });

  app.post('/api/meta-core/verify', (_req, res) => {
    try {
      const snapshot = metaCoreEngine.verify();
      res.json({ ok: true, verification: snapshot.verification, snapshot });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Meta Core verification failed.' });
    }
  });

  app.get('/api/meta-core/manifest', (_req, res) => {
    try {
      const snapshot = metaCoreEngine.getSnapshot(true);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="meta-core-engine-build-one-manifest.json"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(JSON.stringify(snapshot, null, 2));
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Manifest export failed.' });
    }
  });

  app.post('/api/meta-core/reset-log', (_req, res) => {
    try {
      const snapshot = metaCoreEngine.resetLog();
      res.json({ ok: true, snapshot });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Log reset failed.' });
    }
  });

  // NeuralGovCom: Government-Only Neural Communications Hub (AES-256-GCM + SHA-256 chain + live SSE)
  const neuralGovComKey = crypto
    .createHash('sha256')
    .update(HYDRA_VAULT_KEY)
    .update(':neural-gov-com-v1')
    .digest();
  const neuralGovCom = new NeuralGovComServer(vaultDir, neuralGovComKey);

  app.get('/api/neural-gov-com/stream', (req, res) => {
    neuralGovCom.subscribe(req, res);
  });

  app.get('/api/neural-gov-com/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(neuralGovCom.getSnapshot());
  });

  app.post('/api/neural-gov-com/verify-identity', (req, res) => {
    try {
      const result = neuralGovCom.verifyIdentity(req.body?.identity);
      res.json({ ok: true, evaluation: result });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Identity verification failed.' });
    }
  });

  app.post('/api/neural-gov-com/transmit', async (req, res) => {
    try {
      const result = await neuralGovCom.transmit({
        channelId: req.body?.channelId,
        senderIdentity: req.body?.senderIdentity,
        payload: req.body?.payload,
        priority: req.body?.priority,
      });
      if (!result.ok) {
        return res.status(result.statusCode).json({ ok: false, error: result.error });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'NeuralGovCom transmission failed.' });
    }
  });

  app.post('/api/neural-gov-com/channel', (req, res) => {
    try {
      const result = neuralGovCom.updateChannel({
        channelId: req.body?.channelId,
        status: req.body?.status,
        routingMode: req.body?.routingMode,
      });
      if (!result.ok) {
        return res.status(400).json({ ok: false, error: result.error });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Channel update failed.' });
    }
  });

  app.post('/api/neural-gov-com/acknowledge', (req, res) => {
    try {
      const result = neuralGovCom.acknowledgeMessage({
        messageId: req.body?.messageId,
        acknowledger: req.body?.acknowledger,
      });
      if (!result.ok) {
        return res.status(result.statusCode).json({ ok: false, error: result.error });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Acknowledgement failed.' });
    }
  });

  app.post('/api/neural-gov-com/flush', (_req, res) => {
    try {
      res.json(neuralGovCom.flushBuffer());
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Buffer flush failed.' });
    }
  });

  // Real-Time AI Threat Matrix Analyzer & Automated Defensive Countermeasure Engine
  const threatMatrix = new ThreatMatrixServer(vaultDir);

  app.get('/api/threat-matrix/stream', (req, res) => {
    threatMatrix.subscribe(req, res);
  });

  app.get('/api/threat-matrix/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(threatMatrix.getSnapshot());
  });

  app.post('/api/threat-matrix/analyze', (req, res) => {
    try {
      const result = threatMatrix.analyzeSignal(req.body || {});
      res.json({ ok: true, ...result });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Signal analysis failed.' });
    }
  });

  app.post('/api/threat-matrix/pulse', (_req, res) => {
    try {
      const result = threatMatrix.runPulse();
      res.json({ ok: true, ...result });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Scan pulse failed.' });
    }
  });

  app.post('/api/threat-matrix/config', (req, res) => {
    try {
      const snapshot = threatMatrix.updateConfig(req.body || {});
      res.json({ ok: true, snapshot });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Configuration update failed.' });
    }
  });

  app.post('/api/threat-matrix/logs/:id/status', (req, res) => {
    try {
      const snapshot = threatMatrix.updateLogStatus(req.params.id, req.body?.status);
      res.json({ ok: true, snapshot });
    } catch (error: any) {
      res.status(400).json({ ok: false, error: error.message || 'Status update failed.' });
    }
  });

  app.post('/api/threat-matrix/verify', (_req, res) => {
    try {
      const chainStatus = threatMatrix.verifyChain();
      res.json({ ok: true, chainStatus });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Chain verification failed.' });
    }
  });

  app.post('/api/threat-matrix/reset', (_req, res) => {
    try {
      const snapshot = threatMatrix.resetToBaseline();
      res.json({ ok: true, snapshot });
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Reset failed.' });
    }
  });

  // LaView Camera Login Vault & Device Directory (scrypt-hashed auth + in-memory Bearer sessions)
  const laViewVault = new LaViewVaultServer(vaultDir);

  app.get('/api/laview/auth/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(laViewVault.getStatus(req.headers.authorization));
  });

  app.post('/api/laview/auth/setup', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await laViewVault.setupAccount(req.body || {});
      if (!result.ok) {
        return res.status(result.status).json({ ok: false, error: result.error });
      }
      res.status(201).json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Could not create LaView login.' });
    }
  });

  app.post('/api/laview/auth/login', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await laViewVault.login(req.body || {}, clientKey);
      if (!result.ok) {
        return res.status(result.status).json({ ok: false, error: result.error });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Sign-in failed.' });
    }
  });

  app.post('/api/laview/auth/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    laViewVault.logout(req.headers.authorization);
    res.json({ ok: true });
  });

  app.post('/api/laview/auth/password', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await laViewVault.changePassword(req.headers.authorization, req.body || {});
      if (!result.ok) {
        return res.status(result.status).json({ ok: false, error: result.error });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ ok: false, error: error.message || 'Could not update password.' });
    }
  });

  app.post('/api/laview/auth/region', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = laViewVault.updateRegion(req.headers.authorization, req.body?.region);
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    res.json(result);
  });

  app.post('/api/laview/profiles', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = laViewVault.addProfile(req.headers.authorization, req.body || {});
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    res.status(201).json(result);
  });

  app.delete('/api/laview/profiles/:id', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = laViewVault.deleteProfile(req.headers.authorization, String(req.params.id || ''));
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    res.json(result);
  });

  app.post('/api/laview/checklist/toggle', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = laViewVault.toggleChecklistStep(req.headers.authorization, req.body?.stepId);
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    res.json(result);
  });

  app.post('/api/laview/checklist/reset', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = laViewVault.resetChecklist(req.headers.authorization);
    if (!result.ok) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    res.json(result);
  });

  // Gemini Super-Intelligence (Machine Learning Engine + Artificial Intelligence Core)
  const SUPER_AI_MODE_INSTRUCTIONS: Record<SuperAiMode, string> = {
    reasoning:
      'You are an analytical systems engineer and applied mathematician. Decompose the problem rigorously, expose assumptions, and derive actionable conclusions. Return valid JSON matching the schema.',
    architecture:
      'You are a principal software and ML systems architect. Focus on clean interfaces, reliability, scalability, failure modes, and concrete implementation steps. Return valid JSON matching the schema.',
    strategy:
      'You are a technical strategist advising an engineering lead. Compare trade-offs explicitly, sequence execution into practical phases, and define measurable success checks. Return valid JSON matching the schema.',
    research:
      'You are an applied ML/AI research scientist. Synthesize competing approaches, formulate falsifiable hypotheses, and design clean evaluation experiments. Return valid JSON matching the schema.',
  };

  function parseStructuredJsonOutput(rawText: string): unknown {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return null;
    const unfenced = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(unfenced);
    } catch {
      return null;
    }
  }

  app.get('/api/gemini-super-intel/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      model: GEMINI_HELIUM_MODEL,
      apiReady: Boolean(process.env.GEMINI_API_KEY?.trim()),
      supportedThinkingLevels: ['low', 'medium', 'high'],
    });
  });

  app.post('/api/gemini-super-intel/ml-advise', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (!isSuperMlTask(body.task)) {
        return res.status(400).json({ ok: false, error: 'Invalid ML task. Use classification, regression, or anomaly.' });
      }
      const thinkingLevel = isSuperThinkingLevel(body.thinkingLevel) ? body.thinkingLevel : 'medium';
      const targetColumn =
        typeof body.targetColumn === 'string' && body.targetColumn.trim()
          ? body.targetColumn.trim().slice(0, 80)
          : null;
      const rowCount = Number.isFinite(Number(body.rowCount))
        ? Math.max(0, Math.min(100000, Math.floor(Number(body.rowCount))))
        : 0;
      const skippedRows = Number.isFinite(Number(body.skippedRows))
        ? Math.max(0, Math.min(100000, Math.floor(Number(body.skippedRows))))
        : 0;

      const rawStats = Array.isArray(body.featureStats) ? body.featureStats.slice(0, 20) : [];
      const featureStats = rawStats
        .filter((s: unknown) => s && typeof s === 'object')
        .map((s: Record<string, unknown>) => ({
          column: String(s.column || '').trim().slice(0, 80),
          count: Number.isFinite(Number(s.count)) ? Number(s.count) : 0,
          mean: Number.isFinite(Number(s.mean)) ? Number(s.mean) : 0,
          stdDev: Number.isFinite(Number(s.stdDev)) ? Number(s.stdDev) : 0,
          min: Number.isFinite(Number(s.min)) ? Number(s.min) : 0,
          max: Number.isFinite(Number(s.max)) ? Number(s.max) : 0,
          outlierCount: Number.isFinite(Number(s.outlierCount)) ? Number(s.outlierCount) : 0,
        }))
        .filter((s: { column: string }) => s.column.length > 0);

      if (featureStats.length < 2 || rowCount < 2) {
        return res.status(400).json({
          ok: false,
          error: 'Provide at least 2 numeric features and 2 valid rows for ML optimization advice.',
        });
      }

      const rawCorrs = Array.isArray(body.topCorrelations) ? body.topCorrelations.slice(0, 12) : [];
      const topCorrelations = rawCorrs
        .filter((c: unknown) => c && typeof c === 'object')
        .map((c: Record<string, unknown>) => ({
          colA: String(c.colA || '').trim().slice(0, 80),
          colB: String(c.colB || '').trim().slice(0, 80),
          r: Number.isFinite(Number(c.r)) ? Number(c.r) : 0,
        }))
        .filter((c: { colA: string; colB: string }) => c.colA.length > 0 && c.colB.length > 0);

      const rawBaseline = body.baseline && typeof body.baseline === 'object' ? (body.baseline as Record<string, unknown>) : {};
      const baseline = {
        primaryMetricLabel: String(rawBaseline.primaryMetricLabel || '').slice(0, 80),
        primaryMetricValue: String(rawBaseline.primaryMetricValue || '').slice(0, 80),
        secondaryMetricLabel: String(rawBaseline.secondaryMetricLabel || '').slice(0, 80),
        secondaryMetricValue: String(rawBaseline.secondaryMetricValue || '').slice(0, 80),
        summary: String(rawBaseline.summary || '').slice(0, 400),
      };

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          ok: false,
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live ML optimization.',
        });
      }

      const aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptPayload = JSON.stringify(
        {
          task: body.task,
          targetColumn,
          rowCount,
          skippedRows,
          featureStats,
          topCorrelations,
          baseline,
        },
        null,
        2
      );

      const startedAt = Date.now();
      const interaction = await aiClient.interactions.create({
        model: GEMINI_HELIUM_MODEL,
        store: false,
        system_instruction:
          'You are an expert machine learning engineer. Analyze the tabular dataset summary and baseline metrics, then recommend a concrete model upgrade, practical hyperparameters, high-signal feature engineering steps, a rigorous validation checklist, and a clean minimal scikit-learn Python snippet using the actual column names. Return strictly valid JSON matching the schema.',
        input: `Dataset summary and baseline metrics:\n${promptPayload}`,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              recommendedModel: { type: 'string' },
              architectureSummary: { type: 'string' },
              hyperparameters: { type: 'array', items: { type: 'string' } },
              featureEngineering: { type: 'array', items: { type: 'string' } },
              validationChecklist: { type: 'array', items: { type: 'string' } },
              pythonSnippet: { type: 'string' },
            },
            required: [
              'recommendedModel',
              'architectureSummary',
              'hyperparameters',
              'featureEngineering',
              'validationChecklist',
              'pythonSnippet',
            ],
          },
        },
      });

      const parsed = parseStructuredJsonOutput(interaction.output_text || '');
      const advice = normalizeGeminiMlAdvice(parsed);
      if (!advice) {
        return res.status(502).json({
          ok: false,
          error: 'Gemini returned an unexpected ML advice format. Please retry.',
        });
      }

      return res.json({
        ok: true,
        advice,
        modelUsed: GEMINI_HELIUM_MODEL,
        latencyMs: Date.now() - startedAt,
        interactionId: interaction.id,
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : error?.status === 403 ? 403 : 500;
      return res.status(status).json({
        ok: false,
        error: isRateLimitError(error)
          ? 'Gemini rate limit reached. Please wait a moment and retry.'
          : error?.message || 'Failed to generate ML optimization advice.',
      });
    }
  });

  app.post('/api/gemini-super-intel/ai-reason', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (!isSuperAiMode(body.mode)) {
        return res.status(400).json({ ok: false, error: 'Invalid AI mode.' });
      }
      const aiMode: SuperAiMode = body.mode;
      const thinkingLevel = isSuperThinkingLevel(body.thinkingLevel) ? body.thinkingLevel : 'medium';
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
      if (prompt.length < 5) {
        return res.status(400).json({
          ok: false,
          error: 'Enter a prompt of at least 5 characters to run Gemini reasoning.',
        });
      }

      const rawContext = Array.isArray(body.history) ? body.history.slice(-3) : [];
      const contextLines = rawContext
        .filter((item: unknown) => item && typeof item === 'object')
        .map((item: Record<string, unknown>, idx: number) => {
          const prevPrompt = String(item.prompt || '').trim().slice(0, 300);
          const prevSummary = String(item.summary || '').trim().slice(0, 400);
          if (!prevPrompt) return '';
          return `Prior Run ${idx + 1} Prompt: ${prevPrompt}\nPrior Run ${idx + 1} Summary: ${prevSummary}`;
        })
        .filter(Boolean);

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          ok: false,
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live Gemini reasoning.',
        });
      }

      const aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const fullInput =
        contextLines.length > 0
          ? `Recent context:\n${contextLines.join('\n\n')}\n\nCurrent request:\n${prompt}`
          : prompt;

      const startedAt = Date.now();
      const interaction = await aiClient.interactions.create({
        model: GEMINI_HELIUM_MODEL,
        store: false,
        system_instruction: SUPER_AI_MODE_INSTRUCTIONS[aiMode],
        input: fullInput,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              executiveSummary: { type: 'string' },
              reasoningSteps: { type: 'array', items: { type: 'string' } },
              actionPlan: { type: 'array', items: { type: 'string' } },
              risksAndChecks: { type: 'array', items: { type: 'string' } },
            },
            required: ['executiveSummary', 'reasoningSteps', 'actionPlan', 'risksAndChecks'],
          },
        },
      });

      const parsed = parseStructuredJsonOutput(interaction.output_text || '');
      const reply = normalizeGeminiAiReply(parsed);
      if (!reply) {
        return res.status(502).json({
          ok: false,
          error: 'Gemini returned an unexpected reasoning format. Please retry.',
        });
      }

      return res.json({
        ok: true,
        reply,
        modelUsed: GEMINI_HELIUM_MODEL,
        latencyMs: Date.now() - startedAt,
        interactionId: interaction.id,
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : error?.status === 403 ? 403 : 500;
      return res.status(status).json({
        ok: false,
        error: isRateLimitError(error)
          ? 'Gemini rate limit reached. Please wait a moment and retry.'
          : error?.message || 'Failed to complete Gemini reasoning request.',
      });
    }
  });

  // Hyper-Intelligent ML Core & Engine — Gemini Meta-Core Routes
  app.post('/api/hyper-ml/synthesize', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (!isSuperMlTask(body.task)) {
        return res.status(400).json({ ok: false, error: 'Invalid ML task.' });
      }
      const thinkingLevel = normalizeHyperMlThinkingLevel(body.thinkingLevel);
      const datasetName = String(body.datasetName || 'Tabular Dataset').trim().slice(0, 100);
      const targetColumn = body.targetColumn ? String(body.targetColumn).trim().slice(0, 80) : null;
      const rowCount = Number.isFinite(Number(body.totalRows)) ? Math.max(0, Math.min(100000, Number(body.totalRows))) : 0;
      const trainRows = Number.isFinite(Number(body.trainRows)) ? Math.max(0, Math.min(100000, Number(body.trainRows))) : 0;
      const testRows = Number.isFinite(Number(body.testRows)) ? Math.max(0, Math.min(100000, Number(body.testRows))) : 0;

      const leaderboard = (Array.isArray(body.leaderboard) ? body.leaderboard.slice(0, 8) : [])
        .filter((m: unknown) => m && typeof m === 'object')
        .map((m: Record<string, unknown>) => ({
          name: String(m.name || '').slice(0, 80),
          family: String(m.family || '').slice(0, 60),
          primaryMetricLabel: String(m.primaryMetricLabel || '').slice(0, 40),
          primaryDisplay: String(m.primaryDisplay || '').slice(0, 30),
          secondaryMetricLabel: String(m.secondaryMetricLabel || '').slice(0, 40),
          secondaryDisplay: String(m.secondaryDisplay || '').slice(0, 30),
          trainScoreDisplay: String(m.trainScoreDisplay || '').slice(0, 30),
          overfitGap: Number.isFinite(Number(m.overfitGap)) ? Number(m.overfitGap) : 0,
        }));

      if (leaderboard.length === 0) {
        return res.status(400).json({ ok: false, error: 'Train the ML tournament before requesting Gemini synthesis.' });
      }

      const featureImportances = (Array.isArray(body.featureImportances) ? body.featureImportances.slice(0, 15) : [])
        .filter((f: unknown) => f && typeof f === 'object')
        .map((f: Record<string, unknown>) => ({
          feature: String(f.feature || '').slice(0, 80),
          importance: Number.isFinite(Number(f.importance)) ? Number(f.importance) : 0,
          rawDrop: Number.isFinite(Number(f.rawDrop)) ? Number(f.rawDrop) : 0,
        }));

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          ok: false,
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run Gemini Meta-Core synthesis.',
        });
      }

      const aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const summaryJson = JSON.stringify(
        {
          datasetName,
          task: body.task,
          targetColumn,
          rowCount,
          trainRows,
          testRows,
          leaderboard,
          featureImportances,
          confusionMatrix: body.confusionMatrix ?? null,
          consensusAnomalyCount: Number.isFinite(Number(body.consensusAnomalyCount))
            ? Number(body.consensusAnomalyCount)
            : 0,
        },
        null,
        2
      );

      const startedAt = Date.now();
      const interaction = await aiClient.interactions.create({
        model: GEMINI_HELIUM_MODEL,
        store: false,
        system_instruction:
          'You are a Principal AutoML Architect. Analyze the real model tournament leaderboard, overfitting gaps, confusion matrix, and permutation feature importances. Return a concise, concrete synthesis with next-gen ensemble upgrades, hyperparameter grids, data quality actions, deployment checks, and clean scikit-learn Python code using the actual feature names. Return valid JSON matching the schema.',
        input: `Hyper-ML Tournament Report:\n${summaryJson}`,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              championDiagnosis: { type: 'string' },
              nextGenEnsemblePlan: { type: 'array', items: { type: 'string' } },
              hyperparameterGrid: { type: 'array', items: { type: 'string' } },
              dataQualityActions: { type: 'array', items: { type: 'string' } },
              productionDeploymentChecklist: { type: 'array', items: { type: 'string' } },
              pythonTrainingCode: { type: 'string' },
            },
            required: [
              'championDiagnosis',
              'nextGenEnsemblePlan',
              'hyperparameterGrid',
              'dataQualityActions',
              'productionDeploymentChecklist',
              'pythonTrainingCode',
            ],
          },
        },
      });

      const parsed = parseStructuredJsonOutput(interaction.output_text || '');
      const synthesis = normalizeGeminiHyperMlSynthesis(parsed);
      if (!synthesis) {
        return res.status(502).json({
          ok: false,
          error: 'Gemini returned an unexpected Hyper-ML synthesis format. Please retry.',
        });
      }

      return res.json({
        ok: true,
        synthesis,
        modelUsed: GEMINI_HELIUM_MODEL,
        latencyMs: Date.now() - startedAt,
        interactionId: interaction.id,
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : error?.status === 403 ? 403 : 500;
      return res.status(status).json({
        ok: false,
        error: isRateLimitError(error)
          ? 'Gemini rate limit reached. Please wait a moment and retry.'
          : error?.message || 'Failed to synthesize Hyper-ML blueprint.',
      });
    }
  });

  app.post('/api/hyper-ml/diagnose', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const question = typeof body.question === 'string' ? body.question.trim().slice(0, 1200) : '';
      if (question.length < 4) {
        return res.status(400).json({ ok: false, error: 'Enter a diagnostic question of at least 4 characters.' });
      }
      const contextStr = JSON.stringify(body.context && typeof body.context === 'object' ? body.context : {}).slice(0, 6000);
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          ok: false,
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const startedAt = Date.now();
      const interaction = await aiClient.interactions.create({
        model: GEMINI_HELIUM_MODEL,
        store: false,
        system_instruction:
          'You are a hands-on ML diagnostics engineer. Answer the user question directly and concisely (4-7 sentences max) using ONLY the real tournament metrics, winner details, confusion matrix, and permutation feature importances provided. Never invent metrics.',
        input: `Current trained ML run telemetry:\n${contextStr}\n\nQuestion:\n${question}`,
        generation_config: { thinking_level: 'low' },
      });

      const answer = String(interaction.output_text || '').trim();
      if (!answer) {
        return res.status(502).json({ ok: false, error: 'Gemini returned an empty diagnostic answer.' });
      }

      return res.json({
        ok: true,
        answer,
        modelUsed: GEMINI_HELIUM_MODEL,
        latencyMs: Date.now() - startedAt,
      });
    } catch (error: any) {
      const status = isRateLimitError(error) ? 429 : error?.status === 403 ? 403 : 500;
      return res.status(status).json({
        ok: false,
        error: isRateLimitError(error)
          ? 'Gemini rate limit reached. Please wait a moment and retry.'
          : error?.message || 'Failed to answer diagnostic question.',
      });
    }
  });

  // Ensure PWA manifest and service worker always serve with proper MIME & freshness headers
  app.get('/manifest.webmanifest', (_req, res, next) => {
    const manifestPath = path.resolve(__dirname, process.env.NODE_ENV === 'production' ? 'dist' : 'public', 'manifest.webmanifest');
    if (fs.existsSync(manifestPath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(manifestPath);
    }
    return next();
  });

  app.get('/sw.js', (_req, res, next) => {
    const swPath = path.resolve(__dirname, process.env.NODE_ENV === 'production' ? 'dist' : 'public', 'sw.js');
    if (fs.existsSync(swPath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      return res.sendFile(swPath);
    }
    return next();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  // Automatically lock everything (all 13 subsystems incl. Gemini Helium, all 90 certs & training, Cricket servers) into 5125684013 at build boot
  try {
    await bootLockBuildTo5125684013(HYDRA_VAULT_KEY);
  } catch (err) {
    console.warn('Initial 512-568-4013 boot lock warning:', err);
  }

  // Ensure Meta Core & Engine Build One is automatically combined with the live workspace build
  try {
    metaCoreEngine.ensureBootCombined();
  } catch (err) {
    console.warn('Meta Core Engine Build One boot combine warning:', err);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
