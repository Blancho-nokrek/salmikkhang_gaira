export interface FirestoreCacheEnvironment {
  isEmbeddedIframe: boolean;
  hasIndexedDb: boolean;
}

export interface FirestoreTransportOptions {
  experimentalAutoDetectLongPolling: true;
  experimentalLongPollingOptions: {
    timeoutSeconds: number;
  };
  ignoreUndefinedProperties: true;
}

export interface FirebaseClientConfig {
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

export function resolveFirebaseClientConfig(
  appletConfig: FirebaseClientConfig,
  env: Record<string, string | undefined>
): FirebaseClientConfig {
  const envProjectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
  const envApiKey = env.VITE_FIREBASE_API_KEY?.trim();
  const envAuthDomain = env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const envAppId = env.VITE_FIREBASE_APP_ID?.trim();
  const envDatabaseId = env.VITE_FIREBASE_DATABASE_ID?.trim();
  const envStorageBucket = env.VITE_FIREBASE_STORAGE_BUCKET?.trim();
  const envMessagingSenderId = env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim();

  const switchedProject = Boolean(envProjectId && envProjectId !== appletConfig.projectId);
  const projectId = envProjectId || appletConfig.projectId;

  if (switchedProject) {
    return {
      projectId,
      apiKey: envApiKey || appletConfig.apiKey,
      authDomain: envAuthDomain || `${projectId}.firebaseapp.com`,
      appId: envAppId || appletConfig.appId,
      firestoreDatabaseId: envDatabaseId || undefined,
      storageBucket: envStorageBucket || `${projectId}.firebasestorage.app`,
      messagingSenderId: envMessagingSenderId || undefined,
    };
  }

  return {
    ...appletConfig,
    ...(envApiKey ? { apiKey: envApiKey } : {}),
    ...(envAuthDomain ? { authDomain: envAuthDomain } : {}),
    ...(envProjectId ? { projectId: envProjectId } : {}),
    ...(envAppId ? { appId: envAppId } : {}),
    ...(envDatabaseId ? { firestoreDatabaseId: envDatabaseId } : {}),
    ...(envStorageBucket ? { storageBucket: envStorageBucket } : {}),
    ...(envMessagingSenderId ? { messagingSenderId: envMessagingSenderId } : {}),
  };
}

/**
 * Detect whether the app is running inside a cross-origin or sandboxed iframe.
 * In embedded frames (such as preview containers), IndexedDB multi-tab leases
 * can stall across reloads, so memoryLocalCache is safer and faster.
 */
export function detectEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function shouldUsePersistentCache(env: FirestoreCacheEnvironment): boolean {
  return !env.isEmbeddedIframe && env.hasIndexedDb;
}

/**
 * Uses auto-detected long-polling so modern browsers and high-latency mobile
 * connections stream over fast HTTP/2 Fetch channels (avoiding multi-roundtrip
 * XHR stalls that trigger the 10-second offline timeout), while automatically
 * falling back to 20s long-polling behind restrictive proxies or firewalls.
 */
export function getFirestoreTransportSettings(): FirestoreTransportOptions {
  return {
    experimentalAutoDetectLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 20,
    },
    ignoreUndefinedProperties: true,
  };
}

export function isFirestoreConnectivityOrQuotaError(error: unknown): boolean {
  const code =
    typeof (error as { code?: unknown })?.code === 'string'
      ? ((error as { code: string }).code).toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  if (
    code === 'resource-exhausted' ||
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    code === 'aborted' ||
    code === 'deadline-exceeded'
  ) {
    return true;
  }
  return (
    msg.includes('quota limit exceeded') ||
    msg.includes('resource-exhausted') ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes("backend didn't respond")
  );
}
