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
});
