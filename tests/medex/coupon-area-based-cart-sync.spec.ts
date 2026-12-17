import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { MedExMarketplacePage } from '../../pages/MedExMarketplacePage.js';

/**
 * MedEx Marketplace: Cart Restore & Company Address Sync (กลุ่ม 4, TC-RES-*) — app-stg.arincare.com
 * อ้างอิง: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.4
 * ใช้คูปอง id=19467 (สร้างสำหรับ TC-MUT-02 — id=19429 เดิมหมดโควต้าแล้ว): Default=500 ทั่วประเทศ,
 * เรทเฉพาะ ต.ศรีภูมิ อ.เมืองเชียงใหม่=1,500
 *
 * ⚠️ ที่อยู่จัดส่ง default ต้องเป็น "5 ถนน ชัยภูมิ" (ต.ศรีภูมิ) เสมอเมื่อจบ suite นี้ (afterEach)
 * ⚠️ ใช้ "5 ถนน ชัยภูมิ" แทน "ศรีภูมิ" เฉยๆ กันไปแมตช์ที่อยู่ทดสอบอื่นที่มีคำว่า "ตำบลศรีภูมิ" ปนอยู่ในข้อความ
 * remark ด้วย (สร้างไว้ระหว่าง debug TC-WAT-02) — ดู qa-context.md
 * ⚠️ ใช้ "สีลม" แทนที่อยู่กรุงเทพ ไม่ใช่ "พระรามที่ 3" (แถวนั้น corrupt แล้ว — ดู qa-context.md Phase 4)
 */
const COUPON_CODE = 'QA-AREA-TAMBON-SRIPHUM-MUT02-1790056948339';
const SRIPHUM_ADDRESS_TEXT = '5 ถนน ชัยภูมิ';
const BANGKOK_ADDRESS_TEXT = 'สีลม';
const TEST_PRODUCT = 'PONSTAN';

async function loginMedEx(page: import('@playwright/test').Page) {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  await login.selectCompany(process.env.COMPANY_NAME ?? 'Arincare Pharmacy');
  await login.expectLoggedIn();
  await page.waitForTimeout(1000);
}

async function dismissNewCartModalIfPresent(page: import('@playwright/test').Page) {
  const newCartBtn = page.getByRole('button', { name: 'สร้างตะกร้าใหม่' });
  if (await newCartBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await newCartBtn.click();
    await page.waitForTimeout(1000);
  }
}

test.describe('MedEx: Cart Restore & Company Address Sync (กลุ่ม 4, TC-RES-*)', () => {
  test.afterEach(async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT).catch(() => {});
  });

  test('TC-RES-02 — แก้ที่อยู่บริษัทขณะมี Draft Order ค้าง (ไม่แตะตะกร้าเลย) → เงื่อนไขคูปอง sync ใหม่ทันที ไม่ใช้แคชเก่า', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await loginMedEx(page);

    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT);
    expect(await medex.isDefaultShippingAddress(SRIPHUM_ADDRESS_TEXT)).toBe(true);

    await medex.gotoCartPage();
    await page.waitForTimeout(1000);
    await dismissNewCartModalIfPresent(page);
    await medex.removeAllAppliedCoupons();

    const row = medex.cartPageRow(TEST_PRODUCT);
    if (!(await row.isVisible({ timeout: 3000 }).catch(() => false))) {
      await medex.goto();
      await page.waitForTimeout(1000);
      await medex.addToCartWithQty(TEST_PRODUCT, 800);
      await dismissNewCartModalIfPresent(page);
    } else {
      await medex.setCartPageQuantity(TEST_PRODUCT, 800);
    }
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const conditionBefore = await medex.couponConditionText(COUPON_CODE);
    expect(conditionBefore).toContain('1,500 บาท');
    expect(conditionBefore).toContain('ต.ศรีภูมิ');

    // แก้ที่อยู่บริษัท "โดยไม่แตะตะกร้าเลย" (ไม่ remove/re-add สินค้า, ไม่ apply คูปองใดๆ) — จำลอง Draft
    // Order ที่ค้างอยู่ระหว่างพนักงานแก้ที่อยู่บริษัทจากที่อื่น (เช่นหน้า address management คนละแท็บ)
    await medex.setDefaultShippingAddressByText(BANGKOK_ADDRESS_TEXT);
    expect(await medex.isDefaultShippingAddress(BANGKOK_ADDRESS_TEXT)).toBe(true);

    await medex.gotoCartPage();
    await page.waitForTimeout(1500);
    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const conditionAfter = await medex.couponConditionText(COUPON_CODE);
    expect(conditionAfter).toContain('500 บาท');
    expect(conditionAfter).toContain('พื้นที่ทั่วไป');
  });
});
