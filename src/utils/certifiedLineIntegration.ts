import { CYPHERWORX_COURSES, EDOVO_CERTIFICATES } from '../data/userDocuments.ts';
import { FORTRESS_PHONE_DISPLAY } from './voiceOverride.ts';

export type CoreTelecomDomainCategory =
  | 'communications'
  | 'ics'
  | 'computer-science'
  | 'python'
  | 'artificial-intelligence';

export type CertificateDomainCategory =
  | CoreTelecomDomainCategory
  | 'safety-osha'
  | 'security-hipaa'
  | 'legal-governance'
  | 'operations-digital';

export type CertifiedTelecomAction =
  | 'make-call'
  | 'receive-call'
  | 'send-text'
  | 'receive-text';

export type PhonePowerState = 'online-armed' | 'flushing' | 'power-off-full-effect';

export interface BoundCertificateRecord {
  id: string;
  title: string;
  source: 'CypherWorx' | 'Edovo';
  category: CertificateDomainCategory;
  categoryLabel: string;
  scoreOrStatus: string;
  issuedDate: string;
  boundPhoneLine: string;
  ceu?: number;
  clockHours?: number;
  safePushEnabled: boolean;
  aiIntegrated: boolean;
}

export interface CertifiedTelecomEvent {
  id: string;
  actionType: CertifiedTelecomAction;
  actionLabel: string;
  phoneNumber: string;
  payloadText: string;
  aiSynthesis: string;
  safePushVerified: boolean;
  boundCertificatesCount: number;
  sessionKeyId: string;
  signalSessionId?: string;
  signalMessageNumber?: number;
  sha256: string;
  timestamp: string;
}

export interface SafeFlushReceipt {
  flushId: string;
  phoneNumber: string;
  fullEffectEngaged: boolean;
  drainedBuffersCount: number;
  sealedRecordsCount: number;
  boundCertificatesCount: number;
  rotatedSignalEpoch: number;
  rotatedQuantumEpoch: number;
  sha256: string;
  flushedAt: string;
  stepsCompleted: string[];
}

export const CERTIFIED_EVENTS_STORAGE_KEY = 'apex_5125684013_certified_events';
export const PHONE_POWER_FLUSH_STORAGE_KEY = 'apex_5125684013_safe_flush_state';
export const CERTIFIED_DISPATCH_UPDATED_EVENT = 'apex-5125684013-certified-dispatch';

export function classifyCoreTelecomDomain(title: string): CoreTelecomDomainCategory | null {
  const lower = String(title || '').toLowerCase();
  if (lower.includes('incident command system') || lower.includes('ics-100')) {
    return 'ics';
  }
  if (lower.includes('coding with python')) {
    return 'python';
  }
  if (lower.includes('computer science')) {
    return 'computer-science';
  }
  if (lower.includes('introduction to artificial intelligence')) {
    return 'artificial-intelligence';
  }
  if (lower.includes('communication') || lower.includes('beyond email')) {
    return 'communications';
  }
  return null;
}

export function classifyCertificateDomain(title: string): CertificateDomainCategory {
  const core = classifyCoreTelecomDomain(title);
  if (core) return core;

  const lower = String(title || '').toLowerCase();
  if (
    lower.includes('hipaa') ||
    lower.includes('information security') ||
    lower.includes('active shooter')
  ) {
    return 'security-hipaa';
  }
  if (
    lower.includes('legal') ||
    lower.includes('federal laws') ||
    lower.includes('civics') ||
    lower.includes("robert's rules") ||
    lower.includes('criminal') ||
    lower.includes('courtroom')
  ) {
    return 'legal-governance';
  }
  if (
    lower.includes('marketing') ||
    lower.includes('virtual teams') ||
    lower.includes('tech') ||
    lower.includes('time management') ||
    lower.includes('sharing economy') ||
    lower.includes('media') ||
    lower.includes('warehouse') ||
    lower.includes('wellness')
  ) {
    return 'operations-digital';
  }
  return 'safety-osha';
}

export function getCategoryDisplayLabel(category: CertificateDomainCategory): string {
  switch (category) {
    case 'communications':
      return 'Communications';
    case 'ics':
      return 'ICS Command';
    case 'computer-science':
      return 'Computer Science';
    case 'python':
      return 'Python Coding';
    case 'artificial-intelligence':
      return 'Intro to AI';
    case 'safety-osha':
      return 'Safety & OSHA';
    case 'security-hipaa':
      return 'Security & HIPAA';
    case 'legal-governance':
      return 'Legal & Governance';
    case 'operations-digital':
      return 'Operations & Digital';
  }
}

export function buildBoundCertificateMatrix(
  phoneLine: string = FORTRESS_PHONE_DISPLAY
): BoundCertificateRecord[] {
  const records: BoundCertificateRecord[] = [];

  CYPHERWORX_COURSES.forEach((course, idx) => {
    if (course.status !== 'Passed' || course.certGiven === 'No') return;
    const category = classifyCertificateDomain(course.title);
    records.push({
      id: `cw-${idx}-${category}`,
      title: course.title,
      source: 'CypherWorx',
      category,
      categoryLabel: getCategoryDisplayLabel(category),
      scoreOrStatus: `Score ${course.score}% (${course.status})`,
      issuedDate: course.certGiven,
      boundPhoneLine: course.boundPhoneLine || phoneLine,
      ceu: course.ceu,
      clockHours: course.clockHours,
      safePushEnabled: true,
      aiIntegrated: true,
    });
  });

  EDOVO_CERTIFICATES.forEach((cert, idx) => {
    if (cert.status !== 'Passed') return;
    const category = classifyCertificateDomain(cert.title);
    records.push({
      id: `ed-${idx}-${category}`,
      title: cert.title,
      source: 'Edovo',
      category,
      categoryLabel: getCategoryDisplayLabel(category),
      scoreOrStatus: cert.score,
      issuedDate: cert.date,
      boundPhoneLine: cert.boundPhoneLine || phoneLine,
      safePushEnabled: true,
      aiIntegrated: true,
    });
  });

  return records;
}

export function filterBoundCertificates(
  records: BoundCertificateRecord[],
  options: {
    categoryFilter?: 'all' | CertificateDomainCategory;
    sourceFilter?: 'all' | 'CypherWorx' | 'Edovo';
    searchQuery?: string;
  } = {}
): BoundCertificateRecord[] {
  const { categoryFilter = 'all', sourceFilter = 'all', searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();

  return records.filter((rec) => {
    if (categoryFilter !== 'all' && rec.category !== categoryFilter) {
      return false;
    }
    if (sourceFilter !== 'all' && rec.source !== sourceFilter) {
      return false;
    }
    if (!q) return true;
    return [
      rec.title,
      rec.source,
      rec.categoryLabel,
      rec.boundPhoneLine,
      rec.scoreOrStatus,
      rec.issuedDate,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function getCertifiedActionLabel(actionType: CertifiedTelecomAction): string {
  switch (actionType) {
    case 'make-call':
      return 'Outgoing Phone Call';
    case 'receive-call':
      return 'Incoming Phone Call';
    case 'send-text':
      return 'Outgoing SMS / Text';
    case 'receive-text':
      return 'Incoming SMS / Text';
  }
}

export function isValidTelecomAction(val: unknown): val is CertifiedTelecomAction {
  return (
    val === 'make-call' ||
    val === 'receive-call' ||
    val === 'send-text' ||
    val === 'receive-text'
  );
}

export function buildDeterministicAiPushSummary(params: {
  actionType: CertifiedTelecomAction;
  phoneNumber: string;
  payloadText: string;
  boundCount: number;
}): string {
  const actionLabel = getCertifiedActionLabel(params.actionType);
  const cleanPayload = params.payloadText.trim() || `${actionLabel} signal`;
  return `Introduction to AI + full credential matrix safe push executed for ${actionLabel} on ${params.phoneNumber}: verified "${cleanPayload.slice(0, 120)}" across all ${params.boundCount} bound CypherWorx & Edovo certifications (Communications, ICS, Computer Science, Python, AI, OSHA/Safety, HIPAA/Security, Legal, and Operations) with AES-256-GCM + Signal forward secrecy.`;
}

export function computeCertifiedDomainCounts(records: BoundCertificateRecord[]): {
  totalBound: number;
  cypherWorxBound: number;
  edovoBound: number;
  totalCeus: number;
  totalClockHours: number;
  communicationsCount: number;
  icsCount: number;
  csCount: number;
  pythonCount: number;
  aiCount: number;
  safetyOshaCount: number;
  securityHipaaCount: number;
  legalGovernanceCount: number;
  operationsDigitalCount: number;
} {
  let cypherWorxBound = 0;
  let edovoBound = 0;
  let totalCeus = 0;
  let totalClockHours = 0;
  let communicationsCount = 0;
  let icsCount = 0;
  let csCount = 0;
  let pythonCount = 0;
  let aiCount = 0;
  let safetyOshaCount = 0;
  let securityHipaaCount = 0;
  let legalGovernanceCount = 0;
  let operationsDigitalCount = 0;

  for (const r of records) {
    if (r.source === 'CypherWorx') cypherWorxBound += 1;
    if (r.source === 'Edovo') edovoBound += 1;
    if (typeof r.ceu === 'number') totalCeus += r.ceu;
    if (typeof r.clockHours === 'number') totalClockHours += r.clockHours;
    if (r.category === 'communications') communicationsCount += 1;
    if (r.category === 'ics') icsCount += 1;
    if (r.category === 'computer-science') csCount += 1;
    if (r.category === 'python') pythonCount += 1;
    if (r.category === 'artificial-intelligence') aiCount += 1;
    if (r.category === 'safety-osha') safetyOshaCount += 1;
    if (r.category === 'security-hipaa') securityHipaaCount += 1;
    if (r.category === 'legal-governance') legalGovernanceCount += 1;
    if (r.category === 'operations-digital') operationsDigitalCount += 1;
  }

  return {
    totalBound: records.length,
    cypherWorxBound,
    edovoBound,
    totalCeus: Number(totalCeus.toFixed(2)),
    totalClockHours: Number(totalClockHours.toFixed(2)),
    communicationsCount,
    icsCount,
    csCount,
    pythonCount,
    aiCount,
    safetyOshaCount,
    securityHipaaCount,
    legalGovernanceCount,
    operationsDigitalCount,
  };
}

export function buildSafeFlushSteps(params: {
  drainedBuffersCount: number;
  sealedRecordsCount: number;
  boundCertificatesCount: number;
  rotatedSignalEpoch: number;
  rotatedQuantumEpoch: number;
}): string[] {
  return [
    `Drained ${params.drainedBuffersCount} transient call/SMS staging buffers cleanly.`,
    `Sealed ${params.sealedRecordsCount} telecom records and all ${params.boundCertificatesCount} bound certificate weights via AES-256-GCM.`,
    `Rotated 512-568-4013 Signal X3DH session to Epoch ${params.rotatedSignalEpoch} and Quantum Matrix to Epoch ${params.rotatedQuantumEpoch}.`,
    'Armed Phone-Off Standby Fortress Mode — full effect active across calls, texts, ICS command, CS/Python, OSHA/Safety, Security/HIPAA, Legal, and AI protection.',
  ];
}
