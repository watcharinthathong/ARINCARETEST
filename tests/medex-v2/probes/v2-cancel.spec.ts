import { test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const LINK = 'https://link-stg.arincare.com';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
const REF = 'OR-261225-0143';
async function openOrder(page: Page) {
  await page.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.getByRole('row').filter({ hasText: REF }).first().getByText('ดูข้อมูลและแก้ไข').click();
  await page.waitForTimeout(3000);
}
const btns = async (page: Page) => (await page.locator('.v-dialog:visible').last().getByRole('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean).join(' | ');
test('seller cut stock then inspect cancel', async ({ page }) => {
  test.setTimeout(200_000);
  page.on('dialog', (x) => { console.log('JSDLG', x.message()); x.accept(); });
  page.on('response', async (r) => {
    if (r.request().method() !== 'GET' && /\/v3\//.test(r.url())) console.log('RESP', r.status(), r.request().method(), r.url().replace(/^https?:\/\/[^/]+/, ''));
  });
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await page.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const row = page.getByRole('row').filter({ hasText: REF }).first();
  console.log('ROW', (await row.innerText()).replace(/\s+/g, ' '));
  await row.getByRole('button', { name: 'ชำระเงินแล้ว' }).click();
  await page.waitForTimeout(1500);
  console.log('MENU', (await page.locator('.v-menu__content:visible, .v-dialog:visible').allInnerTexts()).join(' || ').replace(/\s+/g, ' ').slice(0, 500));
  await page.screenshot({ path: OUT + 'link-row-menu.png' });
});
