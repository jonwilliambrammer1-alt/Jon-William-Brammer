export function isClientOfflineError(error: unknown): boolean {
  if (!error) return false;
  const code = typeof (error as { code?: unknown }).code === 'string'
    ? ((error as { code: string }).code || '').toLowerCase()
    : '';
  if (code === 'unavailable') return true;
  const message = error instanceof Error
    ? error.message.toLowerCase()
    : typeof error === 'string'
    ? error.toLowerCase()
    : '';
  return message.includes('the client is offline') || message.includes('client is offline');
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error) return false;
  const code = typeof (error as { code?: unknown }).code === 'string'
    ? ((error as { code: string }).code || '').toLowerCase()
    : '';
  if (code === 'permission-denied') return true;
  const message = error instanceof Error
    ? error.message.toLowerCase()
    : typeof error === 'string'
    ? error.toLowerCase()
    : '';
  return message.includes('missing or insufficient permissions');
}

export function isFirestoreReachableHttpStatus(status: number): boolean {
  return status === 200 || status === 403 || status === 404;
}

export function buildFirestoreProbeUrl(projectId: string, databaseId: string): string {
  const safeProject = encodeURIComponent(projectId.trim());
  const safeDb = encodeURIComponent(databaseId.trim() || '(default)');
  return `https://firestore.googleapis.com/v1/projects/${safeProject}/databases/${safeDb}/documents/test/connection`;
}

export interface FirestoreTransportSettings {
  experimentalForceLongPolling?: boolean;
  experimentalLongPollingOptions?: {
    timeoutSeconds: number;
  };
}

/**
 * Forces HTTPS long-polling (and a 25s hanging-GET timeout below common 30s proxy cutoffs)
 * in browser environments so iframes, proxies, and VPNs avoid initial WebChannel streaming
 * drops that surface as transient `[code=unavailable]` errors.
 */
export function getFirestoreTransportSettings(
  isBrowser: boolean = typeof window !== 'undefined'
): FirestoreTransportSettings {
  if (!isBrowser) return {};
  return {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 25,
    },
  };
}

