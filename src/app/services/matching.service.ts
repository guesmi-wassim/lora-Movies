import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, InjectionToken, isDevMode } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
} from 'firebase/firestore';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { firstValueFrom } from 'rxjs';

import type { FavoriteMovie } from '../models/favorite-movie.model';
import type {
  MatchingCandidate,
  MatchingPublicProfile,
  MatchingResponse,
  MovieTasteMetadata,
  MovieTasteProfile,
} from '../models/matching.model';
import { auth, db } from '../core/firebase';
import { AuthService } from './auth.service';
import { FavoriteService } from './favorite.service';
import { findMatchingProfiles } from './matching-score';
import { TmdbService } from './tmdb.service';

export interface MatchingGateway {
  getCurrentUserId(): string | null;
  listMatchingProfiles(): Promise<MatchingPublicProfile[]>;
  listFavorites(uid: string): Promise<FavoriteMovie[]>;
  savePublicProfile(profile: MatchingPublicProfile): Promise<void>;
  deletePublicProfile(uid: string): Promise<void>;
}

export const MATCHING_GATEWAY = new InjectionToken<MatchingGateway>('MATCHING_GATEWAY', {
  providedIn: 'root',
  factory: () => inject(FirebaseMatchingGateway),
});

export class MatchingServiceError extends Error {}

@Injectable({ providedIn: 'root' })
export class FirebaseMatchingGateway implements MatchingGateway {
  getCurrentUserId(): string | null {
    return auth.currentUser?.uid ?? null;
  }

  // Houni njibou ken profils elli 5tarou yodh'hrou fel matching.
  async listMatchingProfiles(): Promise<MatchingPublicProfile[]> {
    const profilesCollection = collection(db, 'matchingProfiles');
    const profiles: MatchingPublicProfile[] = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | undefined;

    while (true) {
      const profilesQuery = query(
        profilesCollection,
        where('matchingEnabled', '==', true),
        orderBy(documentId()),
        limit(8),
        ...(cursor ? [startAfter(cursor)] : []),
      );
      const snapshot = await getDocs(profilesQuery);

      profiles.push(
        ...snapshot.docs.map((profileDocument) => {
          const data = profileDocument.data();
          const profile = {
            uid: data['uid'],
            firstName: data['firstName'],
            lastName: data['lastName'],
            photoUrl: data['photoUrl'],
            matchingEnabled: data['matchingEnabled'],
          };

          if (
            profile.uid !== profileDocument.id ||
            typeof profile.firstName !== 'string' ||
            typeof profile.lastName !== 'string' ||
            (profile.photoUrl !== null && typeof profile.photoUrl !== 'string') ||
            profile.matchingEnabled !== true
          ) {
            throw new MatchingServiceError('Un profil public de matching contient des données invalides.');
          }

          return profile;
        }),
      );
      if (snapshot.docs.length < 8) {
        return profiles;
      }
      cursor = snapshot.docs[snapshot.docs.length - 1];
    }
  }

  // Houni n9raw favoris profil opt-in; Firestore rules ta3ti el idhn ken lel profils actifs.
  async listFavorites(uid: string): Promise<FavoriteMovie[]> {
    const snapshot = await getDocs(collection(db, 'users', uid, 'favorites'));

    return snapshot.docs.map((favoriteDocument) => {
      const data = favoriteDocument.data();
      const movieId = data['movieId'];
      const title = data['title'];
      const posterPath = data['posterPath'];
      const backdropPath = data['backdropPath'];
      const releaseDate = data['releaseDate'];
      const voteAverage = data['voteAverage'];

      if (
        !Number.isSafeInteger(movieId) ||
        String(movieId) !== favoriteDocument.id ||
        typeof title !== 'string' ||
        (posterPath !== null && typeof posterPath !== 'string') ||
        (backdropPath !== null && typeof backdropPath !== 'string') ||
        typeof releaseDate !== 'string' ||
        typeof voteAverage !== 'number'
      ) {
        throw new MatchingServiceError('Un favori partagé contient des données invalides.');
      }

      return {
        favoriteId: favoriteDocument.id,
        movieId,
        title,
        posterPath,
        backdropPath,
        releaseDate,
        voteAverage,
      };
    });
  }

  async savePublicProfile(profile: MatchingPublicProfile): Promise<void> {
    await setDoc(doc(db, 'matchingProfiles', profile.uid), {
      ...profile,
      updatedAt: serverTimestamp(),
    });
  }

  async deletePublicProfile(uid: string): Promise<void> {
    await deleteDoc(doc(db, 'matchingProfiles', uid));
  }
}

@Injectable({ providedIn: 'root' })
export class MatchingService {
  private readonly gateway = inject(MATCHING_GATEWAY);
  private readonly authService = inject(AuthService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly tmdbService = inject(TmdbService);
  private readonly movieMetadataCache = new Map<number, Promise<MovieTasteMetadata>>();

  // Houni n7asbou matches men favoris w ma n7ottouch score ken mawjoud data TMDB s7i7a.
  async getMatches(): Promise<MatchingResponse> {
    const uid = this.gateway.getCurrentUserId();
    if (!uid) {
      throw new MatchingServiceError('Connectez-vous pour découvrir les correspondances.');
    }

    try {
      const profile = await this.authService.getUserProfile(uid);
      if (!profile || !profile.isActive) {
        throw new MatchingServiceError('Votre profil actif est introuvable.');
      }

      const matchingEnabled = profile.matchingEnabled === true;
      await this.syncPublicProfile(uid, profile);
      const ownFavorites = await firstValueFrom(this.favoriteService.observeFavorites());
      if (ownFavorites.length === 0) {
        return { matches: [], matchingEnabled, profileIncomplete: true, skippedProfiles: 0 };
      }

      const profiles = (await this.gateway.listMatchingProfiles()).filter(
        (candidate) => candidate.uid !== uid && candidate.matchingEnabled,
      );
      const candidateFavorites = await Promise.all(
        profiles.map(async (candidate) => ({
          profile: candidate,
          favorites: await this.gateway.listFavorites(candidate.uid),
        })),
      );
      const skippedProfiles = candidateFavorites.filter(({ favorites }) => favorites.length === 0).length;
      const movieDates = new Map<number, string>();
      for (const favorite of [...ownFavorites, ...candidateFavorites.flatMap(({ favorites }) => favorites)]) {
        if (!movieDates.has(favorite.movieId)) {
          movieDates.set(favorite.movieId, favorite.releaseDate);
        }
      }

      const metadataResults = await Promise.all(
        [...movieDates].map(async ([movieId, releaseDate]) => {
          try {
            return { movieId, metadata: await this.getMovieMetadata(movieId, releaseDate), error: null };
          } catch (error: unknown) {
            this.logError(`Load TMDB movie ${movieId}`, error);
            return { movieId, metadata: null, error };
          }
        }),
      );
      const metadataById = new Map<number, MovieTasteMetadata>();
      const failedMovieIds = new Set<number>();
      for (const result of metadataResults) {
        if (result.metadata) {
          metadataById.set(result.movieId, result.metadata);
        } else {
          failedMovieIds.add(result.movieId);
        }
      }

      if (ownFavorites.some((favorite) => failedMovieIds.has(favorite.movieId))) {
        throw new MatchingServiceError('Impossible de vérifier les informations TMDB de vos favoris.');
      }

      const ownTaste = this.createTasteProfile(ownFavorites, metadataById);
      if (!ownTaste) {
        return { matches: [], matchingEnabled, profileIncomplete: true, skippedProfiles };
      }

      const candidates: MatchingCandidate[] = [];
      let incompleteProfiles = skippedProfiles;
      for (const candidate of candidateFavorites) {
        if (
          candidate.favorites.length === 0 ||
          candidate.favorites.some((favorite) => failedMovieIds.has(favorite.movieId))
        ) {
          if (candidate.favorites.length > 0) {
            incompleteProfiles += 1;
          }
          continue;
        }

        const taste = this.createTasteProfile(candidate.favorites, metadataById);
        if (!taste) {
          incompleteProfiles += 1;
          continue;
        }
        candidates.push({ profile: candidate.profile, taste });
      }

      return {
        matches: findMatchingProfiles(uid, ownTaste, candidates),
        matchingEnabled,
        profileIncomplete: false,
        skippedProfiles: incompleteProfiles,
      };
    } catch (error: unknown) {
      this.logError('Calculate movie matches', error);
      throw this.toServiceError(error);
    }
  }

  // Houni n7afdhoulou projection limiteda lel profil ken howa 5tar yodh'hor.
  async syncMyPublicProfile(): Promise<void> {
    const uid = this.gateway.getCurrentUserId();
    if (!uid) {
      throw new MatchingServiceError('Connectez-vous pour modifier vos paramètres de matching.');
    }

    try {
      const profile = await this.authService.getUserProfile(uid);
      if (!profile) {
        throw new MatchingServiceError('Votre profil est introuvable.');
      }

      await this.syncPublicProfile(uid, profile);
    } catch (error: unknown) {
      this.logError('Synchronize matching profile', error);
      throw this.toServiceError(error);
    }
  }

  async removeMyPublicProfile(): Promise<void> {
    const uid = this.gateway.getCurrentUserId();
    if (!uid) {
      throw new MatchingServiceError('Connectez-vous pour modifier vos paramètres de matching.');
    }

    try {
      await this.gateway.deletePublicProfile(uid);
    } catch (error: unknown) {
      this.logError('Remove matching profile', error);
      throw this.toServiceError(error);
    }
  }

  private async syncPublicProfile(
    uid: string,
    profile: {
      firstName: string;
      lastName: string;
      photoUrl?: string | null;
      isActive: boolean;
      matchingEnabled?: boolean;
    },
  ): Promise<void> {
    if (profile.isActive && profile.matchingEnabled === true) {
      await this.gateway.savePublicProfile({
        uid,
        firstName: profile.firstName,
        lastName: profile.lastName,
        photoUrl: profile.photoUrl ?? null,
        matchingEnabled: true,
      });
    } else {
      await this.gateway.deletePublicProfile(uid);
    }
  }

  private getMovieMetadata(movieId: number, fallbackReleaseDate: string): Promise<MovieTasteMetadata> {
    const cached = this.movieMetadataCache.get(movieId);
    if (cached) {
      return cached;
    }

    const request = this.loadMovieMetadata(movieId, fallbackReleaseDate).catch((error: unknown) => {
      this.movieMetadataCache.delete(movieId);
      throw error;
    });
    this.movieMetadataCache.set(movieId, request);
    return request;
  }

  private async loadMovieMetadata(movieId: number, fallbackReleaseDate: string): Promise<MovieTasteMetadata> {
    const [details, credits] = await Promise.all([
      firstValueFrom(this.tmdbService.getMovieDetails(movieId)),
      firstValueFrom(this.tmdbService.getMovieCredits(movieId)),
    ]);

    if (details.id !== movieId || !Array.isArray(details.genres) || !Array.isArray(credits.cast)) {
      throw new MatchingServiceError('TMDB a renvoyé des informations de film incomplètes.');
    }

    const releaseDate = /^\d{4}-\d{2}-\d{2}$/.test(details.release_date) ? details.release_date : fallbackReleaseDate;
    const releaseYear = Number(releaseDate.slice(0, 4));
    if (!Number.isInteger(releaseYear) || releaseYear < 1888 || releaseYear > new Date().getFullYear() + 2) {
      throw new MatchingServiceError('L’année de sortie du film est indisponible.');
    }

    const genres = details.genres.filter(
      (genre) =>
        genre != null &&
        Number.isSafeInteger(genre.id) &&
        genre.id > 0 &&
        typeof genre.name === 'string' &&
        genre.name.length > 0,
    );
    // Houni nesta3mlou awal 10 acteurs kif ma rathom TMDB bech n7addou data.
    const actors = credits.cast
      .slice(0, 10)
      .filter(
        (actor) =>
          actor != null &&
          Number.isSafeInteger(actor.id) &&
          actor.id > 0 &&
          typeof actor.name === 'string' &&
          actor.name.length > 0,
      );

    return { movieId, genres, actors, releaseYear };
  }

  private createTasteProfile(
    favorites: FavoriteMovie[],
    metadataById: Map<number, MovieTasteMetadata>,
  ): MovieTasteProfile | null {
    if (favorites.length === 0 || favorites.some((favorite) => !metadataById.has(favorite.movieId))) {
      return null;
    }

    const genres = new Map<number, string>();
    const actors = new Map<number, string>();
    const releaseYears: number[] = [];
    for (const favorite of favorites) {
      const metadata = metadataById.get(favorite.movieId);
      if (!metadata) {
        return null;
      }
      metadata.genres.forEach((genre) => genres.set(genre.id, genre.name));
      metadata.actors.forEach((actor) => actors.set(actor.id, actor.name));
      releaseYears.push(metadata.releaseYear);
    }

    return {
      movieIds: [...new Set(favorites.map((favorite) => favorite.movieId))],
      genreIds: [...genres.keys()],
      actorIds: [...actors.keys()],
      releaseYears: [...new Set(releaseYears)],
      genreNames: Object.fromEntries(genres),
      actorNames: Object.fromEntries(actors),
    };
  }

  private toServiceError(error: unknown): MatchingServiceError {
    if (error instanceof MatchingServiceError) {
      return error;
    }
    if (error instanceof FirebaseError) {
      if (error.code === 'permission-denied') {
        return new MatchingServiceError('Accès au matching refusé. Vérifiez les règles Firestore publiées.');
      }
      if (error.code === 'unavailable') {
        return new MatchingServiceError('Firestore est temporairement indisponible. Réessayez plus tard.');
      }
    }
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new MatchingServiceError('Connexion TMDB impossible. Vérifiez votre réseau puis réessayez.');
      }
      if (error.status === 429) {
        return new MatchingServiceError('TMDB limite temporairement les requêtes. Réessayez plus tard.');
      }
    }

    return new MatchingServiceError(
      'Impossible de calculer les correspondances. Vérifiez votre connexion puis réessayez.',
    );
  }

  private logError(operation: string, error: unknown): void {
    if (isDevMode() && error instanceof FirebaseError) {
      console.error(`[MatchingService] ${operation} failed`, { code: error.code, message: error.message });
    } else if (isDevMode() && error instanceof HttpErrorResponse) {
      console.error(`[MatchingService] ${operation} failed`, { status: error.status, message: error.message });
    }
  }
}
