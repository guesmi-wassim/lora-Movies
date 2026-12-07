import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import type { Movie, MovieListResponse } from '../../models/movie.model';
import { AuthService } from '../../services/auth.service';
import { HomePage } from './home.page';

const exampleMovie: Movie = {
  id: 1,
  title: 'Example Movie',
  original_title: 'Example Movie',
  overview: 'A movie description.',
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  release_date: '2025-01-01',
  vote_average: 8.2,
  vote_count: 100,
  genre_ids: [18],
  popularity: 12,
  original_language: 'en',
};

const emptyResponse: MovieListResponse = {
  page: 1,
  results: [],
  total_pages: 1,
  total_results: 0,
};

describe('HomePage', () => {
  let fixture: ComponentFixture<HomePage>;
  let httpTestingController: HttpTestingController;
  let authProfile: BehaviorSubject<{ role: 'user' | 'admin' } | null>;

  beforeEach(async () => {
    authProfile = new BehaviorSubject<{ role: 'user' | 'admin' } | null>(null);
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            observeAuthState: () => authProfile.asObservable(),
            sessionError: signal(null),
            logout: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomePage);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpTestingController.verify();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the admin entry only for administrator profiles', () => {
    authProfile.next({ role: 'user' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[routerLink="/admin"]')).toBeNull();

    authProfile.next({ role: 'admin' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[routerLink="/admin"]')?.textContent).toContain('Espace admin');

    httpTestingController.match(() => true).forEach((request) => {
      if (request.request.url.endsWith('/genre/movie/list')) {
        request.flush({ genres: [] });
      } else {
        request.flush(emptyResponse);
      }
    });
  });

  it('shows the featured movie and catalog cards after loading', () => {
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
    expect(requests.length).toBe(4);

    const trendingRequest = requests.find((request) => request.request.url.endsWith('/trending/movie/week'));
    const genresRequest = requests.find((request) => request.request.url.endsWith('/genre/movie/list'));
    expect(trendingRequest).toBeDefined();
    expect(genresRequest).toBeDefined();
    genresRequest?.flush({ genres: [] });
    trendingRequest?.flush({
      page: 1,
      results: [exampleMovie],
      total_pages: 1,
      total_results: 1,
    });

    requests
      .filter((request) => request !== trendingRequest && request !== genresRequest)
      .forEach((request) => request.flush(emptyResponse));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Example Movie');
    expect(fixture.nativeElement.textContent).toContain('Films populaires');
    expect(fixture.nativeElement.textContent).toContain('Les incontournables');
  });

  it('shows a retry message when the trending request fails', () => {
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
    const trendingRequest = requests.find((request) => request.request.url.endsWith('/trending/movie/week'));
    const genresRequest = requests.find((request) => request.request.url.endsWith('/genre/movie/list'));
    expect(trendingRequest).toBeDefined();
    genresRequest?.flush({ genres: [] });
    trendingRequest?.error(new ProgressEvent('network error'));

    requests
      .filter((request) => request !== trendingRequest && request !== genresRequest)
      .forEach((request) => request.flush(emptyResponse));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Impossible de joindre TMDB');
  });

  it('debounces title searches, skips empty queries, and loads more results', () => {
    vi.useFakeTimers();
    fixture.detectChanges();

    httpTestingController
      .match(() => true)
      .forEach((request) => {
        if (request.request.url.endsWith('/genre/movie/list')) {
          request.flush({ genres: [] });
        } else {
          request.flush(emptyResponse);
        }
      });
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector(
      '[aria-label="Rechercher un film par titre"]',
    ) as HTMLInputElement;

    input.value = '   ';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(400);
    expect(httpTestingController.match((request) => request.url.endsWith('/search/movie'))).toHaveLength(0);

    input.value = 'Matrix';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(399);
    expect(httpTestingController.match((request) => request.url.endsWith('/search/movie'))).toHaveLength(0);

    vi.advanceTimersByTime(1);
    const searchRequest = httpTestingController.expectOne(
      (request) => request.url.endsWith('/search/movie') && request.params.get('query') === 'Matrix',
    );
    searchRequest.flush({
      page: 1,
      results: [exampleMovie],
      total_pages: 2,
      total_results: 2,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Example Movie');

    (fixture.nativeElement.querySelector('.load-more button') as HTMLButtonElement).click();
    const nextPageRequest = httpTestingController.expectOne(
      (request) =>
        request.url.endsWith('/search/movie') &&
        request.params.get('query') === 'Matrix' &&
        request.params.get('page') === '2',
    );
    nextPageRequest.flush({
      page: 2,
      results: [{ ...exampleMovie, id: 2, title: 'Another Matrix Film', original_title: 'Another Matrix Film' }],
      total_pages: 2,
      total_results: 2,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Another Matrix Film');
    expect(fixture.nativeElement.querySelector('.load-more')).toBeNull();
  });

  it('shows an error and a friendly empty-results message after search', () => {
    vi.useFakeTimers();
    fixture.detectChanges();
    httpTestingController
      .match(() => true)
      .forEach((request) => {
        if (request.request.url.endsWith('/genre/movie/list')) {
          request.flush({ genres: [] });
        } else {
          request.flush(emptyResponse);
        }
      });
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector(
      '[aria-label="Rechercher un film par titre"]',
    ) as HTMLInputElement;
    input.value = 'Missing Movie';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(400);

    httpTestingController
      .expectOne((request) => request.url.endsWith('/search/movie'))
      .error(new ProgressEvent('network error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Impossible de joindre TMDB');

    fixture.componentInstance.retrySearch();
    httpTestingController.expectOne((request) => request.url.endsWith('/search/movie')).flush(emptyResponse);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Aucun film trouvé');
  });

  it('filters by genre and combines genre filtering with title search', () => {
    vi.useFakeTimers();
    fixture.detectChanges();

    httpTestingController
      .match(() => true)
      .forEach((request) => {
        if (request.request.url.endsWith('/genre/movie/list')) {
          request.flush({ genres: [{ id: 28, name: 'Action' }] });
        } else {
          request.flush(emptyResponse);
        }
      });
    fixture.detectChanges();

    const genreButtons = fixture.nativeElement.querySelectorAll('.genre-chip') as NodeListOf<HTMLButtonElement>;
    const actionChip = Array.from(genreButtons).find(
      (button) => button.textContent?.trim() === 'Action',
    ) as HTMLButtonElement;
    actionChip.click();
    vi.advanceTimersByTime(400);

    const genreRequest = httpTestingController.expectOne(
      (request) =>
        request.url.endsWith('/discover/movie') &&
        request.params.get('with_genres') === '28' &&
        request.params.get('page') === '1',
    );
    genreRequest.flush({
      page: 1,
      results: [
        { ...exampleMovie, genre_ids: [28] },
        { ...exampleMovie, id: 2, title: 'Drama Movie', genre_ids: [18] },
      ],
      total_pages: 1,
      total_results: 2,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.search-results app-movie-card')).toHaveLength(1);

    const input = fixture.nativeElement.querySelector(
      '[aria-label="Rechercher un film par titre"]',
    ) as HTMLInputElement;
    input.value = 'Matrix';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(400);

    const combinedRequest = httpTestingController.expectOne(
      (request) => request.url.endsWith('/search/movie') && request.params.get('query') === 'Matrix',
    );
    combinedRequest.flush({
      page: 1,
      results: [
        { ...exampleMovie, genre_ids: [28] },
        { ...exampleMovie, id: 3, title: 'Drama Matrix', genre_ids: [18] },
      ],
      total_pages: 1,
      total_results: 2,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.search-results app-movie-card')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain('Drama Matrix');
  });

  it('loads popular movies by page and does not add duplicate entries', () => {
    fixture.detectChanges();
    const requests = httpTestingController.match(() => true);
    requests.forEach((request) => {
      if (request.request.url.endsWith('/genre/movie/list')) {
        request.flush({ genres: [] });
      } else if (request.request.url.endsWith('/movie/popular')) {
        request.flush({ page: 1, results: [exampleMovie], total_pages: 2, total_results: 3 });
      } else {
        request.flush(emptyResponse);
      }
    });
    fixture.detectChanges();

    const popularSection = fixture.nativeElement.querySelectorAll('.catalog-section')[1] as HTMLElement;
    (popularSection.querySelector('.load-more button') as HTMLButtonElement).click();
    (popularSection.querySelector('.load-more button') as HTMLButtonElement).click();

    const nextPageRequest = httpTestingController.expectOne(
      (request) => request.url.endsWith('/movie/popular') && request.params.get('page') === '2',
    );
    nextPageRequest.flush({
      page: 2,
      results: [exampleMovie, { ...exampleMovie, id: 2, title: 'Second Movie' }],
      total_pages: 2,
      total_results: 3,
    });
    fixture.detectChanges();

    expect(popularSection.querySelectorAll('app-movie-card')).toHaveLength(2);
    expect(popularSection.querySelector('.load-more')).toBeNull();
  });
});
