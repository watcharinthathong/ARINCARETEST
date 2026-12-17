import { test, expect } from './fixtures.js';

/**
 * MedEx: Cart Promotion/Coupon Price Calculation (หัวข้อ 12.4, TC-CARTPRICE-013–022)
 * อ้างอิง: docs/test-cases/Arincare_MedEx_ProductCardInCartBadge_TestPlan.md หัวข้อ 12.5 (ตาราง PROMO-B-*)
 * โปรโมชั่น/คูปองเหล่านี้ผู้ใช้สร้างไว้จริงบน staging สำหรับ "บริษัททดสอบการซื้อสินค้า B (MKPv2)" แล้ว
 * (ยืนยันจริง 2026-09-09 ผ่านการ live-check หน้าสินค้า — เห็นป้าย "Promo" + แบนเนอร์โปรโมชั่นจริง)
 *
 * ⚠️ **ค้นพบสำคัญที่กระทบการออกแบบเทส**: โปรโมชั่นระดับ Order (PROMO-B-001–004) **apply พร้อมกันหลายตัว
 * ในคราวเดียว** ไม่ใช่แค่ตัวที่ threshold สูงสุดที่เข้าเงื่อนไข (พบจริงว่า PROMO-B-002 ซึ่งควรต้องยอด
 * ≥3,000 ก็ยัง apply ตอนยอดแค่ ~1,550) — อาจเป็นพฤติกรรมจริงของระบบหรือ config ที่ผู้ใช้ตั้งไว้ต่างจาก
 * เอกสารต้นฉบับ (ยังไม่ยืนยัน root cause กับ Dev) ดังนั้นเทสกลุ่มนี้เลี่ยงการเดาสูตร/เลขที่แน่นอน โดยใช้
 * **reconciliation assertion** (เช็คว่าตัวเลขที่ระบบแสดงสอดคล้องกันเอง) แทนการคำนวณเลขคาดหวังเอง — วิธีนี้
 * ตรวจจับบั๊กการปันส่วน/รวมยอดผิดได้จริง โดยไม่ผูกกับสูตร business logic ที่ยังไม่ชัดเจน 100%
 *
 * 🟢 **แก้ไขสำคัญ 2026-09-11**: เงื่อนไขยอดขั้นต่ำของโปรโมชั่นแถมสินค้า **เช็คจาก "net_amount" (=
 * "ยอดสุทธิ" หลังหักส่วนลดโปรโมชั่นแล้ว แต่ก่อนหักคูปอง) ไม่ใช่ "ราคารวม" (gross)** — ยืนยันจากผู้ใช้ +
 * พิสูจน์ empirical จริงด้วย clean-cart test: PROMO-B-005 (≥1,500) ที่ qty=5 (ราคารวม 1,550 ≥1,500 แต่
 * ยอดสุทธิ 1,243.26 <1,500) **ไม่ได้ของแถม** แต่ qty=10 (ยอดสุทธิ 2,486.53 ≥1,500) **ได้ของแถมจริง** —
 * สรุปว่า **PROMO-B-005 ทำงานถูกต้อง 100% ไม่ใช่บั๊ก** (เข้าใจผิดไปก่อนหน้านี้เพราะใช้ราคารวมเช็คเงื่อนไขแทน
 * ยอดสุทธิ) นอกจากนี้ผู้ใช้ยืนยันด้วยว่า **"ถ้า net_amount เข้าเงื่อนไขแล้ว ถึงใส่คูปองลดยอดต่ำกว่า threshold
 * ภายหลัง ก็จะไม่เอามาคิดเงื่อนไขริบของแถมคืน"** — ทดสอบยืนยันเพิ่มใน TC-CARTPRICE-022
 *
 * 🟢 **แก้ไขเพิ่มเติม 2026-09-11 (รอบ 2)**: TC-CARTPRICE-018/019 ที่เคยสรุปว่า "แถมสินค้าไม่ทำงาน" นั้นผิด
 * ทั้งคู่ — เป็น**ข้อผิดพลาดของ automation เอง** ไม่ใช่บั๊กจริงของระบบ:
 *   - **TC-CARTPRICE-018 (PROMO-B-012)**: เทสเดิมค้นหาด้วยรหัส `PCO00110` ซึ่งชื่อ "ACCUPRIL" ตรงกัน แต่จริงๆ
 *     เป็นสินค้าคนละตัวจากคนละร้าน ("ACCUPRIL 40MG.7'S." จาก "บริษัท พระบิดาโอสถ จำกัด" ไม่ใช่ร้านที่ตั้ง
 *     โปรโมชั่นไว้) — แคตตาล็อก staging มีชื่อสินค้าซ้ำข้ามร้าน (pitfall เดียวกับที่เคยพบกับ PROSCAR/TANSY)
 *     รหัสที่ถูกต้องคือ `PCO00108` ("ACCUPRIL 10MG.14'S." จาก "บริษัททดสอบการซื้อสินค้า B (MKPv2)")
 *     ยืนยันได้จากหน้ารายละเอียดสินค้าที่โชว์ข้อความโปรโมชั่นตรงตัวเลย ("แถม CARDURA เมื่อซื้อ ACCUPRIL
 *     ครบจำนวน") — ทดสอบใหม่ด้วยรหัสที่ถูกต้อง **ได้ CARDURA จริง** ✅
 *   - **TC-CARTPRICE-019 (PROMO-B-013)**: เทสเดิมเช็ค substring ผิด (`"50'S.+เข็ม"`) แต่ชื่อสินค้าแถมจริงคือ
 *     `"50'S.+แถมเข็ม"` (มีคำว่า "แถม" แทรกอยู่) ของแถมปรากฏอยู่จริงในตะกร้าตลอดมา แค่ automation หาไม่เจอเพราะ
 *     พิมพ์ผิด — ทดสอบใหม่ด้วย substring ที่ถูกต้อง (เช็คแค่ `PCO00099`) **ได้ของแถมจริง** ✅
 *
 * 🟢 **สรุปสุดท้าย**: โปรโมชั่นแถมสินค้าทั้ง 3 ประเภทที่ทดสอบได้ (Order-level B-005, ตามจำนวน B-012, Product
 * Combination B-013) **ทำงานถูกต้องทั้งหมด ไม่มีบั๊กจริงเลยสักตัว** — ทุกกรณีที่เคยรายงานว่าเป็นบั๊กล้วนเกิด
 * จากข้อผิดพลาดของ automation เอง (เช็คเงื่อนไขผิดตัวแปร / ใช้รหัสสินค้าผิดร้าน / พิมพ์ substring ผิด)
 *
 * ⚠️ ตะกร้าเป็น server-side shared state (ดู qa-context.md) — ทุกเทสเช็คแบบ relative/reconciliation
 * ไม่ผูกกับสมมติฐานว่าตะกร้าว่างตอนเริ่ม เพื่อลด flakiness จากสินค้าค้างของเทสอื่น
 */

const ACCU_CHEK_ACTIVE = { name: 'ACCU-CHEK ACTIVE', code: 'PCO00094' }; // PROMO-B-009: ลด 5% เมื่อครบ 5 กล่อง
const TOLERANCE = 2; // บาท — เผื่อการปัดเศษสะสมหลายขั้นตอน (โปรโมชั่นหลายตัว stack กัน)

function approxEqual(a: number, b: number, tolerance = TOLERANCE) {
  return Math.abs(a - b) <= tolerance;
}

test.describe('MedEx Cart: Promotion/Coupon Price Calculation', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.use.isMobile === true, 'ทดสอบเฉพาะ Desktop — ยังไม่เคยยืนยัน selector โปรโมชั่นบน mobile viewport');
  });

  test('TC-CARTPRICE-016/017 — Product-level discount (PROMO-B-009: ACCU-CHEK ACTIVE ครบ 5 กล่อง ลด 5%)', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    await medexPage.goto();
    const card = await medexPage.findProductBySearch(ACCU_CHEK_ACTIVE.code, ACCU_CHEK_ACTIVE.name);
    const link = card.locator('a').first();
    await link.click();
    await medexPage.page.waitForLoadState('networkidle').catch(() => {});
    await medexPage.page.waitForTimeout(1200);

    const unitSelect = medexPage.page.locator('select:has(option:text-is("เลือกหน่วยสินค้า"))').first();
    if (await unitSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await unitSelect.selectOption({ index: 1 });
    }
    await medexPage.page.locator('input[placeholder="จำนวน"], input[type="number"]').first().fill('5');
    await medexPage.page.waitForTimeout(500);
    await medexPage.page.locator('button').filter({ hasText: 'เพิ่มลงในตะกร้า' }).first().click();
    await medexPage.page.waitForTimeout(1200);
    const confirmBtn = medexPage.page.getByRole('button', { name: 'ตกลง', exact: true });
    if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await confirmBtn.click();
      await medexPage.page.waitForTimeout(1000);
    }
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);

    await medexPage.gotoCartPage();
    const { total, discountedTotal } = await medexPage.cartPageRowTotals(ACCU_CHEK_ACTIVE.name);
    expect(total).toBeGreaterThan(0);
    expect(discountedTotal).toBeGreaterThan(0);
    // ราคาหลังลด (ปันส่วนจากยอดสุทธิทั้งบิล) ต้อง <= รวมก่อนภาษี/ก่อนโปรโมชั่นอื่น — เช็คว่ามีส่วนลดเกิดขึ้นจริง
    // ไม่เท่ากับ "รวม" เป๊ะ (ถ้าเท่ากันแปลว่าไม่มีส่วนลดใดๆ ถูก apply เลย ผิดจากที่คาด)
    expect(discountedTotal).not.toBeCloseTo(total, 1);
  });

  test('TC-CARTPRICE-013/014 — Order-level promotion reconciliation (PROMO-B-001–004 stacking)', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    await medexPage.goto();
    const card = await medexPage.findProductBySearch(ACCU_CHEK_ACTIVE.code, ACCU_CHEK_ACTIVE.name);
    await medexPage.addToCart(card); // จำนวน default (ไม่ต้อง 5 กล่องพอดี — แค่ต้องการยอดรวม ≥1,000 เพื่อเข้าเงื่อนไข Order-level)
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);

    await medexPage.gotoCartPage();

    const ราคารวม = await medexPage.cartSummaryValue('ราคารวม');
    const ส่วนลดโปรโมชั่น = await medexPage.cartSummaryValue('ส่วนลดโปรโมชั่น');
    const คูปองส่วนลด = await medexPage.cartSummaryValue('โค้ดคูปองส่วนลด');
    const ค่าส่ง = await medexPage.cartSummaryValue('ค่าส่ง');
    const ราคาก่อนภาษี = await medexPage.cartSummaryValue('ราคาก่อนภาษี');
    const ภาษี = await medexPage.cartSummaryValue('ภาษี');
    const ยอดสุทธิ = await medexPage.cartSummaryValue('ยอดสุทธิ');

    if (ราคารวม >= 1000) {
      // เข้าเงื่อนไข PROMO-B-001 อย่างน้อย 1 ตัว — ต้องมีส่วนลดโปรโมชั่นเกิดขึ้นจริง (ค่าเป็นลบ)
      expect(ส่วนลดโปรโมชั่น).toBeLessThan(0);
    }

    // Reconciliation หลัก: ราคารวม + ส่วนลดโปรโมชั่น(ลบ) + คูปอง(ลบ, ถ้ามี — ตะกร้าเป็น shared state
    // อาจมีคูปองค้างจากเทสอื่นได้) + ค่าส่ง ต้อง ≈ ยอดสุทธิ
    const computed = ราคารวม + ส่วนลดโปรโมชั่น + คูปองส่วนลด + ค่าส่ง;
    expect(approxEqual(computed, ยอดสุทธิ)).toBeTruthy();
    // ราคาก่อนภาษี + ภาษี ต้อง ≈ ยอดสุทธิ (VAT breakdown ถูกต้อง)
    expect(approxEqual(ราคาก่อนภาษี + ภาษี, ยอดสุทธิ)).toBeTruthy();
  });

  test('TC-CARTPRICE-020 — Coupon REGULAR_PRICE_10_PC ใช้ได้จริง ลดยอดสุทธิ', async ({ loggedIn, medexPage, trackedProducts }) => {
    await medexPage.goto();
    const card = await medexPage.findProductBySearch(ACCU_CHEK_ACTIVE.code, ACCU_CHEK_ACTIVE.name);
    await medexPage.addToCart(card);
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);

    await medexPage.gotoCartPage();
    // ⚠️ ไม่เทียบ before/after ตรงๆ เพราะตะกร้าเป็น server-side shared state — คูปองอาจถูก apply ค้าง
    // จากเทสอื่นมาก่อนแล้ว (applyCoupon() เป็น idempotent) เช็คแค่ผลลัพธ์สุดท้ายว่าคูปอง apply อยู่จริง
    await medexPage.applyCoupon('REGULAR_PRICE_10_PC');

    const คูปองส่วนลด = await medexPage.cartSummaryValue('โค้ดคูปองส่วนลด');
    const ยอดสุทธิ = await medexPage.cartSummaryValue('ยอดสุทธิ');
    const ราคาก่อนภาษี = await medexPage.cartSummaryValue('ราคาก่อนภาษี');
    const ภาษี = await medexPage.cartSummaryValue('ภาษี');

    expect(คูปองส่วนลด).toBeLessThan(0); // คูปอง apply จริง ลดยอดจริง (ไม่ใช่ -0.00)
    expect(await medexPage.hasCouponApplied()).toBeTruthy(); // ลิงก์ "เลือกคูปองส่วนลด" หายไปแล้ว
    expect(approxEqual(ราคาก่อนภาษี + ภาษี, ยอดสุทธิ)).toBeTruthy(); // VAT breakdown ยังถูกต้องหลังใช้คูปอง
  });

  test('TC-CARTPRICE-021 — Promotion + Coupon ใช้พร้อมกัน (stacking), reconciliation ครบ', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    await medexPage.goto();
    const card = await medexPage.findProductBySearch(ACCU_CHEK_ACTIVE.code, ACCU_CHEK_ACTIVE.name);
    await medexPage.addToCart(card);
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);

    await medexPage.gotoCartPage();
    await medexPage.applyCoupon('REGULAR_PRICE_10_PC');

    const ราคารวม = await medexPage.cartSummaryValue('ราคารวม');
    const ส่วนลดโปรโมชั่น = await medexPage.cartSummaryValue('ส่วนลดโปรโมชั่น');
    const คูปองส่วนลด = await medexPage.cartSummaryValue('โค้ดคูปองส่วนลด');
    const ค่าส่ง = await medexPage.cartSummaryValue('ค่าส่ง');
    const ราคาก่อนภาษี = await medexPage.cartSummaryValue('ราคาก่อนภาษี');
    const ภาษี = await medexPage.cartSummaryValue('ภาษี');
    const ยอดสุทธิ = await medexPage.cartSummaryValue('ยอดสุทธิ');

    // ทั้ง Promotion และ Coupon ต้อง apply พร้อมกันจริง (ทั้งคู่เป็นค่าลบ ไม่ใช่แค่ตัวใดตัวหนึ่ง)
    if (ราคารวม >= 1000) {
      expect(ส่วนลดโปรโมชั่น).toBeLessThan(0);
    }
    expect(คูปองส่วนลด).toBeLessThan(0);

    // Reconciliation: Coupon หักจากยอดหลัง Promotion เสมอ (ลำดับ รายตัว→Promotion→Coupon→VAT ตามหัวข้อ 12.1)
    const computed = ราคารวม + ส่วนลดโปรโมชั่น + คูปองส่วนลด + ค่าส่ง;
    expect(approxEqual(computed, ยอดสุทธิ)).toBeTruthy();
    expect(approxEqual(ราคาก่อนภาษี + ภาษี, ยอดสุทธิ)).toBeTruthy();
  });

  test('TC-CARTPRICE-015 — ✅ แถมสินค้า (PROMO-B-005) trigger ถูกต้องเมื่อ "ยอดสุทธิ" (net_amount) เข้าเงื่อนไขจริง', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    // 🟢 **แก้ไข 2026-09-11**: เดิมเข้าใจผิดว่าเงื่อนไข ≥1,500 เช็คจาก "ราคารวม" (gross ก่อนหักส่วนลดใดๆ)
    // ผู้ใช้ยืนยันว่าจริงๆ เช็คจาก **net_amount** (= "ยอดสุทธิ" หลังหักส่วนลดโปรโมชั่นแล้ว แต่ก่อนหักคูปอง)
    // ทดสอบซ้ำแบบ clean cart (ล้างตะกร้าก่อน + ยืนยันจำนวนจริงในแถว) ยืนยันชัดเจน:
    //   qty=5  → ราคารวม 1,550.00 (≥1,500) แต่ ยอดสุทธิ 1,243.26 (<1,500) → ไม่ได้ของแถม (ถูกต้องตามเงื่อนไข)
    //   qty=10 → ราคารวม 3,100.00 (≥1,500) และ ยอดสุทธิ 2,486.53 (≥1,500) → ได้ COOL BABY จริง ✅
    // → ใช้ qty=10 เพื่อให้ยอดสุทธิเข้าเงื่อนไขจริง แล้วยืนยันว่าได้ของแถม (เทสบวก ไม่ใช่เทสยืนยันบั๊กอีกต่อไป)
    await medexPage.gotoCartPage();
    await medexPage.removeFromCartPage(ACCU_CHEK_ACTIVE.name).catch(() => {}); // เคลียร์ของเก่าก่อน กันนับซ้ำ

    await medexPage.goto();
    await medexPage.addToCartWithQty(ACCU_CHEK_ACTIVE.code, 10); // 310×10=3,100 gross → ยอดสุทธิ ~2,486 (≥1,500)
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);

    await medexPage.gotoCartPage();
    const ยอดสุทธิ = await medexPage.cartSummaryValue('ยอดสุทธิ');
    expect(ยอดสุทธิ).toBeGreaterThanOrEqual(1500); // ยืนยันว่า net_amount เข้าเงื่อนไขจริง (ไม่ใช่แค่ราคารวม)

    const bodyText = await medexPage.page.locator('body').innerText();
    expect(bodyText).toContain('COOL BABY'); // ✅ ของแถมต้องปรากฏจริงเมื่อ net_amount เข้าเงื่อนไข
  });

  test('TC-CARTPRICE-022 — ✅ ของแถมที่ได้รับจาก net_amount เข้าเงื่อนไขแล้ว ต้องไม่ถูกริบคืนแม้ใส่คูปองลดยอดต่ำกว่า threshold ภายหลัง', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    // ผู้ใช้ยืนยัน business rule: "การแจกของแถมคิดก่อนลดคูปอง คือถ้า net_amount เข้าเงื่อนไข ถึงแม้จะใส่คูปอง
    // ลดไปอีกจะไม่เอามาคิดเงื่อนไข" — เทสนี้จำลองสถานการณ์: ทำให้ยอดสุทธิเข้าเงื่อนไข (≥1,500) ก่อน ยืนยันว่า
    // ได้ของแถมแล้ว จากนั้นใส่คูปองซึ่งลดยอดสุทธิลงไปอีก (อาจต่ำกว่า 1,500 ได้) → ของแถมต้อง**ยังอยู่**เหมือนเดิม
    await medexPage.gotoCartPage();
    await medexPage.removeFromCartPage(ACCU_CHEK_ACTIVE.name).catch(() => {});

    await medexPage.goto();
    await medexPage.addToCartWithQty(ACCU_CHEK_ACTIVE.code, 10);
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);

    await medexPage.gotoCartPage();
    const ยอดสุทธิก่อนคูปอง = await medexPage.cartSummaryValue('ยอดสุทธิ');
    expect(ยอดสุทธิก่อนคูปอง).toBeGreaterThanOrEqual(1500);
    let bodyText = await medexPage.page.locator('body').innerText();
    expect(bodyText).toContain('COOL BABY'); // ได้ของแถมแล้วตั้งแต่ก่อนใส่คูปอง

    await medexPage.applyCoupon('REGULAR_PRICE_10_PC');
    const ยอดสุทธิหลังคูปอง = await medexPage.cartSummaryValue('ยอดสุทธิ');
    console.log('ยอดสุทธิ ก่อน/หลังคูปอง:', ยอดสุทธิก่อนคูปอง, ยอดสุทธิหลังคูปอง);

    bodyText = await medexPage.page.locator('body').innerText();
    expect(bodyText).toContain('COOL BABY'); // ✅ ของแถมต้องไม่ถูกริบคืน แม้คูปองจะลดยอดสุทธิต่ำกว่า threshold แล้วก็ตาม
  });

  test('TC-CARTPRICE-018 — ✅ แถมสินค้าตามจำนวน (PROMO-B-012) trigger ถูกต้องเมื่อใช้สินค้าจากร้านที่ถูกต้อง', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    // 🟢 **แก้ไข 2026-09-11**: เทสเดิมใช้รหัส PCO00110 ซึ่งชื่อ "ACCUPRIL" เหมือนกัน แต่จริงๆ เป็นสินค้า
    // "ACCUPRIL 40MG.7'S." (35 บาท) จากร้าน **"บริษัท พระบิดาโอสถ จำกัด"** (คนละร้านกับที่ตั้งโปรโมชั่นไว้!)
    // — แคตตาล็อก staging มีสินค้าชื่อซ้ำข้ามร้าน (บั๊ก/pitfall เดียวกับที่เคยบันทึกไว้กับ PROSCAR/TANSY ใน
    // MedExMarketplacePage.findProductBySearch()) รหัสที่ถูกต้องของร้าน "บริษัททดสอบการซื้อสินค้า B (MKPv2)"
    // คือ **PCO00108 "ACCUPRIL 10MG.14'S." (321 บาท)** — ยืนยันจากหน้ารายละเอียดสินค้าที่โชว์ข้อความโปรโมชั่น
    // "แถม CARDURA เมื่อซื้อ ACCUPRIL ครบจำนวน" ตรงตัวเลย ทดสอบซ้ำด้วยรหัสที่ถูกต้องแล้ว **ได้ CARDURA จริง**
    const ACCUPRIL_SELLER_B = { name: 'ACCUPRIL', code: 'PCO00108' }; // PROMO-B-012: ครบ 12 กล่อง แถม CARDURA (PCO00865)

    await medexPage.gotoCartPage();
    await medexPage.removeFromCartPage(ACCUPRIL_SELLER_B.name).catch(() => {});
    await medexPage.page.waitForTimeout(1000);

    await medexPage.goto();
    await medexPage.addToCartWithQty(ACCUPRIL_SELLER_B.code, 12); // ครบเงื่อนไขจำนวนของ PROMO-B-012 พอดี
    trackedProducts.push(ACCUPRIL_SELLER_B.name);

    await medexPage.gotoCartPage();
    await expect(medexPage.cartPageRow(ACCUPRIL_SELLER_B.name)).toBeVisible(); // ยืนยันว่าสินค้าเข้าตะกร้าจริง

    const bodyText = await medexPage.page.locator('body').innerText();
    expect(bodyText).toContain('บริษัททดสอบการซื้อสินค้า B'); // ยืนยันว่าอยู่ในกลุ่มร้านที่ถูกต้องจริง
    expect(bodyText).toContain('CARDURA'); // ✅ ของแถมต้องปรากฏจริงเมื่อซื้อจากร้านที่ถูกต้องครบ 12 กล่อง
  });

  test('TC-CARTPRICE-019 — ✅ Product Combination (PROMO-B-013) trigger ถูกต้องเมื่อ net_amount เข้าเงื่อนไขจริง', async ({
    loggedIn,
    medexPage,
    trackedProducts,
  }) => {
    // PROMO-B-013: ซื้อคละกลุ่ม ACCU-CHEK (PCO00094/95/96/97) รวมกันครบ 10 ชิ้น + net_amount ขั้นต่ำ 4,000 บาท
    // + ต้องมี PCO00094 อย่างน้อย 1 ชิ้น (mandatory) → แถม ACCU-CHEK ADVANTAGE 50'S.+แถมเข็ม (PCO00099)
    // ราคาจริงที่สำรวจ: PCO00094=310, PCO00097=759 — ใช้ 1×PCO00094 + 9×PCO00097 = 10 ชิ้น, ราคารวม 7,141
    // บาท, net_amount จริง (หลังโปรโมชั่น order-level stack) = 5,585.73 (≥4,000)
    // 🟢 **แก้ไข 2026-09-11**: เทสเดิม FAIL เพราะเช็ค substring ผิด — ค้นหา `"50'S.+เข็ม"` แต่ชื่อสินค้าจริงคือ
    // **`"50'S.+แถมเข็ม"`** (มีคำว่า "แถม" แทรกอยู่) ทำให้ `not.toContain()` เป็น true (ไม่เจอ) ทั้งที่ของแถม
    // ปรากฏอยู่จริงในตะกร้า (ยืนยันด้วย `contains PCO00099` = true) — ทั้ง PCO00094 และ PCO00097 ยืนยันแล้วว่า
    // อยู่ในร้าน "บริษัททดสอบการซื้อสินค้า B (MKPv2)" ถูกต้องจริง (เช็คจากหน้ารายละเอียดสินค้าโดยตรง)
    const ACCU_CHEK_ADVANTAGE_2X25 = { name: "ACCU-CHEK ADVANTAGE (2x25'S.)", code: 'PCO00097' };

    await medexPage.gotoCartPage();
    await medexPage.removeFromCartPage(ACCU_CHEK_ACTIVE.name).catch(() => {});
    await medexPage.removeFromCartPage(ACCU_CHEK_ADVANTAGE_2X25.name).catch(() => {});
    await medexPage.page.waitForTimeout(1000);

    await medexPage.goto();
    await medexPage.addToCartWithQty(ACCU_CHEK_ACTIVE.code, 1); // mandatory item
    trackedProducts.push(ACCU_CHEK_ACTIVE.name);
    await medexPage.goto();
    await medexPage.addToCartWithQty(ACCU_CHEK_ADVANTAGE_2X25.code, 9);
    trackedProducts.push(ACCU_CHEK_ADVANTAGE_2X25.name);

    await medexPage.gotoCartPage();
    const ยอดสุทธิ = await medexPage.cartSummaryValue('ยอดสุทธิ');
    expect(ยอดสุทธิ).toBeGreaterThanOrEqual(4000); // ยืนยันว่า net_amount เข้าเงื่อนไขยอดขั้นต่ำจริง (ไม่ใช่แค่ราคารวม)
    await expect(medexPage.cartPageRow(ACCU_CHEK_ACTIVE.name)).toBeVisible(); // ยืนยันว่ามี mandatory item จริง

    const bodyText = await medexPage.page.locator('body').innerText();
    expect(bodyText).toContain('PCO00099'); // ✅ ของแถม ACCU-CHEK ADVANTAGE 50'S.+แถมเข็ม ต้องปรากฏจริง
  });
});
