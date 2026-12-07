import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import appletConfig from '../../../firebase-applet-config.json';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

function resolveFirebaseConfig(): FirebaseClientConfig | null {
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const envAppId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;
  const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;

  if (envApiKey && envProjectId && envAppId && envAuthDomain) {
    return {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
      appId: envAppId,
      firestoreDatabaseId: (import.meta.env.VITE_FIREBASE_DATABASE_ID as string | undefined) || '(default)',
    };
  }

  if (
    appletConfig &&
    appletConfig.apiKey &&
    appletConfig.projectId &&
    appletConfig.projectId !== 'remixed-project-id'
  ) {
    return appletConfig as FirebaseClientConfig;
  }

  return null;
}

export const resolvedFirebaseConfig = resolveFirebaseConfig();
export const isFirebaseConfigured = Boolean(resolvedFirebaseConfig);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let connectionStatus: 'unconfigured' | 'checking' | 'connected' | 'offline' = isFirebaseConfigured
  ? 'checking'
  : 'unconfigured';

if (resolvedFirebaseConfig) {
  app = initializeApp(resolvedFirebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app, resolvedFirebaseConfig.firestoreDatabaseId || '(default)');
  storage = getStorage(app);

  // Startup connectivity validation per Firebase SDK skill
  void (async () => {
    try {
      if (!db) return;
      await getDocFromServer(doc(db, 'test', 'connection'));
      connectionStatus = 'connected';
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        connectionStatus = 'offline';
        console.error('Firestore client is offline. Verify Firebase configuration and network access.');
      } else {
        connectionStatus = 'connected';
      }
    }
  })();
}

export { app, auth, db, storage };

export function getFirebaseConnectionStatus() {
  return connectionStatus;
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
  path: string | null,
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
