import admin from 'firebase-admin';
import { env, isFirebaseConfigured, isMongoConfigured } from './env.js';
import { localDb } from './localDb.js';
import { mongoDb } from './mongoDb.js';

let initialized = false;

export function initializeFirebaseAdmin(): void {
  if (initialized || admin.apps.length > 0) {
    initialized = true;
    return;
  }

  if (!isFirebaseConfigured()) {
    console.warn(
      '[ZAVO Backend] Firebase Admin credentials not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS.'
    );
    return;
  }

  if (env.firebaseServiceAccountJson) {
    const parsed = JSON.parse(env.firebaseServiceAccountJson) as admin.ServiceAccount;
    admin.initializeApp({
      credential: admin.credential.cert(parsed),
      projectId: env.firebaseProjectId || parsed.projectId,
      storageBucket: env.firebaseStorageBucket || undefined,
    });
  } else {
    admin.initializeApp({
      projectId: env.firebaseProjectId || undefined,
      storageBucket: env.firebaseStorageBucket || undefined,
    });
  }

  initialized = true;
}

export function getDb(): admin.firestore.Firestore {
  if (isMongoConfigured()) {
    return mongoDb as unknown as admin.firestore.Firestore;
  }
  if (env.useLocalDb) {
    return localDb as unknown as admin.firestore.Firestore;
  }
  if (admin.apps.length === 0) {
    throw new Error('Database is not configured. Set MONGODB_URI or FIREBASE_SERVICE_ACCOUNT_JSON.');
  }
  return admin.firestore();
}

export function getAuth(): admin.auth.Auth {
  if (admin.apps.length === 0) {
    throw new Error('Firebase Admin is not initialized. Check your environment configuration.');
  }
  return admin.auth();
}

export function getStorageBucket() {
  if (admin.apps.length === 0) {
    throw new Error('Firebase Admin is not initialized. Check your environment configuration.');
  }
  return admin.storage().bucket();
}
