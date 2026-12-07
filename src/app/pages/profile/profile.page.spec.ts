import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Timestamp } from 'firebase/firestore';
import { of } from 'rxjs';

import type { UserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
import { MatchingService } from '../../services/matching.service';
import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  let profile: UserProfile;
  let updateProfile: ReturnType<typeof vi.fn>;
  let syncMyPublicProfile: ReturnType<typeof vi.fn>;
  let removeMyPublicProfile: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    profile = {
      uid: 'user-1',
      firstName: 'Lina',
      lastName: 'Test',
      age: 24,
      email: 'lina@example.com',
      role: 'user',
      isActive: true,
      photoUrl: 'https://images.example.com/profile.jpg',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      matchingEnabled: false,
    };
    updateProfile = vi.fn().mockResolvedValue(undefined);
    syncMyPublicProfile = vi.fn().mockResolvedValue(undefined);
    removeMyPublicProfile = vi.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            observeAuthState: () => of(profile),
            sessionError: signal(null),
            updateProfile,
          },
        },
        {
          provide: MatchingService,
          useValue: { syncMyPublicProfile, removeMyPublicProfile },
        },
      ],
    }).compileComponents();
  });

  it('shows account details and fills the editable profile form', () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('lina@example.com');
    expect(fixture.componentInstance.form.getRawValue()).toEqual({
      firstName: 'Lina',
      lastName: 'Test',
      age: 24,
      photoUrl: 'https://images.example.com/profile.jpg',
      matchingEnabled: false,
    });
  });

  it('saves permitted profile fields and turns a blank photo URL into null', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.form.setValue({
      firstName: 'Nour',
      lastName: 'User',
      age: 25,
      photoUrl: '',
      matchingEnabled: true,
    });

    await fixture.componentInstance.saveProfile();
    fixture.detectChanges();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Nour',
      lastName: 'User',
      age: 25,
      photoUrl: null,
      matchingEnabled: true,
    });
    expect(syncMyPublicProfile).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Votre profil a été mis à jour.');
  });

  it('removes the public matching profile before saving an opt-out', async () => {
    profile.matchingEnabled = true;
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.form.controls.matchingEnabled.setValue(false);

    await fixture.componentInstance.saveProfile();

    expect(removeMyPublicProfile).toHaveBeenCalledOnce();
    expect(removeMyPublicProfile.mock.invocationCallOrder[0]).toBeLessThan(
      updateProfile.mock.invocationCallOrder[0],
    );
    expect(updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ matchingEnabled: false }),
    );
    expect(syncMyPublicProfile).not.toHaveBeenCalled();
  });
});
