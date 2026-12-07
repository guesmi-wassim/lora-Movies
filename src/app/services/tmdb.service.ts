import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { MovieCredits, MovieDetails, MovieGenreListResponse, MovieListResponse } from '../models/movie.model';

// Houni njam3ou les requêtes TMDB w les liens mta3 tsawer fi service wa7ed.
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

  getMovieGenres(): Observable<MovieGenreListResponse> {
    return this.get<MovieGenreListResponse>('genre/movie/list');
  }

  discoverMoviesByGenre(genreId: number, page = 1): Observable<MovieListResponse> {
    const params = this.pageParams(page).set('with_genres', genreId);

    return this.get<MovieListResponse>('discover/movie', params);
  }

  searchMovies(query: string, page = 1): Observable<MovieListResponse> {
    const params = new HttpParams().set('query', query).set('page', page);

    return this.get<MovieListResponse>('search/movie', params);
  }

  // Houni njibou tafasil film wa7ed b l'identifiant mta3 TMDB.
  getMovieDetails(movieId: number): Observable<MovieDetails> {
    return this.get<MovieDetails>(`movie/${movieId}`);
  }

  getMovieCredits(movieId: number): Observable<MovieCredits> {
    return this.get<MovieCredits>(`movie/${movieId}/credits`);
  }

  getSimilarMovies(movieId: number, page = 1): Observable<MovieListResponse> {
    return this.get<MovieListResponse>(`movie/${movieId}/similar`, this.pageParams(page));
  }

  // Houni narkbou lien taswira mel base URL w path elli jena mel API.
  imageUrl(path: string, size = 'w500'): string {
    return `${this.imageBaseUrl}/${size}/${path.replace(/^\/+/, '')}`;
  }

  // Houni n7ottou ra9m page fi parametres mta3 API.
  private pageParams(page: number): HttpParams {
    return new HttpParams().set('page', page);
  }
}
