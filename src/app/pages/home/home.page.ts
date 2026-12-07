import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';
import { finalize } from 'rxjs';
import type { Observable } from 'rxjs';

import type { Movie, MovieListResponse } from '../../models/movie.model';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card.component';
import { TmdbService } from '../../services/tmdb.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [DecimalPipe, IonContent, IonHeader, IonToolbar, MovieCardComponent, RouterLink],
})
export class HomePage implements OnInit {
  private readonly tmdbService = inject(TmdbService);
  private readonly destroyRef = inject(DestroyRef);

  readonly skeletonItems = [1, 2, 3, 4, 5, 6];
  readonly featuredMovie = signal<Movie | null>(null);
  readonly trendingMovies = signal<Movie[]>([]);
  readonly popularMovies = signal<Movie[]>([]);
  readonly topRatedMovies = signal<Movie[]>([]);

  readonly trendingLoading = signal(false);
  readonly popularLoading = signal(false);
  readonly topRatedLoading = signal(false);

  readonly trendingError = signal<string | null>(null);
  readonly popularError = signal<string | null>(null);
  readonly topRatedError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadTrendingMovies();
    this.loadPopularMovies();
    this.loadTopRatedMovies();
  }

  // Houni njibou films men TMDB w n7addthou l'accueil.
  loadTrendingMovies(): void {
    this.loadMovieSection(
      () => this.tmdbService.getTrendingMovies(),
      this.trendingMovies,
      this.trendingLoading,
      this.trendingError,
      'les films tendances',
      (movies) => this.featuredMovie.set(movies[0] ?? null),
    );
  }

  loadPopularMovies(): void {
    this.loadMovieSection(
      () => this.tmdbService.getPopularMovies(),
      this.popularMovies,
      this.popularLoading,
      this.popularError,
      'les films populaires',
    );
  }

  loadTopRatedMovies(): void {
    this.loadMovieSection(
      () => this.tmdbService.getTopRatedMovies(),
      this.topRatedMovies,
      this.topRatedLoading,
      this.topRatedError,
      'les films les mieux notés',
    );
  }

  getReleaseYear(releaseDate: string): string {
    return releaseDate ? releaseDate.slice(0, 4) : 'Année inconnue';
  }

  getBackdropUrl(path: string): string {
    return this.tmdbService.imageUrl(path, 'w1280');
  }

  private loadMovieSection(
    request: () => Observable<MovieListResponse>,
    movies: WritableSignal<Movie[]>,
    loading: WritableSignal<boolean>,
    error: WritableSignal<string | null>,
    sectionName: string,
    onSuccess?: (results: Movie[]) => void,
  ): void {
    if (loading()) {
      return;
    }

    loading.set(true);
    error.set(null);

    request()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => loading.set(false)),
      )
      .subscribe({
        next: (response) => {
          movies.set(response.results);
          onSuccess?.(response.results);
        },
        error: () => {
          movies.set([]);
          error.set(`Impossible de charger ${sectionName}. Vérifiez la connexion puis réessayez.`);
        },
      });
  }
}
