import { test, expect } from '@playwright/test';
import { AdminCouponPage } from '../../pages/AdminCouponPage.js';

/**
 * Admin: Create/Edit Coupon Wizard — Area-Based Minimum Amount — admin-stg.arincare.com/arinlink/coupons
 * อ้างอิง: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md (กลุ่ม 1 — Web-Admin Wizard)
 * Selectors ยืนยันจาก DOM จริงบน staging (2026-09-17) — ดู docs/coupon-discovery/ ทั้งหมด
 *
 * ⚠️ ต้องรัน headless:false เท่านั้น — พบจริงว่า headless Chromium ค้างที่ Step 1 ไม่ขยับแม้กด NEXT
 * (ต่างจากปัญหา 403 ของหน้าอื่นในโปรเจกต์ — backend ตอบ 200 ปกติ แต่ heading ไม่เปลี่ยน เป็น client-side quirk เฉพาะหน้านี้)
 * ⚠️ บั๊ก Step3→4 เดิม (ยืนยันจาก Dev ว่าแก้แล้ว 2026-09-17, coupon id=19429) — ถ้าเทสกลุ่ม 02D กลับมา fail อีก
 * ให้สงสัยว่าบั๊กกลับมาจริง ก่อนจะสงสัย `clickNext()` (เคยมี race condition ที่แก้ไปแล้วใน pages/AdminCouponPage.ts)
 * ⚠️ ทุก test สร้างคูปองจริงบน staging (autosave ยิงตั้งแต่แตะ Step 3) — ยังไม่มี cleanup helper ลบทิ้งอัตโนมัติ
 */
test.use({ headless: false });

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';

/** เข้า Create Coupon, กรอก Step 1-2 แบบ default แล้วเดินหน้าไปยืนที่ Step 3 — ตั้งชื่อคูปองสื่อพื้นที่/ระดับที่ทดสอบเสมอ */
async function openStep3(page: import('@playwright/test').Page, testLabel: string) {
  const coupon = new AdminCouponPage(page);
  await coupon.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
  await coupon.gotoCreate(ADMIN_BASE_URL);

  const ts = Date.now();
  const code = `QA-AREA-${testLabel}-${ts}`;
  await coupon.fillStep1({ name: `QA Area ${testLabel} ${ts}`, code });
  await coupon.clickNext(); // -> step2
  await coupon.clickNext(); // -> step3
  return { coupon, code };
}

test.describe('Web-Admin: Create Coupon Wizard — Step 3 Area-Based Toggle & Validation', () => {
  test('TC-ADM-01 — Toggle Area-Based แสดง/ซ่อนกล่องตั้งค่าตามสถานะ ON/OFF', async ({ page }) => {
    const { coupon } = await openStep3(page, 'TOGGLE');

    // OFF เริ่มต้น: ยังไม่มีการ์ดเรทราคาให้เห็น
    await expect(page.locator('.min-spend-input')).toHaveCount(0);

    await coupon.toggleAreaBased();
    // ON: กล่องตั้งค่ากลุ่มเรทพื้นที่ + ปุ่มเพิ่มกลุ่มปรากฏ
    await expect(page.locator('.min-spend-input').first()).toBeVisible();
    await expect(page.locator('button', { hasText: 'เพิ่มกลุ่มเรทราคาใหม่' })).toBeVisible();

    await coupon.toggleAreaBased();
    // OFF อีกครั้ง: กล่องต้องซ่อนกลับไป
    await expect(page.locator('.min-spend-input')).toHaveCount(0);
  });

  test('TC-ADM-02A — เปิด Area-Based แต่ไม่กรอกอะไรเลยในการ์ดเรทราคา กด NEXT ต้องติด validation', async ({ page }) => {
    const { coupon } = await openStep3(page, 'VALID-EMPTY');
    await coupon.toggleAreaBased();

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 3' })).toBeVisible();
  });

  test('TC-ADM-02B — กรอกชื่อกลุ่มแต่ไม่เลือกพื้นที่/ไม่กรอกยอดขั้นต่ำ กด NEXT ต้องติด validation', async ({ page }) => {
    const { coupon } = await openStep3(page, 'VALID-NOAREA-NOAMT');
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'เรททดสอบ', minSpend: '' });

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 3' })).toBeVisible();
  });

  test('TC-ADM-02C — กรอกยอดขั้นต่ำแล้วแต่ยังไม่เลือกพื้นที่ กด NEXT ต้องติด validation', async ({ page }) => {
    const { coupon } = await openStep3(page, 'VALID-NOAREA');
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'เรททดสอบ', minSpend: 500 });

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 3' })).toBeVisible();
  });
});

test.describe('Web-Admin: Create Coupon Wizard — Step 3→4 regression (ทั้ง 4 ระดับพื้นที่)', () => {
  // ครอบคลุมบั๊กเดิมที่ Dev แก้แล้ว (ยืนยัน 2026-09-17 ด้วย coupon id=19429 ระดับตำบล) — คงเทสไว้ทั้ง 4 ระดับ
  // เป็น regression suite ถาวร กันบั๊กกลับมาแบบเจาะจงบางระดับในอนาคต

  test('TC-ADM-02D-1 — เลือกพื้นที่ระดับ "ภาค" ทั้งภาค แล้วกด NEXT ต้องไป Step 4 ได้', async ({ page }) => {
    const { coupon } = await openStep3(page, 'REGION-NEUA');
    await coupon.setDefaultMinAmount(500);
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'เรทภาคเหนือ', minSpend: 1500 });
    await coupon.openAreaPicker();
    await coupon.checkNodeCheckbox('เหนือ');

    const chips = await coupon.selectedAreaChips();
    expect(chips).toContainEqual({ level: 'ภาค', name: 'เหนือ' });

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 4' })).toBeVisible();
  });

  test('TC-ADM-02D-2 — เลือกพื้นที่ระดับ "จังหวัด" ล้วนๆ แล้วกด NEXT ต้องไป Step 4 ได้', async ({ page }) => {
    const { coupon } = await openStep3(page, 'PROVINCE-CHIANGMAI');
    await coupon.setDefaultMinAmount(500);
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'เรทจังหวัดเชียงใหม่', minSpend: 1500 });
    await coupon.openAreaPicker();
    const regionNode = await coupon.expandNode('เหนือ');
    await coupon.checkNodeCheckbox('เชียงใหม่', regionNode);

    const chips = await coupon.selectedAreaChips();
    expect(chips).toContainEqual({ level: 'จังหวัด', name: 'เชียงใหม่' });

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 4' })).toBeVisible();
  });

  test('TC-ADM-02D-3 — เลือกพื้นที่ระดับ "อำเภอ" ล้วนๆ แล้วกด NEXT ต้องไป Step 4 ได้', async ({ page }) => {
    const { coupon } = await openStep3(page, 'DISTRICT-MUEANG-CM');
    await coupon.setDefaultMinAmount(500);
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'เรทอำเภอเมืองเชียงใหม่', minSpend: 1500 });
    await coupon.openAreaPicker();
    const regionNode = await coupon.expandNode('เหนือ');
    const provinceNode = await coupon.expandNode('เชียงใหม่', regionNode);
    await coupon.checkNodeCheckbox('เมืองเชียงใหม่', provinceNode);

    const chips = await coupon.selectedAreaChips();
    expect(chips).toContainEqual({ level: 'อำเภอ', name: 'เมืองเชียงใหม่' });

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 4' })).toBeVisible();
  });

  test('TC-ADM-02D-4 — เลือกพื้นที่ระดับ "ตำบล" เดี่ยวๆ แล้วกด NEXT ต้องไป Step 4 ได้ (RESOLVED, id=19429)', async ({ page }) => {
    const { coupon } = await openStep3(page, 'TAMBON-SRIPHUM');
    await coupon.setDefaultMinAmount(500);
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'เรทเชียงใหม่ (ต.ศรีภูมิ)', minSpend: 1500 });
    await coupon.openAreaPicker();
    await coupon.selectSubdistrictBySearch('ศรีภูมิ', { withinDistrict: 'เมืองเชียงใหม่' });

    const chips = await coupon.selectedAreaChips();
    expect(chips).toContainEqual({ level: 'ตำบล', name: 'ศรีภูมิ' });

    await coupon.clickNext();
    await expect(page.locator('h1,h2,h3,h4', { hasText: 'STEP 4' })).toBeVisible();
  });
});

test.describe('Web-Admin: Create Coupon Wizard — Tree cascade & Cross-card exclusivity', () => {
  test('TC-ADM-03 — เลือกทั้งภาค แล้วติ๊กออกเฉพาะ 1 อำเภอ ต้อง Auto-Unpack คงพื้นที่อื่นไว้ครบ', async ({ page }) => {
    const { coupon } = await openStep3(page, 'CASCADE-UNPACK');
    await coupon.setDefaultMinAmount(500);
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'การ์ด 1', minSpend: 1000 });
    await coupon.openAreaPicker(0);
    const card0 = coupon.rateCardContainer(0);

    // ⚠️ ต้องเช็ค checkbox ภาคตอนยังปิด (collapsed) ก่อน แล้วค่อย expand ทีเดียวทีหลัง — expand-ก่อน-check ทำให้
    // expand ครั้งที่ 2 ไปโดน toggle ปิดกลับ (checkbox cascade re-render ต้นไม้)
    await coupon.checkNodeCheckbox('เหนือ', card0);
    const regionNode = await coupon.expandNode('เหนือ', card0);
    const chiangmaiNode = await coupon.expandNode('เชียงใหม่', regionNode);

    const maerimNode = chiangmaiNode.locator('.tree-node').filter({ has: page.locator('.node-title, strong.node-title', { hasText: 'แม่ริม' }) }).first();
    const mueangCmNode = chiangmaiNode.locator('.tree-node').filter({ has: page.locator('.node-title, strong.node-title', { hasText: 'เมืองเชียงใหม่' }) }).first();
    await expect(maerimNode.locator('input[type="checkbox"]').first()).toBeChecked();
    await expect(mueangCmNode.locator('input[type="checkbox"]').first()).toBeChecked();

    await maerimNode.locator('.tree-checkbox-label input[type="checkbox"]').first().uncheck();
    await page.waitForTimeout(800);

    // ground truth คือรายการ chips (สิ่งที่ backend ใช้จริง) ไม่ใช่ checkbox state ดิบในต้นไม้ — พบว่า checkbox
    // ของจังหวัดพี่น้องที่ไม่ได้ถูกแตะ (เช่น ลำพูน) อาจโชว์ค้างเป็น unchecked หลัง auto-unpack ทั้งที่ chips/ข้อมูลจริง
    // ยังมีอยู่ครบ (บั๊กเล็กๆ ด้าน UI sync ไม่กระทบข้อมูลจริง — บันทึกไว้ใน qa-context.md)
    await expect(maerimNode.locator('input[type="checkbox"]').first()).not.toBeChecked();
    const chips = await coupon.selectedAreaChips(0);
    expect(chips.length).toBeGreaterThan(1); // ต้อง unpack ออกจากภาคเดียว เป็นหลายรายการ
    expect(chips).toContainEqual({ level: 'อำเภอ', name: 'เมืองเชียงใหม่' }); // อำเภอพี่น้องใน จ.เชียงใหม่ ต้องคงอยู่
    expect(chips).toContainEqual({ level: 'จังหวัด', name: 'ลำพูน' }); // จังหวัดอื่นในภาคเหนือ ต้องคงอยู่ทั้งจังหวัด
    expect(chips.some((c) => c.name === 'แม่ริม')).toBe(false); // อำเภอที่ติ๊กออก ต้องไม่อยู่ในรายการอีก
  });

  test('TC-ADM-04 — เลือกพื้นที่ซ้ำข้ามการ์ด: พื้นที่ที่การ์ด 1 ใช้แล้วต้อง Disable ในการ์ด 2 พร้อม lock-badge', async ({ page }) => {
    const { coupon } = await openStep3(page, 'CROSS-CARD-LOCK');
    await coupon.setDefaultMinAmount(500);
    await coupon.toggleAreaBased();
    await coupon.addRateGroup({ title: 'การ์ด 1', minSpend: 1000 });
    await coupon.openAreaPicker(0);
    const card0 = coupon.rateCardContainer(0);
    const regionNode0 = await coupon.expandNode('เหนือ', card0);
    await coupon.checkNodeCheckbox('เชียงใหม่', regionNode0); // การ์ด 1 เลือกเฉพาะ จ.เชียงใหม่ ทั้งจังหวัด

    await coupon.addAnotherRateCard();
    await coupon.addRateGroup({ title: 'การ์ด 2', minSpend: 2000 }, 1);
    await coupon.openAreaPicker(1);
    const card1 = coupon.rateCardContainer(1);
    const regionNode1 = await coupon.expandNode('เหนือ', card1);

    const chiangmaiInCard2 = regionNode1.locator('.tree-node').filter({ has: page.locator('.node-title, strong.node-title', { hasText: 'เชียงใหม่' }) }).first();
    await expect(chiangmaiInCard2.locator('input[type="checkbox"]').first()).toBeDisabled();
    await expect(chiangmaiInCard2.locator('.lock-badge')).toContainText('การ์ด 1');

    // จังหวัดอื่นที่การ์ด 1 ไม่ได้แตะ (ลำพูน) ต้องยังเลือกได้ปกติในการ์ด 2 — ยืนยันว่า lock ไม่กว้างเกินขอบเขตจริง
    const lamphunInCard2 = regionNode1.locator('.tree-node').filter({ has: page.locator('.node-title, strong.node-title', { hasText: 'ลำพูน' }) }).first();
    await expect(lamphunInCard2.locator('input[type="checkbox"]').first()).toBeEnabled();
  });
});

test.describe('Web-Admin: Edit Coupon — persistence & Area-Based toggle visibility', () => {
  test('TC-ADM-05A — Edit + COMPLETE ของคูปองปกติ (ไม่ใช่ Area-Based) บันทึกค่าที่แก้ไขได้จริง', async ({ page }) => {
    const coupon = new AdminCouponPage(page);
    await coupon.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
    await coupon.gotoCreate(ADMIN_BASE_URL);

    const ts = Date.now();
    const code = `QA-EDIT-NORMAL-${ts}`;
    let capturedId: number | null = null;
    page.on('response', (res) => {
      const m = res.request().url().match(/\/v3\/admin\/coupons\/(\d+)/);
      if (m && res.request().method() !== 'GET') capturedId = Number(m[1]);
    });

    await coupon.fillStep1({ name: `QA Edit Normal ${ts}`, code });
    await coupon.clickNext();
    await coupon.clickNext();
    await coupon.setDefaultMinAmount(100);
    await coupon.clickNext();
    await coupon.clickNext();
    await coupon.clickNext();
    await coupon.clickComplete();
    await page.waitForTimeout(1000);

    expect(capturedId).not.toBeNull();
    const id = capturedId as unknown as number;

    await coupon.gotoEdit(ADMIN_BASE_URL, id);
    await coupon.jumpToStep(3);
    await coupon.setDefaultMinAmount(101);
    await coupon.clickComplete();

    await coupon.gotoEdit(ADMIN_BASE_URL, id);
    await coupon.jumpToStep(3);
    await expect(page.locator('input[placeholder="ยอดสั่งซื้อขั้นต่ำ"]').first()).toHaveValue('101');
  });

  // ⚠️ ผูกกับ coupon id=19429 ที่มีอยู่แล้วบน staging (สร้างไว้ตอน verify fix) — ถ้าถูกลบทิ้งตอนทำ cleanup
  // ในอนาคต ต้องแก้ test นี้ให้สร้างคูปอง Area-Based ของตัวเองก่อน (ดู e2e-correct-full-flow.ts เป็นแบบอย่าง)
  test('TC-ADM-05B — Edit Area-Based coupon (id=19429) ต้องเห็น Toggle เปิด + chips ถูกต้อง', async ({ page }) => {
    const coupon = new AdminCouponPage(page);
    await coupon.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
    await coupon.gotoEdit(ADMIN_BASE_URL, 19429);
    await coupon.jumpToStep(3);

    await expect(page.locator('#is_area_min_amount')).toBeChecked();
    // ⚠️ พบว่า chip name resolve จาก district_id → ชื่อจริง ("ตำบล ศรีภูมิ") เป็น async แยกจากการโหลดหน้า
    // บางครั้งโชว์ placeholder ดิบ "dist-5119" ถ้าอ่านเร็วเกินไป — poll รอจนกว่าจะ resolve เป็นชื่อจริงแล้วค่อย assert
    await expect
      .poll(async () => (await coupon.selectedAreaChips()).map((c) => c.name), { timeout: 10000 })
      .toContainEqual('ศรีภูมิ');
    const chips = await coupon.selectedAreaChips();
    expect(chips).toContainEqual({ level: 'ตำบล', name: 'ศรีภูมิ' });
  });
});
