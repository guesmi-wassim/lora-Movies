import { inject, Injectable, InjectionToken } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';
import { Observable, of, shareReplay, switchMap, throwError } from 'rxjs';

import { auth, db } from '../core/firebase';
import type { FavoriteMovie, FavoriteMovieInput } from '../models/favorite-movie.model';
import { AuthService } from './auth.service';

export interface FavoriteRecord {
  movieId: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  voteAverage: number;
}

export interface FavoriteGateway {
  getCurrentUserId(): string | null;
  observeFavorites(uid: string): Observable<FavoriteMovie[]>;
  createIfMissing(uid: string, favoriteId: string, favorite: FavoriteRecord): Promise<boolean>;
  delete(uid: string, favoriteId: string): Promise<void>;
}

export const FAVORITE_GATEWAY = new InjectionToken<FavoriteGateway>('FAVORITE_GATEWAY', {
  providedIn: 'root',
  factory: () => inject(FirebaseFavoriteGateway),
});

export class FavoriteServiceError extends Error {}

@Injectable({ providedIn: 'root' })
export class FirebaseFavoriteGateway implements FavoriteGateway {
  getCurrentUserId(): string | null {
    return auth.currentUser?.uid ?? null;
  }

  observeFavorites(uid: string): Observable<FavoriteMovie[]> {
    const favoritesQuery = query(collection(db, 'users', uid, 'favorites'), orderBy('addedAt', 'desc'));

    return new Observable<FavoriteMovie[]>((subscriber) => {
      const unsubscribe = onSnapshot(
        favoritesQuery,
        (snapshot) => {
          try {
            subscriber.next(snapshot.docs.map((favorite) => this.parseFavorite(favorite.id, favorite.data())));
          } catch (error: unknown) {
            subscriber.error(error);
          }
        },
        (error: Error) => subscriber.error(error),
      );

      return unsubscribe;
    });
  }

  async createIfMissing(uid: string, favoriteId: string, favorite: FavoriteRecord): Promise<boolean> {
    const favoriteRef = doc(db, 'users', uid, 'favorites', favoriteId);

    return runTransaction(db, async (transaction) => {
      const existing = await transaction.get(favoriteRef);
      if (existing.exists()) {
        return false;
      }

      transaction.set(favoriteRef, {
        ...favorite,
        addedAt: serverTimestamp(),
      });
      return true;
    });
  }

  async delete(uid: string, favoriteId: string): Promise<void> {
    await deleteDoc(doc(db, 'users', uid, 'favorites', favoriteId));
  }

  private parseFavorite(id: string, data: DocumentData): FavoriteMovie {
    const movieId = data['movieId'];
    const voteAverage = data['voteAverage'];
    const posterPath = data['posterPath'];
    const backdropPath = data['backdropPath'];

    if (
      !Number.isSafeInteger(movieId) ||
      movieId <= 0 ||
      String(movieId) !== id ||
      typeof data['title'] !== 'string' ||
      !data['title'].trim() ||
      !(posterPath === null || typeof posterPath === 'string') ||
      !(backdropPath === null || typeof backdropPath === 'string') ||
      typeof data['releaseDate'] !== 'string' ||
      typeof voteAverage !== 'number' ||
      !Number.isFinite(voteAverage) ||
      voteAverage < 0 ||
      voteAverage > 10 ||
      !(data['addedAt'] instanceof Timestamp)
    ) {
      throw new FavoriteServiceError('Un favori enregistré ne respecte pas le format attendu.');
    }

    return {
      movieId,
      title: data['title'],
      posterPath,
      backdropPath,
      releaseDate: data['releaseDate'],
      voteAverage,
      addedAt: data['addedAt'],
    };
  }
}

@Injectable({
  providedIn: 'root',
})
export class FavoriteService {
  private readonly authService = inject(AuthService);
  private readonly favoriteGateway = inject(FAVORITE_GATEWAY);

  observeFavorites(): Observable<FavoriteMovie[]> {
    return this.authService.observeAuthState().pipe(
      switchMap((profile) => {
        if (!profile) {
          const sessionError = this.authService.sessionError();
          if (sessionError) {
            return throwError(() => new FavoriteServiceError(sessionError));
          }
          return of([]);
        }

        return this.favoriteGateway.observeFavorites(profile.uid);
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
  }

  async addFavorite(movie: FavoriteMovieInput): Promise<boolean> {
    const uid = this.requireUserId();
    const favorite = this.createFavoriteRecord(movie);

    try {
      return await this.favoriteGateway.createIfMissing(uid, String(favorite.movieId), favorite);
    } catch (error: unknown) {
      throw new FavoriteServiceError(this.getErrorMessage(error, "Impossible d'ajouter ce film aux favoris."));
    }
  }

  async removeFavorite(movieId: number): Promise<void> {
    const uid = this.requireUserId();
    if (!Number.isSafeInteger(movieId) || movieId <= 0) {
      throw new FavoriteServiceError('Identifiant de film invalide.');
    }

    try {
      await this.favoriteGateway.delete(uid, String(movieId));
    } catch (error: unknown) {
      throw new FavoriteServiceError(this.getErrorMessage(error, 'Impossible de retirer ce film des favoris.'));
    }
  }

  private createFavoriteRecord(movie: FavoriteMovieInput): FavoriteRecord {
    if (
      !Number.isSafeInteger(movie.id) ||
      movie.id <= 0 ||
      typeof movie.title !== 'string' ||
      !movie.title.trim() ||
      !(movie.poster_path == null || typeof movie.poster_path === 'string') ||
      !(movie.backdrop_path == null || typeof movie.backdrop_path === 'string') ||
      typeof movie.release_date !== 'string' ||
      typeof movie.vote_average !== 'number' ||
      !Number.isFinite(movie.vote_average) ||
      movie.vote_average < 0 ||
      movie.vote_average > 10
    ) {
      throw new FavoriteServiceError('Les informations du film ne respectent pas les règles Firestore.');
    }

    return {
      movieId: movie.id,
      title: movie.title.trim(),
      posterPath: movie.poster_path ?? null,
      backdropPath: movie.backdrop_path ?? null,
      releaseDate: movie.release_date,
      voteAverage: movie.vote_average,
    };
  }

  private requireUserId(): string {
    const uid = this.favoriteGateway.getCurrentUserId();
    if (!uid) {
      throw new FavoriteServiceError('Connectez-vous pour gérer vos favoris.');
    }
    return uid;
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      return "L'accès aux favoris est refusé par les règles Firestore.";
    }
    return fallback;
  }
}
