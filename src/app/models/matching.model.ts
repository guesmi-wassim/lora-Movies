export interface MatchingPublicProfile {
  uid: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  matchingEnabled: boolean;
}

export interface MovieTasteProfile {
  movieIds: number[];
  genreIds: number[];
  actorIds: number[];
  releaseYears: number[];
  genreNames: Record<number, string>;
  actorNames: Record<number, string>;
}

export interface MatchingCandidate {
  profile: MatchingPublicProfile;
  taste: MovieTasteProfile;
}

export interface MatchingResult {
  uid: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  score: number;
  sharedMovieCount: number;
  sharedGenres: string[];
  sharedActors: string[];
}

export interface MatchingResponse {
  matches: MatchingResult[];
  matchingEnabled: boolean;
  profileIncomplete: boolean;
  skippedProfiles: number;
}

export interface MovieTasteMetadata {
  movieId: number;
  genres: Array<{ id: number; name: string }>;
  actors: Array<{ id: number; name: string }>;
  releaseYear: number;
}
