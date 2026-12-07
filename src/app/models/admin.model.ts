// Houni n7addou chnowa l'admin ynajjem ychouf fel dashboard w gestion.
export interface AdminDashboardStats {
  totalUsers: number;
  totalMovies: number;
  activeUsers: number;
}

export interface AdminMovie {
  movieId: number;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  voteAverage: number;
}

export interface AdminUserSummary {
  uid: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'user' | 'admin';
  isActive: boolean;
}
