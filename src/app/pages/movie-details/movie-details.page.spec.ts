import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import type { ParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { Timestamp } from 'firebase/firestore';

import { MovieDetailsPage } from './movie-details.page';
import { AuthService } from '../../services/auth.service';
import { FavoriteService } from '../../services/favorite.service';
import type { UserProfile } from '../../models/user-profile.model';

describe('MovieDetailsPage', () => {
  let routeParams: BehaviorSubject<ParamMap>;
  let authProfile: BehaviorSubject<UserProfile | null>;
  let savedFavorites: BehaviorSubject<never[]>;
  let addFavorite: ReturnType<typeof vi.fn>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    routeParams = new BehaviorSubject(convertToParamMap({ id: '42' }));
    authProfile = new BehaviorSubject<UserProfile | null>(null);
    savedFavorites = new BehaviorSubject<never[]>([]);
    addFavorite = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [MovieDetailsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { observeAuthState: () => authProfile.asObservable() },
        },
        {
          provide: FavoriteService,
          useValue: { observeFavorites: () => savedFavorites.asObservable(), addFavorite },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: routeParams.asObservable() },
        },
      ],
    }).compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('displays details, director, cast, and similar movies', () => {
    authProfile.next({
      uid: 'user-1',
      firstName: 'Amina',
      lastName: 'Ben Ali',
      age: 24,
      email: 'amina@example.com',
      role: 'user',
      isActive: true,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    const fixture = TestBed.createComponent(MovieDetailsPage);
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
    expect(requests).toHaveLength(3);

    requests
      .find((request) => request.request.url.endsWith('/movie/42'))
      ?.flush({
        id: 42,
        title: 'The Example',
        original_title: 'The Example',
        overview: 'A story about cinema.',
        poster_path: null,
        backdrop_path: null,
        release_date: '2025-01-01',
        vote_average: 8.4,
        vote_count: 10,
        popularity: 12,
        original_language: 'en',
        genres: [{ id: 18, name: 'Drama' }],
        runtime: 120,
        status: 'Released',
        tagline: 'A memorable story.',
        budget: 1000000,
        revenue: 2000000,
        production_companies: [{ id: 1, name: 'Example Pictures', logo_path: null, origin_country: 'US' }],
      });
    requests
      .find((request) => request.request.url.endsWith('/credits'))
      ?.flush({
        id: 42,
        cast: [{ id: 7, name: 'Actor Example', character: 'The Lead', profile_path: null, order: 0 }],
        crew: [
          {
            id: 9,
            name: 'Director Example',
            job: 'Director',
            department: 'Directing',
            profile_path: null,
          },
        ],
      });
    requests
      .find((request) => request.request.url.endsWith('/similar'))
      ?.flush({
        page: 1,
        results: [
          {
            id: 43,
            title: 'Another Example',
            original_title: 'Another Example',
            overview: '',
            poster_path: null,
            backdrop_path: null,
            release_date: '2024-01-01',
            vote_average: 7,
            vote_count: 1,
            genre_ids: [],
            popularity: 1,
            original_language: 'en',
          },
        ],
        total_pages: 1,
        total_results: 1,
      });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('The Example');
    expect(fixture.nativeElement.textContent).toContain('A memorable story.');
    expect(fixture.nativeElement.textContent).toContain('Actor Example');
    expect(fixture.nativeElement.textContent).toContain('Director Example');
    expect(fixture.nativeElement.textContent).toContain('Example Pictures');
    expect(fixture.nativeElement.querySelector('.movie-card-link')?.getAttribute('href')).toBe('/movies/43');
    const favoriteButton = fixture.nativeElement.querySelector('.favorite-actions button') as HTMLButtonElement;
    favoriteButton.click();

    expect(addFavorite).toHaveBeenCalledWith(expect.objectContaining({ id: 42, title: 'The Example' }));
  });

  it('does not request the API for an invalid movie id', () => {
    routeParams.next(convertToParamMap({ id: 'invalid' }));
    const fixture = TestBed.createComponent(MovieDetailsPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Identifiant de film invalide.');
    expect(httpTestingController.match(() => true)).toHaveLength(0);
  });

  it('shows a not-found message when TMDB rejects the movie id', () => {
    const fixture = TestBed.createComponent(MovieDetailsPage);
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
    requests
      .find((request) => request.request.url.endsWith('/movie/42'))
      ?.flush({ status_message: 'Not Found' }, { status: 404, statusText: 'Not Found' });
    requests
      .filter((request) => request.request.url.endsWith('/credits') || request.request.url.endsWith('/similar'))
      .forEach((request) =>
        request.flush({ cast: [], crew: [], page: 1, results: [], total_pages: 0, total_results: 0 }),
      );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ce film est introuvable sur TMDB.');
  });
});
