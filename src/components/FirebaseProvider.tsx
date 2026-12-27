import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
  auth,
  googleAuthProvider,
  listUserCloudStats,
  syncRecipesToFirestore,
  syncUserProfileToFirestore,
  syncWorkspaceMetaToFirestore,
  testConnection,
} from '../firebase';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  connectionStatus: 'checking' | 'online' | 'offline';
  projectId: string;
  databaseId: string;
  isBusy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  cloudStats: { recipeCount: number; voiceCommandCount: number } | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncWorkspaceSnapshot: (params: {
    badgeNumber: string;
    isLiveMode: boolean;
    activeMainTab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef';
    recipes: ReadonlyArray<{
      id: string;
      title: string;
      description?: string;
      category?: string;
      prepTime?: number;
      cookTime?: number;
      servings?: number;
      isFavorite?: boolean;
    }>;
  }) => Promise<void>;
  refreshCloudStats: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'online' | 'offline'>(
    'checking'
  );
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cloudStats, setCloudStats] = useState<{
    recipeCount: number;
    voiceCommandCount: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const runCheck = () => {
      testConnection().then((status) => {
        if (active) setConnectionStatus(status);
      });
    };
    runCheck();

    const handleOnline = () => runCheck();
    const handleOffline = () => {
      if (active) setConnectionStatus('offline');
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudStats(null);
      }
    });
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      unsubscribe();
    };
  }, []);

  const refreshCloudStats = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) return;
    try {
      const stats = await listUserCloudStats();
      setCloudStats(stats);
      setErrorMessage(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to read cloud stats.';
      setErrorMessage(message);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void refreshCloudStats();
    }
  }, [authReady, user, refreshCloudStats]);

  const signInWithGoogle = useCallback(async () => {
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      setUser(result.user);
      setStatusMessage(`Signed in as ${result.user.email || result.user.displayName || 'Google user'}.`);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setStatusMessage('Google sign-in cancelled.');
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setIsBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      await signOut(auth);
      setUser(null);
      setCloudStats(null);
      setStatusMessage('Signed out of Firebase.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sign-out failed.');
    } finally {
      setIsBusy(false);
    }
  }, []);

  const syncWorkspaceSnapshot = useCallback(
    async (params: {
      badgeNumber: string;
      isLiveMode: boolean;
      activeMainTab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef';
      recipes: ReadonlyArray<{
        id: string;
        title: string;
        description?: string;
        category?: string;
        prepTime?: number;
        cookTime?: number;
        servings?: number;
        isFavorite?: boolean;
      }>;
    }) => {
      if (!auth.currentUser) {
        setErrorMessage('Sign in with Google first to sync data to Firebase Firestore.');
        return;
      }
      setIsBusy(true);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        await syncUserProfileToFirestore(params.badgeNumber);
        await syncWorkspaceMetaToFirestore({
          activeMainTab: params.activeMainTab,
          isLiveMode: params.isLiveMode,
          badgeNumber: params.badgeNumber,
        });
        const syncedRecipes = await syncRecipesToFirestore(params.recipes);
        await refreshCloudStats();
        setStatusMessage(`Synced profile, workspace settings, and ${syncedRecipes} recipes to Firestore.`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Cloud sync failed.');
      } finally {
        setIsBusy(false);
      }
    },
    [refreshCloudStats]
  );

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        connectionStatus,
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIREBASE_DATABASE_ID,
        isBusy,
        statusMessage,
        errorMessage,
        cloudStats,
        signInWithGoogle,
        signOutUser,
        syncWorkspaceSnapshot,
        refreshCloudStats,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider.');
  }
  return ctx;
}
