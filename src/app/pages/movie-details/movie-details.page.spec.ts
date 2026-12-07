import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import type { ParamMap } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { MovieDetailsPage } from './movie-details.page';
import { AuthService } from '../../services/auth.service';
import { FavoriteService } from '../../services/favorite.service';

describe('MovieDetailsPage', () => {
  let routeParams: BehaviorSubject<ParamMap>;
  let httpTestingController: HttpTestingController;
  let authenticated: boolean;
  let favoriteService: {
    isFavorite: ReturnType<typeof vi.fn>;
    addFavorite: ReturnType<typeof vi.fn>;
    removeFavorite: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    routeParams = new BehaviorSubject(convertToParamMap({ id: '42' }));
    authenticated = false;
    favoriteService = {
      isFavorite: vi.fn().mockResolvedValue(false),
      addFavorite: vi.fn().mockResolvedValue(true),
      removeFavorite: vi.fn().mockResolvedValue(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [MovieDetailsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: routeParams.asObservable() },
        },
        {
          provide: AuthService,
          useValue: {
            observeAuthState: () => of(authenticated ? { uid: 'user-1' } : null),
          },
        },
        { provide: FavoriteService, useValue: favoriteService },
      ],
    }).compileComponents();

    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('displays details, director, cast, and similar movies', () => {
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
    expect(fixture.nativeElement.textContent).toContain('Connectez-vous pour ajouter aux favoris');
  });

  it('allows an authenticated user to add the displayed movie to favorites', async () => {
    authenticated = true;
    const fixture = TestBed.createComponent(MovieDetailsPage);
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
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
        genres: [],
        runtime: 120,
        status: 'Released',
        tagline: null,
        budget: 0,
        revenue: 0,
        production_companies: [],
      });
    requests
      .find((request) => request.request.url.endsWith('/credits'))
      ?.flush({ id: 42, cast: [], crew: [] });
    requests
      .find((request) => request.request.url.endsWith('/similar'))
      ?.flush({ page: 1, results: [], total_pages: 0, total_results: 0 });

    await fixture.whenStable();
    fixture.detectChanges();
    const button: HTMLButtonElement | null = fixture.nativeElement.querySelector('.favorite-actions button');
    expect(button?.textContent).toContain('Ajouter aux favoris');

    button?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(favoriteService.addFavorite).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, title: 'The Example' }),
    );
    expect(fixture.nativeElement.textContent).toContain('Le film a été ajouté à vos favoris.');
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
