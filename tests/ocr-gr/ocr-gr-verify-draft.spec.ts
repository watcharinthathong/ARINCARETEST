/**
 * OCR GR — หน้าตรวจสอบเอกสาร กลุ่ม 2: "บันทึกร่าง" (PUT /ocr-gr/documents/{id}) — ไม่สร้างใบรับสินค้า
 * ใช้เอกสาร DKSH (IMG_5053) สถานะ READY ใบที่ 2 ตามลำดับ id (ใบที่ 1 = ocr-gr-verify.spec.ts, ใบที่ 3+ = ocr-gr-verify-gr.spec.ts)
 * ก่อนและหลังรัน รีเซ็ตเอกสารกลับเป็นค่าจาก OCR ผ่าน API
 *
 * ทุกเทสบล็อกการสร้าง GR — fail ถ้ามี request เขียนข้อมูลอื่นนอกจาก PUT เอกสารนี้
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-verify-draft.spec.ts --project=chromium
 * เตรียมเอกสาร (ต้องมี DKSH READY ≥ 2 ใบ): OCR_UPLOAD=1 OCR_SUPPLIERS=DKSH npx playwright test tests/ocr-gr/ocr-gr-upload.spec.ts
 */
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { OcrGrPage, DESKTOP_UA, OCR_API, apiToken, apiGet, apiDocs, OcrDoc } from '../../pages/OcrGrPage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/golden.json'), 'utf8')).DKSH;

test.use({ userAgent: DESKTOP_UA });

let docId = 0;
let baseSupplierId = 0;
let token = '';
let writes: string[] = [];
let page: Page;
const t = (id: string) => page.getByTestId(id);
const rows = () => page.locator('[data-testid^="ocr-item-row-"]');
const auth = () => ({ Authorization: `Bearer ${token}`, Accept: 'application/json' });
const getDoc = (request: APIRequestContext) => apiGet<OcrDoc>(request, token, `/documents/${docId}`);
const putDoc = (request: APIRequestContext, body: object) =>
  request.put(`${OCR_API}/documents/${docId}`, { headers: auth(), data: body });

/** payload บันทึกร่างจากค่าที่ OCR อ่านได้ (รูปแบบเดียวกับที่หน้าเว็บส่ง) */
function baseline(d: OcrDoc) {
  return {
    supplier_id: baseSupplierId, supplier_resolved: false, // release 11/11: หน้าเว็บส่ง supplier_resolved — ไม่ส่ง = ถือว่า resolve แล้ว
    doc_no_ocr: G.header.docNo, doc_date_ocr: G.header.docDate, po_no_ocr: G.header.poNo,
    note: '', remark: '', discount: 0, vat: G.summary.vat, vat_rate: 7, vat_type: 'EXCLUDE', total_amount: G.summary.net,
    items: d.items.filter((i: any) => i.name_ocr).map((i: any) => ({
      id: i.id, product_id: null, status: 'need_correction', name_ocr: i.name_ocr, sku_ocr: i.sku_ocr,
      lot_no: i.lot_no_ocr, mfg_date: i.mfg_date_ocr, exp_date: i.exp_date_ocr, quantity: i.quantity_ocr,
      free_quantity: i.free_quantity_ocr, unit: i.unit_ocr, unit_id: null, price: i.price_ocr,
    })),
  };
}
async function reset(request: APIRequestContext) {
  const r = await putDoc(request, baseline(await getDoc(request)));
  expect(r.status(), `reset: ${await r.text()}`).toBe(200);
}

async function open() {
  await page.goto(`/companies/goods-receipts/ocr/${docId}`, { waitUntil: 'networkidle' }).catch(() => {});
  await expect(t('ocr-verification-view')).toBeVisible();
}
/** กดบันทึกร่างแล้วรอ PUT สำเร็จ → เปิดหน้าใหม่ */
async function saveAndReopen() {
  const [res] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith(`/ocr-gr/documents/${docId}`) && r.request().method() === 'PUT'),
    t('btn-save-draft').click(),
  ]);
  expect(res.status(), `PUT: ${(await res.text()).slice(0, 300)}`).toBe(200);
  await open();
  return res;
}
async function setValue(id: string, v: string, nth = 0) {
  const loc = page.getByTestId(id).nth(nth);
  await loc.fill(v);
  await loc.blur();
}

test.beforeAll(async ({ request }) => {
  token = await apiToken(request);
  const ids = (await apiDocs(request, token)).filter(d => d.status === 'READY' && d.doc_no_ocr === G.header.docNo).map(d => d.id);
  if (ids.length < 2) return;
  docId = ids.sort((a, b) => a - b)[1]; // ใบที่ 1 = กลุ่ม 1, ใบที่ 2 = กลุ่ม 2, ใบที่ 3+ = กลุ่ม 3 (สร้าง GR)
  const sup = await apiGet<any>(request, token, '/suppliers?limit=1');
  baseSupplierId = (Array.isArray(sup) ? sup : sup.data)[0].id; // = supplier ที่เลือกตอนอัปโหลด (รายการแรก)
  await reset(request);
});

test.afterAll(async ({ request }) => { if (docId) await reset(request); });

test.beforeEach(async ({ page: p }) => {
  test.skip(!docId, 'ต้องมีเอกสาร DKSH สถานะ READY อย่างน้อย 2 ใบ — อัปโหลดด้วย ocr-gr-upload.spec.ts');
  page = p;
  writes = [];
  await page.route(/api-stg\.arincare\.com/, r => {
    const req = r.request();
    if (['GET', 'OPTIONS', 'HEAD'].includes(req.method())) return r.continue();
    if (req.url().includes('/v2/logs')) return r.fulfill({ status: 200, body: '{}' });
    if (req.method() === 'PUT' && req.url().endsWith(`/ocr-gr/documents/${docId}`)) return r.continue();
    writes.push(`${req.method()} ${req.url()}`);
    return r.abort();
  });
  await new OcrGrPage(page).login();
  await open();
});

test.afterEach(() => { expect(writes, 'ต้องไม่มี request เขียนข้อมูลอื่น (เช่น สร้าง GR)').toEqual([]); });

test('TC-GRC-001 / ITM-015 แก้ทุก field + หมายเหตุ + ส่วนลด/VAT → บันทึกร่าง → เปิดใหม่ค่าครบ สถานะยังรอตรวจสอบ ไม่มี GR', async ({ request }) => {
  const edit = { qty: '10', free: '1', price: '160.5', lot: 'LOT-QA-01', mfg: '2025-01-01', exp: '2031-01-01' };
  await setValue('input-item-qty', edit.qty);
  await setValue('input-item-free-qty', edit.free);
  await setValue('input-item-price', edit.price);
  await setValue('input-item-lot', edit.lot);
  await setValue('input-item-mfg', edit.mfg);
  await setValue('input-item-exp', edit.exp);
  await setValue('textarea-notes-internal', 'บันทึกภายใน QA');
  await setValue('textarea-notes-receipt', 'หมายเหตุใบรับ QA');
  await t('btn-vat-mode-include').click();
  await setValue('input-summary-discount-value', '50');
  await saveAndReopen();

  await expect(t('input-item-qty')).toHaveValue(edit.qty);
  await expect(t('input-item-free-qty')).toHaveValue(edit.free);
  await expect(t('input-item-price')).toHaveValue(edit.price);
  await expect(t('input-item-lot')).toHaveValue(edit.lot);
  await expect(t('input-item-mfg')).toHaveValue(edit.mfg);
  await expect(t('input-item-exp')).toHaveValue(edit.exp);
  await expect.soft(t('textarea-notes-internal')).toHaveValue('บันทึกภายใน QA');
  await expect.soft(t('textarea-notes-receipt')).toHaveValue('หมายเหตุใบรับ QA');
  await expect.soft(t('btn-vat-mode-include')).toHaveClass(/active/);
  await expect.soft(t('input-summary-discount-value')).toHaveValue('50');
  await expect(t('ocr-verif-status-badge')).toContainText('รอตรวจสอบ');
  const d = await getDoc(request);
  expect(d.status).toBe('READY');
  expect(d.goods_receipt_id).toBeNull();
  expect(d.draft_saved_at).toBeTruthy();
});

test('TC-SUP-011/012b บันทึกร่างโดยยังไม่ resolve supplier → เปิดใหม่ต้องยังเป็น MISMATCH', async ({ request }) => {
  await reset(request); // supplier = รายการแรก (TR company) ≠ ผู้จำหน่ายในเอกสาร (DKSH)
  await open();
  expect((await getDoc(request)).supplier_id).toBe(baseSupplierId);
  await expect(t('ocr-supplier-name-ocr')).toHaveText(G.header.supplierName);
  await expect(t('ocr-supplier-mismatch-badge'), 'supplier ในระบบไม่ตรงเอกสาร แต่บันทึกร่างแล้ว badge หาย').toBeVisible();
  await expect(t('ocr-action-reason')).toContainText('ผู้จัดจำหน่ายไม่ตรงกับเอกสาร');
});

test('TC-SUP-009 / SUP-012 เลือกผู้จัดจำหน่ายจากระบบ → บันทึกร่าง → เปิดใหม่ยังเป็นค่าที่เลือก ไม่กลับเป็น MISMATCH', async () => {
  await t('btn-choose-supplier').click();
  const item = page.locator('[data-testid^="ocr-supplier-item-"]').nth(1);
  const name = (await item.innerText()).split('\n')[0].trim();
  await item.getByTestId('btn-select-supplier').click();
  await saveAndReopen();
  await expect(t('ocr-supplier-name-sys')).toHaveText(name);
  await expect(t('ocr-supplier-mismatch-badge')).toHaveCount(0);
  await expect(t('ocr-action-reason')).not.toContainText('ผู้จัดจำหน่ายไม่ตรงกับเอกสาร');
});

test('TC-SUP-014 แก้ข้อมูลหัวเอกสาร (เลขใบกำกับ, วันที่, PO) → บันทึกร่าง → ค่าที่แก้ยังอยู่ / Tax ID, ที่อยู่ เป็น readonly', async () => {
  // Tax ID / ที่อยู่ มาจากผู้จัดจำหน่ายที่เลือก — แก้บนหน้านี้ไม่ได้ (readonly) และไม่อยู่ใน payload บันทึกร่าง
  await expect(t('input-header-tax-id')).toHaveAttribute('readonly', /.*/);
  await expect(t('input-header-address')).toHaveAttribute('readonly', /.*/);
  const edit: Record<string, string> = {
    'input-header-invoice-number': 'INV-QA-001', 'input-header-invoice-date': '2025-09-20', 'input-header-po-number': 'PO-QA-001',
  };
  for (const [id, v] of Object.entries(edit)) await setValue(id, v);
  await saveAndReopen();
  for (const [id, v] of Object.entries(edit)) await expect.soft(t(id), id).toHaveValue(v);
});

test('TC-ITM-008b จับคู่สินค้า → บันทึกร่าง → เปิดใหม่ยังจับคู่อยู่ (สถานะพร้อมแล้ว)', async () => {
  await t('btn-map-item').click();
  await t('input-mapping-search').fill('คาลาไมน์');
  const card = page.locator('[data-testid^="ocr-mapping-product-card-"]').first();
  const picked = (await card.innerText()).split(':')[1].split('หน่วย')[0].trim();
  await card.getByTestId('btn-select-product-match').click();
  await saveAndReopen();
  await expect(t('ocr-item-status')).toHaveText('พร้อมแล้ว');
  await expect(t('ocr-item-row-0')).toContainText(picked);
  await expect(t('ocr-items-summary')).toContainText('จับคู่แล้ว 1');
});

test('TC-ITM-021b / ITM-022b เพิ่มรายการ → บันทึก → มี 2 แถว / ลบ → บันทึก → เหลือ 1 แถว', async () => {
  const before = await rows().count();
  await t('btn-add-item').click();
  await setValue('input-item-qty', '3', before);
  await saveAndReopen();
  await expect(rows()).toHaveCount(before + 1);
  await page.getByTestId('btn-remove-item').nth(before).click();
  await page.getByRole('button', { name: 'ยืนยันลบรายการ' }).click();
  await saveAndReopen();
  await expect(rows()).toHaveCount(before);
});

test('TC-LOG-002 หมายเหตุยาว 1,000 ตัวอักษร → บันทึกได้และแสดงครบ (หรือมี maxlength ชัดเจน)', async () => {
  const max = Number(await t('textarea-notes-receipt').getAttribute('maxlength')) || 0;
  const long = 'ก'.repeat(max ? Math.min(max, 1000) : 1000);
  await setValue('textarea-notes-receipt', long);
  await saveAndReopen();
  await expect(t('textarea-notes-receipt')).toHaveValue(long);
});

test('TC-LOG-003 หมายเหตุมี HTML/script → บันทึกแล้วแสดงเป็นข้อความ ไม่ execute', async () => {
  let dialog = false;
  page.on('dialog', d => { dialog = true; d.dismiss(); });
  const xss = `<img src=x onerror=alert(1)><script>alert(2)</script>`;
  await setValue('textarea-notes-internal', xss);
  await setValue('textarea-notes-receipt', xss);
  await saveAndReopen();
  await expect(t('textarea-notes-internal')).toHaveValue(xss);
  await page.waitForTimeout(1000);
  expect(dialog, 'ไม่มี alert จาก XSS').toBe(false);
});

test('TC-LOG-005b บันทึกร่าง → activity log มีรายการ "บันทึกร่าง" พร้อมผู้ทำและเวลา', async () => {
  const count = await page.locator('[data-testid^="ocr-activity-item-"]').count();
  await setValue('input-item-lot', `LOT-${Date.now() % 10000}`);
  await saveAndReopen();
  const items = page.locator('[data-testid^="ocr-activity-item-"]');
  await expect(items).toHaveCount(count + 1);
  await expect(items.first()).toContainText(/บันทึกข้อมูลฉบับร่าง|บันทึกร่าง/);
  await expect(items.first()).toContainText(/\d{2}\/\d{2}\/25\d{2} \d{2}:\d{2}/);
});

test('TC-LOG-007 activity log แก้/ลบผ่าน API ไม่ได้ (append-only)', async ({ request }) => {
  const before = (await getDoc(request)).histories as any[];
  await putDoc(request, { ...baseline(await getDoc(request)), histories: [] });
  for (const m of ['delete', 'put'] as const) {
    const r = await request[m](`${OCR_API}/documents/${docId}/histories/${before[0].id}`, { headers: auth(), data: { action: 'X' } });
    expect.soft(r.status(), `${m.toUpperCase()} /histories/{id}`).toBeGreaterThanOrEqual(400);
  }
  const after = (await getDoc(request)).histories as any[];
  const keep = (h: any) => ({ id: h.id, action: h.action, created_at: h.created_at });
  expect(after.filter(h => before.some(b => b.id === h.id)).map(keep), 'log เดิมต้องไม่ถูกแก้/ลบ').toEqual(before.map(keep));
});

test('TC-GRC-003 สองแท็บแก้เอกสารเดียวกัน → ไม่เกิดข้อมูลผสมกันเงียบ ๆ (แจ้ง conflict หรือ last-write-wins ทั้งชุด)', async ({ browser, request }) => {
  await reset(request);
  await open();
  const ctx2 = await browser.newContext({ baseURL: 'https://app-stg.arincare.com', userAgent: DESKTOP_UA, storageState: await page.context().storageState() });
  const p2 = await ctx2.newPage();
  await p2.route(/api-stg\.arincare\.com.*\/v2\/logs/, r => r.fulfill({ status: 200, body: '{}' }));
  await p2.goto(`/companies/goods-receipts/ocr/${docId}`, { waitUntil: 'networkidle' }).catch(() => {});
  await expect(p2.getByTestId('ocr-verification-view')).toBeVisible();

  await setValue('input-item-qty', '5');               // แท็บ A แก้จำนวน → บันทึก
  await saveAndReopen();
  const pr = p2.getByTestId('input-item-price');       // แท็บ B (ข้อมูลเก่า) แก้ราคา → บันทึก
  await pr.fill('100'); await pr.blur();
  const [res2] = await Promise.all([
    p2.waitForResponse(r => r.url().endsWith(`/ocr-gr/documents/${docId}`) && r.request().method() === 'PUT'),
    p2.getByTestId('btn-save-draft').click(),
  ]);
  const item = (await getDoc(request)).items.find((i: any) => i.name_ocr)!;
  console.log(`B save → ${res2.status()}; final qty=${item.quantity} price=${item.price}`);
  if (res2.status() === 200) {
    // last-write-wins: ต้องเป็นค่าของ B ทั้งชุด (qty 12 เดิมของ B + price 100) — ไม่ใช่ qty 5 ของ A ปนกับ price 100 ของ B
    expect({ qty: item.quantity, price: item.price }).toEqual({ qty: G.items[0].qty, price: 100 });
    test.info().annotations.push({ type: 'behavior', description: 'last-write-wins โดยไม่แจ้งเตือน — การแก้ของแท็บ A หายเงียบ ๆ' });
  } else {
    expect(res2.status(), 'แจ้ง conflict').toBe(409);
  }
  await ctx2.close();
});

test('[Duplicate] เอกสารเลขบิลซ้ำกับใบอื่น → หน้าตรวจสอบแจ้งเตือนเอกสารซ้ำ', async ({ request }) => {
  const d = await getDoc(request);
  test.skip(!d.duplicate_invoice?.is_duplicate, 'เอกสารนี้ไม่ซ้ำ');
  await expect(page.getByText(/พบเอกสารเลขที่/).first()).toBeVisible();
  await expect(page.getByText(/พบเอกสารเลขที่/).first()).toContainText(G.header.docNo);
  await expect.soft(page.getByText(/พบเอกสารเลขที่/).first(), 'อ้างอิงเลขเอกสารรูปแบบ DOC-YYYYMMDD-NNN').toContainText(/DOC-\d{8}-\d{3}/);
});

test('[API validation] บันทึกร่างด้วยค่าผิด (จำนวนติดลบ, VAT ติดลบ, ส่วนลดติดลบ, MFG > EXP) → server ต้องปฏิเสธ (422)', async ({ request }) => {
  const base = baseline(await getDoc(request));
  const bad: Record<string, object> = {
    'quantity -1': { ...base, items: [{ ...base.items[0], quantity: -1 }] },
    'price -10': { ...base, items: [{ ...base.items[0], price: -10 }] },
    'vat_rate -5': { ...base, vat_rate: -5 },
    'vat_rate 150': { ...base, vat_rate: 150 },
    'discount -100': { ...base, discount: -100 },
    'mfg > exp': { ...base, items: [{ ...base.items[0], mfg_date: '2031-01-01', exp_date: '2030-03-14' }] },
  };
  for (const [name, body] of Object.entries(bad)) {
    const r = await putDoc(request, body);
    expect.soft(r.status(), `${name} → ${r.status()} ${(await r.text()).slice(0, 120)}`).toBe(422);
  }
  await reset(request);
});
