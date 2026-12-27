import { test, type Page } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
import { dbQuery } from '../db.js';
const LINK = 'https://link-stg.arincare.com';
async function setPrio(lp: Page, v: string) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/1219`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2500);
  await lp.getByRole('spinbutton', { name: /ลำดับในการแสดงสินค้าบน Catalog/ }).fill(v);
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(2000);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) { await ok.first().click(); await lp.waitForTimeout(2500); }
  console.log('DB', JSON.stringify(await dbQuery('select catalog_priority from link_catalogs where id=1219')));
}
async function first(page: Page) {
  await new MedExV2Page(page).goto('/suppliers/FcHqAvszFm'); await page.waitForTimeout(6000); await page.reload(); await page.waitForTimeout(3000);
  const links = (await page.getByRole('main').getByRole('link').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => /[A-Z]{3,}/.test(s));
  return `first=${links.slice(0, 3).join(' | ')} ; TIFFY idx=${links.findIndex((s) => s.startsWith('TIFFY DEY SYRUP'))}/${links.length}`;
}
test.describe('p', () => { useLoggedIn();
test('catalog priority', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext(); const lp = await ctx.newPage();
  await lp.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await lp.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await lp.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await lp.keyboard.press('Enter');
  await lp.waitForURL(/\/companies/, { timeout: 30_000 });
  console.log('BEFORE', await first(page));
  await setPrio(lp, '999');
  console.log('AFTER999', await first(page));
  await page.screenshot({ path: '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/priority-999.png' });
  await setPrio(lp, '1');
  console.log('RESTORED', await first(page));
  await ctx.close();
});
});
