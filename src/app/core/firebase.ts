// Houni nconfiguriw Firebase mara wa7da w n7adhrou Auth w Firestore.
import { initializeApp } from 'firebase/app';
import type { FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

import { firebaseConfig as generatedFirebaseConfig } from '../../environments/app-config.generated';

export const firebaseConfig: FirebaseOptions = generatedFirebaseConfig;
export const firebaseApp = initializeApp(generatedFirebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
