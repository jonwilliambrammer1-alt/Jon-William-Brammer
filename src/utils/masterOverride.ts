import {
  FORTRESS_PHONE_DIGITS,
  FORTRESS_PHONE_DISPLAY,
  formatFortressLine,
} from './voiceOverride.ts';

export type ConversationChannel = 'phone-call' | 'text-messaging';
export type ConversationStatus = 'live' | 'overridden' | 'standby';

export type MasterOverrideTriggerScope =
  | 'line-512-568-4013'
  | 'voice-confirmation'
  | 'phone-call-conversation'
  | 'text-messaging-conversation'
  | 'dual-conversation';

export interface ActiveConversationSession {
  id: string;
  channel: ConversationChannel;
  phoneLine: string;
  participant: string;
  status: ConversationStatus;
  startedAt: string;
  lastActivityText: string;
  messageCount: number;
  overriddenAt?: string;
  overrideId?: string;
}

export interface InterceptedConversationMeta {
  id: string;
  channel: ConversationChannel;
  participant: string;
  previousSummary: string;
}

export interface BiometricConfirmationAudit {
  fingerprintVerified: boolean;
  facialVerified: boolean;
  fingerprintMethod: string;
  facialMethod: string;
  facialConfidence: number;
  livenessScore: number;
  combinedScore: number;
  digest: string;
}

export interface MasterOverrideEvent {
  id: string;
  scope: MasterOverrideTriggerScope;
  phoneLine: string;
  voiceConfirmationVerified: boolean;
  voicePhraseUsed: string;
  spokenConfirmationText: string;
  audioSource: 'Gemini 3.8 TTS (Fenrir/Custom)' | 'Web Speech Synthesis';
  interceptedConversations: InterceptedConversationMeta[];
  directiveInjected: string;
  biometricConfirmation?: BiometricConfirmationAudit;
  sessionKeyId: string;
  signalSessionId: string;
  signalMessageNumber: number;
  sha256: string;
  hmacSha512: string;
  timestamp: string;
}

export interface MasterOverrideControlState {
  armed: boolean;
  autoInterceptActiveCalls: boolean;
  autoInterceptActiveTexts: boolean;
  requireVoiceConfirmation: boolean;
  requireBiometricConfirmation: boolean;
  selectedVoice: 'Fenrir' | 'Charon' | 'Kore' | 'Puck' | 'Zephyr';
  lastOverrideAt: string | null;
  totalOverrides: number;
}

export const MASTER_OVERRIDE_STORAGE_KEY = 'apex_5125684013_master_override_state';
export const MASTER_OVERRIDE_LOGS_STORAGE_KEY = 'apex_5125684013_master_override_logs';
export const MASTER_OVERRIDE_CONVERSATIONS_KEY = 'apex_5125684013_active_conversations';
export const MASTER_OVERRIDE_UPDATED_EVENT = 'apex-5125684013-master-override-updated';
export const DEFAULT_VOICE_CONFIRMATION_PHRASE = 'CONFIRM MASTER OVERRIDE 512-568-4013';

export function createInitialMasterOverrideState(): MasterOverrideControlState {
  return {
    armed: true,
    autoInterceptActiveCalls: true,
    autoInterceptActiveTexts: true,
    requireVoiceConfirmation: true,
    requireBiometricConfirmation: true,
    selectedVoice: 'Fenrir',
    lastOverrideAt: null,
    totalOverrides: 0,
  };
}

export function createDefaultConversations(nowIso: string = new Date().toISOString()): ActiveConversationSession[] {
  return [
    {
      id: 'conv-call-5125684013',
      channel: 'phone-call',
      phoneLine: FORTRESS_PHONE_DISPLAY,
      participant: 'Encrypted Voice Bridge · 512-568-4013',
      status: 'live',
      startedAt: nowIso,
      lastActivityText: 'Active two-way voice conversation on 512-568-4013 awaiting sovereign command confirmation.',
      messageCount: 1,
    },
    {
      id: 'conv-sms-5125684013',
      channel: 'text-messaging',
      phoneLine: FORTRESS_PHONE_DISPLAY,
      participant: 'Encrypted SMS Thread · 512-568-4013',
      status: 'live',
      startedAt: nowIso,
      lastActivityText: 'Ongoing text messaging conversation synchronized on 512-568-4013 Signal X3DH channel.',
      messageCount: 2,
    },
  ];
}

export function normalizeVoicePassphrase(phrase: string): string {
  return String(phrase || '')
    .toLowerCase()
    .replace(/[-_.,!?;:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function verifyVoiceConfirmationPhrase(
  spokenOrEntered: string,
  expectedPhrase: string = DEFAULT_VOICE_CONFIRMATION_PHRASE
): {
  verified: boolean;
  confidence: number;
  normalizedInput: string;
  reason?: string;
} {
  const normalizedInput = normalizeVoicePassphrase(spokenOrEntered);
  const normalizedExpected = normalizeVoicePassphrase(expectedPhrase);

  if (!normalizedInput) {
    return {
      verified: false,
      confidence: 0,
      normalizedInput,
      reason: 'Voice confirmation passphrase cannot be empty.',
    };
  }

  const compactInputDigits = normalizedInput.replace(/\D/g, '');
  const hasLineDigits = compactInputDigits.includes(FORTRESS_PHONE_DIGITS);
  const hasOverrideWord = normalizedInput.includes('master override') || normalizedInput.includes('override');
  const hasAuthVerb =
    normalizedInput.includes('confirm') ||
    normalizedInput.includes('authorize') ||
    normalizedInput.includes('verify') ||
    normalizedInput.includes('approved') ||
    normalizedInput.includes('brammer');

  if (normalizedInput === normalizedExpected) {
    return {
      verified: true,
      confidence: 100,
      normalizedInput,
    };
  }

  // Spoken numbers or natural speech variations e.g. "Confirm master override 512 568 4013"
  if (hasOverrideWord && (hasLineDigits || hasAuthVerb)) {
    return {
      verified: true,
      confidence: hasLineDigits && hasAuthVerb ? 99 : 94,
      normalizedInput,
    };
  }

  return {
    verified: false,
    confidence: 0,
    normalizedInput,
    reason:
      'Voice confirmation must authorize Master Override (for example: "CONFIRM MASTER OVERRIDE 512-568-4013").',
  };
}

export function detectActiveConversations(conversations: ActiveConversationSession[]): {
  liveCalls: ActiveConversationSession[];
  liveTexts: ActiveConversationSession[];
  totalLive: number;
  recommendedScope: MasterOverrideTriggerScope;
} {
  const liveCalls = conversations.filter((c) => c.channel === 'phone-call' && c.status === 'live');
  const liveTexts = conversations.filter((c) => c.channel === 'text-messaging' && c.status === 'live');
  const totalLive = liveCalls.length + liveTexts.length;

  let recommendedScope: MasterOverrideTriggerScope = 'line-512-568-4013';
  if (liveCalls.length > 0 && liveTexts.length > 0) {
    recommendedScope = 'dual-conversation';
  } else if (liveCalls.length > 0) {
    recommendedScope = 'phone-call-conversation';
  } else if (liveTexts.length > 0) {
    recommendedScope = 'text-messaging-conversation';
  }

  return {
    liveCalls,
    liveTexts,
    totalLive,
    recommendedScope,
  };
}

export function applyConversationMasterOverride(
  conversations: ActiveConversationSession[],
  targetChannels: ConversationChannel[],
  overrideMeta: {
    overrideId: string;
    directive: string;
    timestamp: string;
  }
): {
  updatedConversations: ActiveConversationSession[];
  intercepted: InterceptedConversationMeta[];
} {
  const targetSet = new Set<ConversationChannel>(targetChannels);
  const intercepted: InterceptedConversationMeta[] = [];

  const updatedConversations = conversations.map((session) => {
    if (!targetSet.has(session.channel)) {
      return session;
    }

    if (session.status !== 'live') {
      return session;
    }

    intercepted.push({
      id: session.id,
      channel: session.channel,
      participant: session.participant,
      previousSummary: session.lastActivityText,
    });

    return {
      ...session,
      status: 'overridden' as const,
      overriddenAt: overrideMeta.timestamp,
      overrideId: overrideMeta.overrideId,
      messageCount: session.messageCount + 1,
      lastActivityText: `[MASTER OVERRIDE ${overrideMeta.overrideId}]: ${overrideMeta.directive}`,
    };
  });

  return {
    updatedConversations,
    intercepted,
  };
}

export function buildMasterOverrideSpokenAnnouncement(params: {
  phoneLine: string;
  scope: MasterOverrideTriggerScope;
  interceptedCount: number;
  channelsLabel: string;
}): string {
  const formatted = formatFortressLine(params.phoneLine);
  const spokenLine =
    formatted === FORTRESS_PHONE_DISPLAY ? '5 1 2, 5 6 8, 4 0 1 3' : formatted;

  if (params.interceptedCount > 0) {
    return `Master Override Confirmed with Voice Verification on line ${spokenLine}. Active ${params.channelsLabel} conversation control seized across ${params.interceptedCount} channel${
      params.interceptedCount === 1 ? '' : 's'
    } under Commander Jon William Brammer. Post-quantum AES-256-GCM and Signal encryption locked.`;
  }

  return `Master Override Confirmed with Voice Verification for secure line ${spokenLine}. All channels locked under Commander Jon William Brammer sovereign command.`;
}
