export type GoogleSignInErrorKind = 'cancelled' | 'warning' | 'error';

export interface ClassifiedSignInError {
  code: string;
  kind: GoogleSignInErrorKind;
  message: string;
  shouldLogError: boolean;
}

export function classifyGoogleSignInError(err: unknown): ClassifiedSignInError {
  const errObj = err && typeof err === 'object' ? (err as { code?: unknown; message?: unknown }) : null;
  const code = typeof errObj?.code === 'string' ? errObj.code : '';
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';
  const combined = `${code} ${rawMessage}`.toLowerCase();

  if (
    code === 'auth/popup-closed-by-user' ||
    combined.includes('popup-closed-by-user') ||
    combined.includes('popup was closed before completion')
  ) {
    return {
      code: 'auth/popup-closed-by-user',
      kind: 'cancelled',
      message: 'Sign-in popup was closed before completion. Try again when ready, or continue in Secure Offline Mode below.',
      shouldLogError: false,
    };
  }

  if (
    code === 'auth/cancelled-popup-request' ||
    combined.includes('cancelled-popup-request')
  ) {
    return {
      code: 'auth/cancelled-popup-request',
      kind: 'cancelled',
      message: 'A previous sign-in window was cancelled. Click Sign in with Google again to reconnect.',
      shouldLogError: false,
    };
  }

  if (code === 'auth/popup-blocked' || combined.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      kind: 'warning',
      message: 'Your browser blocked the Google sign-in popup. Allow pop-ups for this site and try again, or use Secure Offline Mode below.',
      shouldLogError: false,
    };
  }

  if (
    code === 'auth/unauthorized-domain' ||
    combined.includes('unauthorized-domain')
  ) {
    return {
      code: 'auth/unauthorized-domain',
      kind: 'error',
      message: 'This preview domain is not currently authorized for Google sign-in. You can continue using Secure Offline Mode below.',
      shouldLogError: true,
    };
  }

  if (
    code === 'auth/network-request-failed' ||
    combined.includes('network-request-failed')
  ) {
    return {
      code: 'auth/network-request-failed',
      kind: 'warning',
      message: 'Network connection interrupted during Google sign-in. Check your connection and try again.',
      shouldLogError: false,
    };
  }

  return {
    code: code || 'auth/unknown',
    kind: 'error',
    message: rawMessage || 'Unable to complete Google sign-in. Please try again or use Secure Offline Mode below.',
    shouldLogError: true,
  };
}
