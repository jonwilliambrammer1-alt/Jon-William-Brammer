import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  buildFirestoreProbeUrl,
  getFirestoreTransportSettings,
  isClientOfflineError,
  isFirestoreReachableHttpStatus,
  isPermissionDeniedError,
} from './utils/firebaseHelpers';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

/* CRITICAL: Pass firestoreDatabaseId explicitly so Enterprise Edition routes properly.
 * Force HTTPS long-polling (25s timeout) + memoryLocalCache so sandboxed iframes,
 * proxies, and VPNs do not fail the initial WebChannel stream with `[code=unavailable]`
 * or IndexedDB errors. */
function createFirestoreClient(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        ...getFirestoreTransportSettings(),
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function probeFirestoreRestEndpoint(): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = buildFirestoreProbeUrl(
      firebaseConfig.projectId,
      firebaseConfig.firestoreDatabaseId
    );
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    return isFirestoreReachableHttpStatus(res.status);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function testConnection(): Promise<'online' | 'offline'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }

  const testDocRef = doc(db, 'test', 'connection');
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await getDocFromServer(testDocRef);
      return 'online';
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        // Permission denied on default-deny test doc confirms the server responded cleanly
        return 'online';
      }
      if (!isClientOfflineError(error)) {
        return 'online';
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
    }
  }

  // Fallback REST check distinguishes a blocked WebChannel stream from a real outage
  const restReachable = await probeFirestoreRestEndpoint();
  if (restReachable) {
    return 'online';
  }

  console.warn('Firestore is temporarily unreachable; cloud sync will reconnect automatically.');
  return 'offline';
}

function sanitizeDocId(rawId: string): string {
  const clean = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return clean || `doc_${Date.now()}`;
}

export async function syncUserProfileToFirestore(badgeNumber: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) return;
  const path = `users/${user.uid}/profile/info`;
  const ref = doc(db, 'users', user.uid, 'profile', 'info');
  const displayName = (user.displayName || user.email.split('@')[0] || 'User').slice(0, 120);
  const cleanBadge = (badgeNumber.trim() || 'JBEG-SEC-2026-0001').slice(0, 64);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await setDoc(
        ref,
        {
          ownerId: user.uid,
          displayName,
          email: snap.data().email,
          badgeNumber: cleanBadge,
          createdAt: snap.data().createdAt,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName,
        email: user.email.slice(0, 254),
        badgeNumber: cleanBadge,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncWorkspaceMetaToFirestore(payload: {
  activeMainTab: 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef';
  isLiveMode: boolean;
  badgeNumber: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/workspace/state`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'workspace', 'state'), {
      ownerId: user.uid,
      activeMainTab: payload.activeMainTab,
      isLiveMode: Boolean(payload.isLiveMode),
      badgeNumber: (payload.badgeNumber.trim() || 'JBEG-SEC-2026-0001').slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveVoiceCommandToFirestore(entry: {
  id: string;
  transcript: string;
  commandMatched: string;
  commandId: string;
  source: 'mic' | 'simulated';
  confidence: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const docId = sanitizeDocId(entry.id);
  const path = `users/${user.uid}/voiceCommands/${docId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'voiceCommands', docId), {
      ownerId: user.uid,
      transcript: (entry.transcript.trim() || 'voice command').slice(0, 240),
      commandMatched: (entry.commandMatched.trim() || 'command').slice(0, 120),
      commandId: sanitizeDocId(entry.commandId).slice(0, 64),
      source: entry.source === 'mic' ? 'mic' : 'simulated',
      confidence: (entry.confidence.trim() || '98.5%').slice(0, 16),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncRecipesToFirestore(
  recipes: ReadonlyArray<{
    id: string;
    title: string;
    description?: string;
    category?: string;
    prepTime?: number;
    cookTime?: number;
    servings?: number;
    isFavorite?: boolean;
  }>
): Promise<number> {
  const user = auth.currentUser;
  if (!user) return 0;
  let savedCount = 0;
  for (const recipe of recipes.slice(0, 50)) {
    const docId = sanitizeDocId(recipe.id);
    const path = `users/${user.uid}/recipes/${docId}`;
    const ref = doc(db, 'users', user.uid, 'recipes', docId);
    const cleanTitle = (recipe.title || 'Untitled Recipe').trim().slice(0, 160);
    const cleanDesc = (recipe.description || '').slice(0, 1000);
    const cleanCategory = (recipe.category || 'General').trim().slice(0, 60);
    const prepTime = Math.min(1440, Math.max(0, Number(recipe.prepTime) || 0));
    const cookTime = Math.min(1440, Math.max(0, Number(recipe.cookTime) || 0));
    const servings = Math.min(100, Math.max(1, Number(recipe.servings) || 1));
    const isFavorite = Boolean(recipe.isFavorite);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await setDoc(
          ref,
          {
            ownerId: user.uid,
            title: cleanTitle,
            description: cleanDesc,
            category: cleanCategory,
            prepTime,
            cookTime,
            servings,
            isFavorite,
            createdAt: snap.data().createdAt,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        await setDoc(ref, {
          ownerId: user.uid,
          title: cleanTitle,
          description: cleanDesc,
          category: cleanCategory,
          prepTime,
          cookTime,
          servings,
          isFavorite,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      savedCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  return savedCount;
}

export async function listUserCloudStats(): Promise<{
  recipeCount: number;
  voiceCommandCount: number;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return { recipeCount: 0, voiceCommandCount: 0 };
  const recipesPath = `users/${user.uid}/recipes`;
  const voicePath = `users/${user.uid}/voiceCommands`;
  const loadRecipes = async () => {
    try {
      return await getDocs(
        query(collection(db, recipesPath), where('ownerId', '==', user.uid), limit(50))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, recipesPath);
    }
  };
  const loadVoiceCommands = async () => {
    try {
      return await getDocs(
        query(collection(db, voicePath), where('ownerId', '==', user.uid), limit(50))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, voicePath);
    }
  };
  const [recipeSnap, voiceSnap] = await Promise.all([loadRecipes(), loadVoiceCommands()]);
  return {
    recipeCount: recipeSnap.size,
    voiceCommandCount: voiceSnap.size,
  };
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
