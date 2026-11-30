import { test, expect } from '@playwright/test';
for (const success of [true, false]) {
  test(`relay application ${success ? 'accepted' : 'rejected'}`, async ({ page }) => {
    let payload: unknown;
    await page.route('**/rest/v1/relay_point_applications*', async route => {
      if (route.request().method() !== 'POST') return route.continue();
      payload = route.request().postDataJSON();
      await route.fulfill({ status: success ? 201 : 403, contentType: 'application/json', body: success ? '' : '{"message":"RLS denied"}' });
    });
    await page.goto('/devenir-point-relais');
    await page.locator('form input').nth(0).fill('RELAIS TEST NON ENREGISTRE');
    await page.locator('form input').nth(1).fill('Responsable Test');
    await page.locator('form input').nth(2).fill('0696123456');
    await page.locator('form select').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Envoyer ma candidature' }).click();
    await expect.poll(() => payload).toBeTruthy();
    expect(payload).toEqual([expect.objectContaining({ place_name: 'RELAIS TEST NON ENREGISTRE', owner_name: 'Responsable Test' })]);
    if (success) {
      await expect(page.getByRole('heading', { name: 'Merci pour votre candidature' })).toBeVisible();
    } else {
      await expect(page.getByRole('alert')).toContainText('n’a pas été enregistrée');
      await expect(page.getByRole('link', { name: 'Transmettre ma candidature sur WhatsApp' })).toHaveAttribute('href', /RELAIS%20TEST/);
      await expect(page.getByRole('heading', { name: 'Merci pour votre candidature' })).toHaveCount(0);
    }
  });
}
