import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Timestamp } from 'firebase/firestore';
import { of } from 'rxjs';

import type { UserProfile } from '../../models/user-profile.model';
import { AuthService } from '../../services/auth.service';
import { MatchingService } from '../../services/matching.service';
import { ProfileService } from '../../services/profile.service';
import { ProfilePage } from './profile.page';

describe('ProfilePage', () => {
  const profile: UserProfile = {
    uid: 'user-1',
    firstName: 'Amina',
    lastName: 'Ben Ali',
    age: 24,
    email: 'amina@example.com',
    role: 'user',
    isActive: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };
  const updateProfile = vi.fn().mockResolvedValue(undefined);
  const getUserProfile = vi.fn().mockResolvedValue(profile);
  const updatePhotoUrl = vi.fn().mockResolvedValue(undefined);
  const syncMyPublicProfile = vi.fn().mockResolvedValue(undefined);
  const removeMyPublicProfile = vi.fn().mockResolvedValue(undefined);
  let observedProfile = profile;

  beforeEach(async () => {
    updateProfile.mockClear();
    getUserProfile.mockClear();
    getUserProfile.mockResolvedValue(profile);
    updatePhotoUrl.mockReset();
    updatePhotoUrl.mockResolvedValue(undefined);
    syncMyPublicProfile.mockReset();
    syncMyPublicProfile.mockResolvedValue(undefined);
    removeMyPublicProfile.mockReset();
    removeMyPublicProfile.mockResolvedValue(undefined);
    observedProfile = profile;

    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { observeAuthState: () => of(observedProfile), getUserProfile, updateProfile },
        },
        { provide: MatchingService, useValue: { syncMyPublicProfile, removeMyPublicProfile } },
        {
          provide: ProfileService,
          useValue: { updateProfile, updatePhotoUrl },
        },
      ],
    }).compileComponents();
  });

  it('saves validated editable profile fields without exposing protected fields', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();

    const firstName = fixture.nativeElement.querySelector('[formControlName="firstName"]') as HTMLInputElement;
    firstName.value = 'Leila';
    firstName.dispatchEvent(new Event('input'));
    const lastName = fixture.nativeElement.querySelector('[formControlName="lastName"]') as HTMLInputElement;
    lastName.value = 'Trabelsi';
    lastName.dispatchEvent(new Event('input'));
    const age = fixture.nativeElement.querySelector('[formControlName="age"]') as HTMLInputElement;
    age.value = '31';
    age.dispatchEvent(new Event('input'));

    const form = fixture.nativeElement.querySelector('.auth-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updateProfile).toHaveBeenCalledWith({
      firstName: 'Leila',
      lastName: 'Trabelsi',
      age: 31,
      photoUrl: null,
      matchingEnabled: false,
    });
    expect(removeMyPublicProfile).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Votre profil a été mis à jour.');
  });

  it('synchronizes the public matching profile after opting in', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.form.controls.matchingEnabled.setValue(true);

    await fixture.componentInstance.saveProfile();

    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ matchingEnabled: true }));
    expect(syncMyPublicProfile).toHaveBeenCalledOnce();
    expect(removeMyPublicProfile).not.toHaveBeenCalled();
  });

  it('removes the public matching profile before saving an opt-out', async () => {
    observedProfile = { ...profile, matchingEnabled: true };
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.componentInstance.form.controls.matchingEnabled.setValue(false);

    await fixture.componentInstance.saveProfile();

    expect(removeMyPublicProfile).toHaveBeenCalledOnce();
    expect(removeMyPublicProfile.mock.invocationCallOrder[0]).toBeLessThan(updateProfile.mock.invocationCallOrder[0]);
    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ matchingEnabled: false }));
    expect(syncMyPublicProfile).not.toHaveBeenCalled();
  });

  it('displays the saved photo URL directly when the profile page is opened', async () => {
    observedProfile = { ...profile, photoUrl: 'https://images.example.com/photo.jpg' };

    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.profile-photo img')?.getAttribute('src')).toBe(
      'https://images.example.com/photo.jpg',
    );
  });

  it('saves a new photo URL and refreshes the displayed image', async () => {
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const urlInput = fixture.nativeElement.querySelector('[formControlName="photoUrl"]') as HTMLInputElement;
    urlInput.value = 'https://images.example.com/new-photo.jpg';
    urlInput.dispatchEvent(new Event('input'));
    const photoForm = fixture.nativeElement.querySelector('.photo-url-form') as HTMLFormElement;
    photoForm.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updatePhotoUrl).toHaveBeenCalledWith('https://images.example.com/new-photo.jpg');
    expect(fixture.nativeElement.textContent).toContain('Votre photo de profil a été mise à jour.');
    expect(fixture.nativeElement.querySelector('.profile-photo img')?.getAttribute('src')).toBe(
      'https://images.example.com/new-photo.jpg',
    );
  });

  it('synchronizes the shared profile after changing a photo while matching is enabled', async () => {
    observedProfile = { ...profile, matchingEnabled: true };
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const urlInput = fixture.nativeElement.querySelector('[formControlName="photoUrl"]') as HTMLInputElement;
    urlInput.value = 'https://images.example.com/new-photo.jpg';
    urlInput.dispatchEvent(new Event('input'));
    const photoForm = fixture.nativeElement.querySelector('.photo-url-form') as HTMLFormElement;
    photoForm.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(updatePhotoUrl).toHaveBeenCalledWith('https://images.example.com/new-photo.jpg');
    expect(syncMyPublicProfile).toHaveBeenCalledOnce();
  });

  it('removes the saved photo URL and restores the profile fallback', async () => {
    observedProfile = { ...profile, photoUrl: 'https://images.example.com/photo.jpg' };

    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.photo-remove').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(updatePhotoUrl).toHaveBeenCalledWith(null);
    expect(fixture.nativeElement.querySelector('.profile-photo img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.profile-photo > span')?.textContent).toContain('A');
  });
});
