import type { Timestamp } from 'firebase/firestore';

import type { Movie } from './movie.model';

export type FavoriteMovieInput = Pick<
  Movie,
  'id' | 'title' | 'poster_path' | 'backdrop_path' | 'release_date' | 'vote_average'
>;

export interface FavoriteMovie {
  favoriteId?: string;
  movieId: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  voteAverage: number;
  addedAt?: Timestamp;
}
