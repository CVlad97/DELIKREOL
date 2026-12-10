import { test, expect } from '@playwright/test';

test('Ninice is visible in the public caterer directory', async ({ page }) => {
  await page.goto('/traiteurs');
  await expect(page.getByRole('link', { name: /Ninice/i }).first()).toBeVisible();
  await page.goto('/traiteur/les-delices-de-ninice');
  await expect(page.getByText(/(?:Les )?D[eé]lices de Ninice/i).first()).toBeVisible();
});

test('relay application explains caterer click-and-collect without another account', async ({ page }) => {
  await page.goto('/devenir-point-relais');
  await expect(page.getByText(/Un traiteur peut aussi devenir point relais Click & Collect/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /Envoyer ma candidature/i })).toBeVisible();
});
