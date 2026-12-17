/**
 * ClickUp 86d0w98w7 + 86d1yruv1 (+ subtask 86d298nae) — ร้าน 4124 ฟาร์มดรัก
 * รายงานสรุปการรับสินค้า / ภาษีซื้อ: เพิ่มคอลัมน์ "วันที่รับสินค้าตามเอกสาร" (document_at) และ "วันที่ใบกำกับภาษี" (tax_date)
 * อ่านอย่างเดียว — ใช้ GR ที่มีอยู่แล้วในร้าน Watcharin TestTest (1469) สาขาสำนักงานใหญ่ (1769)
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { OcrGrPage, DESKTOP_UA, API_BASE, apiToken } from '../../pages/OcrGrPage.js';

const OUT = 'results/gr-report';
fs.mkdirSync(OUT, { recursive: true });
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });

const URL = '/companies/reports/inventories?report=goodsReceipts';
const FROM = '2025-12-12'; // จำกัดช่วงไม่เกิน 1 ปี
const TO = '2026-12-11';
const COLS = ['วันที่สร้าง', 'วันที่รับสินค้าตามเอกสาร', 'วันที่ใบกำกับภาษี', 'เลขที่เอกสาร'];

type Row = { reference_code: string; created_at: string; document_at: string | null; tax_date: string | null };
let api: Row[] = [];

test.use({ userAgent: DESKTOP_UA });

test.beforeAll(async ({ request }) => {
  const t = await apiToken(request);
  const r = await request.get(
    `${API_BASE}/v2/reports/inventories/goods-receipts/companies/1469/branches/1769?companies=1469&branches=1769&from_date=${FROM}&to_date=${TO}&only_supplier_selected_gr=1&include_dummy=1&selected_status_id=3&page=1&limit=100&sort_column=&sort_descending=true`,
    { headers: { Authorization: `Bearer ${t}`, Accept: 'application/json' } },
  );
  expect(r.status()).toBe(200);
  const j = await r.json();
  api = j.goods_receipts;
  expect(api.length, 'ต้องมี GR ในช่วงวันที่').toBeGreaterThan(0);
  expect(api.length).toBe(j.paginate.total);
  // ข้อมูลต้องครอบคลุม: วันที่ 3 ค่าไม่เท่ากัน / ไม่มีวันที่ใบกำกับ
  expect(api.some((r) => r.tax_date && r.document_at !== r.tax_date && r.created_at.slice(0, 10) !== r.document_at)).toBe(true);
  expect(api.some((r) => !r.tax_date)).toBe(true);
});

async function openReport(page: Page) {
  await new OcrGrPage(page).login();
  await page.goto(URL, { waitUntil: 'networkidle' });
  for (const [sel, v] of [['.datepicker-from', FROM], ['.datepicker-to', TO]]) {
    await page.locator(sel).fill(v);
    await page.locator(sel).dispatchEvent('change');
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'ดูรายงาน' }).click();
  await page.waitForLoadState('networkidle');
  // แสดงทีละ 100 แถว
  const per = page.locator('select').filter({ has: page.locator('option', { hasText: /^100$/ }) });
  await per.selectOption('100');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(`จำนวนทั้งหมด ${api.length} รายการ`)).toBeVisible();
}

const headerTexts = (page: Page, scope = 'body') =>
  page.$$eval(`${scope} table thead th`, (t) => t.map((x) => (x.textContent ?? '').trim().replace(/\s+/g, ' ')));

test('TC-GRR-01 หัวตาราง: มีคอลัมน์ใหม่ทั้ง 2 เรียงถัดจากวันที่สร้าง', async ({ page }) => {
  await openReport(page);
  const th = (await headerTexts(page)).slice(0, 15);
  const idx = COLS.map((c) => th.indexOf(c));
  expect(idx.every((i) => i >= 0), `หัวตาราง: ${th.join(' | ')}`).toBe(true);
  expect(idx).toEqual([...idx].sort((a, b) => a - b));
  expect(idx[3] - idx[0]).toBe(3);
  await shot(page, 'TC-GRR-01-header');
});

test('TC-GRR-02 ค่าในตารางตรงกับ GR ทุกแถว (รวมแถวที่ไม่มีวันที่ใบกำกับ)', async ({ page }) => {
  await openReport(page);
  const th = (await headerTexts(page)).slice(0, 15);
  const [cCreated, cDoc, cTax, cRef] = COLS.map((c) => th.indexOf(c));
  const rows = (await page.$$eval('table tbody tr', (trs) =>
    trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => (td.textContent ?? '').trim())),
  )).filter((c) => /^GR\d+$/.test(c[cRef] ?? ''));
  expect(rows.length).toBe(api.length);
  const emptyTax: string[] = [];
  for (const r of rows) {
    const a = api.find((x) => x.reference_code === r[cRef]);
    expect(a, `ไม่พบ ${r[cRef]} ใน API`).toBeTruthy();
    expect.soft(r[cCreated], `${r[cRef]} วันที่สร้าง`).toBe(a!.created_at.slice(0, 10));
    expect.soft(r[cDoc], `${r[cRef]} วันที่รับสินค้าตามเอกสาร`).toBe(a!.document_at ?? '-');
    if (a!.tax_date) expect.soft(r[cTax], `${r[cRef]} วันที่ใบกำกับภาษี`).toBe(a!.tax_date);
    else emptyTax.push(`${r[cRef]}="${r[cTax]}"`);
  }
  // tax_date = null: ระบบแสดงอะไร (รอ dev ยืนยันว่า fallback เป็น document_at โดยตั้งใจหรือไม่) — บันทึกไว้ ไม่ fail
  test.info().annotations.push({ type: 'tax_date null (UI)', description: emptyTax.join(', ') });
  for (const e of emptyTax) expect.soft(e, 'ต้องไม่แสดงค่าเสีย').not.toMatch(/1970|Invalid|null|undefined/);
  const target = page.locator('table tbody tr', { hasText: 'GR2600130' });
  await target.scrollIntoViewIfNeeded();
  await shot(page, 'TC-GRR-02-values');
});

test('TC-GRR-03 Excel export มีคอลัมน์ใหม่และค่าตรงกับ GR', async ({ page }) => {
  await openReport(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'บันทึกเป็น Excel' }).click()]);
  const file = `${OUT}/export.xlsx`;
  await dl.saveAs(file);
  const unzip = (p: string) => execFileSync('unzip', ['-p', file, p]).toString();
  const ss = [...unzip('xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map((m) => m[1].replace(/<[^>]+>/g, ''));
  const rows = [...unzip('xl/worksheets/sheet1.xml').matchAll(/<row[^>]*>(.*?)<\/row>/gs)].map((m) =>
    [...m[1].matchAll(/<c r="[A-Z]+\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)].map(([, attr, inner = '']) => {
      const v = inner.match(/<v>(.*?)<\/v>/)?.[1];
      const t = inner.match(/<t[^>]*>(.*?)<\/t>/s)?.[1];
      return t ?? (/t="s"/.test(attr) && v ? ss[+v] : v ?? '');
    }),
  );
  const hi = rows.findIndex((r) => r.includes('วันที่รับสินค้าตามเอกสาร'));
  expect(hi, 'หัวคอลัมน์ใน Excel').toBeGreaterThanOrEqual(0);
  const h = rows[hi];
  const [cCreated, cDoc, cTax, cRef] = COLS.map((c) => h.indexOf(c));
  expect([cCreated, cDoc, cTax, cRef].every((i) => i >= 0), h.join(' | ')).toBe(true);
  const data = rows.slice(hi + 1).filter((r) => /^GR\d+$/.test(r[cRef] ?? ''));
  expect(data.length).toBe(api.length);
  for (const r of data) {
    const a = api.find((x) => x.reference_code === r[cRef])!;
    expect.soft(r[cDoc], `${r[cRef]} xlsx เอกสาร`).toBe(a.document_at ?? '-');
    if (a.tax_date) expect.soft(r[cTax], `${r[cRef]} xlsx ใบกำกับ`).toBe(a.tax_date);
    else test.info().annotations.push({ type: 'tax_date null (xlsx)', description: `${r[cRef]}="${r[cTax]}"` });
  }
  fs.writeFileSync(`${OUT}/export-rows.txt`, rows.map((r) => r.join(' | ')).join('\n'));
});

test('TC-GRR-04 พิมพ์รายงาน: คอลัมน์และค่าวันที่ตรงกับ GR', async ({ page }) => {
  await openReport(page);
  await page.getByRole('button', { name: 'พิมพ์รายงาน' }).click();
  await expect.poll(() => page.frames().some((f) => /inventories\/print/.test(f.url())), { timeout: 20_000 }).toBe(true);
  const printUrl = page.frames().find((f) => /inventories\/print/.test(f.url()))!.url();
  expect(printUrl).toContain(`from_date=${FROM}`);
  await page.goto(printUrl, { waitUntil: 'networkidle' });
  // viewer render หน้า 1 ลง DOM เป็นตาราง <td>
  const cells = (await page.$$eval('td', (t) => t.map((x) => (x.textContent ?? '').trim()))).filter(Boolean);
  const text = cells.join('|');
  for (const c of ['วันที่สร้าง', 'วันที่รับสินค้าตามเอกสาร', 'วันที่ใบกำกับภาษี'])
    expect.soft(text.replace(/\s+/g, ''), `หน้าพิมพ์ต้องมีหัวคอลัมน์ ${c}`).toContain(c);
  const refs = cells.filter((c) => /^GR\d+$/.test(c));
  expect(refs.length, 'หน้า 1 ต้องมีแถว GR').toBeGreaterThan(0);
  for (const ref of refs) {
    const a = api.find((x) => x.reference_code === ref)!;
    const i = cells.indexOf(ref);
    const before = cells.slice(i - 3, i); // [#, ...วันที่] ก่อนเลขที่เอกสาร
    expect.soft(before, `${ref} พิมพ์: วันที่รับสินค้าตามเอกสาร`).toContain(a.document_at!);
    if (a.tax_date) expect.soft(before, `${ref} พิมพ์: วันที่ใบกำกับภาษี`).toContain(a.tax_date);
    expect.soft(before, `${ref} พิมพ์: วันที่สร้าง`).toContain(a.created_at.slice(0, 10));
  }
  await page.locator('td', { hasText: 'GR2600131' }).first().scrollIntoViewIfNeeded().catch(() => {});
  await shot(page, 'TC-GRR-04-print');
});
