import { test } from '@playwright/test';
import { useLoggedIn } from '../auth.js';
import { main, openCart, cartLines, N, qty } from '../cart-helpers.js';
test.describe('tick', () => {
  useLoggedIn();
  test('tick B at 290 / 300', async ({ page }) => {
    test.setTimeout(300000);
    for (const n of [29, 30]) {
      await openCart(page);
      if ((await cartLines(page))[N.BLO] !== n) await qty(page, N.BLO, n);
      await openCart(page);
      await page.waitForTimeout(1500);
      const lab = main(page).getByText('ชำระร้านนี้', { exact: true }).nth(1);
      const box = main(page).locator('label').filter({ hasText: 'ชำระร้านนี้' }).nth(1).locator('input');
      console.log('BOX', n, 'count', await box.count(), 'disabled', await box.isDisabled().catch(() => '?'));
      await lab.click().catch((e) => console.log('click err', String(e).slice(0, 100)));
      await page.waitForTimeout(2000);
      const all = (await main(page).innerText()).replace(/\s+/g, ' ');
      const go = main(page).getByRole('button', { name: /ดำเนินการสั่งซื้อ/ }).first();
      console.log('TICK', n, 'checked', await box.isChecked().catch(() => '?'), all.match(/สรุปการชำระ · \d+ ร้าน/)?.[0], 'go', await go.isEnabled().catch(() => '?'), '|', (all.match(/[^.]{0,20}ขั้นต่ำ[^.]{0,60}/g) ?? []).filter((x) => !/ส่งฟรี|คูปอง|ซื้อสินค้าครบ/.test(x)).join(' / '), '|', (await page.getByRole('dialog').allInnerTexts()).join(' ').replace(/\s+/g, ' ').slice(0, 200));
      await page.screenshot({ path: `results/medex-v2/tick-${n}.png`, fullPage: true });
      if (await box.isChecked().catch(() => false)) { await lab.click(); await page.waitForTimeout(1500); }
      for (const b of ['ตกลง', 'รับทราบ', 'ปิด']) { const x = page.getByRole('dialog').getByRole('button', { name: b }); if (await x.count()) await x.first().click().catch(() => {}); }
    }
    await openCart(page);
    console.log('FINAL', JSON.stringify(await cartLines(page)), 'B checked', await main(page).locator('label').filter({ hasText: 'ชำระร้านนี้' }).nth(1).locator('input').isChecked().catch(() => '?'));
  });
});
