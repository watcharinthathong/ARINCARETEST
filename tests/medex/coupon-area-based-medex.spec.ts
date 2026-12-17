import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { MedExMarketplacePage } from '../../pages/MedExMarketplacePage.js';

/**
 * MedEx Marketplace: การแสดงผล/ใช้คูปอง Area-Based Minimum Amount — app-stg.arincare.com
 * อ้างอิง: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.2 (กลุ่ม 2, TC-APP-*)
 * ใช้คูปองจริงที่ยืนยันแล้วว่า config ถูกต้อง 100%: id=19429, code=QA-AREA-TAMBON-SRIPHUM-1789634325675
 * Default=500 บาททั่วประเทศ, เรทเฉพาะ=1,500 บาทที่ ต.ศรีภูมิ อ.เมืองเชียงใหม่ จ.เชียงใหม่ (ดู qa-context.md)
 *
 * ⚠️ **สำคัญที่สุด**: บัญชีทดสอบนี้ใช้ร่วมกับ test suite อื่นๆ ในโปรเจกต์ (shared staging account) —
 * ที่อยู่จัดส่ง default ต้องเป็น "ต.ศรีภูมิ" เสมอเมื่อจบ suite นี้ เพราะเทสอื่น (เช่น TC-ADM-05B) อาจ assume
 * ค่านี้ไว้ — ทุก test ที่เปลี่ยนที่อยู่ต้อง set กลับเป็น ต.ศรีภูมิ ก่อนจบเทส (ดู afterEach ด้านล่าง)
 * ⚠️ ตะกร้าเป็น server-side persistent state ข้ามเซสชัน — ห้ามสมมติว่าตะกร้าว่างเปล่าตอนเริ่มเทส
 * ⚠️ ต้องเรียก `medex.goto()` ก่อน `searchProduct()`/`addToCartWithQty()` เสมอ — ถ้าอยู่หน้าอื่น (เช่นหน้า
 * address) มาก่อน `#product-search` จะหาไม่เจอ
 * ⚠️ ปุ่ม "ใช้โค้ด" ไม่ถูก disable ล่วงหน้าแม้ยอดไม่ถึงเกณฑ์ — ระบบ validate ตอนคลิกแล้วโชว์ error inline
 * ในการ์ดคูปองนั้นแทน ("ไม่สามารถใช้งานคูปองได้เนื่องจาก : ...")
 * ⚠️ **ถ้าคูปองเคย apply สำเร็จกับกลุ่มผู้ขายใดมาก่อน** ลิงก์ "เลือกคูปองส่วนลด" ของกลุ่มนั้นจะหายไป กลายเป็น
 * coupon-chip badge + ปุ่มลบ (`button.coupon-remove-btn[title="ลบคูปอง"]`) แทน — ผู้ใช้ชี้ให้เห็นว่าต้องกด
 * ปุ่มนี้ก่อนถึงจะมี "เลือกคูปองส่วนลด" กลับมาให้กด — `openCouponModalForProduct()` เรียก
 * `removeAllAppliedCoupons()` อัตโนมัติก่อนเปิด modal เสมอ (ลบทุกกลุ่มไปเลย ไม่ scope เฉพาะกลุ่มเดียว)
 * ⚠️ **หน้าตะกร้าเปลี่ยนจาก `<table>`/`<tr>` เป็น div-based layout แล้ว** (พบจริง 2026-09-21 — เป็น root
 * cause ที่แท้จริงของปัญหา "เพิ่มสินค้าลงตะกร้าไม่สำเร็จ" ที่เจอตลอดการพัฒนา spec นี้ ไม่ใช่สต๊อกหมดหรือบัญชี
 * เสียตามที่สงสัยไปตามลำดับ — `MedExMarketplacePage.cartPageRow()` แก้ให้ใช้ `.item-main-row` แล้วแทน `tr`)
 */
const COUPON_CODE = 'QA-AREA-TAMBON-SRIPHUM-1789634325675';
const SRIPHUM_ADDRESS_TEXT = 'ศรีภูมิ';
// ⚠️ เดิมใช้ 'พระรามที่ 3' แต่พบว่าแถวนั้นถูก "corrupt" โดยไม่ตั้งใจจากการทดลอง "แก้ไข" ที่อยู่ผ่าน modal
// รอบแรกของ waterfall-tc-wat-02.ts (เข้าใจผิดว่า silent fail ทั้งหมด แต่จริงๆ select province/district/
// subdistrict บันทึกสำเร็จบางส่วน กลายเป็น "356 ถนน พระรามที่ 3..." ที่ label แต่ dropdown จริงชี้ไป
// ตำบลศรีภูมิ อ.เมืองเชียงใหม่) พบและแก้ 2026-09-22 ระหว่างเตรียม TC-MUT-01 — เปลี่ยนมาใช้ "สีลม" แทน
// (ยืนยันแล้วว่า select จริงคือ กรุงเทพมหานคร/เขตบางรัก/สีลม ไม่ถูกแตะต้อง)
const BANGKOK_ADDRESS_TEXT = 'สีลม';
const TEST_PRODUCT = 'PONSTAN'; // ~1 บาท/หน่วย
const NO_ADDRESS_COMPANY = 'ร้านยาที่อยู่ทดสอบใหม่'; // บริษัททดสอบใหม่ที่ผู้ใช้สร้างไว้เฉพาะ — ไม่มีที่อยู่จัดส่งเลย (สำหรับ TC-APP-01)

async function loginMedEx(page: import('@playwright/test').Page) {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  await login.selectCompany(process.env.COMPANY_NAME ?? 'Arincare Pharmacy');
  await login.expectLoggedIn();
  await page.waitForTimeout(1000);
}

/** ตั้งจำนวนสินค้าในตะกร้าให้ตรงตามที่ต้องการ (set ไม่ใช่ add) — ถ้ายังไม่มีในตะกร้าให้เพิ่มก่อน */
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
  }
  await medex.gotoCartPage();
  await page.waitForTimeout(1000);
}

test.describe('MedEx: Area-Based Coupon condition display/use (กลุ่ม 2, TC-APP-*)', () => {
  test.afterEach(async ({ page }) => {
    // คืนที่อยู่ default กลับเป็น ต.ศรีภูมิ เสมอ ไม่ว่า test จะ pass/fail — กันกระทบเทสอื่นที่ใช้บัญชีร่วมกัน
    const medex = new MedExMarketplacePage(page);
    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT).catch(() => {});
  });

  // ⚠️ ลำดับเทสมีผล — TC-APP-02 กด "ใช้โค้ด" สำเร็จจริง ทำให้คูปองติดค้าง apply อยู่กับ order ของสินค้านี้
  // ต่อจากนั้น (entry point "เลือกคูปองส่วนลด" หายไปชั่วคราวจนกว่าจะลบคูปอง) จึงรัน TC-APP-03/04 (แค่ "ดู
  // เงื่อนไข"/"เห็น error" ไม่ apply จริง) ก่อนเสมอ แล้วค่อยปิดท้ายด้วย TC-APP-02 ที่ apply จริง
  test('TC-APP-03 — ที่อยู่ตรงเงื่อนไข + ยอดไม่ถึงเกณฑ์ → แจ้งเตือนยอดขาดพร้อมตัวเลขที่ถูกต้อง', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await loginMedEx(page);
    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT);
    await setProductQty(page, medex, 50); // ~50 บาท เท่านั้น ต่ำกว่า 1,500 มาก
    const totals = await medex.cartPageRowTotals(TEST_PRODUCT).catch((e) => ({ error: String(e) }));
    console.log('[TC-APP-03] ยอดจริงในตะกร้าตอนนี้:', JSON.stringify(totals));

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const condition = await medex.couponConditionText(COUPON_CODE);
    expect(condition).toContain('1,500 บาท'); // เงื่อนไขยังโชว์ปกติ ไม่เปลี่ยนตามยอดปัจจุบัน

    const error = await medex.clickUseCodeAndGetError(COUPON_CODE);
    console.log('[TC-APP-03] error ที่ได้จริง:', JSON.stringify(error));
    expect(error).toContain('ไม่สามารถใช้งานคูปองได้เนื่องจาก');
    expect(error).toContain('ยังไม่ถึงยอดขั้นต่ำ 1,500.00 บาท');
    expect(error).toContain('สำหรับต.ศรีภูมิ');
  });

  test('TC-APP-04 — ที่อยู่ไม่ตรงเรทเฉพาะใดเลย → ใช้ Fallback Rate (Default) ทั่วประเทศ', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await loginMedEx(page);
    await medex.setDefaultShippingAddressByText(BANGKOK_ADDRESS_TEXT);
    const isBangkokDefault = await medex.isDefaultShippingAddress(BANGKOK_ADDRESS_TEXT);
    expect(isBangkokDefault).toBe(true);
    await setProductQty(page, medex, 10);

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const condition = await medex.couponConditionText(COUPON_CODE);
    expect(condition).toContain('500 บาท'); // Default rate ไม่ใช่ 1,500
    expect(condition).toContain('พื้นที่ทั่วไป');
  });

  test('TC-APP-02 — ที่อยู่ตรงเงื่อนไข + ยอดถึงเกณฑ์ 1,500 บาท → ใช้คูปองได้สำเร็จ', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    await loginMedEx(page);
    await medex.setDefaultShippingAddressByText(SRIPHUM_ADDRESS_TEXT);
    await setProductQty(page, medex, 1600); // ~1 บาท/หน่วย → 1,600 บาท เกิน 1,500

    await medex.openCouponModalForProduct(TEST_PRODUCT);
    const condition = await medex.couponConditionText(COUPON_CODE);
    expect(condition).toContain('1,500 บาท');
    expect(condition).toContain('ต.ศรีภูมิ');

    const error = await medex.clickUseCodeAndGetError(COUPON_CODE);
    expect(error).toBe(''); // ไม่มี error แปลว่า apply สำเร็จ
  });

  // TC-APP-01 ใช้บริษัท "ร้านยาที่อยู่ทดสอบใหม่" (COM00014) ที่ผู้ใช้สร้างไว้เฉพาะ — ไม่มีที่อยู่จัดส่งเลย
  // ⚠️ **แก้ Expected Result เดิม**: พฤติกรรมจริงไม่ใช่ "การ์ดมืด/disabled + แจ้งเตือน" อย่างที่ตั้งสมมติฐานไว้
  // แต่คือ **คูปอง Area-Based จะไม่ปรากฏในลิสต์ modal เลย** (กรองออกไปตั้งแต่ต้น ไม่ใช่โชว์แบบ disabled)
  test('TC-APP-01 — ยังไม่มีที่อยู่จัดส่งเลย → คูปอง Area-Based ไม่ปรากฏในลิสต์ modal', async ({ page }) => {
    const medex = new MedExMarketplacePage(page);
    const login = new LoginPage(page);
    await login.goto();
    await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
    await login.selectCompany(NO_ADDRESS_COMPANY);
    await page.waitForTimeout(1500);

    // บริษัทนี้อาจเจอ popup onboarding/notification ครั้งแรก (.popup-modal-backdrop) บังคลิก searchProduct
    // (พบจริงระหว่างพัฒนา TC-MUT-01, 2026-09-22) — ปิดทิ้งก่อนเสมอ
    await page.keyboard.press('Escape').catch(() => {});
    const popupCloseBtn = page.locator('.popup-modal-backdrop button, .popup-modal-backdrop .close, .popup-modal-backdrop [class*="close"]').first();
    if (await popupCloseBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await popupCloseBtn.click().catch(() => {});
      await page.waitForTimeout(500);
    }

    await medex.goto();
    await page.waitForTimeout(1000);
    await medex.addToCartWithQty(TEST_PRODUCT, 1600);
    // ตะกร้าเก่าที่หมดอายุอาจเจอ modal "ต้องการสร้างตะกร้าใหม่หรือไม่?" บังการเพิ่มสินค้าเงียบๆ
    // (พบจริงระหว่างพัฒนา TC-MUT-01, 2026-09-22) กด "สร้างตะกร้าใหม่" แล้วเพิ่มใหม่ถ้าเจอ
    const newCartBtn = page.getByRole('button', { name: 'สร้างตะกร้าใหม่' });
    if (await newCartBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await newCartBtn.click();
      await page.waitForTimeout(1000);
      await medex.goto();
      await page.waitForTimeout(1000);
      await medex.addToCartWithQty(TEST_PRODUCT, 1600);
    }
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);
    // บัญชีทดสอบใช้ร่วมกัน — อาจมีคูปองอื่นค้าง apply อยู่แล้วจาก suite อื่น ทำให้ลิงก์ "เลือกคูปองส่วนลด"
    // หายไปเป็น coupon-chip แทน (พบจริงระหว่างพัฒนา TC-MUT-01, 2026-09-22) ล้างทิ้งก่อนเช็คเสมอ
    await medex.removeAllAppliedCoupons();

    const linkCount = await page.locator('text=เลือกคูปองส่วนลด').count();
    expect(linkCount).toBeGreaterThan(0);
    await page.locator('text=เลือกคูปองส่วนลด').first().click();
    await page.waitForTimeout(1200);

    const modalText = await page.locator('.modal-body').first().innerText().catch(() => '');
    expect(modalText.length).toBeGreaterThan(0); // modal เปิดสำเร็จ
    expect(modalText).not.toContain(COUPON_CODE); // คูปอง Area-Based ไม่อยู่ในลิสต์
  });
});
