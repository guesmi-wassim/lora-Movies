import { inject, Injectable, InjectionToken, isDevMode } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';

import type { FavoriteMovie, FavoriteMovieInput } from '../models/favorite-movie.model';
import { auth, db } from '../core/firebase';

export interface FavoriteGateway {
  getCurrentUserId(): string | null;
  list(uid: string): Promise<FavoriteMovie[]>;
  contains(uid: string, movieId: number): Promise<boolean>;
  add(uid: string, movie: FavoriteMovieInput): Promise<boolean>;
  remove(uid: string, movieId: number): Promise<void>;
}

export const FAVORITE_GATEWAY = new InjectionToken<FavoriteGateway>('FAVORITE_GATEWAY', {
  providedIn: 'root',
  factory: () => inject(FirebaseFavoriteGateway),
});

// Houni gateway yet3amel m3a collection favoris elli mta3 utilisateur wa7ed.
@Injectable({ providedIn: 'root' })
export class FirebaseFavoriteGateway implements FavoriteGateway {
  getCurrentUserId(): string | null {
    return auth.currentUser?.uid ?? null;
  }

  // Houni njibou favoris bel ordre mta3 wa9t zidethom.
  async list(uid: string): Promise<FavoriteMovie[]> {
    const favoritesQuery = query(collection(db, 'users', uid, 'favorites'), orderBy('addedAt', 'desc'));
    const snapshot = await getDocs(favoritesQuery);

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
        throw new FavoriteServiceError('Un favori enregistré contient des données invalides.');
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

  // Houni nethabtou ken document mta3 film mawjoud 9bal ma nzidouh.
  async contains(uid: string, movieId: number): Promise<boolean> {
    const favoriteDocument = await getDoc(doc(db, 'users', uid, 'favorites', String(movieId)));
    return favoriteDocument.exists();
  }

  // Houni n7afdh data film b id TMDB w transaction tman3 doublon.
  async add(uid: string, movie: FavoriteMovieInput): Promise<boolean> {
    const favoriteReference = doc(db, 'users', uid, 'favorites', String(movie.id));
    return runTransaction(db, async (transaction) => {
      const existingFavorite = await transaction.get(favoriteReference);
      if (existingFavorite.exists()) {
        return false;
      }

      transaction.set(favoriteReference, {
        movieId: movie.id,
        title: movie.title.trim(),
        posterPath: movie.poster_path,
        backdropPath: movie.backdrop_path,
        releaseDate: movie.release_date,
        voteAverage: movie.vote_average,
        addedAt: serverTimestamp(),
      });
      return true;
    });
  }

  // Houni nfaskhou favori mta3 film men collection mta3 utilisateur.
  async remove(uid: string, movieId: number): Promise<void> {
    await deleteDoc(doc(db, 'users', uid, 'favorites', String(movieId)));
  }
}

export class FavoriteServiceError extends Error {}

// Houni nvalidiw demandes favoris w nwaslou erreurs Firebase b messages wadha.
@Injectable({ providedIn: 'root' })
export class FavoriteService {
  private readonly gateway = inject(FAVORITE_GATEWAY);

  // Houni njibou liste favoris mta3 compte connecté.
  async getFavorites(): Promise<FavoriteMovie[]> {
    const uid = this.requireUserId();
    try {
      return await this.gateway.list(uid);
    } catch (error: unknown) {
      this.logFirebaseError('Read favorites', error);
      throw this.toServiceError(error, 'Impossible de charger vos favoris.');
    }
  }

  // Houni n3arfou ken film deja mawjoud fi favoris mta3 utilisateur.
  async isFavorite(movieId: number): Promise<boolean> {
    const uid = this.requireUserId();
    this.validateMovieId(movieId);
    try {
      return await this.gateway.contains(uid, movieId);
    } catch (error: unknown) {
      this.logFirebaseError('Check favorite', error);
      throw this.toServiceError(error, 'Impossible de vérifier ce favori.');
    }
  }

  // Houni nvalidiw data 9bal ma n7awlou nzidou film lel favoris.
  async addFavorite(movie: FavoriteMovieInput): Promise<boolean> {
    const uid = this.requireUserId();
    this.validateMovie(movie);
    try {
      return await this.gateway.add(uid, movie);
    } catch (error: unknown) {
      this.logFirebaseError('Create favorite', error);
      throw this.toServiceError(error, "Impossible d'ajouter ce film aux favoris.");
    }
  }

  // Houni nfaskhou film men favoris mta3 compte connecté.
  async removeFavorite(movieId: number): Promise<void> {
    const uid = this.requireUserId();
    this.validateMovieId(movieId);
    try {
      await this.gateway.remove(uid, movieId);
    } catch (error: unknown) {
      this.logFirebaseError('Delete favorite', error);
      throw this.toServiceError(error, 'Impossible de supprimer ce favori.');
    }
  }

  private requireUserId(): string {
    const uid = this.gateway.getCurrentUserId();
    if (!uid) {
      throw new FavoriteServiceError('Connectez-vous pour gérer vos favoris.');
    }
    return uid;
  }

  private validateMovie(movie: FavoriteMovieInput): void {
    this.validateMovieId(movie.id);
    if (
      !movie.title.trim() ||
      movie.title.trim().length > 200 ||
      (movie.poster_path !== null && typeof movie.poster_path !== 'string') ||
      (movie.backdrop_path !== null && typeof movie.backdrop_path !== 'string') ||
      typeof movie.release_date !== 'string' ||
      !Number.isFinite(movie.vote_average) ||
      movie.vote_average < 0 ||
      movie.vote_average > 10
    ) {
      throw new FavoriteServiceError('Les informations de ce film ne peuvent pas être enregistrées.');
    }
  }

  private validateMovieId(movieId: number): void {
    if (!Number.isSafeInteger(movieId) || movieId <= 0) {
      throw new FavoriteServiceError('Identifiant de film invalide.');
    }
  }

  private toServiceError(error: unknown, fallback: string): FavoriteServiceError {
    if (error instanceof FavoriteServiceError) {
      return error;
    }
    if (!(error instanceof FirebaseError)) {
      return new FavoriteServiceError(fallback);
    }

    const messages: Record<string, string> = {
      'permission-denied': 'Accès aux favoris refusé. Vérifiez votre connexion et les règles Firestore.',
      unavailable: 'Firestore est temporairement indisponible. Réessayez plus tard.',
    };

    return new FavoriteServiceError(messages[error.code] ?? fallback);
  }

  private logFirebaseError(operation: string, error: unknown): void {
    if (isDevMode() && error instanceof FirebaseError) {
      console.error(`[FavoriteService] ${operation} failed`, {
        code: error.code,
        message: error.message,
      });
    }
  }
}
