import { TestBed } from '@angular/core/testing';
import { Timestamp } from 'firebase/firestore';
import { of } from 'rxjs';

import type { FavoriteMovie } from '../models/favorite-movie.model';
import type { MatchingPublicProfile } from '../models/matching.model';
import type { MovieCredits, MovieDetails } from '../models/movie.model';
import { AuthService } from './auth.service';
import { FavoriteService } from './favorite.service';
import { MATCHING_GATEWAY, MatchingService } from './matching.service';
import type { MatchingGateway } from './matching.service';
import { TmdbService } from './tmdb.service';

function favorite(movieId: number): FavoriteMovie {
  return {
    favoriteId: String(movieId),
    movieId,
    title: `Film ${movieId}`,
    posterPath: null,
    backdropPath: null,
    releaseDate: '2020-01-01',
    voteAverage: 8,
  };
}

function publicProfile(uid: string, matchingEnabled = true): MatchingPublicProfile {
  return { uid, firstName: uid, lastName: 'User', photoUrl: null, matchingEnabled };
}

function movieDetails(movieId: number): MovieDetails {
  return {
    id: movieId,
    title: `Film ${movieId}`,
    original_title: `Film ${movieId}`,
    overview: '',
    poster_path: null,
    backdrop_path: null,
    release_date: '2020-01-01',
    vote_average: 8,
    vote_count: 10,
    popularity: 1,
    original_language: 'en',
    genres: [{ id: 18, name: 'Drama' }],
    runtime: 100,
    status: 'Released',
    tagline: null,
    budget: 0,
    revenue: 0,
    production_companies: [],
  };
}

function movieCredits(movieId: number): MovieCredits {
  return {
    id: movieId,
    cast: [
      {
        id: 101,
        name: 'Actor One',
        character: 'Lead',
        profile_path: null,
        order: 0,
      },
    ],
    crew: [],
  };
}

describe('MatchingService', () => {
  let gateway: MatchingGateway;
  let service: MatchingService;
  let profiles: MatchingPublicProfile[];
  let favoritesByUid: Record<string, FavoriteMovie[]>;
  let detailsRequest: ReturnType<typeof vi.fn>;
  let creditsRequest: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    profiles = [];
    favoritesByUid = {};
    gateway = {
      getCurrentUserId: vi.fn(() => 'viewer'),
      listMatchingProfiles: vi.fn(async () => profiles),
      listFavorites: vi.fn(async (uid: string) => favoritesByUid[uid] ?? []),
      savePublicProfile: vi.fn().mockResolvedValue(undefined),
      deletePublicProfile: vi.fn().mockResolvedValue(undefined),
    };
    detailsRequest = vi.fn((movieId: number) => of(movieDetails(movieId)));
    creditsRequest = vi.fn((movieId: number) => of(movieCredits(movieId)));

    TestBed.configureTestingModule({
      providers: [
        MatchingService,
        { provide: MATCHING_GATEWAY, useValue: gateway },
        {
          provide: AuthService,
          useValue: {
            getUserProfile: vi.fn().mockResolvedValue({
              uid: 'viewer',
              firstName: 'Viewer',
              lastName: 'User',
              photoUrl: null,
              role: 'user',
              isActive: true,
              matchingEnabled: false,
            }),
          },
        },
        {
          provide: FavoriteService,
          useValue: { getFavorites: vi.fn(async () => [favorite(1)]) },
        },
        {
          provide: TmdbService,
          useValue: {
            getMovieDetails: detailsRequest,
            getMovieCredits: creditsRequest,
          },
        },
      ],
    });
    service = TestBed.inject(MatchingService);
  });

  it('excludes the current user, opted-out profiles, and profiles without favorites', async () => {
    profiles = [
      publicProfile('viewer'),
      publicProfile('opted-out', false),
      publicProfile('compatible'),
      publicProfile('empty'),
    ];
    favoritesByUid = { compatible: [favorite(1)] };

    const result = await service.getMatches();

    expect(result.matches.map((match) => match.uid)).toEqual(['compatible']);
    expect(result.skippedProfiles).toBe(1);
    expect(gateway.listFavorites).toHaveBeenCalledTimes(2);
    expect(gateway.listFavorites).not.toHaveBeenCalledWith('viewer');
    expect(gateway.listFavorites).not.toHaveBeenCalledWith('opted-out');
    expect(gateway.savePublicProfile).not.toHaveBeenCalled();
  });

  it('reports an incomplete profile when the current user has no favorites', async () => {
    const favoriteService = TestBed.inject(FavoriteService);
    vi.mocked(favoriteService.getFavorites).mockResolvedValue([]);

    const result = await service.getMatches();

    expect(result.profileIncomplete).toBe(true);
    expect(result.matches).toEqual([]);
    expect(gateway.listMatchingProfiles).not.toHaveBeenCalled();
  });

  it('loads unique movie metadata once and returns only the approved result fields', async () => {
    profiles = [publicProfile('compatible')];
    favoritesByUid = { compatible: [favorite(1)] };
    vi.mocked(TestBed.inject(AuthService).getUserProfile).mockResolvedValue({
      uid: 'viewer',
      firstName: 'Viewer',
      lastName: 'User',
      email: 'private@example.com',
      age: 30,
      photoUrl: null,
      role: 'user',
      isActive: true,
      matchingEnabled: true,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    const result = await service.getMatches();

    expect(detailsRequest).toHaveBeenCalledTimes(1);
    expect(creditsRequest).toHaveBeenCalledTimes(1);
    expect(gateway.savePublicProfile).toHaveBeenCalledWith({
      uid: 'viewer',
      firstName: 'Viewer',
      lastName: 'User',
      photoUrl: null,
      matchingEnabled: true,
    });
    expect(result.matches[0]).toEqual({
      uid: 'compatible',
      firstName: 'compatible',
      lastName: 'User',
      photoUrl: null,
      score: 100,
      sharedMovieCount: 1,
      sharedGenres: ['Drama'],
      sharedActors: ['Actor One'],
    });
    expect(JSON.stringify(result.matches)).not.toContain('private@example.com');
  });
});
