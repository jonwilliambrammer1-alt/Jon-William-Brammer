import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  LAVIEW_QR_STEPS,
  isLaViewRegion,
  normalizeLaViewEmail,
  validateDeviceInput,
  validateLaViewEmail,
  validateLaViewPassword,
  type LaViewDeviceInput,
  type LaViewDeviceProfile,
  type LaViewPublicAccount,
  type LaViewRegion,
} from './laviewCore.ts';

interface StoredAccount {
  email: string;
  region: LaViewRegion;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
}

interface StoredVault {
  account: StoredAccount | null;
  profiles: LaViewDeviceProfile[];
  completedSteps: string[];
}

interface SessionRecord {
  token: string;
  email: string;
  expiresAtMs: number;
}

interface FailedAttemptRecord {
  count: number;
  windowStartMs: number;
}

const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 8;
const MAX_PROFILES = 50;
const SCRYPT_KEYLEN = 64;
const VALID_STEP_IDS = new Set(LAVIEW_QR_STEPS.map((s) => s.id));

function createEmptyVault(): StoredVault {
  return {
    account: null,
    profiles: [],
    completedSteps: [],
  };
}

function hashPassword(password: string, saltHex: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, Buffer.from(saltHex, 'hex'), SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function verifyPassword(password: string, saltHex: string, expectedHashHex: string): Promise<boolean> {
  const actualHex = await hashPassword(password, saltHex);
  const actual = Buffer.from(actualHex, 'hex');
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function toPublicAccount(account: StoredAccount): LaViewPublicAccount {
  return {
    email: account.email,
    region: account.region,
    createdAt: account.createdAt,
    lastLoginAt: account.lastLoginAt,
  };
}

export class LaViewVaultServer {
  private readonly vaultFilePath: string;
  private vault: StoredVault;
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly failedAttempts = new Map<string, FailedAttemptRecord>();

  constructor(vaultDir: string) {
    const resolvedDir = path.resolve(vaultDir);
    const candidate = path.resolve(resolvedDir, 'laview_vault.json');
    if (!candidate.startsWith(resolvedDir + path.sep)) {
      throw new Error('Invalid LaView vault path.');
    }
    if (!fs.existsSync(resolvedDir)) {
      fs.mkdirSync(resolvedDir, { recursive: true });
    }
    this.vaultFilePath = candidate;
    this.vault = this.loadFromDisk();
  }

  private loadFromDisk(): StoredVault {
    try {
      if (!fs.existsSync(this.vaultFilePath)) return createEmptyVault();
      const raw = JSON.parse(fs.readFileSync(this.vaultFilePath, 'utf-8')) as Partial<StoredVault>;
      const account =
        raw.account &&
        typeof raw.account.email === 'string' &&
        typeof raw.account.passwordHash === 'string' &&
        typeof raw.account.passwordSalt === 'string'
          ? {
              email: raw.account.email,
              region: isLaViewRegion(raw.account.region) ? raw.account.region : 'us',
              passwordSalt: raw.account.passwordSalt,
              passwordHash: raw.account.passwordHash,
              createdAt: typeof raw.account.createdAt === 'string' ? raw.account.createdAt : new Date().toISOString(),
              lastLoginAt:
                typeof raw.account.lastLoginAt === 'string' ? raw.account.lastLoginAt : new Date().toISOString(),
            }
          : null;
      const profiles = Array.isArray(raw.profiles) ? raw.profiles.slice(0, MAX_PROFILES) : [];
      const completedSteps = Array.isArray(raw.completedSteps)
        ? raw.completedSteps.filter((id): id is string => typeof id === 'string' && VALID_STEP_IDS.has(id))
        : [];
      return { account, profiles, completedSteps };
    } catch {
      return createEmptyVault();
    }
  }

  private persistToDisk(): void {
    const tempPath = `${this.vaultFilePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(this.vault, null, 2), { mode: 0o600 });
    fs.renameSync(tempPath, this.vaultFilePath);
  }

  private issueSession(email: string): { token: string; expiresAt: string } {
    this.pruneExpiredSessions();
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAtMs = Date.now() + SESSION_TTL_MS;
    this.sessions.set(token, { token, email, expiresAtMs });
    return { token, expiresAt: new Date(expiresAtMs).toISOString() };
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    for (const [key, session] of this.sessions.entries()) {
      if (session.expiresAtMs <= now) {
        this.sessions.delete(key);
      }
    }
  }

  private checkRateLimit(clientKey: string): boolean {
    const now = Date.now();
    const record = this.failedAttempts.get(clientKey);
    if (!record) return true;
    if (now - record.windowStartMs > RATE_LIMIT_WINDOW_MS) {
      this.failedAttempts.delete(clientKey);
      return true;
    }
    return record.count < MAX_FAILED_ATTEMPTS;
  }

  private recordFailedAttempt(clientKey: string): void {
    const now = Date.now();
    const record = this.failedAttempts.get(clientKey);
    if (!record || now - record.windowStartMs > RATE_LIMIT_WINDOW_MS) {
      this.failedAttempts.set(clientKey, { count: 1, windowStartMs: now });
      return;
    }
    record.count += 1;
  }

  private clearFailedAttempts(clientKey: string): void {
    this.failedAttempts.delete(clientKey);
  }

  public verifyBearerToken(authHeader: string | undefined): SessionRecord | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) return null;
    this.pruneExpiredSessions();
    const session = this.sessions.get(token);
    if (!session) return null;
    if (!this.vault.account || session.email !== this.vault.account.email) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  public getStatus(authHeader: string | undefined) {
    const session = this.verifyBearerToken(authHeader);
    if (!session || !this.vault.account) {
      return {
        configured: Boolean(this.vault.account),
        authenticated: false,
        defaultRegion: this.vault.account?.region ?? ('us' as LaViewRegion),
      };
    }
    return {
      configured: true,
      authenticated: true,
      account: toPublicAccount(this.vault.account),
      profiles: this.vault.profiles,
      completedSteps: this.vault.completedSteps,
      expiresAt: new Date(session.expiresAtMs).toISOString(),
    };
  }

  public async setupAccount(payload: { email?: unknown; password?: unknown; region?: unknown }) {
    if (this.vault.account) {
      return { ok: false as const, status: 409, error: 'A LaView workspace login is already configured. Please sign in.' };
    }
    const emailError = validateLaViewEmail(payload.email);
    if (emailError) return { ok: false as const, status: 400, error: emailError };
    const passwordError = validateLaViewPassword(payload.password, 'setup');
    if (passwordError) return { ok: false as const, status: 400, error: passwordError };

    const email = normalizeLaViewEmail(payload.email as string);
    const region: LaViewRegion = isLaViewRegion(payload.region) ? payload.region : 'us';
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await hashPassword(payload.password as string, salt);
    const now = new Date().toISOString();

    this.vault.account = {
      email,
      region,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      lastLoginAt: now,
    };
    this.persistToDisk();

    const session = this.issueSession(email);
    return {
      ok: true as const,
      token: session.token,
      expiresAt: session.expiresAt,
      account: toPublicAccount(this.vault.account),
      profiles: this.vault.profiles,
      completedSteps: this.vault.completedSteps,
    };
  }

  public async login(
    payload: { email?: unknown; password?: unknown; region?: unknown },
    clientKey: string
  ) {
    if (!this.checkRateLimit(clientKey)) {
      return {
        ok: false as const,
        status: 429,
        error: 'Too many failed sign-in attempts. Please wait a few minutes before retrying.',
      };
    }
    if (!this.vault.account) {
      return {
        ok: false as const,
        status: 404,
        error: 'No LaView workspace login is configured yet. Create your login first.',
      };
    }
    const emailError = validateLaViewEmail(payload.email);
    if (emailError) return { ok: false as const, status: 400, error: emailError };
    const passwordError = validateLaViewPassword(payload.password, 'login');
    if (passwordError) return { ok: false as const, status: 400, error: passwordError };

    const email = normalizeLaViewEmail(payload.email as string);
    const emailMatches = email === this.vault.account.email;
    const passwordMatches = await verifyPassword(
      payload.password as string,
      this.vault.account.passwordSalt,
      this.vault.account.passwordHash
    );

    if (!emailMatches || !passwordMatches) {
      this.recordFailedAttempt(clientKey);
      return {
        ok: false as const,
        status: 401,
        error: 'Invalid email or password.',
      };
    }

    this.clearFailedAttempts(clientKey);
    if (isLaViewRegion(payload.region)) {
      this.vault.account.region = payload.region;
    }
    this.vault.account.lastLoginAt = new Date().toISOString();
    this.persistToDisk();

    const session = this.issueSession(this.vault.account.email);
    return {
      ok: true as const,
      token: session.token,
      expiresAt: session.expiresAt,
      account: toPublicAccount(this.vault.account),
      profiles: this.vault.profiles,
      completedSteps: this.vault.completedSteps,
    };
  }

  public logout(authHeader: string | undefined): void {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return;
    const token = authHeader.slice('Bearer '.length).trim();
    this.sessions.delete(token);
  }

  public async changePassword(
    authHeader: string | undefined,
    payload: { currentPassword?: unknown; newPassword?: unknown }
  ) {
    const session = this.verifyBearerToken(authHeader);
    if (!session || !this.vault.account) {
      return { ok: false as const, status: 401, error: 'Sign in first to update your password.' };
    }
    const currentErr = validateLaViewPassword(payload.currentPassword, 'login');
    if (currentErr) return { ok: false as const, status: 400, error: 'Enter your current password.' };
    const newErr = validateLaViewPassword(payload.newPassword, 'setup');
    if (newErr) return { ok: false as const, status: 400, error: newErr };

    const valid = await verifyPassword(
      payload.currentPassword as string,
      this.vault.account.passwordSalt,
      this.vault.account.passwordHash
    );
    if (!valid) {
      return { ok: false as const, status: 401, error: 'Current password is incorrect.' };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await hashPassword(payload.newPassword as string, salt);
    this.vault.account.passwordSalt = salt;
    this.vault.account.passwordHash = hash;
    this.persistToDisk();

    // Rotate active sessions so old tokens are invalidated
    this.sessions.clear();
    const nextSession = this.issueSession(this.vault.account.email);
    return {
      ok: true as const,
      token: nextSession.token,
      expiresAt: nextSession.expiresAt,
      account: toPublicAccount(this.vault.account),
    };
  }

  public updateRegion(authHeader: string | undefined, region: unknown) {
    const session = this.verifyBearerToken(authHeader);
    if (!session || !this.vault.account) {
      return { ok: false as const, status: 401, error: 'Authentication required.' };
    }
    if (!isLaViewRegion(region)) {
      return { ok: false as const, status: 400, error: 'Select a valid LaView region.' };
    }
    this.vault.account.region = region;
    this.persistToDisk();
    return { ok: true as const, account: toPublicAccount(this.vault.account) };
  }

  public addProfile(authHeader: string | undefined, input: LaViewDeviceInput) {
    const session = this.verifyBearerToken(authHeader);
    if (!session) {
      return { ok: false as const, status: 401, error: 'Authentication required.' };
    }
    if (this.vault.profiles.length >= MAX_PROFILES) {
      return { ok: false as const, status: 400, error: `You can save up to ${MAX_PROFILES} LaView devices.` };
    }
    const validation = validateDeviceInput(input);
    if (validation.error || !validation.normalized) {
      return { ok: false as const, status: 400, error: validation.error || 'Invalid device details.' };
    }
    const profile: LaViewDeviceProfile = {
      id: `laview-${crypto.randomBytes(6).toString('hex')}`,
      ...validation.normalized,
      createdAt: new Date().toISOString(),
    };
    this.vault.profiles = [profile, ...this.vault.profiles];
    this.persistToDisk();
    return { ok: true as const, profile, profiles: this.vault.profiles };
  }

  public deleteProfile(authHeader: string | undefined, profileId: string) {
    const session = this.verifyBearerToken(authHeader);
    if (!session) {
      return { ok: false as const, status: 401, error: 'Authentication required.' };
    }
    const before = this.vault.profiles.length;
    this.vault.profiles = this.vault.profiles.filter((p) => p.id !== profileId);
    if (this.vault.profiles.length === before) {
      return { ok: false as const, status: 404, error: 'Device profile not found.' };
    }
    this.persistToDisk();
    return { ok: true as const, profiles: this.vault.profiles };
  }

  public toggleChecklistStep(authHeader: string | undefined, stepId: unknown) {
    const session = this.verifyBearerToken(authHeader);
    if (!session) {
      return { ok: false as const, status: 401, error: 'Authentication required.' };
    }
    if (typeof stepId !== 'string' || !VALID_STEP_IDS.has(stepId)) {
      return { ok: false as const, status: 400, error: 'Invalid checklist step.' };
    }
    const set = new Set(this.vault.completedSteps);
    if (set.has(stepId)) {
      set.delete(stepId);
    } else {
      set.add(stepId);
    }
    this.vault.completedSteps = Array.from(set);
    this.persistToDisk();
    return { ok: true as const, completedSteps: this.vault.completedSteps };
  }

  public resetChecklist(authHeader: string | undefined) {
    const session = this.verifyBearerToken(authHeader);
    if (!session) {
      return { ok: false as const, status: 401, error: 'Authentication required.' };
    }
    this.vault.completedSteps = [];
    this.persistToDisk();
    return { ok: true as const, completedSteps: this.vault.completedSteps };
  }
}
