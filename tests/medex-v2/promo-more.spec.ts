import 'dotenv/config';
import { test, expect, type Page } from '@playwright/test';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { openCart, B_, note, cartLines, N, qty, cardText, freeQty, add, main, SHOP_B } from './cart-helpers.js';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { LINK, linkPage, editPromo, pickDate, until, setStock } from './link-helpers.js';

/**
 * MedEx V2 — โมดูล 24 โปรที่ต้องแก้ข้อมูลผู้ขาย 1354 (อนุมัติแก้โปร/สต็อก/ราคา 1354)
 * ตะกร้าเดิม (ARC: TIFFY ×1 + เยลลี่ ×1, B: BLOPRESS ×30 = ฿300) ห้ามใช้ restoreCart() — แตะเฉพาะบรรทัด BLOPRESS แล้วคืน 30
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/promo-more.spec.ts --project=chromium --workers=1
 */
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

/** สร้างโปรลดท้ายบิล ฿10 ขั้นต่ำ ฿1 ผ่าน UI ไม่แตะ checkbox "เปิดใช้งานโปรโมชั่น" — คืน { checkedDefault, sentActive } */
async function createOrderPromo(lp: Page, code: string) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/promotion/create`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2000);
  await lp.locator('tr').filter({ hasText: 'Discount ส่วนลดทั้งออเดอร์' }).first().click();
  await lp.getByText('ถัดไป').first().click();
  await lp.waitForTimeout(2000);
  await lp.getByRole('textbox', { name: 'ชื่อโปรโมชั่น' }).fill(`${code} ลดท้ายบิล 10 บาท (ทดสอบไม่ติ๊กเปิดใช้งาน)`);
  await lp.getByRole('textbox', { name: 'โค้ดโปรโมชั่น' }).fill(code);
  await pickDate(lp, 'วันที่เริ่มต้น', today());
  await pickDate(lp, 'ถึงวันที่', '2027-01-31');
  const checkedDefault = await lp.getByRole('checkbox', { name: 'เปิดใช้งานโปรโมชั่น' }).isChecked();
  const field = (label: string) => lp.locator('.v-input').filter({ has: lp.locator('label', { hasText: label }) }).locator('input').first();
  await field('ยอดสั่งซื้อขั้นต่ำที่ใช้โปรโมชั่น').fill('1');
  await lp.locator('.v-select').filter({ has: lp.locator('label', { hasText: 'ประเภทส่วนลด' }) }).locator('.v-select__slot').first().click();
  await lp.waitForTimeout(800);
  await lp.locator('.v-menu__content:visible .v-list__tile').filter({ hasText: 'บาท' }).first().click();
  await field('มูลค่าส่วนลด').fill('10');
  await field('ของแถมหรือส่วนลดสูงสุด').fill('10');
  const post = lp.waitForRequest((r) => r.method() === 'POST' && /arinlink\/promotions$/.test(r.url()), { timeout: 15000 }).catch(() => null);
  await lp.getByRole('button', { name: 'บันทึก' }).last().click();
  await lp.waitForTimeout(1200);
  await lp.locator('.v-dialog--active button').filter({ hasText: 'ตกลง' }).first().click();
  const req = await post;
  await lp.waitForTimeout(4000);
  let sentActive: unknown = 'ไม่เห็น request';
  try { sentActive = JSON.parse(req?.postData() ?? '{}')?.general?.active; } catch { /* ignore */ }
  return { checkedDefault, sentActive };
}

const ASMA = "ASMASOLONE 10'S.";
const ASMA_CAT = 2804;
const asmaQty = async () => (await dbQuery<{ quantity: number }>('SELECT quantity FROM link_catalogs WHERE id=?', [ASMA_CAT]))[0].quantity;

test.describe('MedEx V2 · โปร (แก้ข้อมูลผู้ขาย)', () => {
  useLoggedIn();

  test('TC-MXV2-267 สร้างโปรไม่ติ๊ก "เปิดใช้งานโปรโมชั่น" + เวลา cache MedEx', async ({ page, browser }) => {
    test.setTimeout(600000);
    await openCart(page);
    expect((await cartLines(page))[N.BLO], 'ตะกร้า B = BLOPRESS ×30').toBe(30);
    const base = await B_(page);
    const code = `QA-MXV2-PR-TMP${Date.now() % 10000}`;
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    let id = 0;
    try {
      const c = await createOrderPromo(lp, code);
      const row = (await dbQuery<{ id: number; active: number }>('SELECT id, active FROM promotions WHERE code=? ORDER BY id DESC LIMIT 1', [code]))[0];
      id = row?.id ?? 0;
      await lp.goto(`${LINK}/companies/FcHqAvszFm/product/promotion/list`, { waitUntil: 'networkidle' });
      await lp.waitForTimeout(2500);
      const listRow = (await lp.locator('tr').filter({ hasText: code }).first().innerText().catch(() => 'ไม่พบ')).replace(/\s+/g, ' ');
      await lp.screenshot({ path: 'results/medex-v2/pr-267-list.png', fullPage: true });
      // MedEx: ถ้า active = 1 (บัค) จะเห็น −฿10 — รอดูสูงสุด 3 นาที
      const showSec = await until(page, async () => (await B_(page)).promo === base.promo - 10);
      note(`checkbox ค่าเริ่มต้น ${c.checkedDefault ? 'ติ๊ก' : 'ไม่ติ๊ก'} | POST general.active=${JSON.stringify(c.sentActive)} | DB id ${id} active=${row?.active} | รายการ "${listRow}" | MedEx เห็นส่วนลด −฿10: ${showSec < 0 ? 'ไม่เห็นใน 3 นาที' : `หลัง ${showSec} วิ`}`);
      expect.soft(row?.active, 'ไม่ติ๊กเปิดใช้งาน → active = 0').toBe(0);
      expect.soft(showSec, 'โปรที่ปิดต้องไม่ขึ้นใน MedEx').toBe(-1);
      if (row?.active === 0) { // เปิดใช้งาน แล้วจับเวลาจนขึ้นใน MedEx
        await editPromo(lp, id, { active: true });
        const sec = await until(page, async () => (await B_(page)).promo === base.promo - 10);
        note(`เปิดใช้งานแล้ว MedEx เห็น −฿10 หลัง ${sec} วิ`);
        expect(sec).toBeGreaterThanOrEqual(0);
      }
    } finally {
      if (id) {
        await editPromo(lp, id, { active: false });
        await lp.goto(`${LINK}/companies/FcHqAvszFm/product/promotion/${id}`, { waitUntil: 'networkidle' });
        await lp.waitForTimeout(2000);
        const del = lp.getByRole('button', { name: /ลบ/ });
        note(`ปิดโปร ${code} (id ${id}) แล้ว | ปุ่มลบในหน้าแก้ไข: ${await del.count()}`);
        const back = await until(page, async () => (await B_(page)).promo === base.promo);
        note(`MedEx ส่วนลดกลับเป็น ${base.promo} หลัง ${back} วิ`);
      }
      await ctx.close();
    }
  });
  test('TC-MXV2-258 GORD ของแถม ASMASOLONE สต็อก 0', async ({ page, browser }) => {
    test.setTimeout(600000);
    const orig = await asmaQty();
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    try {
      await openCart(page);
      await qty(page, N.BLO, 210); // ฿2,100 − ORDB ฿100 = ฿2,000 ถึงเกณฑ์ GORD
      const before = freeQty(await cardText(page), ASMA);
      await qty(page, N.BLO, 30);
      const { set } = await setStock(lp, ASMA_CAT, 'reserved');
      await page.waitForTimeout(8000);
      await openCart(page);
      await qty(page, N.BLO, 210);
      const t = await cardText(page);
      const i = t.indexOf('ASMASOLONE');
      const s = await B_(page);
      await page.screenshot({ path: 'results/medex-v2/pr-258.png', fullPage: true });
      // หน้า checkout (ไม่ชำระ)
      note(`สต็อกเดิม ${orig} → ตั้งเท่าจำนวนจอง ${set} (สั่งได้ 0) | ก่อนตั้ง แถม ${before} | หลังตั้ง 0: แถม ${freeQty(t, ASMA)} ข้อความ "${i < 0 ? 'ไม่มี ASMASOLONE ในการ์ด' : t.slice(Math.max(0, i - 120), i + 160)}" | ยอด ${JSON.stringify(s)} | ข้อความแจ้งของแถมหมด: ${/หมด|ไม่เพียงพอ|out of stock/i.test(t) ? 'มี' : 'ไม่มี'}`);
      expect(before, 'สต็อกปกติต้องแถม 1').toBe(1);
      expect.soft(freeQty(t, ASMA), 'ไม่สร้างบรรทัดแถมเมื่อของแถมหมด').toBe(0);
      expect.soft(t, 'แจ้งว่าของแถมหมด').toMatch(/หมด|ไม่เพียงพอ/);
    } finally {
      if ((await asmaQty()) !== orig) await setStock(lp, ASMA_CAT, orig);
      await openCart(page);
      await qty(page, N.BLO, 30);
      note(`คืนค่า: ASMASOLONE ${await asmaQty()} | ตะกร้า ${JSON.stringify(await cartLines(page))}`);
      await ctx.close();
    }
  });
  test('TC-MXV2-310 แก้มูลค่าส่วนลด AMTB (445) STERON ฿20 → ฿30 แล้วคืน', async ({ page, browser }) => {
    test.setTimeout(600000);
    const val = async () => Number((await dbQuery<{ v: string }>('SELECT discount_value v FROM promotions WHERE id=445'))[0].v);
    const orig = await val();
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    const setVal = async (v: number) => {
      await lp.goto(`${LINK}/companies/FcHqAvszFm/product/promotion/445`, { waitUntil: 'networkidle' });
      await expect(lp.getByRole('textbox', { name: 'ชื่อโปรโมชั่น' })).not.toHaveValue('', { timeout: 20_000 });
      await lp.waitForTimeout(1000);
      const box = lp.locator('.v-input').filter({ has: lp.locator('label', { hasText: /^มูลค่าส่วนลด/ }) }).locator('input').first();
      await box.fill(String(v));
      await lp.getByRole('button', { name: 'บันทึก' }).click();
      await lp.getByRole('button', { name: 'ตกลง' }).click();
      await expect.poll(val, { timeout: 20000 }).toBe(v);
    };
    try {
      await add(page, 1220, 3);
      await openCart(page);
      const before = (await B_(page)).items;
      await setVal(30);
      const sec = await until(page, async () => (await B_(page)).items === before - 10);
      const t = await cardText(page);
      await new MedExV2Page(page).goto(SHOP_B + 1220);
      const pdp = (await main(page).innerText()).replace(/\s+/g, ' ');
      const lab = pdp.match(/[^.]{0,30}(ครบ\s*3)[^.]{0,40}/)?.[0] ?? '-';
      await page.screenshot({ path: 'results/medex-v2/pr-310.png', fullPage: true });
      note(`ยอด B เดิม ${before} (STERON ×3 −฿20) | แก้เป็น −฿30 → ${before - 10} ใน ${sec} วิ | ตะกร้า "${t.slice(t.indexOf('STERON'), t.indexOf('STERON') + 110)}" | ป้าย PDP "${lab}"`);
      expect(sec, 'ยอดตะกร้าเปลี่ยนตามส่วนลดใหม่').toBeGreaterThanOrEqual(0);
      expect.soft(lab, 'ป้ายโปรบอก ฿30').toMatch(/30/);
    } finally {
      if ((await val()) !== orig) await setVal(orig);
      await openCart(page);
      const del = main(page).getByRole('button', { name: `ลบ ${N.STERON} ออกจากตะกร้า`, exact: true });
      if (await del.count()) { await del.first().click(); await page.waitForTimeout(2000); }
      await openCart(page);
      note(`คืนค่า: 445 discount_value ${await val()} | ตะกร้า ${JSON.stringify(await cartLines(page))}`);
      await ctx.close();
    }
  });
});
