import { test, expect, type Page } from '@playwright/test';
import * as fs from 'fs';
import { LoginPage } from '../../pages/LoginPage.js';
import { MedExMarketplacePage } from '../../pages/MedExMarketplacePage.js';
import { AdminCouponPage } from '../../pages/AdminCouponPage.js';

/**
 * Repro: กู้ตะกร้าที่หมดอายุ → คูปองถูกถอดออกอัตโนมัติ แต่ coupon_prorated_discount_amount ใน link_order_details ไม่ถูกเคลียร์
 * ขั้นตอน (ระหว่าง phase ทำนอก Playwright — ดู memory reference-medex-cart-expire):
 *   RST=1  → สร้างคูปอง + ใส่ตะกร้า 2 รายการ + ใช้คูปอง
 *   (DB) UPDATE link_carts.expired_at เฉพาะตะกร้านี้ → (ssh stgapi) php artisan marketplace:clear-unpaid-expired-carts
 *   RST=2  → เปิดตะกร้า → กด "กู้ข้อมูลตะกร้า" → เก็บหน้าจอ/คูปอง/ยอด
 * รัน: RST=1 HEADLESS=true npx playwright test cart-restore-coupon-prorate --project=chromium
 */
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const DIR = 'docs/cart-restore-prorate';
const STATE = `${DIR}/state.json`;
const readState = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const writeState = (patch: object) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ ...readState(), ...patch }, null, 2));
};
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
const LINES = [['PONSTAN', 600], ['PEPPERMINT FIELD INHALER', 3]] as const;

// staging บล็อก UA ที่มี HeadlessChrome (ดู memory project-stg-waf-headless-block)
test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
test.describe.configure({ mode: 'serial' });

async function loginApp(page: Page) {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  // แบบสอบถามความพึงพอใจรายเดือน ("คิดเห็นอย่างไรบ้างเกี่ยวกับบริการของเรา") บังหน้าเลือกร้าน
  const feedback = page.locator('.modal.in').filter({ hasText: 'ส่ง Feedback' });
  if (await feedback.isVisible({ timeout: 3000 }).catch(() => false)) {
    await feedback.getByRole('button', { name: 'ปิด', exact: true }).click();
    await feedback.waitFor({ state: 'hidden' }).catch(() => {});
  }
  await login.selectCompany(process.env.RST_COMPANY ?? 'Watcharin TestTest');
  await page.waitForTimeout(1500);
}

async function snapshot(page: Page, medex: MedExMarketplacePage, name: string) {
  await page.screenshot({ path: `${DIR}/${name}.png`, fullPage: true });
  return {
    chips: await medex.couponChipTexts().catch(() => []),
    coupon: await medex.cartSummaryValueForProduct('PONSTAN', 'คูปองส่วนลด').catch(() => null),
    net: await medex.cartSummaryValueForProduct('PONSTAN', 'ยอดสุทธิ').catch(() => null),
  };
}

test.describe('MedEx: กู้ตะกร้าหมดอายุ + คูปอง prorate', () => {
  test('RST-1 — คูปองใหม่ −90 + ตะกร้า 2 รายการ + ใช้คูปอง', async ({ page, browser }) => {
    test.skip(process.env.RST !== '1', 'RST=1');
    test.setTimeout(300_000);
    let code = readState().couponCode as string | undefined;
    if (!code) {
      code = `QA-RST-${Date.now().toString().slice(-6)}`;
      const admin = await browser.newPage();
      const coupon = new AdminCouponPage(admin);
      await coupon.login(ADMIN, process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
      await coupon.gotoCreate(ADMIN);
      await coupon.fillStep1({ name: `${code} ลด 90 บาท (QA กู้ตะกร้า)`, code, validFrom: today(), expireAt: '2026-12-31' });
      await coupon.clickNext();
      await coupon.clickNext();
      await coupon.setDefaultMinAmount(1);
      await coupon.clickNext();
      await admin.locator('input[type="radio"][name="couponType"]').first().check({ force: true });
      await coupon.setOrderDiscount(90, 'บาท');
      await coupon.clickNext();
      await coupon.clickNext();
      await coupon.clickComplete();
      await admin.waitForTimeout(1500);
      await admin.close();
      writeState({ couponCode: code });
    }

    const medex = new MedExMarketplacePage(page);
    await loginApp(page);
    const newCart = () => page.getByRole('button', { name: 'สร้างตะกร้าใหม่' }).click({ timeout: 2000 }).catch(() => {});
    await medex.gotoCartPage();
    await newCart();
    await medex.removeAllAppliedCoupons();
    // เคลียร์ตะกร้าให้ว่างก่อน (ของค้างจากรอบก่อน)
    const rows = page.locator('.item-main-row');
    for (let i = 0; i < 10 && (await rows.count()) > 0; i++) {
      await rows.first().locator('svg').last().click();
      await page.getByRole('button', { name: /ตกลง|ยืนยัน/ }).first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(1500);
    }
    for (const [name, qty] of LINES) {
      if (await medex.cartPageRow(name).isVisible({ timeout: 3000 }).catch(() => false)) {
        await medex.setCartPageQuantity(name, qty);
      } else {
        await medex.goto();
        await medex.addToCartWithQty(name, qty);
        await newCart();
      }
      await medex.gotoCartPage();
      await page.waitForTimeout(1000);
    }
    await medex.openCouponModalForProduct('PONSTAN');
    expect(await medex.clickUseCodeAndGetError(code), 'ใส่คูปองไม่ได้').toBe('');
    await page.waitForTimeout(2000);
    const before = await snapshot(page, medex, '1-cart-with-coupon');
    writeState({ before });
    expect(Math.abs(before.coupon ?? 0)).toBeCloseTo(90, 2);
  });

  test('RST-2 — เปิดตะกร้าหลังหมดอายุ → กดกู้ข้อมูลตะกร้า', async ({ page }) => {
    test.skip(process.env.RST !== '2', 'RST=2');
    test.setTimeout(180_000);
    const medex = new MedExMarketplacePage(page);
    await loginApp(page);
    // หน้า "การซื้อของฉัน" › รายการตะกร้า: ตะกร้าหมดอายุล่าสุดมีปุ่ม "กู้คืนตะกร้าสินค้า" (เฉพาะตอนไม่มีตะกร้า active)
    const ref = process.env.RST_REF ?? '';
    await page.goto('/companies/marketplace/order-management/cart');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${DIR}/2-my-purchase.png` });
    const row = page.locator('tr').filter({ hasText: ref });
    await row.getByText('กู้คืนตะกร้าสินค้า').click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${DIR}/2b-restore-modal.png` });
    const restore = page.getByRole('button', { name: 'กู้ข้อมูลตะกร้า' });
    await expect(restore, 'ไม่เจอ modal กู้ตะกร้า').toBeVisible({ timeout: 10000 });
    await restore.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${DIR}/3-after-restore-click.png`, fullPage: true });
    const popupText = await page.locator('[role="dialog"], .modal.show, .swal2-popup').allInnerTexts().catch(() => []);
    await page.getByRole('button', { name: /ตกลง|ปิด|รับทราบ/ }).first().click({ timeout: 3000 }).catch(() => {});
    await medex.gotoCartPage();
    await page.waitForTimeout(2000);
    const after = await snapshot(page, medex, '4-cart-after-restore');
    writeState({ after: { ...after, popupText } });
  });
});
