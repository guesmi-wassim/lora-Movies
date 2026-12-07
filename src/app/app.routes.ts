import type { Routes } from '@angular/router';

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
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
