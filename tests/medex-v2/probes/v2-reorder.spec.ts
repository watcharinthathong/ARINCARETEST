import { test } from '@playwright/test';
import { useLoggedIn } from '../auth.js';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { openCart, main, cartLines } from '../cart-helpers.js';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
test.describe('p', () => { useLoggedIn();
test('reorder uses current price', async ({ page }) => {
  test.setTimeout(240_000);
  const v2 = new MedExV2Page(page);
  await v2.goto('/order-management/order/4721');
  await page.waitForTimeout(3000);
  console.log('OLD', (await main(page).innerText()).replace(/\s+/g, ' ').match(/ACCUPRIL.{0,80}/)?.[0]);
  await page.getByRole('button', { name: 'สั่งซื้อซ้ำ' }).click();
  await page.waitForTimeout(3000);
  const dlg = page.getByRole('dialog');
  if (await dlg.count()) {
    console.log('DLG', (await dlg.first().innerText()).replace(/\s+/g, ' ').slice(0, 400));
    await page.screenshot({ path: OUT + 'reorder-dlg.png', fullPage: true });
    const go = dlg.first().getByRole('button', { name: /เพิ่ม|ยืนยัน|ตะกร้า|สั่งซื้อซ้ำ/ });
    if (await go.count()) { await go.last().click(); await page.waitForTimeout(3000); }
  }
  console.log('URL', page.url());
  await openCart(page); await page.waitForTimeout(3000);
  console.log('LINES', JSON.stringify(await cartLines(page)));
  const t = (await main(page).innerText()).replace(/\s+/g, ' ');
  console.log('CART-ACC', t.match(/ACCUPRIL 10MG.{0,160}/)?.[0]);
  await page.screenshot({ path: OUT + 'reorder-cart.png', fullPage: true });
  const del = main(page).getByRole('button', { name: "ลบ ACCUPRIL 10MG.14'S. ออกจากตะกร้า", exact: true });
  if (await del.count()) {
    await del.first().click(); await page.waitForTimeout(1500);
    const conf = page.getByRole('dialog').getByRole('button', { name: /ลบ|ยืนยัน/ });
    if (await conf.count()) await conf.first().click();
    await page.waitForTimeout(2500); await page.reload(); await page.waitForTimeout(2500);
  }
  console.log('FINAL', JSON.stringify(await cartLines(page)));
});
});
