import { FirebaseApp, FirebaseOptions, getApps, initializeApp } from 'firebase/app';
import { isSupported, getMessaging, Messaging } from 'firebase/messaging';

export const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyC2OIFbo2dsUFeIbM5BcTgJlqreT6c1DfM',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'ticketing-app-55fc5.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'ticketing-app-55fc5',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'ticketing-app-55fc5.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1083756476362',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1083756476362:web:4d5afbee8be5ce9db5c133',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-5HW2Y3LGQT'
};

export const FIREBASE_VAPID_KEY: string = (import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();

let firebaseAppInstance: FirebaseApp | null = null;
let messagingPromise: Promise<Messaging | null> | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!firebaseAppInstance) {
    firebaseAppInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return firebaseAppInstance;
}

export async function getFirebaseMessaging(): Promise<Messaging | null> {
  if (typeof window === 'undefined') {
    return null;
  }

  if (!messagingPromise) {
    messagingPromise = (async () => {
      try {
        const supported = await isSupported();
        if (!supported) {
          return null;
        }
        return getMessaging(getFirebaseApp());
      } catch {
        return null;
      }
    })();
  }

  return messagingPromise;
}
