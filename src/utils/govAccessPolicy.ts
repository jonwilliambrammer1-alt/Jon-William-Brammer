export const GOV_ACCESS_STORAGE_KEY = 'apex_5125684013_gov_access_policy';
export const GOV_ACCESS_BOUND_LINE = '512-568-4013';

export type GovAccessScope = 'US Federal & Defense' | 'US State & Public Safety' | 'Allied Nations' | 'International & Treaty';

export interface GovAccessTier {
  id: string;
  name: string;
  scope: GovAccessScope;
  suffixes: ReadonlyArray<string>;
  authorityReference: string;
  description: string;
}

export interface GovAccessPolicyConfig {
  boundLine: string;
  enabled: boolean;
  locked: boolean;
  enforceHeaderGate: boolean;
  allowedScopes: GovAccessScope[];
  ownerEmailAllowlist: string[];
  updatedAtIso: string;
}

export interface GovAccessEvaluationResult {
  allowed: boolean;
  input: string;
  normalizedDomain: string;
  matchedTierId: string | null;
  matchedTierName: string | null;
  matchedScope: GovAccessScope | 'Owner Override' | null;
  matchedRule: string | null;
  policyMode: 'gov-only-locked' | 'gov-only-active' | 'open';
  reason: string;
}

export const ALL_GOV_ACCESS_SCOPES: ReadonlyArray<GovAccessScope> = [
  'US Federal & Defense',
  'US State & Public Safety',
  'Allied Nations',
  'International & Treaty',
];

export const DEFAULT_OWNER_EMAIL = 'jonwilliambrammer1@gmail.com';

export const GOV_ACCESS_TIERS: ReadonlyArray<GovAccessTier> = [
  {
    id: 'us-fed-gov',
    name: 'US Federal Executive, Legislative & Judicial',
    scope: 'US Federal & Defense',
    suffixes: ['.gov', '.fed.us'],
    authorityReference: 'CISA DotGov Registry · 44 U.S.C. § 3554',
    description: 'Verified US federal agencies, departments, courts, and authorized civilian offices.',
  },
  {
    id: 'us-dod-mil',
    name: 'US Department of Defense & Military Branches',
    scope: 'US Federal & Defense',
    suffixes: ['.mil'],
    authorityReference: 'DoD NIC (.mil) · NIPRNet / Zero Trust',
    description: 'US armed forces commands, joint operations, and defense logistics domains.',
  },
  {
    id: 'us-state-local',
    name: 'US State, Tribal & Municipal Government',
    scope: 'US State & Public Safety',
    suffixes: ['.gov', '.us'],
    authorityReference: 'DotGov Program · State & Local Registry',
    description: 'State-level ministries, county authorities, city agencies, and tribal governments using official .gov/.state.us subdomains.',
  },
  {
    id: 'us-public-safety',
    name: 'US Emergency Services & Public Safety',
    scope: 'US State & Public Safety',
    suffixes: ['.firstnet.gov', '.fema.gov', '.dhs.gov', '.ems.gov'],
    authorityReference: 'FirstNet Authority · NIMS / SAFECOM',
    description: 'First-responder networks, emergency management, and dispatch coordination agencies.',
  },
  {
    id: 'five-eyes',
    name: 'Five Eyes Partner Governments (UK, CA, AU, NZ)',
    scope: 'Allied Nations',
    suffixes: ['.gov.uk', '.mod.uk', '.gc.ca', '.canada.ca', '.gov.au', '.defence.gov.au', '.govt.nz'],
    authorityReference: 'Allied Sovereign Domain Registries',
    description: 'Official central government and defense ministry domains for UK, Canada, Australia, and New Zealand.',
  },
  {
    id: 'eu-institutions',
    name: 'European Union Institutions & Member Ministries',
    scope: 'Allied Nations',
    suffixes: ['.europa.eu', '.gouv.fr', '.bund.de', '.gov.it', '.gob.es', '.government.nl', '.gov.se', '.gov.pl'],
    authorityReference: 'EU Domain Governance (.europa.eu)',
    description: 'European Commission, Parliament, Council, and sovereign EU member-state government domains.',
  },
  {
    id: 'indo-pacific-allies',
    name: 'Indo-Pacific & Middle East Sovereign Agencies',
    scope: 'Allied Nations',
    suffixes: ['.go.jp', '.go.kr', '.gov.sg', '.gov.il', '.gov.in'],
    authorityReference: 'National ccTLD Government Zones',
    description: 'Recognized national ministry and public-sector government domains in allied regions.',
  },
  {
    id: 'americas-sovereign',
    name: 'Americas Sovereign Ministries',
    scope: 'Allied Nations',
    suffixes: ['.gob.mx', '.gov.br', '.gob.ar', '.gob.cl', '.gov.co'],
    authorityReference: 'Regional Sovereign ccTLD Zones',
    description: 'Official national government portals and foreign ministries across Latin America.',
  },
  {
    id: 'nato-coalition',
    name: 'NATO & Multilateral Security Alliances',
    scope: 'International & Treaty',
    suffixes: ['.nato.int', '.shape.nato.int', '.int'],
    authorityReference: 'IANA .int Treaty Organization Registry',
    description: 'Treaty-established intergovernmental organizations including NATO commands and partner bodies.',
  },
  {
    id: 'un-itu-global',
    name: 'United Nations, ITU & Diplomatic Bodies',
    scope: 'International & Treaty',
    suffixes: ['.un.org', '.who.int', '.itu.int', '.interpol.int', '.iaea.org', '.icao.int'],
    authorityReference: 'UN Charter & IANA .int Governance',
    description: 'United Nations secretariat, International Telecommunication Union, and recognized global agencies.',
  },
];

// Restrict generic `.us` matching to structured official US government subdomains only (RFC 1480)
const OFFICIAL_US_SUBDOMAIN_RE = /^(?:[a-z0-9-]+\.)*(?:state|city|co|county|ci|twp|town|fed|lib|k12|courts?)(?:\.[a-z0-9-]+)?\.[a-z]{2}\.us$/;

export function createDefaultGovAccessPolicy(): GovAccessPolicyConfig {
  return {
    boundLine: GOV_ACCESS_BOUND_LINE,
    enabled: true,
    locked: true,
    enforceHeaderGate: true,
    allowedScopes: [...ALL_GOV_ACCESS_SCOPES],
    ownerEmailAllowlist: [DEFAULT_OWNER_EMAIL],
    updatedAtIso: new Date().toISOString(),
  };
}

export function normalizeGovAccessPolicy(
  input?: Partial<GovAccessPolicyConfig> | null
): GovAccessPolicyConfig {
  const defaults = createDefaultGovAccessPolicy();
  if (!input || typeof input !== 'object') return defaults;

  const validScopes = Array.isArray(input.allowedScopes)
    ? input.allowedScopes.filter((s): s is GovAccessScope =>
        ALL_GOV_ACCESS_SCOPES.includes(s as GovAccessScope)
      )
    : defaults.allowedScopes;

  const allowlist = Array.isArray(input.ownerEmailAllowlist)
    ? Array.from(
        new Set(
          input.ownerEmailAllowlist
            .map((e) => String(e || '').trim().toLowerCase())
            .filter((e) => e.includes('@') && e.includes('.'))
        )
      )
    : defaults.ownerEmailAllowlist;

  return {
    boundLine: GOV_ACCESS_BOUND_LINE,
    enabled: typeof input.enabled === 'boolean' ? input.enabled : defaults.enabled,
    locked: typeof input.locked === 'boolean' ? input.locked : defaults.locked,
    enforceHeaderGate:
      typeof input.enforceHeaderGate === 'boolean'
        ? input.enforceHeaderGate
        : defaults.enforceHeaderGate,
    allowedScopes: validScopes.length > 0 ? validScopes : [...ALL_GOV_ACCESS_SCOPES],
    ownerEmailAllowlist: allowlist.length > 0 ? allowlist : [DEFAULT_OWNER_EMAIL],
    updatedAtIso:
      typeof input.updatedAtIso === 'string' && input.updatedAtIso
        ? input.updatedAtIso
        : defaults.updatedAtIso,
  };
}

export function extractNormalizedDomain(rawInput: string): string {
  const trimmed = String(rawInput || '').trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('@')) {
    const parts = trimmed.split('@');
    return (parts[parts.length - 1] || '').replace(/^\.+|\.+$/g, '');
  }
  return trimmed
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .replace(/^\.+|\.+$/g, '');
}

export function filterGovAccessTiers(
  tiers: ReadonlyArray<GovAccessTier>,
  scope: 'All' | GovAccessScope
): GovAccessTier[] {
  if (scope === 'All') return [...tiers];
  return tiers.filter((tier) => tier.scope === scope);
}

function matchesSuffix(domain: string, suffix: string): boolean {
  const cleanSuffix = suffix.toLowerCase();
  const bare = cleanSuffix.startsWith('.') ? cleanSuffix.slice(1) : cleanSuffix;
  if (cleanSuffix === '.us') {
    return OFFICIAL_US_SUBDOMAIN_RE.test(domain);
  }
  return domain === bare || domain.endsWith(cleanSuffix);
}

export function evaluateGovAccessRequest(
  rawIdentity: string,
  policy: GovAccessPolicyConfig
): GovAccessEvaluationResult {
  const cleanInput = String(rawIdentity || '').trim().toLowerCase();
  const domain = extractNormalizedDomain(cleanInput);
  const policyMode = !policy.enabled
    ? 'open'
    : policy.locked
    ? 'gov-only-locked'
    : 'gov-only-active';

  if (!cleanInput || !domain || !domain.includes('.')) {
    return {
      allowed: false,
      input: cleanInput,
      normalizedDomain: domain,
      matchedTierId: null,
      matchedTierName: null,
      matchedScope: null,
      matchedRule: null,
      policyMode,
      reason: 'Enter a valid email address or domain name (e.g., ops@state.gov or nato.int).',
    };
  }

  if (!policy.enabled) {
    return {
      allowed: true,
      input: cleanInput,
      normalizedDomain: domain,
      matchedTierId: null,
      matchedTierName: null,
      matchedScope: null,
      matchedRule: 'policy-open',
      policyMode,
      reason: 'Government-only policy is currently disabled; access is open inside this app.',
    };
  }

  // Check explicit local workspace owner override so the owner is never locked out
  if (cleanInput.includes('@') && policy.ownerEmailAllowlist.includes(cleanInput)) {
    return {
      allowed: true,
      input: cleanInput,
      normalizedDomain: domain,
      matchedTierId: 'owner-override',
      matchedTierName: 'Authorized App Owner Override',
      matchedScope: 'Owner Override',
      matchedRule: cleanInput,
      policyMode,
      reason: 'Allowed via local workspace owner allowlist override (not a government credential).',
    };
  }

  // Evaluate government tiers in priority order (specific agencies before broad suffixes)
  const orderedTiers = [...GOV_ACCESS_TIERS].sort((a, b) => {
    const aMax = Math.max(...a.suffixes.map((s) => s.length));
    const bMax = Math.max(...b.suffixes.map((s) => s.length));
    return bMax - aMax;
  });

  for (const tier of orderedTiers) {
    if (!policy.allowedScopes.includes(tier.scope)) continue;
    for (const suffix of tier.suffixes) {
      if (tier.id === 'us-state-local' && suffix === '.gov') continue; // covered by us-fed-gov
      if (matchesSuffix(domain, suffix)) {
        return {
          allowed: true,
          input: cleanInput,
          normalizedDomain: domain,
          matchedTierId: tier.id,
          matchedTierName: tier.name,
          matchedScope: tier.scope,
          matchedRule: suffix,
          policyMode,
          reason: `Matched ${tier.scope} rule (${suffix}) — ${tier.authorityReference}. Note: domain policy check only, not PKI/PIV verification.`,
        };
      }
    }
  }

  // Handle disabled-scope message honestly if domain would have matched a turned-off scope
  for (const tier of orderedTiers) {
    if (policy.allowedScopes.includes(tier.scope)) continue;
    for (const suffix of tier.suffixes) {
      if (matchesSuffix(domain, suffix)) {
        return {
          allowed: false,
          input: cleanInput,
          normalizedDomain: domain,
          matchedTierId: tier.id,
          matchedTierName: tier.name,
          matchedScope: tier.scope,
          matchedRule: suffix,
          policyMode,
          reason: `Denied: ${tier.scope} (${suffix}) is currently excluded from the active jurisdiction allowlist.`,
        };
      }
    }
  }

  return {
    allowed: false,
    input: cleanInput,
    normalizedDomain: domain,
    matchedTierId: null,
    matchedTierName: null,
    matchedScope: null,
    matchedRule: null,
    policyMode,
    reason: `Denied under US & International Government Access-Only policy. "${domain}" does not match an authorized government or treaty domain.`,
  };
}

export function redactGovAccessPolicyForPublic(
  policy: GovAccessPolicyConfig
): Omit<GovAccessPolicyConfig, 'ownerEmailAllowlist'> & { ownerEmailAllowlist: string[] } {
  return {
    ...policy,
    ownerEmailAllowlist: [],
  };
}

