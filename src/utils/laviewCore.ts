export type LaViewRegion = 'us' | 'eu' | 'ap';

export type LaViewDeviceType = 'wifi-cloud' | 'nvr-local' | 'dvr-local' | 'nvms-p2p';

export interface LaViewRegionOption {
  id: LaViewRegion;
  label: string;
  portalUrl: string;
  hostLabel: string;
}

export interface LaViewPortalLink {
  id: string;
  title: string;
  description: string;
  url: string;
  actionLabel: string;
}

export interface LaViewQrStep {
  id: string;
  title: string;
  detail: string;
}

export interface LaViewDeviceProfile {
  id: string;
  name: string;
  deviceType: LaViewDeviceType;
  region: LaViewRegion;
  hostOrP2p: string;
  port?: number;
  username?: string;
  notes?: string;
  createdAt: string;
}

export interface LaViewDeviceInput {
  name: string;
  deviceType: LaViewDeviceType;
  region: LaViewRegion;
  hostOrP2p: string;
  port?: number | string | null;
  username?: string;
  notes?: string;
}

export interface LaViewPublicAccount {
  email: string;
  region: LaViewRegion;
  createdAt: string;
  lastLoginAt: string;
}

export const LAVIEW_REMEMBERED_EMAIL_KEY = 'apex_laview_remembered_email';
export const LAVIEW_REMEMBERED_REGION_KEY = 'apex_laview_remembered_region';

export const LAVIEW_ACCOUNT_LOGIN_URL = 'https://www.laviewusa.com/account/login';
export const LAVIEW_PASSWORD_RESET_URL = 'https://www.laviewusa.com/account/login#recover';
export const LAVIEW_SUPPORT_URL = 'https://www.laviewusa.com/pages/support';

export const LAVIEW_REGIONS: readonly LaViewRegionOption[] = [
  {
    id: 'us',
    label: 'United States / Americas',
    portalUrl: 'https://ipc-us.ismartlife.me',
    hostLabel: 'ipc-us.ismartlife.me',
  },
  {
    id: 'eu',
    label: 'Europe',
    portalUrl: 'https://ipc-eu.ismartlife.me',
    hostLabel: 'ipc-eu.ismartlife.me',
  },
  {
    id: 'ap',
    label: 'Asia-Pacific',
    portalUrl: 'https://ipc-in.ismartlife.me',
    hostLabel: 'ipc-in.ismartlife.me',
  },
];

export const LAVIEW_DEVICE_TYPES: ReadonlyArray<{
  id: LaViewDeviceType;
  label: string;
  defaultPort: number | null;
  hostPlaceholder: string;
}> = [
  {
    id: 'wifi-cloud',
    label: 'Wi-Fi Camera (LaView App)',
    defaultPort: null,
    hostPlaceholder: 'Camera label or cloud serial',
  },
  {
    id: 'nvr-local',
    label: 'NVR System (Local IP)',
    defaultPort: 80,
    hostPlaceholder: '192.168.1.120 or nvr.example.com',
  },
  {
    id: 'dvr-local',
    label: 'DVR System (Local IP)',
    defaultPort: 80,
    hostPlaceholder: '192.168.1.130',
  },
  {
    id: 'nvms-p2p',
    label: 'NVMS V3 / NVMS7000 (P2P)',
    defaultPort: 8000,
    hostPlaceholder: 'P2P serial or DDNS host',
  },
];

export const LAVIEW_QR_STEPS: readonly LaViewQrStep[] = [
  {
    id: 'open-portal',
    title: 'Open the LaView Web Portal',
    detail: 'Launch the regional iSmartLife web viewer in a new browser tab.',
  },
  {
    id: 'open-mobile-app',
    title: 'Open the LaView Mobile App',
    detail: 'Sign in on your phone, tap the Me tab, and select the QR scanner icon.',
  },
  {
    id: 'scan-code',
    title: 'Scan the Portal QR Code',
    detail: 'Point your phone camera at the QR code shown on the web portal screen.',
  },
  {
    id: 'confirm-login',
    title: 'Authorize Browser Login',
    detail: 'Tap Confirm Login on your phone to unlock your live Wi-Fi camera feeds.',
  },
];

export function isLaViewRegion(value: unknown): value is LaViewRegion {
  return value === 'us' || value === 'eu' || value === 'ap';
}

export function isLaViewDeviceType(value: unknown): value is LaViewDeviceType {
  return (
    value === 'wifi-cloud' ||
    value === 'nvr-local' ||
    value === 'dvr-local' ||
    value === 'nvms-p2p'
  );
}

export function getRegionOption(region: LaViewRegion): LaViewRegionOption {
  return LAVIEW_REGIONS.find((r) => r.id === region) ?? LAVIEW_REGIONS[0];
}

export function getPortalLinks(region: LaViewRegion): LaViewPortalLink[] {
  const regionInfo = getRegionOption(region);
  return [
    {
      id: 'web-viewer',
      title: 'LaView Web Viewer Portal',
      description: `Official browser live-view portal for Wi-Fi cameras (${regionInfo.hostLabel}) via mobile QR login.`,
      url: regionInfo.portalUrl,
      actionLabel: 'Open Web Viewer',
    },
    {
      id: 'store-account',
      title: 'LaView Account & Orders',
      description: 'Sign in to your LaView USA customer account to manage hardware warranty and orders.',
      url: LAVIEW_ACCOUNT_LOGIN_URL,
      actionLabel: 'Open Account Login',
    },
    {
      id: 'support-docs',
      title: 'Setup & NVMS Downloads',
      description: 'Official guides for LaView mobile pairing and NVMS V3 / NVMS7000 desktop clients.',
      url: LAVIEW_SUPPORT_URL,
      actionLabel: 'Open Support',
    },
  ];
}

export function validateLaViewEmail(email: unknown): string | null {
  if (typeof email !== 'string') return 'Enter a valid email address.';
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return 'Enter a valid email address.';
  // Simple, safe RFC-inspired check without backtracking risk
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return 'Enter a valid email address (for example, name@example.com).';
  }
  return null;
}

export function normalizeLaViewEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateLaViewPassword(password: unknown, mode: 'setup' | 'login' = 'setup'): string | null {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length === 0) return 'Password is required.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (mode === 'setup' && password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  return null;
}

export function parseDevicePort(raw: unknown): { port: number | undefined; error: string | null } {
  if (raw === undefined || raw === null || raw === '') {
    return { port: undefined, error: null };
  }
  const str = String(raw).trim();
  if (!str) return { port: undefined, error: null };
  if (!/^\d{1,5}$/.test(str)) {
    return { port: undefined, error: 'Port must be a number between 1 and 65535.' };
  }
  const parsed = Number.parseInt(str, 10);
  if (parsed < 1 || parsed > 65535) {
    return { port: undefined, error: 'Port must be a number between 1 and 65535.' };
  }
  return { port: parsed, error: null };
}

export function isSafeHostOrP2p(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 180) return false;
  // Reject schemes, whitespace, slashes, quotes, angle brackets
  if (/[\s/<>"'`\\]/.test(trimmed) || trimmed.includes('://')) return false;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  // Allow IPv4, hostnames, DDNS names, alphanumeric serial/P2P IDs with dashes/underscores/dots
  return /^[a-zA-Z0-9._:-]+$/.test(trimmed);
}

export function validateDeviceInput(input: LaViewDeviceInput): {
  error: string | null;
  normalized?: {
    name: string;
    deviceType: LaViewDeviceType;
    region: LaViewRegion;
    hostOrP2p: string;
    port?: number;
    username?: string;
    notes?: string;
  };
} {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 80) {
    return { error: 'Enter a device name (1 to 80 characters).' };
  }
  if (!isLaViewDeviceType(input.deviceType)) {
    return { error: 'Select a valid LaView device type.' };
  }
  const region: LaViewRegion = isLaViewRegion(input.region) ? input.region : 'us';

  const hostOrP2p = typeof input.hostOrP2p === 'string' ? input.hostOrP2p.trim() : '';
  if (!isSafeHostOrP2p(hostOrP2p)) {
    return {
      error: 'Enter a valid IP address, hostname, or P2P serial without spaces or URL schemes.',
    };
  }

  const { port, error: portError } = parseDevicePort(input.port);
  if (portError) return { error: portError };

  const username = typeof input.username === 'string' ? input.username.trim().slice(0, 64) : '';
  const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 240) : '';

  return {
    error: null,
    normalized: {
      name,
      deviceType: input.deviceType,
      region,
      hostOrP2p,
      ...(port !== undefined ? { port } : {}),
      ...(username ? { username } : {}),
      ...(notes ? { notes } : {}),
    },
  };
}

export function buildDeviceAccessUrl(profile: Pick<LaViewDeviceProfile, 'deviceType' | 'region' | 'hostOrP2p' | 'port'>): string | null {
  if (profile.deviceType === 'wifi-cloud') {
    return getRegionOption(profile.region).portalUrl;
  }
  if (profile.deviceType === 'nvms-p2p') {
    return null;
  }
  const host = profile.hostOrP2p.trim();
  if (!isSafeHostOrP2p(host)) return null;
  const isHttps = profile.port === 443 || profile.port === 8443;
  const scheme = isHttps ? 'https' : 'http';
  const portSegment =
    profile.port && profile.port !== (isHttps ? 443 : 80) ? `:${profile.port}` : '';
  try {
    const parsed = new URL(`${scheme}://${host}${portSegment}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function computeChecklistProgress(completedIds: readonly string[]): {
  completed: number;
  total: number;
  percent: number;
} {
  const validSet = new Set(LAVIEW_QR_STEPS.map((s) => s.id));
  const completed = new Set(completedIds.filter((id) => validSet.has(id))).size;
  const total = LAVIEW_QR_STEPS.length;
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export function formatDeviceTypeLabel(type: LaViewDeviceType): string {
  return LAVIEW_DEVICE_TYPES.find((d) => d.id === type)?.label ?? type;
}
