import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { MedExMarketplacePage } from '../../pages/MedExMarketplacePage.js';

/**
 * MedEx Marketplace: Regression — คูปองปกติ (ไม่เปิด Area-Based) (กลุ่ม 6, TC-REG-01) — app-stg.arincare.com
 * อ้างอิง: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.6
 * ใช้คูปองจริงที่มีอยู่แล้วในระบบ: REGULAR_PRICE_10_PC ("คูปอง 10% สินค้าราคาปกติ") — ยืนยันจาก modal จริงว่า
 * ยอดขั้นต่ำ = 0 บาท (ไม่ใช่ 500 บาทตามที่สมมติไว้ตอนแรกในแผนทดสอบ) และมี "เฉพาะออเดอร์ที่สั่งผ่าน Marketplace
 * เท่านั้น" เหมือนคูปอง Area-Based ทั่วไป (ไม่ใช่ property เฉพาะ Area-Based)
 *
 * ✅ ยืนยันแล้วว่า Expected Result เดิมในแผนทดสอบถูกต้อง: คูปองปกติใช้ได้แม้ไม่มีที่อยู่จัดส่งเลย (ไม่เจอ
 * ข้อความ "กรุณาระบุที่อยู่จัดส่ง" ใดๆ) — ระหว่างพัฒนาเทสนี้เคยเข้าใจผิดว่าต้องมีที่อยู่ก่อน เพราะบั๊ก card-
 * matching เดิม (ดูข้อ 1 ด้านล่าง) ทำให้กดผิดไปโดนการ์ดคูปอง Area-Based ใบอื่นที่ต้องการที่อยู่จริง ไม่ใช่
 * REGULAR_PRICE_10_PC — หลังแก้บั๊กแล้วยืนยันว่า REGULAR_PRICE_10_PC ไม่แคร์เรื่องที่อยู่เลยจริงๆ
 * ⚠️ **พบและแก้บั๊ก 3 จุดใน `MedExMarketplacePage.ts` ระหว่างพัฒนาเทสนี้** (บัญชีทดสอบสะสมคูปองทดสอบเก่านับสิบ
 * ใบตลอดเซสชัน ทำให้โมดัลมีหลายการ์ดพร้อมกันเป็นครั้งแรก เผยบั๊ก scoping ที่ไม่เคยเจอตอนมีแค่ 1-2 การ์ด):
 * 1. `clickUseCodeAndGetError()` เดิมหาการ์ดด้วย `.filter({hasText})` แบบกว้างๆ บน `div` แล้ว `.last()` —
 *    ผิดพลาดเมื่อมีหลายการ์ด ไปกดปุ่มผิดใบ — เปลี่ยนเป็นหา index ของปุ่ม "ใช้โค้ด" ที่อยู่ใน card เดียวกับ
 *    ข้อความ "code : {couponCode}" ผ่าน `page.evaluate` แทน
 * 2. Locator รวม `'.modal.in .modal-body, .modal-body'` (CSS union) ไปแมตช์ `.modal-body` เก่าที่ค้างใน DOM
 *    (เจอจริง 17 ตัว) ทำให้ `.first()` ได้ modal-body ที่ไม่มีปุ่มเลย — ต้องใช้ `.modal.in .modal-body` ที่
 *    เจาะจงกว่าก่อนเสมอ
 * 3. การหา error หลังคลิกแบบ page-wide (`getByText(...).first()`) ไปเจอ error ของคูปอง "ใบอื่น" ที่ error
 *    ค้างอยู่ก่อนแล้ว (ไม่เกี่ยวกับคูปองที่เพิ่งกด) — ต้อง scope ด้วย anchor ข้อความ "code : {couponCode}" แทน
 */
const COUPON_CODE = 'REGULAR_PRICE_10_PC';
const NO_ADDRESS_COMPANY = 'ร้านยาที่อยู่ทดสอบใหม่';
const SRIPHUM_ADDRESS_TEXT = '5 ถนน ชัยภูมิ';
const BANGKOK_ADDRESS_TEXT = 'สีลม';
const TEST_PRODUCT = 'PONSTAN';

async function dismissNewCartModalIfPresent(page: import('@playwright/test').Page) {
  const newCartBtn = page.getByRole('button', { name: 'สร้างตะกร้าใหม่' });
  if (await newCartBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await newCartBtn.click();
    await page.waitForTimeout(1000);
  }
}

test.describe('MedEx: Regression — คูปองปกติไม่เปิด Area-Based (กลุ่ม 6, TC-REG-01)', () => {
  test.afterEach(async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT).catch(() => {});
  });

  test('TC-REG-01 — คูปองปกติทำงานเหมือนเดิมทุกกรณี ไม่ถูกกระทบจาก Area-Based feature', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    const login = new LoginPage(page);
    await login.goto();
    await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');

    console.log('=== ขั้นที่ 1: บริษัทไม่มีที่อยู่จัดส่งเลย → คูปองปกติต้องยังใช้ได้ปกติ (ไม่แคร์เรื่องที่อยู่) ===');
    await login.selectCompany(NO_ADDRESS_COMPANY);
    await page.waitForTimeout(1500);
    await medex.goto();
    await page.waitForTimeout(1000);
    await medex.addToCartWithQty(TEST_PRODUCT, 600);
    await dismissNewCartModalIfPresent(page);
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);
    await medex.removeAllAppliedCoupons();

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const conditionNoAddress = await medex.couponConditionText(COUPON_CODE);
    expect(conditionNoAddress).toContain('0 บาท'); // ไม่มีวงเล็บชื่อพื้นที่ปน (คูปองปกติไม่ผูกกับพื้นที่)

    const errorNoAddress = await medex.clickUseCodeAndGetError(COUPON_CODE);
    expect(errorNoAddress).toBe(''); // ใช้ได้ปกติ ไม่มี error เรื่องที่อยู่เลย
    expect(errorNoAddress).not.toContain('กรุณาระบุที่อยู่จัดส่ง');
    await page.waitForTimeout(1500);
    const chipsNoAddress = await medex.couponChipTexts();
    expect(chipsNoAddress.some((c) => c.includes(COUPON_CODE))).toBe(true);
    await medex.removeAllAppliedCoupons(); // ล้างก่อนไปขั้นถัดไป กันปนเปื้อนข้าม company

    console.log('=== ขั้นที่ 2: สลับไปบริษัทที่มีที่อยู่ → ใช้คูปองได้ปกติ ===');
    await page.goto((process.env.BASE_URL ?? 'https://app-stg.arincare.com') + '/companies/lbeIdC5mld', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await login.selectCompany('Arincare Pharmacy');
    await page.waitForTimeout(1500);

    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT);
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);
    await dismissNewCartModalIfPresent(page);
    await medex.removeAllAppliedCoupons();
    const row = medex.cartPageRow(TEST_PRODUCT);
    if (!(await row.isVisible({ timeout: 3000 }).catch(() => false))) {
      await medex.goto();
      await page.waitForTimeout(1000);
      await medex.addToCartWithQty(TEST_PRODUCT, 600);
      await dismissNewCartModalIfPresent(page);
    } else {
      await medex.setCartPageQuantity(TEST_PRODUCT, 600);
    }
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const errorWithAddress = await medex.clickUseCodeAndGetError(COUPON_CODE);
    expect(errorWithAddress).toBe('');
    await page.waitForTimeout(1500);
    const chipsAfterApply = await medex.couponChipTexts();
    expect(chipsAfterApply.some((c) => c.includes(COUPON_CODE))).toBe(true);

    console.log('=== ขั้นที่ 3: เปลี่ยนที่อยู่ไปที่อื่น → คูปองปกติต้องไม่หลุด (ต่างจาก Area-Based) ===');
    await medex.setDefaultShippingAddressByText(BANGKOK_ADDRESS_TEXT);
    await medex.gotoCartPage();
    await page.waitForTimeout(1500);
    const chipsAfterAddressChange = await medex.couponChipTexts();
    expect(chipsAfterAddressChange.some((c) => c.includes(COUPON_CODE))).toBe(true);
  });
});
