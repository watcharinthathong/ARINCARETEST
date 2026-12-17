/**
 * ClickUp 14ynekyjk0c — ชั้นวางสินค้า บันทึกไฟล์ PDF ไม่ได้ (1913 บ้านยาคลองแห สาขา 3)
 * Fix: web-api PR #3102 — V3/LocationCabinetController@exportPDF ยก pcre.backtrack_limit ตามขนาด HTML
 *
 * หน้า: /companies/products/locations → ปุ่ม Export (.pl-btn-report) → Report modal
 * API : POST api-stg/v3/companies/{slug}/location-cabinets/report
 *       body {branch_id, zone: store|warehouse, cabinet_id, export_format: pdf|excel}
 * Selectors/API ยืนยันจาก live DOM 2026-12-10 — docs/location-cabinet-pdf-discovery/
 *
 * ⚠️ ร้านเทส 1469 มีสินค้าบนชั้นไม่ถึง ~1,500 แถว (HTML < 1MB) → ยืนยัน regression + ความครบของข้อมูลได้
 *    แต่ยัง reproduce เงื่อนไขของ bug (HTML > 1MB) ไม่ได้ — ดู annotation "rows" ในผลแต่ละเคส
 *
 * รัน: HEADLESS=true npx playwright test tests/products/location-cabinet-export-pdf.spec.ts --project=chromium
 */
import { test, expect, type Page, type Response } from '@playwright/test';
import * as fs from 'fs';
import { PDFParse } from 'pdf-parse';
import { LoginPage } from '../../pages/LoginPage.js';

const STORE_NAME = process.env.STORE_NAME ?? 'Watcharin TestTest';
const BUG_ROW_THRESHOLD = 1_500; // ~1MB HTML ตามที่ dev ประเมิน — เกินนี้ถึงจะชนเงื่อนไข bug เดิม
const ERROR_TEXT = 'ไม่สามารถสร้างรายงานได้';

test.use({
  // staging ตอบ 403 ถ้า UA มี HeadlessChrome (ดู products-locations-shelf-bulk-add.spec.ts)
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  acceptDownloads: true,
});

interface Cabinet { id: number; branch_id: number; zone: string; cabinet_code: string; product_count: number }
interface ExportOpts { zone: 'store' | 'warehouse'; branchId?: number; cabinetId?: number; format: 'pdf' | 'excel' }
interface ExportResult {
  status: number; contentType: string; body: Buffer; filename: string; ms: number;
  requestBody: any; cabinets: Cabinet[];
}

const modal = (page: Page) => page.locator('.report-modal-box');

async function openReportModal(page: Page) {
  await page.goto('/companies/products/locations', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.locator('.pl-btn-report').click();
  await modal(page).waitFor();
}

/** ตั้งค่า modal → กด Export → คืน response ของ /report + ไฟล์ที่ download + รายการตู้ที่ modal โหลดมา */
async function exportReport(page: Page, o: ExportOpts): Promise<ExportResult> {
  await openReportModal(page);
  const m = modal(page);
  const [branchSel, cabinetSel] = [m.locator('select.report-modal-select').nth(0), m.locator('select.report-modal-select').nth(1)];

  if (o.branchId) await branchSel.selectOption(String(o.branchId));

  const zoneLabel = o.zone === 'store' ? 'หน้าร้าน' : 'คลังสินค้า';
  const [cabRes] = await Promise.all([
    page.waitForResponse(r => r.url().includes('location-cabinets?per_page=all') && r.url().includes(`zone=${o.zone}`)),
    m.locator('.report-modal-zone-btn', { hasText: zoneLabel }).click(),
  ]);
  const cabinets: Cabinet[] = (await cabRes.json()).data;

  if (o.cabinetId) await cabinetSel.selectOption(String(o.cabinetId));
  await m.locator('label.exp-format-card', { hasText: o.format === 'pdf' ? 'PDF' : 'Excel' }).click();

  const exportBtn = m.locator('.report-modal-btn-export');
  await expect(exportBtn).toBeEnabled();

  const t0 = Date.now();
  const [res, download] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/location-cabinets/report') && r.request().method() === 'POST', { timeout: 180_000 }),
    page.waitForEvent('download', { timeout: 180_000 }).catch(() => null), // fail = ไม่มีไฟล์ → assert ด้านล่างจะจับเอง
    exportBtn.click(),
  ]);
  const ms = Date.now() - t0;

  const body = download ? fs.readFileSync((await download.path())!) : await res.body().catch(() => Buffer.alloc(0));
  return {
    status: res.status(),
    contentType: res.headers()['content-type'] ?? '',
    body,
    filename: download?.suggestedFilename() ?? '',
    ms,
    requestBody: JSON.parse(res.request().postData() ?? '{}'),
    cabinets,
  };
}

/** ตู้ที่ควรอยู่ในรายงาน ตาม filter ที่เลือก */
function expectedCabinets(r: ExportResult, o: ExportOpts): Cabinet[] {
  return r.cabinets.filter(c =>
    c.zone === o.zone &&
    (!o.branchId || c.branch_id === o.branchId) &&
    (!o.cabinetId || c.id === o.cabinetId));
}

/**
 * นับแถวสินค้าต่อตู้จากข้อความ PDF: แยก section ตามหัว "รหัสชั้นวางสินค้า : CODE"
 * แล้วนับเลขลำดับที่ขึ้นต้นบรรทัดแบบต่อเนื่อง (n == last+1) — กันบรรทัดต่อของชื่อสินค้าที่ขึ้นต้นด้วยเลขชั้น
 * ponytail: ถ้าบรรทัดต่อบังเอิญขึ้นต้นด้วยเลข last+1 จะนับเกิน 1 → ค่อยเปลี่ยนไปอ่านตาราง PDF ถ้าเจอจริง
 * (pdf text ของ mPDF ตัดสระ/วรรณยุกต์บางตัว เช่น "สินค้า" → "สินคา" จึง match แบบหลวม)
 */
function parseCabinetRows(text: string): Map<string, number> {
  const rows = new Map<string, number>();
  const parts = text.split(/รหัสชั้นวางสินค\S*\s*:\s*/).slice(1);
  for (const part of parts) {
    const code = part.split(/\s+/)[0];
    let last = 0;
    for (const line of part.split('\n')) {
      const n = parseInt(line.match(/^(\d+) \S/)?.[1] ?? '', 10);
      if (n === last + 1) last = n;
    }
    rows.set(code, (rows.get(code) ?? 0) + last);
  }
  return rows;
}

async function assertPdf(r: ExportResult, o: ExportOpts) {
  const info = test.info();
  await info.attach(r.filename || 'report.pdf', { body: r.body, contentType: 'application/pdf' });

  expect(r.status, `API /report ตอบ ${r.status}: ${r.body.toString('utf8', 0, 300)}`).toBe(200);
  expect(r.contentType).toContain('application/pdf');
  expect(r.body.subarray(0, 5).toString()).toBe('%PDF-');
  expect(r.filename).toMatch(/\.pdf$/);
  expect(r.requestBody).toMatchObject({ zone: o.zone, export_format: 'pdf' });

  const parsed = await new PDFParse({ data: r.body }).getText();
  const totalPages = parsed.total;
  const text = parsed.text;

  // เลขหน้า x/y มุมขวาบน ครบทุกหน้าและ y = จำนวนหน้าจริง
  for (let i = 1; i <= totalPages; i++) expect(text, `ไม่พบเลขหน้า ${i}/${totalPages}`).toContain(`${i}/${totalPages}`);

  // หัวรายงานภาษาไทยอ่านได้ (ไม่ใช่กล่อง/ตัวอักษรเพี้ยน)
  expect(text).toContain('รายงาน');
  expect(text).toContain(STORE_NAME); // "ร้าน" ใน PDF ใช้ glyph PUA (U+F70B) แทน ร → ไม่ match ข้อความไทยตรงๆ

  // ข้อมูลครบ: ทุกตู้ที่มีสินค้าต้องอยู่ในรายงาน และจำนวนแถวต่อตู้ = product_count จาก API
  const expected = expectedCabinets(r, o).filter(c => c.product_count > 0);
  const actual = parseCabinetRows(text);
  const totalRows = expected.reduce((s, c) => s + c.product_count, 0);
  info.annotations.push({
    type: 'rows',
    description: `${totalRows} แถว / ${expected.length} ตู้ / ${totalPages} หน้า / ${(r.body.length / 1024).toFixed(0)}KB / ${r.ms}ms` +
      (totalRows >= BUG_ROW_THRESHOLD ? ' — เข้าเงื่อนไข bug (>1MB HTML)' : ` — ต่ำกว่า ~${BUG_ROW_THRESHOLD} แถว ยังไม่ถึงเงื่อนไข bug`),
  });
  for (const c of expected) {
    expect.soft(actual.get(c.cabinet_code), `ตู้ ${c.cabinet_code} (id ${c.id})`).toBe(c.product_count);
  }
}

test.describe.serial('ข้อมูลชั้นวางสินค้า — Export PDF (14ynekyjk0c)', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    const lp = new LoginPage(page);
    await lp.goto();
    await lp.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
    await lp.selectCompany(STORE_NAME);
    await lp.expectLoggedIn();
  });
  test.afterAll(async () => page?.close());
  test.afterEach(async ({}, info) => {
    await expect(page.getByText(ERROR_TEXT)).toHaveCount(0);
    await info.attach('screen', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  });

  test('TC-01 ทุกสาขา + หน้าร้าน + ทุกตู้ → PDF ครบทุกตู้ เลขหน้าถูก', async () => {
    const o: ExportOpts = { zone: 'store', format: 'pdf' };
    await assertPdf(await exportReport(page, o), o);
  });

  test('TC-02 ทุกสาขา + คลังสินค้า + ทุกตู้ → PDF ครบทุกตู้ เลขหน้าถูก', async () => {
    const o: ExportOpts = { zone: 'warehouse', format: 'pdf' };
    await assertPdf(await exportReport(page, o), o);
  });

  test('TC-03 Regression: สาขาเดียว + ตู้เดียว → PDF ออกปกติ', async () => {
    // หา ตู้หน้าร้านที่มีสินค้ามากที่สุด จาก export แบบทุกตู้ก่อน แล้วค่อยเจาะตู้นั้น
    const probe = await exportReport(page, { zone: 'store', format: 'pdf' });
    const cab = probe.cabinets.filter(c => c.zone === 'store' && c.product_count > 0)
      .sort((a, b) => b.product_count - a.product_count)[0];
    expect(cab, 'ไม่มีตู้หน้าร้านที่มีสินค้า').toBeTruthy();

    const o: ExportOpts = { zone: 'store', branchId: cab.branch_id, cabinetId: cab.id, format: 'pdf' };
    const r = await exportReport(page, o);
    expect(r.requestBody).toMatchObject({ branch_id: cab.branch_id, cabinet_id: cab.id });
    await assertPdf(r, o);
  });

  test('TC-04 Regression: Export Excel ยังใช้งานได้', async () => {
    const r = await exportReport(page, { zone: 'store', format: 'excel' });
    await test.info().attach(r.filename || 'report.xlsx', { body: r.body });
    expect(r.status).toBe(200);
    expect(r.filename).toMatch(/\.xlsx$/);
    expect(r.body.subarray(0, 2).toString()).toBe('PK'); // xlsx = zip
    expect(r.requestBody).toMatchObject({ zone: 'store', export_format: 'excel' });
  });
});
