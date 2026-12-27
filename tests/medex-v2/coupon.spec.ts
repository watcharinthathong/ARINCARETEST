import { test, expect, type Page } from '@playwright/test';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { main, openCart, restoreCart, B, N, add, B_, note, qty } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 25 คูปอง (ระดับตะกร้า ไม่ชำระ) บนร้าน B (MKPv2) 1354 — คูปอง QA-MXV2-CP-* id 19492–19506
 * BLOPRESS ฿10 (ไม่มีโปร) ใช้ปรับยอด; ระวัง ORDB ลดท้ายบิล ฿100 เมื่อยอด ≥ ฿1,000 (คูปองคิดหลังโปร)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/coupon.spec.ts --project=chromium
 */
const card = (page: Page) => main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: B, exact: true }) })
  .filter({ hasText: 'รวมร้านนี้' }).last();
const dlgOf = (page: Page) => page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });

/** พิมพ์โค้ดในช่องร้าน B → dialog → กด "ใช้โค้ด" ถ้ากดได้ — คืนข้อความ dialog และว่ากดใช้ได้ไหม */
async function useCode(page: Page, code: string) {
  await page.getByRole('textbox', { name: `โค้ดส่วนลดร้าน ${B}` }).fill(code);
  await card(page).getByRole('button', { name: 'ใช้คูปอง' }).click();
  const dlg = dlgOf(page);
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(1500);
  const text = (await dlg.innerText()).replace(/\s+/g, ' ');
  const use = dlg.getByRole('button', { name: 'ใช้โค้ด' });
  let used = false;
  if ((await use.count()) && (await use.first().isEnabled())) {
    await use.first().click();
    used = true;
    await page.waitForTimeout(2500);
  }
  let after = '';
  if (await dlg.isVisible()) {
    after = (await dlg.innerText()).replace(/\s+/g, ' ');
    await dlg.getByRole('button', { name: 'ปิด' }).first().click().catch(() => page.keyboard.press('Escape'));
  }
  expect(`${text} ${after}`, 'ไม่มี Server Action error').not.toMatch(/Server Action/);
  return { text, used, after };
}
const coupon = async (page: Page) => (await B_(page)).coupon;
async function removeCoupon(page: Page) {
  const rm = card(page).getByRole('button', { name: 'ลบคูปอง' });
  for (let i = 0; i < 8 && (await rm.count()); i++) {
    if (await rm.first().isEnabled()) await rm.first().click();
    await page.waitForTimeout(1500);
  }
}
/** ใช้โค้ดแล้วคืนส่วนลดคูปองของร้าน B (ค่าลบ, 0 = ไม่ได้) */
async function tryCode(page: Page, code: string) {
  const r = await useCode(page, code);
  await openCart(page);
  const c = await coupon(page);
  note(`${code}: ใช้โค้ด=${r.used ? 'กดได้' : 'กดไม่ได้'} ส่วนลด ${c} | ${r.text.slice(0, 200)}${r.after ? ' → ' + r.after.slice(0, 120) : ''}`);
  return c;
}

test.describe('MedEx V2 · คูปองร้าน B (MKPv2)', () => {
  useLoggedIn();
  test.beforeEach(async ({ page }) => restoreCart(page));
  test.afterEach(async ({ page }) => restoreCart(page));

  test('TC-MXV2-270 คูปอง PCT 10% สูงสุด ฿100', async ({ page }) => {
    await add(page, 3107, 80);
    await openCart(page);
    expect(await tryCode(page, 'QA-MXV2-CP-PCT'), '฿800 → ลด ฿80').toBe(-80);
    await qty(page, N.BLO, 100);
    const s = await B_(page);
    note(`฿1,000: โปรท้ายบิล ${s.promo} คูปอง ${s.coupon}`);
    expect(s.coupon, '10% ของยอดหลังโปร (900) หรือ 1,000').toBe(-Math.min(100, Math.round((1000 + s.promo) * 10) / 100));
    await qty(page, N.BLO, 300);
    expect(await coupon(page), '฿3,000 → ชนเพดาน ฿100').toBe(-100);
  });

  test('TC-MXV2-271 คูปอง MIN ขั้นต่ำ ฿500 ที่ 490/500/510', async ({ page }) => {
    await add(page, 3107, 49);
    await openCart(page);
    expect(await tryCode(page, 'QA-MXV2-CP-MIN'), '฿490 ใช้ไม่ได้').toBe(0);
    await qty(page, N.BLO, 50);
    expect(await tryCode(page, 'QA-MXV2-CP-MIN'), '฿500').toBe(-50);
    await qty(page, N.BLO, 51);
    expect(await coupon(page), '฿510').toBe(-50);
    note('ราคาเต็มบาท สร้าง 499.99 ไม่ได้ — ทดสอบ 490/500/510');
  });

  test('TC-MXV2-272 ยอดก่อนส่วนลดรายตัว ≥ ขั้นต่ำ แต่หลังลด < ขั้นต่ำ', async ({ page }) => {
    await add(page, 1220, 3); // 306 → 286
    await add(page, 3107, 20); // 200
    await openCart(page);
    expect((await B_(page)).items, 'net 486 (ก่อนลด 506)').toBe(486);
    const c = await tryCode(page, 'QA-MXV2-CP-MIN');
    note(`ยอดก่อนลด 506 / หลังลดรายตัว 486 กับขั้นต่ำ 500 → ${c ? 'ใช้ได้ (นับก่อนลด)' : 'ใช้ไม่ได้ (นับหลังลด)'}`);
  });

  test('TC-MXV2-274 คูปอง QTY มีใบเดียว', async ({ page }) => {
    const [r] = await dbQuery<{ n: number }>('SELECT COUNT(*) n FROM coupons_redeems WHERE coupon_id=19501');
    await add(page, 3107, 10);
    await openCart(page);
    const c = await tryCode(page, 'QA-MXV2-CP-QTY');
    note(`redeem เดิม ${r.n} ใบ → ส่วนลด ${c}`);
    expect(c, r.n >= 1 ? 'ใช้ครบแล้วต้องใช้ไม่ได้' : 'ยังเหลือต้องใช้ได้').toBe(r.n >= 1 ? 0 : -30);
  });

  test('TC-MXV2-275 คูปอง REG เฉพาะราคาปกติ ไม่ลดสินค้าโปร', async ({ page }) => {
    await add(page, 1220, 3); // STERON โปร 286
    await add(page, 3107, 50); // ราคาปกติ 500
    await openCart(page);
    const c = await tryCode(page, 'QA-MXV2-CP-REG');
    expect(c, '10% ของ 500 (ไม่รวม STERON)').toBe(-50);
  });

  test('TC-MXV2-277 คูปอง CAT เฉพาะ ACCUPRIL', async ({ page }) => {
    await add(page, 3107, 10);
    await openCart(page);
    expect(await tryCode(page, 'QA-MXV2-CP-CAT'), 'ไม่มีสินค้าในรายการ').toBe(0);
    await add(page, 2580, 1);
    await openCart(page);
    expect(await tryCode(page, 'QA-MXV2-CP-CAT'), 'มี ACCUPRIL').toBe(-40);
  });

  test('TC-MXV2-278 คูปองเฉพาะร้านอื่น ใช้กับร้าน B ไม่ได้', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    // QA-MXV2-CP-OTH ผูก coupons_companies = 1309 (ARINCARE SHOP) เท่านั้น
    expect(await tryCode(page, 'QA-MXV2-CP-OTH'), 'OTH เฉพาะ ARINCARE SHOP').toBe(0);
  });

  test('TC-MXV2-279 คูปอง FIRST สั่งครั้งแรก — 1469 เคยสั่งแล้ว', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    expect(await tryCode(page, 'QA-MXV2-CP-FIRST')).toBe(0);
  });

  test('TC-MXV2-280 คูปองลดค่าส่ง เมื่อร้านไม่มีค่าส่ง ยอดไม่ติดลบ', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    for (const code of ['QA-MXV2-CP-SHIP', 'QA-MXV2-CP-SHIPF']) {
      await tryCode(page, code);
      const s = await B_(page);
      note(`${code}: ค่าส่ง ${s.ship} คูปอง ${s.coupon} รวม ${s.total}`);
      expect(s.total, 'ยอดไม่ลดต่ำกว่าสินค้า (ค่าส่ง 0)').toBe(600);
      await removeCoupon(page);
    }
  });

  test('TC-MXV2-284 คูปอง DRAFT/EXP/FUT/BLOCK ใช้ไม่ได้', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    for (const code of ['QA-MXV2-CP-DRAFT', 'QA-MXV2-CP-EXP', 'QA-MXV2-CP-FUT', 'QA-MXV2-CP-BLOCK'])
      expect.soft(await tryCode(page, code), code).toBe(0);
  });

  test('TC-MXV2-285 พิมพ์โค้ด: ถูก / ตัวเล็ก / มีช่องว่าง / ผิด / อักขระพิเศษ', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    for (const code of ['QA-MXV2-NOPE', 'QA-MXV2-CP-M!N<>', 'qa-mxv2-cp-min', '  QA-MXV2-CP-MIN  ']) {
      const c = await tryCode(page, code);
      if (/NOPE|!/.test(code)) expect.soft(c, code).toBe(0);
      await removeCoupon(page);
    }
    expect(await tryCode(page, 'QA-MXV2-CP-MIN'), 'โค้ดถูก').toBe(-50);
  });

  test('TC-MXV2-288 ลด qty จนต่ำกว่าขั้นต่ำ คูปองถูกถอด', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    expect(await tryCode(page, 'QA-MXV2-CP-MIN')).toBe(-50);
    await qty(page, N.BLO, 40);
    await openCart(page);
    const t = (await card(page).innerText()).replace(/\s+/g, ' ');
    note(`หลังลดเหลือ ฿400: ${t.match(/คูปอง[^฿]{0,60}฿[\d,.]+/)?.[0]}`);
    expect(await coupon(page), 'ไม่ถึงขั้นต่ำต้องไม่ลด').toBe(0);
  });

  test('TC-MXV2-289 คูปองมากกว่ายอด ยอดไม่ติดลบ', async ({ page }) => {
    await add(page, 3107, 2); // ฿20
    await openCart(page);
    await tryCode(page, 'QA-MXV2-CP-UPU'); // ฿30
    const s = await B_(page);
    note(`ยอด 20 + คูปอง ฿30 → คูปอง ${s.coupon} รวม ${s.total}`);
    expect(s.total).toBeGreaterThanOrEqual(0);
  });

  test('TC-MXV2-294 dialog คูปองร้าน B แสดงเฉพาะที่ใช้ได้', async ({ page }) => {
    await add(page, 3107, 60);
    await openCart(page);
    await card(page).getByRole('button', { name: 'เลือกคูปอง' }).click();
    const dlg = dlgOf(page);
    await expect(dlg).toBeVisible();
    await page.waitForTimeout(2000);
    const t = (await dlg.innerText()).replace(/\s+/g, ' ');
    const shown = [...new Set(t.match(/QA-MXV2-CP-[A-Z]+/g) ?? [])];
    note(`dialog แสดง: ${shown.join(', ')}`);
    expect(shown.filter((c) => /-(DRAFT|EXP|FUT|BLOCK|OTH)$/.test(c)), 'ไม่ควรเห็น').toEqual([]);
    await dlg.getByRole('button', { name: 'ปิด' }).first().click().catch(() => page.keyboard.press('Escape'));
  });
});
