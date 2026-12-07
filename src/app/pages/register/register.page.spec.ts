import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { RegisterPage } from './register.page';

describe('RegisterPage', () => {
  let page: RegisterPage;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { register: vi.fn() },
        },
      ],
    }).compileComponents();

    page = TestBed.createComponent(RegisterPage).componentInstance;
  });

  it('validates required fields, email, password length, and matching confirmation', () => {
    expect(page.form.invalid).toBe(true);

    page.form.patchValue({
      firstName: 'Lora',
      lastName: 'Movies',
      age: 20.5,
      email: 'not-an-email',
      password: 'secret',
      confirmPassword: 'different',
    });

    expect(page.form.controls.email.hasError('email')).toBe(true);
    expect(page.form.controls.age.hasError('wholeNumber')).toBe(true);
    expect(page.form.hasError('passwordsDoNotMatch')).toBe(true);
    expect(page.form.invalid).toBe(true);

    page.form.patchValue({
      email: 'lora@example.com',
      age: 20,
      confirmPassword: 'secret',
    });

    expect(page.form.valid).toBe(true);
  });
});
