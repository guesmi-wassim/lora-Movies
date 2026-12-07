// Houni nwasfou film ma7fouth fel favoris w format elli yji men TMDB.
export interface FavoriteMovie {
  favoriteId: string;
  movieId: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  voteAverage: number;
}

export interface FavoriteMovieInput {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
}
