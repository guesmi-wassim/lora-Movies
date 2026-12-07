import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { UserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
import { MatchingService } from '../../services/matching.service';
import { ProfileService } from '../../services/profile.service';

function validateHttpsUrl(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value.trim() : '';
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password
      ? null
      : { invalidPhotoUrl: true };
  } catch {
    return { invalidPhotoUrl: true };
  }
}

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss', '../auth/auth-shared.scss'],
  imports: [IonContent, IonHeader, IonToolbar, ReactiveFormsModule, RouterLink],
})
export class ProfilePage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly matchingService = inject(MatchingService);
  private readonly profileService = inject(ProfileService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]],
    lastName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]],
    age: [18, [Validators.required, Validators.min(1), Validators.max(120), Validators.pattern(/^\d+$/)]],
    matchingEnabled: [false],
  });
  readonly photoForm = this.formBuilder.nonNullable.group({
    photoUrl: ['', [validateHttpsUrl, Validators.maxLength(2048)]],
  });
  readonly profile = signal<UserProfile | null>(null);
  readonly photoUrl = signal<string | null>(null);
  readonly saving = signal(false);
  readonly photoSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly photoError = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.authService
      .observeAuthState()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((profile) => {
        if (!profile) {
          return;
        }

        this.profile.set(profile);
        this.form.patchValue({
          firstName: profile.firstName,
          lastName: profile.lastName,
          age: profile.age,
          matchingEnabled: profile.matchingEnabled === true,
        });
        this.form.markAsPristine();
        this.photoForm.patchValue({ photoUrl: profile.photoUrl ?? '' });
        this.photoForm.markAsPristine();
        this.photoUrl.set(profile.photoUrl ?? null);
      });
  }

  async saveProfile(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    try {
      const { firstName, lastName, age, matchingEnabled } = this.form.getRawValue();
      const update = {
        firstName,
        lastName,
        age,
        photoUrl: this.profile()?.photoUrl ?? null,
        matchingEnabled,
      };
      if (!matchingEnabled) {
        await this.matchingService.removeMyPublicProfile();
      }
      await this.authService.updateProfile(update);
      const updatedProfile = await this.authService.getUserProfile();
      if (!updatedProfile) {
        throw new Error('Le profil mis à jour est introuvable.');
      }

      this.profile.set(updatedProfile);
      this.form.markAsPristine();
      if (matchingEnabled) {
        try {
          await this.matchingService.syncMyPublicProfile();
        } catch (error: unknown) {
          const reason = error instanceof Error ? ` ${error.message}` : '';
          this.errorMessage.set(
            `Votre profil a été mis à jour, mais le partage du matching n’a pas pu être synchronisé.${reason}`,
          );
          return;
        }
      }
      this.successMessage.set('Votre profil a été mis à jour.');
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de modifier le profil.');
    } finally {
      this.saving.set(false);
    }
  }

  async savePhotoUrl(): Promise<void> {
    this.photoError.set(null);
    this.successMessage.set(null);
    if (this.photoForm.invalid) {
      this.photoForm.markAllAsTouched();
      return;
    }

    this.photoSaving.set(true);
    try {
      const photoUrl = this.photoForm.controls.photoUrl.value.trim();
      if (!photoUrl) {
        this.photoForm.controls.photoUrl.setErrors({ required: true });
        this.photoForm.controls.photoUrl.markAsTouched();
        return;
      }

      await this.profileService.updatePhotoUrl(photoUrl);
      this.updateLocalPhotoUrl(photoUrl);
      this.photoForm.markAsPristine();
      if (this.profile()?.matchingEnabled === true) {
        try {
          await this.matchingService.syncMyPublicProfile();
        } catch (error: unknown) {
          const reason = error instanceof Error ? ` ${error.message}` : '';
          this.photoError.set(
            `La photo a été mise à jour, mais le partage du matching n’a pas pu être synchronisé.${reason}`,
          );
          return;
        }
      }
      this.successMessage.set('Votre photo de profil a été mise à jour.');
    } catch (error: unknown) {
      this.photoError.set(error instanceof Error ? error.message : "Impossible d'enregistrer l'URL de la photo.");
    } finally {
      this.photoSaving.set(false);
    }
  }

  async removePhotoUrl(): Promise<void> {
    this.photoError.set(null);
    this.successMessage.set(null);
    this.photoSaving.set(true);
    try {
      await this.profileService.updatePhotoUrl(null);
      this.updateLocalPhotoUrl(null);
      this.photoForm.reset({ photoUrl: '' });
      if (this.profile()?.matchingEnabled === true) {
        try {
          await this.matchingService.syncMyPublicProfile();
        } catch (error: unknown) {
          const reason = error instanceof Error ? ` ${error.message}` : '';
          this.photoError.set(
            `La photo a été supprimée, mais le partage du matching n’a pas pu être synchronisé.${reason}`,
          );
          return;
        }
      }
      this.successMessage.set('Votre photo de profil a été supprimée.');
    } catch (error: unknown) {
      this.photoError.set(error instanceof Error ? error.message : "Impossible de supprimer l'URL de la photo.");
    } finally {
      this.photoSaving.set(false);
    }
  }

  private updateLocalPhotoUrl(photoUrl: string | null): void {
    this.photoUrl.set(photoUrl);
    this.profile.update((profile) => (profile ? { ...profile, photoUrl } : profile));
  }
}
