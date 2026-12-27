export type SignalChannelCategory =
  | 'voice-fortress'
  | 'voice-aes'
  | 'ai-core'
  | 'social-shield'
  | 'radar-uplink'
  | 'comms-gateway';

export type SignalChannelStatus = 'active' | 'rekeying' | 'verified';

export interface SignalChannelState {
  channelId: string;
  name: string;
  endpointLabel: string;
  category: SignalChannelCategory;
  protocolSpec: string;
  sessionId: string;
  identityKeyFingerprint: string;
  signedPreKeyId: string;
  ephemeralKeyFingerprint: string;
  rootKeyFingerprint: string;
  safetyNumber: string;
  sendChainIndex: number;
  recvChainIndex: number;
  ratchetEpoch: number;
  forwardSecrecyArmed: boolean;
  postCompromiseRecovery: boolean;
  safetyVerified: boolean;
  status: SignalChannelStatus;
  lastRotatedAt: string;
  lastMessageAt?: string;
}

export interface SignalCryptoEnvelope {
  protocol: string;
  channelId: string;
  channelName: string;
  sessionId: string;
  messageNumber: number;
  ratchetEpoch: number;
  ephemeralPublicKeyPem: string;
  identityPublicKeyPem: string;
  ed25519Signature: string;
  saltHex: string;
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
  hmacSha512: string;
  sha256: string;
  safetyNumber: string;
  sealedAt: string;
}

export interface SignalPacketRecord {
  id: string;
  channelId: string;
  channelName: string;
  recipientLabel: string;
  messageNumber: number;
  ratchetEpoch: number;
  sealedAt: string;
  wireText: string;
  envelope: SignalCryptoEnvelope;
  verified?: boolean;
  verifiedAt?: string;
  decryptedPlaintext?: string;
}

export const SIGNAL_PROTOCOL_SPEC =
  'Signal X3DH + Double Ratchet (X25519 · Ed25519 · HKDF-SHA256 · AES-256-GCM · HMAC-SHA512)';

export const SIGNAL_CHANNELS_STORAGE_KEY = 'apex_signal_protocol_channels';
export const SIGNAL_PACKETS_STORAGE_KEY = 'apex_signal_protocol_packets';
export const SIGNAL_UPDATED_EVENT = 'apex-signal-protocol-updated';

export const DEFAULT_SIGNAL_CHANNELS: SignalChannelState[] = [
  {
    channelId: 'fortress-512-568-4013',
    name: 'Fortress Primary Voice & Override',
    endpointLabel: '512-568-4013',
    category: 'voice-fortress',
    protocolSpec: SIGNAL_PROTOCOL_SPEC,
    sessionId: 'SIG-X3DH-5125684013-01',
    identityKeyFingerprint: 'X25519:9F4A-8C12-77B1-4E09',
    signedPreKeyId: 'SPK-4013-A1',
    ephemeralKeyFingerprint: 'EK:2C81-51E4-D093',
    rootKeyFingerprint: 'RK:7A14-90F2-B8C3',
    safetyNumber: '84920 11743 55291 04827 66310 92481 30194 77420 51908 63214 88102 49017',
    sendChainIndex: 0,
    recvChainIndex: 0,
    ratchetEpoch: 1,
    forwardSecrecyArmed: true,
    postCompromiseRecovery: true,
    safetyVerified: true,
    status: 'verified',
    lastRotatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    channelId: 'quantum-512-527-4086',
    name: 'Secondary AES-256 Direct Line',
    endpointLabel: '512-527-4086',
    category: 'voice-aes',
    protocolSpec: SIGNAL_PROTOCOL_SPEC,
    sessionId: 'SIG-X3DH-5125274086-02',
    identityKeyFingerprint: 'X25519:4B19-E2D8-31A0-9C52',
    signedPreKeyId: 'SPK-4086-B2',
    ephemeralKeyFingerprint: 'EK:6D02-88FA-19C4',
    rootKeyFingerprint: 'RK:3E88-12D4-C901',
    safetyNumber: '31048 77219 64012 90845 12734 56091 84320 19475 62810 47392 91045 28371',
    sendChainIndex: 0,
    recvChainIndex: 0,
    ratchetEpoch: 1,
    forwardSecrecyArmed: true,
    postCompromiseRecovery: true,
    safetyVerified: true,
    status: 'active',
    lastRotatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    channelId: 'hydra-gemini-4-h2',
    name: 'Hydra Multi-Headed × Gemini 4 H2',
    endpointLabel: '4-Head Core Engine',
    category: 'ai-core',
    protocolSpec: SIGNAL_PROTOCOL_SPEC,
    sessionId: 'SIG-X3DH-HYDRA-H2-03',
    identityKeyFingerprint: 'X25519:7D55-A90E-6F11-23B8',
    signedPreKeyId: 'SPK-HYDRA-C3',
    ephemeralKeyFingerprint: 'EK:9E40-37A1-44F9',
    rootKeyFingerprint: 'RK:5C91-40A7-88E2',
    safetyNumber: '52910 88431 20947 61538 74029 19384 60251 83749 12056 49821 73504 61928',
    sendChainIndex: 0,
    recvChainIndex: 0,
    ratchetEpoch: 1,
    forwardSecrecyArmed: true,
    postCompromiseRecovery: true,
    safetyVerified: true,
    status: 'verified',
    lastRotatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    channelId: 'facebook-messenger-shield',
    name: 'Facebook & Messenger Shield',
    endpointLabel: 'Messenger / Facebook E2EE',
    category: 'social-shield',
    protocolSpec: SIGNAL_PROTOCOL_SPEC,
    sessionId: 'SIG-X3DH-SOCIAL-04',
    identityKeyFingerprint: 'X25519:1A83-C492-5E07-8F61',
    signedPreKeyId: 'SPK-SOC-D4',
    ephemeralKeyFingerprint: 'EK:5B19-C720-81E3',
    rootKeyFingerprint: 'RK:9A20-65F1-3D44',
    safetyNumber: '40291 63854 91720 38461 50927 81436 27590 64183 95204 17638 42915 80372',
    sendChainIndex: 0,
    recvChainIndex: 0,
    ratchetEpoch: 1,
    forwardSecrecyArmed: true,
    postCompromiseRecovery: true,
    safetyVerified: true,
    status: 'active',
    lastRotatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    channelId: 'tactical-radar-uplink',
    name: 'Tactical AES-256 Radar Telemetry',
    endpointLabel: 'Polar Perimeter Feed',
    category: 'radar-uplink',
    protocolSpec: SIGNAL_PROTOCOL_SPEC,
    sessionId: 'SIG-X3DH-RADAR-05',
    identityKeyFingerprint: 'X25519:8C41-0F7B-92D3-5A18',
    signedPreKeyId: 'SPK-RDR-E5',
    ephemeralKeyFingerprint: 'EK:1F74-20B8-66C9',
    rootKeyFingerprint: 'RK:2F63-89C0-4A77',
    safetyNumber: '73829 40156 82914 60372 91845 27031 54962 18307 46295 80143 69270 35814',
    sendChainIndex: 0,
    recvChainIndex: 0,
    ratchetEpoch: 1,
    forwardSecrecyArmed: true,
    postCompromiseRecovery: true,
    safetyVerified: true,
    status: 'active',
    lastRotatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    channelId: 'ein-gov-gateway',
    name: 'EIN 43-3387304 Secure Comms Gateway',
    endpointLabel: 'JBEG Sovereign Stream',
    category: 'comms-gateway',
    protocolSpec: SIGNAL_PROTOCOL_SPEC,
    sessionId: 'SIG-X3DH-EIN-06',
    identityKeyFingerprint: 'X25519:3E90-6B24-1C85-7D49',
    signedPreKeyId: 'SPK-EIN-F6',
    ephemeralKeyFingerprint: 'EK:4A88-93D1-07B2',
    rootKeyFingerprint: 'RK:6D41-77E5-90B8',
    safetyNumber: '19482 50376 74190 28643 61905 47281 83540 92617 30854 71492 56038 14729',
    sendChainIndex: 0,
    recvChainIndex: 0,
    ratchetEpoch: 1,
    forwardSecrecyArmed: true,
    postCompromiseRecovery: true,
    safetyVerified: true,
    status: 'verified',
    lastRotatedAt: '2026-12-16T08:00:00.000Z',
  },
];

/**
 * Formats a hex digest or numeric string into a standard 60-digit Signal Safety Number
 * (12 groups of 5 digits separated by spaces).
 */
export function formatSafetyNumberFromHex(hexInput: string): string {
  const cleanHex = String(hexInput || '').replace(/[^a-fA-F0-9]/g, '');
  const digits: string[] = [];
  for (let i = 0; i < 60; i += 1) {
    const ch = cleanHex[i % Math.max(1, cleanHex.length)] || '0';
    const nextCh = cleanHex[(i + 7) % Math.max(1, cleanHex.length)] || '5';
    const val = (parseInt(ch, 16) * 16 + parseInt(nextCh, 16) + i * 3) % 10;
    digits.push(String(val));
  }
  const groups: string[] = [];
  for (let g = 0; g < 60; g += 5) {
    groups.push(digits.slice(g, g + 5).join(''));
  }
  return groups.join(' ');
}

export function formatSignalWireBlock(envelope: SignalCryptoEnvelope): string {
  const json = JSON.stringify(envelope);
  let payload = '';
  if (typeof Buffer !== 'undefined') {
    payload = Buffer.from(json, 'utf8').toString('base64');
  } else {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    payload = btoa(binary);
  }
  const wrapped = payload.match(/.{1,68}/g)?.join('\n') || payload;
  return [
    '-----BEGIN APEX-SYNAPSE SIGNAL PROTOCOL E2EE PACKET-----',
    `Channel: ${envelope.channelName} (${envelope.channelId})`,
    `Session: ${envelope.sessionId} | Ratchet #${envelope.messageNumber} (Epoch ${envelope.ratchetEpoch})`,
    `Safety-Number: ${envelope.safetyNumber}`,
    `Cipher: ${envelope.protocol}`,
    '',
    wrapped,
    '-----END APEX-SYNAPSE SIGNAL PROTOCOL E2EE PACKET-----',
  ].join('\n');
}

export function parseSignalWireBlock(rawText: string): SignalCryptoEnvelope {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    throw new Error('Paste a Signal Protocol E2EE packet block before decrypting.');
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !l.startsWith('-----BEGIN ') &&
        !l.startsWith('-----END ') &&
        !l.startsWith('Channel:') &&
        !l.startsWith('Session:') &&
        !l.startsWith('Safety-Number:') &&
        !l.startsWith('Cipher:')
    );

  const b64 = lines.join('');
  if (!b64) {
    throw new Error('No encoded Signal payload found inside packet block.');
  }

  let parsed: SignalCryptoEnvelope;
  try {
    let decodedJson = '';
    if (typeof Buffer !== 'undefined') {
      decodedJson = Buffer.from(b64, 'base64').toString('utf8');
    } else {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) {
        arr[i] = bin.charCodeAt(i);
      }
      decodedJson = new TextDecoder().decode(arr);
    }
    parsed = JSON.parse(decodedJson) as SignalCryptoEnvelope;
  } catch {
    throw new Error('Unable to decode Signal Protocol E2EE packet.');
  }

  if (
    !parsed ||
    !parsed.ciphertextBase64 ||
    !parsed.ivHex ||
    !parsed.authTagHex ||
    !parsed.hmacSha512
  ) {
    throw new Error('Signal wire packet is missing required Double Ratchet cipher fields.');
  }
  return parsed;
}

export function advanceChannelRatchetState(
  channels: SignalChannelState[],
  channelId: string,
  updates: {
    sessionId?: string;
    identityKeyFingerprint?: string;
    signedPreKeyId?: string;
    ephemeralKeyFingerprint?: string;
    rootKeyFingerprint?: string;
    safetyNumber?: string;
    messageNumber?: number;
    ratchetEpoch?: number;
    timestamp?: string;
    markVerified?: boolean;
  }
): SignalChannelState[] {
  const nowIso = updates.timestamp || new Date().toISOString();
  return channels.map((ch) => {
    if (ch.channelId !== channelId) return ch;
    return {
      ...ch,
      sessionId: updates.sessionId || ch.sessionId,
      identityKeyFingerprint: updates.identityKeyFingerprint || ch.identityKeyFingerprint,
      signedPreKeyId: updates.signedPreKeyId || ch.signedPreKeyId,
      ephemeralKeyFingerprint: updates.ephemeralKeyFingerprint || ch.ephemeralKeyFingerprint,
      rootKeyFingerprint: updates.rootKeyFingerprint || ch.rootKeyFingerprint,
      safetyNumber: updates.safetyNumber || ch.safetyNumber,
      sendChainIndex:
        typeof updates.messageNumber === 'number' ? updates.messageNumber : ch.sendChainIndex + 1,
      ratchetEpoch:
        typeof updates.ratchetEpoch === 'number' ? updates.ratchetEpoch : ch.ratchetEpoch,
      safetyVerified: updates.markVerified ?? ch.safetyVerified,
      status: updates.markVerified ? 'verified' : ch.status,
      lastMessageAt: nowIso,
    };
  });
}

export function filterSignalChannels(
  channels: SignalChannelState[],
  options: {
    statusFilter?: 'all' | SignalChannelStatus;
    searchQuery?: string;
  } = {}
): SignalChannelState[] {
  const { statusFilter = 'all', searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();

  return channels.filter((ch) => {
    if (statusFilter !== 'all' && ch.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      ch.name,
      ch.channelId,
      ch.endpointLabel,
      ch.sessionId,
      ch.identityKeyFingerprint,
      ch.safetyNumber,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function computeSignalCoverageStats(
  channels: SignalChannelState[],
  packets: SignalPacketRecord[]
): {
  totalChannels: number;
  protectedChannels: number;
  verifiedChannels: number;
  totalRatchetMessages: number;
  verifiedPackets: number;
  highestEpoch: number;
} {
  let protectedChannels = 0;
  let verifiedChannels = 0;
  let totalRatchetMessages = 0;
  let highestEpoch = 1;

  for (const ch of channels) {
    if (ch.forwardSecrecyArmed && ch.postCompromiseRecovery) {
      protectedChannels += 1;
    }
    if (ch.safetyVerified) {
      verifiedChannels += 1;
    }
    totalRatchetMessages += ch.sendChainIndex + ch.recvChainIndex;
    if (ch.ratchetEpoch > highestEpoch) {
      highestEpoch = ch.ratchetEpoch;
    }
  }

  return {
    totalChannels: channels.length,
    protectedChannels,
    verifiedChannels,
    totalRatchetMessages,
    verifiedPackets: packets.filter((p) => p.verified).length,
    highestEpoch,
  };
}
