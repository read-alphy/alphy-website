import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'

export const AUTH_SESSION_HINT_KEY = 'alphy:auth-session'

export function hasAuthSessionHint(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  try {
    return window.localStorage.getItem(AUTH_SESSION_HINT_KEY) === '1'
  } catch {
    return false
  }
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCQlDrSG7cOYqqOaj79hFbipJIFqzlRhwg',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'auth.alphy.app',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'alphy-74583',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'alphy-74583.appspot.com',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '606454102589',
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:606454102589:web:1b94cc9a6d7b00a28c4854',
}

export interface LoadedFirebase {
  app: FirebaseApp
  auth: Auth
  authModule: typeof import('firebase/auth')
}

let cachedAuth: Auth | null = null
let loadPromise: Promise<LoadedFirebase> | null = null

export function preloadFirebaseChunks(): void {
  if (typeof window === 'undefined' || loadPromise) return
  void import('firebase/app')
  void import('firebase/auth')
}

export function loadFirebase(): Promise<LoadedFirebase> {
  if (loadPromise) {
    return loadPromise
  }

  loadPromise = Promise.all([import('firebase/app'), import('firebase/auth')])
    .then(([appModule, authModule]) => {
      const app =
        appModule.getApps().length > 0
          ? appModule.getApp()
          : appModule.initializeApp(firebaseConfig)
      const auth = authModule.getAuth(app)
      cachedAuth = auth
      return { app, auth, authModule }
    })
    .catch((err) => {
      loadPromise = null
      throw err
    })

  return loadPromise
}

export async function getFirebaseAuthAsync(): Promise<Auth> {
  if (cachedAuth) {
    return cachedAuth
  }
  const { auth } = await loadFirebase()
  return auth
}

export function getCachedFirebaseAuth(): Auth | null {
  return cachedAuth
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  if (typeof window === 'undefined') {
    return null
  }
  const currentUser = cachedAuth?.currentUser
  if (!currentUser) {
    return null
  }
  try {
    return await currentUser.getIdToken(forceRefresh)
  } catch {
    return null
  }
}
