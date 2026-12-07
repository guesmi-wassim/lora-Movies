import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { map, take } from 'rxjs';

import { AuthService } from '../../services/auth.service';

// Houni nthabtou mel connexion w role admin fi profil actif 9bal route idara.
export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.observeAuthState().pipe(
    take(1),
    map((profile) =>
      profile
        ? profile.isActive && profile.role === 'admin'
          ? true
          : router.createUrlTree(['/home'])
        : router.createUrlTree(['/login']),
    ),
  );
};
