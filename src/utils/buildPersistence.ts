export const DEFAULT_BUILD_ARCHIVE_NAME =
  'JONBRAMMER Enterprise Government Part One Final Build';
export const BUILD_ARCHIVE_NAME_KEY = 'apex_build_archive_name';

export interface SafeStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const NOOP_STORAGE: SafeStorageLike = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const storage = window.localStorage;
    if (!storage) return null;
    return storage;
  } catch {
    return null;
  }
}

export function getSafeStorageOrNoop(): SafeStorageLike {
  return getSafeLocalStorage() ?? NOOP_STORAGE;
}

export function safeGetStorageItem(key: string): string | null {
  try {
    const storage = getSafeLocalStorage();
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSetStorageItem(key: string, value: string): void {
  try {
    const storage = getSafeLocalStorage();
    if (storage) {
      storage.setItem(key, value);
    }
  } catch {
    // Ignore storage access, quota, or private browsing errors
  }
}

export function safeRemoveStorageItem(key: string): void {
  try {
    const storage = getSafeLocalStorage();
    if (storage) {
      storage.removeItem(key);
    }
  } catch {
    // Ignore storage access or private browsing errors
  }
}

export function loadSavedState<T>(key: string, fallback: T): T {
  try {
    const raw = safeGetStorageItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveState<T>(key: string, value: T): void {
  try {
    safeSetStorageItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Failed to persist ${key}:`, err);
  }
}

export function getSavedBuildArchiveName(): string {
  const saved = safeGetStorageItem(BUILD_ARCHIVE_NAME_KEY);
  return saved && saved.trim() ? saved.trim() : DEFAULT_BUILD_ARCHIVE_NAME;
}

export function setSavedBuildArchiveName(name: string): string {
  const clean = name.trim() || DEFAULT_BUILD_ARCHIVE_NAME;
  safeSetStorageItem(BUILD_ARCHIVE_NAME_KEY, clean);
  return clean;
}

export function collectAllBuildSnapshot(): Record<string, string> {
  const snapshot: Record<string, string> = {};
  try {
    const storage = getSafeLocalStorage();
    if (!storage) return snapshot;
    const prefixes = ['apex_', 'jbeg_', 'chefscale_'];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && prefixes.some((p) => key.startsWith(p))) {
        const value = storage.getItem(key);
        if (value !== null) {
          snapshot[key] = value;
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return snapshot;
}

export async function saveEntireBuildToVault(customBuildName?: string): Promise<{
  savedAt: string;
  keyCount: number;
  sha256: string;
  algorithm: string;
  buildName: string;
  archiveFile: string;
}> {
  const buildName = setSavedBuildArchiveName(customBuildName || getSavedBuildArchiveName());
  const snapshot = collectAllBuildSnapshot();
  const res = await fetch('/api/build-vault/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snapshot, buildName }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save build snapshot.');
  }
  saveState('apex_last_build_save', data);
  return data;
}

export async function restoreEntireBuildFromVault(buildName?: string): Promise<{
  savedAt: string;
  keyCount: number;
  sha256: string;
  buildName?: string;
}> {
  const url = buildName
    ? `/api/build-vault/restore?buildName=${encodeURIComponent(buildName)}`
    : '/api/build-vault/restore';
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to restore build snapshot.');
  }
  if (data.snapshot && typeof data.snapshot === 'object') {
    Object.entries(data.snapshot as Record<string, unknown>).forEach(([key, val]) => {
      if (typeof val === 'string') {
        safeSetStorageItem(key, val);
      }
    });
  }
  if (data.buildName) {
    setSavedBuildArchiveName(data.buildName);
  }
  return {
    savedAt: data.savedAt,
    keyCount: data.keyCount,
    sha256: data.sha256,
    buildName: data.buildName,
  };
}
