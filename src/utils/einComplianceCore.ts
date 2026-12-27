import type { LockedCredentialEntry } from './chainLinkCore.ts';
import type { CertificateDomainCategory } from './certifiedLineIntegration.ts';

export const LOCKED_COMPLIANCE_EIN = '43-3387403' as const;
export const LOCKED_COMPLIANCE_EIN_DIGITS = '433387403' as const;
export const LEGACY_CP575E_EIN = '43-3387304' as const;

export const EIN_COMPLIANCE_STORAGE_KEY = 'apex_ein_433387403_compliance_state';
export const EIN_COMPLIANCE_UPDATED_EVENT = 'apex-ein-433387403-compliance-updated';

export type EinBracketId = 'bracket-43' | 'bracket-338' | 'bracket-7403';

export interface EinBracketDefinition {
  id: EinBracketId;
  segment: '43' | '338' | '7403';
  bracketLabel: '[43]' | '[338]' | '[7403]';
  title: string;
  scopeSummary: string;
  enforcedCategories: readonly CertificateDomainCategory[];
  enforcedSubsystems: readonly string[];
  reinforcementRule: string;
}

export const EIN_433387403_BRACKETS: readonly EinBracketDefinition[] = [
  {
    id: 'bracket-43',
    segment: '43',
    bracketLabel: '[43]',
    title: 'Federal Prefix & Governance Authority',
    scopeSummary:
      'Enforces entity registration identity, legal/governance studies, ethics, executive policy, and communications strategy credentials.',
    enforcedCategories: ['legal-governance', 'communications'],
    enforcedSubsystems: [
      'Commander Identity & Dual-EIN Cross-Reference',
      'FirstNet Band 14 & NeuroGovComms Governance',
      'Commander Security Badge & Attestation',
    ],
    reinforcementRule: 'Every record carries mandatory [43] prefix validation and SHA-256 governance digest.',
  },
  {
    id: 'bracket-338',
    segment: '338',
    bracketLabel: '[338]',
    title: 'Entity Allocation & Technical Systems',
    scopeSummary:
      'Enforces Computer Science Principles, Python coding, Artificial Intelligence, digital operations, and secure network/AI integration modules.',
    enforcedCategories: ['computer-science', 'python', 'artificial-intelligence', 'operations-digital'],
    enforcedSubsystems: [
      'Gemini Helium Full-Access Core (gemini-helium)',
      'Unified Multi-Developer AI & Hydra Core',
      'Minute VPN, 700 MHz RF & Signal X3DH',
    ],
    reinforcementRule: 'Every technical and digital record is cross-verified under [338] before AI or comms sync.',
  },
  {
    id: 'bracket-7403',
    segment: '7403',
    bracketLabel: '[7403]',
    title: 'Control Serial & Safety Assurance',
    scopeSummary:
      'Enforces OSHA workplace safety, HIPAA privacy, emergency/ICS readiness, hazard controls, and build vault / carrier integrity checks.',
    enforcedCategories: ['safety-osha'],
    enforcedSubsystems: [
      '14-Node SHA-256 Master Chain-Link',
      'AES-256-GCM Build Vault Archive',
      'Cricket Wireless 3/3 Gateway Lock',
    ],
    reinforcementRule: 'Every safety and compliance serial record is locked with [7403] HMAC/SHA-256 attestation.',
  },
] as const;

export interface EinBracketRecordCoverage {
  bracketId: EinBracketId;
  bracketLabel: '[43]' | '[338]' | '[7403]';
  segment: '43' | '338' | '7403';
  title: string;
  scopeSummary: string;
  reinforcementRule: string;
  enforcedSubsystems: readonly string[];
  primaryCount: number;
  reinforcedCount: number;
  passedCertificatesCount: number;
  trainingOnlyCount: number;
  totalCeus: number;
  totalClockHours: number;
  coveragePercent: number;
  status: 'enforced-locked' | 'standby';
  bracketDigestSha256: string;
}

export interface EinEnforcedCredentialRecord {
  index: number;
  id: string;
  title: string;
  source: 'CypherWorx' | 'Edovo';
  recordType: 'Certificate' | 'Training';
  completionStatus: string;
  category: CertificateDomainCategory;
  categoryLabel: string;
  issuedOrAccessedDate: string;
  primaryBracketId: EinBracketId;
  primaryBracketLabel: '[43]' | '[338]' | '[7403]';
  enforcingBrackets: EinBracketId[];
  einBound: string;
  anchorPhoneLine: string;
  ceu?: number;
  clockHours?: number;
  locked: boolean;
  chainLinkHash: string;
}

export interface EinComplianceSnapshot {
  ein: string;
  einDigits: string;
  bracketNotation: string;
  legacyCp575eEin: string;
  anchorPhoneLine: string;
  anchorPhoneDigits: string;
  commander: string;
  locked: boolean;
  buildLocked: boolean;
  lockEpoch: number;
  totalBrackets: number;
  enforcedBracketsCount: number;
  totalCredentials: number;
  coveredCredentials: number;
  passedCertificatesCount: number;
  trainingOnlyCount: number;
  coveragePercent: number;
  complianceManifestSha256: string;
  vaultFileName: string;
  lastEnforcedAt: string;
  brackets: EinBracketRecordCoverage[];
  records: EinEnforcedCredentialRecord[];
}

export function normalizeEinDigits(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '');
}

export function formatEinCanonical(raw: unknown): string {
  const digits = normalizeEinDigits(raw);
  if (digits.length === 9) {
    return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  }
  return LOCKED_COMPLIANCE_EIN;
}

export function validateEinFormat(raw: unknown): {
  valid: boolean;
  canonical: string;
  digits: string;
  reason?: string;
} {
  const digits = normalizeEinDigits(raw);
  if (digits.length !== 9) {
    return {
      valid: false,
      canonical: '',
      digits,
      reason: 'EIN must contain exactly 9 numeric digits (XX-XXXXXXX).',
    };
  }
  const prefix = Number(digits.slice(0, 2));
  if (!Number.isFinite(prefix) || prefix < 1 || prefix > 99) {
    return {
      valid: false,
      canonical: '',
      digits,
      reason: 'EIN two-digit prefix is out of range.',
    };
  }
  return {
    valid: true,
    canonical: `${digits.slice(0, 2)}-${digits.slice(2)}`,
    digits,
  };
}

export function parseEinBrackets(raw: unknown = LOCKED_COMPLIANCE_EIN): {
  canonical: string;
  digits: string;
  segments: [string, string, string];
  notation: string;
} {
  const validated = validateEinFormat(raw);
  const canonical = validated.valid ? validated.canonical : LOCKED_COMPLIANCE_EIN;
  const digits = validated.valid ? validated.digits : LOCKED_COMPLIANCE_EIN_DIGITS;
  const seg1 = digits.slice(0, 2);
  const seg2 = digits.slice(2, 5);
  const seg3 = digits.slice(5, 9);
  return {
    canonical,
    digits,
    segments: [seg1, seg2, seg3],
    notation: `[${seg1}]-[${seg2}]-[${seg3}]`,
  };
}

export function resolvePrimaryEinBracket(category: CertificateDomainCategory): EinBracketDefinition {
  const match = EIN_433387403_BRACKETS.find((b) =>
    b.enforcedCategories.includes(category)
  );
  return match || EIN_433387403_BRACKETS[2];
}

export function assignCredentialToEinBrackets(
  item: Pick<LockedCredentialEntry, 'category' | 'recordType' | 'title'>
): {
  primaryBracket: EinBracketDefinition;
  enforcingBrackets: EinBracketId[];
} {
  const primaryBracket = resolvePrimaryEinBracket(item.category);
  // Every credential is reinforced across its primary domain bracket PLUS [43] governance
  // and [7403] compliance control serial so every bracket reinforces the full portfolio.
  const set = new Set<EinBracketId>([primaryBracket.id, 'bracket-43', 'bracket-7403']);
  if (
    item.category === 'computer-science' ||
    item.category === 'python' ||
    item.category === 'artificial-intelligence' ||
    item.category === 'operations-digital' ||
    item.category === 'communications'
  ) {
    set.add('bracket-338');
  }
  return {
    primaryBracket,
    enforcingBrackets: Array.from(set),
  };
}

export function buildEinBracketEnforcementMatrix(
  credentials: readonly LockedCredentialEntry[],
  options: {
    locked?: boolean;
    buildLocked?: boolean;
    lockEpoch?: number;
    anchorPhoneLine?: string;
    lastEnforcedAt?: string;
    complianceManifestSha256?: string;
    bracketDigests?: Partial<Record<EinBracketId, string>>;
  } = {}
): EinComplianceSnapshot {
  const locked = options.locked ?? true;
  const buildLocked = options.buildLocked ?? locked;
  const lockEpoch = options.lockEpoch ?? 0;
  const anchorPhoneLine = options.anchorPhoneLine || '512-568-4013';
  const anchorPhoneDigits = anchorPhoneLine.replace(/\D/g, '') || '5125684013';
  const lastEnforcedAt = options.lastEnforcedAt || new Date().toISOString();
  const parsed = parseEinBrackets(LOCKED_COMPLIANCE_EIN);

  const records: EinEnforcedCredentialRecord[] = credentials.map((item) => {
    const { primaryBracket, enforcingBrackets } = assignCredentialToEinBrackets(item);
    return {
      index: item.index,
      id: item.id,
      title: item.title,
      source: item.source,
      recordType: item.recordType,
      completionStatus: item.completionStatus,
      category: item.category,
      categoryLabel: item.categoryLabel,
      issuedOrAccessedDate: item.issuedOrAccessedDate,
      primaryBracketId: primaryBracket.id,
      primaryBracketLabel: primaryBracket.bracketLabel,
      enforcingBrackets,
      einBound: parsed.canonical,
      anchorPhoneLine,
      ceu: item.ceu,
      clockHours: item.clockHours,
      locked,
      chainLinkHash: item.chainLinkHash,
    };
  });

  const brackets: EinBracketRecordCoverage[] = EIN_433387403_BRACKETS.map((def) => {
    const primaryMatches = records.filter((r) => r.primaryBracketId === def.id);
    const reinforcedMatches = records.filter((r) => r.enforcingBrackets.includes(def.id));
    const passedCertificatesCount = primaryMatches.filter((r) => r.recordType === 'Certificate').length;
    const trainingOnlyCount = primaryMatches.filter((r) => r.recordType === 'Training').length;
    const totalCeus = primaryMatches.reduce((sum, r) => sum + (typeof r.ceu === 'number' ? r.ceu : 0), 0);
    const totalClockHours = primaryMatches.reduce(
      (sum, r) => sum + (typeof r.clockHours === 'number' ? r.clockHours : 0),
      0
    );
    const coveragePercent =
      records.length > 0 ? Math.round((reinforcedMatches.length / records.length) * 100) : 0;

    return {
      bracketId: def.id,
      bracketLabel: def.bracketLabel,
      segment: def.segment,
      title: def.title,
      scopeSummary: def.scopeSummary,
      reinforcementRule: def.reinforcementRule,
      enforcedSubsystems: def.enforcedSubsystems,
      primaryCount: primaryMatches.length,
      reinforcedCount: reinforcedMatches.length,
      passedCertificatesCount,
      trainingOnlyCount,
      totalCeus: Number(totalCeus.toFixed(2)),
      totalClockHours: Number(totalClockHours.toFixed(2)),
      coveragePercent,
      status: locked ? 'enforced-locked' : 'standby',
      bracketDigestSha256:
        options.bracketDigests?.[def.id] || `PENDING-${def.segment}-${parsed.digits}`,
    };
  });

  const passedCertificatesCount = records.filter((r) => r.recordType === 'Certificate').length;
  const trainingOnlyCount = records.filter((r) => r.recordType === 'Training').length;
  const coveredCredentials = records.filter((r) => r.enforcingBrackets.length > 0).length;
  const coveragePercent =
    records.length > 0 ? Math.round((coveredCredentials / records.length) * 100) : 0;

  return {
    ein: parsed.canonical,
    einDigits: parsed.digits,
    bracketNotation: parsed.notation,
    legacyCp575eEin: LEGACY_CP575E_EIN,
    anchorPhoneLine,
    anchorPhoneDigits,
    commander: 'Jon William Brammer',
    locked,
    buildLocked,
    lockEpoch,
    totalBrackets: brackets.length,
    enforcedBracketsCount: locked ? brackets.length : 0,
    totalCredentials: records.length,
    coveredCredentials,
    passedCertificatesCount,
    trainingOnlyCount,
    coveragePercent,
    complianceManifestSha256: options.complianceManifestSha256 || 'PENDING_ENFORCEMENT_SEAL',
    vaultFileName: 'ein-43-3387403-compliance.enc.json',
    lastEnforcedAt,
    brackets,
    records,
  };
}

export function filterEinBracketRecords(
  records: readonly EinEnforcedCredentialRecord[],
  options: {
    bracketId?: 'all' | EinBracketId;
    kindFilter?: 'all' | 'Certificate' | 'Training';
    searchQuery?: string;
  } = {}
): EinEnforcedCredentialRecord[] {
  const { bracketId = 'all', kindFilter = 'all', searchQuery = '' } = options;
  const q = searchQuery.trim().toLowerCase();

  return records.filter((rec) => {
    if (bracketId !== 'all' && rec.primaryBracketId !== bracketId) return false;
    if (kindFilter !== 'all' && rec.recordType !== kindFilter) return false;
    if (!q) return true;
    return [
      rec.title,
      rec.source,
      rec.recordType,
      rec.categoryLabel,
      rec.completionStatus,
      rec.primaryBracketLabel,
      rec.einBound,
      rec.chainLinkHash,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function createInitialEinComplianceSnapshot(
  credentials: readonly LockedCredentialEntry[] = [],
  nowIso: string = new Date().toISOString()
): EinComplianceSnapshot {
  return buildEinBracketEnforcementMatrix(credentials, {
    locked: false,
    buildLocked: false,
    lockEpoch: 0,
    lastEnforcedAt: nowIso,
  });
}
