import { test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { dbQuery } from '../db.js';
const LINK = 'https://link-stg.arincare.com';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
async function pickToday(page: Page) {
  const pk = page.locator('.v-picker:visible').last();
  await pk.locator('.v-date-picker-table button').filter({ hasText: /^25$/ }).first().click();
  await page.waitForTimeout(500);
}
test('special price add', async ({ page }) => {
  test.setTimeout(150_000);
  page.on('response', (r) => { if (r.request().method() !== 'GET' && /\/v3\//.test(r.url())) console.log('RESP', r.status(), r.request().method(), r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await page.goto(`${LINK}/companies/FcHqAvszFm/product/2580`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const row = page.getByRole('row').filter({ hasText: '8852655136021' });
  await row.getByRole('button', { name: 'เพิ่มส่วนลด' }).click();
  await page.waitForTimeout(1500);
  const d = page.locator('.v-dialog:visible').filter({ hasText: 'ตั้งค่าราคาพิเศษ' });
  await d.getByRole('spinbutton', { name: 'ส่วนลด' }).fill('21');
  await d.getByRole('textbox', { name: 'ตั้งแต่วันที่' }).click({ force: true }); await page.waitForTimeout(800); await pickToday(page);
  await d.getByRole('textbox', { name: 'ถึงวันที่' }).click({ force: true }); await page.waitForTimeout(800); await pickToday(page);
  console.log('DLG', (await d.innerText()).replace(/\s+/g, ' '));
  console.log('DATES', await d.getByRole('textbox', { name: 'ตั้งแต่วันที่' }).inputValue(), await d.getByRole('textbox', { name: 'ถึงวันที่' }).inputValue());
  await d.getByRole('button', { name: 'เพิ่ม' }).click();
  await page.waitForTimeout(1500);
  console.log('ROW', (await row.innerText()).replace(/\s+/g, ' '), '| btns:', (await row.getByRole('button').allInnerTexts()).join(','));
  writeFileSync(OUT + 'discount-row.yml', await row.ariaSnapshot());
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.waitForTimeout(2000);
  const ok = page.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) { await ok.first().click(); await page.waitForTimeout(2500); }
  console.log('DB', JSON.stringify(await dbQuery('select * from link_catalog_prices where link_catalog_id=2580 and deleted_at is null')));
});
