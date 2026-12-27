import {
  CallOverrideEvent,
  FORTRESS_CIPHER_SUITE,
  FORTRESS_PHONE_DISPLAY,
  isFortressLine5125684013,
} from './voiceOverride';

export type RadarContactStatus = 'incoming' | 'locked' | 'verified' | 'quarantined';
export type RadarFilterMode = 'all' | 'incoming' | 'fortress' | 'verified' | 'quarantined';

export interface RadarContact {
  id: string;
  callsign: string;
  line: string;
  direction: 'incoming' | 'outgoing' | 'standby';
  cipherSuite: string;
  status: RadarContactStatus;
  bearingDeg: number;
  rangeNorm: number; // 0.14 (center core) .. 0.92 (outer perimeter)
  signalDbm: number;
  latencyMs: number;
  sessionKeyId?: string;
  lastSeenAt: string;
  logEventId?: string;
}

export const SECONDARY_AES_LINE = '512-527-4086';

export const SEED_RADAR_CONTACTS: RadarContact[] = [
  {
    id: 'radar-seed-5125684013',
    callsign: 'FORTRESS-PRIMARY-01',
    line: FORTRESS_PHONE_DISPLAY,
    direction: 'incoming',
    cipherSuite: FORTRESS_CIPHER_SUITE,
    status: 'verified',
    bearingDeg: 38,
    rangeNorm: 0.28,
    signalDbm: -41,
    latencyMs: 9,
    sessionKeyId: 'PQC-5125684013-CORE',
    lastSeenAt: 'Active Uplink',
  },
  {
    id: 'radar-seed-5125274086',
    callsign: 'QUANTUM-RELAY-02',
    line: SECONDARY_AES_LINE,
    direction: 'incoming',
    cipherSuite: 'AES-256-GCM + SHA-256',
    status: 'locked',
    bearingDeg: 132,
    rangeNorm: 0.48,
    signalDbm: -49,
    latencyMs: 14,
    sessionKeyId: 'AES256-5125274086-SYNC',
    lastSeenAt: 'Active Relay',
  },
  {
    id: 'radar-seed-ein-gateway',
    callsign: 'JBEG-GOV-GATEWAY',
    line: FORTRESS_PHONE_DISPLAY,
    direction: 'standby',
    cipherSuite: 'AES-256-GCM + EIN-43-3387304',
    status: 'verified',
    bearingDeg: 224,
    rangeNorm: 0.62,
    signalDbm: -53,
    latencyMs: 18,
    sessionKeyId: 'GOV-433387304-ANCHOR',
    lastSeenAt: 'Standby Watch',
  },
  {
    id: 'radar-seed-hydra-h2',
    callsign: 'HYDRA-H2-UPLINK',
    line: SECONDARY_AES_LINE,
    direction: 'outgoing',
    cipherSuite: 'AES-256-GCM + Gemini-4-H2',
    status: 'locked',
    bearingDeg: 306,
    rangeNorm: 0.74,
    signalDbm: -57,
    latencyMs: 22,
    sessionKeyId: 'HYDRA-4H-ENVELOPE',
    lastSeenAt: 'Telemetry Lock',
  },
];

/**
 * Converts a compass bearing (0° = North/up, clockwise) and normalized range [0..1]
 * into 2D Cartesian coordinates centered at (cx, cy).
 */
export function polarToCartesian(
  cx: number,
  cy: number,
  maxRadius: number,
  bearingDeg: number,
  rangeNorm: number
): { x: number; y: number } {
  const clampedRange = Math.max(0.05, Math.min(0.96, rangeNorm));
  const rad = ((bearingDeg - 90) * Math.PI) / 180;
  const r = clampedRange * maxRadius;
  return {
    x: cx + Math.cos(rad) * r,
    y: cy + Math.sin(rad) * r,
  };
}

/**
 * Computes clockwise angular distance behind the radar sweep beam in degrees [0, 360).
 */
export function angularDeltaDeg(sweepDeg: number, targetDeg: number): number {
  const normalizedSweep = ((sweepDeg % 360) + 360) % 360;
  const normalizedTarget = ((targetDeg % 360) + 360) % 360;
  return (normalizedSweep - normalizedTarget + 360) % 360;
}

/**
 * Computes phosphor persistence intensity [0.28..1.0] as the sweep passes over a contact.
 */
export function computeBlipIntensity(
  sweepDeg: number,
  bearingDeg: number,
  trailSpanDeg = 90
): number {
  const delta = angularDeltaDeg(sweepDeg, bearingDeg);
  if (delta <= trailSpanDeg) {
    const decay = 1 - delta / trailSpanDeg;
    return Number((0.28 + 0.72 * decay).toFixed(3));
  }
  return 0.28;
}

function deterministicHash(seedText: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mapCallLogToRadarContact(
  event: CallOverrideEvent,
  index: number
): RadarContact {
  const isFortress = isFortressLine5125684013(event.line);
  const hash = deterministicHash(`${event.id}:${event.cryptoEnvelope?.sessionKeyId || index}`);
  const bearingDeg = (hash % 340) + 10;
  const baseRange = isFortress ? 0.22 : 0.45;
  const rangeNorm = Number((baseRange + ((hash >> 8) % 35) / 100).toFixed(2));

  let status: RadarContactStatus = event.direction === 'incoming' ? 'incoming' : 'locked';
  if (event.verification?.verified) {
    status = 'verified';
  }

  return {
    id: `log-${event.id}`,
    callsign: `${event.direction === 'incoming' ? 'IN' : 'OUT'}-${event.line}`,
    line: event.line,
    direction: event.direction,
    cipherSuite: event.cryptoEnvelope?.cipherSuite || FORTRESS_CIPHER_SUITE,
    status,
    bearingDeg,
    rangeNorm,
    signalDbm: -(38 + (hash % 24)),
    latencyMs: 8 + (hash % 19),
    sessionKeyId: event.cryptoEnvelope?.sessionKeyId,
    lastSeenAt: event.timestamp,
    logEventId: event.id,
  };
}

export function mergeRadarContacts(
  manualContacts: RadarContact[],
  callLogs: CallOverrideEvent[],
  quarantinedIds: Record<string, boolean> = {}
): RadarContact[] {
  const mappedLogs = callLogs.slice(0, 12).map((evt, idx) => mapCallLogToRadarContact(evt, idx));
  const combined = [...mappedLogs, ...manualContacts];
  const seenIds = new Set<string>();
  const deduped: RadarContact[] = [];

  for (const contact of combined) {
    if (seenIds.has(contact.id)) continue;
    seenIds.add(contact.id);
    deduped.push(
      quarantinedIds[contact.id]
        ? { ...contact, status: 'quarantined' }
        : contact
    );
  }

  return deduped;
}

export function filterRadarContacts(
  contacts: RadarContact[],
  options: { filterMode: RadarFilterMode; searchQuery?: string }
): RadarContact[] {
  const query = (options.searchQuery || '').trim().toLowerCase();

  return contacts.filter((contact) => {
    if (options.filterMode === 'incoming' && contact.direction !== 'incoming' && contact.status !== 'incoming') {
      return false;
    }
    if (options.filterMode === 'fortress' && !isFortressLine5125684013(contact.line)) {
      return false;
    }
    if (options.filterMode === 'verified' && contact.status !== 'verified') {
      return false;
    }
    if (options.filterMode === 'quarantined' && contact.status !== 'quarantined') {
      return false;
    }

    if (!query) return true;

    const haystack = [
      contact.callsign,
      contact.line,
      contact.cipherSuite,
      contact.sessionKeyId || '',
      contact.status,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

export function createSimulatedIncomingProbe(
  targetLine: string,
  sequenceIndex: number
): RadarContact {
  const isFortress = isFortressLine5125684013(targetLine);
  const bearingDeg = (sequenceIndex * 67 + (isFortress ? 18 : 112)) % 360;
  const rangeNorm = isFortress
    ? Number((0.22 + ((sequenceIndex * 7) % 20) / 100).toFixed(2))
    : Number((0.48 + ((sequenceIndex * 11) % 28) / 100).toFixed(2));
  const suffix = String(1000 + ((sequenceIndex * 137) % 9000));

  return {
    id: `probe-${Date.now()}-${sequenceIndex}`,
    callsign: isFortress ? `INCOMING-5125684013-#${sequenceIndex + 1}` : `INCOMING-AES256-#${sequenceIndex + 1}`,
    line: isFortress ? FORTRESS_PHONE_DISPLAY : targetLine,
    direction: 'incoming',
    cipherSuite: isFortress ? FORTRESS_CIPHER_SUITE : 'AES-256-GCM + SHA-256',
    status: 'incoming',
    bearingDeg,
    rangeNorm,
    signalDbm: isFortress ? -40 : -52,
    latencyMs: isFortress ? 11 : 17,
    sessionKeyId: isFortress ? `PQC-PROBE-${suffix}` : `AES256-PROBE-${suffix}`,
    lastSeenAt: new Date().toLocaleTimeString(),
  };
}

export function computeRadarStats(contacts: RadarContact[]): {
  total: number;
  incomingCount: number;
  fortressCount: number;
  secondaryCount: number;
  verifiedCount: number;
  quarantinedCount: number;
} {
  let incomingCount = 0;
  let fortressCount = 0;
  let secondaryCount = 0;
  let verifiedCount = 0;
  let quarantinedCount = 0;

  for (const c of contacts) {
    if (c.direction === 'incoming' || c.status === 'incoming') incomingCount += 1;
    if (isFortressLine5125684013(c.line)) fortressCount += 1;
    if (c.line.includes(SECONDARY_AES_LINE)) secondaryCount += 1;
    if (c.status === 'verified') verifiedCount += 1;
    if (c.status === 'quarantined') quarantinedCount += 1;
  }

  return {
    total: contacts.length,
    incomingCount,
    fortressCount,
    secondaryCount,
    verifiedCount,
    quarantinedCount,
  };
}
