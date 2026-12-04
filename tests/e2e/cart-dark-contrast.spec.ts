import { test, expect } from '@playwright/test';

test('cart headings remain readable over their cards in dark mode', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('cart', JSON.stringify([{
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Produit visuel fictif',
      price: 12,
      quantity: 1,
      cart_line_id: 'visual-test',
      vendor_id: 'test',
      image_url: '',
      is_available: true,
    }]));
  });
  await page.goto('/panier');
  const summary = page.getByRole('heading', { name: 'Résumé' });
  await expect(summary).toBeVisible();
  const metrics = await summary.evaluate((heading) => {
    const card = heading.closest('.bg-card');
    if (!card) return { contrast: 0, dark: false, overflow: true };
    const toRgb = (value: string) => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const channel = (value: number) => {
      const linear = value / 255;
      return linear <= 0.04045 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (rgb: number[]) =>
      rgb.reduce((sum, component, i) => sum + [0.2126, 0.7152, 0.0722][i] * channel(component), 0);
    const background = luminance(toRgb(getComputedStyle(card).backgroundColor));
    const foreground = luminance(toRgb(getComputedStyle(heading).color));
    return {
      contrast: (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05),
      dark: document.documentElement.classList.contains('dark'),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  expect(metrics.dark).toBe(true);
  expect(metrics.contrast).toBeGreaterThan(7);
  expect(metrics.overflow).toBe(false);
});
