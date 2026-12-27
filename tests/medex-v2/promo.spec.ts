import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { ARC, main, openCart, shopTotals, restoreCart, B, SHOP_B as SHOP, N, add, cardText, freeQty, B_, note, qty } from './cart-helpers.js';
import { dbQuery } from './db.js';
import { LINK, ymd, promoRow, linkPage, editPromo, until } from './link-helpers.js';

/**
 * MedEx React V2 — โมดูล 24 โปรโมชั่น (ระดับตะกร้า) บนร้าน B (MKPv2) 1354 — โปร QA-MXV2-PR-* id 443–452
 * ใช้สินค้า ฿10 ที่ไม่ติดโปร (BLOPRESS 3107) เติมยอดให้ถึงเกณฑ์ท้ายบิล; restoreCart คืนตะกร้าเดิมทุกเทส
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/promo.spec.ts --project=chromium
 */
test.describe('MedEx V2 · โปรโมชั่นร้าน B (MKPv2)', () => {
  useLoggedIn();
  test.beforeEach(async ({ page }) => restoreCart(page));
  test.afterEach(async ({ page }) => restoreCart(page));

  test('TC-MXV2-248 ORDB ครบ ฿1,000 ลดท้ายบิล ฿100 (ตะกร้า)', async ({ page }) => {
    await add(page, 3107, 100);
    await openCart(page);
    const s = await B_(page);
    expect(s.items).toBe(1000);
    expect(s.promo).toBe(-100);
    expect(s.total).toBe(900);
    expect(await cardText(page)).toContain('โปรโมชั่นท้ายบิล');
  });

  test('TC-MXV2-250 ORDB ขอบเขต 990/1,000/1,010 และยอดก่อนลดถึงแต่ net ไม่ถึง', async ({ page }) => {
    await add(page, 3107, 99);
    await openCart(page);
    expect((await B_(page)).promo, '990').toBe(0);
    const bar = (await cardText(page)).match(/อีก ฿([\d,.]+)/)?.[0];
    note(`ยอด 990: ${bar ?? 'ไม่มีแถบ "อีก ฿x"'}`);
    await qty(page, N.BLO, 100);
    expect((await B_(page)).promo, '1000').toBe(-100);
    await qty(page, N.BLO, 101);
    expect((await B_(page)).promo, '1010').toBe(-100);
    // ยอดก่อนลด 70+306 = 1,006 แต่ net = 700+286 = 986
    await qty(page, N.BLO, 70);
    await add(page, 1220, 3);
    await openCart(page);
    const s = await B_(page);
    expect(s.items, 'net หลังส่วนลดรายตัว').toBe(986);
    expect(s.promo, 'ยอดก่อนลดถึง แต่ net ไม่ถึง → ไม่ได้').toBe(0);
    note('ราคาแคตตาล็อกเป็นจำนวนเต็ม สร้างยอด 999.99 ตรง ๆ ไม่ได้ — ทดสอบที่ 990/1,000/1,010 แทน');
  });

  test('TC-MXV2-251 AMTB STERON ครบ 3 ลด ฿20 (qty 2/3/6)', async ({ page }) => {
    await add(page, 1220, 2);
    await openCart(page);
    expect((await B_(page)).items, 'X−1').toBe(204);
    await qty(page, N.STERON, 3);
    expect((await B_(page)).items, 'X').toBe(286);
    expect(await cardText(page)).toContain('ราคาโปร');
    await qty(page, N.STERON, 6);
    const six = (await B_(page)).items;
    note(`qty 6 → ฿${six} (ก่อนลด ฿612; ลดครั้งเดียว = 592, ทวีคูณ = 572)`);
    expect(six).toBeLessThan(612);
  });

  test('TC-MXV2-252 AMTP PROPRANOLOL ครบ 3 ลด 5% ปัด 2 ตำแหน่ง', async ({ page }) => {
    await add(page, 1222, 3);
    await openCart(page);
    expect((await B_(page)).items).toBe(427.5);
    await qty(page, N.PROP, 7);
    expect((await B_(page)).items).toBe(997.5);
    await qty(page, N.PROP, 2);
    expect((await B_(page)).items, 'ไม่ถึง').toBe(300);
  });

  test('TC-MXV2-253 VALB CEE-500 มูลค่าบรรทัด ฿900/฿1,080 เทียบเกณฑ์ ฿1,000', async ({ page }) => {
    await add(page, 1223, 5, 'กล่อง');
    await openCart(page);
    expect((await B_(page)).items, '900 ต่ำกว่าเกณฑ์').toBe(900);
    await qty(page, N.CEE, 6);
    expect((await B_(page)).items, '1,080 ลด ฿50').toBe(1030);
    note('ราคา ฿180/กล่อง ทำมูลค่า 999.99/1,000.00 พอดีไม่ได้ — ทดสอบที่ 900/1,080');
  });

  test('TC-MXV2-254 GSTEP TIFFY ทุก 2 แถม CARDURA 1MG ทวีคูณ', async ({ page }) => {
    await add(page, 1219, 1, 'BX');
    await openCart(page);
    const got: number[] = [freeQty(await cardText(page), "CARDURA 1MG.10'S.")];
    for (const n of [2, 3, 4, 7, 10]) {
      await qty(page, N.TIFFY, n);
      got.push(freeQty(await cardText(page), "CARDURA 1MG.10'S."));
    }
    expect(got, 'qty 1,2,3,4,7,10').toEqual([0, 1, 1, 2, 3, 5]);
    await qty(page, N.TIFFY, 3);
    expect(freeQty(await cardText(page), "CARDURA 1MG.10'S."), '10 → 3').toBe(1);
  });

  test('TC-MXV2-255 GORD ครบ ฿2,000 แถมท้ายบิล ASMASOLONE (ตะกร้า)', async ({ page }) => {
    await add(page, 3107, 199);
    await openCart(page);
    expect(freeQty(await cardText(page), "ASMASOLONE 10'S."), '1,990').toBe(0);
    await qty(page, N.BLO, 200);
    const at2000 = freeQty(await cardText(page), "ASMASOLONE 10'S.");
    await qty(page, N.BLO, 210);
    const at2100 = freeQty(await cardText(page), "ASMASOLONE 10'S.");
    note(`ยอดสินค้า 2,000 (หลังท้ายบิล 1,900) แถม ${at2000}; ยอด 2,100 (หลังท้ายบิล 2,000) แถม ${at2100}`);
    // OI-25: เกณฑ์แถมท้ายบิลใช้ยอดหลังหักโปรท้ายบิล (2,000 → 1,900 ไม่แถม) — รอ PO ยืนยัน
    expect(at2100, 'ยอดหลังท้ายบิลครบ ฿2,000 ต้องแถม').toBe(1);
    const t = await cardText(page);
    expect(t).toContain('แถมฟรีท้ายบิล');
    expect((await B_(page)).items, 'ของแถมไม่บวกยอด').toBe(2100);
  });

  test('TC-MXV2-257 MIX คละ CARDURA (2MG บังคับ) ครบ ฿300', async ({ page }) => {
    const one = async () => freeQty(await cardText(page), "CARDURA 1MG.10'S.");
    await add(page, 3333, 15);
    await add(page, 3334, 15);
    await openCart(page);
    expect(await one(), '2MG+4MG = 300').toBe(1);
    await qty(page, N.C2, 14);
    expect(await one(), 'ในกลุ่ม 290').toBe(0);
    note(`ยอดกลุ่ม 290: ${(await cardText(page)).match(/อีก ฿[\d,.]+[^฿]{0,40}/)?.[0] ?? 'ไม่มีข้อความยอดที่ขาด'}`);
    await add(page, 3107, 1);
    await openCart(page);
    expect(await one(), 'สินค้านอกกลุ่มไม่นับ').toBe(0);
    await qty(page, N.C2, 0).catch(() => {});
    await add(page, 3335, 15);
    await openCart(page);
    // ถ้า qty 0 ไม่ลบบรรทัด 2MG จะยังอยู่ที่ 14 → ยอดกลุ่ม 4MG 150 + XL 150 + 2MG 140
    const has2 = (await cardText(page)).includes(N.C2);
    note(`ทดสอบไม่มี 2MG: บรรทัด 2MG ${has2 ? 'ยังอยู่ (qty 0 ไม่ลบ)' : 'ถูกลบแล้ว'}`);
    if (!has2) expect(await one(), '4MG+XL ไม่มีสินค้าบังคับ').toBe(0);
  });

  test('TC-MXV2-259 ลดรายตัว + ท้ายบิล + ของแถม คำนวณตามลำดับ', async ({ page }) => {
    await add(page, 1220, 3);
    await add(page, 1222, 3);
    await add(page, 1219, 4, 'BX');
    await add(page, 3107, 30);
    await openCart(page);
    const s = await B_(page);
    expect(s.items, '286 + 427.50 + 600 + 300').toBe(1613.5);
    expect(s.promo).toBe(-100);
    expect(s.total).toBe(1513.5);
    expect(freeQty(await cardText(page), "CARDURA 1MG.10'S.")).toBe(2);
  });

  test('TC-MXV2-263 ป้ายโปรที่ PDP/การ์ดบอกประเภทและเงื่อนไข', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const miss: string[] = [];
    // [catalog, คำที่ควรเห็นอย่างน้อยหนึ่งคำจากเงื่อนไขโปร]
    for (const [cat, want] of [[1220, /ครบ\s*3|ลด\s*฿?20/], [1222, /ครบ\s*3|5\s*%/], [1223, /1,000|ลด\s*฿?50/], [1221, /7\s*%|1,000/], [1219, /แถม|ทุก\s*2/], [3333, /คละ|แถม|300/]] as const) {
      await v2.goto(SHOP + cat);
      await page.waitForLoadState('networkidle').catch(() => {});
      const t = (await main(page).innerText()).replace(/\s+/g, ' ');
      const head = t.slice(0, t.indexOf('คูปองที่ใช้กับ') > 0 ? t.indexOf('คูปองที่ใช้กับ') : 1500);
      if (!want.test(head)) miss.push(`PDP ${cat}`);
    }
    await v2.goto('/promotion?tab=promo');
    await page.waitForLoadState('networkidle').catch(() => {});
    const card = (await main(page).innerText()).replace(/\s+/g, ' ').match(/STERON 5 MG TABLETS 10'S.{0,160}/)?.[0] ?? '';
    note(`การ์ด STERON หน้าโปรโมชั่น: ${card}`);
    if (!/ครบ\s*3|ลด\s*฿?20/.test(card)) miss.push('การ์ด STERON หน้าโปรโมชั่น (มีแค่ป้าย "โปรโมชั่น")');
    note(`ไม่มีป้ายเงื่อนไขโปร: ${miss.join(', ') || '-'}`);
    expect(miss).toEqual([]);
  });

  test('TC-MXV2-264 โปรคำนวณแยกร้าน ยอดร้านอื่นไม่นับ', async ({ page }) => {
    await openCart(page);
    const arc0 = await shopTotals(page, ARC);
    await add(page, 3107, 99);
    await openCart(page);
    expect((await B_(page)).promo, 'B 990 ไม่ได้ ถึงร้าน ARC จะมียอดสูง').toBe(0);
    expect(await shopTotals(page, ARC), 'ARC ไม่เปลี่ยน').toEqual(arc0);
    await qty(page, N.BLO, 100);
    expect((await B_(page)).promo).toBe(-100);
    expect((await shopTotals(page, ARC)).promo, 'โปร ARC คงเดิม').toBe(arc0.promo);
    note(`ARC ยอด ${arc0.items} โปร ${arc0.promo}; ทดสอบ 2 ร้าน (ไม่ได้เพิ่ม 1443)`);
  });

  test('TC-MXV2-266 ลด qty แล้วส่วนลด/ของแถมหาย แถบ "อีก ฿x" กลับมา', async ({ page }) => {
    await add(page, 3107, 210);
    await openCart(page);
    expect((await B_(page)).promo).toBe(-100);
    expect(freeQty(await cardText(page), "ASMASOLONE 10'S.")).toBe(1);
    await qty(page, N.BLO, 50);
    const t = await cardText(page);
    expect((await B_(page)).promo).toBe(0);
    expect(freeQty(t, "ASMASOLONE 10'S.")).toBe(0);
    note(`หลังลด qty: ${t.match(/อีก ฿[\d,.]+[^฿]{0,40}/)?.[0] ?? 'ไม่มีแถบ "อีก ฿x"'}`);
    expect(t).toMatch(/อีก ฿/);
  });

  test('TC-MXV2-268 แถบ "อีก ฿x" ถูกต้องและหายเมื่อถึงเกณฑ์', async ({ page }) => {
    await add(page, 3107, 90);
    await openCart(page);
    const t = await cardText(page);
    expect(t, 'ขาด ฿100 ถึงโปรท้ายบิล').toMatch(/อีก ฿100(\.00)?\b/);
    await qty(page, N.BLO, 100);
    expect(await cardText(page)).not.toMatch(/อีก ฿100(\.00)?\b/);
  });
});

// ---------- แก้โปรผ่าน Arinlink (ผู้ขาย 1354) แล้วดูผลใน MedEx — คืนค่าเดิมใน afterAll ----------
const ORIG_P = { 443: [1, '2026-12-24', '2027-01-31'], 444: [0, '2026-12-24', '2027-01-31'], 445: [1, '2026-12-24', '2027-01-31'] } as const;

test.describe('MedEx V2 · โปรที่ผู้ขายแก้ใน Arinlink', () => {
  useLoggedIn();
  test.beforeEach(async ({ page }) => restoreCart(page));
  test.afterEach(async ({ page }) => restoreCart(page));
  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    for (const [id, [a, from, to]] of Object.entries(ORIG_P)) {
      const r = await promoRow(+id);
      const f = { active: r.active !== a ? !!a : undefined, from: ymd(r.from_date) !== from ? from : undefined, to: ymd(r.to_date) !== to ? to : undefined };
      if (Object.values(f).some((v) => v !== undefined)) await editPromo(lp, +id, f);
    }
    await ctx.close();
  });

  test('TC-MXV2-249 ORDP ลด 10% สูงสุด ฿200 (ปิด ORDB ชั่วคราว)', async ({ page }) => {
    const lp = await linkPage(page);
    await editPromo(lp, 443, { active: false });
    await editPromo(lp, 444, { active: true });
    await add(page, 3107, 150);
    const sec = await until(page, async () => (await B_(page)).promo === -150);
    note(`ORDP ขึ้นใน MedEx หลังบันทึก ${sec} วินาที`);
    expect((await B_(page)).promo, '฿1,500 → ลด ฿150').toBe(-150);
    await qty(page, N.BLO, 500);
    expect((await B_(page)).promo, '฿5,000 → ลด ฿200 (เพดาน)').toBe(-200);
    await editPromo(lp, 444, { active: false });
    await editPromo(lp, 443, { active: true });
  });

  test('TC-MXV2-260 โปรท้ายบิล 2 ตัวถึงเกณฑ์พร้อมกัน ไม่หักซ้อน', async ({ page }) => {
    const lp = await linkPage(page);
    await editPromo(lp, 444, { active: true });
    await add(page, 3107, 150);
    await until(page, async () => (await B_(page)).promo !== -100);
    const s = await B_(page);
    note(`ORDB ฿100 + ORDP 10% (=฿150) ที่ยอด ฿1,500 → ส่วนลดโปร ${s.promo}`);
    expect(s.promo, 'ไม่หักซ้อน -250').not.toBe(-250);
    expect([-100, -150]).toContain(s.promo);
    await editPromo(lp, 444, { active: false });
  });

  test('TC-MXV2-261 โปรที่ยังไม่เริ่ม/หมดอายุ ไม่คิดส่วนลด', async ({ page }) => {
    const lp = await linkPage(page);
    await add(page, 1220, 3);
    await openCart(page);
    expect((await B_(page)).items).toBe(286);
    await editPromo(lp, 445, { from: '2026-12-25' });
    const s1 = await until(page, async () => (await B_(page)).items === 306);
    note(`from_date = พรุ่งนี้ → ยอดกลับเป็น 306 ใน ${s1} วินาที`);
    expect(s1, 'โปรยังไม่เริ่มต้องไม่หัก').toBeGreaterThanOrEqual(0);
    await editPromo(lp, 445, { from: '2026-12-22', to: '2026-12-23' });
    const s2 = await until(page, async () => (await B_(page)).items === 306);
    expect(s2, 'โปรหมดอายุต้องไม่หัก').toBeGreaterThanOrEqual(0);
    await editPromo(lp, 445, { from: '2026-12-24', to: '2027-01-31' });
    const s3 = await until(page, async () => (await B_(page)).items === 286);
    note(`คืนช่วงวันที่ → ได้ส่วนลดกลับใน ${s3} วินาที`);
  });

  test('TC-MXV2-262 ผู้ขายปิดโปรขณะสินค้าอยู่ในตะกร้า', async ({ page }) => {
    const lp = await linkPage(page);
    await add(page, 1220, 3);
    await openCart(page);
    expect((await B_(page)).items).toBe(286);
    await editPromo(lp, 445, { active: false });
    const sec = await until(page, async () => (await B_(page)).items === 306);
    note(`ปิดโปร → ตะกร้าคำนวณใหม่ใน ${sec} วินาที`);
    expect(sec).toBeGreaterThanOrEqual(0);
    await editPromo(lp, 445, { active: true });
    await until(page, async () => (await B_(page)).items === 286);
  });
});
