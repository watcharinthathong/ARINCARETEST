/**
 * OCR GR — หน้าตรวจสอบเอกสาร กลุ่ม 3: "ยืนยันและสร้างใบรับสินค้า" (POST /ocr-gr/documents/{id}/confirm-gr)
 * ⚠️ สร้าง GR จริงบน staging — สต๊อก/ต้นทุน/เจ้าหนี้ของร้านทดสอบเปลี่ยน, เอกสารใช้ได้ครั้งเดียว
 *
 * ส่วน A (สร้าง GR): ใช้เอกสาร DKSH สถานะ READY ใบที่ 3+ ตามลำดับ id — ถ้าไม่มีจะข้าม
 *   เตรียม: OCR_UPLOAD=1 OCR_SUPPLIERS=DKSH npx playwright test tests/ocr-gr/ocr-gr-upload.spec.ts (1 เครดิต)
 * ส่วน B (ตรวจ GR ที่สร้างแล้ว): ใช้เอกสาร DKSH สถานะ COMPLETED ล่าสุด — รันซ้ำได้ไม่เสียเครดิต
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-verify-gr.spec.ts --project=chromium
 */
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { OcrGrPage, DESKTOP_UA, OCR_API, API_BASE, COMPANY_SLUG, apiToken, apiGet, apiDocs, OcrDoc } from '../../pages/OcrGrPage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/golden.json'), 'utf8')).DKSH;
const ITEM = G.items[0];
const COMPANY_ID = 1469;
const BRANCH_ID = 1769;
const PRODUCT_CODE = 'PCO11076'; // สินค้าที่จับคู่กับ "คาลาไมน์ ตราเสือดาว" (จำจาก mapping)
const RUN = `QA-${Date.now() % 1_000_000}`;

test.use({ userAgent: DESKTOP_UA });
let token = '';
const auth = () => ({ Authorization: `Bearer ${token}`, Accept: 'application/json' });
const getDoc = (request: APIRequestContext, id: number) => apiGet<OcrDoc>(request, token, `/documents/${id}`);
async function stock(request: APIRequestContext): Promise<number> {
  const r = await request.get(`${API_BASE}/v3/companies/${COMPANY_SLUG}/inventory?branches=${BRANCH_ID}&keyword=${PRODUCT_CODE}&page=1&limit=10`, { headers: auth() });
  const row = (await r.json()).branch_inventories.data.find((x: any) => x.product_reference_code === PRODUCT_CODE);
  return row ? Number(row.remaining_quantity) : 0;
}
async function grList(request: APIRequestContext, q = '') {
  const r = await request.get(`${API_BASE}/v2/companies/${COMPANY_ID}/goods-receipts?q=${encodeURIComponent(q)}&page=1&sort=-id&include=supplier%2Cbranch`, { headers: auth() });
  return (await r.json()) as { data: any[]; meta?: any };
}
async function ui(page: Page) {
  await new OcrGrPage(page).login();
}
const t = (page: Page, id: string) => page.getByTestId(id);

// ───────────────────────── ส่วน A: สร้าง GR ─────────────────────────
test.describe('A. สร้างใบรับสินค้า (ใช้เอกสารครั้งเดียว)', () => {
  test.describe.configure({ mode: 'serial' }); // ขั้นต่อเนื่องบนเอกสารเดียว — ถ้าขั้นก่อน fail ห้ามสร้าง GR
  let docId = 0;
  let stockBefore = 0;
  let grTotalBefore = 0;
  let confirmPosts = 0;
  let grRef = '';

  test.beforeAll(async ({ request }) => {
    token = await apiToken(request);
    const ids = (await apiDocs(request, token)).filter(d => d.status === 'READY' && d.doc_no_ocr === G.header.docNo).map(d => d.id).sort((a, b) => a - b);
    docId = ids[2] ?? 0;
    if (!docId) return;
    stockBefore = await stock(request);
    grTotalBefore = (await grList(request)).meta!.total_item;
  });
  test.beforeEach(() => test.skip(!docId, 'ต้องมีเอกสาร DKSH READY ใบที่ 3 — อัปโหลดด้วย ocr-gr-upload.spec.ts'));

  test('TC-SUP-008 / SUP-010 resolve ผู้จัดจำหน่ายด้วยค่าจาก OCR (ถ้ายังไม่มีใน master → สร้างใหม่จากข้อมูล OCR)', async ({ page }) => {
    await ui(page);
    await page.goto(`/companies/goods-receipts/ocr/${docId}`, { waitUntil: 'networkidle' }).catch(() => {});
    const already = (await t(page, 'ocr-supplier-name-sys').innerText()).includes('ดีเคเอสเอช');
    test.skip(already, 'ผู้จัดจำหน่ายของเอกสารนี้ถูก resolve เป็น DKSH แล้วจากรอบก่อน');
    await t(page, 'btn-use-ocr-supplier').click();
    // ค้นด้วย Tax ID ก่อน — ไม่พบใน master จะเปิด modal เลือก/สร้าง (รอผลค้นหา)
    const notInMaster = await t(page, 'ocr-supplier-modal-title').waitFor({ timeout: 8000 }).then(() => true, () => false);
    console.log(notInMaster ? 'SUP-010: ไม่มีใน master → สร้างใหม่' : 'SUP-008: พบใน master → ใช้ค่าจาก OCR');
    if (notInMaster) {
      // SUP-010: ไม่มีใน master → สร้างจากข้อมูล OCR (pre-fill)
      await t(page, 'tab-supplier-create').click();
      await expect(t(page, 'input-new-supplier-name')).toHaveValue(G.header.supplierName);
      await expect(t(page, 'input-new-supplier-tax-id')).toHaveValue(G.header.supplierTaxId);
      await t(page, 'btn-submit-create-supplier').click();
    }
    await expect(t(page, 'ocr-supplier-name-sys')).toContainText('ดีเคเอสเอช');
    await expect(t(page, 'ocr-supplier-mismatch-badge')).toHaveCount(0);
    await expect(t(page, 'ocr-activity-item-0')).toContainText('ผู้จัดจำหน่าย');
    await t(page, 'btn-save-draft').click();
    await expect.poll(async () => (await getDoc(page.request, docId)).supplier?.tax_id ?? (await getDoc(page.request, docId)).supplier_id).toBeTruthy();
  });

  test('TC-ITM-002b / mapping memory: สินค้าจับคู่อัตโนมัติจากการจับคู่ครั้งก่อน → "พร้อมแล้ว"', async ({ page, request }) => {
    const d = await getDoc(request, docId);
    expect(d.items[0].product_id, 'จับคู่อัตโนมัติจาก mapping ที่เคยบันทึก').toBeTruthy();
    expect(d.items[0].status).toBe('complete');
  });

  test('TC-GRC-005 / 010 / 014 / 016 ข้อมูลครบ → ปุ่ม enable; เอกสารซ้ำต้องถามยืนยัน; คลิกรัว + แท็บที่สอง → GR 1 ใบ', async ({ page, browser, request }) => {
    await ui(page);
    await page.goto(`/companies/goods-receipts/ocr/${docId}`, { waitUntil: 'networkidle' }).catch(() => {});
    await page.getByTestId('textarea-notes-receipt').fill(`หมายเหตุใบรับ ${RUN}`);
    await page.getByTestId('textarea-notes-internal').fill(`บันทึกภายใน ${RUN}`);
    await expect(t(page, 'ocr-action-reason')).toContainText('พร้อมสร้างใบรับสินค้า');
    await expect(t(page, 'btn-confirm-gr')).toBeEnabled();
    // ตรวจซ้ำด้วย เลขบิล + ผู้จัดจำหน่าย — ใบอื่นที่เลขบิลเดียวกันใช้ผู้จัดจำหน่ายอื่น จึงอาจไม่ขึ้นเตือน
    const isDup = await page.getByText(/แจ้งเตือนใบส่งของซ้ำ/).isVisible();
    console.log('duplicate banner =', isDup);

    // แท็บ B เปิดค้างไว้ก่อนสร้าง GR (GRC-016)
    const ctxB = await browser.newContext({ baseURL: 'https://app-stg.arincare.com', userAgent: DESKTOP_UA, storageState: await page.context().storageState() });
    const pB = await ctxB.newPage();
    await pB.goto(`/companies/goods-receipts/ocr/${docId}`, { waitUntil: 'networkidle' }).catch(() => {});
    await expect(pB.getByTestId('btn-confirm-gr')).toBeEnabled();

    page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith(`/documents/${docId}/confirm-gr`)) confirmPosts++; });
    let dupPrompt = false;
    page.on('dialog', d => { dupPrompt = true; d.accept(); });
    const resP = page.waitForResponse(r => r.url().endsWith(`/documents/${docId}/confirm-gr`) && r.request().method() === 'POST', { timeout: 60_000 });
    await t(page, 'btn-confirm-gr').click({ clickCount: 3, delay: 50 }); // GRC-014 คลิกรัว
    // GRC-010: เอกสารซ้ำ → ระบบควรถามยืนยัน (modal) ก่อนสร้าง
    const modalBtn = page.locator('[class*=modal]:visible button, .swal2-confirm').filter({ hasText: /ยืนยัน|สร้าง|ตกลง/ }).last();
    if (await modalBtn.isVisible({ timeout: 2000 }).catch(() => false)) { dupPrompt = true; await modalBtn.click(); }
    const res = await resP;
    const body = await res.json().catch(() => ({}));
    console.log('confirm-gr', res.status(), JSON.stringify(body).slice(0, 600));
    expect(res.status()).toBe(200);
    await expect.poll(async () => (await getDoc(request, docId)).status, { timeout: 30_000 }).toBe('COMPLETED');
    grRef = (await getDoc(request, docId)).gr_reference_code;
    if (isDup) expect.soft(dupPrompt, 'GRC-010: เอกสารซ้ำต้องถามยืนยันก่อนสร้าง GR').toBe(true);

    // GRC-014: กดรัวแล้วต้องได้ GR 1 ใบ
    await page.waitForTimeout(2000);
    console.log(`confirm-gr POST จากการคลิก 3 ครั้ง = ${confirmPosts}`);
    const grAfter = await grList(request);
    expect((grAfter.meta?.total_item ?? grAfter.data.length) - grTotalBefore, 'สร้าง GR เพิ่ม 1 ใบ').toBe(1);

    // GRC-016: แท็บ B (ข้อมูลเก่า) กดยืนยัน → ต้องไม่สร้าง GR ใบที่ 2
    const [resB] = await Promise.all([
      pB.waitForResponse(r => /\/documents\/\d+(\/confirm-gr)?$/.test(r.url()) && ['PUT', 'POST'].includes(r.request().method()), { timeout: 30_000 }),
      pB.getByTestId('btn-confirm-gr').click(),
    ]);
    console.log('tab B', resB.request().method(), resB.status(), (await resB.text()).slice(0, 300));
    await pB.waitForTimeout(3000);
    const grB = await grList(request);
    expect((grB.meta?.total_item ?? grB.data.length) - grTotalBefore, 'แท็บ B ต้องไม่สร้าง GR เพิ่ม').toBe(1);
    expect.soft((await getDoc(request, docId)).gr_reference_code, 'GR ของเอกสารไม่เปลี่ยน').toBe(grRef);
    await ctxB.close();
  });

  test('TC-GRC-015 ยิง confirm-gr ซ้ำผ่าน API (replay) → ไม่สร้าง GR ใบที่ 2', async ({ request }) => {
    const before = await grList(request);
    const r = await request.post(`${OCR_API}/documents/${docId}/confirm-gr`, { headers: auth(), data: {} });
    console.log('replay', r.status(), (await r.text()).slice(0, 300));
    expect.soft(r.status(), 'replay ควรถูกปฏิเสธ (4xx) หรือคืนผลเดิม').not.toBeGreaterThanOrEqual(500);
    const after = await grList(request);
    expect((after.meta?.total_item ?? after.data.length)).toBe(before.meta?.total_item ?? before.data.length);
    expect((await getDoc(request, docId)).gr_reference_code).toBe(grRef);
  });

  test('TC-GRC-013 สต๊อกเพิ่มตามจำนวนที่รับ (ครั้งเดียว)', async ({ request }) => {
    const d = await getDoc(request, docId);
    const qty = Number(d.items[0].quantity) + Number(d.items[0].free_quantity ?? 0);
    const after = await stock(request);
    console.log(`stock ${PRODUCT_CODE}: ${stockBefore} → ${after} (รับ ${qty} ${d.items[0].unit})`);
    expect(after - stockBefore, `สต๊อกเพิ่ม (หน่วย ${d.items[0].unit})`).toBe(qty);
  });

  test('TC-GRC-017b หลังสร้าง GR แล้ว บันทึกร่าง/แก้ไขผ่าน API ต้องไม่ได้ (เอกสาร COMPLETED ล็อก)', async ({ request }) => {
    const d = await getDoc(request, docId);
    const r = await request.put(`${OCR_API}/documents/${docId}`, {
      headers: auth(),
      data: { supplier_id: d.supplier_id, items: d.items.map((i: any) => ({ ...i, quantity: 999 })) },
    });
    console.log('PUT after COMPLETED', r.status(), (await r.text()).slice(0, 200));
    expect.soft(r.status(), 'แก้เอกสารที่สร้าง GR แล้วต้องถูกปฏิเสธ').toBeGreaterThanOrEqual(400);
    expect((await getDoc(request, docId)).items[0].quantity).not.toBe(999);
  });
});

// ───────────────────────── ส่วน B: ตรวจ GR ที่สร้างแล้ว ─────────────────────────
test.describe('B. ตรวจใบรับสินค้าที่สร้างจาก OCR', () => {
  let doc: OcrDoc | undefined;
  let gr: any;

  test.beforeAll(async ({ request }) => {
    token = await apiToken(request);
    const done = (await apiDocs(request, token)).filter(d => d.status === 'COMPLETED' && d.doc_no_ocr === G.header.docNo).sort((a, b) => b.id - a.id);
    if (!done.length) return;
    doc = await getDoc(request, done[0].id);
    gr = (await grList(request, doc.gr_reference_code)).data.find((g: any) => g.attributes?.reference_code === doc!.gr_reference_code || g.id === doc!.goods_receipt_id);
    console.log('GR', JSON.stringify(gr?.attributes ?? gr).slice(0, 1500));
  });
  test.beforeEach(() => test.skip(!doc, 'ยังไม่มีเอกสาร DKSH ที่สร้าง GR แล้ว — รันส่วน A ก่อน'));

  test('TC-GRC-011 เอกสาร → COMPLETED มีเลข GR รูปแบบเดียวกับโมดูลเดิม และแสดงในรายการ', async ({ page }) => {
    expect(doc!.goods_receipt_id).toBeTruthy();
    expect(doc!.gr_reference_code).toMatch(/^GR\d+/);
    await ui(page);
    await new OcrGrPage(page).gotoList();
    const row = page.getByTestId(`ocr-document-row-${doc!.id}`);
    await expect(row).toContainText('เสร็จสมบูรณ์');
    await expect(row).toContainText(doc!.gr_reference_code);
  });

  test('TC-GRC-012 GR ในโมดูลใบรับสินค้า: ผู้จัดจำหน่าย เลขอ้างอิง ยอดรวม ตรงกับเอกสาร OCR', async () => {
    expect(gr, `ไม่พบ GR ${doc!.gr_reference_code} ใน /v2/companies/${COMPANY_ID}/goods-receipts`).toBeTruthy();
    const a = gr.attributes ?? gr;
    expect.soft(a.supplier_id, 'supplier').toBe(doc!.supplier_id);
    expect.soft(a.tax_invoice_number, 'เลขที่ใบกำกับภาษี').toBe(G.header.docNo);
    expect.soft(Number(a.tax_amount), 'VAT').toBeCloseTo(G.summary.vat, 2);
    // โมดูล GR: net_amount = ยอดก่อน VAT, total_amount = ยอดรวม VAT
    expect.soft(Number(a.net_amount_after_discount), 'ยอดก่อน VAT').toBeCloseTo(G.summary.total, 2);
    expect.soft(Number(a.total_amount), 'ยอดรวม VAT').toBeCloseTo(G.summary.net, 2);
    expect.soft(a.tax_types, 'โหมด VAT').toBe('vat_excluded');
    expect.soft(a.tax_date, 'วันที่ใบกำกับ').toBe(G.header.docDate);
    // หน่วยที่รับเข้าต้องเป็นหน่วยตามเอกสาร (หรือที่ผู้ใช้เลือกเอง) — ไม่ใช่ถูกเปลี่ยนเงียบ ๆ
    const it = doc!.items[0];
    expect.soft(it.unit, `หน่วยใน GR (${it.unit}) ≠ หน่วยในเอกสาร (${it.unit_ocr}) — ราคา ${it.price}/หน่วย`).toBe(it.unit_ocr);
  });

  test('TC-LOG-001 หมายเหตุใบรับไปอยู่บน GR / บันทึกภายในไม่ไปอยู่บน GR', async () => {
    const note = String((gr?.attributes ?? gr)?.note ?? '');
    expect.soft(note, 'หมายเหตุใบรับต้องอยู่บน GR').toContain('หมายเหตุใบรับ QA-');
    expect.soft(note, 'บันทึกภายในต้องไม่อยู่บน GR').not.toContain('บันทึกภายใน QA-');
  });

  test('TC-LOG-005c / GRC-020 activity log มี "สร้างใบรับสินค้า" พร้อมผู้ทำ และหน้าตรวจสอบเป็น read-only', async ({ page }) => {
    const actions = (doc!.histories as any[]).map(h => h.action);
    expect(actions.join(','), 'log ต้องมีเหตุการณ์สร้าง GR').toMatch(/GR|CONFIRM|COMPLETE/i);
    await ui(page);
    await page.goto(`/companies/goods-receipts/ocr/${doc!.id}`, { waitUntil: 'networkidle' }).catch(() => {});
    await expect(page.getByTestId('ocr-verif-status-badge')).toContainText('เสร็จสมบูรณ์');
    await expect(page.getByTestId('ocr-activity-item-0')).toContainText(/ใบรับสินค้า/);
    for (const b of ['btn-confirm-gr', 'btn-save-draft']) {
      const btn = page.getByTestId(b);
      if (await btn.count()) await expect.soft(btn, `${b} ต้องกดไม่ได้หลังสร้าง GR`).toBeDisabled();
    }
  });
});
