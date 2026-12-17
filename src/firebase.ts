import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Firebase web config is public client configuration. Access to user data is
// enforced by Firebase Authentication and Firestore Security Rules.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCOE8wMU_fpDZft7sbIzk0J1dr4hpGpuFg",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "nairobidrift-cdae2.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "nairobidrift-cdae2",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "nairobidrift-cdae2.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "584342839902",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:584342839902:web:f21421e2aab1a1021e4acf",
};

const app = getApps()[0] ?? initializeApp(config);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// The Firebase web configuration is provided by the project defaults below.
// Keep this export for the setup-screen guard used by the application shell.
export const missingFirebaseConfig: string[] = [];
