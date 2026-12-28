import { sha256HexSync } from './cryptoMinerCore.ts';
import { verifyBurnNoticeChain } from './burnNoticeCore.ts';

export const AGENCY_BURN_STORAGE_KEY = 'apex_agency_burn_noticer_state_v1';
export const AGENCY_BURN_ACTIVE_KEY = 'apex_agency_burn_noticer_active_v1';
export const AGENCY_BURN_LIVE_PREFS_KEY = 'apex_agency_burn_noticer_prefs_v1';
export const AGENCY_BURN_BROADCAST_CHANNEL = 'apex_agency_burn_noticer_live_v1';
export const AGENCY_BURN_GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';
export const AGENCY_BURN_AUTHORITY_LINE = '512-568-4013';
export const AGENCY_BURN_DEFAULT_OFFICER = 'Commander Jon William Brammer';
export const AGENCY_BURN_DEFAULT_EIN = '43-3387304';

export type AgencySectorId =
  | 'internal'
  | 'intelligence'
  | 'law-enforcement'
  | 'cyber-defense'
  | 'financial-regulatory'
  | 'safety-infra'
  | 'international';

export interface AgencySectorMeta {
  id: AgencySectorId;
  label: string;
  shortLabel: string;
  description: string;
}

export const AGENCY_SECTORS: ReadonlyArray<AgencySectorMeta> = [
  {
    id: 'internal',
    label: 'Internal Desks',
    shortLabel: 'Internal',
    description: 'Core workspace command, custody, operations, and governance desks.',
  },
  {
    id: 'intelligence',
    label: 'Intelligence Community',
    shortLabel: 'Intel',
    description: 'National intelligence, signals, geospatial, and reconnaissance offices.',
  },
  {
    id: 'law-enforcement',
    label: 'Law Enforcement',
    shortLabel: 'Law Enf.',
    description: 'Federal investigation, justice, border, and protective services.',
  },
  {
    id: 'cyber-defense',
    label: 'Cyber & Defense',
    shortLabel: 'Cyber/Def',
    description: 'Defense command, homeland security, and cyber infrastructure units.',
  },
  {
    id: 'financial-regulatory',
    label: 'Financial & Regulatory',
    shortLabel: 'Fin/Reg',
    description: 'Treasury, sanctions, tax, securities, consumer, and telecom regulators.',
  },
  {
    id: 'safety-infra',
    label: 'Safety & Infrastructure',
    shortLabel: 'Safety',
    description: 'Emergency management, aviation, energy, health, and science agencies.',
  },
  {
    id: 'international',
    label: 'International Liaison',
    shortLabel: 'Intl',
    description: 'Cross-border law enforcement and multilateral liaison channels.',
  },
];

export type AgencyDeskId =
  // Internal Desks (8)
  | 'cyber-defense'
  | 'key-custody'
  | 'internal-ops'
  | 'legal-compliance'
  | 'vendor-watch'
  | 'field-comms'
  | 'privacy-office'
  | 'exec-oversight'
  // Intelligence Community (6)
  | 'odni'
  | 'cia'
  | 'nsa'
  | 'dia'
  | 'nro'
  | 'nga'
  // Law Enforcement (8)
  | 'fbi'
  | 'doj'
  | 'dea'
  | 'atf'
  | 'ice'
  | 'cbp'
  | 'usms'
  | 'usss'
  // Cyber & Defense (6)
  | 'dhs'
  | 'cisa'
  | 'dod'
  | 'cybercom'
  | 'disa'
  | 'darpa'
  // Financial & Regulatory (8)
  | 'treasury'
  | 'fincen'
  | 'ofac'
  | 'irs'
  | 'sec'
  | 'ftc'
  | 'fcc'
  | 'fdic'
  // Safety & Infrastructure (9)
  | 'fema'
  | 'uscg'
  | 'faa'
  | 'fda'
  | 'epa'
  | 'doe'
  | 'usda'
  | 'hhs'
  | 'nasa'
  // International Liaison (3)
  | 'interpol'
  | 'europol'
  | 'five-eyes';

export interface AgencyDeskMeta {
  id: AgencyDeskId;
  code: string;
  label: string;
  channel: string;
  sector: AgencySectorId;
  mission: string;
}

export const AGENCY_DESKS: ReadonlyArray<AgencyDeskMeta> = [
  // Internal Desks (8)
  {
    id: 'cyber-defense',
    code: 'CYB',
    label: 'Cyber Defense Desk',
    channel: 'SOC-Bridge',
    sector: 'internal',
    mission: 'Internal SOC triage, containment, and relay monitoring.',
  },
  {
    id: 'key-custody',
    code: 'KEY',
    label: 'Key & Credential Custody',
    channel: 'Vault-Queue',
    sector: 'internal',
    mission: 'Secret rotation, key revocation, and custody attestation.',
  },
  {
    id: 'internal-ops',
    code: 'OPS',
    label: 'Internal Operations',
    channel: 'Ops-Dispatch',
    sector: 'internal',
    mission: 'Operational continuity and dispatch coordination.',
  },
  {
    id: 'legal-compliance',
    code: 'LGL',
    label: 'Legal & Compliance',
    channel: 'Audit-Desk',
    sector: 'internal',
    mission: 'Policy review, retention holds, and audit readiness.',
  },
  {
    id: 'vendor-watch',
    code: 'VND',
    label: 'Vendor & Relay Watch',
    channel: 'Partner-Relay',
    sector: 'internal',
    mission: 'Third-party gateway and relay credential tracking.',
  },
  {
    id: 'field-comms',
    code: 'COM',
    label: 'Field Communications',
    channel: 'Comms-Line',
    sector: 'internal',
    mission: 'Dedicated line routing and bridge channel deprecation.',
  },
  {
    id: 'privacy-office',
    code: 'PRV',
    label: 'Data Privacy Office',
    channel: 'Privacy-Log',
    sector: 'internal',
    mission: 'Data exposure review and privacy governance holds.',
  },
  {
    id: 'exec-oversight',
    code: 'EXC',
    label: 'Executive Oversight',
    channel: 'Exec-Review',
    sector: 'internal',
    mission: 'Leadership sign-off and high-severity escalations.',
  },
  // Intelligence Community (6)
  {
    id: 'odni',
    code: 'ODNI',
    label: 'Office of the Director of National Intelligence',
    channel: 'IC-Watch',
    sector: 'intelligence',
    mission: 'Cross-community threat coordination directory entry.',
  },
  {
    id: 'cia',
    code: 'CIA',
    label: 'Central Intelligence Agency',
    channel: 'IC-Relay',
    sector: 'intelligence',
    mission: 'External intelligence liaison tracking entry.',
  },
  {
    id: 'nsa',
    code: 'NSA',
    label: 'National Security Agency',
    channel: 'SIGINT-Desk',
    sector: 'intelligence',
    mission: 'Cryptographic standards & cybersecurity liaison entry.',
  },
  {
    id: 'dia',
    code: 'DIA',
    label: 'Defense Intelligence Agency',
    channel: 'Def-Intel',
    sector: 'intelligence',
    mission: 'Defense intelligence coordination directory entry.',
  },
  {
    id: 'nro',
    code: 'NRO',
    label: 'National Reconnaissance Office',
    channel: 'Orbital-Log',
    sector: 'intelligence',
    mission: 'Reconnaissance relay advisory tracking entry.',
  },
  {
    id: 'nga',
    code: 'NGA',
    label: 'National Geospatial-Intelligence Agency',
    channel: 'GEOINT-Log',
    sector: 'intelligence',
    mission: 'Geospatial data advisory tracking entry.',
  },
  // Law Enforcement (8)
  {
    id: 'fbi',
    code: 'FBI',
    label: 'Federal Bureau of Investigation',
    channel: 'IC3-Track',
    sector: 'law-enforcement',
    mission: 'Cybercrime & incident notice reference entry.',
  },
  {
    id: 'doj',
    code: 'DOJ',
    label: 'Department of Justice',
    channel: 'Legal-Relay',
    sector: 'law-enforcement',
    mission: 'Justice & legal hold coordination directory entry.',
  },
  {
    id: 'dea',
    code: 'DEA',
    label: 'Drug Enforcement Administration',
    channel: 'Field-Desk',
    sector: 'law-enforcement',
    mission: 'Inter-agency law enforcement reference entry.',
  },
  {
    id: 'atf',
    code: 'ATF',
    label: 'Bureau of Alcohol, Tobacco, Firearms & Explosives',
    channel: 'Trace-Desk',
    sector: 'law-enforcement',
    mission: 'Regulatory enforcement advisory tracking entry.',
  },
  {
    id: 'ice',
    code: 'ICE',
    label: 'Immigration & Customs Enforcement',
    channel: 'HSI-Desk',
    sector: 'law-enforcement',
    mission: 'Homeland investigations advisory directory entry.',
  },
  {
    id: 'cbp',
    code: 'CBP',
    label: 'Customs & Border Protection',
    channel: 'Border-Log',
    sector: 'law-enforcement',
    mission: 'Port & customs security notice tracking entry.',
  },
  {
    id: 'usms',
    code: 'USMS',
    label: 'U.S. Marshals Service',
    channel: 'Marshals-Log',
    sector: 'law-enforcement',
    mission: 'Protective & fugitive liaison tracking entry.',
  },
  {
    id: 'usss',
    code: 'USSS',
    label: 'U.S. Secret Service',
    channel: 'Cyber-Fraud',
    sector: 'law-enforcement',
    mission: 'Financial cyber fraud liaison reference entry.',
  },
  // Cyber & Defense (6)
  {
    id: 'dhs',
    code: 'DHS',
    label: 'Department of Homeland Security',
    channel: 'Homeland-Hub',
    sector: 'cyber-defense',
    mission: 'Homeland incident coordination directory entry.',
  },
  {
    id: 'cisa',
    code: 'CISA',
    label: 'Cybersecurity & Infrastructure Security Agency',
    channel: 'Vuln-Alert',
    sector: 'cyber-defense',
    mission: 'Critical infrastructure & vulnerability advisory entry.',
  },
  {
    id: 'dod',
    code: 'DOD',
    label: 'Department of Defense',
    channel: 'Defense-Net',
    sector: 'cyber-defense',
    mission: 'Defense supply-chain advisory tracking entry.',
  },
  {
    id: 'cybercom',
    code: 'CYBER',
    label: 'U.S. Cyber Command',
    channel: 'Cyber-Ops',
    sector: 'cyber-defense',
    mission: 'Cyber defense operations reference entry.',
  },
  {
    id: 'disa',
    code: 'DISA',
    label: 'Defense Information Systems Agency',
    channel: 'STIG-Relay',
    sector: 'cyber-defense',
    mission: 'Defense systems security guideline tracking entry.',
  },
  {
    id: 'darpa',
    code: 'DARPA',
    label: 'Defense Advanced Research Projects Agency',
    channel: 'R&D-Watch',
    sector: 'cyber-defense',
    mission: 'Research program security advisory tracking entry.',
  },
  // Financial & Regulatory (8)
  {
    id: 'treasury',
    code: 'TREAS',
    label: 'U.S. Department of the Treasury',
    channel: 'Fin-Watch',
    sector: 'financial-regulatory',
    mission: 'Financial sector risk & incident directory entry.',
  },
  {
    id: 'fincen',
    code: 'FINCEN',
    label: 'Financial Crimes Enforcement Network',
    channel: 'AML-Log',
    sector: 'financial-regulatory',
    mission: 'AML/compliance notice tracking entry.',
  },
  {
    id: 'ofac',
    code: 'OFAC',
    label: 'Office of Foreign Assets Control',
    channel: 'Sanctions-Log',
    sector: 'financial-regulatory',
    mission: 'Sanctions screening & compliance hold entry.',
  },
  {
    id: 'irs',
    code: 'IRS',
    label: 'Internal Revenue Service',
    channel: 'Tax-Audit',
    sector: 'financial-regulatory',
    mission: 'EIN CP575E governance & tax compliance entry.',
  },
  {
    id: 'sec',
    code: 'SEC',
    label: 'Securities & Exchange Commission',
    channel: 'EDGAR-Watch',
    sector: 'financial-regulatory',
    mission: 'Cyber disclosure & market regulatory entry.',
  },
  {
    id: 'ftc',
    code: 'FTC',
    label: 'Federal Trade Commission',
    channel: 'Consumer-Log',
    sector: 'financial-regulatory',
    mission: 'Consumer protection & data breach advisory entry.',
  },
  {
    id: 'fcc',
    code: 'FCC',
    label: 'Federal Communications Commission',
    channel: 'Spectrum-Log',
    sector: 'financial-regulatory',
    mission: 'Telecom mitigation & spectrum compliance entry.',
  },
  {
    id: 'fdic',
    code: 'FDIC',
    label: 'Federal Deposit Insurance Corporation',
    channel: 'Bank-Watch',
    sector: 'financial-regulatory',
    mission: 'Banking sector incident advisory tracking entry.',
  },
  // Safety & Infrastructure (9)
  {
    id: 'fema',
    code: 'FEMA',
    label: 'Federal Emergency Management Agency',
    channel: 'Crisis-Line',
    sector: 'safety-infra',
    mission: 'Emergency response & continuity tracking entry.',
  },
  {
    id: 'uscg',
    code: 'USCG',
    label: 'U.S. Coast Guard',
    channel: 'Maritime-Log',
    sector: 'safety-infra',
    mission: 'Maritime & port cyber advisory tracking entry.',
  },
  {
    id: 'faa',
    code: 'FAA',
    label: 'Federal Aviation Administration',
    channel: 'Airspace-Log',
    sector: 'safety-infra',
    mission: 'Aviation safety & telecom advisory tracking entry.',
  },
  {
    id: 'fda',
    code: 'FDA',
    label: 'Food & Drug Administration',
    channel: 'MedDevice-Log',
    sector: 'safety-infra',
    mission: 'Medical device security advisory tracking entry.',
  },
  {
    id: 'epa',
    code: 'EPA',
    label: 'Environmental Protection Agency',
    channel: 'Water-Watch',
    sector: 'safety-infra',
    mission: 'Water & environmental infrastructure entry.',
  },
  {
    id: 'doe',
    code: 'DOE',
    label: 'Department of Energy',
    channel: 'Grid-Watch',
    sector: 'safety-infra',
    mission: 'Energy grid security advisory tracking entry.',
  },
  {
    id: 'usda',
    code: 'USDA',
    label: 'Department of Agriculture',
    channel: 'Food-Relay',
    sector: 'safety-infra',
    mission: 'Food supply-chain advisory tracking entry.',
  },
  {
    id: 'hhs',
    code: 'HHS',
    label: 'Department of Health & Human Services',
    channel: 'Health-ISAC',
    sector: 'safety-infra',
    mission: 'Healthcare cyber & HIPAA advisory tracking entry.',
  },
  {
    id: 'nasa',
    code: 'NASA',
    label: 'National Aeronautics & Space Administration',
    channel: 'Aero-Net',
    sector: 'safety-infra',
    mission: 'Aerospace telemetry advisory tracking entry.',
  },
  // International Liaison (3)
  {
    id: 'interpol',
    code: 'INTP',
    label: 'INTERPOL Liaison Desk',
    channel: 'Global-Notice',
    sector: 'international',
    mission: 'International law enforcement advisory entry.',
  },
  {
    id: 'europol',
    code: 'EUPOL',
    label: 'Europol EC3 Liaison Desk',
    channel: 'EU-Cyber',
    sector: 'international',
    mission: 'European cybercrime center advisory entry.',
  },
  {
    id: 'five-eyes',
    code: 'FVEY',
    label: 'Five Eyes Joint Liaison',
    channel: 'Coalition-Log',
    sector: 'international',
    mission: 'Multilateral coalition advisory tracking entry.',
  },
];

export const FEDERAL_CORE_AGENCY_IDS: ReadonlyArray<AgencyDeskId> = [
  'fbi',
  'cia',
  'nsa',
  'dhs',
  'cisa',
  'doj',
  'dod',
  'treasury',
];

export type AgencyBurnCategory =
  | 'credential-compromise'
  | 'access-revocation'
  | 'channel-burn'
  | 'endpoint-quarantine'
  | 'vendor-advisory'
  | 'compliance-hold';

export const AGENCY_BURN_CATEGORIES: ReadonlyArray<{
  id: AgencyBurnCategory;
  label: string;
}> = [
  { id: 'credential-compromise', label: 'Credential Compromise' },
  { id: 'access-revocation', label: 'Access Revocation' },
  { id: 'channel-burn', label: 'Channel Burn / Disavowal' },
  { id: 'endpoint-quarantine', label: 'Endpoint Quarantine' },
  { id: 'vendor-advisory', label: 'Vendor Relay Advisory' },
  { id: 'compliance-hold', label: 'Compliance Hold' },
];

export type AgencyBurnSeverity = 'low' | 'elevated' | 'high' | 'critical';

export const AGENCY_BURN_SEVERITIES: ReadonlyArray<{
  id: AgencyBurnSeverity;
  label: string;
  defaultTtlHours: number;
}> = [
  { id: 'low', label: 'Low', defaultTtlHours: 168 },
  { id: 'elevated', label: 'Elevated', defaultTtlHours: 72 },
  { id: 'high', label: 'High', defaultTtlHours: 24 },
  { id: 'critical', label: 'Critical', defaultTtlHours: 4 },
];

export type AgencyBurnStatus =
  | 'issued'
  | 'dispatched'
  | 'acknowledged'
  | 'contained'
  | 'rescinded'
  | 'archived';

export type AgencyReceiptStatus = 'queued' | 'delivered' | 'acknowledged' | 'blocked';

export interface AgencyDeliveryReceipt {
  agencyId: AgencyDeskId;
  agencyCode: string;
  agencyLabel: string;
  channel: string;
  status: AgencyReceiptStatus;
  updatedAtIso: string;
  note: string;
}

export type AgencyBurnTransitionAction =
  | 'activate'
  | 'dispatch'
  | 'acknowledge'
  | 'escalate'
  | 'contain'
  | 'rescind'
  | 'archive';

export type AgencyBurnAuditAction =
  | 'issued'
  | 'activated'
  | 'dispatched'
  | 'acknowledged'
  | 'escalated'
  | 'contained'
  | 'rescinded'
  | 'archived'
  | 'receipt-updated'
  | 'chain-verified';

export interface AgencyBurnNoticeRecord {
  id: string; // e.g. ABN-2026-0001
  sequence: number;
  target: string;
  primaryDesk: AgencyDeskId;
  category: AgencyBurnCategory;
  severity: AgencyBurnSeverity;
  status: AgencyBurnStatus;
  issuer: string;
  authorityLine: string;
  routingMode: 'Dual-Sign Relay' | 'Priority Bridge' | 'Desk Queue' | 'Audit Hold';
  reason: string;
  remediation: string;
  ttlHours: number;
  issuedAtIso: string;
  expiresAtIso: string;
  updatedAtIso: string;
  acknowledgments: number;
  escalated: boolean;
  sealHash: string;
  recipients: AgencyDeliveryReceipt[];
}

export interface AgencyBurnAuditEntry {
  entryId: string;
  seq: number;
  action: AgencyBurnAuditAction;
  noticeId: string | null;
  agencyId: AgencyDeskId | null;
  actor: string;
  summary: string;
  prevHash: string;
  entryHash: string;
  timestampIso: string;
}

export interface AgencyBurnState {
  officerName: string;
  notices: AgencyBurnNoticeRecord[];
  auditLogAscending: AgencyBurnAuditEntry[];
  updatedAtIso: string;
}

export interface AgencyBurnChainAudit {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
  tipHash: string;
}

export interface AgencyBurnDraft {
  target: string;
  primaryDesk: AgencyDeskId;
  recipientDesks: AgencyDeskId[];
  category: AgencyBurnCategory;
  severity: AgencyBurnSeverity;
  routingMode?: 'Dual-Sign Relay' | 'Priority Bridge' | 'Desk Queue' | 'Audit Hold';
  issuer?: string;
  reason: string;
  remediation?: string;
  ttlHours?: number;
}

export type AgencyBurnLiveEventType =
  | 'snapshot'
  | 'notice-issued'
  | 'notice-transitioned'
  | 'receipt-updated'
  | 'chain-verified'
  | 'ledger-synced'
  | 'ledger-cleared'
  | 'test-pulse'
  | 'subscribers'
  | 'heartbeat';

export type AgencyBurnConnectionStatus =
  | 'connecting'
  | 'live'
  | 'paused'
  | 'reconnecting'
  | 'offline';

export interface AgencyBurnLiveEvent {
  eventId: string;
  type: AgencyBurnLiveEventType;
  timestampIso: string;
  actor: string;
  agencyId: AgencyDeskId | null;
  noticeId: string | null;
  severity: AgencyBurnSeverity;
  summary: string;
  activeWatchers: number;
  source: 'server' | 'local-tab' | 'test-pulse';
}

export interface AgencyBurnLivePrefs {
  soundEnabled: boolean;
  browserNotificationsEnabled: boolean;
  minSeverity: AgencyBurnSeverity | 'all';
}

export const DEFAULT_AGENCY_BURN_PREFS: AgencyBurnLivePrefs = {
  soundEnabled: true,
  browserNotificationsEnabled: false,
  minSeverity: 'all',
};

const VALID_ROUTING_MODES = new Set<string>([
  'Dual-Sign Relay',
  'Priority Bridge',
  'Desk Queue',
  'Audit Hold',
]);

const SEVERITY_RANK: Record<AgencyBurnSeverity, number> = {
  low: 1,
  elevated: 2,
  high: 3,
  critical: 4,
};

export function getAgencyDeskMeta(id: AgencyDeskId): AgencyDeskMeta {
  return AGENCY_DESKS.find((d) => d.id === id) || AGENCY_DESKS[0];
}

export function getAgencySectorMeta(id: AgencySectorId): AgencySectorMeta {
  return AGENCY_SECTORS.find((s) => s.id === id) || AGENCY_SECTORS[0];
}

export function isValidAgencySectorId(value: unknown): value is AgencySectorId {
  return AGENCY_SECTORS.some((s) => s.id === value);
}

export function getAgenciesBySector(sector: 'all' | AgencySectorId): ReadonlyArray<AgencyDeskMeta> {
  if (sector === 'all') return AGENCY_DESKS;
  return AGENCY_DESKS.filter((d) => d.sector === sector);
}

export function getAgencyCategoryLabel(category: AgencyBurnCategory): string {
  return AGENCY_BURN_CATEGORIES.find((c) => c.id === category)?.label || category;
}

export function getAgencySeverityLabel(severity: AgencyBurnSeverity): string {
  return AGENCY_BURN_SEVERITIES.find((s) => s.id === severity)?.label || severity;
}

export function getAgencyStatusLabel(status: AgencyBurnStatus): string {
  switch (status) {
    case 'issued':
      return 'Issued';
    case 'dispatched':
      return 'Dispatched';
    case 'acknowledged':
      return 'Acknowledged';
    case 'contained':
      return 'Contained';
    case 'rescinded':
      return 'Rescinded';
    case 'archived':
      return 'Archived';
  }
}

export function getAgencyReceiptStatusLabel(status: AgencyReceiptStatus): string {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'delivered':
      return 'Delivered';
    case 'acknowledged':
      return 'Acknowledged';
    case 'blocked':
      return 'Blocked';
  }
}

export function getAgencyLiveEventLabel(type: AgencyBurnLiveEventType): string {
  switch (type) {
    case 'notice-issued':
      return 'Issued';
    case 'notice-transitioned':
      return 'Updated';
    case 'receipt-updated':
      return 'Receipt';
    case 'chain-verified':
      return 'Audit';
    case 'ledger-synced':
      return 'Synced';
    case 'ledger-cleared':
      return 'Cleared';
    case 'test-pulse':
      return 'Pulse';
    case 'subscribers':
      return 'Watchers';
    case 'snapshot':
      return 'Connected';
    case 'heartbeat':
      return 'Heartbeat';
  }
}

export function isValidAgencyDeskId(value: unknown): value is AgencyDeskId {
  return AGENCY_DESKS.some((d) => d.id === value);
}

export function isValidAgencyCategory(value: unknown): value is AgencyBurnCategory {
  return AGENCY_BURN_CATEGORIES.some((c) => c.id === value);
}

export function isValidAgencySeverity(value: unknown): value is AgencyBurnSeverity {
  return AGENCY_BURN_SEVERITIES.some((s) => s.id === value);
}

export function isValidAgencyReceiptStatus(value: unknown): value is AgencyReceiptStatus {
  return (
    value === 'queued' ||
    value === 'delivered' ||
    value === 'acknowledged' ||
    value === 'blocked'
  );
}

export function computeAgencyAuditHash(
  entry: Omit<AgencyBurnAuditEntry, 'entryHash'>
): string {
  const canonical = [
    entry.seq,
    entry.entryId,
    entry.action,
    entry.noticeId || 'NONE',
    entry.agencyId || 'ALL',
    entry.actor,
    entry.prevHash,
    entry.timestampIso,
    entry.summary,
  ].join('|');
  return sha256HexSync(canonical);
}

export function computeAgencyNoticeSeal(params: {
  id: string;
  target: string;
  primaryDesk: AgencyDeskId;
  category: AgencyBurnCategory;
  severity: AgencyBurnSeverity;
  issuer: string;
  reason: string;
  issuedAtIso: string;
  prevAuditHash: string;
}): string {
  return sha256HexSync(
    [
      params.id,
      params.target,
      params.primaryDesk,
      params.category,
      params.severity,
      params.issuer,
      AGENCY_BURN_AUTHORITY_LINE,
      params.reason,
      params.issuedAtIso,
      params.prevAuditHash,
    ].join('|')
  );
}

function appendAudit(
  logAscending: ReadonlyArray<AgencyBurnAuditEntry>,
  params: {
    action: AgencyBurnAuditAction;
    noticeId: string | null;
    agencyId: AgencyDeskId | null;
    actor: string;
    summary: string;
    timestampIso?: string;
  }
): { nextLog: AgencyBurnAuditEntry[]; entry: AgencyBurnAuditEntry } {
  const prev = logAscending[logAscending.length - 1];
  const seq = prev ? prev.seq + 1 : 1;
  const prevHash = prev ? prev.entryHash : AGENCY_BURN_GENESIS_HASH;
  const timestampIso = params.timestampIso || new Date().toISOString();
  const partial: Omit<AgencyBurnAuditEntry, 'entryHash'> = {
    entryId: `AAUD-${seq.toString().padStart(4, '0')}`,
    seq,
    action: params.action,
    noticeId: params.noticeId,
    agencyId: params.agencyId,
    actor: params.actor.trim() || AGENCY_BURN_DEFAULT_OFFICER,
    summary: params.summary.trim(),
    prevHash,
    timestampIso,
  };
  const entry: AgencyBurnAuditEntry = {
    ...partial,
    entryHash: computeAgencyAuditHash(partial),
  };
  return { nextLog: [...logAscending, entry], entry };
}

export function verifyAgencyBurnChain(
  logAscending: ReadonlyArray<AgencyBurnAuditEntry>
): AgencyBurnChainAudit {
  if (logAscending.length === 0) {
    return {
      valid: true,
      checkedCount: 0,
      brokenAtSeq: null,
      reason: 'Genesis agency audit ledger ready (no entries recorded yet).',
      tipHash: AGENCY_BURN_GENESIS_HASH,
    };
  }

  let expectedPrev = AGENCY_BURN_GENESIS_HASH;
  let expectedSeq = 1;

  for (const entry of logAscending) {
    if (entry.seq !== expectedSeq) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSeq: entry.seq,
        reason: `Audit sequence gap detected: expected #${expectedSeq}, found #${entry.seq}.`,
        tipHash: expectedPrev,
      };
    }
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSeq: entry.seq,
        reason: `Chain link mismatch at audit entry #${entry.seq}.`,
        tipHash: expectedPrev,
      };
    }
    if (entry.entryHash !== computeAgencyAuditHash(entry)) {
      return {
        valid: false,
        checkedCount: expectedSeq - 1,
        brokenAtSeq: entry.seq,
        reason: `SHA-256 digest mismatch at audit entry #${entry.seq}.`,
        tipHash: expectedPrev,
      };
    }
    expectedPrev = entry.entryHash;
    expectedSeq += 1;
  }

  return {
    valid: true,
    checkedCount: logAscending.length,
    brokenAtSeq: null,
    reason: `All ${logAscending.length} agency audit entries passed SHA-256 chain verification.`,
    tipHash: expectedPrev,
  };
}

export function createEmptyAgencyBurnState(): AgencyBurnState {
  return {
    officerName: AGENCY_BURN_DEFAULT_OFFICER,
    notices: [],
    auditLogAscending: [],
    updatedAtIso: new Date().toISOString(),
  };
}

export function issueAgencyBurnNotice(
  state: AgencyBurnState,
  draft: AgencyBurnDraft,
  issuedAtIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: AgencyBurnState;
  notice?: AgencyBurnNoticeRecord;
  auditEntry?: AgencyBurnAuditEntry;
} {
  const target = (draft.target || '').trim();
  const reason = (draft.reason || '').trim();
  if (!target) {
    return {
      ok: false,
      error: 'Enter the target key, relay, endpoint, or identifier to burn.',
      nextState: state,
    };
  }
  if (target.length > 120) {
    return {
      ok: false,
      error: 'Target identifier must be 120 characters or fewer.',
      nextState: state,
    };
  }
  if (!reason) {
    return {
      ok: false,
      error: 'Provide a clear operational reason for issuing this agency burn notice.',
      nextState: state,
    };
  }

  const primaryDesk: AgencyDeskId = isValidAgencyDeskId(draft.primaryDesk)
    ? draft.primaryDesk
    : 'cyber-defense';
  const uniqueRecipients: AgencyDeskId[] = Array.from(
    new Set<AgencyDeskId>([
      primaryDesk,
      ...(Array.isArray(draft.recipientDesks)
        ? draft.recipientDesks.filter((id): id is AgencyDeskId => isValidAgencyDeskId(id))
        : []),
    ])
  );

  const category: AgencyBurnCategory = isValidAgencyCategory(draft.category)
    ? draft.category
    : 'access-revocation';
  const severity: AgencyBurnSeverity = isValidAgencySeverity(draft.severity)
    ? draft.severity
    : 'high';
  const routingMode =
    draft.routingMode && VALID_ROUTING_MODES.has(draft.routingMode)
      ? draft.routingMode
      : severity === 'critical'
      ? 'Priority Bridge'
      : 'Dual-Sign Relay';
  const issuer = (draft.issuer || state.officerName || AGENCY_BURN_DEFAULT_OFFICER)
    .trim()
    .slice(0, 80);

  const severityMeta =
    AGENCY_BURN_SEVERITIES.find((s) => s.id === severity) || AGENCY_BURN_SEVERITIES[2];
  const ttlHours =
    typeof draft.ttlHours === 'number' && Number.isFinite(draft.ttlHours)
      ? Math.max(1, Math.min(720, Math.round(draft.ttlHours)))
      : severityMeta.defaultTtlHours;
  const issuedMs = Date.parse(issuedAtIso) || Date.now();
  const expiresAtIso = new Date(issuedMs + ttlHours * 3_600_000).toISOString();

  const maxSeq = state.notices.reduce((max, n) => Math.max(max, n.sequence), 0);
  const sequence = maxSeq + 1;
  const year = new Date(issuedMs).getUTCFullYear();
  const id = `ABN-${year}-${sequence.toString().padStart(4, '0')}`;

  const prevAuditHash =
    state.auditLogAscending[state.auditLogAscending.length - 1]?.entryHash ||
    AGENCY_BURN_GENESIS_HASH;
  const sealHash = computeAgencyNoticeSeal({
    id,
    target,
    primaryDesk,
    category,
    severity,
    issuer,
    reason,
    issuedAtIso,
    prevAuditHash,
  });

  const recipients: AgencyDeliveryReceipt[] = uniqueRecipients.map((agencyId) => {
    const meta = getAgencyDeskMeta(agencyId);
    return {
      agencyId,
      agencyCode: meta.code,
      agencyLabel: meta.label,
      channel: meta.channel,
      status: agencyId === primaryDesk ? 'delivered' : 'queued',
      updatedAtIso: issuedAtIso,
      note:
        agencyId === primaryDesk
          ? 'Originating desk logged notice locally.'
          : 'Queued for desk acknowledgment.',
    };
  });

  const notice: AgencyBurnNoticeRecord = {
    id,
    sequence,
    target,
    primaryDesk,
    category,
    severity,
    status: 'issued',
    issuer,
    authorityLine: AGENCY_BURN_AUTHORITY_LINE,
    routingMode,
    reason: reason.slice(0, 600),
    remediation: (draft.remediation || '').trim().slice(0, 600),
    ttlHours,
    issuedAtIso,
    expiresAtIso,
    updatedAtIso: issuedAtIso,
    acknowledgments: 0,
    escalated: severity === 'critical',
    sealHash,
    recipients,
  };

  const { nextLog, entry } = appendAudit(state.auditLogAscending, {
    action: 'issued',
    noticeId: id,
    agencyId: primaryDesk,
    actor: issuer,
    summary: `Issued ${getAgencySeverityLabel(severity)} notice for "${target}" to ${recipients.length} desk(s) (${getAgencyDeskMeta(primaryDesk).code}).`,
    timestampIso: issuedAtIso,
  });

  return {
    ok: true,
    notice,
    auditEntry: entry,
    nextState: {
      ...state,
      officerName: issuer,
      notices: [notice, ...state.notices],
      auditLogAscending: nextLog,
      updatedAtIso: issuedAtIso,
    },
  };
}

export function transitionAgencyBurnNotice(
  state: AgencyBurnState,
  noticeId: string,
  action: AgencyBurnTransitionAction,
  note = '',
  actor?: string,
  timestampIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: AgencyBurnState;
  notice?: AgencyBurnNoticeRecord;
} {
  const idx = state.notices.findIndex((n) => n.id === noticeId);
  if (idx === -1) {
    return { ok: false, error: `Agency burn notice ${noticeId} not found.`, nextState: state };
  }
  const current = state.notices[idx];
  const resolvedActor = (actor || state.officerName || AGENCY_BURN_DEFAULT_OFFICER).trim();
  const cleanNote = note.trim().slice(0, 240);

  let updated: AgencyBurnNoticeRecord = { ...current, updatedAtIso: timestampIso };
  let auditAction: AgencyBurnAuditAction = 'acknowledged';
  let summary = '';

  switch (action) {
    case 'activate': {
      const nowMs = Date.parse(timestampIso) || Date.now();
      const prevExpMs = Date.parse(current.expiresAtIso) || 0;
      const nextExpiresAtIso =
        prevExpMs <= nowMs
          ? new Date(nowMs + Math.max(1, current.ttlHours) * 3_600_000).toISOString()
          : current.expiresAtIso;
      const hasDelivered = current.recipients.some(
        (r) => r.status === 'delivered' || r.status === 'acknowledged'
      );
      updated = {
        ...updated,
        status: hasDelivered ? 'dispatched' : 'issued',
        expiresAtIso: nextExpiresAtIso,
      };
      auditAction = 'activated';
      summary = `Set ${noticeId} ("${current.target}") active (${getAgencyStatusLabel(updated.status)}).${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    }
    case 'dispatch':
      updated = {
        ...updated,
        status: current.status === 'issued' ? 'dispatched' : current.status,
        recipients: current.recipients.map((r) =>
          r.status === 'queued'
            ? {
                ...r,
                status: 'delivered',
                updatedAtIso: timestampIso,
                note: cleanNote || 'Dispatched to desk queue.',
              }
            : r
        ),
      };
      auditAction = 'dispatched';
      summary = `Dispatched ${noticeId} across ${updated.recipients.length} agency desk(s).${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'acknowledge':
      updated = {
        ...updated,
        acknowledgments: current.acknowledgments + 1,
        status:
          current.status === 'issued' || current.status === 'dispatched'
            ? 'acknowledged'
            : current.status,
      };
      auditAction = 'acknowledged';
      summary = `Acknowledged ${noticeId} (${updated.acknowledgments} total).${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'escalate':
      updated = {
        ...updated,
        escalated: true,
        severity:
          current.severity === 'low'
            ? 'elevated'
            : current.severity === 'elevated'
            ? 'high'
            : 'critical',
      };
      auditAction = 'escalated';
      summary = `Escalated ${noticeId} to ${getAgencySeverityLabel(updated.severity)}.${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'contain':
      updated = {
        ...updated,
        status: 'contained',
        escalated: false,
      };
      auditAction = 'contained';
      summary = `Marked ${noticeId} ("${current.target}") contained.${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'rescind':
      updated = {
        ...updated,
        status: 'rescinded',
        escalated: false,
      };
      auditAction = 'rescinded';
      summary = `Rescinded ${noticeId} ("${current.target}").${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
    case 'archive':
      updated = {
        ...updated,
        status: 'archived',
        escalated: false,
      };
      auditAction = 'archived';
      summary = `Archived ${noticeId} into closed agency ledger.${cleanNote ? ` ${cleanNote}` : ''}`;
      break;
  }

  const nextNotices = state.notices.slice();
  nextNotices[idx] = updated;
  const { nextLog } = appendAudit(state.auditLogAscending, {
    action: auditAction,
    noticeId,
    agencyId: current.primaryDesk,
    actor: resolvedActor,
    summary,
    timestampIso,
  });

  return {
    ok: true,
    notice: updated,
    nextState: {
      ...state,
      notices: nextNotices,
      auditLogAscending: nextLog,
      updatedAtIso: timestampIso,
    },
  };
}

export function updateAgencyDeliveryReceipt(
  state: AgencyBurnState,
  noticeId: string,
  agencyId: AgencyDeskId,
  nextStatus: AgencyReceiptStatus,
  note = '',
  actor?: string,
  timestampIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: AgencyBurnState;
  notice?: AgencyBurnNoticeRecord;
} {
  const idx = state.notices.findIndex((n) => n.id === noticeId);
  if (idx === -1) {
    return { ok: false, error: `Agency burn notice ${noticeId} not found.`, nextState: state };
  }
  const current = state.notices[idx];
  const rIdx = current.recipients.findIndex((r) => r.agencyId === agencyId);
  if (rIdx === -1) {
    return {
      ok: false,
      error: `Desk ${agencyId} is not listed on notice ${noticeId}.`,
      nextState: state,
    };
  }
  const prevReceipt = current.recipients[rIdx];
  const resolvedActor = (actor || state.officerName || AGENCY_BURN_DEFAULT_OFFICER).trim();
  const cleanNote = note.trim().slice(0, 180);

  const nextRecipients = current.recipients.slice();
  nextRecipients[rIdx] = {
    ...prevReceipt,
    status: nextStatus,
    updatedAtIso: timestampIso,
    note: cleanNote || `Marked ${getAgencyReceiptStatusLabel(nextStatus).toLowerCase()}.`,
  };

  const newlyAcked = prevReceipt.status !== 'acknowledged' && nextStatus === 'acknowledged';
  const allAcked = nextRecipients.every((r) => r.status === 'acknowledged');
  const nextNoticeStatus: AgencyBurnStatus =
    allAcked && (current.status === 'issued' || current.status === 'dispatched')
      ? 'acknowledged'
      : nextStatus === 'delivered' && current.status === 'issued'
      ? 'dispatched'
      : current.status;

  const updated: AgencyBurnNoticeRecord = {
    ...current,
    status: nextNoticeStatus,
    acknowledgments: newlyAcked ? current.acknowledgments + 1 : current.acknowledgments,
    recipients: nextRecipients,
    updatedAtIso: timestampIso,
  };

  const nextNotices = state.notices.slice();
  nextNotices[idx] = updated;

  const { nextLog } = appendAudit(state.auditLogAscending, {
    action: 'receipt-updated',
    noticeId,
    agencyId,
    actor: resolvedActor,
    summary: `${prevReceipt.agencyCode} receipt on ${noticeId} set to ${getAgencyReceiptStatusLabel(nextStatus)}.${cleanNote ? ` ${cleanNote}` : ''}`,
    timestampIso,
  });

  return {
    ok: true,
    notice: updated,
    nextState: {
      ...state,
      notices: nextNotices,
      auditLogAscending: nextLog,
      updatedAtIso: timestampIso,
    },
  };
}

export function bulkUpdateAgencyDeliveryReceipts(
  state: AgencyBurnState,
  noticeId: string,
  nextStatus: AgencyReceiptStatus,
  note = '',
  actor?: string,
  timestampIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  changedCount: number;
  nextState: AgencyBurnState;
  notice?: AgencyBurnNoticeRecord;
} {
  const idx = state.notices.findIndex((n) => n.id === noticeId);
  if (idx === -1) {
    return {
      ok: false,
      error: `Agency burn notice ${noticeId} not found.`,
      changedCount: 0,
      nextState: state,
    };
  }
  const current = state.notices[idx];
  const resolvedActor = (actor || state.officerName || AGENCY_BURN_DEFAULT_OFFICER).trim();
  const cleanNote = note.trim().slice(0, 180);

  let changedCount = 0;
  let newlyAcked = 0;

  const nextRecipients = current.recipients.map((r) => {
    if (r.status === nextStatus) return r;
    if (nextStatus === 'delivered' && r.status === 'acknowledged') return r;
    changedCount += 1;
    if (r.status !== 'acknowledged' && nextStatus === 'acknowledged') {
      newlyAcked += 1;
    }
    return {
      ...r,
      status: nextStatus,
      updatedAtIso: timestampIso,
      note:
        cleanNote ||
        `Bulk updated to ${getAgencyReceiptStatusLabel(nextStatus).toLowerCase()}.`,
    };
  });

  if (changedCount === 0) {
    return {
      ok: true,
      changedCount: 0,
      notice: current,
      nextState: state,
    };
  }

  const allAcked = nextRecipients.every((r) => r.status === 'acknowledged');
  const nextNoticeStatus: AgencyBurnStatus =
    allAcked && (current.status === 'issued' || current.status === 'dispatched')
      ? 'acknowledged'
      : nextStatus === 'delivered' && current.status === 'issued'
      ? 'dispatched'
      : current.status;

  const updated: AgencyBurnNoticeRecord = {
    ...current,
    status: nextNoticeStatus,
    acknowledgments: current.acknowledgments + newlyAcked,
    recipients: nextRecipients,
    updatedAtIso: timestampIso,
  };

  const nextNotices = state.notices.slice();
  nextNotices[idx] = updated;

  const { nextLog } = appendAudit(state.auditLogAscending, {
    action: 'receipt-updated',
    noticeId,
    agencyId: current.primaryDesk,
    actor: resolvedActor,
    summary: `Bulk updated ${changedCount} receipt(s) on ${noticeId} to ${getAgencyReceiptStatusLabel(nextStatus)}.${cleanNote ? ` ${cleanNote}` : ''}`,
    timestampIso,
  });

  return {
    ok: true,
    changedCount,
    notice: updated,
    nextState: {
      ...state,
      notices: nextNotices,
      auditLogAscending: nextLog,
      updatedAtIso: timestampIso,
    },
  };
}

export function recordAgencyChainVerification(state: AgencyBurnState): {
  nextState: AgencyBurnState;
  audit: AgencyBurnChainAudit;
} {
  const audit = verifyAgencyBurnChain(state.auditLogAscending);
  if (!audit.valid) {
    return { nextState: state, audit };
  }
  const nowIso = new Date().toISOString();
  const { nextLog } = appendAudit(state.auditLogAscending, {
    action: 'chain-verified',
    noticeId: null,
    agencyId: null,
    actor: state.officerName || AGENCY_BURN_DEFAULT_OFFICER,
    summary: `Agency SHA-256 chain check passed across ${audit.checkedCount} link(s).`,
    timestampIso: nowIso,
  });
  return {
    nextState: {
      ...state,
      auditLogAscending: nextLog,
      updatedAtIso: nowIso,
    },
    audit: verifyAgencyBurnChain(nextLog),
  };
}

export function activateAndSendAllAgencyNotices(
  state: AgencyBurnState,
  draftOverrides?: Partial<Omit<AgencyBurnDraft, 'recipientDesks'>>,
  timestampIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: AgencyBurnState;
  notice?: AgencyBurnNoticeRecord;
  dispatchedExistingCount: number;
} {
  const allDeskIds: AgencyDeskId[] = AGENCY_DESKS.map((d) => d.id);
  const primaryDesk: AgencyDeskId =
    draftOverrides?.primaryDesk && isValidAgencyDeskId(draftOverrides.primaryDesk)
      ? draftOverrides.primaryDesk
      : 'cyber-defense';
  const severity: AgencyBurnSeverity =
    draftOverrides?.severity && isValidAgencySeverity(draftOverrides.severity)
      ? draftOverrides.severity
      : 'critical';
  const category: AgencyBurnCategory =
    draftOverrides?.category && isValidAgencyCategory(draftOverrides.category)
      ? draftOverrides.category
      : 'channel-burn';
  const routingMode =
    draftOverrides?.routingMode && VALID_ROUTING_MODES.has(draftOverrides.routingMode)
      ? draftOverrides.routingMode
      : 'Priority Bridge';
  const issuer = (draftOverrides?.issuer || state.officerName || AGENCY_BURN_DEFAULT_OFFICER)
    .trim()
    .slice(0, 80);
  const target = (draftOverrides?.target || '').trim() || 'ALL-AGENCY-BURN-ACTIVATE';
  const reason =
    (draftOverrides?.reason || '').trim() ||
    `Activated and dispatched burn notice locally across all ${allDeskIds.length} tracked agencies and internal desks.`;
  const remediation =
    (draftOverrides?.remediation || '').trim() ||
    'Confirm delivery receipts and verify SHA-256 audit chain integrity across all desks.';
  const ttlHours =
    typeof draftOverrides?.ttlHours === 'number' && Number.isFinite(draftOverrides.ttlHours)
      ? draftOverrides.ttlHours
      : severity === 'critical'
      ? 4
      : 24;

  // Step 1: Issue the all-48-agency burn notice
  const issued = issueAgencyBurnNotice(
    state,
    {
      target,
      primaryDesk,
      recipientDesks: allDeskIds,
      category,
      severity,
      routingMode,
      issuer,
      reason,
      remediation,
      ttlHours,
    },
    timestampIso
  );
  if (!issued.ok || !issued.notice) {
    return {
      ok: false,
      error: issued.error || 'Could not activate all-agency burn notice.',
      nextState: state,
      dispatchedExistingCount: 0,
    };
  }

  let currentState = issued.nextState;
  const newNoticeId = issued.notice.id;

  // Step 2: Immediately dispatch the new notice so all 48 desk receipts are marked delivered
  const dispatchedNew = transitionAgencyBurnNotice(
    currentState,
    newNoticeId,
    'dispatch',
    `Activated and sent locally to all ${allDeskIds.length} agencies and desks.`,
    issuer,
    timestampIso
  );
  if (dispatchedNew.ok) {
    currentState = dispatchedNew.nextState;
  }

  // Step 3: Also dispatch any other existing issued notices or queued receipts
  let dispatchedExistingCount = 0;
  const otherOpenIds = currentState.notices
    .filter(
      (n) =>
        n.id !== newNoticeId &&
        n.status !== 'contained' &&
        n.status !== 'rescinded' &&
        n.status !== 'archived' &&
        (n.status === 'issued' || n.recipients.some((r) => r.status === 'queued'))
    )
    .map((n) => n.id);

  for (const id of otherOpenIds) {
    const res = transitionAgencyBurnNotice(
      currentState,
      id,
      'dispatch',
      'Dispatched via Activate & Send All Agencies sweep.',
      issuer,
      timestampIso
    );
    if (res.ok) {
      currentState = res.nextState;
      dispatchedExistingCount += 1;
    }
  }

  const finalNotice = currentState.notices.find((n) => n.id === newNoticeId) || dispatchedNew.notice;
  return {
    ok: true,
    nextState: currentState,
    notice: finalNotice,
    dispatchedExistingCount,
  };
}

export function dispatchNoticeToAllAgencies(
  state: AgencyBurnState,
  noticeId: string,
  note = '',
  actor?: string,
  timestampIso: string = new Date().toISOString()
): {
  ok: boolean;
  error?: string;
  nextState: AgencyBurnState;
  notice?: AgencyBurnNoticeRecord;
  addedCount: number;
  deliveredCount: number;
} {
  const idx = state.notices.findIndex((n) => n.id === noticeId);
  if (idx === -1) {
    return {
      ok: false,
      error: `Agency burn notice ${noticeId} not found.`,
      nextState: state,
      addedCount: 0,
      deliveredCount: 0,
    };
  }
  const current = state.notices[idx];
  const resolvedActor = (actor || state.officerName || AGENCY_BURN_DEFAULT_OFFICER).trim();
  const cleanNote = note.trim().slice(0, 240);

  const existingById = new Map<AgencyDeskId, AgencyDeliveryReceipt>(
    current.recipients.map((r) => [r.agencyId, r])
  );

  let addedCount = 0;
  let deliveredCount = 0;

  const nextRecipients: AgencyDeliveryReceipt[] = AGENCY_DESKS.map((desk) => {
    const existing = existingById.get(desk.id);
    if (existing) {
      if (existing.status === 'queued') {
        deliveredCount += 1;
        return {
          ...existing,
          status: 'delivered',
          updatedAtIso: timestampIso,
          note: cleanNote || 'Activated and sent to all 48 agency desks.',
        };
      }
      return existing;
    }
    addedCount += 1;
    deliveredCount += 1;
    return {
      agencyId: desk.id,
      agencyCode: desk.code,
      agencyLabel: desk.label,
      channel: desk.channel,
      status: 'delivered',
      updatedAtIso: timestampIso,
      note: cleanNote || 'Added and sent via all-agency activation.',
    };
  });

  const nextStatus: AgencyBurnStatus =
    current.status === 'issued' ? 'dispatched' : current.status;

  const updated: AgencyBurnNoticeRecord = {
    ...current,
    status: nextStatus,
    recipients: nextRecipients,
    updatedAtIso: timestampIso,
  };

  const nextNotices = state.notices.slice();
  nextNotices[idx] = updated;

  const { nextLog } = appendAudit(state.auditLogAscending, {
    action: 'dispatched',
    noticeId,
    agencyId: current.primaryDesk,
    actor: resolvedActor,
    summary: `Activated and sent ${noticeId} to all ${AGENCY_DESKS.length} agencies (${addedCount} added, ${deliveredCount} delivered).${cleanNote ? ` ${cleanNote}` : ''}`,
    timestampIso,
  });

  return {
    ok: true,
    notice: updated,
    addedCount,
    deliveredCount,
    nextState: {
      ...state,
      notices: nextNotices,
      auditLogAscending: nextLog,
      updatedAtIso: timestampIso,
    },
  };
}

export function createDefaultAgencyBurnState(
  nowIso: string = new Date().toISOString()
): AgencyBurnState {
  const baseMs = Date.parse(nowIso) || Date.now();
  let state = createEmptyAgencyBurnState();
  state.updatedAtIso = nowIso;

  const first = issueAgencyBurnNotice(
    state,
    {
      target: 'EXT-RELAY-GATEWAY-07',
      primaryDesk: 'cyber-defense',
      recipientDesks: ['cyber-defense', 'key-custody', 'vendor-watch'],
      category: 'vendor-advisory',
      severity: 'high',
      routingMode: 'Dual-Sign Relay',
      reason: 'Anomalous handshake retries observed on partner relay gateway; rotating egress credential.',
      remediation: 'Cut over partner relay traffic to verified Epoch-06 egress token.',
      ttlHours: 24,
    },
    new Date(baseMs - 1000 * 60 * 110).toISOString()
  );
  if (first.ok && first.notice) {
    state = first.nextState;
    const disp = transitionAgencyBurnNotice(
      state,
      first.notice.id,
      'dispatch',
      'Queued for Cyber Defense and Key Custody sign-off.',
      AGENCY_BURN_DEFAULT_OFFICER,
      new Date(baseMs - 1000 * 60 * 95).toISOString()
    );
    if (disp.ok) state = disp.nextState;
    const ackKey = updateAgencyDeliveryReceipt(
      state,
      first.notice.id,
      'key-custody',
      'acknowledged',
      'Epoch-06 replacement key staged.',
      'Key Custody Desk',
      new Date(baseMs - 1000 * 60 * 68).toISOString()
    );
    if (ackKey.ok) state = ackKey.nextState;
  }

  const second = issueAgencyBurnNotice(
    state,
    {
      target: 'FIELD-COMMS-CHANNEL-12',
      primaryDesk: 'field-comms',
      recipientDesks: ['field-comms', 'internal-ops', 'legal-compliance'],
      category: 'channel-burn',
      severity: 'critical',
      routingMode: 'Priority Bridge',
      reason: 'Legacy secondary bridge channel deprecated ahead of mandatory compliance audit.',
      remediation: 'Restrict all dispatch traffic to primary line 512-568-4013.',
      ttlHours: 4,
    },
    new Date(baseMs - 1000 * 60 * 42).toISOString()
  );
  if (second.ok && second.notice) {
    state = second.nextState;
  }

  const third = issueAgencyBurnNotice(
    state,
    {
      target: 'MULTI-AGENCY-TLS-ROOT-04',
      primaryDesk: 'cisa',
      recipientDesks: [
        'cisa',
        'fbi',
        'nsa',
        'dhs',
        'doj',
        'treasury',
        'fema',
        'interpol',
      ],
      category: 'credential-compromise',
      severity: 'high',
      routingMode: 'Dual-Sign Relay',
      reason: 'Cross-sector directory exercise to retire deprecated TLS root anchor across tracked liaison desks.',
      remediation: 'Confirm SHA-256 chain verification and log local receipt acknowledgment.',
      ttlHours: 48,
    },
    new Date(baseMs - 1000 * 60 * 18).toISOString()
  );
  if (third.ok && third.notice) {
    state = third.nextState;
    const ackFbi = updateAgencyDeliveryReceipt(
      state,
      third.notice.id,
      'fbi',
      'acknowledged',
      'Local reference receipt logged.',
      'FBI Directory Desk',
      new Date(baseMs - 1000 * 60 * 12).toISOString()
    );
    if (ackFbi.ok) state = ackFbi.nextState;
    const delNsa = updateAgencyDeliveryReceipt(
      state,
      third.notice.id,
      'nsa',
      'delivered',
      'Queued for crypto standards check.',
      'NSA Directory Desk',
      new Date(baseMs - 1000 * 60 * 9).toISOString()
    );
    if (delNsa.ok) state = delNsa.nextState;
  }

  return state;
}

export function summarizeAgencyBurnNotices(
  state: AgencyBurnState,
  nowMs: number = Date.now()
): {
  totalNotices: number;
  activeNotices: number;
  criticalOpen: number;
  overdueCount: number;
  containedCount: number;
  rescindedCount: number;
  archivedCount: number;
  totalReceipts: number;
  acknowledgedReceipts: number;
  blockedReceipts: number;
  pendingReceipts: number;
  ackRatePercent: number;
  auditEntriesCount: number;
} {
  let activeNotices = 0;
  let criticalOpen = 0;
  let overdueCount = 0;
  let containedCount = 0;
  let rescindedCount = 0;
  let archivedCount = 0;
  let totalReceipts = 0;
  let acknowledgedReceipts = 0;
  let blockedReceipts = 0;

  for (const notice of state.notices) {
    const isClosed =
      notice.status === 'contained' ||
      notice.status === 'rescinded' ||
      notice.status === 'archived';
    if (!isClosed) {
      activeNotices += 1;
      if (notice.severity === 'critical') criticalOpen += 1;
      const expMs = Date.parse(notice.expiresAtIso);
      if (Number.isFinite(expMs) && expMs < nowMs) overdueCount += 1;
    }
    if (notice.status === 'contained') containedCount += 1;
    else if (notice.status === 'rescinded') rescindedCount += 1;
    else if (notice.status === 'archived') archivedCount += 1;

    for (const r of notice.recipients) {
      totalReceipts += 1;
      if (r.status === 'acknowledged') acknowledgedReceipts += 1;
      else if (r.status === 'blocked') blockedReceipts += 1;
    }
  }

  const pendingReceipts = Math.max(0, totalReceipts - acknowledgedReceipts - blockedReceipts);
  const ackRatePercent =
    totalReceipts > 0 ? Math.round((acknowledgedReceipts / totalReceipts) * 100) : 0;

  return {
    totalNotices: state.notices.length,
    activeNotices,
    criticalOpen,
    overdueCount,
    containedCount,
    rescindedCount,
    archivedCount,
    totalReceipts,
    acknowledgedReceipts,
    blockedReceipts,
    pendingReceipts,
    ackRatePercent,
    auditEntriesCount: state.auditLogAscending.length,
  };
}

export interface AgencyDeskBreakdown {
  agencyId: AgencyDeskId;
  code: string;
  label: string;
  channel: string;
  sector: AgencySectorId;
  mission: string;
  openAssigned: number;
  criticalOpen: number;
  pendingReceipts: number;
  acknowledgedReceipts: number;
  blockedReceipts: number;
}

export interface AgencySectorSummary {
  sectorId: AgencySectorId;
  label: string;
  shortLabel: string;
  agencyCount: number;
  openNotices: number;
  criticalOpen: number;
  pendingReceipts: number;
  acknowledgedReceipts: number;
  blockedReceipts: number;
}

export function getAgencyDeskBreakdown(
  notices: ReadonlyArray<AgencyBurnNoticeRecord>
): AgencyDeskBreakdown[] {
  return AGENCY_DESKS.map((desk) => {
    let openAssigned = 0;
    let criticalOpen = 0;
    let pendingReceipts = 0;
    let acknowledgedReceipts = 0;
    let blockedReceipts = 0;

    for (const n of notices) {
      const isClosed =
        n.status === 'contained' || n.status === 'rescinded' || n.status === 'archived';
      const touchesDesk =
        n.primaryDesk === desk.id || n.recipients.some((r) => r.agencyId === desk.id);
      if (!isClosed && touchesDesk) {
        openAssigned += 1;
        if (n.severity === 'critical') criticalOpen += 1;
      }
      const receipt = n.recipients.find((r) => r.agencyId === desk.id);
      if (receipt) {
        if (receipt.status === 'acknowledged') acknowledgedReceipts += 1;
        else if (receipt.status === 'blocked') blockedReceipts += 1;
        else pendingReceipts += 1;
      }
    }

    return {
      agencyId: desk.id,
      code: desk.code,
      label: desk.label,
      channel: desk.channel,
      sector: desk.sector,
      mission: desk.mission,
      openAssigned,
      criticalOpen,
      pendingReceipts,
      acknowledgedReceipts,
      blockedReceipts,
    };
  });
}

export function getAgencySectorSummary(
  notices: ReadonlyArray<AgencyBurnNoticeRecord>
): AgencySectorSummary[] {
  const breakdown = getAgencyDeskBreakdown(notices);
  return AGENCY_SECTORS.map((sector) => {
    const members = breakdown.filter((d) => d.sector === sector.id);
    const memberIds = new Set(members.map((m) => m.agencyId));

    let openNotices = 0;
    let criticalOpen = 0;
    for (const n of notices) {
      const isClosed =
        n.status === 'contained' || n.status === 'rescinded' || n.status === 'archived';
      if (isClosed) continue;
      const touchesSector =
        memberIds.has(n.primaryDesk) || n.recipients.some((r) => memberIds.has(r.agencyId));
      if (touchesSector) {
        openNotices += 1;
        if (n.severity === 'critical') criticalOpen += 1;
      }
    }

    return {
      sectorId: sector.id,
      label: sector.label,
      shortLabel: sector.shortLabel,
      agencyCount: members.length,
      openNotices,
      criticalOpen,
      pendingReceipts: members.reduce((sum, m) => sum + m.pendingReceipts, 0),
      acknowledgedReceipts: members.reduce((sum, m) => sum + m.acknowledgedReceipts, 0),
      blockedReceipts: members.reduce((sum, m) => sum + m.blockedReceipts, 0),
    };
  });
}

export function filterAgencyBreakdown(
  breakdown: ReadonlyArray<AgencyDeskBreakdown>,
  sectorFilter: 'all' | AgencySectorId,
  query: string,
  activeOnly = false
): AgencyDeskBreakdown[] {
  const q = query.trim().toLowerCase();
  return breakdown.filter((d) => {
    if (sectorFilter !== 'all' && d.sector !== sectorFilter) return false;
    if (activeOnly && d.openAssigned === 0 && d.pendingReceipts === 0 && d.acknowledgedReceipts === 0 && d.blockedReceipts === 0) {
      return false;
    }
    if (!q) return true;
    return (
      d.code.toLowerCase().includes(q) ||
      d.label.toLowerCase().includes(q) ||
      d.channel.toLowerCase().includes(q) ||
      d.mission.toLowerCase().includes(q) ||
      getAgencySectorMeta(d.sector).label.toLowerCase().includes(q)
    );
  });
}

export function filterAgencyBurnNotices(
  notices: ReadonlyArray<AgencyBurnNoticeRecord>,
  statusFilter: 'all' | 'active' | AgencyBurnStatus,
  severityFilter: 'all' | AgencyBurnSeverity,
  agencyFilter: 'all' | AgencyDeskId,
  query: string,
  sectorFilter: 'all' | AgencySectorId = 'all'
): AgencyBurnNoticeRecord[] {
  const q = query.trim().toLowerCase();
  return notices.filter((n) => {
    if (statusFilter === 'active') {
      if (n.status === 'contained' || n.status === 'rescinded' || n.status === 'archived') {
        return false;
      }
    } else if (statusFilter !== 'all' && n.status !== statusFilter) {
      return false;
    }
    if (severityFilter !== 'all' && n.severity !== severityFilter) {
      return false;
    }
    if (sectorFilter !== 'all') {
      const touchesSector =
        getAgencyDeskMeta(n.primaryDesk).sector === sectorFilter ||
        n.recipients.some((r) => getAgencyDeskMeta(r.agencyId).sector === sectorFilter);
      if (!touchesSector) return false;
    }
    if (agencyFilter !== 'all') {
      const matchDesk =
        n.primaryDesk === agencyFilter || n.recipients.some((r) => r.agencyId === agencyFilter);
      if (!matchDesk) return false;
    }
    if (!q) return true;
    return (
      n.id.toLowerCase().includes(q) ||
      n.target.toLowerCase().includes(q) ||
      n.reason.toLowerCase().includes(q) ||
      n.issuer.toLowerCase().includes(q) ||
      n.sealHash.toLowerCase().includes(q) ||
      getAgencyDeskMeta(n.primaryDesk).label.toLowerCase().includes(q) ||
      getAgencyDeskMeta(n.primaryDesk).code.toLowerCase().includes(q) ||
      getAgencyCategoryLabel(n.category).toLowerCase().includes(q) ||
      n.recipients.some(
        (r) =>
          r.agencyCode.toLowerCase().includes(q) ||
          r.agencyLabel.toLowerCase().includes(q)
      )
    );
  });
}

export function filterAgencyAuditLogs(
  logsDescending: ReadonlyArray<AgencyBurnAuditEntry>,
  actionFilter: 'all' | AgencyBurnAuditAction,
  query: string
): AgencyBurnAuditEntry[] {
  const q = query.trim().toLowerCase();
  return logsDescending.filter((entry) => {
    if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
    if (!q) return true;
    return (
      entry.entryId.toLowerCase().includes(q) ||
      (entry.noticeId || '').toLowerCase().includes(q) ||
      entry.summary.toLowerCase().includes(q) ||
      entry.actor.toLowerCase().includes(q) ||
      entry.entryHash.toLowerCase().includes(q)
    );
  });
}

export function normalizeAgencyBurnState(
  raw?: Partial<AgencyBurnState> | null
): AgencyBurnState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultAgencyBurnState();
  }
  const notices = Array.isArray(raw.notices) ? raw.notices : [];
  const auditLogAscending = Array.isArray(raw.auditLogAscending) ? raw.auditLogAscending : [];
  return {
    officerName:
      typeof raw.officerName === 'string' && raw.officerName.trim()
        ? raw.officerName.trim().slice(0, 80)
        : AGENCY_BURN_DEFAULT_OFFICER,
    notices,
    auditLogAscending,
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.trim()
        ? raw.updatedAtIso
        : new Date().toISOString(),
  };
}

export function normalizeAgencyLivePrefs(
  raw?: Partial<AgencyBurnLivePrefs> | null
): AgencyBurnLivePrefs {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AGENCY_BURN_PREFS };
  }
  const minSeverity =
    raw.minSeverity === 'all' || isValidAgencySeverity(raw.minSeverity)
      ? raw.minSeverity
      : 'all';
  return {
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    browserNotificationsEnabled:
      typeof raw.browserNotificationsEnabled === 'boolean'
        ? raw.browserNotificationsEnabled
        : false,
    minSeverity,
  };
}

export function shouldTriggerAgencyAlert(
  eventType: AgencyBurnLiveEventType,
  severity: AgencyBurnSeverity,
  minSeverity: AgencyBurnSeverity | 'all'
): boolean {
  if (
    eventType === 'heartbeat' ||
    eventType === 'snapshot' ||
    eventType === 'subscribers' ||
    eventType === 'chain-verified'
  ) {
    return false;
  }
  if (eventType === 'test-pulse') return true;
  if (minSeverity === 'all') return true;
  return SEVERITY_RANK[severity] >= SEVERITY_RANK[minSeverity];
}

export function prependAgencyLiveEvent(
  existing: ReadonlyArray<AgencyBurnLiveEvent>,
  incoming: AgencyBurnLiveEvent,
  maxItems = 30
): AgencyBurnLiveEvent[] {
  if (existing.some((item) => item.eventId === incoming.eventId)) {
    return [...existing];
  }
  return [incoming, ...existing].slice(0, Math.max(1, maxItems));
}

export function normalizeAgencyLiveEvent(raw: unknown): AgencyBurnLiveEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const validTypes = new Set<string>([
    'snapshot',
    'notice-issued',
    'notice-transitioned',
    'receipt-updated',
    'chain-verified',
    'ledger-synced',
    'ledger-cleared',
    'test-pulse',
    'subscribers',
    'heartbeat',
  ]);
  const type =
    typeof obj.type === 'string' && validTypes.has(obj.type)
      ? (obj.type as AgencyBurnLiveEventType)
      : null;
  if (!type) return null;

  const severity: AgencyBurnSeverity = isValidAgencySeverity(obj.severity)
    ? obj.severity
    : 'elevated';
  const source =
    obj.source === 'server' || obj.source === 'local-tab' || obj.source === 'test-pulse'
      ? obj.source
      : 'server';
  const agencyId: AgencyDeskId | null = isValidAgencyDeskId(obj.agencyId) ? obj.agencyId : null;

  return {
    eventId:
      typeof obj.eventId === 'string' && obj.eventId.trim()
        ? obj.eventId
        : `abn-evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    timestampIso:
      typeof obj.timestampIso === 'string' && obj.timestampIso.trim()
        ? obj.timestampIso
        : new Date().toISOString(),
    actor:
      typeof obj.actor === 'string' && obj.actor.trim() ? obj.actor.trim() : 'Agency Live Relay',
    agencyId,
    noticeId: typeof obj.noticeId === 'string' && obj.noticeId.trim() ? obj.noticeId : null,
    severity,
    summary: typeof obj.summary === 'string' ? obj.summary : getAgencyLiveEventLabel(type),
    activeWatchers:
      typeof obj.activeWatchers === 'number' && Number.isFinite(obj.activeWatchers)
        ? Math.max(0, Math.round(obj.activeWatchers))
        : 0,
    source,
  };
}

export function selectPreferredAgencyState(
  localState: AgencyBurnState,
  serverState: AgencyBurnState
): {
  chosen: AgencyBurnState;
  reason: 'server-preferred' | 'local-newer' | 'identical';
} {
  const localTip =
    localState.auditLogAscending[localState.auditLogAscending.length - 1]?.entryHash || '';
  const serverTip =
    serverState.auditLogAscending[serverState.auditLogAscending.length - 1]?.entryHash || '';

  if (localTip === serverTip && localState.notices.length === serverState.notices.length) {
    return { chosen: serverState, reason: 'identical' };
  }

  const localValid = verifyAgencyBurnChain(localState.auditLogAscending).valid;
  const serverValid = verifyAgencyBurnChain(serverState.auditLogAscending).valid;
  if (localValid && !serverValid) return { chosen: localState, reason: 'local-newer' };
  if (!localValid && serverValid) return { chosen: serverState, reason: 'server-preferred' };

  if (localState.auditLogAscending.length > serverState.auditLogAscending.length) {
    return { chosen: localState, reason: 'local-newer' };
  }
  if (serverState.auditLogAscending.length > localState.auditLogAscending.length) {
    return { chosen: serverState, reason: 'server-preferred' };
  }

  const localMs = Date.parse(localState.updatedAtIso) || 0;
  const serverMs = Date.parse(serverState.updatedAtIso) || 0;
  if (localMs > serverMs) return { chosen: localState, reason: 'local-newer' };

  return { chosen: serverState, reason: 'server-preferred' };
}

// Re-export check helper reference cleanly to avoid unused warning if inspected
export { verifyBurnNoticeChain };
