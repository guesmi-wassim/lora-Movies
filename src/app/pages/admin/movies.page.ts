import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { AdminMovie } from '../../models/admin.model';
import { AdminService } from '../../services/admin.service';
import { TmdbService } from '../../services/tmdb.service';

@Component({
  selector: 'app-admin-movies',
  templateUrl: './movies.page.html',
  styleUrls: ['./admin-shared.scss'],
  imports: [IonContent, IonHeader, IonToolbar, ReactiveFormsModule, RouterLink],
})
export class AdminMoviesPage implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly tmdbService = inject(TmdbService);

  readonly form = this.formBuilder.nonNullable.group({
    movieId: [0, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
  });
  readonly movies = signal<AdminMovie[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly deletingMovieId = signal<number | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  // Houni nchargiw films mawjoudin fi catalogue mta3 l'admin.
  ngOnInit(): void {
    void this.loadMovies();
  }

  async loadMovies(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      this.movies.set(await this.adminService.getMovies());
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de charger les films.');
    } finally {
      this.loading.set(false);
    }
  }

  // Houni nvalidiw id TMDB w nzidou film lel catalogue.
  async addMovie(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    try {
      await this.adminService.addMovie(this.form.controls.movieId.value);
      this.form.reset({ movieId: 0 });
      this.successMessage.set('Le film a été ajouté au catalogue.');
      await this.loadMovies();
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : "Impossible d'ajouter le film.");
    } finally {
      this.saving.set(false);
    }
  }

  // Houni nfaskhou film mel catalogue ba3d confirmation mta3 l'admin.
  async deleteMovie(movie: AdminMovie): Promise<void> {
    if (!window.confirm(`Supprimer « ${movie.title} » du catalogue ?`)) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.deletingMovieId.set(movie.movieId);
    try {
      await this.adminService.deleteMovie(movie.movieId);
      this.movies.update((items) => items.filter((item) => item.movieId !== movie.movieId));
      this.successMessage.set('Le film a été supprimé du catalogue.');
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de supprimer le film.');
    } finally {
      this.deletingMovieId.set(null);
    }
  }

  getPosterUrl(path: string | null): string | null {
    return path ? this.tmdbService.imageUrl(path, 'w185') : null;
  }
}
