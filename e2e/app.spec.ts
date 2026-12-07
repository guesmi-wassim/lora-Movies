import { expect, test } from '@playwright/test';

test('visits the app root url', async ({ page }) => {
  const movie = {
    id: 1,
    title: 'Example Movie',
    original_title: 'Example Movie',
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

  await page.route('https://api.themoviedb.org/3/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        page: 1,
        results: [movie],
        total_pages: 1,
        total_results: 1,
      }),
    }),
  );

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Example Movie' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tendances du moment' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Films populaires' })).toBeVisible();
});
