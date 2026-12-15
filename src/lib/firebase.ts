import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import rawFirebaseConfig from '../../firebase-applet-config.json';
import {
  detectEmbeddedIframe,
  getFirestoreTransportSettings,
  isFirestoreConnectivityOrQuotaError,
  isFirestoreInternalAssertionError,
  resolveFirebaseClientConfig,
  shouldUsePersistentCache,
  type FirebaseClientConfig,
} from './firebaseTransport';

export { isFirestoreConnectivityOrQuotaError, isFirestoreInternalAssertionError };

export const BOOTSTRAP_ADMIN_EMAIL = 'salmikkhang@gmail.com';
export const BOOTSTRAP_ADMIN_EMAILS = [
  'salmikkhang@gmail.com',
  'blanchonokreksk@gmail.com',
];

export function isBootstrapAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return BOOTSTRAP_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

const env = (import.meta as any).env || {};
const appletConfig = rawFirebaseConfig as FirebaseClientConfig;

const firebaseConfig: FirebaseClientConfig = resolveFirebaseClientConfig(appletConfig, env);
export const ACTIVE_FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export const firebaseApp = initializeApp(firebaseConfig);
const app = firebaseApp;

function createFirestoreInstance(): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId || undefined;
  const transportSettings = getFirestoreTransportSettings();
  const usePersistent = shouldUsePersistentCache({
    isEmbeddedIframe: detectEmbeddedIframe(),
    hasIndexedDb: typeof indexedDB !== 'undefined',
  });

  if (usePersistent) {
    try {
      return databaseId
        ? initializeFirestore(
            app,
            {
              ...transportSettings,
              localCache: persistentLocalCache({
                tabManager: persistentMultipleTabManager(),
              }),
            },
            databaseId
          )
        : initializeFirestore(app, {
            ...transportSettings,
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
          });
    } catch {
      // Fall through to memory cache if persistent IndexedDB cache is unavailable or already locked
    }
  }

  try {
    return databaseId
      ? initializeFirestore(
          app,
          {
            ...transportSettings,
            localCache: memoryLocalCache(),
          },
          databaseId
        )
      : initializeFirestore(app, {
          ...transportSettings,
          localCache: memoryLocalCache(),
        });
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

// Keep internal SDK transient offline retries quiet; structured app errors still log via handleFirestoreError.
setLogLevel('silent');

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Firestore manages online/offline reconnection internally via its BrowserConnectivityMonitor.
// Guard against upstream SDK watch-stream internal assertions (ID: ca9 / b815) so the tab recovers cleanly once instead of looping.
const FIRESTORE_RECOVERY_KEY = 'salmikkhang_fs_recovery_ts';
const FIRESTORE_RECOVERY_COOLDOWN_MS = 60_000;

if (typeof window !== 'undefined') {
  let recoveryScheduled = false;

  const recoverFromFirestoreAssertion = (err: unknown): boolean => {
    if (!isFirestoreInternalAssertionError(err)) return false;
    if (recoveryScheduled) return true;
    recoveryScheduled = true;

    try {
      const now = Date.now();
      const last = Number(sessionStorage.getItem(FIRESTORE_RECOVERY_KEY) || '0');
      if (!Number.isFinite(last) || now - last > FIRESTORE_RECOVERY_COOLDOWN_MS) {
        sessionStorage.setItem(FIRESTORE_RECOVERY_KEY, String(now));
        window.setTimeout(() => {
          window.location.reload();
        }, 250);
      }
    } catch {
      // sessionStorage may be blocked in sandboxed iframes; suppress repeat flood without looping
    }
    return true;
  };

  window.addEventListener('error', (event) => {
    if (recoverFromFirestoreAssertion(event.error || event.message)) {
      event.preventDefault();
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (recoverFromFirestoreAssertion(event.reason)) {
      event.preventDefault();
    }
  });
}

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

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await auth.authStateReady();
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      isFirestoreConnectivityOrQuotaError(error) ||
      isFirestoreInternalAssertionError(error)
    ) {
      // Operating in local/cached mode until network recovers
      return;
    }
  }
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 1500);
} else {
  void testConnection();
}
