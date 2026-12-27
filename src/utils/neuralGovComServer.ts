import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import {
  DEFAULT_OWNER_EMAIL,
  createDefaultGovAccessPolicy,
  evaluateGovAccessRequest,
  normalizeGovAccessPolicy,
  type GovAccessPolicyConfig,
} from './govAccessPolicy.ts';
import {
  NEURAL_GOV_COM_ROUTING_LATENCY,
  computeHashChainCanonicalInput,
  createDefaultNeuralGovComChannels,
  isValidNeuralGovComChannelId,
  isValidNeuralGovComRoutingMode,
  summarizeNeuralGovCom,
  validateNeuralGovComTransmission,
  type NeuralGovComChannel,
  type NeuralGovComChannelId,
  type NeuralGovComMessage,
  type NeuralGovComPriority,
  type NeuralGovComRoutingMode,
} from './neuralGovComCore.ts';

interface PersistedNeuralGovComState {
  channels: NeuralGovComChannel[];
  messages: NeuralGovComMessage[];
  sequence: number;
  policy: GovAccessPolicyConfig;
}

interface Subscriber {
  id: string;
  res: express.Response;
}

const GENESIS_HASH = '0'.repeat(64);

function readValidatedRelayUrl(): string | null {
  const raw = process.env.NEURALGOVCOM_RELAY_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function computeNeuralGovComEntryHash(msg: {
  id: string;
  sequence: number;
  channelId: string;
  senderIdentity: string;
  priority: string;
  authTagHex: string;
  prevHash: string;
  timestampIso: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(computeHashChainCanonicalInput(msg), 'utf8')
    .digest('hex');
}

export function verifyNeuralGovComChain(messages: ReadonlyArray<NeuralGovComMessage>): {
  valid: boolean;
  checkedCount: number;
  brokenMessageId: string | null;
} {
  // Messages are stored newest-first; sort ascending by sequence to verify chain from genesis.
  const ordered = [...messages].sort((a, b) => a.sequence - b.sequence);
  let expectedPrev = GENESIS_HASH;
  for (const msg of ordered) {
    if (msg.prevHash !== expectedPrev) {
      return { valid: false, checkedCount: ordered.length, brokenMessageId: msg.id };
    }
    const computed = computeNeuralGovComEntryHash(msg);
    if (msg.entryHash !== computed) {
      return { valid: false, checkedCount: ordered.length, brokenMessageId: msg.id };
    }
    expectedPrev = msg.entryHash;
  }
  return { valid: true, checkedCount: ordered.length, brokenMessageId: null };
}

export function sealNeuralPayloadAesGcm(
  key: Buffer,
  plaintext: string
): { ivHex: string; authTagHex: string; ciphertextPreview: string; ciphertextB64: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const ciphertextB64 = encrypted.toString('base64');
  return {
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    ciphertextPreview: ciphertextB64.slice(0, 32),
    ciphertextB64,
  };
}

export class NeuralGovComServer {
  private channels: NeuralGovComChannel[];
  private messages: NeuralGovComMessage[];
  private sequence: number;
  private policy: GovAccessPolicyConfig;
  private subscribers: Map<string, Subscriber> = new Map();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly persistPath: string;
  private readonly vaultKey: Buffer;

  constructor(vaultDir: string, vaultKey: Buffer) {
    this.persistPath = path.join(vaultDir, 'neural-gov-com.json');
    this.vaultKey = vaultKey;
    const loaded = this.loadFromDisk();
    this.channels = loaded.channels;
    this.messages = loaded.messages;
    this.sequence = loaded.sequence;
    this.policy = loaded.policy;

    if (this.messages.length === 0) {
      this.seedInitialGovGenesisMessage();
    }

    this.ensureHeartbeat();
  }

  private loadFromDisk(): PersistedNeuralGovComState {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
        const channels =
          Array.isArray(raw.channels) && raw.channels.length > 0
            ? (raw.channels as NeuralGovComChannel[])
            : createDefaultNeuralGovComChannels();
        const messages = Array.isArray(raw.messages)
          ? (raw.messages as NeuralGovComMessage[]).slice(0, 150)
          : [];
        const sequence =
          typeof raw.sequence === 'number' && Number.isFinite(raw.sequence)
            ? raw.sequence
            : messages.reduce((max, m) => Math.max(max, m.sequence || 0), 0);
        const policy = normalizeGovAccessPolicy(raw.policy);
        return { channels, messages, sequence, policy };
      }
    } catch {
      // Fallback to fresh defaults
    }
    return {
      channels: createDefaultNeuralGovComChannels(),
      messages: [],
      sequence: 0,
      policy: createDefaultGovAccessPolicy(),
    };
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const data: PersistedNeuralGovComState = {
        channels: this.channels,
        messages: this.messages,
        sequence: this.sequence,
        policy: this.policy,
      };
      fs.writeFileSync(this.persistPath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.warn('Could not persist NeuralGovCom state:', err);
    }
  }

  private seedInitialGovGenesisMessage(): void {
    const channel = this.channels.find((c) => c.id === 'ngc-exec-cmd') || this.channels[0];
    if (!channel) return;
    const nowIso = new Date().toISOString();
    const payload =
      'NeuralGovCom government-only hub initialized. Local AES-256-GCM sealing and SHA-256 hash chain active. Set NEURALGOVCOM_RELAY_URL in server Secrets to enable external HTTPS relay.';
    const sealed = sealNeuralPayloadAesGcm(this.vaultKey, payload);
    const id = 'NGC-0001';
    const sequence = 1;
    const prevHash = GENESIS_HASH;
    const msg: NeuralGovComMessage = {
      id,
      sequence,
      channelId: channel.id,
      channelCode: channel.code,
      senderIdentity: DEFAULT_OWNER_EMAIL,
      senderDomain: 'gmail.com',
      matchedScope: 'Owner Override',
      matchedRule: DEFAULT_OWNER_EMAIL,
      priority: 'GOV-INTERNAL',
      routingMode: channel.routingMode,
      payload,
      cipherSuite: 'AES-256-GCM',
      ivHex: sealed.ivHex,
      authTagHex: sealed.authTagHex,
      ciphertextPreview: sealed.ciphertextPreview,
      prevHash,
      entryHash: computeNeuralGovComEntryHash({
        id,
        sequence,
        channelId: channel.id,
        senderIdentity: DEFAULT_OWNER_EMAIL,
        priority: 'GOV-INTERNAL',
        authTagHex: sealed.authTagHex,
        prevHash,
        timestampIso: nowIso,
      }),
      relayStatus: 'local-sealed-vault',
      acknowledged: true,
      acknowledgedBy: 'system-init',
      acknowledgedAtIso: nowIso,
      timestampIso: nowIso,
    };
    this.sequence = 1;
    this.messages = [msg];
    this.channels = this.channels.map((c) =>
      c.id === channel.id
        ? { ...c, packetCount: 1, ackedCount: 1, lastActivityIso: nowIso }
        : c
    );
    this.saveToDisk();
  }

  private ensureHeartbeat(): void {
    if (this.heartbeatTimer) return;
    this.heartbeatTimer = setInterval(() => {
      if (this.subscribers.size === 0) return;
      this.sendToAll('heartbeat', {
        timestampIso: new Date().toISOString(),
        activeWatchers: this.subscribers.size,
      });
    }, 15_000);
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  private sendToAll(eventName: string, data: unknown): void {
    const chunk = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const [id, sub] of this.subscribers.entries()) {
      try {
        sub.res.write(chunk);
      } catch {
        this.subscribers.delete(id);
      }
    }
  }

  public getSnapshot() {
    return {
      channels: this.channels,
      messages: this.messages,
      summary: summarizeNeuralGovCom(this.channels, this.messages),
      integrity: verifyNeuralGovComChain(this.messages),
      externalRelayConfigured: Boolean(readValidatedRelayUrl()),
      policyMode: this.policy.enabled
        ? this.policy.locked
          ? 'gov-only-locked'
          : 'gov-only-active'
        : 'open',
      allowedScopes: this.policy.allowedScopes,
      activeWatchers: this.subscribers.size,
      serverTimeIso: new Date().toISOString(),
    };
  }

  public subscribe(req: express.Request, res: express.Response): void {
    const id = `ngc-watch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }
    this.subscribers.set(id, { id, res });
    res.write(`event: snapshot\ndata: ${JSON.stringify(this.getSnapshot())}\n\n`);
    this.sendToAll('subscribers', {
      activeWatchers: this.subscribers.size,
      timestampIso: new Date().toISOString(),
    });
    req.on('close', () => {
      this.subscribers.delete(id);
      this.sendToAll('subscribers', {
        activeWatchers: this.subscribers.size,
        timestampIso: new Date().toISOString(),
      });
    });
  }

  public verifyIdentity(identity: unknown) {
    return evaluateGovAccessRequest(String(identity || ''), this.policy);
  }

  public async transmit(params: {
    channelId: unknown;
    senderIdentity: unknown;
    payload: unknown;
    priority: unknown;
  }): Promise<
    | { ok: true; message: NeuralGovComMessage; snapshot: ReturnType<NeuralGovComServer['getSnapshot']> }
    | { ok: false; statusCode: number; error: string }
  > {
    const channel = this.channels.find((c) => c.id === params.channelId);
    const check = validateNeuralGovComTransmission({
      channel,
      senderIdentity: params.senderIdentity,
      payload: params.payload,
      priority: params.priority,
      policy: this.policy,
    });
    if (!check.ok) {
      return check;
    }

    const nowIso = new Date().toISOString();
    const sealed = sealNeuralPayloadAesGcm(this.vaultKey, check.payload);
    const prevHash = this.messages[0]?.entryHash || GENESIS_HASH;
    this.sequence += 1;
    const sequence = this.sequence;
    const id = `NGC-${String(sequence).padStart(4, '0')}`;

    let relayStatus: NeuralGovComMessage['relayStatus'] = 'local-sealed-vault';
    const relayUrl = readValidatedRelayUrl();
    if (relayUrl) {
      try {
        const res = await fetch(relayUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            id,
            channelId: check.channel.id,
            channelCode: check.channel.code,
            senderDomain: check.evalResult.normalizedDomain,
            matchedScope: check.evalResult.matchedScope,
            priority: check.priority,
            routingMode: check.channel.routingMode,
            cipherSuite: 'AES-256-GCM',
            ivHex: sealed.ivHex,
            authTagHex: sealed.authTagHex,
            ciphertextB64: sealed.ciphertextB64,
            timestampIso: nowIso,
          }),
          signal: AbortSignal.timeout(7000),
        });
        relayStatus = res.ok ? 'external-delivered' : 'external-failed';
      } catch {
        relayStatus = 'external-failed';
      }
    }

    const message: NeuralGovComMessage = {
      id,
      sequence,
      channelId: check.channel.id,
      channelCode: check.channel.code,
      senderIdentity: check.senderIdentity,
      senderDomain: check.evalResult.normalizedDomain,
      matchedScope: check.evalResult.matchedScope || 'US Federal & Defense',
      matchedRule: check.evalResult.matchedRule || 'gov-only',
      priority: check.priority,
      routingMode: check.channel.routingMode,
      payload: check.payload,
      cipherSuite: 'AES-256-GCM',
      ivHex: sealed.ivHex,
      authTagHex: sealed.authTagHex,
      ciphertextPreview: sealed.ciphertextPreview,
      prevHash,
      entryHash: computeNeuralGovComEntryHash({
        id,
        sequence,
        channelId: check.channel.id,
        senderIdentity: check.senderIdentity,
        priority: check.priority,
        authTagHex: sealed.authTagHex,
        prevHash,
        timestampIso: nowIso,
      }),
      relayStatus,
      acknowledged: false,
      acknowledgedBy: null,
      acknowledgedAtIso: null,
      timestampIso: nowIso,
    };

    this.messages = [message, ...this.messages].slice(0, 150);
    this.channels = this.channels.map((c) =>
      c.id === check.channel.id
        ? { ...c, packetCount: c.packetCount + 1, lastActivityIso: nowIso }
        : c
    );
    this.saveToDisk();
    const snapshot = this.getSnapshot();
    this.sendToAll('update', snapshot);
    return { ok: true, message, snapshot };
  }

  public updateChannel(params: {
    channelId: unknown;
    status?: unknown;
    routingMode?: unknown;
  }): { ok: true; snapshot: ReturnType<NeuralGovComServer['getSnapshot']> } | { ok: false; error: string } {
    if (!isValidNeuralGovComChannelId(params.channelId)) {
      return { ok: false, error: 'Invalid NeuralGovCom channel id.' };
    }
    const targetId: NeuralGovComChannelId = params.channelId;
    const nowIso = new Date().toISOString();
    this.channels = this.channels.map((c) => {
      if (c.id !== targetId) return c;
      const nextStatus =
        params.status === 'active' || params.status === 'standby-locked'
          ? params.status
          : c.status;
      const nextMode: NeuralGovComRoutingMode = isValidNeuralGovComRoutingMode(params.routingMode)
        ? params.routingMode
        : c.routingMode;
      return {
        ...c,
        status: nextStatus,
        routingMode: nextMode,
        latencyMs: NEURAL_GOV_COM_ROUTING_LATENCY[nextMode],
        lastActivityIso: nowIso,
      };
    });
    this.saveToDisk();
    const snapshot = this.getSnapshot();
    this.sendToAll('update', snapshot);
    return { ok: true, snapshot };
  }

  public acknowledgeMessage(params: {
    messageId: unknown;
    acknowledger: unknown;
  }):
    | { ok: true; message: NeuralGovComMessage; snapshot: ReturnType<NeuralGovComServer['getSnapshot']> }
    | { ok: false; statusCode: number; error: string } {
    const id = typeof params.messageId === 'string' ? params.messageId.trim() : '';
    const msg = this.messages.find((m) => m.id === id);
    if (!msg) {
      return { ok: false, statusCode: 404, error: 'Transmission not found.' };
    }
    const acker =
      typeof params.acknowledger === 'string' ? params.acknowledger.trim().toLowerCase() : '';
    const evalRes = evaluateGovAccessRequest(acker, this.policy);
    if (!evalRes.allowed) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Only authorized government domains may acknowledge NeuralGovCom transmissions.',
      };
    }
    const nowIso = new Date().toISOString();
    let updatedMsg = msg;
    this.messages = this.messages.map((m) => {
      if (m.id !== id) return m;
      updatedMsg = {
        ...m,
        acknowledged: true,
        acknowledgedBy: acker,
        acknowledgedAtIso: nowIso,
      };
      return updatedMsg;
    });
    if (!msg.acknowledged) {
      this.channels = this.channels.map((c) =>
        c.id === msg.channelId ? { ...c, ackedCount: c.ackedCount + 1, lastActivityIso: nowIso } : c
      );
    }
    this.saveToDisk();
    const snapshot = this.getSnapshot();
    this.sendToAll('update', snapshot);
    return { ok: true, message: updatedMsg, snapshot };
  }

  public flushBuffer() {
    this.messages = [];
    this.sequence = 0;
    this.channels = createDefaultNeuralGovComChannels().map((c) => ({
      ...c,
      status: 'standby-locked',
    }));
    this.saveToDisk();
    const snapshot = this.getSnapshot();
    this.sendToAll('update', snapshot);
    return { ok: true, snapshot };
  }
}
