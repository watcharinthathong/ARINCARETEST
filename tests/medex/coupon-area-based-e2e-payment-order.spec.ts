import * as path from 'path';
import { fileURLToPath } from 'url';
import { test, expect, HIDE_DEBUGBAR_SCRIPT } from './fixtures.js';
import { MedExPaymentPage } from '../../pages/MedExPaymentPage.js';
import { AdminOrderManagementPage } from '../../pages/AdminOrderManagementPage.js';

/**
 * MedEx E2E: Area-Based Coupon เต็ม flow — ที่อยู่ → ใช้คูปองในตะกร้า → ชำระเงิน → Admin approve → ตรวจ Order
 * (กลุ่ม 7, TC-E2E-*) — อ้างอิง docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.7
 *
 * ⚠️ **ขอบเขตที่ตั้งใจ**: TC-APP, TC-MUT, TC-RES (กลุ่ม 2-4) ยืนยันแล้วว่าเงื่อนไข/auto-remove/sync ของ
 * คูปองในตะกร้าถูกต้องครบถ้วน — สิ่งที่ยังไม่เคยทดสอบเลยคือ **คูปองส่วนลดรอดจนถึงขั้นตอนชำระเงิน+อนุมัติ+
 * Order Detail จริงหรือไม่** (ยืนยันจาก grep: ไม่มีคำว่า "coupon" ใน `MedExPaymentPage.ts`/
 * `AdminOrderManagementPage.ts` เลย — เป็นจุดที่ไม่เคย verify มาก่อน) — สคริปต์นี้จึงรวม flow เดียวจบ
 * (สร้างที่อยู่ → apply คูปอง → จ่ายเงิน → admin approve → เช็ค "คูปองส่วนลด" ใน Order Detail ทั้ง 2 ฝั่ง)
 * แทนการแยกเป็น 11 เคสย่อยตามแผนเดิม เพราะหลายเคสซ้ำกับที่กลุ่ม 2-4 คุมไว้แล้ว
 *
 * ⚠️ คูปอง id=19429 เดิมหมดโควต้าจากใช้ซ้ำตลอดเซสชัน ใช้คูปองใหม่ id=19467 แทน (ดู qa-context.md Phase 4)
 * ⚠️ ต้องรัน headless:false + serial เหมือน `cart-payment-bank-transfer-e2e.spec.ts` (เหตุผลเดียวกันทุกประการ)
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';

const COUPON_CODE = 'QA-AREA-TAMBON-SRIPHUM-MUT02-1790056948339'; // Default=500, ต.ศรีภูมิ=1,500, ส่วนลด 100 บาท
const SRIPHUM_ADDRESS_TEXT = '5 ถนน ชัยภูมิ';
const TEST_PRODUCT = 'PONSTAN';
const SLIP_IMAGE = path.join(__dirname, '../../fixtures/test-image.jpg');

function todayDDMMYYYY(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

async function dismissNewCartModalIfPresent(page: import('@playwright/test').Page) {
  const newCartBtn = page.getByRole('button', { name: 'สร้างตะกร้าใหม่' });
  if (await newCartBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await newCartBtn.click();
    await page.waitForTimeout(1000);
  }
}

test.describe.serial('MedEx E2E: Area-Based Coupon → ชำระเงิน → Admin Approve → Order (กลุ่ม 7, TC-E2E-*)', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.use.isMobile === true, 'E2E flow นี้ทดสอบเฉพาะ Desktop เหมือน cart-payment-bank-transfer-e2e.spec.ts — เหตุผลเดียวกัน');
  });

  let cartRefNo = '';
  let orderRefNo = '';
  let netTotal = '';
  let couponDiscount = '';

  test('TC-E2E-CART-COUPON-01 + TC-E2E-PAYMENT-COUPON-01 — apply คูปองสำเร็จ → ชำระเงินจริงด้วยยอดหลังหักคูปอง', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    await medexPage.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT);
    expect(await medexPage.isDefaultShippingAddress(SRIPHUM_ADDRESS_TEXT)).toBe(true);

    await medexPage.gotoCartPage();
    await dismissNewCartModalIfPresent(medexPage.page);
    await medexPage.removeAllAppliedCoupons();

    const row = medexPage.cartPageRow(TEST_PRODUCT);
    if (!(await row.isVisible({ timeout: 3000 }).catch(() => false))) {
      await medexPage.goto();
      await medexPage.page.waitForTimeout(1000);
      await medexPage.addToCartWithQty(TEST_PRODUCT, 1600); // ~1,600 บาท ≥ 1,500 (ต.ศรีภูมิ)
      await dismissNewCartModalIfPresent(medexPage.page);
    } else {
      await medexPage.setCartPageQuantity(TEST_PRODUCT, 1600);
    }
    trackedProducts.push(TEST_PRODUCT);
    await medexPage.gotoCartPage();
    await medexPage.page.waitForTimeout(1000);

    // TC-E2E-CART-COUPON-01
    await medexPage.openCouponModalForProduct(TEST_PRODUCT);
    const condition = await medexPage.couponConditionText(COUPON_CODE);
    expect(condition).toContain('1,500 บาท');
    expect(condition).toContain('ต.ศรีภูมิ');

    const applyError = await medexPage.clickUseCodeAndGetError(COUPON_CODE);
    expect(applyError).toBe('');
    await medexPage.page.waitForTimeout(1500);
    const chips = await medexPage.couponChipTexts();
    expect(chips.some((c) => c.includes(COUPON_CODE))).toBe(true);

    // อ่านยอดสุทธิจริงหลังหักคูปอง (ห้าม hardcode — ราคาสินค้า/โปรโมชั่นอื่นอาจเปลี่ยนได้)
    const netTotalValue = await medexPage.cartSummaryValueForProduct(TEST_PRODUCT, 'ยอดสุทธิ');
    netTotal = netTotalValue.toFixed(2);
    const couponDiscountValue = await medexPage.cartSummaryValueForProduct(TEST_PRODUCT, 'คูปองส่วนลด');
    couponDiscount = Math.abs(couponDiscountValue).toFixed(2);
    console.log(`[TC-E2E] ยอดสุทธิหลังหักคูปอง = ${netTotal}, ส่วนลดคูปอง = ${couponDiscount}`);
    expect(couponDiscountValue).not.toBe(0);

    // TC-E2E-PAYMENT-COUPON-01
    await medexPage.selectAllInCart();
    await expect(medexPage.payButton).toBeEnabled();
    await medexPage.payButton.click();
    await medexPage.page.waitForLoadState('networkidle').catch(() => {});
    await medexPage.page.waitForTimeout(1500);
    await expect(medexPage.page).toHaveURL(/\/companies\/marketplace\/payment/);

    const payment = new MedExPaymentPage(medexPage.page);
    await expect(payment.orderRefLabel).toBeVisible();
    const ref = await payment.getOrderRef();
    expect(ref).toBeTruthy();
    orderRefNo = ref ?? '';

    await payment.selectBankTransferTab();
    await payment.fillBankTransferEvidence({
      dateDDMMYYYY: todayDDMMYYYY(),
      hour: '12',
      minute: '0',
      amount: netTotal,
      filePath: SLIP_IMAGE,
    });
    await payment.submitBankTransferEvidence();
    await expect(payment.pendingReviewMessage).toBeVisible();

    await medexPage.page.goto('/companies/marketplace/order-management/cart', { waitUntil: 'domcontentloaded' });
    await medexPage.page.waitForLoadState('networkidle').catch(() => {});
    await medexPage.page.waitForTimeout(1200);
    const firstRowText = await medexPage.page.locator('table tbody tr').first().innerText();
    const refMatch = firstRowText.match(/LC-[\w-]+/);
    expect(refMatch).toBeTruthy();
    cartRefNo = refMatch ? refMatch[0] : '';
    console.log(`[TC-E2E] สร้างรายการ Ref No. = ${cartRefNo}, Order Ref = ${orderRefNo}`);
  });

  test('TC-E2E-ORDER-COUPON-01 — Admin approve แล้ว Order Detail แสดงส่วนลดคูปองถูกต้อง', async ({ page }) => {
    test.skip(!cartRefNo, 'ต้องรันเทสก่อนหน้าสำเร็จก่อนเพื่อสร้าง Ref No.');

    await page.addInitScript(HIDE_DEBUGBAR_SCRIPT);
    const admin = new AdminOrderManagementPage(page);
    await admin.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
    await admin.gotoCartList(ADMIN_BASE_URL);

    await admin.changeCartPaymentStatus(
      cartRefNo,
      'ชำระเงิน',
      `ทดสอบอนุมัติ Area-Based Coupon E2E ผ่าน Playwright automation (${new Date().toISOString()})`,
    );

    await admin.gotoOrderList(ADMIN_BASE_URL);
    const orderFound = await admin.hasRow(orderRefNo);
    expect(orderFound).toBeTruthy();

    await admin.openDetail(orderRefNo);
    await expect(page).toHaveURL(/\/arinlink\/order-management\/order\/\d+/);
    await expect(admin.orderDetailPaymentStatusDropdown).toContainText('ชำระเงิน');
    // ⚠️ เทียบเป็นตัวเลข ไม่ใช่ string — หน้า Admin แสดงคั่นหลักพัน (1,560.00) ต่างจาก netTotal ที่เก็บแบบ
    // ไม่มี comma (1560.00) จาก toFixed(2)
    expect(await admin.summaryValueNumber('ยอดสุทธิ')).toBeCloseTo(parseFloat(netTotal), 2);

    // ✅ จุดที่ไม่เคยมีใคร verify มาก่อน — ส่วนลดคูปองต้องปรากฏถูกต้องใน Order Detail ฝั่ง Admin จริง
    const couponDiscountOnOrder = await admin.summaryValueNumber('คูปองส่วนลด');
    console.log(`[TC-E2E-ORDER-COUPON-01] คูปองส่วนลดใน Admin Order Detail = ${couponDiscountOnOrder}`);
    expect(Math.abs(couponDiscountOnOrder).toFixed(2)).toBe(couponDiscount);
  });

  test('TC-E2E-ORDER-COUPON-02 — User Order Detail ก็แสดงส่วนลดคูปองตรงกับฝั่ง Admin', async ({
    loggedIn,
    medexPage,
  }) => {
    test.skip(!orderRefNo, 'ต้องรัน Admin approve สำเร็จก่อนให้ Order ถูกสร้าง');

    await medexPage.page.goto('/companies/marketplace/order-management/order', { waitUntil: 'domcontentloaded' });
    await medexPage.page.waitForLoadState('networkidle').catch(() => {});
    await medexPage.page.waitForTimeout(1200);

    const orderRow = medexPage.page.locator('tr').filter({ hasText: orderRefNo }).first();
    expect(await orderRow.isVisible({ timeout: 5000 }).catch(() => false)).toBeTruthy();
    await orderRow.locator('a[href*="/order-management/order/"]').first().click();
    await medexPage.page.waitForLoadState('networkidle').catch(() => {});
    await medexPage.page.waitForTimeout(1200);

    await expect(medexPage.page).toHaveURL(/\/order-management\/order\/\d+/);
    // ⚠️ เทียบเป็นตัวเลข ไม่ใช่ string — ยอด ≥ 1,000 มีคั่นหลักพันบนหน้านี้ ต่างจาก netTotal ที่ไม่มี comma
    const netTotalCellText = await medexPage.page.locator('tr').filter({ hasText: 'ยอดสุทธิ' }).locator('td').last().innerText();
    expect(parseFloat(netTotalCellText.replace(/,/g, ''))).toBeCloseTo(parseFloat(netTotal), 2);
    const couponCellText = await medexPage.page.locator('tr').filter({ hasText: 'คูปองส่วนลด' }).locator('td').last().innerText();
    expect(parseFloat(couponCellText.replace(/,/g, '').replace(/[^0-9.]/g, ''))).toBeCloseTo(parseFloat(couponDiscount), 2);
  });
});
