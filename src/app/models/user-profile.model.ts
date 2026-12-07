import type { Timestamp } from 'firebase/firestore';

// Houni nwasfou profil utilisateur w les donnees elli tetb3ath waqt tasjil compte.
export interface UserProfile {
  uid: string;
  firstName: string;
  lastName: string;
  age: number;
  email: string;
  photoUrl?: string | null;
  role: 'user' | 'admin';
  isActive: boolean;
  matchingEnabled?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ProfileUpdateData {
  firstName: string;
  lastName: string;
  age: number;
  photoUrl: string | null;
  matchingEnabled: boolean;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  age: number;
  email: string;
  password: string;
}
