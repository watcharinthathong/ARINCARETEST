import { test, expect, type Page, type Browser } from '@playwright/test';
import 'dotenv/config';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { main } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 20 สินค้าปักตะกร้า: เหตุผล & ลำดับ (admin /arinlink/catalog แท็บ "สินค้าแนะนำ")
 * ผู้ใช้อนุมัติแก้บน stg 24/12/2026 — ทุกเทสคืนค่าเดิม (เหตุผลว่าง = NULL, ตำแหน่ง/ติ๊กเดิม)
 * บันทึกเมื่อออกจากช่อง (PUT /v3/admin/products-catalog/set-recommend-*)
 */
const JELLY = { id: 1384, name: 'เยลลี่นอนหลับ' };
// ใช้เฉพาะสินค้าแนะนำของร้าน 1309 (3 ตัว ลำดับ 1230=1, 1231=2, 1384=3 หลังระบบจัดใหม่ 24/12) — คืนค่าได้ตรงเป๊ะ
const MOVE = { id: 1384, name: 'เยลลี่นอนหลับ', company: 1309, pos: 3 };
const PIN = { id: 1230, name: "PROPRANOLOL GPO 10 MG TABLETS 10'S", pos: 1 };
type Cat = { id: number; p: number | null; r: string | null; rec: number };
const cat = async (id: number) => (await dbQuery<Cat>('SELECT id, is_recommend rec, is_recommend_priority p, recommend_reason r FROM link_catalogs WHERE id=?', [id]))[0];
const prios = async (company: number) => (await dbQuery<{ id: number; p: number }>('SELECT id, is_recommend_priority p FROM link_catalogs WHERE is_recommend=1 AND company_id=? ORDER BY p, id', [company]));

/** admin แท็บสินค้าแนะนำ กรองร้าน 1309 (search = ค้นในแท็บสินค้าทั้งหมด ใช้ติ๊กกลับสินค้าที่เอาออกแล้ว) */
async function openRec(page: Page, search?: string) {
  const base = process.env.ADMIN_BASE_URL!;
  await adminLogin(page, base, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await page.goto(`${base}/arinlink/catalog`, { waitUntil: 'networkidle' });
  await page.getByRole('combobox').first().selectOption({ label: '1309 | ARINCARE SHOP (For Test)' });
  await page.waitForTimeout(1500);
  if (search) {
    await page.getByRole('textbox', { name: 'ชื่อสินค้า, รหัส PCO, รหัส Catalog' }).fill(search);
    await page.getByRole('button', { name: /ค้นหา/ }).click();
  } else await page.getByRole('heading', { name: 'สินค้าแนะนำ', level: 4 }).click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
}
const card = (page: Page, name: string) => page.locator('div')
  .filter({ has: page.getByRole('heading', { name, level: 3, exact: true }) })
  .filter({ has: page.getByRole('textbox', { name: 'เช่น ขายดีหน้าฝน' }) }).last();
async function setField(page: Page, name: string, role: 'textbox' | 'spinbutton', value: string) {
  const el = role === 'textbox' ? card(page, name).getByRole('textbox', { name: 'เช่น ขายดีหน้าฝน' }) : card(page, name).getByRole('spinbutton');
  await el.scrollIntoViewIfNeeded();
  const saved = page.waitForResponse((r) => r.request().method() === 'PUT' && /set-recommend/.test(r.url()), { timeout: 10_000 }).catch(() => null);
  await el.fill(value);
  await el.press('Tab');
  const res = await saved;
  await page.waitForTimeout(800);
  return res;
}
async function admin<T>(browser: Browser, fn: (p: Page) => Promise<T>, search?: string) {
  const ctx = await browser.newContext();
  try { const p = await ctx.newPage(); await openRec(p, search); return await fn(p); } finally { await ctx.close(); }
}
const cardAny = (page: Page, name: string) => page.locator('div')
  .filter({ has: page.getByRole('heading', { name, level: 3, exact: true }) }).filter({ has: page.getByRole('checkbox') }).last();
/** ติ๊กสินค้าแนะนำกลับ + คืนตำแหน่ง (ติ๊กใหม่ระบบให้ 999) */
async function reRecommend(browser: Browser, name: string, pos: number) {
  await admin(browser, async (p) => {
    const c = cardAny(p, name);
    if (!(await c.getByRole('checkbox').first().isChecked())) { await c.getByRole('checkbox').first().check(); await p.waitForTimeout(2000); }
    const sp = c.getByRole('spinbutton').first();
    await sp.fill(String(pos)); await sp.press('Tab'); await p.waitForTimeout(2000);
  }, name.split(' ')[0]);
}
async function pinCard(page: Page, name: string) {
  await new MedExV2Page(page).goto('/');
  const region = main(page).getByRole('region', { name: '📌 สินค้าปักตะกร้า' });
  await expect(region).toBeVisible({ timeout: 20_000 });
  return { region, card: region.locator('div').filter({ has: page.getByRole('link', { name: `ดูรายละเอียด ${name}`, exact: true }) })
    .filter({ has: page.getByRole('button', { name: /เพิ่มลงตะกร้า|สินค้าหมด/ }) }).last() };
}

test.describe('MedEx V2 · โมดูล 20 สินค้าปักตะกร้า เหตุผล & ลำดับ', () => {
  useLoggedIn();
  test.afterAll(async ({ browser }) => {
    if ((await cat(JELLY.id)).r !== null) await admin(browser, (p) => setField(p, JELLY.name, 'textbox', ''));
    if (!(await cat(PIN.id)).rec || (await cat(PIN.id)).p !== PIN.pos) await reRecommend(browser, PIN.name, PIN.pos);
    if ((await cat(MOVE.id)).p !== MOVE.pos) await reRecommend(browser, MOVE.name, MOVE.pos);
    expect(await cat(JELLY.id), 'เหตุผล 1384 คืนเป็น NULL').toMatchObject({ r: null });
    expect((await prios(1309)).map((r) => [r.id, r.p]), 'ลำดับ 1309 คืนค่า').toEqual([[1230, 1], [1231, 2], [1384, 3]]);
  });

  test('TC-MXV2-205 เหตุผลแนะนำ ไทย+emoji บันทึกครบ แสดงบนการ์ดปักตะกร้า', async ({ browser, page }) => {
    const R = '🔥 ขายดีอันดับ 1 ประจำสัปดาห์ ⭐';
    await admin(browser, async (p) => expect((await setField(p, JELLY.name, 'textbox', R))?.status(), 'บันทึก 200').toBe(200));
    expect((await cat(JELLY.id)).r, 'DB เก็บไทย+emoji ครบ (utf8mb4_unicode_ci)').toBe(R);
    const { card: c } = await pinCard(page, JELLY.name);
    await expect(c, 'การ์ดแสดงเหตุผล ไม่เป็น ???').toContainText(R);
  });

  test('TC-MXV2-206 เหตุผลว่าง / เกิน 255 / มี script', async ({ browser, page }) => {
    let fired = false;
    page.on('dialog', async (d) => { fired = true; await d.dismiss(); });
    await admin(browser, async (p) => {
      await setField(p, JELLY.name, 'textbox', 'ก'.repeat(256));
      expect(((await cat(JELLY.id)).r ?? '').length, 'เกิน 255 ถูกตัด').toBeLessThanOrEqual(255);
      await setField(p, JELLY.name, 'textbox', '<script>alert(1)</script>');
    });
    expect((await cat(JELLY.id)).r).toBe('<script>alert(1)</script>');
    let { card: c } = await pinCard(page, JELLY.name);
    await expect(c, 'แสดงเป็นข้อความ').toContainText('<script>alert(1)</script>');
    expect(fired, 'ไม่รัน script').toBe(false);
    await admin(browser, (p) => setField(p, JELLY.name, 'textbox', ''));
    expect((await cat(JELLY.id)).r, 'ว่าง = NULL').toBeNull();
    ({ card: c } = await pinCard(page, JELLY.name));
    await expect(c).not.toContainText('<script>');
    // ไม่เหลือกล่องป้ายว่าง: ไม่มี element ที่มีขอบ/พื้นแต่ไม่มีข้อความในการ์ด
    const empties = await c.evaluate((e) => [...e.querySelectorAll('span, p, div')].filter((x) => {
      const cs = getComputedStyle(x); const r = x.getBoundingClientRect();
      return !x.textContent!.trim() && !x.querySelector('img, svg, input, button') && r.width > 20 && r.height > 10 && cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
    }).length);
    expect(empties, 'ไม่เหลือกล่องป้ายว่าง').toBe(0);
  });

  test('TC-MXV2-207 แก้ตำแหน่งเป็น 1 → ย้ายขึ้นทันที, DB ลำดับ 1..n ไม่ซ้ำ', async ({ browser }) => {
    const before = await prios(MOVE.company);
    let moved = false, toast = '';
    await admin(browser, async (p) => {
      expect((await setField(p, MOVE.name, 'spinbutton', '1'))?.status(), 'บันทึก 200').toBe(200);
      toast = (await p.locator('.toast, .swal2-popup, .noty_body, [role=alert]').allInnerTexts()).join(' | ');
      const headings = await p.getByRole('heading', { level: 3 }).allInnerTexts();
      moved = headings.indexOf(MOVE.name) === 0; // แท็บแนะนำ กรองร้าน 1309 → ขึ้นเป็นการ์ดแรกทันที
    });
    const after = await prios(MOVE.company);
    test.info().annotations.push({ type: 'ลำดับ 1354', description: `ก่อน ${JSON.stringify(before.map((r) => r.p))} → หลัง ${JSON.stringify(after.map((r) => r.p))} · toast "${toast}"` });
    expect(moved, 'ย้ายขึ้นทันทีไม่ต้องรีเฟรช').toBe(true);
    expect(after.map((r) => r.p), 'ลำดับ 1..n ต่อเนื่องไม่ซ้ำ').toEqual(after.map((_, i) => i + 1));
  });

  test('TC-MXV2-208 ตำแหน่ง 50 / scroll ไม่เปลี่ยนค่า / 0 ติดลบ validate', async ({ browser }) => {
    const notes: string[] = [];
    await admin(browser, async (p) => {
      const box = card(p, MOVE.name).getByRole('spinbutton');
      await box.scrollIntoViewIfNeeded();
      const v0 = await box.inputValue();
      let fired = false;
      const watch = (r: import('@playwright/test').Request) => { if (r.method() === 'PUT' && /set-recommend/.test(r.url())) fired = true; };
      p.on('request', watch);
      await box.focus();
      await box.hover();
      await p.mouse.wheel(0, -300);
      await p.waitForTimeout(1500);
      notes.push(`scroll: ${v0} → ${await box.inputValue()} ยิงบันทึก ${fired}`);
      expect(await box.inputValue(), 'scroll ไม่เปลี่ยนค่า').toBe(v0);
      expect(fired, 'scroll ไม่ยิงบันทึก').toBe(false);
      p.off('request', watch);
      for (const bad of ['0', '-1']) {
        const res = await setField(p, MOVE.name, 'spinbutton', bad);
        notes.push(`${bad}: HTTP ${res?.status() ?? 'ไม่ส่ง'} DB=${(await cat(MOVE.id)).p}`);
        expect((await cat(MOVE.id)).p, `${bad} ไม่ถูกบันทึก`).toBeGreaterThan(0);
      }
      await setField(p, MOVE.name, 'spinbutton', '50');
    });
    const all = await prios(MOVE.company);
    notes.push(`50: DB=${(await cat(MOVE.id)).p} ลำดับ ${JSON.stringify(all.map((r) => [r.id, r.p]))}`);
    test.info().annotations.push({ type: 'ผล', description: notes.join(' · ') });
    expect(all.at(-1)!.id, 'ตำแหน่งเกินจำนวน → อยู่ท้ายสุด').toBe(MOVE.id);
    await reRecommend(browser, MOVE.name, MOVE.pos); // คืนตำแหน่งก่อนเคสถัดไป
  });

  test('TC-MXV2-209 เอาติ๊กสินค้าแนะนำออก → หายจากแท็บปักตะกร้า, ติ๊กกลับ → กลับมา', async ({ browser, page }) => {
    await admin(browser, async (p) => {
      await card(p, PIN.name).getByRole('checkbox', { name: 'สินค้าแนะนำ' }).uncheck();
      await p.waitForLoadState('networkidle').catch(() => {});
      await p.waitForTimeout(1500);
    });
    expect((await cat(PIN.id)).rec, 'DB is_recommend = 0').toBe(0);
    let { region, card: c } = await pinCard(page, PIN.name);
    await expect(c, 'หายจากแท็บปักตะกร้า').toHaveCount(0);
    expect(await region.getByRole('link', { name: /^ดูรายละเอียด / }).count(), 'สูงสุด 10').toBeLessThanOrEqual(10);
    const mid = await prios(1309);
    test.info().annotations.push({ type: 'เอาออกแล้ว', description: `ลำดับ 1309 ที่เหลือ ${JSON.stringify(mid.map((r) => [r.id, r.p]))}` });
    expect(new Set(mid.map((r) => r.p)).size, 'ลำดับที่เหลือไม่ซ้ำ').toBe(mid.length); // ระบบไม่บีบลำดับใหม่หลังเอาออก (เหลือช่องว่าง) — บันทึกเป็นข้อสังเกต
    await reRecommend(browser, PIN.name, PIN.pos); // ติ๊กกลับผ่านแท็บสินค้าทั้งหมด (ค้นชื่อ)
    const back = await cat(PIN.id);
    test.info().annotations.push({ type: 'ติ๊กกลับ', description: `is_recommend=${back.rec} priority=${back.p} ลำดับ 1309 ${JSON.stringify(await prios(1309))}` });
    expect(back.rec).toBe(1);
    ({ card: c } = await pinCard(page, PIN.name));
    await expect(c, 'กลับมาในแท็บปักตะกร้า').toHaveCount(1);
  });
});
