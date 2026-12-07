import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { map, take } from 'rxjs';

import { AuthService } from '../../services/auth.service';

// Houni nraj3ou utilisateur connecté lel accueil w n5alliou visiteur yod5ol.
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.observeAuthState().pipe(
    take(1),
    map((profile) => (profile ? router.createUrlTree(['/home']) : true)),
  );
};
