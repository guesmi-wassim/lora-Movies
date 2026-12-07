import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { FavoriteMovie } from '../../models/favorite-movie.model';
import { FavoriteService } from '../../services/favorite.service';
import { TmdbService } from '../../services/tmdb.service';

@Component({
  selector: 'app-favorites',
  templateUrl: './favorites.page.html',
  styleUrls: ['./favorites.page.scss'],
  imports: [DatePipe, DecimalPipe, IonContent, IonHeader, IonToolbar, RouterLink],
})
export class FavoritesPage implements OnInit {
  private readonly favoriteService = inject(FavoriteService);
  private readonly tmdbService = inject(TmdbService);

  readonly favorites = signal<FavoriteMovie[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly removingId = signal<number | null>(null);

  // Houni njibou liste favoris ki page tet7al.
  ngOnInit(): void {
    void this.loadFavorites();
  }

  // Houni n7ammlou favoris men Firestore w nwarriw erreur ken fama mochkel.
  async loadFavorites(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.favorites.set(await this.favoriteService.getFavorites());
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Impossible de charger vos favoris.');
    } finally {
      this.loading.set(false);
    }
  }

  // Houni nfaskhou film men liste ba3d ma Firestore y9bal el suppression.
  async removeFavorite(movieId: number): Promise<void> {
    this.removingId.set(movieId);
    this.error.set(null);
    try {
      await this.favoriteService.removeFavorite(movieId);
      this.favorites.update((favorites) => favorites.filter((favorite) => favorite.movieId !== movieId));
    } catch (error: unknown) {
      this.error.set(error instanceof Error ? error.message : 'Impossible de supprimer ce favori.');
    } finally {
      this.removingId.set(null);
    }
  }

  // Houni n7adhrou lien affiche men path mta3 TMDB.
  getPosterUrl(path: string): string {
    return this.tmdbService.imageUrl(path, 'w500');
  }
}
