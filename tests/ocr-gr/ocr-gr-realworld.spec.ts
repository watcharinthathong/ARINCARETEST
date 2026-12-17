/**
 * OCR GR — พฤติกรรมผู้ใช้จริงที่ SRS ไม่ได้เขียนไว้ (TC-RWU-*)
 *
 * A. หน้าตรวจสอบ (บล็อกทุก request ที่เขียนข้อมูล → ไม่เสียเครดิต ไม่สร้าง GR)
 * B. อัปโหลดเอกสารผิดประเภท / สภาพเอกสารจริง (≤ 10 เครดิต) — OCR_RWU_UPLOAD=1
 * C. มือถือ + รีเฟรชระหว่างประมวลผล (1 เครดิต) — OCR_RWU_UPLOAD=1
 *
 * รัน: [OCR_RWU_UPLOAD=1] npx playwright test tests/ocr-gr/ocr-gr-realworld.spec.ts --project=chromium
 * ภาพหลักฐาน: results/ocr-gr/realworld/<TC>.png (git-ignored)
 */
import { test, expect, devices, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { OcrGrPage, DESKTOP_UA, OCR_API, API_BASE, USER2, STORE_B, apiToken, apiGet, apiDocs, Credits, OcrDoc } from '../../pages/OcrGrPage.js';
import { ocrImage, ocrJpg } from '../../pages/ocrTestFiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/golden.json'), 'utf8'));
const SHOTS = path.join(__dirname, '../../results/ocr-gr/realworld');
const OCR_TIMEOUT = Number(process.env.OCR_TIMEOUT_SEC ?? 180) * 1000;
const SUP_ID = { DKSH: 14578, PTN: 14579, WTH: 14581 } as const;
const money = (s: string) => Number(s.replace(/[^\d.-]/g, ''));
const auth = (t: string) => ({ Authorization: `Bearer ${t}`, Accept: 'application/json' });

fs.mkdirSync(SHOTS, { recursive: true });
const shot = (page: Page, id: string) => page.screenshot({ path: path.join(SHOTS, `${id}.png`), fullPage: true }).catch(() => {});

/** บล็อก POST/PUT/DELETE ไป API — คืนรายการ request ที่ถูกบล็อก */
async function blockWrites(page: Page) {
  const writes: string[] = [];
  await page.route(/api-stg\.arincare\.com/, r => {
    const req = r.request();
    if (['GET', 'OPTIONS', 'HEAD'].includes(req.method())) return r.continue();
    if (req.url().includes('/v2/logs')) return r.fulfill({ status: 200, body: '{}' });
    writes.push(`${req.method()} ${req.url()}`);
    return r.abort();
  });
  return writes;
}

async function latestReady(request: APIRequestContext, token: string, docNo: string) {
  const ids = (await apiDocs(request, token)).filter(d => d.status === 'READY' && d.doc_no_ocr === docNo && !d.draft_saved_at).map(d => d.id);
  return Math.max(0, ...ids);
}

// ───────────────────────── A. หน้าตรวจสอบ (read-only) ─────────────────────────
test.describe('A. หน้าตรวจสอบ (ไม่เขียนข้อมูล)', () => {
  test.use({ userAgent: DESKTOP_UA });
  let token = '';
  test.beforeAll(async ({ request }) => { token = await apiToken(request); });

  test('TC-RWU-001 อัปใบเดิมซ้ำ (ใบที่เคยสร้าง GR แล้ว) → เตือนว่ามี GR แล้ว และต้องถามยืนยันก่อนสร้างซ้ำ', async ({ page, request }) => {
    const g = GOLDEN.DKSH;
    const docs = await apiDocs(request, token);
    const done = docs.filter(d => d.status === 'COMPLETED' && d.doc_no_ocr === g.header.docNo);
    console.log(`ใบ ${g.header.docNo} สร้าง GR แล้ว ${done.length} ใบ: ${done.map(d => d.gr_reference_code).join(', ')}`);
    const id = await latestReady(request, token, g.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร DKSH READY');
    const d = await apiGet<OcrDoc>(request, token, `/documents/${id}`);
    console.log('duplicate_invoice', JSON.stringify(d.duplicate_invoice));
    expect(d.duplicate_invoice?.is_duplicate, 'ต้องตรวจพบว่าซ้ำ').toBe(true);
    // ตรวจซ้ำด้วย เลขบิล + ผู้จัดจำหน่าย: ก่อน resolve (supplier ผิด) จะเจอแค่เอกสาร OCR ใบอื่น

    const writes = await blockWrites(page);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    const banner = page.getByTestId('ocr-duplicate-invoice-warning');
    await expect(banner).toBeVisible();
    console.log('banner:', (await banner.innerText()).replace(/\s+/g, ' '));
    // resolve ผู้จัดจำหน่าย + จับคู่สินค้า (ในหน้าเท่านั้น — request บันทึกถูกบล็อก)
    await page.getByTestId('btn-use-ocr-supplier').click();
    await expect(page.getByTestId('ocr-supplier-mismatch-badge')).toHaveCount(0, { timeout: 15_000 });
    if (done.length) await expect(banner, 'resolve เป็น DKSH แล้ว → ต้องบอกว่าเคยรับเป็น GR แล้ว').toContainText(/GR\d+/, { timeout: 15_000 });
    console.log('banner หลัง resolve:', (await banner.innerText()).replace(/\s+/g, ' '));
    if (await page.getByTestId('btn-map-item').count()) {
      await page.getByTestId('btn-map-item').first().click();
      await page.getByTestId('input-mapping-search').fill('คาลาไมน์');
      await page.locator('[data-testid^="ocr-mapping-product-card-"]').first().getByTestId('btn-select-product-match').click();
      await expect(page.getByTestId('ocr-mapping-title')).toBeHidden();
    }
    const unit = page.getByTestId('select-item-unit').first();
    if (!(await unit.inputValue())) await unit.selectOption({ index: 1 });
    await expect(page.getByTestId('btn-confirm-gr')).toBeEnabled();
    await page.getByTestId('btn-confirm-gr').click();
    const proceed = page.getByTestId('btn-proceed-confirm-gr');
    await expect(proceed, 'ต้องมีหน้าต่างยืนยันก่อนสร้าง GR').toBeVisible({ timeout: 8000 });
    const modal = proceed.locator('xpath=ancestor::*[.//*[contains(text(),"ยืนยันสร้างใบรับสินค้า")]][2]');
    const text = (await modal.innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log('confirm modal:', text);
    await shot(page, 'TC-RWU-001');
    expect.soft(text, 'หน้าต่างยืนยันต้องย้ำว่าใบนี้ซ้ำ').toMatch(/ซ้ำ|เคย|GR\d+/);
    expect(writes, 'ไม่มีการเขียนข้อมูล').toEqual([]);
  });

  test('TC-RWU-002 GR ที่สร้างจาก OCR แล้ว → ยกเลิกได้หรือไม่ / เอกสาร OCR เปลี่ยนตามไหม', async ({ page, request }) => {
    const done = (await apiDocs(request, token)).filter(d => d.status === 'COMPLETED').sort((a, b) => a.id - b.id)[0];
    test.skip(!done, 'ไม่มีเอกสาร COMPLETED');
    const writes = await blockWrites(page);
    await new OcrGrPage(page).login();
    await page.goto(`/companies/goods-receipts/${done.goods_receipt_id}`, { waitUntil: 'networkidle' }).catch(() => {});
    const status = page.locator('button.dropdown-toggle').filter({ hasText: 'เสร็จสมบูรณ์' });
    await expect(status).toBeVisible();
    const canCancel = await status.isEnabled();
    const canEdit = await page.getByText('แก้ไขใบรับสินค้า').isVisible();
    console.log(`${done.gr_reference_code}: เปลี่ยนสถานะ/ยกเลิก = ${canCancel ? 'ได้' : 'ไม่ได้ (ปุ่ม disabled)'} | แก้ไขใบรับสินค้า = ${canEdit ? 'มีปุ่ม' : 'ไม่มี'}`);
    await shot(page, 'TC-RWU-002');
    expect(writes.filter(w => !w.includes('/v2/upload/')), 'หน้า GR เดิมยิง /v2/upload/{id}/edit ตอนโหลดเอง (ถูกบล็อก)').toEqual([]);
    expect.soft(canCancel, 'GR ที่เสร็จสมบูรณ์ยกเลิกไม่ได้ → เอกสาร OCR จะไม่ค้างสถานะ').toBe(false);
  });

  test('TC-RWU-003 ได้ของไม่ครบ (แก้จำนวนน้อยกว่าในใบ) → เตือนยอดไม่ตรงเอกสาร และยอดที่จะบันทึกเป็นยอดคำนวณ', async ({ page, request }) => {
    const g = GOLDEN.PTN;
    const id = await latestReady(request, token, g.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร PTN READY');
    const writes = await blockWrites(page);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    const qty = page.getByTestId('input-item-qty').first();
    await expect(qty).toBeVisible();
    const grandBefore = money(await page.getByTestId('ocr-summary-grandtotal-calc').innerText());
    const q0 = Number(await qty.inputValue());
    await qty.fill(String(Math.max(1, q0 - 2)));
    await qty.blur();
    const grandAfter = money(await page.getByTestId('ocr-summary-grandtotal-calc').innerText());
    const summary = (await page.getByTestId('ocr-step-summary').innerText()).replace(/\s+/g, ' ');
    console.log(`จำนวน ${q0} → ${Math.max(1, q0 - 2)} | ยอดคำนวณ ${grandBefore} → ${grandAfter} | ตามเอกสาร ${g.summary.net}`);
    await shot(page, 'TC-RWU-003');
    expect(grandAfter, 'ยอดคำนวณลดลงตามจำนวนที่รับจริง').toBeLessThan(grandBefore);
    expect.soft(summary, 'ต้องเตือนว่ายอดไม่ตรงเอกสาร').toMatch(/ยอดไม่ตรงกับเอกสาร|ไม่ตรง/);
    expect(writes).toEqual([]);
  });

  test('TC-RWU-004 OCR อ่านทศนิยมราคาผิด (×100) → มีจุดเตือนก่อนเข้าต้นทุน', async ({ page, request }) => {
    const g = GOLDEN.PTN;
    const id = await latestReady(request, token, g.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร PTN READY');
    const writes = await blockWrites(page);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    const price = page.getByTestId('input-item-price').first();
    const p0 = Number(await price.inputValue());
    await price.fill(String(p0 * 100));
    await price.blur();
    const row = page.locator('[data-testid^="ocr-item-row-"]').first();
    const rowWarn = await row.locator('[class*=warning], [class*=error], [title*="ราคา"]').count();
    const summary = (await page.getByTestId('ocr-step-summary').innerText()).replace(/\s+/g, ' ');
    const reason = (await page.getByTestId('ocr-action-reason').innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log(`ราคา ${p0} → ${p0 * 100} | เตือนที่แถว = ${rowWarn} | สรุป: ${summary.slice(0, 200)} | action: ${reason}`);
    await shot(page, 'TC-RWU-004');
    expect.soft(summary, 'อย่างน้อยต้องเตือนยอดไม่ตรงเอกสาร').toMatch(/ยอดไม่ตรงกับเอกสาร|ไม่ตรง/);
    expect(writes).toEqual([]);
  });

  test('TC-RWU-006 สลับร้านในอีกแท็บระหว่างตรวจเอกสาร → บันทึกต้องไปร้านเดิม (หรือเตือน)', async ({ browser, request }) => {
    test.skip(!USER2.email, 'ต้องตั้ง OCR_USER2_EMAIL/PASSWORD ใน .env');
    const t2 = await apiToken(request, USER2);
    const id = await latestReady(request, t2, GOLDEN.DKSH.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร DKSH READY');
    const ctx = await browser.newContext({ baseURL: 'https://app-stg.arincare.com', userAgent: DESKTOP_UA, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
    const a = await ctx.newPage();
    const writes = await blockWrites(a);
    await new OcrGrPage(a).login(USER2);
    await new OcrGrPage(a).gotoDoc(id);
    await expect(a.getByTestId('btn-save-draft')).toBeVisible();
    // แท็บ B: เลือกร้าน B
    const b = await ctx.newPage();
    await b.goto('/login', { waitUntil: 'networkidle' }).catch(() => {}); // login แล้ว → เด้งไปหน้าเลือกร้าน
    console.log('แท็บ B หน้าเลือกร้าน', b.url());
    await b.getByText(STORE_B.name, { exact: false }).first().click();
    await b.waitForLoadState('networkidle').catch(() => {});
    await new OcrGrPage(b).gotoList();
    const navB = (await b.locator('nav, header').first().innerText()).replace(/\s+/g, ' ').slice(0, 80);
    console.log('แท็บ B อยู่ที่', b.url(), '|', navB);
    expect(navB, 'แท็บ B ต้องสลับไปร้าน B แล้ว').toContain(STORE_B.name);
    // แท็บ A: แก้หมายเหตุแล้วกดบันทึกร่าง
    await a.bringToFront();
    await a.getByTestId('textarea-notes-internal').fill('RWU-006 switch store');
    await a.getByTestId('btn-save-draft').click();
    await a.waitForTimeout(3000);
    const ui = (await a.locator('.toast:visible, .alert:visible, .modal:visible').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
    console.log('แท็บ A writes:', writes.join(' ; '), '| UI:', ui, '| URL', a.url());
    await shot(a, 'TC-RWU-006');
    const ocrWrite = writes.find(w => w.includes('/ocr-gr/'));
    expect(ocrWrite, 'ต้องมี request บันทึก').toBeTruthy();
    expect(ocrWrite!, 'บันทึกต้องไปร้าน A ที่เปิดเอกสารอยู่').toContain(OCR_API.split('/companies/')[1].split('/')[0]);
    await ctx.close();
  });

  test('TC-RWU-012 เปิดหน้าตรวจค้างจน session หมด แล้วกดบันทึก → แจ้งให้ login ใหม่ ข้อมูลที่แก้ไม่หายเงียบ', async ({ page, request }) => {
    const id = await latestReady(request, token, GOLDEN.DKSH.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร DKSH READY');
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    const note = 'RWU-012 ข้อความที่พิมพ์ก่อน session หมด';
    await page.getByTestId('textarea-notes-internal').fill(note);
    // จำลอง token หมดอายุ: API ตอบ 401 ทุก request
    const hits: string[] = [];
    await page.route(/api-stg\.arincare\.com/, r => {
      if (r.request().url().includes('/v2/logs')) return r.fulfill({ status: 200, body: '{}' });
      hits.push(`${r.request().method()} ${r.request().url()}`);
      return r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Unauthenticated.' }) });
    });
    await page.getByTestId('btn-save-draft').click();
    await page.waitForTimeout(4000);
    const url = page.url();
    // 2026-11-20: แจ้งด้วย modal "เซสชันหมดอายุ (Session Expired)" (ไม่ใช่ .modal/.toast)
    const msg = (await page.locator('.toast:visible, .alert:visible, .modal:visible, .swal2-popup:visible, [role=dialog]:visible').allInnerTexts()).join(' | ')
      .concat(' ', await page.getByText(/เซสชันหมดอายุ|Session Expired/).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    const kept = url.includes(`/ocr/${id}`) ? await page.getByTestId('textarea-notes-internal').inputValue().catch(() => '') : '';
    console.log(`หลัง 401: URL=${url} | ข้อความ=${msg} | ข้อความที่พิมพ์ยังอยู่=${kept === note} | requests=${hits.length}`);
    await shot(page, 'TC-RWU-012');
    expect.soft(/login/.test(url) || /เข้าสู่ระบบ|หมดอายุ|login|session/i.test(msg), 'ต้องบอกผู้ใช้ว่า session หมด').toBe(true);
    expect.soft(kept === note || /login/.test(url), 'ถ้ายังอยู่หน้าเดิม ข้อความที่พิมพ์ต้องไม่หาย').toBe(true);
  });

  test('TC-RWU-019 เพิ่มสินค้านอกเอกสารแต่ยังไม่จับคู่ → ยืนยันไม่ได้ / จับคู่แล้วยอดเกินเอกสาร → เตือนยอดไม่ตรง', async ({ page, request }) => {
    const id = await latestReady(request, token, GOLDEN.DKSH.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร DKSH READY');
    const writes = await blockWrites(page);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    await prepDoc(page);
    const t = (x: string) => page.getByTestId(x);
    await expect(t('btn-confirm-gr'), 'ก่อนเพิ่มแถว: พร้อมยืนยัน').toBeEnabled();
    const grandBefore = money(await t('ocr-summary-grandtotal-calc').innerText());
    const n = await itemRows(page).count();

    await t('btn-add-item').click();
    await expect(itemRows(page)).toHaveCount(n + 1);
    await fillRow(page, n, '1', '10');
    const reason = (await t('ocr-action-reason').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const blocked = !(await t('btn-confirm-gr').isEnabled()) || !/พร้อมสร้างใบรับสินค้าแล้ว/.test(reason);
    console.log(`แถวเพิ่มยังไม่จับคู่: ปุ่มยืนยัน ${blocked ? 'ถูกบล็อก' : 'กดได้'} | reason="${reason}" | row="${(await itemRows(page).nth(n).innerText()).replace(/\s+/g, ' ')}"`);
    await shot(page, 'TC-RWU-019a');
    expect(blocked, 'แถวที่ยังไม่จับคู่สินค้าต้องบล็อกการสร้าง GR').toBe(true);
    expect.soft(reason, 'บอกเหตุผลว่ายังไม่จับคู่').toMatch(/จับคู่/);

    await mapRow(page, n, EXTRA);
    await expect(t('ocr-items-summary')).toContainText('สินค้ากรอกเอง 1');
    const grandAfter = money(await t('ocr-summary-grandtotal-calc').innerText());
    const summary = (await t('ocr-step-summary').innerText()).replace(/\s+/g, ' ');
    console.log(`จับคู่ ${EXTRA.ref} แล้ว: ยอดคำนวณ ${grandBefore} → ${grandAfter} | ปุ่มยืนยัน enabled=${await t('btn-confirm-gr').isEnabled()} | สรุป: ${summary.slice(0, 200)}`);
    await shot(page, 'TC-RWU-019');
    expect(grandAfter, 'ยอดคำนวณเพิ่มตามแถวที่เพิ่ม').toBeGreaterThan(grandBefore);
    expect.soft(summary, 'ยอดเกินเอกสาร → ต้องเตือนยอดไม่ตรง').toMatch(/ยอดไม่ตรงกับเอกสาร|ไม่ตรง/);
    await expect(t('btn-confirm-gr'), 'จับคู่ครบแล้วยืนยันได้ (เตือนแต่ไม่บล็อก)').toBeEnabled();
    expect(writes).toEqual([]);
  });

  test('TC-RWU-020 เอกสารที่สร้าง GR แล้ว → แยกแถวที่ผู้ใช้เพิ่มเองได้ และแถวนั้นแสดงหน่วยตรงกับ GR', async ({ page, request }) => {
    const done = (await apiDocs(request, token)).filter(d => d.status === 'COMPLETED').sort((a, b) => b.id - a.id);
    let doc: any = null;
    for (const d of done.slice(0, 40)) {
      const full = await apiGet<any>(request, token, `/documents/${d.id}`);
      if (full.items.some((i: any) => !i.ai_run_id && !i.name_ocr)) { doc = full; break; }
    }
    test.skip(!doc, 'ไม่มีเอกสาร COMPLETED ที่มีแถวเพิ่มเอง (รัน TC-ITM-024 หรือ RWU-021 ก่อน)');
    const added = doc.items.map((i: any, idx: number) => ({ ...i, idx })).filter((i: any) => !i.ai_run_id && !i.name_ocr);
    const gr = await grLines(request, token, doc.goods_receipt_id);
    console.log(`${doc.document_code} ${doc.gr_reference_code}: แถวเพิ่มเอง ${added.length} แถว`);
    for (const a of added) {
      const g = gr.find((l: any) => l.product?.id === a.product_id && (l.production_code ?? '') === (a.lot_no ?? ''));
      console.log(`  แถว ${a.idx + 1}: เอกสาร unit="${a.unit}" (unit_id ${a.unit_id}) | GR unit="${g?.unit?.name}" (id ${g?.unit?.id})`);
      expect.soft(a.unit, `แถว ${a.idx + 1}: ชื่อหน่วยในเอกสาร OCR ต้องตรงกับ unit_id/หน่วยใน GR`).toBe(g?.unit?.name);
    }
    const writes = await blockWrites(page);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(doc.id);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('ocr-items-summary'), 'สรุปบอกจำนวนแถวที่กรอกเอง').toContainText(`สินค้ากรอกเอง ${added.length}`);
    const acts = (await page.locator('[data-testid^="ocr-activity-item-"]').allInnerTexts()).map(s => s.replace(/\s+/g, ' '));
    console.log('ประวัติ:', acts.join(' | '));
    for (const a of added) {
      const txt = (await itemRows(page).nth(a.idx).innerText()).replace(/\s+/g, ' ');
      console.log(`  UI แถว ${a.idx + 1}: ${txt.slice(0, 160)}`);
      expect.soft(txt, `แถว ${a.idx + 1} สร้าง GR แล้วต้องไม่ขึ้น "ต้องเลือกหน่วย"`).not.toMatch(/ต้องเลือกหน่วย/);
    }
    await shot(page, 'TC-RWU-020');
    expect(writes.filter(w => !w.includes('/v2/upload/'))).toEqual([]);
  });
});

// ───────── helper เพิ่มสินค้านอกเอกสาร (RWU-019/020/021) ─────────
const BRANCH_ID = 1769;
/** สินค้าที่ไม่อยู่ในใบ DKSH (BILAXTEN — หน่วย ขวด, แผง) */
const EXTRA = { keyword: 'BILAXTEN', ref: 'PCO00002', unit: 'ขวด' };
/** สินค้าในใบ DKSH จับคู่กับ PCO11076 ซึ่งมีหน่วยเดียวคือ ขวด — หน่วยที่สินค้าไม่มี (แพค/กล่อง) ฝั่ง server ตอบ 422 */
const DKSH_MATCH = { keyword: 'คาลาไมน์', ref: 'PCO11076', unit: 'ขวด' };
const itemRows = (page: Page) => page.locator('[data-testid^="ocr-item-row-"]');

/** resolve ผู้จัดจำหน่าย + จับคู่ทุกแถวที่ค้าง + เลือกหน่วยที่ว่าง (เฉพาะในหน้า) */
async function prepDoc(page: Page) {
  const t = (x: string) => page.getByTestId(x);
  if (await t('ocr-supplier-mismatch-badge').count()) {
    await t('btn-use-ocr-supplier').click();
    await expect(t('ocr-supplier-mismatch-badge')).toHaveCount(0, { timeout: 15_000 });
  }
  for (let i = 0; i < 20 && await t('btn-map-item').count(); i++) {
    await t('btn-map-item').first().click();
    await pickCard(page, DKSH_MATCH.keyword, DKSH_MATCH.ref);
  }
  for (const u of await t('select-item-unit').all()) await u.selectOption({ label: DKSH_MATCH.unit });
}

async function pickCard(page: Page, keyword: string, ref: string) {
  await page.getByTestId('input-mapping-search').fill(keyword);
  const cards = page.locator('[data-testid^="ocr-mapping-product-card-"]');
  await cards.first().waitFor();
  await cards.filter({ hasText: ref }).or(cards.first()).first().getByTestId('btn-select-product-match').click();
  await expect(page.getByTestId('ocr-mapping-title')).toBeHidden();
}

async function fillRow(page: Page, n: number, qty: string, price: string) {
  for (const [id, v] of [['input-item-qty', qty], ['input-item-price', price]]) {
    const l = page.getByTestId(id).nth(n);
    await l.fill(v); await l.blur();
  }
}

async function mapRow(page: Page, n: number, m: typeof EXTRA) {
  await itemRows(page).nth(n).getByTestId('btn-map-item').click();
  await pickCard(page, m.keyword, m.ref);
  await page.getByTestId('select-item-unit').nth(n).selectOption({ label: m.unit });
}

async function grLines(request: APIRequestContext, token: string, grId: number): Promise<any[]> {
  const r = await request.get(`${API_BASE}/v2/goods-receipts/${grId}?include%5Bgoods_receipts%5D=details&include%5Bgoods_receipt_details%5D=product%2Cunit`, { headers: auth(token) });
  expect(r.status()).toBe(200);
  return (await r.json()).data.relationships.details;
}

async function stockOf(request: APIRequestContext, token: string, ref: string): Promise<number> {
  const r = await request.get(`${API_BASE}/v3/companies/${OCR_API.split('/companies/')[1].split('/')[0]}/inventory?branches=${BRANCH_ID}&keyword=${encodeURIComponent(ref)}&page=1&limit=10`, { headers: auth(token) });
  const row = (await r.json()).branch_inventories.data.find((x: any) => x.product_reference_code === ref);
  return row ? Number(row.remaining_quantity) : 0;
}

// ───────────────────────── B. อัปโหลดเอกสารจริงที่ "แปลก" ─────────────────────────
type Up = { name: string; mimeType: string; buffer: Buffer };

/** แปลงรูป/HTML เป็น webp ด้วย canvas (API รับ webp ได้ดีสุด — JPG ตรงติด BUG-OCR-35) */
async function toWebp(page: Page, src: Buffer, mime: string, fx = '', maxPx = 2000): Promise<Buffer> {
  return Buffer.from(await page.evaluate(async ([b64, mime, fx, maxPx]) => {
    const img = new Image(); img.src = `data:${mime};base64,${b64}`; await img.decode();
    const k = Math.min(1, (maxPx as number) / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const x = c.getContext('2d')!;
    const W = c.width, H = c.height;
    if (fx === 'faded') x.filter = 'grayscale(1) sepia(1) hue-rotate(185deg) saturate(2.5) contrast(0.45) brightness(1.3)';
    if (fx === 'screen') x.filter = 'blur(1.1px) brightness(1.08)';
    x.drawImage(img, 0, 0, W, H);
    x.filter = 'none';
    if (fx === 'stamp') {
      const stamp = (cx: number, cy: number, rot: number, color: string, lines: string[]) => {
        x.save(); x.translate(cx, cy); x.rotate(rot); x.strokeStyle = x.fillStyle = color; x.lineWidth = 8;
        x.strokeRect(-W * 0.22, -H * 0.05, W * 0.44, H * 0.1);
        x.font = `bold ${Math.round(H * 0.028)}px sans-serif`; x.textAlign = 'center';
        lines.forEach((l, i) => x.fillText(l, 0, (i - (lines.length - 1) / 2) * H * 0.035 + H * 0.01));
        x.restore();
      };
      stamp(W * 0.5, H * 0.45, -0.25, 'rgba(200,20,20,0.55)', ['ได้รับสินค้าแล้ว', '18 พ.ย. 2569']);
      stamp(W * 0.62, H * 0.78, 0.15, 'rgba(20,60,200,0.5)', ['ตรวจรับแล้ว', 'ภญ. ทดสอบ']);
      x.strokeStyle = 'rgba(10,30,160,0.8)'; x.lineWidth = 5; x.beginPath();
      for (let i = 0; i <= 40; i++) x.lineTo(W * (0.15 + i * 0.006), H * 0.86 + Math.sin(i / 2.5) * H * 0.012);
      x.stroke();
    }
    if (fx === 'screen') { // ลาย moiré + แถบ subpixel ของจอ
      for (let y = 0; y < H; y += 3) { x.strokeStyle = `rgba(0,0,0,${0.06 + 0.05 * Math.sin(y / 40)})`; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + W * 0.02); x.stroke(); }
      for (let i = 0; i < W; i += 3) { x.fillStyle = ['rgba(255,0,0,0.05)', 'rgba(0,255,0,0.05)', 'rgba(0,0,255,0.05)'][i / 3 % 3 | 0]; x.fillRect(i, 0, 1, H); }
      const gr = x.createRadialGradient(W * 0.3, H * 0.25, 10, W * 0.3, H * 0.25, W * 0.35); gr.addColorStop(0, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, W, H); // แสงสะท้อนจอ
    }
    const blob: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/webp', 0.9));
    return btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), v => String.fromCharCode(v)).join(''));
  }, [src.toString('base64'), mime, fx, maxPx] as const), 'base64');
}

/** เอกสารสังเคราะห์ (ไม่ใช่ข้อมูลจริง) — render HTML แล้วถ่ายภาพ */
async function htmlDoc(page: Page, body: string): Promise<Buffer> {
  await page.setViewportSize({ width: 1240, height: 1754 });
  await page.setContent(`<html><body style="margin:0;background:#fff;font-family:Tahoma,'Thonburi',sans-serif;color:#111">${body}</body></html>`);
  return page.screenshot({ fullPage: true });
}
const css = `<style>.d{padding:60px 70px;font-size:20px}.d h1{font-size:34px;margin:0}table{border-collapse:collapse;width:100%;margin-top:20px}td,th{border:1px solid #333;padding:8px 10px}th{background:#eee}.r{text-align:right}.hand{font-family:'Bradley Hand','Chalkboard SE',cursive;color:#1a3dbf;font-size:30px}</style>`;
const head = (title: string, no: string, extra = '') => `${css}<div class="d"><div style="display:flex;justify-content:space-between"><div><h1>บริษัท ทดสอบเวชภัณฑ์ จำกัด</h1>
  99/9 ถ.ทดสอบ แขวงทดสอบ เขตทดสอบ กรุงเทพฯ 10110<br>เลขประจำตัวผู้เสียภาษี 0105599999991</div>
  <div style="text-align:right"><h1>${title}</h1>เลขที่ ${no}<br>วันที่ 15/11/2569${extra}</div></div>
  <div style="margin-top:16px">ลูกค้า: ร้านยา Watcharin TestTest</div>`;
const rows = (items: [string, string, string, number | string, string, number | string][]) =>
  `<table><tr><th>#</th><th>รหัส</th><th>รายการ</th><th>จำนวน</th><th>หน่วย</th><th>ราคา/หน่วย</th><th>จำนวนเงิน</th></tr>${
    items.map(([c, n, q, p, u, a], i) => `<tr><td>${i + 1}</td><td>${c}</td><td>${n}</td><td class="r">${q}</td><td>${u}</td><td class="r">${p}</td><td class="r">${a}</td></tr>`).join('')}</table>`;
const foot = (sub: string, vat: string, net: string) =>
  `<table style="width:45%;margin-left:55%"><tr><td>รวมเงิน</td><td class="r">${sub}</td></tr><tr><td>VAT 7%</td><td class="r">${vat}</td></tr><tr><td><b>ยอดสุทธิ</b></td><td class="r"><b>${net}</b></td></tr></table></div>`;

const SYNTH: Record<string, string> = {
  'TC-RWU-007': head('ใบลดหนี้ / CREDIT NOTE', 'CN6911-0042', '<br>อ้างอิงใบกำกับ IV6911-0310') + '<div>เหตุผล: รับคืนสินค้าชำรุด</div>' +
    rows([['P-1001', 'พาราเซตามอล 500 มก. 10x10', '-2', '120.00', 'กล่อง', '-240.00'], ['P-2040', 'แอมม็อกซีซิลลิน 500 มก.', '-1', '350.00', 'กล่อง', '-350.00']]) +
    foot('-590.00', '-41.30', '-631.30'),
  'TC-RWU-008': head('ใบวางบิล / BILLING NOTE', 'BL6911-0007') +
    rows([['IV6911-0101', 'ใบกำกับภาษี 01/11/2569', '1', '4,280.00', 'ใบ', '4,280.00'], ['IV6911-0150', 'ใบกำกับภาษี 05/11/2569', '1', '12,840.00', 'ใบ', '12,840.00'],
      ['IV6911-0222', 'ใบกำกับภาษี 09/11/2569', '1', '2,140.00', 'ใบ', '2,140.00'], ['IV6911-0310', 'ใบกำกับภาษี 12/11/2569', '1', '6,420.00', 'ใบ', '6,420.00']]) +
    foot('25,680.00', '(รวมแล้ว)', '25,680.00') + '<div class="d">กำหนดชำระ 15/12/2569</div>',
  'TC-RWU-009': head('ใบเสนอราคา / QUOTATION', 'QT6911-0088', '<br>ยืนราคา 30 วัน') +
    rows([['P-1001', 'พาราเซตามอล 500 มก. 10x10', '20', '118.00', 'กล่อง', '2,360.00'], ['P-3300', 'ยาแก้ไอ น้ำดำ 60 มล.', '24', '32.00', 'ขวด', '768.00']]) +
    foot('3,128.00', '218.96', '3,346.96'),
  'TC-RWU-011': head('ใบส่งของ / ใบกำกับภาษี', 'IV6911-0415') +
    rows([['P-1001', 'พาราเซตามอล 500 มก. 10x10', '<s>10</s> <span class="hand">8</span>', '120.00', 'กล่อง', '<s>1,200.00</s> <span class="hand">960</span>'],
      ['P-3300', 'ยาแก้ไอ น้ำดำ 60 มล.', '12', '32.00', 'ขวด', '384.00']]) +
    foot('<s>1,584.00</s> <span class="hand">1,344</span>', '<s>110.88</s> <span class="hand">94.08</span>', '<s>1,694.88</s> <span class="hand">1,438.08</span>') +
    '<div class="d hand">ขาดส่ง 2 กล่อง — ส่งตามทีหลัง</div>',
};

async function upload(request: APIRequestContext, token: string, file: Up, supplierId: number) {
  const before = await apiGet<Credits>(request, token, '/credits');
  const r = await request.post(`${OCR_API}/upload`, { headers: auth(token), multipart: { 'files[]': file, supplier_id: String(supplierId), upload_source: 'WEB' } });
  const body = await r.json().catch(() => ({}));
  expect(r.status(), `อัปโหลด ${file.name} → ${JSON.stringify(body).slice(0, 200)}`).toBeLessThan(300);
  const id = (Array.isArray(body.data) ? body.data[0] : body.data).id;
  let d: any;
  await expect.poll(async () => (d = await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: OCR_TIMEOUT, intervals: [4_000] }).toMatch(/READY|FAILED/);
  const after = await apiGet<Credits>(request, token, '/credits');
  const items = (d.items ?? []).map((i: any) => `${i.name_ocr}×${i.quantity_ocr}@${i.price_ocr}`).join('; ');
  console.log(`  ${file.name} → ${d.document_code} ${d.status} ${d.error_message ?? ''} | doc_no=${d.doc_no_ocr} net=${d.total_amount_ocr} vat=${d.tax_amount_ocr} | ${d.items?.length ?? 0} รายการ: ${items.slice(0, 400)} | dup=${d.duplicate_invoice?.source ?? '-'} | เครดิต ${before.quota_remaining}→${after.quota_remaining}`);
  return { d, charged: before.quota_remaining - after.quota_remaining };
}
async function docShot(page: Page, id: number, tc: string) {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await blockWrites(page);
  await new OcrGrPage(page).gotoDoc(id);
  await page.waitForTimeout(1500);
  await shot(page, tc);
}

test.describe('B. เอกสารผิดประเภท / สภาพเอกสารจริง', () => {
  test.skip(process.env.OCR_RWU_UPLOAD !== '1', 'เสียเครดิตจริง ≤ 10 — ตั้ง OCR_RWU_UPLOAD=1');
  test.use({ userAgent: DESKTOP_UA });
  test.describe.configure({ timeout: OCR_TIMEOUT * 2 + 120_000 });
  let token = '';
  test.beforeAll(async ({ request }) => { token = await apiToken(request); });

  const notGr = (tc: string, what: string) => test(`${tc} อัป${what} (ไม่ใช่ใบส่งของ) → ต้อง Failed หรือเตือนว่าไม่ใช่ใบรับสินค้า`, async ({ page, request }) => {
    const png = await htmlDoc(page, SYNTH[tc]);
    const { d } = await upload(request, token, { name: `${tc}.webp`, mimeType: 'image/webp', buffer: await toWebp(page, png, 'image/png') }, SUP_ID.DKSH);
    await new OcrGrPage(page).login(); await docShot(page, d.id, tc);
    // ตรวจข้อความเตือนประเภทเอกสาร — ไม่นับแบนเนอร์เตือนเอกสารซ้ำ ("…ไม่ใช่ใบส่งของใบเดียวกัน") และหัวเอกสารที่ OCR อ่านมา
    const panel = (await page.getByTestId('ocr-form-panel').innerText().catch(() => ''))
      .replace((await page.getByTestId('ocr-duplicate-invoice-warning').innerText().catch(() => '')), '');
    const flagged = d.status === 'FAILED' || /(เป็น|ประเภท).{0,20}(ใบลดหนี้|ใบวางบิล|ใบเสนอราคา)|ไม่ใช่ใบ(ส่งของ|กำกับ|รับสินค้า)/.test(`${d.error_message ?? ''} ${panel}`);
    expect.soft(flagged, `${what}: ระบบต้องแยกออกว่าไม่ใช่ใบส่งของ (status=${d.status})`).toBe(true);
    if (tc === 'TC-RWU-007' && d.status === 'READY') {
      const pos = d.items.filter((i: any) => Number(i.quantity_ocr ?? i.quantity) > 0);
      expect.soft(pos.length, 'ใบลดหนี้: จำนวนต้องไม่กลายเป็นบวก (ไม่งั้นสต๊อกเพิ่มแทนที่จะลด)').toBe(0);
    }
  });
  notGr('TC-RWU-007', 'ใบลดหนี้/รับคืน');
  notGr('TC-RWU-008', 'ใบวางบิล');
  notGr('TC-RWU-009', 'ใบเสนอราคา');

  test('TC-RWU-010 รูปเดียวมีใบส่งของ 2 ใบวางคู่กัน → ต้องเตือน ไม่รวมรายการ 2 ใบเป็นใบเดียวเงียบ ๆ', async ({ page, request }) => {
    const a = SYNTH['TC-RWU-009'].replace('ใบเสนอราคา / QUOTATION', 'ใบส่งของ').replace('QT6911-0088', 'IV6911-0501').replace('<br>ยืนราคา 30 วัน', '');
    const b = SYNTH['TC-RWU-011'].replace(/<s>.*?<\/s> <span class="hand">(.*?)<\/span>/g, '$1').replace('IV6911-0415', 'IV6911-0502').replace(/<div class="d hand">.*?<\/div>/, '');
    await page.setViewportSize({ width: 2480, height: 1754 });
    await page.setContent(`<html><body style="margin:0;display:flex;gap:30px;background:#ccc;font-family:Tahoma,sans-serif"><div style="width:1220px;background:#fff;transform:rotate(-1deg)">${a}</div><div style="width:1220px;background:#fff;transform:rotate(1.5deg)">${b}</div></body></html>`);
    const png = await page.screenshot({ fullPage: true });
    const { d } = await upload(request, token, { name: 'TC-RWU-010.webp', mimeType: 'image/webp', buffer: await toWebp(page, png, 'image/png', '', 2400) }, SUP_ID.DKSH);
    await new OcrGrPage(page).login(); await docShot(page, d.id, 'TC-RWU-010');
    const names = d.items.map((i: any) => i.name_ocr).join(' | ');
    const mixed = /แก้ไอ/.test(names) && d.items.length > 2;
    console.log(`  เลขที่อ่านได้ ${d.doc_no_ocr} | รายการ ${d.items.length}: ${names}`);
    // 2026-11-20: ระบบเตือน "ตรวจพบเอกสารมากกว่า 1 ใบในรายการอัปโหลดนี้" แต่ยังรวมรายการไว้ในเอกสารเดียว
    const warn = (await page.getByText(/ตรวจพบเอกสารมากกว่า 1 ใบ/).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log(`  คำเตือนหลายเอกสาร: ${warn || '-'}`);
    expect.soft(d.status === 'FAILED' || !mixed || !!warn, 'รายการจาก 2 ใบถูกรวมเป็นเอกสารเดียวเงียบ ๆ (ไม่มีคำเตือน)').toBe(true);
  });

  test('TC-RWU-011 ใบพิมพ์ที่มีปากกาขีดแก้จำนวน (10 → 8) → OCR อ่านค่าที่แก้ หรือเตือนให้ตรวจ', async ({ page, request }) => {
    const png = await htmlDoc(page, SYNTH['TC-RWU-011']);
    const { d } = await upload(request, token, { name: 'TC-RWU-011.webp', mimeType: 'image/webp', buffer: await toWebp(page, png, 'image/png') }, SUP_ID.DKSH);
    await new OcrGrPage(page).login(); await docShot(page, d.id, 'TC-RWU-011');
    test.skip(d.status !== 'READY', `OCR ${d.status} ${d.error_message}`);
    const para = d.items.find((i: any) => /พารา/.test(i.name_ocr ?? ''));
    console.log(`  พาราเซตามอล qty=${para?.quantity_ocr} | ยอดสุทธิ ${d.total_amount_ocr}`);
    expect.soft(Number(para?.quantity_ocr), 'จำนวนที่ขีดแก้ด้วยปากกา → ต้องได้ 8 (ของที่ได้รับจริง)').toBe(8);
    expect.soft(Number(d.total_amount_ocr), 'ยอดสุทธิที่แก้ด้วยมือ').toBeCloseTo(1438.08, 2);
  });

  for (const [tc, fx, what] of [['TC-RWU-013', 'stamp', 'ตรายาง + ลายเซ็นทับตาราง'], ['TC-RWU-014', 'faded', 'สำเนาคาร์บอน/ถ่ายเอกสารจาง (สีฟ้า คอนทราสต์ต่ำ)'], ['TC-RWU-015', 'screen', 'ถ่ายจากหน้าจอ (moiré + แสงสะท้อน)']]) {
    test(`${tc} ${what} → อ่านเลขที่ ยอดสุทธิ จำนวนรายการ ได้ตรง golden (PTN)`, async ({ page, request }) => {
      const g = GOLDEN.PTN;
      const { d } = await upload(request, token, { name: `${tc}.webp`, mimeType: 'image/webp', buffer: await toWebp(page, fs.readFileSync(ocrJpg('PTN', g.file)), 'image/jpeg', fx) }, SUP_ID.PTN);
      await new OcrGrPage(page).login(); await docShot(page, d.id, tc);
      expect.soft(d.status, d.error_message ?? '').toBe('READY');
      expect.soft(d.doc_no_ocr, 'เลขที่เอกสาร').toBe(g.header.docNo);
      expect.soft(Number(d.total_amount_ocr), 'ยอดสุทธิ').toBeCloseTo(g.summary.net, 2);
      expect.soft(d.items.length, 'จำนวนรายการ').toBe(g.items.length);
      const qtyOk = g.items.filter((gi: any, i: number) => Number(d.items[i]?.quantity_ocr) === Number(gi.qty ?? gi.quantity)).length;
      console.log(`  จำนวนสินค้าตรง ${qtyOk}/${g.items.length}`);
    });
  }

  test('TC-RWU-016 ใบ 2 หน้า ถ่ายแยกแล้วอัปทีละรูป (วุฒิ หน้า 1, หน้า 2) → หน้า 2 ที่ไม่มีหัวเอกสารต้องถูกเตือน ไม่ใช่สร้าง GR ได้ทันที', async ({ page, request }) => {
    const g = GOLDEN.WTH;
    const res = [];
    for (const f of ['IMG_5171.HEIC', 'IMG_5172.HEIC']) {
      const webp = await toWebp(page, fs.readFileSync(ocrJpg('WTH', f)), 'image/jpeg');
      res.push((await upload(request, token, { name: f.replace('.HEIC', '.webp'), mimeType: 'image/webp', buffer: webp }, SUP_ID.WTH)).d);
    }
    const [p1, p2] = res;
    await new OcrGrPage(page).login(); await docShot(page, p2.id, 'TC-RWU-016');
    const reason = (await page.getByTestId('ocr-action-reason').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const canGr = await page.getByTestId('btn-confirm-gr').isEnabled().catch(() => false);
    console.log(`  หน้า1 ${p1.document_code} doc_no=${p1.doc_no_ocr} ${p1.items.length} รายการ | หน้า2 ${p2.document_code} doc_no=${p2.doc_no_ocr} ${p2.items.length} รายการ dup=${p2.duplicate_invoice?.source ?? '-'} | ปุ่มสร้าง GR หน้า2=${canGr} (${reason})`);
    expect.soft(p1.doc_no_ocr, 'หน้า 1 อ่านเลขที่ได้').toBe(g.header.docNo);
    expect.soft(p2.duplicate_invoice?.is_duplicate || !p2.doc_no_ocr || p2.status === 'FAILED', 'หน้า 2 ต้องถูกจับว่าเป็นส่วนของใบเดิม หรือไม่มีเลขที่ให้ผู้ใช้ตรวจ').toBe(true);
  });
});

// ───────────────────────── C. มือถือ + รีเฟรชระหว่างประมวลผล ─────────────────────────
const { defaultBrowserType: _bt, ...IPHONE } = devices['iPhone 13'];
test.describe('C. มือถือ (iPhone) + รีเฟรชระหว่าง Processing', () => {
  test.skip(process.env.OCR_RWU_UPLOAD !== '1', 'เสียเครดิตจริง 1 — ตั้ง OCR_RWU_UPLOAD=1');
  test.use({ ...IPHONE });
  test.setTimeout(OCR_TIMEOUT + 180_000);

  test('TC-RWU-017 / TC-RWU-018 อัปโหลดรูป HEIC จาก iPhone ผ่านหน้าเว็บ → READY; รีเฟรชทันทีหลังกดอัปโหลด → ไม่เกิดเอกสารซ้ำ หักเครดิตครั้งเดียว', async ({ page, request }) => {
    const token = await apiToken(request);
    const before = await apiGet<Credits>(request, token, '/credits');
    const nBefore = (await apiDocs(request, token)).length;
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await shot(page, 'TC-RWU-017-list');
    await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' }); // แถบ debug ของ staging บังปุ่มบนจอมือถือ (ไม่มีใน production)
    await ocr.openUploadModal();
    const accept = await ocr.fileInput.getAttribute('accept');
    const capture = await ocr.fileInput.getAttribute('capture');
    console.log(`  iPhone: หน้ารายการล้นจอแนวนอน ${overflow}px | input accept="${accept}" capture="${capture}"`);
    await ocr.selectFiles(ocrImage('DKSH', GOLDEN.DKSH.file));
    await expect(ocr.submitBtn).toBeEnabled({ timeout: 60_000 }).catch(() => {});
    console.log(`  ไฟล์ที่เลือก: ${(await ocr.selectedFiles.innerText().catch(() => '-')).replace(/\s+/g, ' ')} | error: ${(await ocr.fileErrors.allInnerTexts()).join(' | ')} | ปุ่ม: ${(await ocr.submitBtn.innerText()).replace(/\s+/g, ' ')}`);
    await ocr.selectedFiles.scrollIntoViewIfNeeded().catch(() => {});
    await shot(page, 'TC-RWU-017');
    test.skip(!(await ocr.submitBtn.isEnabled()), 'ปุ่มอัปโหลดกดไม่ได้บนมือถือ (ดู log)');
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/ocr-gr/upload') && r.request().method() === 'POST', { timeout: 60_000 }),
      ocr.submitBtn.click(),
    ]);
    const id = (await res.json()).data.id;
    await page.reload({ waitUntil: 'networkidle' }).catch(() => {}); // RWU-018
    await expect(page.getByTestId(`ocr-document-row-${id}`)).toBeVisible({ timeout: 20_000 });
    let d: any;
    await expect.poll(async () => (d = await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: OCR_TIMEOUT, intervals: [4_000] }).toMatch(/READY|FAILED/);
    const after = await apiGet<Credits>(request, token, '/credits');
    const nAfter = (await apiDocs(request, token)).length;
    console.log(`  ${d.document_code} ${d.status} doc_no=${d.doc_no_ocr} | เอกสารเพิ่ม ${nAfter - nBefore} | เครดิต ${before.quota_remaining}→${after.quota_remaining}`);
    expect.soft(overflow, 'หน้ารายการไม่ล้นจอแนวนอนบนมือถือ').toBeLessThanOrEqual(1);
    expect.soft(d.status, `RWU-017 ${d.error_message ?? ''}`).toBe('READY');
    expect.soft(d.doc_no_ocr).toBe(GOLDEN.DKSH.header.docNo);
    expect(nAfter - nBefore, 'RWU-018 รีเฟรชแล้วไม่เกิดเอกสารซ้ำ').toBe(1);
    expect(before.quota_remaining - after.quota_remaining, 'RWU-018 หักเครดิตครั้งเดียว').toBe(1);
    await ocr.gotoDoc(id);
    await page.waitForTimeout(1500);
    await shot(page, 'TC-RWU-018');
  });
});

// ───────────────────────── D. สินค้าถูกเลิกใช้งานหลังจับคู่ (เขียนข้อมูลจริง 1 เครดิต) ─────────────────────────
// ⚠️ สร้างสินค้าทิ้งได้ 1 ตัว (ชื่อ QA-RWU005-*) → เลิกใช้งาน → อาจสร้าง GR จริง 1 ใบในร้านทดสอบ — ไม่แตะสินค้า/ผู้จัดจำหน่ายที่เทสอื่นใช้
test.describe('D. สินค้าถูกเลิกใช้งานหลังจับคู่', () => {
  test.skip(process.env.OCR_RWU_WRITE !== '1', 'เขียนข้อมูลจริง — ตั้ง OCR_RWU_WRITE=1');
  test.use({ userAgent: DESKTOP_UA });
  test.setTimeout(OCR_TIMEOUT + 300_000);

  test('TC-RWU-005 จับคู่สินค้าแล้ว → สินค้าถูก "เลิกใช้งาน" ก่อนยืนยัน → สร้าง GR ได้ และระบบเปิดใช้งานสินค้าให้อัตโนมัติ', async ({ page, request }) => {
    const token = await apiToken(request);
    // รอบก่อนที่ค้างกลางทาง (จับคู่ + บันทึกร่างแล้ว) → ใช้เอกสาร/สินค้าเดิม ไม่เสียเครดิตเพิ่ม
    const prev = (await apiDocs(request, token)).filter(x => x.status === 'READY' && /^IV-QA-RWU005-/.test(x.doc_no_ocr ?? '')).sort((a, b) => b.id - a.id)[0];
    const prevDoc = prev ? await apiGet<any>(request, token, `/documents/${prev.id}`) : null;
    const reuse = !!prevDoc?.items?.[0]?.product_id;
    const RUN = reuse ? String(prevDoc.doc_no_ocr).replace(/^IV-/, '') : `QA-RWU005-${Date.now() % 100000}`;
    const NAME = `${RUN} ยาทดสอบ 10 เม็ด`;
    let d: any = prevDoc;
    const ocr = new OcrGrPage(page);
    const t = (id: string) => page.getByTestId(id);
    if (!reuse) {
      // ใบส่งของสังเคราะห์ หัวเอกสารเป็น DKSH (ผู้จัดจำหน่ายตรง master) มีสินค้าชื่อไม่ซ้ำ 1 รายการ
      const html = head('ใบส่งของ / ใบกำกับภาษี', `IV-${RUN}`).replace('บริษัท ทดสอบเวชภัณฑ์ จำกัด', 'บริษัท ดีเคเอสเอช (ประเทศไทย) จำกัด')
        .replace('0105599999991', '0105523002118') + rows([[RUN, NAME, '5', '100.00', 'กล่อง', '500.00']]) + foot('500.00', '35.00', '535.00');
      const png = await htmlDoc(page, html);
      d = (await upload(request, token, { name: `${RUN}.webp`, mimeType: 'image/webp', buffer: await toWebp(page, png, 'image/png') }, SUP_ID.DKSH)).d;
      expect(d.status, d.error_message ?? '').toBe('READY');
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await ocr.login();
    if (!reuse) {
      await ocr.gotoDoc(d.id);
      if (await t('ocr-supplier-mismatch-badge').count()) await t('btn-use-ocr-supplier').click();
      // สร้างสินค้าใหม่ (PCU) จากรายการ OCR
      await t('btn-map-item').first().click();
      await t('tab-mapping-create').click();
      const unitNew = t('input-new-product-unit');
      if (!(await unitNew.inputValue())) await unitNew.selectOption({ index: 1 });
      await t('btn-submit-create-product').click();
      await expect(t('ocr-dup-check-passed')).toBeVisible({ timeout: 20_000 });
      await t('checkbox-confirm-create-pcu').check();
      await t('btn-confirm-create-pcu').click();
      await expect(t('ocr-mapping-title')).toBeHidden({ timeout: 30_000 });
      const unit = t('select-item-unit').first();
      if (!(await unit.inputValue())) await unit.selectOption({ index: 1 });
      const [saved] = await Promise.all([
        page.waitForResponse(r => r.url().endsWith(`/documents/${d.id}`) && r.request().method() === 'PUT'),
        t('btn-save-draft').click(),
      ]);
      expect(saved.status()).toBe(200);
    }
    console.log(`  ${reuse ? 'ใช้เอกสารเดิม' : 'เอกสารใหม่'} ${d.document_code} (${RUN})`);
    const doc = await apiGet<any>(request, token, `/documents/${d.id}`);
    const productId = doc.items[0].product_id;
    expect(productId, 'จับคู่กับสินค้าที่สร้างใหม่').toBeTruthy();
    const plist = await (await request.get(`${API_BASE}/v3/companies/${OCR_API.split('/companies/')[1].split('/')[0]}/products?page=0&product_keyword=${encodeURIComponent(RUN)}&is_all=1&is_active=0&is_not_active=0&is_deprecated=1&form_page=product_list`, { headers: auth(token) })).json();
    const prod = (plist.data?.data ?? plist.data ?? plist.products?.data ?? []).find((p: any) => String(p.name ?? '').includes(RUN));
    console.log(`  สร้างสินค้า id=${productId} ${JSON.stringify(prod ?? plist).slice(0, 300)}`);
    const code = prod?.reference_code ?? prod?.product_reference_code;
    expect(code, 'หา reference code ของสินค้าที่สร้าง').toBeTruthy();

    // เลิกใช้งานสินค้าในหน้า ข้อมูลสินค้า
    await page.goto('/companies/products/list', { waitUntil: 'networkidle' }).catch(() => {});
    await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' }); // ช่องค้นหาของ debugbar ชนกับช่องค้นหาสินค้า
    const search = page.locator('input[name=keyword]');
    await search.fill(RUN);
    await search.press('Enter');
    const row = page.locator('table tbody tr').filter({ hasText: code });
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.getByText('Toggle Dropdown').locator('..').click();
    page.on('dialog', dl => dl.accept());
    const [dep] = await Promise.all([
      // หน้าเดิม (legacy) อาจยิงไป app-stg แทน api-stg
      page.waitForResponse(r => /arincare\.com/.test(r.url()) && !['GET', 'OPTIONS', 'HEAD'].includes(r.request().method()) && !r.url().includes('/v2/logs'), { timeout: 30_000 }),
      (async () => {
        await row.locator('a').filter({ hasText: 'เลิกใช้งาน' }).click();
        const dlg = page.getByRole('dialog').filter({ hasText: 'ยืนยันการปิดใช้งานสินค้า' });
        await expect(dlg).toBeVisible({ timeout: 10_000 });
        await dlg.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
      })(),
    ]);
    console.log(`  เลิกใช้งาน: ${dep.request().method()} ${dep.url()} → ${dep.status()} ${(await dep.text().catch(() => '')).slice(0, 200)}`);
    expect(dep.status()).toBeLessThan(300);
    // ยืนยันว่าสถานะเปลี่ยนจริงก่อนไปสร้าง GR (รอบ 19/11 กดแล้วสถานะไม่เปลี่ยน)
    await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
    await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' });
    const kw = page.locator('input[name=keyword]');
    await kw.fill(RUN); await kw.press('Enter');
    const rowAfter = page.locator('table tbody tr').filter({ hasText: code });
    await expect(rowAfter).toBeVisible({ timeout: 20_000 });
    const st = (await rowAfter.innerText()).replace(/\s+/g, ' ');
    console.log(`  สถานะสินค้าหลังเลิกใช้งาน: ${st}`);
    await shot(page, 'TC-RWU-005a');
    expect(st, 'สินค้าต้องถูกเลิกใช้งานจริงก่อนทดสอบสร้าง GR (ไม่งั้นหยุด — ไม่สร้าง GR)').not.toMatch(/อยู่ในไลน์ผลิต/);

    // กลับหน้าตรวจสอบ → ยืนยันสร้าง GR
    await ocr.gotoDoc(d.id);
    await page.waitForTimeout(1500);
    const rowTxt = (await page.locator('[data-testid^="ocr-item-row-"]').first().innerText()).replace(/\s+/g, ' ');
    const reason = (await t('ocr-action-reason').innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log(`  หลังเลิกใช้งาน: แถวสินค้า = ${rowTxt} | action = ${reason} | ปุ่มยืนยัน enabled = ${await t('btn-confirm-gr').isEnabled()}`);
    await shot(page, 'TC-RWU-005');
    let gr: any = null, confirmStatus = 0, msg = '';
    if (await t('btn-confirm-gr').isEnabled()) {
      const resP = page.waitForResponse(r => r.url().endsWith(`/documents/${d.id}/confirm-gr`) && r.request().method() === 'POST', { timeout: 30_000 }).catch(() => null);
      await t('btn-confirm-gr').click();
      const proceed = t('btn-proceed-confirm-gr');
      if (await proceed.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
        msg = (await proceed.locator('xpath=ancestor::*[.//*[contains(text(),"ยืนยันสร้างใบรับสินค้า")]][2]').innerText().catch(() => '')).replace(/\s+/g, ' ');
        await proceed.click();
      }
      const res = await resP;
      confirmStatus = res?.status() ?? 0;
      const body = res ? await res.json().catch(() => ({})) : {};
      gr = body.data ?? null;
      await page.waitForTimeout(2000);
      msg += ' | ' + (await page.locator('.toast:visible, .alert:visible').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
      console.log(`  confirm-gr → ${confirmStatus} ${JSON.stringify(body).slice(0, 300)} | UI: ${msg}`);
      await shot(page, 'TC-RWU-005b');
    }
    const after = await apiGet<any>(request, token, `/documents/${d.id}`);
    console.log(`  เอกสาร ${after.document_code} ${after.status} GR=${after.gr_reference_code ?? '-'}`);
    // ตามระบบ (ยืนยันจาก PO/ผู้ใช้ 19/11): สร้าง GR กับสินค้าที่ยังไม่เปิดใช้งาน → ระบบเปิดใช้งานให้อัตโนมัติ
    expect(after.status, 'สร้าง GR ได้').toBe('COMPLETED');
    await page.goto('/companies/products/list', { waitUntil: 'networkidle' }).catch(() => {});
    await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' });
    await page.locator('input[name=keyword]').fill(RUN);
    await page.locator('input[name=keyword]').press('Enter');
    const rowGr = page.locator('table tbody tr').filter({ hasText: code });
    await expect(rowGr).toBeVisible({ timeout: 20_000 });
    console.log(`  สถานะสินค้าหลังสร้าง GR: ${(await rowGr.innerText()).replace(/\s+/g, ' ')}`);
    await shot(page, 'TC-RWU-005c');
    await expect(rowGr, 'หลังสร้าง GR ระบบต้องเปิดใช้งานสินค้าให้อัตโนมัติ').toContainText('อยู่ในไลน์ผลิต');
  });
});

// ───────────────────────── E. เพิ่มสินค้านอกเอกสารแล้วสร้าง GR จริง (0 เครดิต, GR 1 ใบ) ─────────────────────────
// ⚠️ ใช้เอกสาร DKSH READY ที่มีอยู่ → สร้าง GR ซ้ำเลขบิล DKSH อีก 1 ใบในร้านทดสอบ + รับ BILAXTEN เข้าสต๊อก 1 หน่วย
test.describe('E. เพิ่มสินค้านอกเอกสาร → สร้าง GR', () => {
  test.skip(process.env.OCR_RWU_ADD !== '1', 'สร้าง GR จริง — ตั้ง OCR_RWU_ADD=1');
  test.use({ userAgent: DESKTOP_UA });
  test.setTimeout(180_000);

  test('TC-RWU-021 เพิ่มสินค้าที่ไม่อยู่ในเอกสาร → GR มีบรรทัดนั้น สต๊อกเพิ่ม และยอดเกินเอกสารยังยืนยันได้', async ({ page, request }) => {
    const token = await apiToken(request);
    const id = await latestReady(request, token, GOLDEN.DKSH.header.docNo);
    test.skip(!id, 'ไม่มีเอกสาร DKSH READY');
    const t = (x: string) => page.getByTestId(x);
    const stockBefore = await stockOf(request, token, EXTRA.ref);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    await prepDoc(page);
    const n = await itemRows(page).count();
    await t('btn-add-item').click();
    await fillRow(page, n, '1', '10');
    await mapRow(page, n, EXTRA);
    const unitName = (await t('select-item-unit').nth(n).locator('option:checked').innerText()).trim();
    const summary = (await t('ocr-step-summary').innerText()).replace(/\s+/g, ' ');
    console.log(`แถวเพิ่ม ${EXTRA.ref} หน่วย ${unitName} | สรุป: ${summary.slice(0, 200)}`);
    expect.soft(summary, 'ยอดเกินเอกสาร → เตือน').toMatch(/ยอดไม่ตรงกับเอกสาร|ไม่ตรง/);

    let modal = '';
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith(`/documents/${id}/confirm-gr`) && r.request().method() === 'POST', { timeout: 60_000 }),
      (async () => {
        await t('btn-confirm-gr').click();
        const proceed = t('btn-proceed-confirm-gr');
        if (await proceed.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
          modal = (await proceed.locator('xpath=ancestor::*[.//*[contains(text(),"ยืนยันสร้างใบรับสินค้า")]][2]').innerText().catch(() => '')).replace(/\s+/g, ' ');
          await shot(page, 'TC-RWU-021a');
          await proceed.click();
        }
      })(),
    ]);
    console.log(`หน้าต่างยืนยัน: ${modal}`);
    expect(res.status(), await res.text()).toBeLessThan(300);
    const doc = await apiGet<any>(request, token, `/documents/${id}`);
    console.log(`${doc.document_code} → ${doc.gr_reference_code}`);
    expect(doc.status).toBe('COMPLETED');

    const lines = await grLines(request, token, doc.goods_receipt_id);
    const extra = lines.find((l: any) => l.product?.reference_code === EXTRA.ref);
    console.log('GR lines', JSON.stringify(lines.map((l: any) => [l.product?.reference_code, Number(l.stock_in_quantity), l.unit?.name, Number(l.price_per_unit)])));
    expect(extra, 'GR มีบรรทัดสินค้าที่เพิ่มเอง').toBeTruthy();
    expect.soft([Number(extra.stock_in_quantity), Number(extra.price_per_unit), extra.unit?.name], 'จำนวน/ราคา/หน่วยตามที่กรอก').toEqual([1, 10, unitName]);
    const added = Number(extra.total_quantity) * Number(extra.quantity_of_smallest_unit || 1);
    const stockAfter = await stockOf(request, token, EXTRA.ref);
    console.log(`สต๊อก ${EXTRA.ref}: ${stockBefore} → ${stockAfter} (รับเข้า ${added})`);
    expect.soft(stockAfter - stockBefore, 'สต๊อกเพิ่มตามบรรทัดที่เพิ่ม').toBe(added);
    const item = doc.items.find((i: any) => i.product_id === extra.product?.id && !i.name_ocr);
    expect.soft(item?.unit, 'เอกสาร OCR บันทึกชื่อหน่วยตรงกับ GR (BUG-OCR-41)').toBe(extra.unit?.name);
    await ocr.gotoDoc(id);
    await page.waitForTimeout(1500);
    await shot(page, 'TC-RWU-021');
  });
});
