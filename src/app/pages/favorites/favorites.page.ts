import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { FavoriteMovie } from '../../models/favorite-movie.model';
import type { MovieCardData } from '../../models/movie.model';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card.component';
import { FavoriteService } from '../../services/favorite.service';

@Component({
  selector: 'app-favorites',
  templateUrl: './favorites.page.html',
  styleUrls: ['./favorites.page.scss'],
  imports: [IonContent, IonHeader, IonToolbar, MovieCardComponent, RouterLink],
})
export class FavoritesPage implements OnInit {
  private readonly favoriteService = inject(FavoriteService);
  private readonly destroyRef = inject(DestroyRef);

  readonly favorites = signal<FavoriteMovie[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly removeError = signal<string | null>(null);
  readonly removingIds = signal<Set<number>>(new Set());

  ngOnInit(): void {
    this.favoriteService
      .observeFavorites()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (favorites) => {
          this.favorites.set(favorites);
          this.loading.set(false);
          this.errorMessage.set(null);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de charger vos favoris.');
        },
      });
  }

  toMovieCard(movie: FavoriteMovie): MovieCardData {
    return {
      id: movie.movieId,
      title: movie.title,
      poster_path: movie.posterPath,
      release_date: movie.releaseDate,
      vote_average: movie.voteAverage,
    };
  }

  async removeFavorite(movieId: number): Promise<void> {
    this.removeError.set(null);
    this.removingIds.update((ids) => new Set(ids).add(movieId));
    try {
      await this.favoriteService.removeFavorite(movieId);
    } catch (error: unknown) {
      this.removeError.set(error instanceof Error ? error.message : 'Impossible de retirer ce film des favoris.');
    } finally {
      this.removingIds.update((ids) => {
        const next = new Set(ids);
        next.delete(movieId);
        return next;
      });
    }
  }
}
