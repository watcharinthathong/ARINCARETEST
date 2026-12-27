import { test, expect, type Page, type Browser } from '@playwright/test';
import 'dotenv/config';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { STATE, useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { ARC, COUPON, main, openCart, setQty, shopTotals, restoreCart, baht } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 18 Backoffice: โปรไฟล์ร้าน & ค่าส่ง (link_shop_profiles) ร้าน ARINCARE SHOP (For Test) 1309
 * ผู้ใช้อนุมัติแก้ค่าบน stg 24/12/2026 — afterAll คืนค่าเดิม: ค่าส่ง/ตัดรอบ/วัน/ETA ว่าง (NULL), สี #FB05FF, อักษรย่อว่าง
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/backoffice.spec.ts --project=chromium
 */
const LINK = 'https://link-stg.arincare.com';
const SETTINGS = `${LINK}/companies/VNgInLfgga/settings/order`;
const ORIG_COLOR = '#FB05FF';
const PONSTAN = "PONSTAN 500 MG TABLETS 10'S"; // ฿1 / แผง ใช้ปรับยอดร้านทีละบาท
type Profile = { free_ship_min: string | null; ship_fee: string | null; cutoff_time: string | null; ship_days: string | null; eta_text: string | null; color: string | null; initials: string | null; updated_at: Date };
const profile = async () => (await dbQuery<Profile>('SELECT * FROM link_shop_profiles WHERE company_id=1309'));

async function linkLogin(page: Page) {
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
}
async function openSettings(page: Page) {
  await page.goto(SETTINGS, { waitUntil: 'networkidle' });
  await expect(page.getByRole('spinbutton', { name: 'ส่งฟรีเมื่อซื้อครบ' })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
}
type Ship = { free?: string; fee?: string; cutoff?: string; days?: string; eta?: string };
async function fillShip(page: Page, v: Ship) {
  const set = async (name: string, val: string | undefined, role: 'spinbutton' | 'textbox' | 'combobox') => {
    if (val === undefined) return;
    const el = page.getByRole(role, { name, exact: true });
    await el.click();
    await el.press('ControlOrMeta+a');
    await el.press('Backspace');
    if (val) await el.pressSequentially(val);
    if (role === 'combobox') await el.press('Enter').catch(() => {});
  };
  await set('ส่งฟรีเมื่อซื้อครบ', v.free, 'spinbutton');
  await set('ค่าจัดส่งเมื่อไม่ถึงเกณฑ์', v.fee, 'spinbutton');
  if (v.cutoff !== undefined) await page.getByRole('textbox', { name: 'เวลาตัดรอบส่ง' }).fill(v.cutoff);
  await set('วันจัดส่ง', v.days, 'combobox');
  if (v.eta !== undefined) await page.getByRole('textbox', { name: 'ระยะเวลาจัดส่งโดยประมาณ (ETA)' }).fill(v.eta);
}
async function saveShip(page: Page) {
  await page.getByRole('button', { name: 'บันทึก', exact: true }).last().click();
  await page.waitForTimeout(1200);
  const ok = page.locator('.v-dialog--active button').filter({ hasText: /ตกลง|ยืนยัน/ });
  if (await ok.count()) await ok.first().click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
}
async function adminBilling(page: Page) {
  await adminLogin(page, process.env.ADMIN_BASE_URL!, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await page.goto(`${process.env.ADMIN_BASE_URL}/companies/1309/edit#arinlinkBilling`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Arinlink Billing' }).click();
  await expect(page.getByRole('textbox', { name: '#1F6FB8' })).toBeVisible();
}
async function setTheme(page: Page, color: string, initials: string) {
  const hex = page.getByRole('textbox', { name: '#1F6FB8' });
  await hex.fill(color);
  await hex.press('Tab');
  await page.getByRole('textbox', { name: 'เช่น AC' }).fill(initials);
  await page.getByRole('button', { name: 'บันทึก' }).last().click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
}
async function withPage<T>(browser: Browser, fn: (p: Page) => Promise<T>, storageState?: string) {
  const ctx = await browser.newContext(storageState ? { storageState } : {});
  try { return await fn(await ctx.newPage()); } finally { await ctx.close(); }
}

test.describe('MedEx V2 · โมดูล 18 โปรไฟล์ร้าน & ค่าส่ง', () => {
  // ไม่ใช้ serial: ให้เคสหลังรันต่อแม้เคสก่อน fail (workers = 1 ลำดับคงเดิม) — 184/112 ต้องรันหลัง 181
  useLoggedIn();

  test.afterAll(async ({ browser }) => {
    await withPage(browser, async (p) => { await linkLogin(p); await openSettings(p); await fillShip(p, { free: '', fee: '', cutoff: '', days: '', eta: '' }); await saveShip(p); });
    await withPage(browser, async (p) => { await adminBilling(p); await setTheme(p, ORIG_COLOR, ''); });
    await withPage(browser, (p) => restoreCart(p), STATE);
    const [r] = await profile();
    expect(r, 'คืนค่าเดิม 1309').toMatchObject({ free_ship_min: null, ship_fee: null, cutoff_time: null, eta_text: null, initials: null });
    expect(r.color?.toUpperCase()).toBe(ORIG_COLOR);
  });

  test('TC-MXV2-181 ผู้ขายตั้งค่าส่ง/ตัดรอบ/วัน/ETA บันทึกลง link_shop_profiles (บันทึกซ้ำ = แถวเดิม)', async ({ browser }) => {
    await withPage(browser, async (page) => {
      await linkLogin(page);
      await openSettings(page);
      await fillShip(page, { free: '3000', fee: '150', cutoff: '15:00', days: 'จ.-ส.', eta: '1-2 วันทำการ' });
      await saveShip(page);
      const [a] = await profile();
      expect(Number(a.free_ship_min)).toBe(3000);
      expect(Number(a.ship_fee)).toBe(150);
      expect(String(a.cutoff_time)).toMatch(/^15:00/);
      expect(a.ship_days).toBe('จ.-ส.');
      expect(a.eta_text).toBe('1-2 วันทำการ');
      await page.waitForTimeout(1500);
      await openSettings(page);
      await saveShip(page);
      const rows = await profile();
      expect(rows, 'ไม่มีแถวซ้ำ').toHaveLength(1);
      expect(rows[0].updated_at.getTime(), 'updated_at ใหม่').toBeGreaterThanOrEqual(a.updated_at.getTime());
      await expect(page.locator('body'), 'ตัวอย่างฝั่งผู้ซื้อ').toContainText(/3,?000/);
    });
  });

  test('TC-MXV2-183 admin ตั้งสีร้าน/อักษรย่อ → MedEx การ์ดร้าน/หัวร้านเปลี่ยน + หน้าร้านแสดงส่งฟรี/ตัดรอบ', async ({ browser, page }) => {
    await withPage(browser, async (p) => { await adminBilling(p); await setTheme(p, '#16A34A', 'PB'); });
    const [r] = await profile();
    expect({ color: r.color?.toUpperCase(), initials: r.initials }).toEqual({ color: '#16A34A', initials: 'PB' });
    const v2 = new MedExV2Page(page);
    await v2.goto('/shops');
    const card = main(page).getByRole('link', { name: new RegExp(ARC.replace(/[()]/g, '\\$&')) }).first();
    // ร้าน 1309 มีโลโก้ → แสดงโลโก้แทนอักษรย่อ (PB แสดงเฉพาะร้านไม่มีโลโก้ เช่น ARINLINK = "AR")
    if (await card.locator('img').count()) test.info().annotations.push({ type: 'note', description: 'ร้านมีโลโก้ จึงไม่แสดงอักษรย่อ PB' });
    else await expect(card, 'อักษรย่อ PB').toContainText('PB');
    const bg = await card.evaluate((e) => [...e.querySelectorAll('*'), e].map((x) => getComputedStyle(x).backgroundColor));
    expect(bg, 'หัวการ์ดร้านสี #16A34A').toContain('rgb(22, 163, 74)');
    await expect(card).toContainText(/฿3,000/);
    await expect(card).toContainText('15:00');
    await v2.goto('/suppliers/VNgInLfgga');
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(main(page), 'ส่งฟรี ฿3,000').toContainText(/3,000/);
    await expect(main(page), 'ตัดรอบ 15:00').toContainText('15:00');
    const green = await main(page).evaluate(() => [...document.querySelectorAll('*')].some((e) => {
      const cs = getComputedStyle(e); return [cs.backgroundColor, cs.color, cs.borderColor].includes('rgb(22, 163, 74)');
    }));
    expect(green, 'มีองค์ประกอบสี #16A34A ที่หน้าร้าน').toBe(true);
  });

  test('TC-MXV2-186 admin สี hex ผิด / อักษรย่อเกิน 8 ตัว ไม่บันทึก', async ({ browser }) => {
    for (const c of ['#GGGGGG', '123']) {
      await withPage(browser, async (p) => { await adminBilling(p); await setTheme(p, c, 'PB'); });
      const [r] = await profile();
      expect(r.color?.toUpperCase(), `สี ${c} ไม่ถูกบันทึก`).toBe('#16A34A');
    }
    await withPage(browser, async (p) => { await adminBilling(p); await setTheme(p, '#16A34A', 'ABCDEFGHI'); });
    const [r] = await profile();
    expect(r.initials!.length, 'อักษรย่อไม่เกิน 8 ตัว (ช่องตัดที่ 8)').toBeLessThanOrEqual(8);
  });

  test('TC-MXV2-184 ค่าส่งคิดจากยอดหลังส่วนลด: net 2,999 → ฿150 / net 3,000 → ฿0 / ก่อนคูปอง ≥ 3,000 หลังคูปอง < 3,000 → ฿150', async ({ page }) => {
    await openCart(page);
    const base = await shopTotals(page, ARC);
    const q0 = 600; // PONSTAN ฿1/แผง
    /** ปรับยอดสินค้าร้านให้ได้ items แล้วอ่านหลังโหลดใหม่ */
    const at = async (items: number) => {
      await setQty(page, PONSTAN, q0 + (items - base.items));
      await expect.poll(async () => (await shopTotals(page, ARC)).items).toBe(items);
      await openCart(page);
      return shopTotals(page, ARC);
    };
    const rows: Record<string, unknown>[] = [];
    // ร้านมีโปรท้ายบิล -฿100 (ยอด ≥ 3,000) → ยอดสินค้า 3,099 = net 2,999 / 3,100 = net 3,000
    for (const n of [2999, 3099, 3100]) {
      const t = await at(n);
      rows.push({ items: n, net: t.items + t.promo + t.coupon, ship: t.ship });
    }
    test.info().annotations.push({ type: 'ค่าส่งตามยอด', description: JSON.stringify(rows) });
    for (const r of rows) expect(r.ship, `net ${r.net}`).toBe((r.net as number) >= 3000 ? 0 : 150);
    expect(rows.map((r) => r.net), 'ครอบคลุมขอบ 2,999 / 3,000').toEqual(expect.arrayContaining([2999, 3000]));
    // คูปอง: ยอดก่อนคูปอง ≥ 3,000 แต่หลังคูปอง < 3,000
    await at(3150);
    await page.getByRole('textbox', { name: `โค้ดส่วนลดร้าน ${ARC}` }).fill(COUPON);
    await page.getByRole('button', { name: 'ใช้คูปอง' }).first().click();
    const dlg = page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });
    await expect(dlg).toContainText(COUPON);
    const use = dlg.getByRole('button', { name: 'ใช้โค้ด' }).first();
    const usable = await use.isEnabled();
    const dlgText = (await dlg.innerText()).replace(/\s+/g, ' ').slice(0, 300);
    test.info().annotations.push({ type: 'คูปองตอนเข้าโปร', description: `ปุ่มใช้โค้ด ${usable ? 'กดได้' : 'disabled'} · ${dlgText}` });
    expect(usable, `ใช้คูปอง ${COUPON} ได้ตอนยอดเข้าโปรท้ายบิล`).toBe(true);
    await use.click();
    await expect.poll(async () => (await shopTotals(page, ARC)).coupon, { timeout: 20_000 }).toBeLessThan(0);
    const t = await shopTotals(page, ARC);
    expect(t.items + t.promo + t.coupon, 'หลังคูปอง < 3,000').toBeLessThan(3000);
    expect(t.ship, 'คิดจากยอดหลังคูปอง → ค่าส่ง ฿150').toBe(150);
  });

  test('TC-MXV2-112 แถบส่งฟรีต่อร้านแสดงยอดที่ขาด / ค่าส่งตามเกณฑ์', async ({ page }) => {
    await restoreCart(page); // คืนจำนวน/ถอดคูปองจาก TC-184
    const t = await shopTotals(page, ARC);
    expect(t.items).toBeLessThan(3000);
    expect(t.ship, '< 3,000 ค่าส่ง ฿150').toBe(150);
    const short = baht(3000 - t.items).replace('.00', '');
    await expect(main(page), `แจ้งยอดที่ขาด ${short}`).toContainText(new RegExp(`(อีก|ขาด)\\s*${short.replace(/[.,]/g, '\\$&')}`));
  });

  test('TC-MXV2-182 ผู้ขายใส่ค่าผิด / ว่างทั้งหมด → validate, ว่าง = NULL หน้าเว็บแสดง "—"', async ({ browser, page }) => {
    await withPage(browser, async (p) => {
      await linkLogin(p);
      await openSettings(p);
      await fillShip(p, { fee: '-5' });
      const shown = await p.getByRole('spinbutton', { name: 'ค่าจัดส่งเมื่อไม่ถึงเกณฑ์' }).inputValue();
      await saveShip(p);
      test.info().annotations.push({ type: 'ค่าติดลบ', description: `ช่องแสดง "${shown}" · ข้อความ: ${(await p.locator('.v-messages__message, .error--text, .v-snack__content').allInnerTexts()).join(' | ')}` });
      expect(Number((await profile())[0].ship_fee), 'ค่าติดลบไม่ถูกบันทึก').toBe(150);
      await openSettings(p);
      const eta = p.getByRole('textbox', { name: 'ระยะเวลาจัดส่งโดยประมาณ (ETA)' });
      await eta.fill('ก'.repeat(600));
      expect((await eta.inputValue()).length, 'ETA ถูกจำกัดความยาว').toBeLessThanOrEqual(500);
      await openSettings(p);
      await fillShip(p, { free: '', fee: '', cutoff: '', days: '', eta: '' });
      await saveShip(p);
    });
    expect((await profile())[0], 'ว่าง = NULL').toMatchObject({ free_ship_min: null, ship_fee: null, cutoff_time: null, eta_text: null });
    await new MedExV2Page(page).goto('/suppliers/VNgInLfgga/catalogs/1384');
    await expect(main(page)).toContainText(/ส่งฟรีเมื่อครบ\s*—/);
  });
});
