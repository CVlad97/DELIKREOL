import { expect, test, type Page } from '@playwright/test';

const contactTable = '**/rest/v1/contact_messages*';
const message = 'Audit du formulaire de contact DELIKREOL';

async function fillContactForm(page: Page) {
  await page.goto('/contact/');
  await page.getByLabel('Nom', { exact: false }).fill('Audit DELIKREOL');
  await page.getByLabel('Email', { exact: false }).fill('audit@example.invalid');
  await page.getByLabel('Téléphone', { exact: true }).fill('+596 696 00 00 00');
  await page.getByLabel('Sujet', { exact: false }).selectOption('autre');
  await page.locator('#message').fill(message);
  await page.getByRole('checkbox', { name: /J’accepte|J'accepte/ }).check();
}

test('confirms contact only after acknowledgement and does not keep a local message', async ({ page }) => {
  let payload: unknown;
  await page.route(contactTable, async (route) => {
    expect(route.request().method()).toBe('POST');
    payload = route.request().postDataJSON();
    await route.fulfill({ status: 201, body: '' });
  });
  await fillContactForm(page);
  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page.getByRole('heading', { name: 'Message enregistré' })).toBeVisible();
  expect(payload).toEqual({
    sender_name: 'Audit DELIKREOL',
    sender_email: 'audit@example.invalid',
    sender_phone: '+596 696 00 00 00',
    subject: 'autre',
    message,
  });
  expect(await page.evaluate(() => localStorage.getItem('delikreol_contact_messages'))).toBeNull();
});

test('keeps entered contact message on rejection and lets the visitor choose WhatsApp', async ({ page, context }) => {
  await page.route(contactTable, (route) => route.fulfill({ status: 503, json: { message: 'Unavailable' } }));
  await fillContactForm(page);
  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page.getByRole('alert')).toContainText('Votre message n’a pas été enregistré');
  await expect(page.getByRole('heading', { name: 'Message enregistré' })).toHaveCount(0);
  await expect(page.locator('#message')).toHaveValue(message);
  await expect(page.getByRole('button', { name: 'Envoyer par WhatsApp' })).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('delikreol_contact_messages'))).toBeNull();
});
