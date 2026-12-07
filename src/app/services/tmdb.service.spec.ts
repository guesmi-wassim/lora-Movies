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
});
