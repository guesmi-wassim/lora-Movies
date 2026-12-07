import { inject, Injectable, InjectionToken } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firstValueFrom } from 'rxjs';

import type { AdminDashboardStats, AdminMovie, AdminUserSummary } from '../models/admin.model';
import type { MovieDetails } from '../models/movie.model';
import { auth, db } from '../core/firebase';
import { TmdbService } from './tmdb.service';

export interface AdminGateway {
  getCurrentUserId(): string | null;
  getDashboardStats(): Promise<AdminDashboardStats>;
  listMovies(): Promise<AdminMovie[]>;
  movieExists(movieId: number): Promise<boolean>;
  addMovie(uid: string, movie: MovieDetails): Promise<void>;
  deleteMovie(movieId: number): Promise<void>;
  listUsers(): Promise<AdminUserSummary[]>;
  setUserActive(uid: string, isActive: boolean): Promise<void>;
}

export const ADMIN_GATEWAY = new InjectionToken<AdminGateway>('ADMIN_GATEWAY', {
  providedIn: 'root',
  factory: () => inject(FirebaseAdminGateway),
});

// Houni gateway ywasel operations idara lel Firestore w y7ot 7doud lel data.
@Injectable({ providedIn: 'root' })
export class FirebaseAdminGateway implements AdminGateway {
  getCurrentUserId(): string | null {
    return auth.currentUser?.uid ?? null;
  }

  // Houni n7asbou a3ded utilisateurs, films w comptes actifs.
  async getDashboardStats(): Promise<AdminDashboardStats> {
    const users = collection(db, 'users');
    const movies = collection(db, 'movies');
    const activeUsers = query(users, where('isActive', '==', true));
    const [usersCount, moviesCount, activeUsersCount] = await Promise.all([
      getCountFromServer(users),
      getCountFromServer(movies),
      getCountFromServer(activeUsers),
    ]);

    return {
      totalUsers: usersCount.data().count,
      totalMovies: moviesCount.data().count,
      activeUsers: activeUsersCount.data().count,
    };
  }

  // Houni n9raw catalogue films elli tsajel fel Firestore w nvalidiw data.
  async listMovies(): Promise<AdminMovie[]> {
    const snapshot = await getDocs(collection(db, 'movies'));
    return snapshot.docs.map((movieDocument) => {
      const data = movieDocument.data();
      const movieId = data['movieId'];
      const title = data['title'];
      const overview = data['overview'];
      const posterPath = data['posterPath'];
      const backdropPath = data['backdropPath'];
      const releaseDate = data['releaseDate'];
      const voteAverage = data['voteAverage'];

      if (
        !Number.isSafeInteger(movieId) ||
        String(movieId) !== movieDocument.id ||
        typeof title !== 'string' ||
        typeof overview !== 'string' ||
        (posterPath !== null && typeof posterPath !== 'string') ||
        (backdropPath !== null && typeof backdropPath !== 'string') ||
        typeof releaseDate !== 'string' ||
        typeof voteAverage !== 'number'
      ) {
        throw new AdminServiceError('Un film enregistré contient des données invalides.');
      }

      return { movieId, title, overview, posterPath, backdropPath, releaseDate, voteAverage };
    });
  }

  async movieExists(movieId: number): Promise<boolean> {
    const movieDocument = await getDoc(doc(db, 'movies', String(movieId)));
    return movieDocument.exists();
  }

  // Houni n7afdh film b id TMDB w transaction tman3 nafs film yet3awed.
  async addMovie(uid: string, movie: MovieDetails): Promise<void> {
    const movieReference = doc(db, 'movies', String(movie.id));
    await runTransaction(db, async (transaction) => {
      const existingMovie = await transaction.get(movieReference);
      if (existingMovie.exists()) {
        throw new AdminServiceError('Ce film est déjà enregistré.');
      }

      transaction.set(movieReference, {
        movieId: movie.id,
        title: movie.title,
        overview: movie.overview,
        posterPath: movie.poster_path,
        backdropPath: movie.backdrop_path,
        releaseDate: movie.release_date,
        voteAverage: movie.vote_average,
        addedBy: uid,
        addedAt: serverTimestamp(),
      });
    });
  }

  async deleteMovie(movieId: number): Promise<void> {
    await deleteDoc(doc(db, 'movies', String(movieId)));
  }

  // Houni njibou profils utilisateurs w nvalidiw les champs elli l'idara testa3melhom.
  async listUsers(): Promise<AdminUserSummary[]> {
    const snapshot = await getDocs(collection(db, 'users'));
    return snapshot.docs.map((userDocument) => {
      const data = userDocument.data();
      const firstName = data['firstName'];
      const lastName = data['lastName'];
      const email = data['email'];
      const role = data['role'];
      const isActive = data['isActive'];

      if (
        data['uid'] !== userDocument.id ||
        typeof firstName !== 'string' ||
        typeof lastName !== 'string' ||
        typeof email !== 'string' ||
        (role !== 'user' && role !== 'admin') ||
        typeof isActive !== 'boolean'
      ) {
        throw new AdminServiceError('Un profil utilisateur contient des données invalides.');
      }

      return { uid: userDocument.id, firstName, lastName, email, role, isActive };
    });
  }

  // Houni nbadlou etat compte b Firestore; rules ythabtou role w UID mta3 admin.
  async setUserActive(uid: string, isActive: boolean): Promise<void> {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      isActive,
      updatedAt: serverTimestamp(),
    });
    if (!isActive) {
      batch.delete(doc(db, 'matchingProfiles', uid));
    }
    await batch.commit();
  }
}

export class AdminServiceError extends Error {}

// Houni nvalidiw operations idara w njibou infos film men TMDB.
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly gateway = inject(ADMIN_GATEWAY);
  private readonly tmdbService = inject(TmdbService);

  // Houni njibou ar9am dashboard mta3 l'admin.
  async getDashboardStats(): Promise<AdminDashboardStats> {
    try {
      return await this.gateway.getDashboardStats();
    } catch (error: unknown) {
      throw this.toServiceError(error, 'Impossible de charger les statistiques.');
    }
  }

  // Houni njibou films men Firestore lel interface idara.
  async getMovies(): Promise<AdminMovie[]> {
    try {
      return await this.gateway.listMovies();
    } catch (error: unknown) {
      throw this.toServiceError(error, 'Impossible de charger les films enregistrés.');
    }
  }

  // Houni nvalidiw id TMDB, njibou film w nsajlou ken mahouche deja mawjoud.
  async addMovie(movieId: number): Promise<void> {
    const uid = this.gateway.getCurrentUserId();
    if (!uid) {
      throw new AdminServiceError('Connectez-vous avec un compte administrateur.');
    }
    if (!Number.isSafeInteger(movieId) || movieId <= 0) {
      throw new AdminServiceError('Entrez un identifiant TMDB valide.');
    }

    try {
      if (await this.gateway.movieExists(movieId)) {
        throw new AdminServiceError('Ce film est déjà enregistré.');
      }

      const movie = await firstValueFrom(this.tmdbService.getMovieDetails(movieId));
      if (movie.id !== movieId || !movie.title.trim()) {
        throw new AdminServiceError('TMDB a renvoyé des informations de film invalides.');
      }
      await this.gateway.addMovie(uid, movie);
    } catch (error: unknown) {
      throw this.toServiceError(error, 'Impossible de récupérer ou enregistrer ce film.');
    }
  }

  // Houni nfaskhou film mel catalogue ba3d ma net2akdou mel id mte3ou.
  async deleteMovie(movieId: number): Promise<void> {
    if (!Number.isSafeInteger(movieId) || movieId <= 0) {
      throw new AdminServiceError('Identifiant de film invalide.');
    }

    try {
      await this.gateway.deleteMovie(movieId);
    } catch (error: unknown) {
      throw this.toServiceError(error, 'Impossible de supprimer ce film.');
    }
  }

  // Houni njibou les profils bech l'admin ychouf etat les comptes.
  async getUsers(): Promise<AdminUserSummary[]> {
    try {
      return await this.gateway.listUsers();
    } catch (error: unknown) {
      throw this.toServiceError(error, 'Impossible de charger les utilisateurs.');
    }
  }

  // Houni nbadlou etat compte; Firestore rules ythabtou role admin w UID cible.
  async setUserActive(uid: string, isActive: boolean): Promise<void> {
    const callerUid = this.gateway.getCurrentUserId();
    if (!callerUid) {
      throw new AdminServiceError('Connectez-vous avec un compte administrateur.');
    }
    if (uid === callerUid) {
      throw new AdminServiceError("Vous ne pouvez pas modifier l'état de votre propre compte.");
    }

    try {
      await this.gateway.setUserActive(uid, isActive);
    } catch (error: unknown) {
      throw this.toServiceError(error, "Impossible de modifier l'état du compte.");
    }
  }

  private toServiceError(error: unknown, fallback: string): AdminServiceError {
    if (error instanceof AdminServiceError) {
      return error;
    }
    if (!(error instanceof FirebaseError)) {
      return new AdminServiceError(fallback);
    }

    const messages: Record<string, string> = {
      'permission-denied': 'Accès refusé. Vérifiez le rôle administrateur et les règles Firestore.',
      unavailable: 'Le service est temporairement indisponible. Réessayez plus tard.',
    };

    return new AdminServiceError(messages[error.code] ?? fallback);
  }
}
