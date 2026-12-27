import { test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const LINK = 'https://link-stg.arincare.com';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
test('order settings', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await page.goto(`${LINK}/companies/FcHqAvszFm/settings/order`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  writeFileSync(OUT + 'link-settings-order.yml', await page.locator('main, .v-content, body').first().ariaSnapshot());
  await page.screenshot({ path: OUT + 'link-settings-order.png', fullPage: true });
});
