import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  enableNetwork,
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
  shouldUsePersistentCache,
} from './firebaseTransport';

export { isFirestoreConnectivityOrQuotaError };

export const BOOTSTRAP_ADMIN_EMAIL = 'salmikkhang@gmail.com';
export const BOOTSTRAP_ADMIN_EMAILS = [
  'salmikkhang@gmail.com',
  'blanchonokreksk@gmail.com',
];

export function isBootstrapAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return BOOTSTRAP_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

interface FirebaseClientConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
}

const env = (import.meta as any).env || {};
const appletConfig = rawFirebaseConfig as FirebaseClientConfig;

const firebaseConfig: FirebaseClientConfig = {
  ...appletConfig,
  ...(env.VITE_FIREBASE_API_KEY ? { apiKey: env.VITE_FIREBASE_API_KEY } : {}),
  ...(env.VITE_FIREBASE_AUTH_DOMAIN ? { authDomain: env.VITE_FIREBASE_AUTH_DOMAIN } : {}),
  ...(env.VITE_FIREBASE_PROJECT_ID ? { projectId: env.VITE_FIREBASE_PROJECT_ID } : {}),
  ...(env.VITE_FIREBASE_APP_ID ? { appId: env.VITE_FIREBASE_APP_ID } : {}),
};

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

if (typeof window !== 'undefined') {
  const reconnectFirestore = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    void enableNetwork(db).catch(() => {
      // Ignore reconnect errors when network is still stabilizing
    });
  };
  window.addEventListener('online', reconnectFirestore);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      reconnectFirestore();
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
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreConnectivityOrQuotaError(error)) {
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
