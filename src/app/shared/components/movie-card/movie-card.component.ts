import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Component, Input, inject } from '@angular/core';

import type { MovieCardData } from '../../../models/movie.model';
import { TmdbService } from '../../../services/tmdb.service';

// Houni nwarriw affiche w ma3loumet sghar mta3 film fel catalogue.
@Component({
  selector: 'app-movie-card',
  templateUrl: './movie-card.component.html',
  styleUrls: ['./movie-card.component.scss'],
  imports: [DecimalPipe, RouterLink],
})
export class MovieCardComponent {
  @Input({ required: true }) movie!: MovieCardData;

  posterFailed = false;

  private readonly tmdbService = inject(TmdbService);

  get posterUrl(): string | null {
    return this.movie.poster_path ? this.tmdbService.imageUrl(this.movie.poster_path, 'w342') : null;
  }

  get releaseYear(): string {
    return this.movie.release_date ? this.movie.release_date.slice(0, 4) : '—';
  }

  // Houni nwarriw taswira badila ki el affiche ma tet7amelch.
  onPosterError(): void {
    this.posterFailed = true;
  }
}
