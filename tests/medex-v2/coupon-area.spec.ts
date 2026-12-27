import 'dotenv/config';
import { test, expect, type Page, type Browser } from '@playwright/test';
import { AdminCouponPage } from '../../pages/AdminCouponPage.js';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn, STATE } from './auth.js';
import { dbQuery } from './db.js';
import { main, openCart, B, N, add, B_, note, qty, cartLines } from './cart-helpers.js';
import { card, addrItem, ensureAddress, pickAddress, shipText, couponCard, removeCoupon } from './coupon-helpers.js';

/**
 * MedEx React V2 — โมดูล 25 คูปองขั้นต่ำตามพื้นที่ (QA-MXV2-CP-AREA 19506: −฿50 ขั้นต่ำ ฿500 / ภาคเหนือ ฿1,500)
 * อนุมัติ 25/12: เพิ่มที่อยู่ QA-MXV2-ADDR-* (เชียงใหม่/ขอนแก่น) สลับที่อยู่จัดส่งในตะกร้า แล้วคืนเป็นที่อยู่เดิม + ลบที่อยู่ QA
 * แตะเฉพาะบรรทัดร้าน B — ตะกร้าเดิม (ARC: TIFFY ×1 + เยลลี่ ×1, B: BLOPRESS ×30) ห้ามลบ; afterAll คืน B เป็น BLOPRESS ×30
 * ยอด: BLOPRESS ฿10/แผง + Test Product 6 ฿43/BX (catalog 2400) → 499 = 37×10 + 3×43, 1,499 = 137×10 + 3×43
 * ระวังโปรท้ายบิล ORDB −฿100 เมื่อยอด ≥ ฿1,000 (คูปองคิดหลังโปร)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/coupon-area.spec.ts --project=chromium --workers=1
 */
const AREA = 'QA-MXV2-CP-AREA';
const MIN = 'QA-MXV2-CP-MIN';
const TP6 = 'Test Product 6';
const HOME = '12 เลียบทางด่วนดาวคะนอง c';
const CM = 'QA-MXV2-ADDR-CM';
const KK = 'QA-MXV2-ADDR-KK';
const LP = 'QA-MXV2-ADDR-LP';
const ADDRS: [string, string][] = [[CM, 'เชียงใหม่'], [KK, 'ขอนแก่น'], [LP, 'ลำปาง']];
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';

/** ตั้งบรรทัดร้าน B: BLOPRESS × blo, Test Product 6 × tp6 (0 = ลบ) */
async function setB(page: Page, blo: number, tp6: number) {
  await openCart(page);
  let lines = await cartLines(page);
  if (tp6 > 0 && !(TP6 in lines)) { await add(page, 2400, tp6); await openCart(page); lines = await cartLines(page); }
  if (tp6 > 0 && lines[TP6] !== tp6) await qty(page, TP6, tp6);
  if (tp6 === 0 && TP6 in lines) {
    await main(page).getByRole('button', { name: `ลบ ${TP6} ออกจากตะกร้า`, exact: true }).first().click();
    await page.waitForTimeout(2000);
  }
  if ((await cartLines(page))[N.BLO] !== blo) await qty(page, N.BLO, blo);
  await openCart(page);
  return B_(page);
}

type Rule = { rule_level: string; region_id: number | null; province_id: number | null; min_amount: string; group_title: string };
const rules = () => dbQuery<Rule>('SELECT r.rule_level, r.region_id, r.province_id, g.min_amount, g.group_title FROM coupon_location_rules r JOIN coupon_location_groups g ON g.id=r.location_group_id WHERE r.coupon_id=19506');
/** admin แก้คูปอง 19506 step 3: split = แยก จ.เชียงใหม่ ออกจากการ์ดภาคเหนือไปการ์ดใหม่ ฿1,000 / !split = ลบการ์ดนั้น + ติ๊กเชียงใหม่คืนการ์ดภาคเหนือ */
async function editArea(browser: Browser, split: boolean) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const c = new AdminCouponPage(page);
  await c.login(ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await c.gotoEdit(ADMIN, 19506);
  await c.jumpToStep(3);
  await page.waitForTimeout(3000); // การ์ดที่ 2 render ช้า อ่านเร็วไปจะเห็นพื้นที่รวมอยู่การ์ดเดียว
  const cards = page.locator('.location-rate-group-card');
  if (split) {
    await c.openAreaPicker(0);
    const r0 = await c.expandNode('เหนือ', c.rateCardContainer(0));
    await r0.locator('.tree-node').filter({ has: page.locator('.node-title, strong.node-title', { hasText: 'เชียงใหม่' }) }).first().locator('.tree-checkbox-label input[type="checkbox"]').first().uncheck();
    await c.addAnotherRateCard();
    await c.addRateGroup({ title: 'QA-MXV2 เชียงใหม่', minSpend: 1000 }, 1);
    await c.openAreaPicker(1);
    await c.checkNodeCheckbox('เชียงใหม่', await c.expandNode('เหนือ', c.rateCardContainer(1)));
  } else { // คืนเป็นการ์ดเดียว "เรทภาคเหนือ" ฿1,500 ระดับภาค (ติ๊กครบ 9 จังหวัดจะได้กฎรายจังหวัด ไม่ใช่ REGION)
    while ((await cards.count()) > 1) { await cards.last().locator('button[title="ลบกลุ่มเรทนี้"]').click(); await page.waitForTimeout(1000); }
    await c.addRateGroup({ title: 'เรทภาคเหนือ', minSpend: 1500 }, 0);
    await c.openAreaPicker(0);
    await c.rateCardContainer(0).locator('button', { hasText: /ล้างทั้งหมด/ }).click().catch(() => {});
    await page.waitForTimeout(800);
    await c.checkNodeCheckbox('เหนือ', c.rateCardContainer(0));
  }
  const chips = [await c.selectedAreaChips(0), split ? await c.selectedAreaChips(1) : []];
  await c.clickComplete();
  await page.waitForTimeout(2000);
  await ctx.close();
  return chips;
}

test.describe('MedEx V2 · คูปองขั้นต่ำตามพื้นที่', () => {
  useLoggedIn();
  test.describe.configure({ mode: 'default' });

  test.beforeEach(async ({ page }) => {
    for (const [a, p] of ADDRS) await ensureAddress(page, a, p);
    await openCart(page);
    await removeCoupon(page);
  });
  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: STATE });
    const page = await ctx.newPage();
    await openCart(page);
    await removeCoupon(page);
    if (!(await shipText(page)).includes(HOME)) await pickAddress(page, HOME);
    await setB(page, 30, 0);
    // ลบที่อยู่ QA (native confirm)
    await new MedExV2Page(page).goto('/address');
    page.on('dialog', (d) => d.accept());
    for (const [a] of ADDRS) {
      const del = addrItem(page, a).getByRole('button', { name: /^ลบที่อยู่/ });
      for (let k = await del.count(); k > 0; k = await del.count()) { await del.first().click(); await page.waitForTimeout(2000); }
    }
    await openCart(page);
    note(`คืนค่า: ที่อยู่ "${(await shipText(page)).slice(0, 80)}" ตะกร้า ${JSON.stringify(await cartLines(page))}`);
    await ctx.close();
  });

  test('TC-MXV2-391 admin คูปอง AREA ตรงกับ DB (location rules)', async () => {
    const c = (await dbQuery<{ min_amount: number; is_area_min_amount: number }>('SELECT min_amount, is_area_min_amount FROM coupons WHERE id=19506'))[0];
    const r = await dbQuery<{ rule_level: string; region_id: number; province_id: number | null; min_amount: string; group_title: string }>(
      'SELECT r.rule_level, r.region_id, r.province_id, g.min_amount, g.group_title FROM coupon_location_rules r JOIN coupon_location_groups g ON g.id=r.location_group_id WHERE r.coupon_id=19506');
    note(`coupons.min_amount ${c.min_amount} is_area_min_amount ${c.is_area_min_amount} | rules ${JSON.stringify(r)}`);
    expect(c.is_area_min_amount).toBe(1);
    expect(Number(c.min_amount)).toBe(500);
    expect(r.some((x) => x.rule_level === 'REGION' && x.region_id === 3 && Number(x.min_amount) === 1500)).toBe(true);
  });

  test('TC-MXV2-382 กทม.: ฿499 ใช้ไม่ได้ / ฿500 ลด ฿50', async ({ page }) => {
    await openCart(page);
    if (!(await shipText(page)).includes(HOME)) await pickAddress(page, HOME);
    const s499 = await setB(page, 37, 3);
    const c499 = await couponCard(page, AREA, true);
    const s500 = await setB(page, 7, 10);
    const c500 = await couponCard(page, AREA, true);
    const after = await B_(page);
    await page.screenshot({ path: 'results/medex-v2/area-382.png', fullPage: true });
    note(`฿${s499.items}: ${c499.enabled ? 'กดได้' : 'กดไม่ได้'} "${c499.text}" | ฿${s500.items}: ${c500.enabled ? 'กดได้' : 'กดไม่ได้'} → ${JSON.stringify(after)}`);
    expect(s499.items).toBe(499);
    expect(c499.enabled).toBe(false);
    expect(c499.text).toMatch(/500\.00 บาท/);
    expect(s500.items).toBe(500);
    expect(after.coupon).toBe(-50);
    expect(after.total).toBe(450 + after.ship);
  });

  test('TC-MXV2-383 เชียงใหม่: ฿1,499 ใช้ไม่ได้ (ขั้นต่ำ ฿1,500) / ฿1,500 ใช้ได้', async ({ page }) => {
    await openCart(page);
    const m = await pickAddress(page, CM);
    const s1 = await setB(page, 137, 3);
    const c1 = await couponCard(page, AREA, true);
    const s2 = await setB(page, 107, 10);
    const c2 = await couponCard(page, AREA, true);
    const t2 = await B_(page);
    let c3: typeof c2 | null = null;
    let t3: typeof t2 | null = null;
    if (!c2.enabled) { // ถ้าขั้นต่ำนับหลังโปรท้ายบิล (−฿100) — ลองยอดหลังโปรถึง 1,500
      await setB(page, 117, 10);
      c3 = await couponCard(page, AREA, true);
      t3 = await B_(page);
    }
    await page.screenshot({ path: 'results/medex-v2/area-383.png', fullPage: true });
    note(`modal เปลี่ยนที่อยู่ "${m}" | ${JSON.stringify(s1)} ${c1.enabled ? 'กดได้' : 'กดไม่ได้'} "${c1.text}" | ${JSON.stringify(s2)} ${c2.enabled ? 'กดได้' : 'กดไม่ได้'} "${c2.text}" → ${JSON.stringify(t2)}${c3 ? ` | ฿1,600: ${c3.enabled} "${c3.text}" → ${JSON.stringify(t3)}` : ''}`);
    expect(s1.items).toBe(1499);
    expect(c1.enabled).toBe(false);
    expect(c1.text, 'ข้อความบอกขั้นต่ำภาคเหนือ ฿1,500').toMatch(/1,500\.00 บาท/);
    expect.soft(c2.enabled, '฿1,500 ใช้ได้').toBe(true);
    expect.soft(t2.coupon).toBe(-50);
  });

  test('TC-MXV2-384 ขอนแก่น (นอกภาคเหนือ): ฿500 ใช้ได้', async ({ page }) => {
    await openCart(page);
    await pickAddress(page, KK);
    const s = await setB(page, 7, 10);
    const c = await couponCard(page, AREA, true);
    const t = await B_(page);
    note(`${JSON.stringify(s)} ${c.enabled ? 'กดได้' : 'กดไม่ได้'} "${c.text}" → ${JSON.stringify(t)} | ที่อยู่ "${await shipText(page)}"`);
    expect(c.enabled).toBe(true);
    expect(t.coupon).toBe(-50);
  });

  test('TC-MXV2-386 / 387 ใช้คูปองที่ กทม. ฿800 แล้วเปลี่ยนเป็นเชียงใหม่', async ({ page }) => {
    await openCart(page);
    if (!(await shipText(page)).includes(HOME)) await pickAddress(page, HOME);
    await setB(page, 80, 0);
    const cBkk = await couponCard(page, AREA, true);
    const before = await B_(page);
    const m = await pickAddress(page, CM);
    const after = await B_(page);
    await page.screenshot({ path: 'results/medex-v2/area-386.png', fullPage: true });
    const cCm = await couponCard(page, AREA, false);
    note(`กทม. ฿800: ${cBkk.enabled ? 'กดได้' : 'กดไม่ได้'} "${cBkk.text}" → ${JSON.stringify(before)} | เปลี่ยนเป็นเชียงใหม่: modal "${m}" → ${JSON.stringify(after)} | การ์ดคูปองตอนนี้ ${cCm.enabled ? 'กดได้' : 'กดไม่ได้'} "${cCm.text}"`);
    expect(before.coupon).toBe(-50);
    expect.soft(m, '386: modal เตือนยอดไม่ถึงขั้นต่ำพื้นที่ใหม่').toMatch(/1,500|ขั้นต่ำ|คูปอง/);
    expect.soft(after.coupon, '386: คูปองถูกถอด').toBe(0);
    expect.soft(cCm.text, '387: การ์ดแสดงขั้นต่ำตามพื้นที่ปัจจุบัน ฿1,500').toMatch(/1,500\.00 บาท/);
    expect.soft(cCm.enabled, '387: กดใช้ไม่ได้').toBe(false);
  });

  test('TC-MXV2-390 คูปองปกติ MIN ที่เชียงใหม่ ฿500 แล้วเปลี่ยนเป็น กทม.', async ({ page }) => {
    await openCart(page);
    await pickAddress(page, CM);
    await setB(page, 50, 0);
    const c = await couponCard(page, MIN, true);
    const before = await B_(page);
    const m = await pickAddress(page, HOME);
    const after = await B_(page);
    note(`เชียงใหม่ ฿500 MIN: ${c.enabled ? 'กดได้' : 'กดไม่ได้'} "${c.text}" → ${JSON.stringify(before)} | เปลี่ยนเป็น กทม.: modal "${m}" → ${JSON.stringify(after)}`);
    expect(c.enabled).toBe(true);
    expect(before.coupon).toBe(-50);
    expect(after.coupon, 'ยังใช้คูปองอยู่').toBe(-50);
    expect(m, 'ไม่ขึ้น modal เตือน').toBe('');
  });
  test('TC-MXV2-385 กฎระดับจังหวัด: เชียงใหม่ ฿1,000 / ลำปาง ฿1,500', async ({ page, browser }) => {
    test.setTimeout(300000);
    try {
      const chips = await editArea(browser, true);
      await expect.poll(async () => (await rules()).some((x) => x.province_id === 38 && Number(x.min_amount) === 1000), { timeout: 60000 }).toBe(true);
      const r = await rules();
      note(`admin หลังแยก: การ์ด1 ${chips[0].map((x) => x.name).join(',')} | การ์ด2 ${chips[1].map((x) => x.name).join(',')} | DB ${JSON.stringify(r.map((x) => [x.rule_level, x.region_id, x.province_id, Number(x.min_amount)]))}`);
      expect(r.some((x) => x.rule_level === 'PROVINCE' && x.province_id === 38 && Number(x.min_amount) === 1000)).toBe(true);
      await openCart(page);
      await pickAddress(page, CM);
      const s = await setB(page, 110, 0); // ฿1,100 − โปรท้ายบิล ฿100 = สุทธิ ฿1,000
      const cCm = await couponCard(page, AREA, true);
      const tCm = await B_(page);
      await removeCoupon(page);
      await pickAddress(page, LP);
      const cLp = await couponCard(page, AREA, false);
      await page.screenshot({ path: 'results/medex-v2/area-385.png', fullPage: true });
      note(`${JSON.stringify(s)} | เชียงใหม่: ${cCm.enabled ? 'กดได้' : 'กดไม่ได้'} "${cCm.text}" → ${JSON.stringify(tCm)} | ลำปาง: ${cLp.enabled ? 'กดได้' : 'กดไม่ได้'} "${cLp.text}"`);
      expect(cCm.enabled, 'เชียงใหม่ สุทธิ ฿1,000 ใช้ได้').toBe(true);
      expect(tCm.coupon).toBe(-50);
      expect(cLp.enabled, 'ลำปาง ต้องถึง ฿1,500').toBe(false);
      expect(cLp.text).toMatch(/1,500\.00 บาท/);
    } finally {
      await editArea(browser, false);
      await expect.poll(async () => (await rules()).map((x) => x.rule_level).join(), { timeout: 60000 }).toBe('REGION');
      const r = await rules();
      note(`คืนค่า 19506: ${JSON.stringify(r.map((x) => [x.rule_level, x.region_id, x.province_id, Number(x.min_amount)]))}`);
      expect(r.length === 1 && r[0].rule_level === 'REGION' && r[0].region_id === 3 && Number(r[0].min_amount) === 1500, 'คืนกฎ REGION 3 ฿1,500 อย่างเดียว').toBe(true);
    }
  });
});
