import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, GuardResult } from '@angular/router';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import type { Observable } from 'rxjs';

import { AuthService } from '../../services/auth.service';
import { adminGuard } from './admin.guard';

describe('adminGuard', () => {
  const activeProfile = { uid: 'user-1', isActive: true, role: 'user' as const };

  it('redirects guests to login', async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { observeAuthState: () => of(null) } }],
    });

    const result = TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as never));
    const guardResult = await firstValueFrom(result as Observable<GuardResult>);

    expect(guardResult).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toContain('/login');
  });

  it('redirects signed-in non-admin users to home', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { observeAuthState: () => of(activeProfile) },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as never));
    const guardResult = await firstValueFrom(result as Observable<GuardResult>);

    expect(guardResult).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toBe('/home');
  });

  it('allows access when the active profile has the admin role', async () => {
    const adminProfile = { ...activeProfile, role: 'admin' as const };
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { observeAuthState: () => of(adminProfile) },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as never));

    expect(await firstValueFrom(result as Observable<GuardResult>)).toBe(true);
  });

  it('redirects profiles with an unrecognized role', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            observeAuthState: () => of({ ...activeProfile, role: 'unknown' }),
          },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot, {} as never));
    const guardResult = await firstValueFrom(result as Observable<GuardResult>);

    expect(guardResult).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toBe('/home');
  });
});
