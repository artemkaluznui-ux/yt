/**
 * firebase.ts — Конфигурация Firebase (Firestore + Google Auth) для Brawl Arena Mobile
 *
 * --------------------------------------------------------------------
 * ИНСТРУКЦИЯ ДЛЯ ЗАПУСКА НА СВОЁМ FIREBASE-ПРОЕКТЕ (вне AI Studio):
 * 1. Перейдите в https://console.firebase.google.com/ и создайте проект.
 * 2. Включите Authentication -> Sign-in method -> Google.
 * 3. Включите Firestore Database и опубликуйте правила из firestore.rules.
 * 4. Замените содержимое файла firebase-applet-config.json вашими ключами
 *    (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId, firestoreDatabaseId).
 * 5. Если ключи не заполнены или нет интернета — игра автоматически
 *    переходит в Offline-режим против ботов с сохранением в localStorage!
 * --------------------------------------------------------------------
 */

import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import rawConfig from '../firebase-applet-config.json';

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

interface RawFirebaseConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const config = rawConfig as RawFirebaseConfig;

export const ADMIN_EMAIL = 'artemkaluznui@gmail.com';

export const isFirebaseConfigured: boolean = Boolean(
  config &&
    config.apiKey &&
    config.projectId &&
    config.appId &&
    !config.apiKey.includes('YOUR_') &&
    !config.projectId.includes('remixed-project-id')
);

let app: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(config);
    dbInstance = config.firestoreDatabaseId
      ? getFirestore(app, config.firestoreDatabaseId)
      : getFirestore(app);
    authInstance = getAuth(app);
  } catch (err) {
    console.warn('Firebase init failed, switching to offline fallback:', err);
  }
}

export const db: Firestore | null = dbInstance;
export const auth: Auth | null = authInstance;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied simply means rules responded — server is reachable.
    return true;
  }
}

export async function signInWithGoogle() {
  if (!auth) {
    throw new Error('Firebase Auth не настроен. Используется Offline-режим.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebase() {
  if (!auth) return;
  await signOut(auth);
}
