import { test, type Page } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
import { SHOP_B } from '../cart-helpers.js';
import { dbQuery } from '../db.js';
const LINK = 'https://link-stg.arincare.com';
async function setPanel(lp: Page, v: string) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/1219`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2500);
  const rows = lp.getByRole('row').filter({ has: lp.getByRole('spinbutton') });
  for (const r of await rows.all()) console.log('  ROW', (await r.innerText()).replace(/\s+/g, ' ').slice(0, 80), '=', await r.getByRole('spinbutton').inputValue());
  const panel = lp.getByRole('row').filter({ has: lp.getByRole('cell', { name: 'แผง', exact: true }) });
  await panel.getByRole('spinbutton').fill(v);
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(2000);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) { await ok.first().click(); await lp.waitForTimeout(2500); }
  console.log('DB', JSON.stringify(await dbQuery('select unit_id,price_per_unit from link_catalog_prices where link_catalog_id=1219 and deleted_at is null')));
}
test.describe('p', () => { useLoggedIn();
test('multi-unit edit one', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext(); const lp = await ctx.newPage();
  await lp.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await lp.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await lp.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await lp.keyboard.press('Enter');
  await lp.waitForURL(/\/companies/, { timeout: 30_000 });
  await setPanel(lp, '16');
  await new MedExV2Page(page).goto(SHOP_B + 1219); await page.waitForTimeout(6000); await page.reload(); await page.waitForTimeout(2500);
  const m = page.getByRole('main');
  console.log('RADIOS', (await m.getByRole('radio').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.closest('label')?.textContent || ''))).map((s) => s.replace(/\s+/g, ' ').trim()).join(' | '));
  console.log('UNITS', (await m.innerText()).replace(/\s+/g, ' ').match(/1\. เลือกหน่วยที่จะซื้อ.{0,120}/)?.[0]);
  await page.screenshot({ path: '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/multiunit-pdp.png' });
  await setPanel(lp, '15');
  await ctx.close();
});
});
