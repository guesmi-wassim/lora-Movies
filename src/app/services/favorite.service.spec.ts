import { TestBed } from '@angular/core/testing';

import type { FavoriteMovie, FavoriteMovieInput } from '../models/favorite-movie.model';
import { FAVORITE_GATEWAY, FavoriteService } from './favorite.service';
import type { FavoriteGateway } from './favorite.service';

describe('FavoriteService', () => {
  let gateway: FavoriteGateway;
  let service: FavoriteService;

  beforeEach(() => {
    gateway = {
      getCurrentUserId: vi.fn(() => 'user-1'),
      list: vi.fn<FavoriteGateway['list']>().mockResolvedValue([]),
      contains: vi.fn<FavoriteGateway['contains']>().mockResolvedValue(false),
      add: vi.fn<FavoriteGateway['add']>().mockResolvedValue(true),
      remove: vi.fn<FavoriteGateway['remove']>().mockResolvedValue(),
    };

    TestBed.configureTestingModule({
      providers: [FavoriteService, { provide: FAVORITE_GATEWAY, useValue: gateway }],
    });
    service = TestBed.inject(FavoriteService);
  });

  it('lists only the current user favorites', async () => {
    const favorites: FavoriteMovie[] = [
      {
        favoriteId: '42',
        movieId: 42,
        title: 'The Example',
        posterPath: null,
        backdropPath: null,
        releaseDate: '2025-01-01',
        voteAverage: 8,
      },
    ];
    vi.mocked(gateway.list).mockResolvedValue(favorites);

    await expect(service.getFavorites()).resolves.toEqual(favorites);
    expect(gateway.list).toHaveBeenCalledWith('user-1');
  });

  it('returns the gateway duplicate check result when adding a movie', async () => {
    const movie: FavoriteMovieInput = {
      id: 42,
      title: 'The Example',
      poster_path: null,
      backdrop_path: null,
      release_date: '2025-01-01',
      vote_average: 8,
    };
    vi.mocked(gateway.add).mockResolvedValueOnce(false);

    await expect(service.addFavorite(movie)).resolves.toBe(false);
    expect(gateway.add).toHaveBeenCalledWith('user-1', movie);
  });

  it('removes a favorite by movie id for the current user', async () => {
    await service.removeFavorite(42);

    expect(gateway.remove).toHaveBeenCalledWith('user-1', 42);
  });

  it('rejects invalid movie ratings before making a Firestore request', async () => {
    const movie: FavoriteMovieInput = {
      id: 42,
      title: 'The Example',
      poster_path: null,
      backdrop_path: null,
      release_date: '2025-01-01',
      vote_average: 12,
    };

    await expect(service.addFavorite(movie)).rejects.toThrow(
      'Les informations de ce film ne peuvent pas être enregistrées.',
    );
    expect(gateway.add).not.toHaveBeenCalled();
  });

  it('requires an authenticated user before reading favorites', async () => {
    vi.mocked(gateway.getCurrentUserId).mockReturnValue(null);

    await expect(service.getFavorites()).rejects.toThrow('Connectez-vous pour gérer vos favoris.');
    expect(gateway.list).not.toHaveBeenCalled();
  });
});
