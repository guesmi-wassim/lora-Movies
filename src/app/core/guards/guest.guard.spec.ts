import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import type { Observable } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { guestGuard } from './guest.guard';

describe('guestGuard', () => {
  it('allows a visitor without a profile', async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { observeAuthState: () => of(null) } }],
    });

    const result = TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

    expect(await firstValueFrom(result as Observable<boolean | UrlTree>)).toBe(true);
  });

  it('redirects users with a profile to home', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { observeAuthState: () => of({ uid: 'user-1' }) } },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    const guardResult = await firstValueFrom(result as Observable<boolean | UrlTree>);

    expect(guardResult).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toBe('/home');
  });
});
