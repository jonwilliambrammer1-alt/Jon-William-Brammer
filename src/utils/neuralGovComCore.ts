import {
  evaluateGovAccessRequest,
  normalizeGovAccessPolicy,
  type GovAccessEvaluationResult,
  type GovAccessPolicyConfig,
  type GovAccessScope,
} from './govAccessPolicy.ts';

export const NEURAL_GOV_COM_BROADCAST_CHANNEL = 'apex_neural_gov_com_live_v1';
export const NEURAL_GOV_COM_STORAGE_KEY = 'apex_neural_gov_com_prefs_v1';

export type NeuralGovComChannelId =
  | 'ngc-fed-core'
  | 'ngc-state-ps'
  | 'ngc-allied-5e'
  | 'ngc-treaty-int'
  | 'ngc-exec-cmd';

export type NeuralGovComRoutingMode =
  | 'low-latency-direct'
  | 'priority-preempt'
  | 'zero-trust-relay';

export type NeuralGovComPriority =
  | 'GOV-INTERNAL'
  | 'GOV-RESTRICTED'
  | 'GOV-PRIORITY'
  | 'GOV-CRITICAL';

export type NeuralGovComChannelStatus = 'active' | 'standby-locked';

export interface NeuralGovComChannel {
  id: NeuralGovComChannelId;
  code: string;
  name: string;
  description: string;
  allowedScopes: ReadonlyArray<GovAccessScope>;
  status: NeuralGovComChannelStatus;
  routingMode: NeuralGovComRoutingMode;
  latencyMs: number;
  packetCount: number;
  ackedCount: number;
  lastActivityIso: string | null;
}

export interface NeuralGovComMessage {
  id: string;
  sequence: number;
  channelId: NeuralGovComChannelId;
  channelCode: string;
  senderIdentity: string;
  senderDomain: string;
  matchedScope: GovAccessScope | 'Owner Override';
  matchedRule: string;
  priority: NeuralGovComPriority;
  routingMode: NeuralGovComRoutingMode;
  payload: string;
  cipherSuite: 'AES-256-GCM';
  ivHex: string;
  authTagHex: string;
  ciphertextPreview: string;
  prevHash: string;
  entryHash: string;
  relayStatus: 'local-sealed-vault' | 'external-delivered' | 'external-failed';
  acknowledged: boolean;
  acknowledgedBy: string | null;
  acknowledgedAtIso: string | null;
  timestampIso: string;
}

export const NEURAL_GOV_COM_PRIORITIES: ReadonlyArray<NeuralGovComPriority> = [
  'GOV-INTERNAL',
  'GOV-RESTRICTED',
  'GOV-PRIORITY',
  'GOV-CRITICAL',
];

export const NEURAL_GOV_COM_ROUTING_LABELS: Record<NeuralGovComRoutingMode, string> = {
  'low-latency-direct': 'Direct Neural Mesh',
  'priority-preempt': 'Priority Preemption',
  'zero-trust-relay': 'Zero-Trust Double-Seal',
};

export const NEURAL_GOV_COM_ROUTING_LATENCY: Record<NeuralGovComRoutingMode, number> = {
  'low-latency-direct': 11,
  'priority-preempt': 14,
  'zero-trust-relay': 21,
};

export function createDefaultNeuralGovComChannels(
  nowIso: string = new Date().toISOString()
): NeuralGovComChannel[] {
  return [
    {
      id: 'ngc-fed-core',
      code: 'NGC-FED',
      name: 'US Federal & Defense Mesh',
      description: 'Dedicated channel for .gov, .fed.us, and .mil agencies and defense desks.',
      allowedScopes: ['US Federal & Defense', 'US State & Public Safety'],
      status: 'active',
      routingMode: 'priority-preempt',
      latencyMs: 14,
      packetCount: 0,
      ackedCount: 0,
      lastActivityIso: nowIso,
    },
    {
      id: 'ngc-state-ps',
      code: 'NGC-PS',
      name: 'State & Public Safety Link',
      description: 'State, county, municipal, and emergency management coordination channel.',
      allowedScopes: ['US State & Public Safety', 'US Federal & Defense'],
      status: 'active',
      routingMode: 'low-latency-direct',
      latencyMs: 11,
      packetCount: 0,
      ackedCount: 0,
      lastActivityIso: nowIso,
    },
    {
      id: 'ngc-allied-5e',
      code: 'NGC-ALLY',
      name: 'Allied Nations Relay',
      description: 'Five Eyes, EU, and allied sovereign ministry coordination channel.',
      allowedScopes: ['Allied Nations', 'US Federal & Defense'],
      status: 'active',
      routingMode: 'zero-trust-relay',
      latencyMs: 21,
      packetCount: 0,
      ackedCount: 0,
      lastActivityIso: nowIso,
    },
    {
      id: 'ngc-treaty-int',
      code: 'NGC-INT',
      name: 'Treaty & Diplomatic Core',
      description: 'NATO, UN, ITU, and treaty organization intergovernmental channel.',
      allowedScopes: ['International & Treaty', 'Allied Nations'],
      status: 'active',
      routingMode: 'zero-trust-relay',
      latencyMs: 21,
      packetCount: 0,
      ackedCount: 0,
      lastActivityIso: nowIso,
    },
    {
      id: 'ngc-exec-cmd',
      code: 'NGC-CMD',
      name: 'Executive Command Bridge',
      description: 'Cross-jurisdiction government-only neural dispatch and audit ledger.',
      allowedScopes: [
        'US Federal & Defense',
        'US State & Public Safety',
        'Allied Nations',
        'International & Treaty',
      ],
      status: 'active',
      routingMode: 'priority-preempt',
      latencyMs: 14,
      packetCount: 0,
      ackedCount: 0,
      lastActivityIso: nowIso,
    },
  ];
}

export function isValidNeuralGovComChannelId(id: unknown): id is NeuralGovComChannelId {
  return (
    id === 'ngc-fed-core' ||
    id === 'ngc-state-ps' ||
    id === 'ngc-allied-5e' ||
    id === 'ngc-treaty-int' ||
    id === 'ngc-exec-cmd'
  );
}

export function isValidNeuralGovComRoutingMode(mode: unknown): mode is NeuralGovComRoutingMode {
  return (
    mode === 'low-latency-direct' ||
    mode === 'priority-preempt' ||
    mode === 'zero-trust-relay'
  );
}

export function isValidNeuralGovComPriority(priority: unknown): priority is NeuralGovComPriority {
  return NEURAL_GOV_COM_PRIORITIES.includes(priority as NeuralGovComPriority);
}

export function evaluateNeuralGovComSender(
  senderIdentity: string,
  channel: NeuralGovComChannel,
  policy?: Partial<GovAccessPolicyConfig> | null
): GovAccessEvaluationResult & { channelPermitted: boolean } {
  const normalizedPolicy = normalizeGovAccessPolicy(policy);
  const baseEval = evaluateGovAccessRequest(senderIdentity, normalizedPolicy);
  if (!baseEval.allowed) {
    return { ...baseEval, channelPermitted: false };
  }
  if (baseEval.matchedScope === 'Owner Override') {
    return { ...baseEval, channelPermitted: true };
  }
  const channelPermitted = Boolean(
    baseEval.matchedScope && channel.allowedScopes.includes(baseEval.matchedScope)
  );
  if (!channelPermitted) {
    return {
      ...baseEval,
      allowed: false,
      channelPermitted: false,
      reason: `Sender scope (${baseEval.matchedScope || 'unknown'}) is not permitted on ${channel.name}. Allowed: ${channel.allowedScopes.join(', ')}.`,
    };
  }
  return { ...baseEval, channelPermitted: true };
}

export function validateNeuralGovComTransmission(params: {
  channel: NeuralGovComChannel | undefined;
  senderIdentity: unknown;
  payload: unknown;
  priority: unknown;
  policy?: Partial<GovAccessPolicyConfig> | null;
}):
  | {
      ok: true;
      channel: NeuralGovComChannel;
      senderIdentity: string;
      payload: string;
      priority: NeuralGovComPriority;
      evalResult: GovAccessEvaluationResult;
    }
  | { ok: false; statusCode: number; error: string } {
  if (!params.channel) {
    return { ok: false, statusCode: 400, error: 'Select a valid NeuralGovCom channel.' };
  }
  if (params.channel.status !== 'active') {
    return {
      ok: false,
      statusCode: 409,
      error: `${params.channel.name} is currently standby-locked. Activate the channel before transmitting.`,
    };
  }
  const sender = typeof params.senderIdentity === 'string' ? params.senderIdentity.trim().toLowerCase() : '';
  if (!sender || sender.length > 160) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Enter a valid government email or domain identity (e.g. ops@dhs.gov).',
    };
  }
  const payload = typeof params.payload === 'string' ? params.payload.trim() : '';
  if (!payload || payload.length < 3) {
    return { ok: false, statusCode: 400, error: 'Transmission payload must be at least 3 characters.' };
  }
  if (payload.length > 1500) {
    return { ok: false, statusCode: 400, error: 'Transmission payload must be 1,500 characters or fewer.' };
  }
  const priority: NeuralGovComPriority = isValidNeuralGovComPriority(params.priority)
    ? params.priority
    : 'GOV-PRIORITY';

  const evalResult = evaluateNeuralGovComSender(sender, params.channel, params.policy);
  if (!evalResult.allowed) {
    return { ok: false, statusCode: 403, error: evalResult.reason };
  }

  return {
    ok: true,
    channel: params.channel,
    senderIdentity: sender,
    payload,
    priority,
    evalResult,
  };
}

export function filterNeuralGovComMessages(
  messages: ReadonlyArray<NeuralGovComMessage>,
  channelFilter: 'all' | NeuralGovComChannelId,
  priorityFilter: 'all' | NeuralGovComPriority,
  query: string
): NeuralGovComMessage[] {
  const q = query.trim().toLowerCase();
  return messages.filter((msg) => {
    if (channelFilter !== 'all' && msg.channelId !== channelFilter) return false;
    if (priorityFilter !== 'all' && msg.priority !== priorityFilter) return false;
    if (!q) return true;
    return (
      msg.payload.toLowerCase().includes(q) ||
      msg.senderIdentity.toLowerCase().includes(q) ||
      msg.senderDomain.toLowerCase().includes(q) ||
      msg.channelCode.toLowerCase().includes(q) ||
      msg.id.toLowerCase().includes(q) ||
      msg.entryHash.toLowerCase().includes(q)
    );
  });
}

export function summarizeNeuralGovCom(
  channels: ReadonlyArray<NeuralGovComChannel>,
  messages: ReadonlyArray<NeuralGovComMessage>
) {
  const activeChannels = channels.filter((c) => c.status === 'active').length;
  const totalMessages = messages.length;
  const ackedMessages = messages.filter((m) => m.acknowledged).length;
  const criticalMessages = messages.filter((m) => m.priority === 'GOV-CRITICAL').length;
  const avgLatencyMs =
    channels.length > 0
      ? Math.round(channels.reduce((sum, c) => sum + c.latencyMs, 0) / channels.length)
      : 0;
  return {
    activeChannels,
    totalChannels: channels.length,
    totalMessages,
    ackedMessages,
    criticalMessages,
    avgLatencyMs,
  };
}

export function computeHashChainCanonicalInput(msg: {
  id: string;
  sequence: number;
  channelId: string;
  senderIdentity: string;
  priority: string;
  authTagHex: string;
  prevHash: string;
  timestampIso: string;
}): string {
  return [
    msg.sequence,
    msg.id,
    msg.channelId,
    msg.senderIdentity,
    msg.priority,
    msg.authTagHex,
    msg.prevHash,
    msg.timestampIso,
  ].join('|');
}
