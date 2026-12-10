import { test, expect } from '@playwright/test';
test('actualisation revient à accueil et conserve le stockage', async ({page}) => {
 await page.goto('/mise-a-jour');
 await page.evaluate(()=>localStorage.setItem('delikreol-update-test','preserved'));
 await page.route('**/release.json?*',r=>r.fulfill({json:{commit:'test'}}));
 await page.getByRole('button',{name:/Mettre à jour et ouvrir/}).click();
 await expect(page).toHaveURL(/\/\?mise-a-jour=/);
 await expect(page.getByRole('heading',{name:/On mange quoi/})).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('delikreol-update-test'))).toBe('preserved');
});
