import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, GuardResult, RouterStateSnapshot } from '@angular/router';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import type { Observable } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  it('redirects guests to login and keeps the requested route', async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { observeAuthState: () => of(null) } }],
    });

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/private' } as RouterStateSnapshot),
    );
    const guardResult = await firstValueFrom(result as Observable<GuardResult>);

    expect(guardResult).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toContain('/login');
    expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toContain('returnUrl');
  });

  it('allows a user with an active profile', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { observeAuthState: () => of({ uid: 'user-1' }) } },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/private' } as RouterStateSnapshot),
    );

    expect(await firstValueFrom(result as Observable<GuardResult>)).toBe(true);
  });
});
