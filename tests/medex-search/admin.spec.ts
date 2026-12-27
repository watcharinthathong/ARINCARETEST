import fs from 'node:fs';
import { test, expect, type Page, type Locator } from '@playwright/test';
import { adminLogin } from '../../pages/adminLogin.js';
import { suggest } from './api.js';

/**
 * MedEx Multilingual Search — admin-stg /search-synonyms (web-admin → api2-stg /api/admin/search-synonyms)
 * เขียนข้อมูลจริง (อนุมัติ 24/12/2026): สร้าง/แก้/ปิด/ลบ คำพ้อง alias qamxs* (QA-MXS) แล้วลบทิ้ง — afterAll ลบที่ค้างทุกครั้ง
 * รัน: HEADLESS=true npx playwright test tests/medex-search/admin.spec.ts --project=chromium
 */
const BASE = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
// unique ต่อรอบ: คู่ที่ลบแล้ว (soft delete) เพิ่มซ้ำไม่ได้ — BUG-3
// คำเดียว (ไม่มีขีด/ตัวเลข) ให้ Meilisearch ตัดคำเป็น token เดียว
// worker ใหม่หลังเคส fail ต้องได้ ALIAS เดิม → เก็บในไฟล์ อายุ 15 นาที
const AF = 'test-results/.medex-search-alias';
const ALIAS = fs.existsSync(AF) && Date.now() - fs.statSync(AF).mtimeMs < 15 * 60_000 ? fs.readFileSync(AF, 'utf8')
  : 'qamxs' + Array.from({ length: 5 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync(AF, ALIAS);
const LONG = 'qamxs' + 'ก'.repeat(195); // 200 ตัว > varchar(191)

// ไม่ใช้ serial: เคส fail (BUG-4) ต้องไม่ทำให้เคส CRUD ถัดไปถูกข้าม — workers=1 รันตามลำดับไฟล์
let page: Page;

const table = () => page.locator('table').filter({ has: page.getByRole('columnheader', { name: 'ID' }) }); // ไม่เอาตารางของ Debugbar
const rows = () => table().locator('tbody tr');
// ระบบเก็บ alias เป็นตัวพิมพ์เล็ก (QA-MXS-ทฟฟ → qa-mxs-ทฟฟ)
const rowOf = (alias: string) => rows().filter({ has: page.getByRole('cell', { name: alias.toLowerCase(), exact: true }) });
const footer = () => page.getByText(/ทั้งหมด [\d,]+ รายการ \(หน้า \d+ \/ \d+\)/);
const total = async () => Number((await footer().innerText()).match(/ทั้งหมด ([\d,]+)/)![1].replace(/,/g, ''));
const dialog = () => page.locator('.modal.in, .modal.show, [role="dialog"]').filter({ has: page.getByRole('button', { name: /บันทึกและ Sync ทันที/ }) });

async function open() {
  await page.goto(`${BASE}/search-synonyms`, { waitUntil: 'domcontentloaded' });
  await expect(footer()).toBeVisible({ timeout: 20_000 });
}
async function find(q: string) {
  if (!page.url().includes('/search-synonyms')) await open();
  await page.getByPlaceholder('เช่น bilaxten, ไบแล็ก...').fill(q);
  const res = page.waitForResponse((r) => r.url().includes('/api/admin/search-synonyms?') && r.request().method() === 'GET');
  await page.getByRole('button', { name: /ค้นหา$/ }).click();
  await res;
  await page.waitForTimeout(300);
}
async function fillForm(f: { canonical?: string; alias?: string; category?: string; active?: boolean }) {
  const d = dialog();
  await expect(d).toBeVisible();
  if (f.canonical !== undefined) await d.getByPlaceholder('เช่น bilaxten').fill(f.canonical);
  if (f.alias !== undefined) await d.getByPlaceholder('เช่น ไบแล็กซ์เทน').fill(f.alias);
  if (f.category) await d.locator('select').selectOption({ label: f.category });
  if (f.active !== undefined) await d.getByLabel('เปิดใช้งานคำพ้องนี้').setChecked(f.active);
}
/** กดบันทึก → คืน status ของ request เขียน (POST/PUT) หรือ 0 ถ้าไม่ส่ง (validation ฝั่งหน้าเว็บ) */
async function save(): Promise<number> {
  const res = page.waitForResponse((r) => r.url().includes('/api/admin/search-synonyms') && ['POST', 'PUT', 'PATCH'].includes(r.request().method()), { timeout: 8000 }).catch(() => null);
  await dialog().getByRole('button', { name: /บันทึกและ Sync ทันที/ }).click();
  return (await res)?.status() ?? 0;
}
async function clickRow(row: Locator, title: 'แก้ไข' | 'ลบ') {
  page.once('dialog', (d) => d.accept().catch(() => {})); // confirm() แบบ native
  await row.locator(`button[title="${title}"]`).click();
  if (title === 'ลบ') {
    const yes = page.locator('.modal.in, .swal2-popup, .bootbox').getByRole('button', { name: /^(ยืนยัน|ลบ|ตกลง|OK|Yes)/ });
    if (await yes.first().isVisible({ timeout: 1500 }).catch(() => false)) await yes.first().click();
  }
}
/** auto-suggest ด้วย ALIAS จนเงื่อนไขเป็นจริง (auto-reload ไม่ควรเกิน ~10 วิ) — soft: 24/12 คำพ้องใหม่ไม่มีผลแม้กด Sync (BUG-4) ให้เคสถัดไปรันต่อ */
const pollAlias = (fn: (names: string[]) => boolean, msg: string) =>
  expect.configure({ soft: true }).poll(async () => fn((await suggest(page.request, ALIAS)).names), { message: msg, timeout: 15_000, intervals: [1000] }).toBe(true);

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await adminLogin(page, BASE, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
});
test.afterAll(() => page.close());

test('TC-MXS-026 หน้ารายการคำพ้อง', async () => {
  const res = page.waitForResponse((r) => r.url().includes('/api/admin/search-synonyms?'));
  await open();
  const body = JSON.stringify(await (await res).json());
  for (const h of ['ID', 'คำหลัก (Canonical)', 'คำพ้อง / คำอ่านไทย (Alias)', 'หมวดหมู่', 'สถานะ', 'จัดการ']) {
    await expect.soft(table().getByRole('columnheader', { name: h, exact: true }), h).toBeVisible();
  }
  const apiTotal = Number(body.match(/"total":(\d+)/)?.[1]);
  expect(await total()).toBe(apiTotal);
  await expect(rows()).toHaveCount(25);
});

test('TC-MXS-027 ค้นหาด้วยคำหลัก / คำไทย', async () => {
  await find('bilaxten');
  expect((await rows().allInnerTexts()).map((t) => t.split('\t')[2]).sort()).toEqual(['บิแลกซ์เทน', 'บีแล็กซ์เทน', 'ไบแล็กซ์เทน', 'ไบแล็กเทน'].sort());
  await find('ไบแล็ก');
  await expect(rows().filter({ hasText: 'bilaxten' }).first()).toBeVisible();
});

test('TC-MXS-028 กรองหมวดหมู่ / สถานะ / ล้างตัวกรอง', async () => {
  await open();
  const all = await total();
  const want: Record<string, number> = { 'ชื่อแบรนด์ (brands)': 525, 'ตัวยาสำคัญ (ingredients)': 1019, 'รูปแบบยา (dosage_forms)': 58, 'คำทั่วไป/กลิ่น (consumer_terms)': 96 };
  const cat = page.locator('.form-group:has(label:text-is("หมวดหมู่")) select');
  let sum = 0;
  for (const [label, n] of Object.entries(want)) {
    await cat.selectOption({ label });
    await find('');
    const got = await total();
    sum += got;
    expect.soft(got, label).toBe(n);
    for (const t of await rows().allInnerTexts()) expect.soft(t, label).toContain(label.replace(/ \(.*/, ''));
  }
  expect(sum).toBe(all);
  await page.getByRole('button', { name: /ล้างตัวกรอง$/ }).click();
  await expect.poll(total).toBe(all);
});

test('TC-MXS-029 แบ่งหน้า', async () => {
  await open();
  const prev = page.getByRole('button', { name: 'ก่อนหน้า' });
  await expect(prev).toBeDisabled();
  const first = await rows().first().innerText();
  await page.getByRole('button', { name: 'ถัดไป' }).click();
  await expect(footer()).toContainText('(หน้า 2 /');
  await expect(rows().first()).not.toHaveText(first);
  await prev.click();
  await expect(footer()).toContainText('(หน้า 1 /');
  await expect(rows().first()).toHaveText(first);
});

test('TC-MXS-031 เพิ่มคำพ้อง → auto-suggest เห็นทันที', async () => {
  expect((await suggest(page.request, ALIAS)).names, 'ก่อนเพิ่มต้องไม่เจออะไร').toEqual([]);
  await open();
  await page.getByRole('button', { name: /เพิ่มคำพ้อง$/ }).click();
  await fillForm({ canonical: 'tiffy', alias: ALIAS, category: 'ชื่อแบรนด์ (brands)', active: true });
  expect(await save()).toBeLessThan(300);
  await find(ALIAS);
  await expect(rowOf(ALIAS)).toContainText('tiffy');
  await expect(rowOf(ALIAS)).toContainText('เปิดใช้งาน');
  await pollAlias((n) => n.some((x) => /TIFFY/.test(x)), 'auto-reload: ALIAS → TIFFY');
});

test('TC-MXS-032 แก้คำหลัก → ผลเปลี่ยนตาม', async () => {
  await find(ALIAS);
  await clickRow(rowOf(ALIAS), 'แก้ไข');
  await fillForm({ canonical: 'paracetamol', category: 'ตัวยาสำคัญ (ingredients)' });
  expect(await save()).toBeLessThan(300);
  await find(ALIAS);
  await expect(rowOf(ALIAS)).toContainText('paracetamol');
  await pollAlias((n) => n.length > 0 && !n.some((x) => /TIFFY/.test(x)) && n.some((x) => /PARACETAMOL/.test(x)), 'ALIAS → PARACETAMOL ไม่มี TIFFY');
});

test('TC-MXS-033 ปิด/เปิดใช้งาน', async () => {
  await find(ALIAS);
  await clickRow(rowOf(ALIAS), 'แก้ไข');
  await fillForm({ active: false });
  expect(await save()).toBeLessThan(300);
  await find(ALIAS);
  await expect(rowOf(ALIAS)).toContainText('ปิดใช้งาน');
  await pollAlias((n) => !n.some((x) => /PARACETAMOL/.test(x)), 'ปิดแล้วไม่ได้ผลจากคำพ้อง');
  await clickRow(rowOf(ALIAS), 'แก้ไข');
  await fillForm({ active: true });
  expect(await save()).toBeLessThan(300);
  await pollAlias((n) => n.some((x) => /PARACETAMOL/.test(x)), 'เปิดกลับแล้วได้ผลอีกครั้ง');
});

test('TC-MXS-034 ลบคำพ้อง (มีกล่องยืนยัน)', async () => {
  await find(ALIAS);
  let confirmed = false;
  page.once('dialog', () => (confirmed = true));
  await clickRow(rowOf(ALIAS), 'ลบ');
  confirmed ||= await page.locator('.modal.in, .swal2-popup, .bootbox').isVisible().catch(() => false);
  await page.waitForTimeout(1500);
  await find(ALIAS);
  await expect(rowOf(ALIAS)).toHaveCount(0);
  await pollAlias((n) => n.length === 0, 'ลบแล้วค้นไม่เจอ');
  expect(confirmed, 'ต้องถามยืนยันก่อนลบ').toBe(true);
});

test('TC-MXS-052 ลบแล้วเพิ่มคู่เดิมกลับได้', async () => {
  await open();
  await page.getByRole('button', { name: /เพิ่มคำพ้อง$/ }).click();
  // คู่สุดท้ายที่ 034 ลบ = paracetamol / ALIAS (032 เปลี่ยน canonical)
  await fillForm({ canonical: 'paracetamol', alias: ALIAS, category: 'ตัวยาสำคัญ (ingredients)', active: true });
  const st = await save();
  if (await dialog().isVisible()) await expect.soft(dialog(), 'ไม่แสดง SQL ดิบให้ผู้ใช้').not.toContainText('SQLSTATE');
  expect(st, 'BUG-3: unique key ชนแถวที่ soft delete').toBeLessThan(300);
  await find(ALIAS);
  await clickRow(rowOf(ALIAS), 'ลบ');
  await page.waitForTimeout(1500);
});

test('TC-MXS-035 validation: ซ้ำ / ว่าง / ยาวเกิน', async () => {
  await open();
  for (const [name, f] of [
    ['คู่ซ้ำ tiffy/ทิฟฟี่', { canonical: 'tiffy', alias: 'ทิฟฟี่' }],
    ['ช่องว่าง', { canonical: '', alias: '' }],
    ['alias 200 ตัว', { canonical: 'tiffy', alias: LONG }],
  ] as const) {
    await page.getByRole('button', { name: /เพิ่มคำพ้อง$/ }).click();
    await fillForm({ ...f, category: 'ชื่อแบรนด์ (brands)' });
    const st = await save();
    // 0 = หน้าเว็บกันไว้เอง (required) ก็ถือว่าผ่าน
    expect.soft(st === 0 || (st >= 400 && st < 500), `${name}: ต้องไม่สำเร็จ และไม่ใช่ 500 (ได้ ${st})`).toBe(true);
    if (await dialog().isVisible()) await expect.soft(dialog(), `${name}: ไม่แสดง SQL ดิบ`).not.toContainText('SQLSTATE');
    if (st >= 400) await expect.soft(dialog(), `${name}: แสดง error ในฟอร์ม`).toContainText(/required|ซ้ำ|มีอยู่|already|ต้อง|กรุณา|ไม่เกิน|characters|taken/i);
    await page.keyboard.press('Escape');
    await dialog().getByRole('button', { name: 'ยกเลิก' }).click().catch(() => {});
  }
});

test('TC-MXS-036 Sync เข้า Meilisearch', async () => {
  await open();
  page.once('dialog', (d) => d.accept().catch(() => {}));
  const res = page.waitForResponse((r) => /search-synonyms\/reload/.test(r.url()), { timeout: 15_000 });
  await page.getByRole('button', { name: /Sync เข้า Meilisearch$/ }).click();
  expect((await res).status()).toBeLessThan(300);
  expect((await suggest(page.request, 'ไบแล็ก')).names.join()).toMatch(/BILAXTEN/);
});

test('cleanup: ลบคำพ้อง qamxs* ที่ค้าง', async () => {
  await open();
  await find('qamxs');
  for (let i = 0; i < 10 && (await rows().filter({ hasText: /qamxs/i }).count()); i++) {
    await clickRow(rows().filter({ hasText: /qamxs/i }).first(), 'ลบ');
    await page.waitForTimeout(1500);
    await find('qamxs');
  }
  await expect(rows().filter({ hasText: /qamxs/i })).toHaveCount(0);
  fs.rmSync(AF, { force: true });
});
