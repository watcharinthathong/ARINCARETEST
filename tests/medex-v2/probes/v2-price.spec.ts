import { test } from '@playwright/test';
import { dbQuery } from '../db.js';
const LINK = 'https://link-stg.arincare.com';
const PRICE = process.env.QA_PRICE!;
test('set 2580 price', async ({ page }) => {
  test.setTimeout(150_000);
  page.on('response', (r) => { if (r.request().method() !== 'GET' && /\/v3\//.test(r.url())) console.log('RESP', r.status(), r.request().method(), r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await page.goto(`${LINK}/companies/FcHqAvszFm/product/2580`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const sp = page.getByRole('row').filter({ hasText: '8852655136021' }).getByRole('spinbutton');
  console.log('BEFORE', await sp.inputValue());
  await sp.fill(PRICE);
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.waitForTimeout(2000);
  const ok = page.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) { await ok.first().click(); await page.waitForTimeout(2500); }
  console.log('DB', JSON.stringify(await dbQuery('select price_per_unit from link_catalog_prices where link_catalog_id=2580 and deleted_at is null')));
});
