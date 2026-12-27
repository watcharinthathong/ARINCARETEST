import { test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { useLoggedIn } from '../auth.js';
import { openCart, B, main, cartLines } from '../cart-helpers.js';
import { dbQuery } from '../db.js';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
test.describe('p', () => { useLoggedIn();
test('draft order to payment page (no pay)', async ({ page }) => {
  test.setTimeout(200_000);
  await openCart(page);
  await page.waitForTimeout(2500);
  console.log('LINES', JSON.stringify(await cartLines(page)));
  const tax = page.getByRole('checkbox', { name: 'ที่อยู่ในการออกใบกำกับภาษี' });
  if (await tax.isChecked()) await tax.uncheck();
  await page.waitForTimeout(1000);
  await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${B}` }).check();
  await page.waitForTimeout(2500);
  console.log('NOTE-CART', (await main(page).innerText()).includes('QA-MXV2-NOTE'));
  await page.getByRole('button', { name: /^ชำระเงิน 1 ร้าน/ }).click();
  await page.waitForTimeout(2500);
  const dlg = page.getByRole('dialog');
  if (await dlg.count()) {
    console.log('DLG', (await dlg.first().innerText()).replace(/\s+/g, ' ').slice(0, 400));
    await page.screenshot({ path: OUT + 'note-dialog.png', fullPage: true });
  }
  await page.waitForURL(/\/payment\?/, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  console.log('URL', page.url());
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  console.log('NOTE-PAY', body.includes('QA-MXV2-NOTE'), body.match(/.{0,80}QA-MXV2-NOTE.{0,80}/)?.[0] ?? '');
  await page.screenshot({ path: OUT + 'pay-note.png', fullPage: true });
  writeFileSync(OUT + 'pay-note.yml', await page.locator('body').ariaSnapshot());
  const c = new URL(page.url()).searchParams.get('c');
  if (c) console.log('DB', JSON.stringify(await dbQuery('select c.id,c.reference_code,c.payment_status,c.current_status_id,c.expired_at,o.id oid,o.reference_code oref,o.current_status_id os from link_carts c left join link_orders o on o.link_cart_id=c.id where c.id=?', [c])));
});
});
