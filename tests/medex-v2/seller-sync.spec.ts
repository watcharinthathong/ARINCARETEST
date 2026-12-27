import { test, expect, type Page, type Browser, type BrowserContext } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { main, SHOP_B, note } from './cart-helpers.js';
import { dbQuery } from './db.js';

/**
 * MedEx React V2 — โมดูล 26 ผู้ขายแก้ข้อมูลใน Arinlink แล้ว MedEx ต้องอัปเดต (อนุมัติข้อ 3: ผู้ขาย 1354 แก้ราคา/สต็อก)
 * ใช้ ACCUPRIL 10MG (catalog 2580) — เฉพาะเคสที่ดู PDP/ค้นหา ไม่แตะตะกร้า; afterAll คืนค่าเดิมทุกช่อง
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/seller-sync.spec.ts --project=chromium
 */
const LINK = 'https://link-stg.arincare.com';
const CAT = 2580;
const NAME = "ACCUPRIL 10MG.14'S.";
const BARCODE = '8852655136021';
const ORIG = { price: 321, stock: 99990 };

let lctx: BrowserContext;
let lp: Page;
async function link(browser: Browser) {
  if (!lp || lp.isClosed()) {
    lctx = await browser.newContext();
    lp = await lctx.newPage();
    await lp.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
    await lp.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
    await lp.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
    await lp.keyboard.press('Enter');
    await lp.waitForURL(/\/companies/, { timeout: 30_000 });
  }
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/${CAT}`, { waitUntil: 'networkidle' });
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
  await lp.waitForTimeout(1500);
  return lp;
}
const priceBox = (p: Page) => p.getByRole('row').filter({ hasText: BARCODE }).getByRole('spinbutton');
const stockBox = (p: Page) => p.getByRole('spinbutton', { name: 'จำนวนคงเหลือ' });
/** กดบันทึก (+ยืนยันถ้ามี) — คืนสถานะ PUT และข้อความ error ที่เห็น */
async function save(p: Page) {
  const put = p.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes(`/catalog/${CAT}`), { timeout: 8000 }).catch(() => null);
  await p.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await p.waitForTimeout(1500);
  const ok = p.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) await ok.first().click();
  const r = await put;
  await p.waitForTimeout(1500);
  const msg = (await p.locator('.v-messages__message:visible, .error--text:visible, .v-snack:visible').allInnerTexts()).join(' / ').replace(/\s+/g, ' ');
  return { status: r?.status() ?? 0, msg };
}
const dbPrice = async () => Number((await dbQuery<{ p: number }>('SELECT price_per_unit p FROM link_catalog_prices WHERE link_catalog_id=? AND deleted_at IS NULL', [CAT]))[0].p);
const dbCat = async () => (await dbQuery<{ quantity: number; is_active: number }>('SELECT quantity, is_active FROM link_catalogs WHERE id=?', [CAT]))[0];
/** reload PDP จนเงื่อนไขจริง (สูงสุด ms) — คืนวินาทีที่ใช้ หรือ -1 */
async function untilPdp(page: Page, ok: (t: string) => boolean, ms = 60_000) {
  const v2 = new MedExV2Page(page);
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await v2.goto(SHOP_B + CAT);
    await page.waitForTimeout(1500);
    if (ok((await main(page).innerText()).replace(/\s+/g, ' '))) return Math.round((Date.now() - t0) / 1000);
    await page.waitForTimeout(3000);
  }
  return -1;
}

test.describe('MedEx V2 · ผู้ขายแก้ข้อมูล (Arinlink → MedEx)', () => {
  test.describe.configure({ mode: 'default' }); // แต่ละเทสคืนค่าเอง ไม่ต้อง skip ต่อกัน
  useLoggedIn();

  test.afterAll(async ({ browser }) => {
    const p = await link(browser);
    if (Number(await priceBox(p).inputValue()) !== ORIG.price) await priceBox(p).fill(String(ORIG.price));
    if (Number(await stockBox(p).inputValue()) !== ORIG.stock) await stockBox(p).fill(String(ORIG.stock));
    const show = p.getByRole('checkbox', { name: 'เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที' });
    if (!(await show.isChecked())) await show.check({ force: true });
    for (const n of ['คำอธิบายเพิ่มเติม', 'ข้อความแจ้งเตือน']) await p.getByRole('textbox', { name: n }).fill('');
    await save(p);
    expect(await dbPrice()).toBe(ORIG.price);
    expect((await dbCat()).quantity).toBe(ORIG.stock);
    await lctx.close();
  });

  test('TC-MXV2-295 แก้ราคาใน Arinlink → MedEx PDP/ค้นหาแสดงราคาใหม่', async ({ page, browser }) => {
    const p = await link(browser);
    await priceBox(p).fill('333');
    const r = await save(p);
    expect(r.status, r.msg).toBe(200);
    expect(await dbPrice()).toBe(333);
    const sec = await untilPdp(page, (t) => t.includes('฿333'));
    note(`PDP แสดง ฿333 หลังบันทึก ${sec} วินาที`);
    expect(sec, 'PDP ราคาใหม่ภายใน 60 วิ').toBeGreaterThanOrEqual(0);
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=' + encodeURIComponent('ACCUPRIL 10MG'));
    await page.waitForTimeout(2500);
    const t = (await main(page).innerText()).replace(/\s+/g, ' ');
    note('ค้นหา: ' + (t.match(/ACCUPRIL 10MG\.14'S\.[^฿]{0,300}฿[\d,]+/)?.[0] ?? 'ไม่พบการ์ด'));
    expect(t, 'การ์ดค้นหาราคาใหม่').toMatch(/ACCUPRIL 10MG\.14'S\.[^฿]{0,300}฿333/);
    await priceBox(await link(browser)).fill(String(ORIG.price));
    expect((await save(lp)).status).toBe(200);
  });

  test('TC-MXV2-297 ราคา 0 / ติดลบ / ทศนิยม 3 ตำแหน่ง / ว่าง ต้องบันทึกไม่ได้', async ({ browser }) => {
    const bad: string[] = [];
    for (const v of ['0', '-5', '1.234', '']) {
      const p = await link(browser);
      await priceBox(p).fill(v);
      const r = await save(p);
      const now = await dbPrice();
      note(`ราคา "${v}": PUT ${r.status} DB=${now} msg=${r.msg || '-'}`);
      if (now !== ORIG.price) {
        bad.push(`"${v}" บันทึกได้ (DB ${now})`);
        await priceBox(await link(browser)).fill(String(ORIG.price));
        await save(lp);
      }
    }
    expect(bad).toEqual([]);
  });

  test('TC-MXV2-305 เพิ่มจำนวนคงเหลือ +10 → MedEx คงเหลือเพิ่มตาม', async ({ page, browser }) => {
    const before = await untilPdp(page, () => true);
    const t0 = (await main(page).innerText()).replace(/\s+/g, ' ');
    const avail0 = Number(t0.match(/คงเหลือ ([\d,]+)/)?.[1].replace(/,/g, '') ?? NaN);
    const p = await link(browser);
    await stockBox(p).fill(String(ORIG.stock + 10));
    expect((await save(p)).status).toBe(200);
    expect((await dbCat()).quantity).toBe(ORIG.stock + 10);
    const sec = await untilPdp(page, (t) => t.includes(`คงเหลือ ${(avail0 + 10).toLocaleString('en-US')}`));
    note(`PDP คงเหลือ ${avail0} → ${avail0 + 10} ใช้ ${sec} วิ (โหลดแรก ${before})`);
    expect(sec).toBeGreaterThanOrEqual(0);
    await stockBox(await link(browser)).fill(String(ORIG.stock));
    expect((await save(lp)).status).toBe(200);
  });

  test('TC-MXV2-308 จำนวนคงเหลือติดลบ / ทศนิยม ต้องบันทึกไม่ได้', async ({ browser }) => {
    const bad: string[] = [];
    for (const v of ['-1', '1.5']) {
      const p = await link(browser);
      const cur = (await dbCat()).quantity;
      await stockBox(p).fill(v);
      const r = await save(p);
      const now = (await dbCat()).quantity;
      note(`คงเหลือ "${v}": PUT ${r.status} DB=${now} msg=${r.msg || '-'}`);
      if (now !== cur) bad.push(`"${v}" บันทึกได้ (DB ${now})`);
    }
    expect(bad).toEqual([]);
  });

  test('TC-MXV2-307 คงเหลือเท่าจำนวนจอง (สั่งได้ 0) → MedEx แสดงสินค้าหมด กดหยิบไม่ได้', async ({ page, browser }) => {
    // ตั้ง 0 ไม่ได้: Arinlink ห้ามต่ำกว่าจำนวนจอง → ตั้งเท่าจำนวนจองให้ "จำนวนที่สั่งซื้อได้" = 0
    const p = await link(browser);
    const reserved = Number((await p.locator('main').innerText()).match(/จำนวนจอง : (\d+)/)![1]);
    note(`จำนวนจอง ${reserved}`);
    await stockBox(p).fill(String(reserved));
    expect((await save(p)).status).toBe(200);
    const sec = await untilPdp(page, (t) => /หมด/.test(t));
    note(`PDP ขึ้นสินค้าหมด ${sec} วิ`);
    expect(sec, 'PDP แสดงสินค้าหมด').toBeGreaterThanOrEqual(0);
    await expect(main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).first()).toBeDisabled().catch(async () => {
      expect(await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).count(), 'ไม่มีปุ่มหยิบ').toBe(0);
    });
    note('ข้อความบน PDP: ' + ((await main(page).innerText()).replace(/\s+/g, ' ').match(/.{0,40}หมด.{0,60}/)?.[0] ?? ''));
    await stockBox(await link(browser)).fill(String(ORIG.stock));
    expect((await save(lp)).status).toBe(200);
  });

  test('TC-MXV2-309 ปิดแสดงสินค้า → MedEx ค้นหา/PDP ไม่ขายได้ แล้วเปิดกลับ', async ({ page, browser }) => {
    const p = await link(browser);
    await p.getByRole('checkbox', { name: 'เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที' }).uncheck({ force: true });
    expect((await save(p)).status).toBe(200);
    note('DB หลังปิด: ' + JSON.stringify(await dbCat()));
    const sec = await untilPdp(page, (t) => !t.includes('หยิบลงตะกร้าร้านนี้') || /ไม่พบ|ปิด|ไม่มีจำหน่าย/.test(t));
    note(`PDP URL ตรงหลังปิด: ${sec} วิ — ${(await main(page).innerText()).replace(/\s+/g, ' ').slice(0, 160)}`);
    expect(sec, 'PDP ซื้อไม่ได้หลังปิด').toBeGreaterThanOrEqual(0);
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=' + encodeURIComponent('ACCUPRIL 10MG'));
    await page.waitForTimeout(2500);
    await expect(main(page).getByRole('link', { name: NAME }), 'ไม่อยู่ในผลค้นหา').toHaveCount(0);
    const q = await link(browser);
    await q.getByRole('checkbox', { name: 'เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที' }).check({ force: true });
    expect((await save(q)).status).toBe(200);
    expect(await untilPdp(page, (t) => t.includes('หยิบลงตะกร้าร้านนี้'))).toBeGreaterThanOrEqual(0);
  });

  test('TC-MXV2-314 ข้อความแจ้งเตือน / คำอธิบายเพิ่มเติม แสดงบน PDP', async ({ page, browser }) => {
    const p = await link(browser);
    await p.getByRole('textbox', { name: 'คำอธิบายเพิ่มเติม' }).fill('QA-MXV2-DESC คำอธิบายทดสอบ');
    await p.getByRole('textbox', { name: 'ข้อความแจ้งเตือน' }).fill('QA-MXV2-ALERT ข้อความเตือนทดสอบ');
    expect((await save(p)).status).toBe(200);
    const sec = await untilPdp(page, (t) => t.includes('QA-MXV2-DESC') || t.includes('QA-MXV2-ALERT'), 30_000);
    const t = (await main(page).innerText()).replace(/\s+/g, ' ');
    note(`PDP: DESC=${t.includes('QA-MXV2-DESC')} ALERT=${t.includes('QA-MXV2-ALERT')} (${sec} วิ)`);
    expect.soft(t, 'คำอธิบายเพิ่มเติม').toContain('QA-MXV2-DESC');
    expect.soft(t, 'ข้อความแจ้งเตือน').toContain('QA-MXV2-ALERT');
  });
});
