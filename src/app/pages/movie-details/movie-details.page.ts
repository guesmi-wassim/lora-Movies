import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';
import { finalize } from 'rxjs';
import type { Subscription } from 'rxjs';

import type { CastMember, MovieCredits, MovieDetails, MovieListResponse } from '../../models/movie.model';
import type { UserProfile } from '../../models/user-profile.model';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card.component';
import { AuthService } from '../../services/auth.service';
import { FavoriteService } from '../../services/favorite.service';
import { TmdbService } from '../../services/tmdb.service';

// Houni njibou tafasil el film, el casting w les films elli ychabhou.
@Component({
  selector: 'app-movie-details',
  templateUrl: './movie-details.page.html',
  styleUrls: ['./movie-details.page.scss'],
  imports: [CurrencyPipe, DatePipe, DecimalPipe, IonContent, IonHeader, IonToolbar, MovieCardComponent, RouterLink],
})
export class MovieDetailsPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly tmdbService = inject(TmdbService);

  private detailsRequest: Subscription | null = null;
  private creditsRequest: Subscription | null = null;
  private similarRequest: Subscription | null = null;
  private currentMovieId: number | null = null;

  readonly movie = signal<MovieDetails | null>(null);
  readonly cast = signal<CastMember[]>([]);
  readonly director = signal<string | null>(null);
  readonly similarMovies = signal<MovieListResponse['results']>([]);
  readonly detailsLoading = signal(true);
  readonly creditsLoading = signal(false);
  readonly similarLoading = signal(false);
  readonly detailsError = signal<string | null>(null);
  readonly creditsError = signal<string | null>(null);
  readonly similarError = signal<string | null>(null);
  readonly invalidMovieId = signal(false);
  readonly backdropFailed = signal(false);
  readonly posterFailed = signal(false);
  readonly failedCastProfiles = signal<Set<number>>(new Set());
  readonly currentProfile = signal<UserProfile | null>(null);
  readonly favoriteLoading = signal(false);
  readonly favoriteSaving = signal(false);
  readonly isFavorite = signal(false);
  readonly favoriteError = signal<string | null>(null);
  readonly favoriteMessage = signal<string | null>(null);
  private favoriteStatusRequest = 0;

  ngOnInit(): void {
    this.authService
      .observeAuthState()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((profile) => {
        this.currentProfile.set(profile);
        const movie = this.movie();
        if (profile && movie) {
          void this.loadFavoriteStatus(movie.id);
        } else {
          this.favoriteStatusRequest++;
          this.favoriteLoading.set(false);
          this.isFavorite.set(false);
          this.favoriteError.set(null);
        }
      });

    // Houni netba3ou id mta3 el film w njibou les 3 naw3 mta3 les données.
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const movieId = Number(params.get('id'));
      this.resetPage();

      if (!Number.isSafeInteger(movieId) || movieId <= 0) {
        this.invalidMovieId.set(true);
        this.detailsLoading.set(false);
        this.detailsError.set('Identifiant de film invalide.');
        return;
      }

      this.currentMovieId = movieId;
      this.loadMovie();
      this.loadCredits();
      this.loadSimilarMovies();
    });
  }

  retryDetails(): void {
    this.loadMovie();
  }

  retryCredits(): void {
    this.loadCredits();
  }

  retrySimilarMovies(): void {
    this.loadSimilarMovies();
  }

  // Houni nzidou wala nfaskhou film men favoris mta3 compte connecté.
  async toggleFavorite(): Promise<void> {
    const movie = this.movie();
    if (!this.currentProfile() || !movie || this.favoriteSaving()) {
      return;
    }

    this.favoriteError.set(null);
    this.favoriteMessage.set(null);
    this.favoriteSaving.set(true);
    try {
      if (this.isFavorite()) {
        await this.favoriteService.removeFavorite(movie.id);
        this.isFavorite.set(false);
        this.favoriteMessage.set('Le film a été retiré de vos favoris.');
      } else {
        const added = await this.favoriteService.addFavorite(movie);
        this.isFavorite.set(true);
        this.favoriteMessage.set(
          added ? 'Le film a été ajouté à vos favoris.' : 'Ce film figure déjà dans vos favoris.',
        );
      }
    } catch (error: unknown) {
      this.favoriteError.set(error instanceof Error ? error.message : 'Impossible de modifier vos favoris.');
    } finally {
      this.favoriteSaving.set(false);
    }
  }

  getBackdropUrl(path: string): string {
    return this.tmdbService.imageUrl(path, 'w1280');
  }

  getPosterUrl(path: string): string {
    return this.tmdbService.imageUrl(path, 'w500');
  }

  getProfileUrl(path: string): string {
    return this.tmdbService.imageUrl(path, 'w185');
  }

  onCastProfileError(memberId: number): void {
    this.failedCastProfiles.update((failed) => new Set(failed).add(memberId));
  }

  getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 404) {
        return 'Ce film est introuvable sur TMDB.';
      }
      if (error.status === 429) {
        return 'TMDB limite temporairement les requêtes. Réessayez dans quelques instants.';
      }
    }

    return fallback;
  }

  // Houni nloadiw tafasil el film w nwarriw erreur wadha ken el request yfachel.
  private loadMovie(): void {
    if (this.currentMovieId === null) {
      return;
    }

    this.detailsRequest?.unsubscribe();
    this.detailsLoading.set(true);
    this.detailsError.set(null);

    this.detailsRequest = this.tmdbService
      .getMovieDetails(this.currentMovieId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.detailsLoading.set(false)),
      )
      .subscribe({
        next: (movie) => {
          if (
            !movie ||
            typeof movie.title !== 'string' ||
            !Array.isArray(movie.genres) ||
            !Array.isArray(movie.production_companies)
          ) {
            this.movie.set(null);
            this.detailsError.set('TMDB a renvoyé des informations de film invalides.');
            return;
          }

          this.movie.set(movie);
          if (this.currentProfile()) {
            void this.loadFavoriteStatus(movie.id);
          }
        },
        error: (error: unknown) => {
          this.movie.set(null);
          this.detailsError.set(
            this.getErrorMessage(error, 'Impossible de charger ce film. Vérifiez la connexion puis réessayez.'),
          );
        },
      });
  }

  // Houni nthabtou ken film deja mawjoud fi favoris 9bal ma nwarriw bouton.
  private async loadFavoriteStatus(movieId: number): Promise<void> {
    const requestId = ++this.favoriteStatusRequest;
    this.favoriteLoading.set(true);
    this.favoriteError.set(null);
    try {
      const isFavorite = await this.favoriteService.isFavorite(movieId);
      if (requestId === this.favoriteStatusRequest && this.currentMovieId === movieId) {
        this.isFavorite.set(isFavorite);
      }
    } catch (error: unknown) {
      if (requestId === this.favoriteStatusRequest && this.currentMovieId === movieId) {
        this.favoriteError.set(error instanceof Error ? error.message : 'Impossible de vérifier ce favori.');
      }
    } finally {
      if (requestId === this.favoriteStatusRequest) {
        this.favoriteLoading.set(false);
      }
    }
  }

  // Houni njibou casting w equipe technique men TMDB.
  private loadCredits(): void {
    // Houni n7addou 3dad el acteurs w nal9aw el réalisateur fel équipe.
    if (this.currentMovieId === null) {
      return;
    }

    this.creditsRequest?.unsubscribe();
    this.creditsLoading.set(true);
    this.creditsError.set(null);

    this.creditsRequest = this.tmdbService
      .getMovieCredits(this.currentMovieId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.creditsLoading.set(false)),
      )
      .subscribe({
        next: (credits: MovieCredits) => {
          this.cast.set(Array.isArray(credits.cast) ? credits.cast.slice(0, 12) : []);
          this.director.set(
            Array.isArray(credits.crew)
              ? (credits.crew.find((member) => member.job === 'Director')?.name ?? null)
              : null,
          );
        },
        error: (error: unknown) => {
          this.cast.set([]);
          this.director.set(null);
          this.creditsError.set(this.getErrorMessage(error, 'Impossible de charger le casting.'));
        },
      });
  }

  // Houni njibou films okhrin elli ychabhou lel film ma7loul.
  private loadSimilarMovies(): void {
    if (this.currentMovieId === null) {
      return;
    }

    this.similarRequest?.unsubscribe();
    this.similarLoading.set(true);
    this.similarError.set(null);

    this.similarRequest = this.tmdbService
      .getSimilarMovies(this.currentMovieId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.similarLoading.set(false)),
      )
      .subscribe({
        next: (response) => this.similarMovies.set(Array.isArray(response.results) ? response.results : []),
        error: (error: unknown) => {
          this.similarMovies.set([]);
          this.similarError.set(this.getErrorMessage(error, 'Impossible de charger les films similaires.'));
        },
      });
  }

  private resetPage(): void {
    // Houni nfas5ou les données l9dom bech ma yodhhorouch m3a id jdid.
    this.detailsRequest?.unsubscribe();
    this.creditsRequest?.unsubscribe();
    this.similarRequest?.unsubscribe();
    this.currentMovieId = null;
    this.favoriteStatusRequest++;
    this.movie.set(null);
    this.cast.set([]);
    this.director.set(null);
    this.similarMovies.set([]);
    this.detailsLoading.set(true);
    this.creditsLoading.set(false);
    this.similarLoading.set(false);
    this.detailsError.set(null);
    this.creditsError.set(null);
    this.similarError.set(null);
    this.invalidMovieId.set(false);
    this.backdropFailed.set(false);
    this.posterFailed.set(false);
    this.failedCastProfiles.set(new Set());
    this.favoriteLoading.set(false);
    this.favoriteSaving.set(false);
    this.isFavorite.set(false);
    this.favoriteError.set(null);
    this.favoriteMessage.set(null);
  }
}
