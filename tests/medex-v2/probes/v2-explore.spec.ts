import { test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex4/';
test.describe('explore', () => {
  useLoggedIn();
  test('explore', async ({ page }) => {
    test.setTimeout(300_000);
    const v2 = new MedExV2Page(page);
    for (const [n, p] of [['home', '/'], ['para', '/?q=para'], ['pdp1384', '/suppliers/VNgInLfgga/catalogs/1384'], ['pdp1231', '/suppliers/VNgInLfgga/catalogs/1231'],
      ['fav', '/favorite-product-list'], ['diane', '/?q=DIANE'], ['tiffy', '/?q=TIFFY'], ['nicha', '/promotion?tab=nicha'], ['buyagain', '/buy-again'], ['orders', '/order-management/order']]) {
      await v2.goto(p);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(2500);
      writeFileSync(OUT + n + '.yml', await page.getByRole('main').ariaSnapshot());
    }
  });
});
