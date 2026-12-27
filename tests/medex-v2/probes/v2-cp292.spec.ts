import 'dotenv/config';
import { test } from '@playwright/test';
import { AdminCouponPage } from '../../../pages/AdminCouponPage.js';
const BASE = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
test('probe 292c', async ({ page }) => {
  test.setTimeout(180000);
  await new AdminCouponPage(page).login(BASE, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await page.goto(`${BASE}/arinlink/coupons`, { waitUntil: 'networkidle' });
  const all = await page.locator('a').evaluateAll((es) => es.map((e) => `${(e as HTMLElement).textContent!.replace(/\s+/g, ' ').trim()}=>${e.getAttribute('href')}`));
  console.log('LINKS', all.filter((s) => /report|รายงาน|coupon|คูปอง|export/i.test(s)).join(' | ').slice(0, 2500));
});
