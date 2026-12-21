import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

/**
 * KONFIGURASI FIREBASE
 * ---------------------------------------------------------------------------
 * Aplikasi membaca kredensial Firebase dari file root `/firebase-applet-config.json`.
 * Jika Anda ingin memakai proyek Firebase Anda sendiri, cukup ganti nilai di
 * `/firebase-applet-config.json` (apiKey, authDomain, projectId, storageBucket,
 * messagingSenderId, appId, dan firestoreDatabaseId).
 */
export const FIREBASE_CONFIG = firebaseConfig;

const app = initializeApp(FIREBASE_CONFIG);

function createFirestoreInstance(): Firestore {
  const databaseId = FIREBASE_CONFIG.firestoreDatabaseId || undefined;
  const networkSettings = {
    experimentalForceLongPolling: true,
  };
  try {
    return initializeFirestore(
      app,
      {
        ...networkSettings,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      databaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          ...networkSettings,
          localCache: memoryLocalCache(),
        },
        databaseId
      );
    } catch {
      return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
    }
  }
}

export const db = createFirestoreInstance();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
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

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code).toLowerCase()
        : '';
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (
      (code === 'unavailable' ||
        msg.includes('the client is offline') ||
        msg.includes('could not reach cloud firestore backend')) &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      console.warn('Firestore connection check: backend belum terjangkau sementara.');
    }
  }
}

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutFirebase() {
  return signOut(auth);
}

let connectionTested = false;
let connectionTestTimer: ReturnType<typeof setTimeout> | null = null;
onAuthStateChanged(auth, (user) => {
  if (user?.emailVerified && !connectionTested) {
    connectionTested = true;
    if (connectionTestTimer) clearTimeout(connectionTestTimer);
    connectionTestTimer = setTimeout(() => {
      connectionTestTimer = null;
      void testConnection();
    }, 1500);
  }
});
