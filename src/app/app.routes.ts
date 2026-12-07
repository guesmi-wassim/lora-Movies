import type { Routes } from '@angular/router';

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
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
