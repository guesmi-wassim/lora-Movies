import { Injectable, signal } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { Timestamp, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';
import { Observable, catchError, from, map, of, shareReplay, switchMap } from 'rxjs';

import type { ProfileUpdateData, RegisterData, UserProfile } from '../models/user-profile.model';
import { auth, db } from '../core/firebase';

export class AuthServiceError extends Error {}

function isValidPhotoUrl(value: string | null): boolean {
  if (value === null) {
    return true;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Houni nsayrou tasjil, connexion w profil mta3 utilisateur b Firebase.
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  readonly sessionError = signal<string | null>(null);

  private persistenceReady: Promise<void> | null = null;
  private readonly authState$ = new Observable<User | null>((subscriber) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => subscriber.next(user),
      (error: Error) => subscriber.error(error),
    );

    return unsubscribe;
  }).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  // Houni nsajlou compte Firebase w ba3d n7afdhoulou profil fi Firestore.
  async register(data: RegisterData): Promise<UserProfile> {
    await this.ensurePersistence('register');
    const email = data.email.trim();

    let credential;
    try {
      credential = await createUserWithEmailAndPassword(auth, email, data.password);
    } catch (error: unknown) {
      throw new AuthServiceError(this.getFirebaseErrorMessage(error, 'register'));
    }

    const profile: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
      uid: credential.user.uid,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      age: data.age,
      email,
      role: 'user',
      isActive: true,
      matchingEnabled: false,
    };

    try {
      await setDoc(doc(db, 'users', credential.user.uid), {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error: unknown) {
      try {
        await deleteUser(credential.user);
      } catch {
        throw new AuthServiceError(
          "Le profil n'a pas pu être enregistré et le compte créé n'a pas pu être annulé. Contactez l'administrateur.",
        );
      }

      throw new AuthServiceError(this.getFirebaseErrorMessage(error, 'profile'));
    }

    const now = Timestamp.now();
    return { ...profile, createdAt: now, updatedAt: now };
  }

  // Houni n7ellou session w nthabtou elli profil utilisateur actif.
  async login(email: string, password: string): Promise<UserProfile> {
    await this.ensurePersistence('login');

    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await this.getUserProfile(credential.user.uid);

      if (!profile || !profile.isActive) {
        await signOut(auth);
        throw new AuthServiceError("Ce compte n'a pas de profil actif. Contactez l'administrateur.");
      }

      return profile;
    } catch (error: unknown) {
      if (error instanceof AuthServiceError) {
        throw error;
      }
      throw new AuthServiceError(this.getFirebaseErrorMessage(error, 'login'));
    }
  }

  // Houni nsakrou session Firebase mta3 utilisateur.
  async logout(): Promise<void> {
    try {
      await signOut(auth);
    } catch (error: unknown) {
      throw new AuthServiceError(this.getFirebaseErrorMessage(error, 'logout'));
    }
  }

  // Houni nbadlou ken les champs elli l'firestore ysam7 bihom lel utilisateur.
  async updateProfile(data: ProfileUpdateData): Promise<void> {
    const user = auth.currentUser;
    if (!user) {
      throw new AuthServiceError('Connectez-vous pour modifier votre profil.');
    }

    const firstName = data.firstName.trim();
    const lastName = data.lastName.trim();
    const photoUrl = data.photoUrl?.trim() || null;
    if (
      firstName.length === 0 ||
      firstName.length > 60 ||
      lastName.length === 0 ||
      lastName.length > 60 ||
      !Number.isInteger(data.age) ||
      data.age < 1 ||
      data.age > 120 ||
      typeof data.matchingEnabled !== 'boolean' ||
      (photoUrl !== null && photoUrl.length > 2048) ||
      !isValidPhotoUrl(photoUrl)
    ) {
      throw new AuthServiceError('Vérifiez les informations saisies puis réessayez.');
    }

    try {
      await updateDoc(doc(db, 'users', user.uid), {
        firstName,
        lastName,
        age: data.age,
        photoUrl,
        matchingEnabled: data.matchingEnabled,
        updatedAt: serverTimestamp(),
      });
    } catch (error: unknown) {
      throw new AuthServiceError(this.getFirebaseErrorMessage(error, 'profile'));
    }
  }

  getCurrentUser(): User | null {
    return auth.currentUser;
  }

  // Houni njibou profil Firestore w nthabtou men champs mte3ou.
  async getUserProfile(uid = this.getCurrentUser()?.uid): Promise<UserProfile | null> {
    if (!uid) {
      return null;
    }

    const snapshot = await getDoc(doc(db, 'users', uid));
    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data();
    if (!this.isUserProfile(data, uid)) {
      throw new AuthServiceError('Le profil utilisateur enregistré est invalide.');
    }

    return data;
  }

  // Houni netba3ou session w nraj3ou profil ken l'compte mazelt actif.
  observeAuthState(): Observable<UserProfile | null> {
    return this.authState$.pipe(
      switchMap((user) => {
        if (!user) {
          this.sessionError.set(null);
          return of(null);
        }

        return from(this.getUserProfile(user.uid)).pipe(
          switchMap((profile) => {
            if (profile?.isActive) {
              this.sessionError.set(null);
              return of(profile);
            }

            return from(signOut(auth)).pipe(map(() => null));
          }),
        );
      }),
      catchError((error: unknown) => {
        this.sessionError.set(this.getFirebaseErrorMessage(error, 'profile'));
        return of(null);
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
  }

  // Houni n7adhrou persistence locale 9bal inscription wala connexion.
  private async ensurePersistence(action: 'register' | 'login'): Promise<void> {
    try {
      this.persistenceReady ??= setPersistence(auth, browserLocalPersistence);
      await this.persistenceReady;
    } catch (error: unknown) {
      this.persistenceReady = null;
      throw new AuthServiceError(this.getFirebaseErrorMessage(error, action));
    }
  }

  // Houni nvalidiw structure profil elli raj3et men Firestore.
  private isUserProfile(data: DocumentData, uid: string): data is UserProfile {
    return (
      data['uid'] === uid &&
      typeof data['firstName'] === 'string' &&
      typeof data['lastName'] === 'string' &&
      typeof data['age'] === 'number' &&
      typeof data['email'] === 'string' &&
      (data['role'] === 'user' || data['role'] === 'admin') &&
      (!('photoUrl' in data) || data['photoUrl'] === null || typeof data['photoUrl'] === 'string') &&
      typeof data['isActive'] === 'boolean' &&
      (!('matchingEnabled' in data) || typeof data['matchingEnabled'] === 'boolean') &&
      data['createdAt'] instanceof Timestamp &&
      data['updatedAt'] instanceof Timestamp
    );
  }

  // Houni nbadlou erreur Firebase b message ma fhemtou utilisateur.
  private getFirebaseErrorMessage(error: unknown, action: 'register' | 'login' | 'logout' | 'profile'): string {
    if (!(error instanceof FirebaseError)) {
      return action === 'profile'
        ? 'Impossible de récupérer le profil utilisateur. Vérifiez votre connexion puis réessayez.'
        : 'Une erreur est survenue. Vérifiez votre connexion puis réessayez.';
    }

    const messages: Record<string, string> = {
      'auth/email-already-in-use': 'Cette adresse email est déjà utilisée.',
      'auth/invalid-email': "L'adresse email est invalide.",
      'auth/invalid-credential': 'Email ou mot de passe incorrect.',
      'auth/invalid-login-credentials': 'Email ou mot de passe incorrect.',
      'auth/user-disabled': 'Ce compte est désactivé.',
      'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
      'auth/too-many-requests': 'Trop de tentatives. Réessayez plus tard.',
      'auth/network-request-failed': 'Connexion impossible. Vérifiez votre réseau.',
      'auth/operation-not-allowed': "La connexion par email n'est pas activée.",
      'permission-denied': "L'accès au profil est refusé. Vérifiez les règles Firestore.",
      unavailable: 'Le service est temporairement indisponible. Réessayez plus tard.',
    };

    return (
      messages[error.code] ??
      (action === 'profile'
        ? "Impossible d'enregistrer ou de récupérer le profil utilisateur."
        : 'Une erreur est survenue. Vérifiez vos informations puis réessayez.')
    );
  }
}
