import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { Movie, MovieListResponse } from '../../models/movie.model';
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(HomePage);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the featured movie and catalog cards after loading', () => {
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
    expect(requests.length).toBe(3);

    const trendingRequest = requests.find((request) => request.request.url.endsWith('/trending/movie/week'));
    expect(trendingRequest).toBeDefined();
    trendingRequest?.flush({
      page: 1,
      results: [exampleMovie],
      total_pages: 1,
      total_results: 1,
    });

    requests.filter((request) => request !== trendingRequest).forEach((request) => request.flush(emptyResponse));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Example Movie');
    expect(fixture.nativeElement.textContent).toContain('Films populaires');
    expect(fixture.nativeElement.textContent).toContain('Les incontournables');
  });

  it('shows a retry message when the trending request fails', () => {
    fixture.detectChanges();

    const requests = httpTestingController.match(() => true);
    const trendingRequest = requests.find((request) => request.request.url.endsWith('/trending/movie/week'));
    expect(trendingRequest).toBeDefined();
    trendingRequest?.error(new ProgressEvent('network error'));

    requests.filter((request) => request !== trendingRequest).forEach((request) => request.flush(emptyResponse));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Impossible de charger les films tendances');
  });
});
