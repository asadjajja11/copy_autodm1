import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase configuration - replace with your actual config
const firebaseConfig = {
  apiKey: "AIzaSyA6yoTtvYYYV2AQComa0ciai_JZxcExPGU",
  authDomain: "autodm-pro-35a0b.firebaseapp.com",
  projectId: "autodm-pro-35a0b",
  storageBucket: "autodm-pro-35a0b.firebasestorage.app",
  messagingSenderId: "256849616941",
  appId: "1:256849616941:web:705cf8a91761c8eb6a18a4"
};
// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

export default app;

