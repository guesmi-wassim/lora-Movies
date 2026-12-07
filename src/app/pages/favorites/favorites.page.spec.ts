import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Timestamp } from 'firebase/firestore';
import { of } from 'rxjs';

import type { FavoriteMovie } from '../../models/favorite-movie.model';
import { FavoriteService } from '../../services/favorite.service';
import { TmdbService } from '../../services/tmdb.service';
import { FavoritesPage } from './favorites.page';

describe('FavoritesPage', () => {
  const movie: FavoriteMovie = {
    movieId: 42,
    title: 'The Example',
    posterPath: null,
    backdropPath: null,
    releaseDate: '2025-01-01',
    voteAverage: 8.4,
    addedAt: Timestamp.now(),
  };
  const removeFavorite = vi.fn().mockResolvedValue(undefined);

  beforeEach(async () => {
    removeFavorite.mockClear();
    await TestBed.configureTestingModule({
      imports: [FavoritesPage],
      providers: [
        provideRouter([]),
        {
          provide: FavoriteService,
          useValue: { observeFavorites: () => of([movie]), removeFavorite },
        },
        {
          provide: TmdbService,
          useValue: { imageUrl: (path: string) => path },
        },
      ],
    }).compileComponents();
  });

  it('renders favorites and removes the selected movie', async () => {
    const fixture = TestBed.createComponent(FavoritesPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('The Example');

    const removeButton = fixture.nativeElement.querySelector('.remove-button') as HTMLButtonElement;
    removeButton.click();
    await fixture.whenStable();

    expect(removeFavorite).toHaveBeenCalledWith(42);
  });
});
