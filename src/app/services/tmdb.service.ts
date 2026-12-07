import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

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

  imageUrl(path: string, size = 'w500'): string {
    return `${this.imageBaseUrl}/${size}/${path.replace(/^\/+/, '')}`;
  }
}
