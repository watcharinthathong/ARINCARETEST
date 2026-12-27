import { test, type Page, type BrowserContext } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
import { SHOP_B } from '../cart-helpers.js';
const LINK = 'https://link-stg.arincare.com';
async function pick(page: Page, day: number) {
  const pk = page.locator('.v-picker:visible').last();
  const b = pk.locator('.v-date-picker-table button').filter({ hasText: new RegExp(`^${day}$`) }).first();
  console.log('  day', day, 'disabled:', await b.isDisabled());
  if (await b.isEnabled()) await b.click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape').catch(() => {});
}
async function openEdit(lp: Page) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/2580`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2500);
  return lp.getByRole('row').filter({ hasText: '8852655136021' });
}
async function save(lp: Page) {
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(2000);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) { await ok.first().click(); await lp.waitForTimeout(2500); }
}
async function pdp(page: Page) {
  await new MedExV2Page(page).goto(SHOP_B + 2580); await page.waitForTimeout(6000);
  await page.reload(); await page.waitForTimeout(2500);
  return (await page.getByRole('main').innerText()).replace(/\s+/g, ' ').match(/฿[\d,]+ (฿[\d,]+ -[\d.]+% )?\/ แผง/)?.[0];
}
test.describe('p', () => { useLoggedIn();
test('special price dates', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const ctx: BrowserContext = await browser.newContext(); const lp = await ctx.newPage();
  lp.on('response', (r) => { if (r.request().method() !== 'GET' && /\/v3\//.test(r.url())) console.log('RESP', r.status(), r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await lp.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await lp.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await lp.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await lp.keyboard.press('Enter');
  await lp.waitForURL(/\/companies/, { timeout: 30_000 });
  // 1) วันเริ่ม = พรุ่งนี้
  let row = await openEdit(lp);
  await row.getByRole('button', { name: 'แก้ไขส่วนลด' }).click(); await lp.waitForTimeout(1500);
  let d = lp.locator('.v-dialog:visible').filter({ hasText: 'ตั้งค่าราคาพิเศษ' });
  await d.getByRole('textbox', { name: 'ถึงวันที่' }).click({ force: true }); await lp.waitForTimeout(800); await pick(lp, 26);
  await d.getByRole('textbox', { name: 'ตั้งแต่วันที่' }).click({ force: true }); await lp.waitForTimeout(800); await pick(lp, 26);
  console.log('FUTURE dates', await d.getByRole('textbox', { name: 'ตั้งแต่วันที่' }).inputValue(), await d.getByRole('textbox', { name: 'ถึงวันที่' }).inputValue());
  await d.getByRole('button', { name: /เพิ่ม|บันทึก|แก้ไข/ }).last().click(); await lp.waitForTimeout(1500);
  console.log('ROW', (await row.innerText()).replace(/\s+/g, ' '));
  await save(lp);
  console.log('PDP-future', await pdp(page));
  // 2) ถึงวันที่ = เมื่อวาน
  row = await openEdit(lp);
  await row.getByRole('button', { name: 'แก้ไขส่วนลด' }).click(); await lp.waitForTimeout(1500);
  d = lp.locator('.v-dialog:visible').filter({ hasText: 'ตั้งค่าราคาพิเศษ' });
  await d.getByRole('textbox', { name: 'ตั้งแต่วันที่' }).click({ force: true }); await lp.waitForTimeout(800); await pick(lp, 24);
  await d.getByRole('textbox', { name: 'ถึงวันที่' }).click({ force: true }); await lp.waitForTimeout(800); await pick(lp, 24);
  console.log('PAST dates', await d.getByRole('textbox', { name: 'ตั้งแต่วันที่' }).inputValue(), await d.getByRole('textbox', { name: 'ถึงวันที่' }).inputValue());
  await d.getByRole('button', { name: 'ปิด' }).click(); await lp.waitForTimeout(800);
  // 3) ลบราคาพิเศษ คืนค่าเดิม
  row = await openEdit(lp);
  await row.getByRole('button', { name: 'ลบส่วนลด' }).click(); await lp.waitForTimeout(1200);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน|ลบ/ });
  if (await ok.count()) { await ok.first().click(); await lp.waitForTimeout(1200); }
  console.log('ROW-after-delete', (await row.innerText()).replace(/\s+/g, ' '));
  await save(lp);
  row = await openEdit(lp);
  console.log('ROW-reload', (await row.innerText()).replace(/\s+/g, ' '));
  console.log('PDP-restored', await pdp(page));
  await ctx.close();
});
});
