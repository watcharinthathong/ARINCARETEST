import { expect, type Page } from '@playwright/test';
import { dbQuery } from './db.js';
import { openCart } from './cart-helpers.js';

/** Arinlink (ผู้ขาย 1354 MKPv2 B) — login / แก้โปร / เลือกวันที่ / รอ MedEx เห็นผล */
export const LINK = 'https://link-stg.arincare.com';
export type P = { id: number; active: number; from_date: Date; to_date: Date };
export const ymd = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
export const promoRow = async (id: number) => (await dbQuery<P>('SELECT id, active, from_date, to_date FROM promotions WHERE id=?', [id]))[0];

export async function linkPage(page: Page) {
  const lp = await page.context().newPage();
  await lp.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  if (/\/login/.test(lp.url())) {
    await lp.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
    await lp.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
    await lp.keyboard.press('Enter');
    await lp.waitForURL(/\/companies/, { timeout: 30_000 });
  }
  return lp;
}
export async function editPromo(lp: Page, id: number, f: { active?: boolean; from?: string; to?: string }) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/promotion/${id}`, { waitUntil: 'networkidle' });
  await expect(lp.getByRole('textbox', { name: 'ชื่อโปรโมชั่น' })).not.toHaveValue('', { timeout: 20_000 });
  await lp.waitForTimeout(1000);
  if (f.active !== undefined) {
    const cb = lp.getByRole('checkbox', { name: 'เปิดใช้งานโปรโมชั่น' });
    if ((await cb.isChecked()) !== f.active) await cb.click({ force: true });
  }
  // ช่องวันที่เป็น Vuetify datepicker (readonly) — ถ้าวันสิ้นสุดใหม่ < วันเริ่มเดิม ต้องตั้งวันเริ่มก่อน
  const curFrom = await lp.getByRole('textbox', { name: 'วันที่เริ่มต้น' }).inputValue();
  const order: [string, string | undefined][] = f.to && f.to < curFrom
    ? [['วันที่เริ่มต้น', f.from], ['ถึงวันที่', f.to]] : [['ถึงวันที่', f.to], ['วันที่เริ่มต้น', f.from]];
  for (const [name, v] of order) if (v) await pickDate(lp, name, v);
  await lp.getByRole('button', { name: 'บันทึก' }).click();
  await lp.getByRole('button', { name: 'ตกลง' }).click(); // "ยืนยันการแก้ไขข้อมูลโปรโมชั่นของบริษัท"
  await lp.waitForTimeout(3000);
  const r = await promoRow(id);
  if (f.active !== undefined) expect(r.active, `promo ${id} active`).toBe(f.active ? 1 : 0);
  if (f.from) expect(ymd(r.from_date), `promo ${id} from`).toBe(f.from);
  if (f.to) expect(ymd(r.to_date), `promo ${id} to`).toBe(f.to);
}
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export async function pickDate(lp: Page, name: string, ymdStr: string) {
  const [y, m, d] = ymdStr.split('-').map(Number);
  const box = lp.getByRole('textbox', { name });
  await box.click();
  const pk = lp.locator('.v-picker:visible').last();
  await expect(pk).toBeVisible();
  for (let i = 0; i < 24; i++) {
    const [mn, yr] = (await pk.locator('.v-date-picker-header__value').innerText()).trim().split(/\s+/);
    const diff = (y - Number(yr)) * 12 + (m - 1 - MONTHS.indexOf(mn));
    if (diff === 0) break;
    await pk.locator('.v-date-picker-header button.v-btn').nth(diff > 0 ? 1 : 0).click();
    await lp.waitForTimeout(400);
  }
  await pk.locator('.v-date-picker-table button').filter({ hasText: new RegExp(`^${d}$`) }).click();
  await lp.waitForTimeout(500);
  if (await pk.isVisible()) await lp.keyboard.press('Escape');
  await expect(box).toHaveValue(ymdStr);
}
/** รอจน MedEx เห็นผล (cache) — คืนเวลาที่ใช้ (วินาที) หรือ -1 ถ้าไม่ทันใน 3 นาที */
export async function until(page: Page, ok: () => Promise<boolean>, ms = 180_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await openCart(page);
    await page.waitForTimeout(1500);
    const dlg = page.getByRole('dialog', { name: 'ราคาสินค้าเปลี่ยนแปลง' });
    if (await dlg.isVisible()) await dlg.getByRole('button', { name: 'รับทราบ' }).click();
    if (await ok()) return Math.round((Date.now() - t0) / 1000);
    await page.waitForTimeout(8000);
  }
  return -1;
}

export const catQty = async (cat: number) => (await dbQuery<{ quantity: number }>('SELECT quantity FROM link_catalogs WHERE id=?', [cat]))[0].quantity;
/** ตั้งจำนวนคงเหลือผ่านหน้าแก้ไขสินค้า Arinlink — 'reserved' = เท่าจำนวนจอง (สั่งได้ 0), { avail: n } = จำนวนจอง + n
 *  (ต่ำกว่าจำนวนจองบันทึกไม่ได้; บางสินค้ากดบันทึกแล้วเงียบ BUG-61) — คืนค่าที่ตั้ง */
export async function setStock(lp: Page, cat: number, n: number | 'reserved' | { avail: number }) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/${cat}`, { waitUntil: 'networkidle' });
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
  await lp.waitForTimeout(1500);
  const reserved = Number((await lp.getByText(/จำนวนจอง :/).first().innerText()).match(/([\d,]+)/)![1].replace(/,/g, ''));
  const v = n === 'reserved' ? reserved : typeof n === 'object' ? reserved + n.avail : n;
  await lp.getByRole('spinbutton', { name: 'จำนวนคงเหลือ' }).fill(String(v));
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(1500);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) await ok.first().click();
  await expect.poll(() => catQty(cat), { timeout: 20000 }).toBe(v);
  return { set: v, reserved };
}

/** บันทึกหน้าแก้ไขสินค้า (+ยืนยัน) รอ PUT */
async function saveCatalog(lp: Page, cat: number) {
  const put = lp.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes(`/catalog/${cat}`), { timeout: 10000 }).catch(() => null);
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(1200);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) await ok.first().click();
  return (await put)?.status() ?? 0;
}
export const catPrice = async (cat: number) => Number((await dbQuery<{ p: number }>('SELECT price_per_unit p FROM link_catalog_prices WHERE link_catalog_id=? AND deleted_at IS NULL ORDER BY id LIMIT 1', [cat]))[0].p);
/** แก้ราคาต่อหน่วยของแถวบาร์โค้ด (สินค้าหน่วยเดียว เช่น 2580 = 8852655136021) */
export async function setPrice(lp: Page, cat: number, barcode: string, v: number) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/product/${cat}`, { waitUntil: 'networkidle' });
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
  await lp.waitForTimeout(1500);
  await lp.getByRole('row').filter({ hasText: barcode }).getByRole('spinbutton').fill(String(v));
  const st = await saveCatalog(lp, cat);
  await expect.poll(() => catPrice(cat), { timeout: 20000 }).toBe(v);
  return st;
}
/** หน้าตั้งค่าออเดอร์ร้าน B: ขั้นต่ำต่อออเดอร์ และขนส่งที่รองรับ */
export async function orderSettings(lp: Page, f: { min?: string; carriers?: Record<string, boolean> }) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/settings/order`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2000);
  if (f.min !== undefined) await lp.locator('.v-input').filter({ has: lp.locator('label', { hasText: 'ยอดสั่งซื้อขั้นต่ำต่อหนึ่งออเดอร์' }) }).locator('input').first().fill(f.min);
  for (const [name, on] of Object.entries(f.carriers ?? {})) {
    const box = lp.locator('.v-input--checkbox').filter({ has: lp.locator('label', { hasText: new RegExp(`^${name}$`) }) }).first();
    if ((await box.locator('input').isChecked()) !== on) await box.locator('label').click();
  }
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(1200);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) await ok.first().click();
  await lp.waitForTimeout(2000);
  await lp.reload({ waitUntil: 'networkidle' });
  await lp.waitForTimeout(2000);
  const min = await lp.locator('.v-input').filter({ has: lp.locator('label', { hasText: 'ยอดสั่งซื้อขั้นต่ำต่อหนึ่งออเดอร์' }) }).locator('input').first().inputValue();
  const carriers: Record<string, boolean> = {};
  for (const name of ['Thai Post', 'DHL', 'KERRY']) carriers[name] = await lp.locator('.v-input--checkbox').filter({ has: lp.locator('label', { hasText: new RegExp(`^${name}$`) }) }).first().locator('input').isChecked();
  return { min, carriers };
}
