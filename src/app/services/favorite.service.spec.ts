import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Timestamp } from 'firebase/firestore';
import { of } from 'rxjs';

import type { FavoriteMovie, FavoriteMovieInput } from '../models/favorite-movie.model';
import type { UserProfile } from '../models/user-profile.model';
import { AuthService } from './auth.service';
import { FAVORITE_GATEWAY, FavoriteService } from './favorite.service';
import type { FavoriteGateway } from './favorite.service';

describe('FavoriteService', () => {
  const timestamp = Timestamp.now();
  const profile: UserProfile = {
    uid: 'user-1',
    firstName: 'Amina',
    lastName: 'Ben Ali',
    age: 24,
    email: 'amina@example.com',
    role: 'user',
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const favorite: FavoriteMovie = {
    movieId: 42,
    title: 'The Example',
    posterPath: null,
    backdropPath: null,
    releaseDate: '2025-01-01',
    voteAverage: 7.5,
    addedAt: timestamp,
  };
  const getCurrentUserId = vi.fn<FavoriteGateway['getCurrentUserId']>();
  const observeFavorites = vi.fn<FavoriteGateway['observeFavorites']>();
  const createIfMissing = vi.fn<FavoriteGateway['createIfMissing']>();
  const deleteFavorite = vi.fn<FavoriteGateway['delete']>();
  const gateway: FavoriteGateway = {
    getCurrentUserId,
    observeFavorites,
    createIfMissing,
    delete: deleteFavorite,
  };
  let observedProfile: UserProfile | null;
  let service: FavoriteService;

  beforeEach(async () => {
    vi.clearAllMocks();
    observedProfile = profile;
    getCurrentUserId.mockReturnValue('user-1');
    observeFavorites.mockReturnValue(of([favorite]));
    createIfMissing.mockResolvedValue(true);
    deleteFavorite.mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { observeAuthState: () => of(observedProfile), sessionError: signal(null) } },
        { provide: FAVORITE_GATEWAY, useValue: gateway },
      ],
    }).compileComponents();
    service = TestBed.inject(FavoriteService);
  });

  it('creates a Firestore-shaped favorite with string ID and null image paths', async () => {
    const movie: FavoriteMovieInput = {
      id: 42,
      title: ' The Example ',
      poster_path: null,
      backdrop_path: null,
      release_date: '2025-01-01',
      vote_average: 7.5,
    };

    expect(await service.addFavorite(movie)).toBe(true);
    expect(createIfMissing).toHaveBeenCalledWith('user-1', '42', {
      movieId: 42,
      title: 'The Example',
      posterPath: null,
      backdropPath: null,
      releaseDate: '2025-01-01',
      voteAverage: 7.5,
    });
  });

  it('returns false when the deterministic favorite document already exists', async () => {
    createIfMissing.mockResolvedValue(false);

    const added = await service.addFavorite({
      id: 42,
      title: 'The Example',
      poster_path: null,
      backdrop_path: null,
      release_date: '2025-01-01',
      vote_average: 7.5,
    });

    expect(added).toBe(false);
    expect(createIfMissing).toHaveBeenCalledWith('user-1', '42', expect.any(Object));
  });

  it('rejects invalid ratings before attempting a Firestore write', async () => {
    await expect(
      service.addFavorite({
        id: 42,
        title: 'The Example',
        poster_path: null,
        backdrop_path: null,
        release_date: '2025-01-01',
        vote_average: 12,
      }),
    ).rejects.toThrow('ne respectent pas les règles Firestore');

    expect(createIfMissing).not.toHaveBeenCalled();
  });

  it('observes only the signed-in user favorites', async () => {
    const result = await new Promise<FavoriteMovie[]>((resolve, reject) => {
      service.observeFavorites().subscribe({ next: resolve, error: reject });
    });

    expect(result).toEqual([favorite]);
    expect(observeFavorites).toHaveBeenCalledWith('user-1');
  });

  it('deletes the current user document using the string movie ID', async () => {
    await service.removeFavorite(42);

    expect(deleteFavorite).toHaveBeenCalledWith('user-1', '42');
  });

  it('does not expose write operations when no user is authenticated', async () => {
    getCurrentUserId.mockReturnValue(null);

    await expect(
      service.addFavorite({
        id: 42,
        title: 'The Example',
        poster_path: null,
        backdrop_path: null,
        release_date: '2025-01-01',
        vote_average: 7.5,
      }),
    ).rejects.toThrow('Connectez-vous');

    expect(createIfMissing).not.toHaveBeenCalled();
  });
});
