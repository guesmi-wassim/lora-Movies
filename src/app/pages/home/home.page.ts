import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import type { Observable } from 'rxjs';
import type { Subscription } from 'rxjs';

import type { Movie, MovieGenre, MovieListResponse } from '../../models/movie.model';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card.component';
import { AuthService } from '../../services/auth.service';
import { TmdbService } from '../../services/tmdb.service';

// Houni nsayrou el accueil, les listes mta3 TMDB w filtres el recherche.
interface CatalogFilters {
  query: string;
  genreId: number | null;
}

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [DecimalPipe, IonContent, IonHeader, IonToolbar, MovieCardComponent, RouterLink],
})
export class HomePage implements OnInit {
  private readonly tmdbService = inject(TmdbService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalogFilters = new Subject<CatalogFilters>();
  private activeFilters: CatalogFilters = { query: '', genreId: null };
  private searchRequest: Subscription | null = null;
  private loadMoreRequest: Subscription | null = null;

  readonly skeletonItems = [1, 2, 3, 4, 5, 6];
  readonly genres = signal<MovieGenre[]>([]);
  readonly selectedGenreId = signal<number | null>(null);
  readonly genresLoading = signal(false);
  readonly genresError = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly searchResults = signal<Movie[]>([]);
  readonly searchLoading = signal(false);
  readonly loadMoreLoading = signal(false);
  readonly searchError = signal<string | null>(null);
  readonly loadMoreError = signal<string | null>(null);
  readonly searchPage = signal(0);
  readonly searchTotalPages = signal(0);
  readonly popularPage = signal(1);
  readonly popularTotalPages = signal(1);
  readonly popularLoadMoreLoading = signal(false);
  readonly popularLoadMoreError = signal<string | null>(null);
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
  readonly currentProfile = toSignal(this.authService.observeAuthState(), { initialValue: null });
  readonly logoutLoading = signal(false);
  readonly logoutError = signal<string | null>(null);
  readonly sessionError = this.authService.sessionError;

  ngOnInit(): void {
    // Houni njibou les sections w nestannaw chwaya ba3d kol taghyir fel recherche.
    this.catalogFilters
      .pipe(
        debounceTime(400),
        distinctUntilChanged(
          (previous, current) => previous.query === current.query && previous.genreId === current.genreId,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((filters) => this.loadCatalogPage(filters, 1, false));

    this.loadTrendingMovies();
    this.loadGenres();
    this.loadPopularMovies();
    this.loadTopRatedMovies();
  }

  // Houni nsakrou session mta3 utilisateur w nwarriw erreur ken sar mochkel.
  async logout(): Promise<void> {
    this.logoutLoading.set(true);
    this.logoutError.set(null);

    try {
      await this.authService.logout();
    } catch (error: unknown) {
      this.logoutError.set(error instanceof Error ? error.message : 'La déconnexion a échoué. Réessayez.');
    } finally {
      this.logoutLoading.set(false);
    }
  }

  // Houni njibou les tendances w n7ottou awal film fel bannière.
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

  // Houni njibou page jdida w nzidouha bla ma n3awdou nafs el film.
  loadPopularMovies(page = 1, append = false): void {
    if ((!append && this.popularLoading()) || (append && this.popularLoadMoreLoading())) {
      return;
    }
    if (append && page > this.popularTotalPages()) {
      return;
    }

    if (append) {
      this.popularLoadMoreLoading.set(true);
      this.popularLoadMoreError.set(null);
    } else {
      this.popularLoading.set(true);
      this.popularError.set(null);
    }

    const request = this.tmdbService
      .getPopularMovies(page)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (append) {
            this.popularLoadMoreLoading.set(false);
          } else {
            this.popularLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (!Array.isArray(response.results)) {
            const message = 'TMDB a renvoyé une réponse de films invalide.';
            if (append) {
              this.popularLoadMoreError.set(message);
            } else {
              this.popularError.set(message);
            }
            return;
          }

          this.popularMovies.update((movies) =>
            append ? this.mergeMovies(movies, response.results) : this.mergeMovies([], response.results),
          );
          this.popularPage.set(response.page);
          this.popularTotalPages.set(response.total_pages);
        },
        error: (error: unknown) => {
          const message = this.getRequestErrorMessage(error, 'Impossible de charger les films populaires.');
          if (append) {
            this.popularLoadMoreError.set(message);
          } else {
            this.popularMovies.set([]);
            this.popularError.set(message);
          }
        },
      });
  }

  // Houni nzidou page jdida mel films populaires.
  loadMorePopularMovies(): void {
    this.loadPopularMovies(this.popularPage() + 1, true);
  }

  loadGenres(): void {
    // Houni njibou les genres bech n3amrou el filtres w nthabtou men réponse TMDB.
    if (this.genresLoading()) {
      return;
    }

    this.genresLoading.set(true);
    this.genresError.set(null);
    this.tmdbService
      .getMovieGenres()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.genresLoading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!Array.isArray(response.genres)) {
            this.genres.set([]);
            this.genresError.set('TMDB a renvoyé une liste de genres invalide.');
            return;
          }

          this.genres.set(response.genres);
        },
        error: (error: unknown) => {
          this.genres.set([]);
          this.genresError.set(this.getRequestErrorMessage(error, 'Impossible de charger les genres de films.'));
        },
      });
  }

  selectGenre(genreId: number | null): void {
    if (genreId === this.selectedGenreId()) {
      return;
    }

    this.selectedGenreId.set(genreId);
    this.scheduleCatalogLoad({
      query: this.searchQuery().trim(),
      genreId,
    });
  }

  // Houni nchargiw aflem eli 3andhom a7sen evaluation.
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

  // Houni na9raw el texte w nlawjou bih m3a el filtres elli mawjoudin.
  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.updateSearchQuery(input.value);
  }

  clearSearch(input: HTMLInputElement): void {
    input.value = '';
    this.searchQuery.set('');
    this.selectedGenreId.set(null);
    this.scheduleCatalogLoad({ query: '', genreId: null });
    input.focus();
  }

  private updateSearchQuery(value: string): void {
    this.searchQuery.set(value);
    this.scheduleCatalogLoad({
      query: value.trim(),
      genreId: this.selectedGenreId(),
    });
  }

  private scheduleCatalogLoad(filters: CatalogFilters): void {
    // Houni nwa9fou les requêtes l9dom w nfas5ou les résultats 9bal filtre jdid.
    if (filters.query === this.activeFilters.query && filters.genreId === this.activeFilters.genreId) {
      return;
    }

    this.activeFilters = filters;
    this.searchRequest?.unsubscribe();
    this.loadMoreRequest?.unsubscribe();
    this.searchRequest = null;
    this.loadMoreRequest = null;
    this.searchResults.set([]);
    this.searchPage.set(0);
    this.searchTotalPages.set(0);
    this.searchError.set(null);
    this.loadMoreError.set(null);
    this.loadMoreLoading.set(false);
    const hasFilters = Boolean(filters.query) || filters.genreId !== null;
    this.searchLoading.set(hasFilters);
    if (hasFilters) {
      this.catalogFilters.next(filters);
    }
  }

  // Houni n3awdou nafs recherche ken l'utilisateur talabha marra okhra.
  retrySearch(): void {
    if (this.activeFilters.query || this.activeFilters.genreId !== null) {
      this.loadCatalogPage(this.activeFilters, 1, false);
    }
  }

  // Houni nzidou page lel recherche wala filtre genre ken mazelt fama résultats.
  loadMoreMovies(): void {
    const page = this.searchPage() + 1;

    if (
      (!this.activeFilters.query && this.activeFilters.genreId === null) ||
      this.loadMoreLoading() ||
      page > this.searchTotalPages()
    ) {
      return;
    }

    this.loadCatalogPage(this.activeFilters, page, true);
  }

  // Houni n5ayrou endpoint selon recherche wala genre w n7addthou résultats.
  private loadCatalogPage(filters: CatalogFilters, page: number, append: boolean): void {
    // Houni n5ayrou recherche wala genre w njibou page jdida bla résultats 9dom.
    if (!filters.query && filters.genreId === null) {
      this.searchLoading.set(false);
      return;
    }

    if (append) {
      this.loadMoreLoading.set(true);
      this.loadMoreError.set(null);
    } else {
      this.searchLoading.set(true);
      this.searchError.set(null);
    }

    let request: Observable<MovieListResponse>;
    if (filters.query) {
      request = this.tmdbService.searchMovies(filters.query, page);
    } else if (filters.genreId !== null) {
      request = this.tmdbService.discoverMoviesByGenre(filters.genreId, page);
    } else {
      return;
    }

    const subscription = request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (append) {
            this.loadMoreLoading.set(false);
          } else if (filters.query === this.activeFilters.query && filters.genreId === this.activeFilters.genreId) {
            this.searchLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (filters.query !== this.activeFilters.query || filters.genreId !== this.activeFilters.genreId) {
            return;
          }

          if (!Array.isArray(response.results)) {
            const message = 'TMDB a renvoyé une réponse de films invalide.';
            if (append) {
              this.loadMoreError.set(message);
            } else {
              this.searchError.set(message);
            }
            return;
          }

          let results = response.results;
          if (filters.genreId !== null) {
            const genreId = filters.genreId;
            results = response.results.filter(
              (movie) => Array.isArray(movie.genre_ids) && movie.genre_ids.includes(genreId),
            );
          }
          this.searchResults.update((movies) =>
            append ? this.mergeMovies(movies, results) : this.mergeMovies([], results),
          );
          this.searchPage.set(response.page);
          this.searchTotalPages.set(response.total_pages);
        },
        error: (error: unknown) => {
          const message = this.getRequestErrorMessage(error, 'Impossible de charger les films demandés.');
          if (append) {
            this.loadMoreError.set(message);
          } else {
            this.searchError.set(message);
          }
        },
      });

    if (append) {
      this.loadMoreRequest = subscription;
    } else {
      this.searchRequest = subscription;
    }
  }

  private mergeMovies(current: Movie[], incoming: Movie[]): Movie[] {
    // Houni n5alliw ken copie wa7da men kol film ki nzidou page.
    return [...new Map([...current, ...incoming].map((movie) => [movie.id, movie])).values()];
  }

  private getRequestErrorMessage(error: unknown, fallback: string): string {
    // Houni nfassrou erreur TMDB wala mochkel connexion b kelma wadha.
    if (error instanceof HttpErrorResponse) {
      if (error.status === 429) {
        return 'TMDB limite temporairement les requêtes. Réessayez dans quelques instants.';
      }
      if (error.status === 0) {
        return 'Impossible de joindre TMDB. Vérifiez votre connexion puis réessayez.';
      }
    }

    return fallback;
  }

  private loadMovieSection(
    request: () => Observable<MovieListResponse>,
    movies: WritableSignal<Movie[]>,
    loading: WritableSignal<boolean>,
    error: WritableSignal<string | null>,
    sectionName: string,
    onSuccess?: (results: Movie[]) => void,
  ): void {
    // Houni nesta3mlou nafs méthode lel chargement w les erreurs mta3 les sections.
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
          if (!Array.isArray(response.results)) {
            movies.set([]);
            error.set('TMDB a renvoyé une réponse de films invalide.');
            return;
          }

          movies.set(response.results);
          onSuccess?.(response.results);
        },
        error: (requestError: unknown) => {
          movies.set([]);
          error.set(
            this.getRequestErrorMessage(
              requestError,
              `Impossible de charger ${sectionName}. Vérifiez la connexion puis réessayez.`,
            ),
          );
        },
      });
  }
}
