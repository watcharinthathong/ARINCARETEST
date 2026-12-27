import { test, type Page } from '@playwright/test';
const LINK = 'https://link-stg.arincare.com';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
const REF = 'OR-261225-0142';
async function pick(page: Page, monthsAhead: number, day = 1) {
  const pk = page.locator('.v-picker:visible').last();
  for (let i = 0; i < monthsAhead; i++) { await pk.locator('.v-date-picker-header button').last().click(); await page.waitForTimeout(250); }
  await pk.locator('.v-date-picker-table button').filter({ hasText: new RegExp(`^${day}$`) }).first().click();
  await page.waitForTimeout(400);
}
async function openOrder(page: Page) {
  await page.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.getByRole('row').filter({ hasText: REF }).first().getByText('ดูข้อมูลและแก้ไข').click();
  await page.waitForTimeout(3000);
}
test('seller: cut stock, ship, lots', async ({ page }) => {
  test.setTimeout(300_000);
  page.on('dialog', (x) => { console.log('JSDLG', x.message()); x.accept(); });
  page.on('response', async (r) => {
    if (r.request().method() !== 'GET' && /\/v3\//.test(r.url())) {
      const ct = r.headers()['content-type'] || '';
      const b = ct.includes('json') ? (await r.text().catch(() => '')).replace(/\s+/g, ' ') : '(non-json)';
      console.log('RESP', r.status(), r.request().method(), r.url().replace(/^https?:\/\/[^/]+/, ''), /trace|exception|password|DB_/i.test(b) ? '(debug body hidden)' : b.slice(0, 200));
    }
  });
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await openOrder(page);
  await page.getByRole('button', { name: 'เพิ่มข้อมูล LOT สินค้า' }).click();
  await page.waitForTimeout(2500);
  const d = page.locator('.v-dialog:visible').last();
  const totals = ((await d.innerText()).match(/จำนวน\s*\d+\s*\/\s*(\d+)/g) || []).map((t) => Number(t.split('/')[1]));
  console.log('TOTALS', totals.join(','));
  for (let k = 0; k < totals.length; k++) {
    await d.getByRole('button', { name: 'เพิ่ม LOT', exact: true }).nth(k).click();
    await page.waitForTimeout(800);
    await d.getByRole('textbox', { name: 'เลขที่ผลิต' }).nth(k).fill(`QA-MXV2-LOT-0142-${k + 1}`);
    await d.getByRole('textbox', { name: 'วันที่ผลิต' }).nth(k).click({ force: true });
    await pick(page, 0);
    await d.getByRole('textbox', { name: 'วันหมดอายุ' }).nth(k).click({ force: true });
    await pick(page, 12);
    await d.getByRole('spinbutton').nth(k).fill(String(totals[k]));
  }
  for (const cb of await d.getByRole('checkbox', { name: 'ขย.9' }).all()) await cb.check({ force: true });
  console.log('QTY', ((await d.innerText()).match(/จำนวน\s*\d+\s*\/\s*\d+/g) || []).join(' '));
  await page.screenshot({ path: OUT + 'lot0142-filled.png', fullPage: true });
  await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.waitForTimeout(3500);
  console.log('TOAST', (await page.locator('.v-snack:visible, .v-snackbar:visible').allInnerTexts()).join(' | ').replace(/\s+/g, ' '));
  await page.screenshot({ path: OUT + 'lot0142-ky9-saved.png', fullPage: true });
});
