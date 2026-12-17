/**
 * OCR GR — เคสที่เหลือซึ่งไม่ใช้เครดิต (บล็อกการเขียนข้อมูล ยกเว้นเทส API validation ที่ระบุ)
 *   upload modal edge cases, ตัวกรอง/การดำเนินการในรายการ, validation หน้าตรวจสอบ, log/เครดิต, cross-browser
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-misc.spec.ts --project=chromium
 * ไฟล์ทดสอบ: รูปจาก ~/Downloads/12-25 (pages/ocrTestFiles.ts)
 */
import { test, expect, Page, chromium, firefox, webkit } from '@playwright/test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { OcrGrPage, DESKTOP_UA, OCR_API, USER2, STORE_B, STORE_NAME, apiToken, apiGet, apiDocs, padTo, Credits, UploadFile } from '../../pages/OcrGrPage.js';
import { ocrImage, ocrJpg, syntheticPdf } from '../../pages/ocrTestFiles.js';

test.use({ userAgent: DESKTOP_UA });

const JPG = fs.readFileSync(ocrJpg('DKSH', 'IMG_5053.HEIC'));
const jpg = (name: string, buffer: Buffer = JPG): UploadFile => ({ name, mimeType: 'image/jpeg', buffer });
const MB = 1024 * 1024;
const money = (s: string) => Number(s.replace(/[^\d.-]/g, ''));

/** PDF ที่มี /Encrypt (ต้องใช้รหัสผ่านเปิด) และ PDF ที่ถูกตัดครึ่ง — สร้างจาก synthetic PDF ตอนรัน */
function brokenPdfs() {
  const dir = path.join(os.tmpdir(), 'ocr-gr-pdf');
  fs.mkdirSync(dir, { recursive: true });
  const base = fs.readFileSync(syntheticPdf('synthetic_text_with_js_bytes.pdf')).toString('latin1').replace(/\/js/g, 'JS');
  const enc = base.replace('trailer\n<< ', `trailer\n<< /Encrypt << /Filter /Standard /V 1 /R 2 /O <${'ab'.repeat(32)}> /U <${'cd'.repeat(32)}> /P -44 >> /ID [<${'01'.repeat(16)}><${'01'.repeat(16)}>] `);
  const encrypted = path.join(dir, 'password-protected.pdf');
  const truncated = path.join(dir, 'truncated.pdf');
  fs.writeFileSync(encrypted, Buffer.from(enc, 'latin1'));
  fs.writeFileSync(truncated, Buffer.from(base, 'latin1').subarray(0, Math.floor(base.length / 2)));
  return { encrypted, truncated };
}

let writes: string[] = [];
async function blockWrites(page: Page) {
  writes = [];
  await page.route(/api-stg\.arincare\.com/, r => {
    const q = r.request();
    if (['GET', 'OPTIONS', 'HEAD'].includes(q.method())) return r.continue();
    if (q.url().includes('/v2/logs')) return r.fulfill({ status: 200, body: '{}' });
    writes.push(`${q.method()} ${q.url()}`);
    return r.abort();
  });
}

// ───────────────────────── 3.1 Upload modal ─────────────────────────
test.describe('3.1 Upload modal (ไม่กดอัปโหลด)', () => {
  let ocr: OcrGrPage;
  test.beforeEach(async ({ page }) => {
    await blockWrites(page);
    ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
  });
  test.afterEach(() => expect(writes, 'ต้องไม่มี request เขียนข้อมูล').toEqual([]));

  test('TC-UPL-006 dropdown ผู้จำหน่ายร้าน A ไม่มี supplier ที่มีเฉพาะร้าน B', async ({ request }) => {
    test.skip(!USER2.email, 'ต้องมี OCR_USER2_*');
    const t2 = await apiToken(request, USER2);
    const r = await request.get(`${OCR_API.replace(/companies\/[^/]+/, `companies/${STORE_B.slug}`)}/suppliers?limit=100`, { headers: { Authorization: `Bearer ${t2}`, Accept: 'application/json' } });
    const bData = (await r.json()).data;
    const bOnly: string[] = (Array.isArray(bData) ? bData : bData.data).map((s: any) => s.name.trim());
    await ocr.openUploadModal(false);
    const aOpts = (await ocr.supplierSelect.locator('option').allInnerTexts()).map(s => s.trim());
    expect(bOnly.length).toBeGreaterThan(0);
    expect(aOpts.filter(o => bOnly.includes(o))).toEqual([]);
  });

  test('TC-UPL-033 เลือกไฟล์ผิด (.gif) แล้วเลือก JPG ใหม่ใน modal เดิม → error หาย คิดเครดิตเฉพาะ JPG', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([{ name: 'a.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64') }]);
    await expect(ocr.selectedFiles).toContainText('ใช้ 0 เครดิต');
    await expect(ocr.submitBtn).toBeDisabled();
    // เลือกไฟล์ใหม่ = เพิ่มต่อท้ายรายการ (ไม่แทนที่) — ไฟล์ผิดยังอยู่แต่ไม่คิดเครดิต
    await ocr.fileInput.setInputFiles([jpg('good.jpg')]);
    await expect(ocr.fileItem(1)).toContainText('good');
    await expect(ocr.selectedFiles).not.toContainText('กำลังเตรียมไฟล์', { timeout: 30_000 });
    await expect(ocr.fileItem(1)).not.toHaveClass(/ocr-file-item-error/);
    await expect(ocr.selectedFiles).toContainText('ใช้ 1 เครดิต');
    await expect(ocr.submitBtn).toBeEnabled();
  });

  test('TC-UPL-034 เลือก supplier + ไฟล์ แล้วกดยกเลิก → ไม่สร้างเอกสาร เครดิตคงที่ เปิดใหม่ฟอร์มว่าง', async ({ page, request }) => {
    const before = await apiGet<Credits>(request, await apiToken(request), '/credits');
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('cancel.jpg')]);
    await ocr.closeModal();
    await ocr.openUploadModal(false);
    await expect(page.locator('[data-testid^="ocr-selected-file-item-"]')).toHaveCount(0);
    await expect(ocr.supplierSelect).toHaveValue('');
    expect((await apiGet<Credits>(request, await apiToken(request), '/credits')).quota_remaining).toBe(before.quota_remaining);
  });

  test("TC-SEC-008 ชื่อไฟล์ '../../etc/passwd.jpg' และ '<img onerror>.jpg' → แสดงเป็นข้อความ ไม่ execute", async ({ page }) => {
    let dialog = false;
    page.on('dialog', d => { dialog = true; d.dismiss(); });
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('../../etc/passwd.jpg'), jpg('<img src=x onerror=alert(1)>.jpg')]);
    await expect(ocr.fileItem(1)).toContainText('<img src=x onerror=alert(1)>');
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(dialog, 'ไม่มี alert').toBe(false);
  });

  test('TC-UPL-021a / UPL-022a PDF ใส่รหัสผ่าน / ไฟล์เสีย → ปฏิเสธตั้งแต่เลือกไฟล์พร้อมข้อความ', async () => {
    const { encrypted, truncated } = brokenPdfs();
    for (const f of [encrypted, truncated]) {
      await ocr.openUploadModal();
      await ocr.selectFiles(f);
      await expect(ocr.selectedFiles).not.toContainText('กำลังตรวจสอบไฟล์', { timeout: 30_000 });
      const txt = (await ocr.fileItem(0).innerText()).replace(/\s+/g, ' ');
      console.log(path.basename(f), '→', txt, '| submit enabled =', await ocr.submitBtn.isEnabled());
      await expect.soft(ocr.fileItem(0), `${path.basename(f)} ต้องขึ้น error`).toHaveClass(/ocr-file-item-error/);
      await expect.soft(ocr.submitBtn, path.basename(f)).toBeDisabled();
      await ocr.closeModal();
    }
  });
});

// ───────────────────────── 3.1 Upload API validation (อาจใช้เครดิตถ้า server รับ) ─────────────────────────
test.describe('3.1 Upload API ข้าม validation ฝั่ง client', () => {
  test('TC-UPL-020 / UPL-021b / UPL-022b ส่งไฟล์ 25MB / PDF รหัสผ่าน / PDF เสีย ตรงไป API → ปฏิเสธ (หรือ Failed + คืนเครดิต สำหรับ PDF)', async ({ request }) => {
    test.setTimeout(300_000);
    const token = await apiToken(request);
    const sup = await apiGet<any>(request, token, '/suppliers?limit=1');
    const supplierId = String((Array.isArray(sup) ? sup : sup.data)[0].id);
    const { encrypted, truncated } = brokenPdfs();
    const cases: [string, UploadFile, boolean][] = [
      ['UPL-020 JPG 25MB', jpg('big25.jpg', padTo(JPG, 25 * MB)), false],
      ['UPL-021 PDF รหัสผ่าน', { name: 'locked.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync(encrypted) }, true],
      ['UPL-022 PDF เสีย', { name: 'broken.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync(truncated) }, true],
    ];
    for (const [name, file, failedOk] of cases) {
      const before = await apiGet<Credits>(request, token, '/credits');
      const r = await request.post(`${OCR_API}/upload`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        multipart: { 'files[]': file, supplier_id: supplierId, upload_source: 'WEB' },
      });
      const body = await r.json().catch(() => ({}));
      console.log(`${name} → ${r.status()} ${body.message ?? ''}`);
      if (r.status() < 400 && failedOk) {
        // ยอมรับได้ถ้าเข้า Failed พร้อมเหตุผลและคืนเครดิต (ต้องไม่ค้าง Processing)
        const id = body.data.id;
        await expect.poll(async () => (await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: 180_000, intervals: [5_000] }).toBe('FAILED');
        const d = await apiGet<any>(request, token, `/documents/${id}`);
        console.log(`   → FAILED: ${d.error_message}`);
        expect.soft(d.error_message, `${name} ต้องมีเหตุผล`).toBeTruthy();
        expect.soft((await apiGet<Credits>(request, token, '/credits')).quota_remaining, `${name} คืนเครดิต`).toBe(before.quota_remaining);
      } else {
        expect.soft(r.status(), `${name} ต้องถูกปฏิเสธ`).toBeGreaterThanOrEqual(400);
        expect.soft(r.status(), `${name} ไม่ใช่ 5xx`).toBeLessThan(500);
        expect.soft((await apiGet<Credits>(request, token, '/credits')).quota_remaining, `${name} ไม่หักเครดิต`).toBe(before.quota_remaining);
      }
    }
  });
});

// ───────────────────────── 3.4 Document list ─────────────────────────
test.describe('3.4 Document list', () => {
  let ocr: OcrGrPage;
  test.beforeEach(async ({ page }) => {
    await blockWrites(page);
    ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
  });
  test.afterEach(() => expect(writes, 'ต้องไม่มี request เขียนข้อมูล').toEqual([]));

  test('TC-LST-007 กรองผู้จำหน่าย → ส่ง supplier_id แสดงเฉพาะเอกสารของผู้จำหน่ายนั้น', async ({ page, request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    const withSup = docs.filter(d => d.supplier_id);
    const target = withSup.find(d => withSup.some(o => o.supplier_id !== d.supplier_id)) ?? withSup[0];
    test.skip(!target, 'ไม่มีเอกสารที่มีผู้จำหน่าย');
    const expected = docs.filter(d => d.supplier_id === target.supplier_id).map(d => d.document_code).sort();
    const [req] = await Promise.all([
      page.waitForRequest(r => r.url().includes('/ocr-gr/documents?') && r.url().includes(`supplier_id=${target.supplier_id}`)),
      (async () => { await ocr.supplierFilter.selectOption(String(target.supplier_id)); await ocr.searchBtn.click(); })(),
    ]);
    expect(req).toBeTruthy();
    await ocr.waitTableLoaded();
    const codes = (await page.locator('[data-testid="ocr-doc-code"]').allInnerTexts()).map(c => c.trim());
    // หน้ารายการแบ่งหน้า — เอกสารเยอะกว่าหนึ่งหน้า: ทุกแถวที่เห็นต้องเป็นของผู้จำหน่ายนั้น
    expect(codes.length).toBeGreaterThan(0);
    expect(codes.filter(c => !expected.includes(c)), 'แถวที่ไม่ใช่ผู้จำหน่ายที่กรอง').toEqual([]);
    if (expected.length <= codes.length) expect(codes.sort()).toEqual(expected);
  });

  test('TC-LST-009 กรองช่วงวันที่ → รวมวันเริ่มและวันสิ้นสุด (inclusive)', async ({ page, request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    const day = docs.map(d => d.created_at.slice(0, 10)).sort()[0];
    const expected = docs.filter(d => d.created_at.startsWith(day)).map(d => d.document_code).sort();
    await ocr.search({ from: day, to: day });
    expect((await page.locator('[data-testid="ocr-doc-code"]').allInnerTexts()).map(c => c.trim()).sort(), `วันที่ ${day} วันเดียว`).toEqual(expected);
    await ocr.resetBtn.click();
    await ocr.waitTableLoaded();
    const last = docs.map(d => d.created_at.slice(0, 10)).sort().at(-1)!;
    await ocr.search({ from: day, to: last });
    await expect(page.locator('[data-testid="ocr-doc-code"]')).toHaveCount(Math.min(docs.length, 10));
  });

  test('TC-LST-013 เอกสารรอตรวจสอบ → ปุ่ม "ตรวจสอบ" เปิดหน้าตรวจสอบ (split view)', async ({ page, request }) => {
    const d = (await apiDocs(request, await apiToken(request))).find(x => x.status === 'READY');
    test.skip(!d, 'ไม่มีเอกสาร READY');
    const btn = page.getByTestId(`ocr-document-row-${d!.id}`).getByTestId('btn-verify-doc');
    await expect(btn).toHaveText('ตรวจสอบ');
    await btn.click();
    await expect(page).toHaveURL(new RegExp(`/ocr/${d!.id}$`));
    await expect(page.getByTestId('ocr-document-viewer')).toBeVisible();
    await expect(page.getByTestId('ocr-form-panel')).toBeVisible();
  });

  test('TC-LST-014 เอกสารเสร็จสมบูรณ์ → GR Code ลิงก์ไปใบรับ; "ตรวจสอบแล้ว" เปิดแบบอ่านอย่างเดียว ไม่มีปุ่มบันทึก/ยืนยัน', async ({ page, request }) => {
    const d = (await apiDocs(request, await apiToken(request))).find(x => x.status === 'COMPLETED');
    test.skip(!d, 'ไม่มีเอกสาร COMPLETED');
    await ocr.search({ status: ['completed'] }); // เอกสารใหม่ดันใบ COMPLETED ไปหน้าถัดไป
    const row = page.getByTestId(`ocr-document-row-${d!.id}`);
    await expect(row.getByTestId('ocr-doc-gr-code')).toHaveText(String(d!.gr_reference_code));
    await expect(row.getByTestId('ocr-doc-gr-code')).toHaveAttribute('href', `/companies/goods-receipts/${d!.goods_receipt_id}`);
    await row.getByTestId('btn-verify-doc').click();
    await expect(page.getByTestId('ocr-verif-status-badge')).toContainText('เสร็จสมบูรณ์');
    await expect(page.getByTestId('btn-confirm-gr')).toHaveCount(0);
    await expect(page.getByTestId('btn-save-draft')).toHaveCount(0);
    await expect(page.getByTestId('btn-add-item')).toHaveCount(0);
    for (const id of ['input-item-qty', 'input-item-price', 'input-item-lot', 'input-item-exp', 'textarea-notes-receipt']) await expect(page.getByTestId(id).first(), id).toBeDisabled();
    await expect(page.getByTestId('btn-topbar-view-gr')).toBeVisible();
  });

  test('TC-LST-017 เอกสารล้มเหลว → แสดงเหตุผลภาษาไทย ไม่มีปุ่มตรวจสอบ; ปุ่มลบมี confirm (ยกเลิกแล้วไม่ลบ)', async ({ page, request }) => {
    const d = (await apiDocs(request, await apiToken(request))).find(x => x.status === 'FAILED');
    test.skip(!d, 'ไม่มีเอกสาร FAILED');
    const row = page.getByTestId(`ocr-document-row-${d!.id}`);
    await expect(row.getByTestId('ocr-doc-error')).toHaveText(String(d!.error_message));
    expect(d!.error_message).toMatch(/[ก-๙]/);
    await expect(row.getByTestId('btn-verify-doc')).toHaveCount(0);
    let msg = '';
    page.once('dialog', dlg => { msg = dlg.message(); dlg.dismiss(); });
    await row.getByTestId('btn-delete-doc').click();
    await expect.poll(() => msg).toContain('ลบ');
    await expect(row).toBeVisible();
  });

  test('TC-LST-002 / LST-003 แบ่งหน้า: หน้าละ 10 → หน้า 1 = 10, หน้าสุดท้าย = ที่เหลือ; ไม่มีรายการซ้ำข้ามหน้า; เปลี่ยนจำนวนต่อหน้าได้', async ({ page, request }) => {
    const total = (await apiDocs(request, await apiToken(request))).length;
    test.skip(total <= 10, `มีเอกสาร ${total} รายการ — ต้องมากกว่า 10`);
    const codes = () => page.locator('[data-testid="ocr-doc-code"]').allInnerTexts().then(a => a.map(c => c.trim()));
    await expect(page.getByTestId('ocr-pagination-info')).toHaveText(`แสดง 1 ถึง 10 จากทั้งหมด ${total} รายการ`);
    const pages = Math.ceil(total / 10);
    await expect(page.locator('[data-testid^="btn-pagination-page-"]')).toHaveCount(pages);
    const p1 = await codes();
    expect(p1).toHaveLength(10);
    await page.getByTestId('btn-pagination-next').click();
    await ocr.waitTableLoaded();
    await expect(page.getByTestId('btn-pagination-page-2')).toHaveClass(/active/);
    const p2 = await codes();
    expect(p2).toHaveLength(Math.min(10, total - 10));
    expect(p1.filter(c => p2.includes(c)), 'ไม่มีรายการซ้ำข้ามหน้า').toEqual([]);
    await page.getByTestId('btn-pagination-page-1').click();
    await ocr.waitTableLoaded();
    expect(await codes()).toEqual(p1);
    await page.getByTestId('select-pagination-per-page').selectOption({ label: '20 รายการ' });
    await ocr.waitTableLoaded();
    expect(await codes()).toHaveLength(Math.min(20, total));
    await expect(page.locator('[data-testid^="btn-pagination-page-"]')).toHaveCount(Math.ceil(total / 20));
  });

  test('TC-LST-020 ร้าน B ไม่เห็นเอกสารของร้าน A (รายการ/ค้นหา)', async ({ browser, request }) => {
    test.skip(!USER2.email, 'ต้องมี OCR_USER2_*');
    const aCodes = (await apiDocs(request, await apiToken(request))).map(d => d.document_code);
    const ctx = await browser.newContext({ userAgent: DESKTOP_UA, baseURL: 'https://app-stg.arincare.com' });
    const p = await ctx.newPage();
    const b = new OcrGrPage(p);
    await b.login(USER2, STORE_B.name);
    await b.gotoList();
    const bCodes = (await p.locator('[data-testid="ocr-doc-code"]').allInnerTexts()).map(c => c.trim());
    await b.search({ keyword: aCodes[0] });
    const searched = (await p.locator('[data-testid="ocr-doc-code"]').allInnerTexts()).map(c => c.trim());
    // ทั้งสองร้านใช้รูปแบบ DOC-YYYYMMDD-NNN ต่อร้าน — เลขอาจซ้ำกันได้ จึงเทียบด้วย id ผ่าน API ด้วย
    const t2 = await apiToken(request, USER2);
    const bIds = (await (await request.get(`${OCR_API.replace(/companies\/[^/]+/, `companies/${STORE_B.slug}`)}/documents`, { headers: { Authorization: `Bearer ${t2}`, Accept: 'application/json' } })).json()).data;
    const aIds = (await apiDocs(request, await apiToken(request))).map(d => d.id);
    expect((Array.isArray(bIds) ? bIds : bIds.data).filter((d: any) => aIds.includes(d.id)), 'id ร้าน A ไม่อยู่ในร้าน B').toEqual([]);
    console.log(`B: ${bCodes.length} เอกสาร, ค้น ${aCodes[0]} ได้ ${searched.length}`);
    await ctx.close();
  });
});

// ───────────────────────── หน้าตรวจสอบ (เอกสาร READY ใบแรก, ไม่บันทึก) ─────────────────────────
test.describe('3.6–3.8 Verify validation (ไม่บันทึก)', () => {
  let page: Page;
  const t = (id: string) => page.getByTestId(id);
  const set = async (id: string, v: string) => { await t(id).fill(v); await t(id).blur(); };
  const toast = () => page.locator('.toast, .alert').filter({ hasText: 'กรุณาตรวจสอบข้อมูลที่ยังไม่ครบถ้วน' });

  test.beforeEach(async ({ page: p, request }) => {
    page = p;
    const ids = (await apiDocs(request, await apiToken(request))).filter(d => d.status === 'READY').map(d => d.id).sort((a, b) => a - b);
    test.skip(!ids.length, 'ไม่มีเอกสาร READY');
    await blockWrites(page);
    await new OcrGrPage(page).login();
    await page.goto(`/companies/goods-receipts/ocr/${ids[0]}`, { waitUntil: 'networkidle' }).catch(() => {});
    await expect(t('ocr-verification-view')).toBeVisible();
  });
  test.afterEach(() => expect(writes, 'ต้องไม่มี request เขียนข้อมูล').toEqual([]));

  test('TC-GRC-008 รายการไม่มีหน่วย → กดยืนยันไม่สร้าง GR แจ้ง field ที่ขาดของแถวนั้น', async () => {
    await t('select-item-unit').selectOption('');
    await t('btn-confirm-gr').click();
    await expect(toast()).toBeVisible();
    await expect(toast()).toContainText(/แถวที่ 1.*หน่วย|หน่วย.*แถวที่ 1/);
  });

  test('TC-GRC-009 MFG > EXP → กดยืนยันไม่สร้าง GR แจ้ง error วันที่', async () => {
    await set('input-item-mfg', '2031-01-01');
    await set('input-item-exp', '2030-03-14');
    await t('btn-confirm-gr').click();
    await expect(toast()).toBeVisible();
    await expect(toast(), 'ต้องระบุว่าวันที่ผลิต/หมดอายุผิด').toContainText(/วันที่ผลิต|วันหมดอายุ|MFG|EXP/);
  });

  test('TC-ITM-029 MFG = EXP → ระบบเตือน (หรือรับได้ตามกติกา) — บันทึกพฤติกรรม', async () => {
    await set('input-item-exp', '2030-03-14');
    await set('input-item-mfg', '2030-03-14');
    const cls = await t('input-item-mfg').getAttribute('class');
    const row = (await t('ocr-item-row-0').innerText()).replace(/\s+/g, ' ');
    console.log('MFG = EXP → class:', cls, '| row:', row.slice(-80));
    test.info().annotations.push({ type: 'behavior', description: /error|warn/.test(cls ?? '') ? 'เตือน' : 'รับได้ ไม่เตือน' });
  });

  test('TC-ITM-030 MFG เป็นวันในอนาคต → เตือนว่าผิดปกติ', async () => {
    const d = new Date(); d.setMonth(d.getMonth() + 3);
    await set('input-item-mfg', d.toISOString().slice(0, 10));
    await expect(t('input-item-mfg')).toHaveClass(/error|warn/);
  });

  test('TC-REC-007 การปัดเศษ: 333.33 แยก VAT 7% → VAT 23.33 สุทธิ 356.66', async () => {
    await set('input-item-qty', '1');
    await set('input-item-price', '333.33');
    await t('btn-vat-mode-exclude').click();
    expect(money(await t('ocr-summary-subtotal-calc').innerText())).toBe(333.33);
    expect(money(await t('ocr-summary-vat-calc').innerText())).toBe(23.33);
    expect(money(await t('ocr-summary-grandtotal-calc').innerText())).toBe(356.66);
  });

  test('TC-REC-014 ยอดคำนวณต่างจากเอกสาร 0.01 บาท → เตือน (หรือ tolerance) — บันทึกพฤติกรรม', async () => {
    const ocrNet = money(await t('ocr-summary-grandtotal-ocr').innerText());
    // เพิ่มราคาทีละ 0.01 จนยอดสุทธิต่างจากเอกสารเล็กที่สุด (≥ 0.01)
    const qty = Number(await t('input-item-qty').inputValue());
    const price = Number(await t('input-item-price').inputValue());
    await set('input-item-qty', '1');
    await set('input-item-price', String(Math.round((ocrNet / 1.07) * 100) / 100 + 0.01));
    const diff = Math.round((money(await t('ocr-summary-grandtotal-calc').innerText()) - ocrNet) * 100) / 100;
    const warned = (await t('ocr-step-summary').innerText()).includes('ยอดไม่ตรงกับเอกสาร');
    console.log(`ผลต่าง ${diff} บาท → ${warned ? 'เตือน' : 'ไม่เตือน (tolerance)'} (เดิม qty ${qty} × ${price})`);
    expect(Math.abs(diff)).toBeGreaterThan(0);
    expect(Math.abs(diff)).toBeLessThanOrEqual(0.02);
    test.info().annotations.push({ type: 'behavior', description: `ผลต่าง ${diff} → ${warned ? 'เตือน' : 'ไม่เตือน'}` });
  });

  test('TC-REC-018 ช่อง "ยอดสุทธิที่จะบันทึก" แก้ไขได้หรือไม่', async () => {
    const editable = await t('ocr-step-summary').locator('input:not([data-testid="input-summary-discount-value"]):not([data-testid="input-summary-vat-rate"])').count();
    test.skip(editable === 0, 'ไม่มีช่องแก้ยอดสุทธิที่จะบันทึกบนหน้าจอ (REC-016–019) — รอ PO ยืนยันว่าฟีเจอร์ถูกตัดออกหรือยังไม่ทำ');
  });
});

// ───────────────────────── 3.2 เครดิต / 3.9 log ─────────────────────────
test.describe('3.2 Credit / 3.9 Log (API)', () => {
  test('TC-LOG-006 เอกสารล้มเหลว → log มี อัปโหลด, ประมวลผลล้มเหลว (เหตุผล), คืนเครดิต', async ({ request }) => {
    const token = await apiToken(request);
    const d = (await apiDocs(request, token)).find(x => x.status === 'FAILED');
    test.skip(!d, 'ไม่มีเอกสาร FAILED');
    const h = (await apiGet<any>(request, token, `/documents/${d!.id}`)).histories as any[];
    expect(h.map(x => x.action)).toEqual(expect.arrayContaining(['UPLOAD', 'OCR_FAILED', 'CREDIT_REFUND']));
    const failedAt = h.find(x => x.action === 'OCR_FAILED').created_at;
    const refundAt = h.find(x => x.action === 'CREDIT_REFUND').created_at;
    expect(refundAt >= failedAt, 'คืนเครดิตหลัง/พร้อม Failed').toBe(true);
    expect(d!.error_message, 'เหตุผลภาษาไทย').toMatch(/[ก-๙]/);
    expect(d!.credit_used, 'credit_used หลังคืน').toBe(0);
  });

  test('TC-CRD-012 บันทึกร่าง / สร้าง GR ไม่หักเครดิตเพิ่ม (หักครั้งเดียวตอนอัปโหลด)', async ({ request }) => {
    const token = await apiToken(request);
    const docs = await apiDocs(request, token);
    const c = await apiGet<Credits & { quota_used: number }>(request, token, '/credits');
    const charged = docs.filter(d => d.credit_charged).reduce((s, d) => s + Number(d.credit_used), 0);
    expect(c.quota_used, `ใช้ไป ${c.quota_used} = Σ credit_used ของเอกสารที่ถูกหัก (${charged}) แม้มีบันทึกร่าง/สร้าง GR`).toBe(charged);
    const gr = docs.find(d => d.status === 'COMPLETED');
    if (gr) {
      const h = (await apiGet<any>(request, token, `/documents/${gr.id}`)).histories as any[];
      expect(h.filter(x => /CREDIT/.test(x.action)), 'ไม่มีเหตุการณ์เครดิตหลังอัปโหลด').toEqual([]);
      expect(gr.credit_used).toBe(1);
    }
  });
});

// ───────────────────────── 4.6 Cross-browser ─────────────────────────
test.describe('4.6 Compatibility', () => {
  for (const [name, bt] of [['firefox', firefox], ['webkit', webkit], ['chromium', chromium]] as const) {
    test(`TC-USB-003 ${name}: smoke — รายการ, modal อัปโหลด HEIC, หน้าตรวจสอบ ซูม/หมุน`, async ({ request }) => {
      const b = await bt.launch();
      const ctx = await b.newContext({ baseURL: 'https://app-stg.arincare.com', locale: 'th-TH', timezoneId: 'Asia/Bangkok', viewport: { width: 1440, height: 900 },
        ...(name === 'chromium' ? { userAgent: DESKTOP_UA } : {}) });
      const page = await ctx.newPage();
      await blockWrites(page);
      try {
        const ocr = new OcrGrPage(page);
        await ocr.login(undefined, STORE_NAME);
        await ocr.gotoList();
        await expect(ocr.rows.first()).toBeVisible();
        await ocr.openUploadModal();
        await ocr.selectFiles(ocrImage('DKSH', 'IMG_5053.HEIC'));
        await expect(ocr.fileErrors).toHaveCount(0);
        await expect(ocr.submitBtn).toBeEnabled();
        await ocr.closeModal();
        const ready = (await apiDocs(request, await apiToken(request))).find(d => d.status === 'READY');
        if (ready) {
          await ocr.gotoDoc(ready.id);
          await expect(page.getByTestId('ocr-scanned-img')).toBeVisible();
          await page.getByTestId('btn-zoom-in').click();
          await expect(page.getByTestId('ocr-zoom-label')).toHaveText('120%');
          await page.getByTestId('btn-rotate-doc').click();
          await page.getByTestId('btn-reset-zoom').click();
          await expect(page.getByTestId('ocr-zoom-label')).toHaveText('100%');
        }
        expect(writes).toEqual([]);
      } finally {
        await b.close();
      }
    });
  }
});
