import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { MovieListResponse } from '../models/movie.model';

@Injectable({
  providedIn: 'root',
})
export class TmdbService {
  private readonly http = inject(HttpClient);
  readonly imageBaseUrl = environment.tmdb.imageBaseUrl;

  // Houni n7ottou Bearer token fi kol request lel TMDB.
  get<T>(path: string, params?: HttpParams): Observable<T> {
    const endpoint = path.replace(/^\/+/, '');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${environment.tmdb.readAccessToken}`,
    });

    return this.http.get<T>(`${environment.tmdb.apiUrl}/${endpoint}`, {
      headers,
      params,
    });
  }

  getPopularMovies(page = 1): Observable<MovieListResponse> {
    return this.get<MovieListResponse>('movie/popular', this.pageParams(page));
  }

  getTrendingMovies(page = 1): Observable<MovieListResponse> {
    return this.get<MovieListResponse>('trending/movie/week', this.pageParams(page));
  }

  getTopRatedMovies(page = 1): Observable<MovieListResponse> {
    return this.get<MovieListResponse>('movie/top_rated', this.pageParams(page));
  }

  getNowPlayingMovies(page = 1): Observable<MovieListResponse> {
    return this.get<MovieListResponse>('movie/now_playing', this.pageParams(page));
  }

  getUpcomingMovies(page = 1): Observable<MovieListResponse> {
    return this.get<MovieListResponse>('movie/upcoming', this.pageParams(page));
  }

  imageUrl(path: string, size = 'w500'): string {
    return `${this.imageBaseUrl}/${size}/${path.replace(/^\/+/, '')}`;
  }

  private pageParams(page: number): HttpParams {
    return new HttpParams().set('page', page);
  }
}
