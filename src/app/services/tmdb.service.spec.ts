import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { TmdbService } from './tmdb.service';

describe('TmdbService', () => {
  let service: TmdbService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(TmdbService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('sends the TMDB read access token as a Bearer token', () => {
    service.get('movie/popular').subscribe();

    const request = httpTestingController.expectOne(`${environment.tmdb.apiUrl}/movie/popular`);

    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${environment.tmdb.readAccessToken}`);
    request.flush({ results: [] });
  });

  const movieRequests = [
    ['popular', 'movie/popular', (page: number) => service.getPopularMovies(page)],
    ['trending', 'trending/movie/week', (page: number) => service.getTrendingMovies(page)],
    ['top rated', 'movie/top_rated', (page: number) => service.getTopRatedMovies(page)],
    ['now playing', 'movie/now_playing', (page: number) => service.getNowPlayingMovies(page)],
    ['upcoming', 'movie/upcoming', (page: number) => service.getUpcomingMovies(page)],
  ] as const;

  for (const [name, endpoint, createRequest] of movieRequests) {
    it(`requests page 2 of ${name} movies`, () => {
      createRequest(2).subscribe();

      const request = httpTestingController.expectOne(
        (request) => request.url === `${environment.tmdb.apiUrl}/${endpoint}` && request.params.get('page') === '2',
      );

      expect(request.request.method).toBe('GET');
      request.flush({
        page: 2,
        results: [],
        total_pages: 2,
        total_results: 0,
      });
    });
  }

  it('searches movies by title and requests the requested page', () => {
    service.searchMovies('The Matrix', 2).subscribe();

    const request = httpTestingController.expectOne(
      (request) =>
        request.url === `${environment.tmdb.apiUrl}/search/movie` &&
        request.params.get('query') === 'The Matrix' &&
        request.params.get('page') === '2',
    );

    expect(request.request.method).toBe('GET');
    request.flush({
      page: 2,
      results: [],
      total_pages: 2,
      total_results: 0,
    });
  });

  it('loads the available movie genres', () => {
    service.getMovieGenres().subscribe();

    const request = httpTestingController.expectOne(`${environment.tmdb.apiUrl}/genre/movie/list`);
    expect(request.request.method).toBe('GET');
    request.flush({ genres: [{ id: 28, name: 'Action' }] });
  });

  it('discovers movies for a genre and requested page', () => {
    service.discoverMoviesByGenre(28, 2).subscribe();

    const request = httpTestingController.expectOne(
      (request) =>
        request.url === `${environment.tmdb.apiUrl}/discover/movie` &&
        request.params.get('with_genres') === '28' &&
        request.params.get('page') === '2',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ page: 2, results: [], total_pages: 2, total_results: 0 });
  });

  it('loads movie details, credits, and similar movies through the TMDB service', () => {
    service.getMovieDetails(42).subscribe();
    service.getMovieCredits(42).subscribe();
    service.getSimilarMovies(42, 2).subscribe();

    const detailsRequest = httpTestingController.expectOne(`${environment.tmdb.apiUrl}/movie/42`);
    const creditsRequest = httpTestingController.expectOne(`${environment.tmdb.apiUrl}/movie/42/credits`);
    const similarRequest = httpTestingController.expectOne(
      (request) => request.url === `${environment.tmdb.apiUrl}/movie/42/similar` && request.params.get('page') === '2',
    );

    expect(detailsRequest.request.method).toBe('GET');
    expect(creditsRequest.request.method).toBe('GET');
    expect(similarRequest.request.method).toBe('GET');
    detailsRequest.flush({});
    creditsRequest.flush({ cast: [], crew: [] });
    similarRequest.flush({ page: 2, results: [], total_pages: 2, total_results: 0 });
  });
});
