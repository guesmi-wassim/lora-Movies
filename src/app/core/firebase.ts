// Houni nconfiguriw Firebase mara wa7da w n7adhrou Auth w Firestore.
import { initializeApp } from 'firebase/app';
import type { FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyBrNFJVhI3LK-SfEiuO4djUXYjGxIZG12s',
  authDomain: 'lora-movies.firebaseapp.com',
  projectId: 'lora-movies',
  storageBucket: 'lora-movies.firebasestorage.app',
  messagingSenderId: '1029719332605',
  appId: '1:1029719332605:web:9392400356ce9e6d0ad094',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
