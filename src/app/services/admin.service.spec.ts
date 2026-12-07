import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import type { AdminGateway } from './admin.service';
import { ADMIN_GATEWAY, AdminService, AdminServiceError } from './admin.service';
import type { AdminDashboardStats } from '../models/admin.model';
import type { MovieDetails } from '../models/movie.model';
import { TmdbService } from './tmdb.service';

describe('AdminService', () => {
  const movie: MovieDetails = {
    id: 501,
    title: 'The Example',
    original_title: 'The Example',
    overview: 'A sample movie.',
    poster_path: '/poster.jpg',
    backdrop_path: null,
    release_date: '2025-01-01',
    vote_average: 7.5,
    vote_count: 100,
    popularity: 22,
    original_language: 'en',
    genres: [],
    runtime: 100,
    status: 'Released',
    tagline: null,
    budget: 0,
    revenue: 0,
    production_companies: [],
  };
  const stats: AdminDashboardStats = { totalUsers: 12, totalMovies: 4, activeUsers: 9 };
  const getCurrentUserId = vi.fn<AdminGateway['getCurrentUserId']>();
  const getDashboardStats = vi.fn<AdminGateway['getDashboardStats']>();
  const listMovies = vi.fn<AdminGateway['listMovies']>();
  const movieExists = vi.fn<AdminGateway['movieExists']>();
  const addMovie = vi.fn<AdminGateway['addMovie']>();
  const deleteMovie = vi.fn<AdminGateway['deleteMovie']>();
  const listUsers = vi.fn<AdminGateway['listUsers']>();
  const setUserActive = vi.fn<AdminGateway['setUserActive']>();
  const gateway: AdminGateway = {
    getCurrentUserId,
    getDashboardStats,
    listMovies,
    movieExists,
    addMovie,
    deleteMovie,
    listUsers,
    setUserActive,
  };
  const getMovieDetails = vi.fn<TmdbService['getMovieDetails']>();
  let service: AdminService;

  beforeEach(async () => {
    vi.clearAllMocks();
    getCurrentUserId.mockReturnValue('admin-1');
    getDashboardStats.mockResolvedValue(stats);
    listMovies.mockResolvedValue([]);
    movieExists.mockResolvedValue(false);
    addMovie.mockResolvedValue(undefined);
    deleteMovie.mockResolvedValue(undefined);
    listUsers.mockResolvedValue([]);
    setUserActive.mockResolvedValue(undefined);
    getMovieDetails.mockReturnValue(of(movie));

    await TestBed.configureTestingModule({
      providers: [
        { provide: ADMIN_GATEWAY, useValue: gateway },
        { provide: TmdbService, useValue: { getMovieDetails } },
      ],
    }).compileComponents();
    service = TestBed.inject(AdminService);
  });

  it('returns dashboard user, movie, and active-user statistics', async () => {
    await expect(service.getDashboardStats()).resolves.toEqual(stats);
    expect(getDashboardStats).toHaveBeenCalledOnce();
  });

  it('prevents duplicate movie IDs before calling TMDB', async () => {
    movieExists.mockResolvedValue(true);

    await expect(service.addMovie(501)).rejects.toThrow('Ce film est déjà enregistré.');
    expect(getMovieDetails).not.toHaveBeenCalled();
    expect(addMovie).not.toHaveBeenCalled();
  });

  it('retrieves a TMDB movie and stores it under the signed-in admin', async () => {
    await service.addMovie(501);

    expect(getMovieDetails).toHaveBeenCalledWith(501);
    expect(addMovie).toHaveBeenCalledWith('admin-1', movie);
  });

  it('rejects invalid TMDB identifiers before making requests', async () => {
    await expect(service.addMovie(0)).rejects.toThrow('identifiant TMDB valide');
    expect(movieExists).not.toHaveBeenCalled();
  });

  it('deletes movies and lists registered users through the gateway', async () => {
    await service.deleteMovie(501);
    await service.getUsers();

    expect(deleteMovie).toHaveBeenCalledWith(501);
    expect(listUsers).toHaveBeenCalledOnce();
  });

  it('requests account activation changes through the admin-authorized Firestore gateway', async () => {
    await expect(service.setUserActive('user-2', false)).resolves.toBeUndefined();
    expect(setUserActive).toHaveBeenCalledWith('user-2', false);
  });

  it('prevents an administrator from changing their own account status', async () => {
    await expect(service.setUserActive('admin-1', false)).rejects.toThrow('propre compte');
    expect(setUserActive).not.toHaveBeenCalled();
  });

  it('surfaces duplicate races detected during the Firestore transaction', async () => {
    addMovie.mockRejectedValue(new AdminServiceError('Ce film est déjà enregistré.'));

    await expect(service.addMovie(501)).rejects.toThrow('Ce film est déjà enregistré.');
  });
});
