import { test, expect, type Page } from '@playwright/test';
import 'dotenv/config';
import { adminLogin } from '../../pages/adminLogin.js';
import { dbQuery } from './db.js';

/**
 * MedEx React V2 — โมดูล 19 จัดอันดับหมวด (admin /arinlink/catalog-group)
 * 203 แก้หมวด "เทสชุดยา" (id 65 ลำดับ 6) ด้วยค่าผิด แล้วตรวจว่าไม่ถูกบันทึก — afterAll ยืนยัน/คืนลำดับ 6
 */
const G = { id: 65, name: 'เทสชุดยา', ordering: 6 };
const group = async (id: number) => (await dbQuery<{ ordering: number; is_ordering_locked: number }>('SELECT ordering, is_ordering_locked FROM link_catalog_groups WHERE id=?', [id]))[0];

const loggedIn = new WeakSet<Page>();
async function open(page: Page) {
  const base = process.env.ADMIN_BASE_URL!;
  if (!loggedIn.has(page)) { await adminLogin(page, base, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!); loggedIn.add(page); }
  await page.goto(`${base}/arinlink/catalog-group`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('columnheader', { name: 'ยอดค้นหา (30 วัน)' })).toBeVisible();
}
async function saveOrdering(page: Page, value: string) {
  await open(page);
  const row = page.getByRole('row', { name: new RegExp(`^\\d+ ${G.name} \\d+ ครั้ง`) }); // ชื่อหมวดอยู่ใน input จึงใช้ accessible name
  await row.getByRole('button', { name: /แก้ไข/ }).click();
  const edit = page.getByRole('row').filter({ has: page.getByRole('button', { name: 'บันทึก' }) });
  const box = edit.getByRole('spinbutton');
  await box.click();
  await box.press('ControlOrMeta+a');
  await box.press('Backspace');
  if (value) await box.pressSequentially(value);
  const shown = await box.inputValue();
  await edit.getByRole('button', { name: 'บันทึก' }).click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  const msg = (await page.locator('.swal2-popup, .toast, .alert, .help-block, .text-danger').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
  return { shown, msg };
}

test.describe('MedEx V2 · โมดูล 19 admin หมวดหมู่สินค้า', () => {
  test.afterAll(async ({ browser }) => {
    if ((await group(G.id)).ordering !== G.ordering) {
      const ctx = await browser.newContext();
      try { await saveOrdering(await ctx.newPage(), String(G.ordering)); } finally { await ctx.close(); }
    }
    expect((await group(G.id)).ordering, 'คืนลำดับเดิม').toBe(G.ordering);
  });

  test('TC-MXV2-200 ตารางหมวด: คอลัมน์ครบ + ยอดค้นหา 30 วันตรง search_logs', async ({ page }) => {
    await open(page);
    for (const h of ['#', 'หมวดหมู่สินค้า', 'แสดงลำดับที่', 'ยอดค้นหา (30 วัน)', 'ล็อกลำดับ (กัน Cron ทับ)', 'จัดการ']) {
      await expect(page.getByRole('columnheader', { name: h, exact: true }), h).toBeVisible();
    }
    const db = await dbQuery<{ name: string; n: number }>(
      `SELECT g.name, (SELECT COUNT(*) FROM search_logs s WHERE s.link_catalog_group_id=g.id AND s.created_at >= NOW() - INTERVAL 30 DAY) n
       FROM link_catalog_groups g`);
    const ui: Record<string, number> = {};
    for (const r of await page.getByRole('row', { name: /\d+ ครั้ง/ }).all()) {
      const name = await r.getByRole('textbox').first().inputValue().catch(async () => (await r.getByRole('cell').nth(1).innerText()).trim());
      ui[name] = Number((await r.innerText()).match(/(\d+) ครั้ง/)![1]);
    }
    const dbMap = Object.fromEntries(db.map((r) => [r.name, Number(r.n)]));
    test.info().annotations.push({ type: 'ยอดค้นหา', description: JSON.stringify({ ui, db: dbMap }) });
    expect(ui).toEqual(dbMap);
  });

  test('TC-MXV2-203 แสดงลำดับที่ = 0 / ติดลบ / ว่าง / ตัวอักษร ไม่บันทึก', async ({ page }) => {
    const notes: string[] = [];
    for (const v of ['0', '-1', '', 'abc']) {
      const { shown, msg } = await saveOrdering(page, v);
      const after = (await group(G.id)).ordering;
      notes.push(`"${v}" → ช่อง "${shown}" DB=${after} ${msg ? `ข้อความ: ${msg.slice(0, 120)}` : 'ไม่มีข้อความ'}`);
      if (after !== G.ordering) await saveOrdering(page, String(G.ordering));
    }
    test.info().annotations.push({ type: 'ผล', description: notes.join(' · ') });
    // ช่อง number ตัดเครื่องหมายลบทิ้ง: "-1" กลายเป็น 1 (ค่าที่ถูกต้อง) — ติดลบเข้า DB ไม่ได้
    for (const n of notes) expect(n, 'ค่าผิดไม่ถูกบันทึก').toMatch(n.startsWith('"-1"') ? /ช่อง "1"/ : new RegExp(`DB=${G.ordering}`));
  });
});
