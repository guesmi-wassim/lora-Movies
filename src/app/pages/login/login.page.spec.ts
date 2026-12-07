import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let page: LoginPage;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { login: vi.fn() },
        },
      ],
    }).compileComponents();

    page = TestBed.createComponent(LoginPage).componentInstance;
  });

  it('requires a valid email and password', () => {
    expect(page.form.invalid).toBe(true);

    page.form.patchValue({ email: 'not-an-email', password: 'secret' });
    expect(page.form.controls.email.hasError('email')).toBe(true);
    expect(page.form.invalid).toBe(true);

    page.form.patchValue({ email: 'lora@example.com' });
    expect(page.form.valid).toBe(true);
  });

  it('toggles password visibility', () => {
    expect(page.showPassword()).toBe(false);
    page.togglePasswordVisibility();
    expect(page.showPassword()).toBe(true);
  });
});
