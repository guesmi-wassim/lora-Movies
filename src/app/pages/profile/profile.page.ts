import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { ProfileUpdateData, UserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
import { MatchingService } from '../../services/matching.service';

// Houni nwarriw profil utilisateur w nsayrou ta3dil mta3 ma3loumetou.
@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  imports: [IonContent, IonHeader, IonToolbar, ReactiveFormsModule, RouterLink],
})
export class ProfilePage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly matchingService = inject(MatchingService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly profile = signal<UserProfile | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly imageFailed = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]],
    lastName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]],
    age: [18, [Validators.required, Validators.pattern(/^\d+$/), Validators.min(1), Validators.max(120)]],
    photoUrl: ['', [Validators.maxLength(2048), Validators.pattern(/^https:\/\/\S+$/i)]],
    matchingEnabled: [false],
  });

  // Houni n7ammlou profil courant w n3abbiw bih formulaire ta3dil.
  ngOnInit(): void {
    this.authService
      .observeAuthState()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((profile) => {
        this.profile.set(profile);
        this.loading.set(false);
        if (!profile) {
          this.errorMessage.set(
            this.authService.sessionError() ?? 'Impossible de charger votre profil. Reconnectez-vous puis réessayez.',
          );
          return;
        }

        this.imageFailed.set(false);
        this.form.reset({
          firstName: profile.firstName,
          lastName: profile.lastName,
          age: profile.age,
          photoUrl: profile.photoUrl ?? '',
          matchingEnabled: profile.matchingEnabled === true,
        });
      });
  }

  // Houni nvalidiw champs w nsajlou ken les donnees eli masmou7 bihom.
  async saveProfile(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const update: ProfileUpdateData = {
      firstName: formValue.firstName.trim(),
      lastName: formValue.lastName.trim(),
      age: formValue.age,
      photoUrl: formValue.photoUrl.trim() || null,
      matchingEnabled: formValue.matchingEnabled,
    };

    this.saving.set(true);
    try {
      if (!update.matchingEnabled) {
        await this.matchingService.removeMyPublicProfile();
      }
      await this.authService.updateProfile(update);
      this.profile.update((profile) => (profile ? { ...profile, ...update } : profile));
      this.form.controls.photoUrl.setValue(update.photoUrl ?? '');
      this.imageFailed.set(false);
      if (update.matchingEnabled) {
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
      this.errorMessage.set(error instanceof Error ? error.message : 'La mise à jour du profil a échoué.');
    } finally {
      this.saving.set(false);
    }
  }

  // Houni nraddou formulaire lel ma3loumet elli ma7foudha.
  cancelChanges(): void {
    const profile = this.profile();
    if (!profile) {
      return;
    }

    this.form.reset({
      firstName: profile.firstName,
      lastName: profile.lastName,
      age: profile.age,
      photoUrl: profile.photoUrl ?? '',
      matchingEnabled: profile.matchingEnabled === true,
    });
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  // Houni nwarriw initiales ki photo mahech mawjoudha wala ma tet7amelch.
  getInitials(profile: UserProfile): string {
    return `${profile.firstName.slice(0, 1)}${profile.lastName.slice(0, 1)}`.toUpperCase();
  }
}
