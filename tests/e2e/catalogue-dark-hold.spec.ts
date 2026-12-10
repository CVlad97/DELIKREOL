import { test, expect } from '@playwright/test';
for(const theme of ['light','dark']) test(`catalogue readable and held vendors hidden ${theme}`,async({page})=>{
 await page.addInitScript(t=>localStorage.setItem('theme',t),theme);
 await page.goto('/catalogue');
 const cards=page.locator('[data-product-card]'); await expect(cards.first()).toBeVisible();
 await expect(cards.filter({hasText:/Saveurs d.Afrique/i})).toHaveCount(0);
 await expect.poll(() => cards.first().evaluate(e => e.isConnected && !!getComputedStyle(e).backgroundColor && !!getComputedStyle(e.querySelector('h3')!).color)).toBe(true);
 const colors=await cards.first().evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e.querySelector('h3')!).color}));
 const lum=(s:string)=>{const a=s.match(/[\d.]+/g)!.slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
 expect((Math.max(lum(colors.bg),lum(colors.fg))+.05)/(Math.min(lum(colors.bg),lum(colors.fg))+.05)).toBeGreaterThanOrEqual(4.5);
});
