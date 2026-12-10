import { expect, test, type Page } from '@playwright/test';

type FixtureRole = 'admin' | 'vendor' | 'customer';

async function installMockSession(page: Page, role: FixtureRole) {
  const id = '00000000-0000-4000-8000-000000000137';
  const user = {
    id,
    email: role + '@example.invalid',
    aud: 'authenticated',
    role: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
    app_metadata: {},
    user_metadata: {},
  };
  await page.route('**/auth/v1/**', (route) => route.fulfill({ json: user }));
  await page.route('**/rest/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const rows = path === '/rest/v1/profiles'
      ? [{ ...user, full_name: 'Compte de test', user_type: role }]
      : [];
    return route.fulfill({ json: rows });
  });
  await page.addInitScript((sessionUser) => {
    localStorage.setItem('delikreol-auth-session', JSON.stringify({
      user: sessionUser,
      access_token: 'fixture-only',
      refresh_token: 'fixture-only',
      token_type: 'bearer',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
    }));
  }, user);
}

test.describe('Accès admin et partenaires', () => {
  test('redirige admin non connecté vers connexion avec retour', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/connexion\?next=%2Fadmin/);
    await expect(page.getByRole('heading', { name: /Se connecter/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Connexion admin/i })).toBeVisible();
  });

  test('redirige partenaire non connecté vers connexion avec retour', async ({ page }) => {
    await page.goto('/espace-partenaire');
    await expect(page).toHaveURL(/\/connexion\?next=%2Fespace-partenaire/);
    await expect(page.getByRole('heading', { name: /Se connecter/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Traiteur', exact: true })).toBeVisible();
  });

  test('bloque admin pour un compte client', async ({ page }) => {
    await installMockSession(page, 'customer');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Accès réservé/i })).toBeVisible();
  });

  test('bloque espace partenaire pour un compte client', async ({ page }) => {
    await installMockSession(page, 'customer');
    await page.goto('/espace-partenaire');
    await expect(page.getByRole('heading', { name: /Accès partenaire à activer/i })).toBeVisible();
  });

  test('ouvre admin pour un profil admin', async ({ page }) => {
    await installMockSession(page, 'admin');
    await page.goto('/admin');
    await expect(page.getByText(/Admin DeliKreol/i).first()).toBeVisible();
    await expect(page.getByText(/Accès réservé/i)).toHaveCount(0);
  });

  test('reprend la redirection admin après retour OAuth ou OTP', async ({ page }) => {
    await installMockSession(page, 'admin');
    await page.addInitScript(() => {
      window.localStorage.setItem('delikreol_auth_next', '/admin');
    });
    await page.goto('/');
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText(/Admin DeliKreol/i).first()).toBeVisible();
  });

  test('ouvre espace partenaire pour un profil vendeur', async ({ page }) => {
    await installMockSession(page, 'vendor');
    await page.goto('/espace-partenaire');
    await expect(page.getByRole('heading', { name: /Mes documents/i })).toBeVisible();
    await expect(page.getByText(/Portail partenaire/i)).toBeVisible();
  });

  test('reprend la redirection partenaire après retour OAuth ou OTP', async ({ page }) => {
    await installMockSession(page, 'vendor');
    await page.addInitScript(() => {
      window.localStorage.setItem('delikreol_auth_next', '/espace-partenaire');
    });
    await page.goto('/');
    await expect(page).toHaveURL(/\/espace-partenaire$/);
    await expect(page.getByRole('heading', { name: /Mes documents/i })).toBeVisible();
  });

  test('connexion partenaire reste simple sans Google', async ({ page }) => {
    await page.goto('/connexion?next=/admin');
    await expect(page.getByRole('button', { name: /Continuer avec Google/i })).toHaveCount(0);
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(page.getByLabel(/Mot de passe/i)).toBeVisible();
  });
});
