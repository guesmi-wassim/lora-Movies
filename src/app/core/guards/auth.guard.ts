import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { map, take } from 'rxjs';

import { AuthService } from '../../services/auth.service';

// Houni n5alliou ken utilisateur connecté yod5ol lel route el ma7miya.
export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.observeAuthState().pipe(
    take(1),
    map((profile) =>
      profile
        ? true
        : router.createUrlTree(['/login'], {
            queryParams: { returnUrl: state.url },
          }),
    ),
  );
};
