import type { Routes } from '@angular/router';

import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

// Houni n7addou masarat l'app w nrajj3ou ay route ghalta lel accueil.
export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./pages/home/home.page').then((page) => page.HomePage),
  },
  {
    path: 'movies/:id',
    loadComponent: () => import('./pages/movie-details/movie-details.page').then((page) => page.MovieDetailsPage),
  },
  {
    path: 'favorites',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/favorites/favorites.page').then((page) => page.FavoritesPage),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile/profile.page').then((page) => page.ProfilePage),
  },
  {
    path: 'matching',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/matching/matching.page').then((page) => page.MatchingPage),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login.page').then((page) => page.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register/register.page').then((page) => page.RegisterPage),
  },
  {
    path: 'admin',
    canActivateChild: [adminGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/admin/dashboard.page').then((page) => page.AdminDashboardPage),
      },
      {
        path: 'movies',
        loadComponent: () => import('./pages/admin/movies.page').then((page) => page.AdminMoviesPage),
      },
      {
        path: 'users',
        loadComponent: () => import('./pages/admin/users.page').then((page) => page.AdminUsersPage),
      },
    ],
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
