import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

function createMovie(id: number, title: string) {
  return {
    id,
    title,
    original_title: title,
    overview: 'A movie description.',
    poster_path: null,
    backdrop_path: null,
    release_date: '2025-01-01',
    vote_average: 8.2,
    vote_count: 100,
    genre_ids: [18],
    popularity: 12,
    original_language: 'en',
  };
}

async function mockTmdb(page: Page): Promise<void> {
  await page.route('https://api.themoviedb.org/3/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const movieId = Number(pathname.match(/\/movie\/(\d+)/)?.[1] ?? 1);
    let response: object;

    if (pathname.endsWith('/genre/movie/list')) {
      response = { genres: [{ id: 18, name: 'Drama' }] };
    } else if (pathname.endsWith('/credits')) {
      response = {
        id: movieId,
        cast: [{ id: 7, name: 'Actor Example', character: 'The Lead', profile_path: null, order: 0 }],
        crew: [{ id: 9, name: 'Director Example', job: 'Director', department: 'Directing', profile_path: null }],
      };
    } else if (pathname.endsWith('/similar')) {
      response = {
        page: 1,
        results: [createMovie(2, 'Similar Movie')],
        total_pages: 1,
        total_results: 1,
      };
    } else if (/\/movie\/\d+$/.test(pathname)) {
      const movie = createMovie(movieId, movieId === 1 ? 'Example Movie' : 'Follow-up Movie');
      response = {
        ...movie,
        genres: [{ id: 18, name: 'Drama' }],
        tagline: 'A memorable story.',
        runtime: 120,
        status: 'Released',
        budget: 1000000,
        revenue: 2000000,
        production_companies: [{ id: 1, name: 'Example Pictures', logo_path: null, origin_country: 'US' }],
      };
    } else {
      response = {
        page: 1,
        results: [createMovie(1, 'Example Movie')],
        total_pages: 1,
        total_results: 1,
      };
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    });
  });
}

test('loads the homepage catalog', async ({ page }) => {
  await mockTmdb(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Example Movie' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tendances du moment' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Films populaires' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Drama' })).toBeVisible();
});

test('opens movie details and follows a similar movie link', async ({ page }) => {
  await mockTmdb(page);

  await page.goto('/movies/1');
  await expect(page.getByRole('heading', { name: 'Example Movie' })).toBeVisible();
  await expect(page.getByText('Actor Example')).toBeVisible();
  await expect(page.getByText('Director Example')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Films similaires' })).toBeVisible();

  await page.getByRole('link', { name: 'Voir le film Similar Movie' }).click();
  await expect(page).toHaveURL(/\/movies\/2$/);
  await expect(page.getByRole('heading', { name: 'Follow-up Movie' })).toBeVisible();
});

test('guests can open login and register and receive form validation', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('L’adresse email est obligatoire.')).toBeVisible();

  await page.getByRole('link', { name: 'Créer un compte' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByRole('heading', { name: 'Créer un compte' })).toBeVisible();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Le prénom est obligatoire.')).toBeVisible();
});
