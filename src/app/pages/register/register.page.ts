import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import { AuthService } from '../../services/auth.service';

// Houni nthabtou elli l'age nombre kemel 9bal ma nsajlou compte.
function wholeNumberValidator(control: AbstractControl): ValidationErrors | null {
  return Number.isInteger(control.value) ? null : { wholeNumber: true };
}

// Houni n9arnou les deux mots de passe bech yet9ablou.
export function matchingPasswordsValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmation = control.get('confirmPassword')?.value;

  return password === confirmation ? null : { passwordsDoNotMatch: true };
}

// Houni nsayrou formulaire inscription w validation mta3 les champs.
@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['../auth/auth-shared.scss'],
  imports: [IonContent, IonHeader, IonToolbar, ReactiveFormsModule, RouterLink],
})
export class RegisterPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly form = this.formBuilder.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]],
      lastName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(60)]],
      age: [18, [Validators.required, wholeNumberValidator, Validators.min(1), Validators.max(120)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchingPasswordsValidator },
  );
  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  // Houni nsajlou compte w ba3d nwaslou utilisateur lel accueil.
  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const { firstName, lastName, age, email, password } = this.form.getRawValue();

    try {
      await this.authService.register({ firstName, lastName, age, email: email.trim(), password });
      await this.router.navigate(['/home']);
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'La création du compte a échoué. Réessayez.');
    } finally {
      this.submitting.set(false);
    }
  }
}
