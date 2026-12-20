import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const firebaseProjectId = firebaseConfig.projectId || '';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain,
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

export function getFirebaseServices() {
  if (!isFirebaseConfigured) {
    return { app: null, auth: null, db: null, storage: null, configured: false as const };
  }
  if (!app) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  }
  return { app, auth, db, storage, configured: true as const };
}

let secondaryApp: FirebaseApp | null = null;
let secondaryAuth: Auth | null = null;

/**
 * Secondary Firebase App instance used ONLY by Admins when creating client
 * portal accounts via Email/Password — prevents signing out the active admin.
 */
export function getSecondaryAuth(): Auth {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured.');
  }
  if (!secondaryApp) {
    secondaryApp = initializeApp(firebaseConfig, 'admin-client-invite');
    secondaryAuth = getAuth(secondaryApp);
  }
  return secondaryAuth!;
}
