import type { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  firstName: string;
  lastName: string;
  age: number;
  email: string;
  role: 'user';
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  age: number;
  email: string;
  password: string;
}
