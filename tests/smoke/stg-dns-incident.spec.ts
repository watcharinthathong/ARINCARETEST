/**
 * Smoke หลังเหตุโดเมนโดน hijack (11/12/2026) — staging เท่านั้น
 * pin DNS ไป IP จริง เพื่อไม่ให้ browser หลุดไปเซิร์ฟเวอร์ผู้โจมตีผ่าน resolver ที่ cache NS ปลอมอยู่
 * ⚠️ เทส POS สร้างบิลขายจริงในร้าน Watcharin TestTest สาขาสำนักงานใหญ่
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';
import { adminLogin } from '../../pages/adminLogin.js';

const OUT = 'results/stg-dns-incident';
fs.mkdirSync(OUT, { recursive: true });
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });

const PIN = ['app-stg', 'pos-stg', 'admin-stg', 'link-stg', 'api-stg', 'api2-stg', 'datamerging-api-stg', 'third-party-services-api-stg']
  .map((h) => `MAP ${h}.arincare.com 52.221.135.115`).join(',');
test.use({ launchOptions: { args: [`--host-resolver-rules=${PIN}`] } });

test('SMK-ADMIN admin login + หน้า cart ArinLink', async ({ page }) => {
  const base = process.env.ADMIN_BASE_URL!;
  await adminLogin(page, base, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await expect(page).not.toHaveURL(/\/login/);
  const res = await page.goto(`${base}/arinlink/order-management/cart`, { waitUntil: 'networkidle' });
  expect(res?.status()).toBeLessThan(400);
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.locator('table, .table').first()).toBeVisible();
  await shot(page, 'admin-arinlink-cart');
});

test('SMK-POS ขายเงินสด + พิมพ์ใบเสร็จ + เปิดดูวิธีชำระ QR', async ({ page, context }) => {
  test.setTimeout(240_000);
  let ref = '';
  page.on('response', async (res) => {
    if (res.request().method() === 'POST' && /pos\/sales-receipts$/.test(new URL(res.url()).pathname))
      ref = (await res.text().catch(() => '')).match(/"reference_code"\s*:\s*"([^"]+)"/)?.[1] ?? ref;
  });
  const pos = new PosRegisterPage(page);
  await pos.goto();
  await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });

  const addToCart = async () => {
    const search = page.locator('[placeholder="ค้นหาสินค้า (ctrl + Q)"]').first();
    await search.click();
    await search.type("BILAXTEN 20 MG TABLETS 10'S", { delay: 60 });
    await page.waitForTimeout(800);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2000);
    await page.locator('button:has-text("ลงตะกร้า")').first().click();
    await page.waitForTimeout(1200);
    const unit = page.locator('button:has-text("แผง")').first();
    if (await unit.isVisible().catch(() => false)) { await unit.click(); await page.waitForTimeout(500); }
    await page.locator('button:has-text("ลงตะกร้า")').last().click();
    await page.waitForTimeout(1200);
    const close = page.locator('.modal.show button.close, .modal.show [aria-label="Close"]').first();
    if (await close.isVisible().catch(() => false)) { await close.click(); await page.waitForTimeout(800); }
    await page.locator('button.checkout-button, button:has-text("ชำระเงิน")').first().click();
    await page.waitForTimeout(2000);
    const warn = page.locator('.modal:has-text("คำเตือน") input[type="text"]').first();
    if (await warn.isVisible().catch(() => false)) {
      await warn.fill('QA smoke หลังเหตุ DNS');
      await page.locator('.modal:has-text("คำเตือน") button:has-text("บันทึก")').first().click();
      await page.waitForTimeout(1500);
    }
    const skip = page.locator('button:has-text("ข้าม")').first();
    if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1500); }
    const summary = page.locator('.modal.show:has-text("สรุปยอด")');
    await expect(summary).toBeVisible();
    return summary;
  };

  // 1) ขายเงินสด
  const summary = await addToCart();
  await shot(page, 'pos-summary');
  fs.writeFileSync(`${OUT}/pos-payment-buttons.txt`, (await summary.locator('button, label, a').allInnerTexts()).map((t) => t.trim()).filter(Boolean).join('\n'));
  await summary.locator('button:has-text("1000 ฿")').click();
  await summary.locator('button.btn-primary:has-text("ชำระเงิน")').click();
  await expect(page.locator('text=บันทึกรายการขายเสร็จสิ้น')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => ref).not.toBe('');
  await shot(page, 'pos-cash-done');
  await page.locator('button:has-text("ทำรายการต่อไป")').first().click();
  await page.waitForTimeout(1200);

  // 2) พิมพ์ใบเสร็จจากรายการบิล
  await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
  const row = page.locator('tr', { hasText: ref }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  const [slip] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
  await slip.waitForLoadState();
  await expect(slip.locator('body')).toContainText(ref);
  await slip.screenshot({ path: `${OUT}/pos-receipt.png`, fullPage: true });
  fs.writeFileSync(`${OUT}/pos-sale.json`, JSON.stringify({ ref, rowText: (await row.innerText()).replace(/\s+/g, ' ') }, null, 2));
  await slip.close();
});

test('SMK-POS-REPRINT พิมพ์ใบเสร็จซ้ำบิลเก่า (บิลใหม่ค้างซิงค์)', async ({ page, context }) => {
  const ref = 'SR261130-155645894';
  const pos = new PosRegisterPage(page);
  await pos.goto();
  await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
  await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
  const row = page.locator('tr', { hasText: ref }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  const [slip] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
  await slip.waitForLoadState();
  await expect(slip.locator('body')).toContainText(ref);
  await slip.screenshot({ path: `${OUT}/pos-receipt-reprint.png`, fullPage: true });
});
