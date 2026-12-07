import { inject, Injectable, InjectionToken, isDevMode } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';

import { auth, db } from '../core/firebase';

export interface EditableProfile {
  firstName: string;
  lastName: string;
  age: number;
}

export interface ProfileGateway {
  getCurrentUserId(): string | null;
  updateEditableProfile(uid: string, profile: EditableProfile): Promise<void>;
  updatePhotoUrl(uid: string, photoUrl: string | null): Promise<void>;
}

export const PROFILE_GATEWAY = new InjectionToken<ProfileGateway>('PROFILE_GATEWAY', {
  providedIn: 'root',
  factory: () => inject(FirebaseProfileGateway),
});

@Injectable({ providedIn: 'root' })
export class FirebaseProfileGateway implements ProfileGateway {
  getCurrentUserId(): string | null {
    return auth.currentUser?.uid ?? null;
  }

  async updateEditableProfile(uid: string, profile: EditableProfile): Promise<void> {
    await updateDoc(doc(db, 'users', uid), {
      firstName: profile.firstName,
      lastName: profile.lastName,
      age: profile.age,
      updatedAt: serverTimestamp(),
    });
  }

  async updatePhotoUrl(uid: string, photoUrl: string | null): Promise<void> {
    await updateDoc(doc(db, 'users', uid), {
      photoUrl,
      updatedAt: serverTimestamp(),
    });
  }
}

export class ProfileServiceError extends Error {}

@Injectable({
  providedIn: 'root',
})
export class ProfileService {
  private readonly profileGateway = inject(PROFILE_GATEWAY);

  async updateProfile(profile: EditableProfile): Promise<void> {
    const uid = this.requireUserId();
    const firstName = profile.firstName.trim();
    const lastName = profile.lastName.trim();

    if (
      !firstName ||
      !lastName ||
      firstName.length > 60 ||
      lastName.length > 60 ||
      !Number.isInteger(profile.age) ||
      profile.age < 1 ||
      profile.age > 120
    ) {
      throw new ProfileServiceError('Vérifiez les informations du profil avant de les enregistrer.');
    }

    try {
      await this.profileGateway.updateEditableProfile(uid, { firstName, lastName, age: profile.age });
    } catch (error: unknown) {
      this.logFirebaseError('Firestore profile update', error);
      throw new ProfileServiceError(this.getErrorMessage(error, 'Impossible de modifier le profil dans Firestore.'));
    }
  }

  async updatePhotoUrl(photoUrl: string | null): Promise<void> {
    const uid = this.requireUserId();
    const normalizedPhotoUrl = this.normalizePhotoUrl(photoUrl);
    try {
      await this.profileGateway.updatePhotoUrl(uid, normalizedPhotoUrl);
    } catch (error: unknown) {
      this.logFirebaseError('Firestore photo URL update', error);
      throw new ProfileServiceError(this.getErrorMessage(error, "Impossible de modifier l'URL de la photo."));
    }
  }

  private normalizePhotoUrl(photoUrl: string | null): string | null {
    if (photoUrl === null || !photoUrl.trim()) {
      return null;
    }

    const value = photoUrl.trim();
    try {
      const parsedUrl = new URL(value);
      if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password) {
        throw new Error();
      }
    } catch {
      throw new ProfileServiceError('Entrez une URL de photo valide commençant par https://.');
    }

    if (value.length > 2048) {
      throw new ProfileServiceError("L'URL de la photo ne peut pas dépasser 2048 caractères.");
    }

    return value;
  }

  private requireUserId(): string {
    const uid = this.profileGateway.getCurrentUserId();
    if (!uid) {
      throw new ProfileServiceError('Connectez-vous pour modifier votre profil.');
    }
    return uid;
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (!(error instanceof FirebaseError)) {
      return fallback;
    }

    const messages: Record<string, string> = {
      'permission-denied': 'Firestore a refusé la mise à jour du profil. Vérifiez ses règles.',
      unavailable: 'Firebase est momentanément indisponible. Réessayez dans quelques instants.',
      'deadline-exceeded': 'La connexion a pris trop de temps. Vérifiez votre réseau puis réessayez.',
    };

    return messages[error.code] ?? fallback;
  }

  private logFirebaseError(operation: string, error: unknown): void {
    if (isDevMode() && error instanceof FirebaseError) {
      console.error(`[ProfileService] ${operation} failed`, {
        code: error.code,
        message: error.message,
      });
    }
  }
}
