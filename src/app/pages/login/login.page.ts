import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import { AuthService } from '../../services/auth.service';

// Houni nsayrou formulaire connexion w nwaslouh b Firebase Authentication.
@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['../auth/auth-shared.scss'],
  imports: [IonContent, IonHeader, IonToolbar, ReactiveFormsModule, RouterLink],
})
export class LoginPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  // Houni nvalidiw donnees w nwaslou utilisateur lel page elli talabha.
  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();

    try {
      await this.authService.login(email.trim(), password);
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const destination = returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/home';
      await this.router.navigateByUrl(destination);
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'La connexion a échoué. Réessayez.');
    } finally {
      this.submitting.set(false);
    }
  }
}
