import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { classifyGoogleSignInError, type GoogleSignInErrorKind } from './workspaceAuthHelpers';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/contacts.readonly');
provider.addScope('https://www.googleapis.com/auth/user.phonenumbers.read');

export type GoogleSignInOutcome =
  | { status: 'success'; user: User; accessToken: string }
  | { status: 'cancelled' | 'error'; kind: GoogleSignInErrorKind; code: string; message: string; shouldLogError: boolean };

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess: (user: User, token: string) => void,
  onAuthFailure: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
};

export const googleSignInWithResult = async (): Promise<GoogleSignInOutcome> => {
  if (isSigningIn) {
    return {
      status: 'cancelled',
      kind: 'cancelled',
      code: 'auth/cancelled-popup-request',
      message: 'A Google sign-in window is already open. Finish or close it, then try again.',
      shouldLogError: false,
    };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      return {
        status: 'error',
        kind: 'error',
        code: 'auth/missing-access-token',
        message: 'Google sign-in completed, but no access token was returned. Please try again.',
        shouldLogError: true,
      };
    }
    cachedAccessToken = credential.accessToken;
    return { status: 'success', user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const classified = classifyGoogleSignInError(err);
    return {
      status: classified.kind === 'error' ? 'error' : 'cancelled',
      kind: classified.kind,
      code: classified.code,
      message: classified.message,
      shouldLogError: classified.shouldLogError,
    };
  } finally {
    isSigningIn = false;
  }
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  const outcome = await googleSignInWithResult();
  if (outcome.status === 'success') {
    return { user: outcome.user, accessToken: outcome.accessToken };
  }
  if (!outcome.shouldLogError) {
    return null;
  }
  throw new Error(outcome.message);
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
