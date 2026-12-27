import { test } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
test.describe('p', () => {
  useLoggedIn();
  test('state', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/address'); await page.waitForTimeout(2500);
    console.log('HDR', (await v2.shipTo().innerText()).replace(/\s+/g, ' '));
    for (const li of await page.getByRole('main').getByRole('listitem').allInnerTexts()) console.log('LI', li.replace(/\s+/g, ' ').slice(0, 140));
    await v2.goto('/cart'); await page.waitForTimeout(2500);
    console.log('CART', (await page.getByRole('main').innerText()).replace(/\s+/g, ' ').match(/ที่อยู่ในการจัดส่ง.{0,160}/)?.[0]);
  });
});
