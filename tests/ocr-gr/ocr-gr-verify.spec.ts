/**
 * OCR GR — หน้าตรวจสอบเอกสาร /companies/goods-receipts/ocr/{id} (กลุ่ม 1: ไม่บันทึกข้อมูล)
 * ใช้เอกสาร DKSH (IMG_5053) สถานะ READY ของร้านทดสอบ — เทียบค่ากับ test-data/ocr-gr/golden.json
 *
 * ทุกเทสบล็อก request ที่เขียนข้อมูล (POST/PUT/PATCH/DELETE ไป api-stg) และ fail ถ้ามีการพยายามเขียน
 * → แก้ค่าบนหน้าจอได้ แต่ไม่มีอะไรถูกบันทึก (บันทึกร่าง / สร้าง GR อยู่ในกลุ่ม 2–3)
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-verify.spec.ts --project=chromium
 * เตรียมเอกสาร: OCR_UPLOAD=1 OCR_SUPPLIERS=DKSH npx playwright test tests/ocr-gr/ocr-gr-upload.spec.ts (1 เครดิต)
 */
import { test, expect, Page, Locator } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { OcrGrPage, DESKTOP_UA, COMPANY_SLUG, API_BASE, apiToken, apiDocs } from '../../pages/OcrGrPage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/golden.json'), 'utf8')).DKSH;
const ITEM = G.items[0];

test.use({ userAgent: DESKTOP_UA });

/** "฿1,992.24" → 1992.24 */
const money = (s: string) => Number(s.replace(/[^\d.-]/g, ''));
const r2 = (n: number) => Math.round(n * 100) / 100;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const monthsFromNow = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() + m); return ymd(d); };

let docId = 0;
let writes: string[] = [];
let page: Page;
const t = (id: string) => page.getByTestId(id);
const rows = () => page.locator('[data-testid^="ocr-item-row-"]');
const calc = async () => ({
  subtotal: money(await t('ocr-summary-subtotal-calc').innerText()),
  vat: money(await t('ocr-summary-vat-calc').innerText()),
  grand: money(await t('ocr-summary-grandtotal-calc').innerText()),
  toSave: money(await t('ocr-step-summary-summary').innerText()),
});
async function setValue(loc: Locator, v: string) { await loc.fill(v); await loc.blur(); }
const errorClass = /input-validate-error/;
const validationToast = () => page.locator('.toast, .alert').filter({ hasText: 'กรุณาตรวจสอบข้อมูลที่ยังไม่ครบถ้วน' });

test.beforeAll(async ({ request }) => {
  const docs = await apiDocs(request, await apiToken(request));
  // ใช้ใบที่ id ต่ำสุด — ใบอื่นของ DKSH ถูก ocr-gr-verify-draft.spec.ts ใช้บันทึกร่าง
  docId = Math.min(...docs.filter(d => d.status === 'READY' && d.doc_no_ocr === G.header.docNo).map(d => d.id), Infinity);
  if (!Number.isFinite(docId)) docId = 0;
});

test.beforeEach(async ({ page: p }) => {
  test.skip(!docId, `ไม่มีเอกสาร DKSH (${G.header.docNo}) สถานะ READY — อัปโหลดด้วย ocr-gr-upload.spec.ts ก่อน`);
  page = p;
  writes = [];
  await page.route(/api-stg\.arincare\.com/, r => {
    const req = r.request();
    if (['GET', 'OPTIONS', 'HEAD'].includes(req.method())) return r.continue();
    if (req.url().includes('/v2/logs')) return r.fulfill({ status: 200, body: '{}' }); // analytics log ของเว็บ
    writes.push(`${req.method()} ${req.url()}`);
    return r.abort();
  });
  const ocr = new OcrGrPage(page);
  await ocr.login();
  await ocr.gotoDoc(docId);
  await expect(t('ocr-verification-view')).toBeVisible();
  await expect(t('ocr-verif-status-badge')).toContainText('รอตรวจสอบ');
});

test.afterEach(() => {
  expect(writes, 'กลุ่ม 1 ต้องไม่มี request เขียนข้อมูล').toEqual([]);
});

// ───────────────────────── 3.5 ผู้จัดจำหน่าย / หัวเอกสาร ─────────────────────────
test.describe('3.5 Supplier & header', () => {
  test('TC-SUP-001b viewer: ซูม 25%–400%, หมุน, รีเซ็ตกลับ 100%', async () => {
    await expect(t('ocr-scanned-img')).toBeVisible();
    await expect(t('ocr-image-error-state')).toHaveCount(0);
    for (let i = 0; i < 20; i++) await t('btn-zoom-out').click();
    await expect(t('ocr-zoom-label')).toHaveText('25%');
    for (let i = 0; i < 40; i++) await t('btn-zoom-in').click();
    await expect(t('ocr-zoom-label')).toHaveText('400%');
    await t('btn-rotate-doc').click();
    await t('btn-reset-zoom').click();
    await expect(t('ocr-zoom-label')).toHaveText('100%');
    await expect(t('ocr-form-panel')).toBeVisible(); // ฟอร์มฝั่งขวาไม่หาย
  });

  test('TC-SUP-005 supplier ที่เลือกตอนอัปโหลดไม่ตรงเอกสาร → badge MISMATCH แสดงทั้งค่าที่เลือกและค่าจาก OCR', async () => {
    await expect(t('ocr-supplier-card')).toHaveClass(/card-mismatch/);
    await expect(t('ocr-supplier-name-ocr')).toHaveText(G.header.supplierName);
    await expect(t('ocr-supplier-name-sys')).not.toHaveText('');
    await expect(t('ocr-supplier-mismatch-badge')).toHaveText(/MISMATCH|ไม่ตรงกัน/);
    await expect(t('ocr-action-reason')).toContainText('ผู้จัดจำหน่ายไม่ตรงกับเอกสาร');
  });

  test('TC-SUP-010 "ใช้ค่าจาก OCR" แต่ Tax ID ไม่มีใน master → ค้นด้วย Tax ID แล้วให้เลือกจากระบบ (ไม่ใช้ชื่อ text ตรง ๆ)', async () => {
    const [req] = await Promise.all([
      page.waitForRequest(r => r.url().includes('/ocr-gr/suppliers?') && r.url().includes(G.header.supplierTaxId)),
      t('btn-use-ocr-supplier').click(),
    ]);
    expect(req.url()).toContain(`/companies/${COMPANY_SLUG}/`);
    await expect(t('ocr-supplier-modal-title')).toContainText('เลือกผู้จัดจำหน่าย');
    await expect(t('ocr-supplier-modal-doc-hint')).toContainText(G.header.supplierTaxId);
    await expect(t('tab-supplier-create')).toBeVisible();
    await t('btn-close-supplier-modal').click();
    await expect(t('ocr-supplier-mismatch-badge')).toBeVisible(); // ยังไม่ resolve
  });

  test('TC-SUP-009 "เปลี่ยนผู้จัดจำหน่าย" → เลือกจากระบบ → resolve แล้ว badge หาย', async () => {
    await t('btn-choose-supplier').click();
    const item = page.locator('[data-testid^="ocr-supplier-item-"]').nth(1);
    const name = (await item.innerText()).split('\n')[0].trim();
    await item.getByTestId('btn-select-supplier').click();
    await expect(t('ocr-supplier-name-sys')).toHaveText(name);
    await expect(t('ocr-supplier-card')).not.toHaveClass(/card-mismatch/);
    await expect(t('ocr-supplier-match-label')).toContainText('เลือกผู้จัดจำหน่ายแล้ว');
    await expect(t('ocr-action-reason')).not.toContainText('ผู้จัดจำหน่ายไม่ตรงกับเอกสาร');
  });

  test('TC-SUP-013 ย่อ/ขยายข้อมูลหัวเอกสาร และค่าตรงต้นฉบับ (golden)', async () => {
    await expect(t('input-header-tax-id')).toHaveValue(G.header.supplierTaxId);
    await expect(t('input-header-invoice-number')).toHaveValue(G.header.docNo);
    await expect(t('input-header-invoice-date')).toHaveValue(G.header.docDate);
    await expect(t('input-header-po-number')).toHaveValue(G.header.poNo);
    await expect(t('input-header-address')).toHaveValue(new RegExp(G.header.address.slice(0, 20)));
    await t('btn-toggle-header-details').click();
    await expect(t('ocr-supplier-expanded-panel')).toBeHidden();
    await expect(t('btn-toggle-header-details')).toContainText('ดูข้อมูลหัวเอกสาร');
    await t('btn-toggle-header-details').click();
    await expect(t('ocr-supplier-expanded-panel')).toBeVisible();
  });
});

// ───────────────────────── 3.6 รายการสินค้า ─────────────────────────
test.describe('3.6 Items', () => {
  test('TC-ITM-001 แถวสินค้าแสดงค่าจากเอกสาร (OCR) ตรง golden', async () => {
    await expect(rows()).toHaveCount(G.items.length);
    await expect(t('ocr-item-ocr-name')).toHaveText(ITEM.name);
    await expect(t('ocr-item-ocr-code')).toHaveText(ITEM.code);
    await expect(t('input-item-qty')).toHaveValue(String(ITEM.qty));
    await expect(t('input-item-free-qty')).toHaveValue(String(ITEM.free));
    await expect(t('select-item-unit')).toHaveValue(ITEM.unit);
    await expect(t('input-item-price')).toHaveValue(String(ITEM.price));
    await expect(t('input-item-lot')).toHaveValue(ITEM.lot);
    await expect(t('input-item-exp')).toHaveValue(ITEM.exp);
  });

  test('TC-ITM-006 / ITM-032 สินค้าที่ยังไม่จับคู่ → "ต้องจับคู่สินค้า" และสรุปนับถูก', async () => {
    await expect(t('ocr-item-status')).toHaveText('ต้องจับคู่สินค้า');
    await expect(t('btn-map-item')).toContainText('เลือกสินค้าในระบบ');
    await expect(t('ocr-items-summary')).toContainText(`ทั้งหมด ${G.items.length} รายการ`);
    await expect(t('ocr-items-summary')).toContainText('จับคู่แล้ว 0');
    await expect(t('ocr-items-summary')).toContainText('ต้องจับคู่ 1');
  });

  test('TC-ITM-008 / ITM-010 ค้นหาสินค้าในร้าน → เลือก → สถานะ "พร้อมแล้ว" สรุปและ log อัปเดต', async () => {
    await t('btn-map-item').click();
    await expect(t('ocr-scanned-name')).toContainText(ITEM.name);
    const [req] = await Promise.all([
      page.waitForRequest(r => r.url().includes('/products?') && r.url().includes('product_keyword=')),
      t('input-mapping-search').fill('คาลาไมน์'),
    ]);
    expect(req.url(), 'ค้นจาก product master ของร้านตัวเอง').toContain(`/companies/${COMPANY_SLUG}/products`);
    const card = page.locator('[data-testid^="ocr-mapping-product-card-"]').first();
    await expect(card).toBeVisible();
    const picked = (await card.innerText()).split(':')[1].split('หน่วย')[0].trim();
    await card.getByTestId('btn-select-product-match').click();
    await expect(t('ocr-item-status')).toHaveText('พร้อมแล้ว');
    await expect(t('ocr-item-row-0')).toContainText(picked);
    await expect(t('ocr-items-summary')).toContainText('จับคู่แล้ว 1');
    await expect(t('ocr-activity-item-0')).toContainText('จับคู่สินค้า');
  });

  test('TC-ITM-009 ค้นหาไม่พบ → "ไม่พบรายการสินค้า" และมีแท็บสร้างสินค้าใหม่ / ไม่จับคู่', async () => {
    await t('btn-map-item').click();
    await t('input-mapping-search').fill('zzzz-not-found-' + Date.now());
    await expect(t('ocr-mapping-empty')).toContainText('ไม่พบรายการสินค้า');
    await expect(t('tab-mapping-create')).toBeVisible();
    await expect(t('btn-unmatch-product')).toBeVisible();
    await t('btn-close-mapping-footer').click();
    await expect(t('ocr-mapping-title')).toBeHidden();
  });

  test('TC-ITM-014 ฟอร์มสร้างสินค้าใหม่ pre-fill ชื่อ/บาร์โค้ด/ราคาจาก OCR (ไม่กดบันทึก)', async () => {
    await t('btn-map-item').click();
    await t('tab-mapping-create').click();
    await expect(t('input-new-product-name')).toHaveValue(ITEM.name);
    await expect(t('input-new-product-barcode')).toHaveValue(ITEM.code);
    await expect(t('input-new-product-price')).toHaveValue(String(ITEM.price));
    await expect(t('btn-submit-create-product')).toBeVisible();
    await t('btn-close-mapping-modal').click();
  });

  test('ITM "ไม่จับคู่สินค้านี้" → สถานะไม่นำเข้า และไม่นับในยอด', async () => {
    await t('btn-map-item').click();
    await t('btn-unmatch-product').click();
    await expect(t('ocr-item-status')).toHaveText('ไม่นำเข้า');
    await expect(t('ocr-items-summary')).toContainText('ไม่นำเข้า 1');
    expect((await calc()).subtotal).toBe(0);
  });

  test('TC-ITM-016 จำนวนซื้อ 0 / ติดลบ → error, ตัวอักษรพิมพ์ไม่ได้', async () => {
    const qty = t('input-item-qty');
    await expect(qty).toHaveAttribute('type', 'number');
    for (const v of ['0', '-1']) {
      await setValue(qty, v);
      await expect(qty, `qty=${v}`).toHaveClass(errorClass);
    }
    await setValue(qty, '1.5');
    await expect(qty).not.toHaveClass(errorClass);
  });

  test('TC-ITM-017 จำนวนแถม ติดลบ → error / 0 ใช้ได้', async () => {
    const free = t('input-item-free-qty');
    await setValue(free, '-5');
    await expect(free).toHaveClass(errorClass);
    await setValue(free, '0');
    await expect(free).not.toHaveClass(errorClass);
  });

  test('TC-ITM-019 ราคาซื้อ ติดลบ → error / 0 ใช้ได้', async () => {
    const price = t('input-item-price');
    await setValue(price, '-10');
    await expect(price).toHaveClass(errorClass);
    await setValue(price, '0');
    await expect(price).not.toHaveClass(errorClass);
  });

  test('TC-ITM-020 หลังจับคู่สินค้า → dropdown หน่วยแสดงเฉพาะหน่วยของสินค้านั้น / การ์ดจับคู่แสดงหน่วยจริงของสินค้า', async ({ request }) => {
    await t('btn-map-item').click();
    await t('input-mapping-search').fill('คาลาไมน์');
    const card = page.locator('[data-testid^="ocr-mapping-product-card-"]').first();
    const cardText = (await card.innerText()).replace(/\s+/g, ' ');
    const code = cardText.match(/(PC[OU]\d+)/)![1];
    const cardUnit = cardText.match(/หน่วย:\s*(\S+)/)![1];
    // หน่วยจริงจากข้อมูลสินค้า (การ์ดแสดง "กล่อง" ทุกสินค้า — BUG-OCR-40)
    const token = await apiToken(request);
    const r = await (await request.get(`${API_BASE}/v3/companies/${COMPANY_SLUG}/products?page=0&product_keyword=${code}&is_all=1&is_active=0&is_not_active=0&is_deprecated=1&form_page=product_list`,
      { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })).json();
    const units = [...new Set(((r.data?.data ?? r.data ?? []).find((p: any) => p.reference_code === code)?.units ?? []).map((u: any) => u.name as string))];
    console.log(`${code}: หน่วยในข้อมูลสินค้า = ${units.join(', ')} | การ์ดแสดง "${cardUnit}"`);
    expect.soft(units, `การ์ดจับคู่แสดงหน่วย "${cardUnit}" แต่สินค้า ${code} มีหน่วย ${units.join(', ')}`).toContain(cardUnit);
    await card.getByTestId('btn-select-product-match').click();
    const options = (await t('select-item-unit').locator('option:not([value=""])').allInnerTexts()).map(o => o.trim());
    expect(options.length, `สินค้า ${code} มีหน่วย ${units.join(', ')} แต่ dropdown มี ${options.length} หน่วย`).toBeLessThanOrEqual(units.length);
    for (const u of units) expect(options).toContain(u);
  });

  test('TC-ITM-021 เพิ่มสินค้ารับเข้า → แถวใหม่ "สินค้ากรอกเอง" สรุปอัปเดต', async () => {
    await t('btn-add-item').click();
    await expect(rows()).toHaveCount(G.items.length + 1);
    await expect(t('ocr-items-summary')).toContainText(`ทั้งหมด ${G.items.length + 1} รายการ`);
    await expect(t('ocr-items-summary')).toContainText('สินค้ากรอกเอง 1');
  });

  test('TC-ITM-022 ลบรายการ → มี confirm; ยกเลิกแล้วแถวยังอยู่ / ยืนยันแล้วแถวหาย ยอดอัปเดต', async () => {
    await t('btn-add-item').click();
    await expect(rows()).toHaveCount(2);
    const cancel = page.getByRole('button', { name: 'ยกเลิก', exact: true }).and(page.locator(':not([data-testid="btn-cancel-verif"])'));
    await page.getByTestId('btn-remove-item').nth(1).click();
    await expect(page.getByText('ยืนยันการลบรายการสินค้า')).toBeVisible();
    await cancel.click();
    await expect(rows()).toHaveCount(2);
    await page.getByTestId('btn-remove-item').nth(1).click();
    await page.getByRole('button', { name: 'ยืนยันลบรายการ' }).click();
    await expect(rows()).toHaveCount(1);
    await expect(t('ocr-items-summary')).toContainText('ทั้งหมด 1 รายการ');
  });

  test('TC-ITM-023 ลบรายการทั้งหมดแล้วกดยืนยัน → สร้าง GR ไม่ได้ มีข้อความแจ้ง', async () => {
    await t('btn-remove-item').click();
    await page.getByRole('button', { name: 'ยืนยันลบรายการ' }).click();
    await expect(rows()).toHaveCount(0);
    await t('btn-confirm-gr').click();
    await expect(validationToast()).toBeVisible();
  });

  test('TC-ITM-025/026/027/031 วันหมดอายุ: หมดแล้ว=แดง / < 12 เดือน=เตือน / ปกติ=ไม่เตือน / ปีผิดปกติ=เตือน', async () => {
    const exp = t('input-item-exp');
    const row = t('ocr-item-row-0');
    await setValue(exp, '2020-01-01');
    await expect(exp).toHaveClass(/input-exp-expired/);
    await expect(row).toContainText('หมดอายุแล้ว');
    await setValue(exp, monthsFromNow(6));
    await expect(exp).toHaveClass(/input-exp-warning/);
    await expect(row).toContainText('จะหมดอายุภายใน 12 เดือน');
    await setValue(exp, monthsFromNow(18));
    await expect(exp).not.toHaveClass(/input-exp-(expired|warning)/);
    await setValue(exp, monthsFromNow(12 * 25));
    await expect(row).toContainText('ปีวันหมดอายุผิดปกติ');
  });

  test('TC-ITM-028 วันที่ผลิต > วันหมดอายุ → error และสร้าง GR ไม่ได้', async () => {
    await setValue(t('input-item-mfg'), '2031-01-01'); // EXP = 2030-03-14
    await expect(t('input-item-mfg')).toHaveClass(errorClass);
  });

  test('TC-ITM-033 แก้จำนวน → ราคารวม/VAT/ยอดสุทธิอัปเดตทันที', async () => {
    await setValue(t('input-item-qty'), '10');
    const c = await calc();
    expect(c.subtotal).toBe(r2(10 * ITEM.price));
    expect(c.vat).toBe(r2(c.subtotal * G.vatRate));
    expect(c.grand).toBe(r2(c.subtotal + c.vat));
    expect(c.toSave).toBe(c.grand);
  });
});

// ───────────────────────── 3.7 สรุปยอด ─────────────────────────
test.describe('3.7 Summary & Reconciliation', () => {
  test('TC-REC-001 / REC-012 ยอดตามเอกสาร vs คำนวณ ตรง golden และไม่มีกล่องเตือน', async () => {
    expect(money(await t('ocr-summary-subtotal-ocr').innerText())).toBe(G.summary.total);
    expect(money(await t('ocr-summary-vat-ocr').innerText())).toBe(G.summary.vat);
    expect(money(await t('ocr-summary-grandtotal-ocr').innerText())).toBe(G.summary.net);
    expect(money(await t('ocr-summary-discount-ocr').innerText())).toBe(G.summary.discount);
    const c = await calc();
    expect(c).toEqual({ subtotal: G.summary.total, vat: G.summary.vat, grand: G.summary.net, toSave: G.summary.net });
    await expect(t('ocr-step-summary')).not.toContainText('ยอดไม่ตรงกับเอกสาร');
  });

  test('TC-REC-002/003/004 โหมด VAT แยก / รวม / ไม่มี', async () => {
    const sub = G.summary.total;
    await t('btn-vat-mode-include').click();
    expect(await calc()).toMatchObject({ vat: r2(sub * 7 / 107), grand: sub });
    await t('btn-vat-mode-none').click();
    expect(await calc()).toMatchObject({ vat: 0, grand: sub });
    await t('btn-vat-mode-exclude').click();
    expect(await calc()).toMatchObject({ vat: G.summary.vat, grand: G.summary.net });
  });

  test('TC-REC-005 แก้อัตรา VAT 10% / 0%', async () => {
    const sub = G.summary.total;
    await setValue(t('input-summary-vat-rate'), '10');
    expect(await calc()).toMatchObject({ vat: r2(sub * 0.1), grand: r2(sub * 1.1) });
    await setValue(t('input-summary-vat-rate'), '0');
    expect(await calc()).toMatchObject({ vat: 0, grand: sub });
  });

  test('TC-REC-006 อัตรา VAT ติดลบ / เกิน 100% → ถูกปฏิเสธ', async () => {
    for (const v of ['-5', '150']) {
      await setValue(t('input-summary-vat-rate'), v);
      const c = await calc();
      expect.soft(c.vat >= 0 && c.vat <= G.summary.total, `VAT ${v}% → VAT ${c.vat}, ยอดสุทธิ ${c.grand}`).toBe(true);
    }
  });

  test('TC-REC-008/009 ส่วนลดแบบบาท และแบบ %', async () => {
    const sub = G.summary.total;
    await setValue(t('input-summary-discount-value'), '100');
    let after = sub - 100;
    expect(await calc()).toMatchObject({ vat: r2(after * 0.07), grand: r2(after * 1.07) });
    await t('btn-discount-mode-percent').click();
    await setValue(t('input-summary-discount-value'), '10');
    after = sub * 0.9;
    const c = await calc();
    expect(c.vat).toBeCloseTo(after * 0.07, 2);
    expect(c.grand).toBeCloseTo(after * 1.07, 1);
  });

  test('TC-REC-010 ส่วนลดติดลบ / เกินยอด → ถูกปฏิเสธ และยอดสุทธิไม่ติดลบ', async () => {
    await t('btn-discount-mode-percent').click();
    await setValue(t('input-summary-discount-value'), '-5');
    expect.soft((await calc()).grand, 'ส่วนลด -5% ต้องไม่ทำให้ยอดสูงกว่าไม่มีส่วนลด').toBeLessThanOrEqual(G.summary.net);
    await setValue(t('input-summary-discount-value'), '150');
    expect((await calc()).grand, 'ส่วนลด 150%').toBeGreaterThanOrEqual(0);
    await t('btn-discount-mode-amount').click();
    await setValue(t('input-summary-discount-value'), '99999');
    expect((await calc()).grand, 'ส่วนลด ฿99,999').toBeGreaterThanOrEqual(0);
  });

  test('TC-REC-013 / REC-015 ยอดคำนวณไม่ตรงเอกสาร → กล่องเตือนพร้อมผลต่าง / แก้กลับแล้วเตือนหาย', async () => {
    await setValue(t('input-item-qty'), String(ITEM.qty - 1));
    const c = await calc();
    const box = t('ocr-step-summary');
    await expect(box).toContainText('ยอดไม่ตรงกับเอกสาร');
    await expect(box).toContainText(`ผลต่าง: ฿${r2(G.summary.net - c.grand).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
    await setValue(t('input-item-qty'), String(ITEM.qty));
    await expect(box).not.toContainText('ยอดไม่ตรงกับเอกสาร');
  });
});

// ───────────────────────── 3.8 / 3.9 ปุ่มยืนยัน, หมายเหตุ, log ─────────────────────────
test.describe('3.8 Actions / 3.9 Notes & Log', () => {
  test('TC-GRC-006/007 กดยืนยันขณะ supplier MISMATCH + สินค้ายังไม่จับคู่ → ไม่สร้าง GR แจ้งทั้งสองเรื่อง', async () => {
    await t('btn-confirm-gr').click();
    const toast = validationToast();
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('ผู้จัดจำหน่ายไม่ตรงกับเอกสาร');
    await expect(toast).toContainText('แถวที่ 1');
    await expect(page).toHaveURL(new RegExp(`/ocr/${docId}$`));
  });

  test('TC-GRC-004 แก้ข้อมูลแล้วกด "กลับไปรายการ" / "ยกเลิก" → เตือนว่ามีการเปลี่ยนแปลงที่ยังไม่บันทึก', async () => {
    let dialog = '';
    page.on('dialog', d => { dialog = d.message(); d.dismiss(); });
    await setValue(t('input-item-qty'), '5');
    await t('btn-back-to-list').click();
    await page.waitForTimeout(1000);
    expect(dialog || (await page.getByText(/ยังไม่ได้บันทึก|ยังไม่บันทึก/).count()) > 0 || page.url().includes(`/ocr/${docId}`),
      `ออกจากหน้าได้ทันทีโดยไม่เตือน → ${page.url()}`).toBeTruthy();
  });

  test('TC-LOG-004 แท็กด่วน → เพิ่มในบันทึกภายใน, กดซ้ำไม่เพิ่มซ้ำ', async () => {
    await t('btn-quick-tag-promo').click();
    await t('btn-quick-tag-promo').click();
    await t('btn-quick-tag-verified').click();
    await expect(t('textarea-notes-internal')).toHaveValue('[โปรโมชั่น] [ตรวจสอบแล้ว]');
    await expect(t('textarea-notes-receipt')).toHaveValue('');
  });

  test('TC-LOG-005 ประวัติการดำเนินการ: อัปโหลด → ประมวลผลเสร็จ → จับคู่อัตโนมัติ ล่าสุดอยู่บน เวลาไทย พ.ศ.', async () => {
    const items = page.locator('[data-testid^="ocr-activity-item-"]');
    const texts = await items.allInnerTexts();
    expect(texts.length).toBeGreaterThanOrEqual(3);
    // 3 เหตุการณ์แรก (ล่างสุด) ของทุกเอกสาร
    expect(texts.at(-1)).toContain('อัปโหลดเอกสาร');
    expect(texts.at(-2)).toMatch(/ประมวลผลเอกสารเสร็จสิ้น|อ่านข้อมูลเอกสารแล้ว/);
    expect(texts.at(-3)).toContain('จับคู่สินค้าอัตโนมัติ');
    for (const txt of await items.allInnerTexts()) expect(txt).toMatch(/\d{2}\/\d{2}\/25\d{2} \d{2}:\d{2}/);
  });
});
