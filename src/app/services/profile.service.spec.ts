import { TestBed } from '@angular/core/testing';
import { FirebaseError } from 'firebase/app';

import { PROFILE_GATEWAY, ProfileService } from './profile.service';
import type { ProfileGateway } from './profile.service';

describe('ProfileService', () => {
  const getCurrentUserId = vi.fn<ProfileGateway['getCurrentUserId']>();
  const updateEditableProfile = vi.fn<ProfileGateway['updateEditableProfile']>();
  const updatePhotoUrl = vi.fn<ProfileGateway['updatePhotoUrl']>();
  const gateway: ProfileGateway = {
    getCurrentUserId,
    updateEditableProfile,
    updatePhotoUrl,
  };
  let service: ProfileService;
  let errorLogger: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    errorLogger = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getCurrentUserId.mockReturnValue('user-1');
    updateEditableProfile.mockResolvedValue(undefined);
    updatePhotoUrl.mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      providers: [{ provide: PROFILE_GATEWAY, useValue: gateway }],
    }).compileComponents();
    service = TestBed.inject(ProfileService);
  });

  afterEach(() => {
    errorLogger.mockRestore();
  });

  it('updates only editable profile fields', async () => {
    await service.updateProfile({ firstName: ' Amina ', lastName: ' Ben Ali ', age: 24 });

    expect(updateEditableProfile).toHaveBeenCalledWith('user-1', {
      firstName: 'Amina',
      lastName: 'Ben Ali',
      age: 24,
    });
  });

  it('validates and stores a trimmed HTTPS photo URL', async () => {
    await service.updatePhotoUrl(' https://images.example.com/profile.jpg ');

    expect(updatePhotoUrl).toHaveBeenCalledWith('user-1', 'https://images.example.com/profile.jpg');
  });

  it('allows removing a photo URL', async () => {
    await service.updatePhotoUrl(null);

    expect(updatePhotoUrl).toHaveBeenCalledWith('user-1', null);
  });

  it.each(['http://images.example.com/photo.jpg', 'javascript:alert(1)', 'not a URL'])(
    'rejects a non-HTTPS or malformed photo URL: %s',
    async (photoUrl) => {
      await expect(service.updatePhotoUrl(photoUrl)).rejects.toThrow('URL de photo valide commençant par https://');
      expect(updatePhotoUrl).not.toHaveBeenCalled();
    },
  );

  it('reports Firestore permission failures without exposing Firebase details', async () => {
    updatePhotoUrl.mockRejectedValue(new FirebaseError('permission-denied', 'Write denied'));

    await expect(service.updatePhotoUrl('https://images.example.com/photo.jpg')).rejects.toThrow(
      'Firestore a refusé la mise à jour du profil.',
    );
    expect(errorLogger).toHaveBeenCalledWith('[ProfileService] Firestore photo URL update failed', {
      code: 'permission-denied',
      message: 'Write denied',
    });
  });

  it('rejects profile edits outside the Firestore constraints', async () => {
    await expect(service.updateProfile({ firstName: ' ', lastName: 'Ben Ali', age: 24 })).rejects.toThrow(
      'Vérifiez les informations du profil',
    );
    expect(updateEditableProfile).not.toHaveBeenCalled();
  });
});
