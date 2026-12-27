import { test } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
test.describe('restore probe', () => {
  useLoggedIn();
  test('click restore and dump', async ({ page }) => {
    test.setTimeout(120000);
    page.on('dialog', (d) => console.log('NATIVE', d.message()));
    page.on('response', (r) => { if (r.request().method() === 'POST') console.log('POST', r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 100), r.status()); });
    await new MedExV2Page(page).goto('/order-management/cart');
    await page.getByRole('tablist', { name: 'กรองตามสถานะการชำระเงิน' }).getByRole('tab', { name: /^ทั้งหมด/ }).click();
    const box = page.getByRole('searchbox', { name: 'ค้นหาประวัติตะกร้าสินค้า' });
    await box.fill('LC-261225-GVLWE'); await box.press('Enter');
    await page.waitForTimeout(2500);
    const btn = page.getByRole('button', { name: /กู้คืนตะกร้า/ }).first();
    console.log('BTN', await btn.count(), await btn.isEnabled().catch(() => '?'));
    await btn.click();
    await page.waitForTimeout(2500);
    console.log('DLG', (await page.getByRole('dialog').or(page.getByRole('alertdialog')).allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 400));
    console.log('DLG BTNS', (await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button').allInnerTexts()).join(' | '));
    console.log('URL', page.url());
    await page.screenshot({ path: 'results/medex-v2/probe-restore.png', fullPage: false });
  });
});
