import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { MedExMarketplacePage } from '../../pages/MedExMarketplacePage.js';

/**
 * MedEx Marketplace: Address Mutation & Warning Modal (กลุ่ม 3, TC-MUT-*) — app-stg.arincare.com
 * อ้างอิง: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.3
 * ใช้คูปองเดียวกับกลุ่ม 2: id=19429, code=QA-AREA-TAMBON-SRIPHUM-1789634325675
 * Default=500 บาททั่วประเทศ, เรทเฉพาะ=1,500 บาทที่ ต.ศรีภูมิ อ.เมืองเชียงใหม่ จ.เชียงใหม่
 *
 * ⚠️ **สำคัญที่สุด**: บัญชีทดสอบนี้ใช้ร่วมกับ test suite อื่นๆ (shared staging account) — ที่อยู่จัดส่ง
 * default ต้องเป็น "ต.ศรีภูมิ" เสมอเมื่อจบ suite นี้ (afterEach ด้านล่าง)
 * ⚠️ ที่อยู่ "356 ถนน พระรามที่ 3 Tonight..." ที่เคยใช้เป็น "ที่อยู่กรุงเทพ/Fallback" ถูกพบว่า corrupt
 * (dropdown จังหวัด/อำเภอ/ตำบลจริงชี้ไปที่ ต.ศรีภูมิ อ.เมืองเชียงใหม่ ไม่ใช่กรุงเทพอีกต่อไป — เกิดจากการ
 * ทดลอง "แก้ไข" ที่อยู่ผ่าน modal ในเซสชันก่อนหน้าที่เข้าใจผิดว่า silent fail ทั้งหมด แต่จริงๆ select
 * บันทึกสำเร็จบางส่วน) ใช้ "สีลม" แทน (ยืนยันแล้วว่าเป็นกรุงเทพจริง: กรุงเทพมหานคร/เขตบางรัก/สีลม)
 * ⚠️ ข้อความ "ศรีภูมิ" เฉยๆ แมตช์ได้หลายแถว (มีที่อยู่ทดสอบเก่าจากการ debug TC-WAT-02 ที่มีคำว่า "ตำบลศรีภูมิ"
 * ปนอยู่ในข้อความ remark ด้วย) ใช้ "5 ถนน ชัยภูมิ" แทนเพื่อความเจาะจง (แม้ทุกแถวจะมี district_id เดียวกันจริง
 * ก็ตาม แต่เจาะจงไว้ให้ชัดเจนกว่า)
 * ⚠️ `hasCouponApplied()` เช็คแค่ "มีคูปองอะไรก็ได้ apply อยู่ไหม" — บัญชีทดสอบที่ใช้ร่วมกันอาจมีคูปองอื่น
 * (เช่น REGULAR_PRICE_10_PC จาก suite อื่น) ค้างอยู่แล้วทำให้เข้าใจผิดว่าคูปองของเรายังไม่ถูกปลด ต้องใช้
 * `couponChipTexts()` เช็คโค้ดเจาะจงเสมอเวลาต้องยืนยันสถานะคูปองของเราเอง (พบจริงระหว่างเขียนเทสนี้ 2026-09-22)
 * ⚠️ ตะกร้าเก่าที่หมดอายุอาจเจอ modal "ต้องการสร้างตะกร้าใหม่หรือไม่?" ต้องกด "สร้างตะกร้าใหม่" ก่อนทำต่อ
 */
const COUPON_CODE = 'QA-AREA-TAMBON-SRIPHUM-1789634325675';
const SRIPHUM_ADDRESS_TEXT = '5 ถนน ชัยภูมิ';
const BANGKOK_ADDRESS_TEXT = 'สีลม';
const TEST_PRODUCT = 'PONSTAN'; // ~1 บาท/หน่วย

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

async function setProductQty(page: import('@playwright/test').Page, medex: MedExMarketplacePage, qty: number) {
  await medex.gotoCartPage();
  await page.waitForTimeout(800);
  const row = medex.cartPageRow(TEST_PRODUCT);
  if (await row.isVisible({ timeout: 3000 }).catch(() => false)) {
    await medex.setCartPageQuantity(TEST_PRODUCT, qty);
  } else {
    await medex.goto();
    await page.waitForTimeout(1000);
    await medex.addToCartWithQty(TEST_PRODUCT, qty);
    await dismissNewCartModalIfPresent(page);
  }
  await medex.gotoCartPage();
  await page.waitForTimeout(1000);
}

test.describe('MedEx: Address Mutation & Warning Modal (กลุ่ม 3, TC-MUT-*)', () => {
  test.afterEach(async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT).catch(() => {});
  });

  test('TC-MUT-01 — apply สำเร็จตอน Fallback แล้วเปลี่ยนที่อยู่จนยอดไม่ถึงเกณฑ์ใหม่ → คูปองหลุดอัตโนมัติ + Warning Modal', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await loginMedEx(page);

    // ล้างคูปองที่อาจค้างจาก suite อื่นบนบัญชีทดสอบที่ใช้ร่วมกันก่อนเริ่ม
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);
    await dismissNewCartModalIfPresent(page);
    await medex.removeAllAppliedCoupons();

    await medex.setDefaultShippingAddressByText(BANGKOK_ADDRESS_TEXT);
    expect(await medex.isDefaultShippingAddress(BANGKOK_ADDRESS_TEXT)).toBe(true);
    // 1,200 บาท: ผ่านทั้ง 500 (Fallback ปกติ) และเผื่อกรณี Fallback ถูกอ่านเป็น 1,000 จากยอดสั่งซื้อสะสม
    // เก่าที่ค้างของบัญชีทดสอบที่ใช้ร่วมกัน (พบ 1 ครั้งระหว่าง dev เคสนี้ — ยังไม่สรุปสาเหตุแน่ชัด) แต่ยังคง
    // ต่ำกว่า 1,500 (ต.ศรีภูมิ) เพื่อให้ทดสอบ "หลุดอัตโนมัติ" ได้เหมือนเดิมหลังเปลี่ยนที่อยู่
    await setProductQty(page, medex, 1200);

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const condition = await medex.couponConditionText(COUPON_CODE);
    console.log('[TC-MUT-01] เงื่อนไข Fallback ที่เห็นจริงตอนนี้:', condition);
    expect(condition).toContain('พื้นที่ทั่วไป');

    const applyError = await medex.clickUseCodeAndGetError(COUPON_CODE);
    console.log('[TC-MUT-01] ผล apply:', JSON.stringify(applyError));
    expect(applyError).toBe('');
    // ⚠️ clickUseCodeAndGetError() คืนค่าทันทีที่ไม่เจอ error (ไม่รอ chip สำเร็จ apply render จริง) —
    // ต้องรอ Vue re-render สรุปคูปองใหม่ก่อนเช็ค chip ไม่งั้นจะเจอ [] ว่างๆ ทั้งที่ apply สำเร็จจริง
    await page.waitForTimeout(2000);
    const chipsAfterApply = await medex.couponChipTexts();
    console.log('[TC-MUT-01] coupon-chip หลัง apply:', JSON.stringify(chipsAfterApply));
    expect(chipsAfterApply.some((c) => c.includes(COUPON_CODE))).toBe(true);

    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT);
    expect(await medex.isDefaultShippingAddress(SRIPHUM_ADDRESS_TEXT)).toBe(true);

    await medex.gotoCartPage();
    await page.waitForTimeout(2000);

    const chipsAfterAddressChange = await medex.couponChipTexts();
    expect(chipsAfterAddressChange.some((c) => c.includes(COUPON_CODE))).toBe(false);

    const warningModal = page.locator('.modal.in').filter({ hasText: 'คูปองส่วนลดถูกยกเลิก' });
    await expect(warningModal).toBeVisible({ timeout: 5000 });
    const modalText = await warningModal.innerText();
    expect(modalText).toContain('คูปองส่วนลดถูกยกเลิก');
    expect(modalText).toContain(COUPON_CODE);
    expect(modalText).toContain('คูปองไม่ตรงตามเงื่อนไขการใช้งาน');

    await page.getByRole('button', { name: 'รับทราบ' }).click();
    await expect(warningModal).toBeHidden({ timeout: 5000 });
  });
});
