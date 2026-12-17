/**
 * OCR GR — ทดสอบข้ามร้าน / หลายผู้ใช้
 *   ร้าน A = Watcharin TestTest (USER = เจ้าของ, USER2 = พนักงานคลังสินค้า)
 *   ร้าน B = watcharin pharmary  (USER2 = เจ้าของ, USER ไม่ใช่สมาชิก)
 *
 * ส่วน 1 (ไม่เสียเครดิต): แยกข้อมูลระหว่างร้าน, สิทธิ์ตาม role, ผู้ใช้ 2 คนเห็นร่างเดียวกัน
 * ส่วน 2 (OCR_UPLOAD=1, เสียเครดิตร้าน B 1/ไฟล์): อัปโหลด PDF 5 บริษัท (~/Downloads/<บริษัท> - Google Drive.pdf) → OCR เทียบ pdf/golden.json
 *   เลือกบางไฟล์: OCR_PDFS=DKSH,PTN (ค่าเริ่มต้นทั้ง 5)
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-multistore.spec.ts --project=chromium
 * ต้องมี OCR_USER2_EMAIL / OCR_USER2_PASSWORD ใน .env
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { OcrGrPage, DESKTOP_UA, API_BASE, COMPANY_SLUG, STORE_NAME, USER2, STORE_B, apiToken, adminRoles, OcrDoc } from '../../pages/OcrGrPage.js';
import { ocrPdf } from '../../pages/ocrTestFiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PG = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/pdf/golden.json'), 'utf8'));
const PDFS = (process.env.OCR_PDFS ?? 'DKSH,PTN,ZUE,WTH,SMS').split(',').map(s => s.trim().toUpperCase());
const OCR_TIMEOUT = Number(process.env.OCR_TIMEOUT_SEC ?? 180) * 1000;
const ARINCARE_TAX_ID = '0225559000602';

test.use({ userAgent: DESKTOP_UA });
test.skip(!USER2.email, 'ต้องตั้ง OCR_USER2_EMAIL / OCR_USER2_PASSWORD ใน .env');

const ocrApi = (slug: string) => `${API_BASE}/v3/companies/${slug}/ocr-gr`;
const H = (token: string) => ({ Authorization: `Bearer ${token}`, Accept: 'application/json' });
async function get<T = any>(request: APIRequestContext, token: string, slug: string, p: string): Promise<T> {
  const r = await request.get(`${ocrApi(slug)}${p}`, { headers: H(token) });
  expect(r.status(), `GET ${slug}${p}`).toBe(200);
  return (await r.json()).data;
}
const docsOf = async (request: APIRequestContext, token: string, slug: string): Promise<OcrDoc[]> => {
  const d = await get(request, token, slug, '/documents?per_page=100');
  return Array.isArray(d) ? d : d.data ?? [];
};
const list = (d: any): any[] => (Array.isArray(d) ? d : d?.data ?? []);

let tokA = '';  // USER (ร้าน A)
let tokB = '';  // USER2 (ร้าน B + พนักงานร้าน A)
test.beforeAll(async ({ request }) => {
  tokA = await apiToken(request);
  tokB = await apiToken(request, USER2);
});

// ───────────────────────── ส่วน 1: ไม่เสียเครดิต ─────────────────────────
test.describe('1. แยกข้อมูลระหว่างร้าน / หลายผู้ใช้', () => {
  test('TC-LST-004 ร้านที่ยังไม่มีเอกสาร → empty state พร้อมคำแนะนำให้อัปโหลด', async ({ page, request }) => {
    test.skip((await docsOf(request, tokB, STORE_B.slug)).length > 0, 'ร้าน B มีเอกสารแล้ว');
    const ocr = new OcrGrPage(page);
    await ocr.login(USER2, STORE_B.name);
    await ocr.gotoList();
    await expect(ocr.tableBody).toContainText('ไม่มีข้อมูล');
    await expect(ocr.tableBody).toContainText('อัปโหลดใบรับสินค้า');
    await expect(ocr.uploadBtn).toBeEnabled();
  });

  // ร้านที่ทั้ง USER และ USER2 ไม่ได้เป็นสมาชิก (ตรวจจากหน้าเลือกบริษัท 2026-11-09) — ใช้แค่ GET ห้ามเขียนข้อมูลร้านคนอื่น
  // หมายเหตุ: USER เป็นสมาชิกร้าน B (watcharin pharmary) และ Arincare Pharmacy ด้วย จึงใช้ร้าน B ทดสอบ "ไม่ใช่สมาชิก" ไม่ได้
  const FOREIGN = process.env.OCR_FOREIGN_SLUG ?? 'gv02gXA302'; // บริษัทของฉัน (company 1453)

  test('TC-LST-021 / SEC-005 [Security] เรียก API ocr-gr ของร้านที่ไม่ได้เป็นสมาชิก (เปลี่ยน slug) → 403/404', async ({ request }) => {
    test.skip((await adminRoles(request, tokA)).length > 0 && (await adminRoles(request, tokB)).length > 0,
      'ทั้ง 2 บัญชีมี role ผู้ดูแลระบบ (SUPER_ADMINISTRATOR) — ต้องใช้บัญชีร้านทั่วไปที่ไม่มี role แอดมิน (ตั้ง OCR_USER2_* เป็นบัญชีนั้น)');
    for (const [who, tok] of [['USER', tokA], ['USER2', tokB]] as const) {
      const roles = await adminRoles(request, tok);
      if (roles.length) { test.info().annotations.push({ type: 'skip', description: `${who} มี role ${roles.join(', ')} — เข้าได้ทุกร้านโดยสิทธิ์ ต้องใช้บัญชีร้านทั่วไป` }); continue; }
      const docs = await request.get(`${ocrApi(FOREIGN)}/documents`, { headers: H(tok) });
      const ids: number[] = docs.status() === 200 ? list((await docs.json()).data).map((d: any) => d.id) : [];
      expect.soft([403, 404], `${who} GET foreign/documents → ${docs.status()} (เห็น ${ids.length} เอกสาร)`).toContain(docs.status());
      for (const ep of ['/credits', '/suppliers?limit=1', '/packages', '/orders', ...ids.slice(0, 2).flatMap(id => [`/documents/${id}`, `/documents/${id}/images/1`])]) {
        const r = await request.get(`${ocrApi(FOREIGN)}${ep}`, { headers: H(tok) });
        expect.soft([403, 404], `${who} GET foreign${ep} → ${r.status()}`).toContain(r.status());
      }
    }
  });

  test('TC-LST-021b ผู้ใช้ร้าน B ขอเอกสารของร้าน A ผ่าน path ร้าน B → ไม่ได้เอกสารของร้าน A', async ({ request }) => {
    const aIds = (await docsOf(request, tokA, COMPANY_SLUG)).map(d => d.id);
    for (const id of aIds.slice(0, 5)) {
      const r = await request.get(`${ocrApi(STORE_B.slug)}/documents/${id}`, { headers: H(tokB) });
      const got = r.status() === 200 ? (await r.json()).data : null;
      expect.soft(got?.company_id, `B/documents/${id} → ${r.status()} company=${got?.company_id}`).not.toBe(1469);
    }
  });

  test('TC-CRD-013 เครดิตแยกต่อร้าน: ร้าน A และ B มียอดของตัวเอง', async ({ request }) => {
    const a = await get(request, tokA, COMPANY_SLUG, '/credits');
    const b = await get(request, tokB, STORE_B.slug, '/credits');
    console.log('credits A', JSON.stringify(a), '\ncredits B', JSON.stringify(b));
    expect(b.wallet_balance, 'ร้าน B ไม่ได้ซื้อเครดิต').toBe(0);
    expect(a.wallet_balance).toBeGreaterThan(0);
    // ผู้ใช้คนเดียวกัน (USER2) เห็นเครดิตต่างกันตามร้าน
    const aByUser2 = await get(request, tokB, COMPANY_SLUG, '/credits');
    expect(aByUser2.quota_remaining, 'USER2 มองร้าน A ต้องเห็นยอดเดียวกับเจ้าของร้าน A').toBe(a.quota_remaining);
  });

  test('TC-UPL-004b dropdown ผู้จำหน่ายในร้าน B แสดงเฉพาะ supplier ของร้าน B', async ({ page, request }) => {
    const bSup = list(await get(request, tokB, STORE_B.slug, '/suppliers?limit=100')).map((s: any) => s.name.trim());
    const aSup = list(await get(request, tokA, COMPANY_SLUG, '/suppliers?limit=100')).map((s: any) => s.name.trim());
    const ocr = new OcrGrPage(page);
    await ocr.login(USER2, STORE_B.name);
    await ocr.gotoList();
    await ocr.openUploadModal(false);
    const opts = (await ocr.supplierSelect.locator('option:not([value=""])').allInnerTexts()).map(s => s.trim());
    expect(opts.sort()).toEqual([...bSup].sort());
    expect(opts.filter(o => aSup.includes(o) && !bSup.includes(o)), 'ต้องไม่มี supplier ของร้าน A').toEqual([]);
  });

  test('TC-UPL-002 พนักงานคลังสินค้า (USER2 ในร้าน A) เข้าหน้า OCR ได้ เห็นเอกสารร้าน และเปิดหน้าตรวจสอบได้', async ({ page, request }) => {
    const ready = (await docsOf(request, tokA, COMPANY_SLUG)).filter(d => d.status === 'READY').sort((a, b) => a.id - b.id)[0];
    const ocr = new OcrGrPage(page);
    await ocr.login(USER2, STORE_NAME);
    await ocr.gotoList();
    await expect(ocr.uploadBtn).toBeEnabled();
    await expect(ocr.rows.first()).toBeVisible();
    test.skip(!ready, 'ไม่มีเอกสาร READY');
    await ocr.gotoDoc(ready.id);
    await expect(page.getByTestId('ocr-verification-view')).toBeVisible();
    // บันทึก: role นี้เห็นปุ่มซื้อเครดิตด้วย — ตรวจกับ PO ว่าตั้งใจหรือไม่
    await ocr.gotoList();
    console.log('พนักงานคลังสินค้าเห็นปุ่มซื้อเครดิต =', await page.getByTestId('btn-buy-ocr-credits').isVisible());
  });

  test('TC-GRC-002 ผู้ใช้ X บันทึกร่าง → ผู้ใช้ Y (ร้านเดียวกัน) เปิดเอกสารเห็นร่างล่าสุด', async ({ page, request }) => {
    const ids = (await docsOf(request, tokA, COMPANY_SLUG)).filter(d => d.status === 'READY').map(d => d.id).sort((a, b) => a - b);
    test.skip(ids.length < 2, 'ต้องมีเอกสาร READY ใบที่ 2 (ใบของกลุ่มบันทึกร่าง)');
    const id = ids[1];
    const d = await get(request, tokA, COMPANY_SLUG, `/documents/${id}`);
    const mark = `ร่างโดยผู้ใช้ X ${Date.now() % 100000}`;
    const body = {
      supplier_id: d.supplier_id, doc_no_ocr: d.doc_no_ocr, doc_date_ocr: d.doc_date_ocr, po_no_ocr: d.po_no_ocr,
      note: '', remark: mark, discount: 0, vat: d.vat ?? 0, vat_rate: d.vat_rate ?? 7, vat_type: d.vat_type ?? 'EXCLUDE', total_amount: d.total_amount ?? 0,
      items: d.items.map((i: any) => ({ id: i.id, product_id: i.product_id, status: i.status, name_ocr: i.name_ocr, sku_ocr: i.sku_ocr, lot_no: i.lot_no,
        mfg_date: i.mfg_date, exp_date: i.exp_date, quantity: i.quantity, free_quantity: i.free_quantity, unit: i.unit, unit_id: i.unit_id, price: i.price })),
    };
    expect((await request.put(`${ocrApi(COMPANY_SLUG)}/documents/${id}`, { headers: H(tokA), data: body })).status()).toBe(200);
    const ocr = new OcrGrPage(page);
    await ocr.login(USER2, STORE_NAME);
    await ocr.gotoDoc(id);
    const both = [await page.getByTestId('textarea-notes-internal').inputValue(), await page.getByTestId('textarea-notes-receipt').inputValue()];
    expect(both.join(' | '), 'ผู้ใช้ Y เห็นข้อความที่ผู้ใช้ X บันทึกร่างไว้').toContain(mark);
    await request.put(`${ocrApi(COMPANY_SLUG)}/documents/${id}`, { headers: H(tokA), data: { ...body, remark: '' } });
  });
});

// ───────────────────────── ส่วน 2: อัปโหลด PDF ในร้าน B ─────────────────────────
test.describe('2. อัปโหลด PDF ในร้าน B → OCR', () => {
  test.skip(process.env.OCR_UPLOAD !== '1', 'เสียเครดิตร้าน B — ตั้ง OCR_UPLOAD=1 เพื่อรัน');

  for (const key of PDFS) {
    const g = PG[key];
    test.describe.serial(`PDF ${key} (${g.file})`, () => {
      let docId = 0;
      let doc: any;

      test(`TC-UPL-007b ${key}: อัปโหลด PDF → 1 หน้า 1 เครดิต หักเฉพาะร้าน B (ร้าน A ไม่เปลี่ยน)`, async ({ page, request }) => {
        const bBefore = await get(request, tokB, STORE_B.slug, '/credits');
        const aBefore = await get(request, tokA, COMPANY_SLUG, '/credits');
        test.skip(bBefore.quota_remaining < 1, 'เครดิตร้าน B หมด');
        const ocr = new OcrGrPage(page);
        await ocr.login(USER2, STORE_B.name);
        await ocr.gotoList();
        await ocr.openUploadModal();
        await ocr.selectFiles(ocrPdf(key));
        await expect(ocr.fileErrors).toHaveCount(0);
        await expect(ocr.submitBtn).toContainText(/1 เครดิต/); // ปุ่มไม่แสดงจำนวนหน้าแล้ว (release 11/11)
        const [res] = await Promise.all([
          page.waitForResponse(r => r.url().endsWith('/ocr-gr/upload') && r.request().method() === 'POST'),
          ocr.submitBtn.click(),
        ]);
        expect(res.url()).toContain(`/companies/${STORE_B.slug}/`);
        expect(res.status()).toBe(200);
        docId = (await res.json()).data.id;
        expect((await get(request, tokB, STORE_B.slug, '/credits')).quota_remaining, 'ร้าน B หัก 1').toBe(bBefore.quota_remaining - 1);
        expect((await get(request, tokA, COMPANY_SLUG, '/credits')).quota_remaining, 'ร้าน A ไม่เปลี่ยน').toBe(aBefore.quota_remaining);
      });

      test(`TC-OCR-002b ${key}: OCR จาก PDF เสร็จ → READY`, async ({ request }) => {
        test.skip(!docId, 'อัปโหลดไม่สำเร็จ');
        test.setTimeout(OCR_TIMEOUT + 60_000);
        const start = Date.now();
        await expect.poll(async () => (doc = await get(request, tokB, STORE_B.slug, `/documents/${docId}`)).status,
          { timeout: OCR_TIMEOUT, intervals: [5_000] }).toMatch(/READY|FAILED|COMPLETED/);
        console.log(`[${key}] OCR ${((Date.now() - start) / 1000).toFixed(0)}s → ${doc.status} ${doc.error_message ?? ''}`);
        expect(doc.status, doc.error_message).toBe('READY');
      });

      test(`TC-${key}-PDF ${key}: ผล OCR ตรงเอกสาร (เลขบิล วันที่ Tax ID จำนวนรายการ ยอด)`, async () => {
        test.skip(!doc || doc.status !== 'READY', 'OCR ยังไม่เสร็จ');
        const close = (a: unknown, b: number) => Math.abs(Number(a) - b) <= 0.01;
        expect.soft(doc.doc_no_ocr, 'เลขที่บิล').toBe(g.docNo);
        expect.soft(doc.doc_date_ocr, 'วันที่เอกสาร').toBe(g.docDate);
        expect.soft(doc.supplier_tax_id_ocr, 'Tax ID ผู้จำหน่าย').toBe(g.supplierTaxId);
        expect.soft(doc.supplier_tax_id_ocr, 'ห้ามอ่าน Tax ID ลูกค้า (Arincare)').not.toBe(ARINCARE_TAX_ID);
        expect.soft(doc.items.length, `จำนวนรายการ${g.partial ? ` (${g.partial})` : ''}`).toBe(g.items);
        expect.soft(close(doc.tax_amount_ocr, g.vat), `VAT OCR=${doc.tax_amount_ocr} คาด ${g.vat}`).toBe(true);
        expect.soft(close(doc.discount_amount_ocr ?? 0, g.discount), `ส่วนลด OCR=${doc.discount_amount_ocr} คาด ${g.discount}`).toBe(true);
        expect.soft(close(doc.total_amount_ocr, g.net) || close(doc.net_amount_ocr, g.net), `ยอดสุทธิ total=${doc.total_amount_ocr} net=${doc.net_amount_ocr} คาด ${g.net}`).toBe(true);
        expect.soft(String(doc.vat_type_ocr ?? '').toUpperCase(), 'โหมด VAT').toBe(g.vatType);
        // ข้อความหัว/ท้ายกระดาษของ Google Drive (วันที่พิมพ์, URL) ต้องไม่ถูกอ่านเป็นรายการสินค้า
        expect.soft(JSON.stringify(doc.items), 'ไม่อ่าน header/footer ของ Drive').not.toMatch(/drive\.google|IMG_\d+\.HEIC/);
      });
    });
  }

  test('TC-UPL-030 / CRD-003b เครดิตร้าน B หมด → อัปโหลดไม่ได้', async ({ page, request }) => {
    const b = await get(request, tokB, STORE_B.slug, '/credits');
    test.skip(b.quota_remaining > 0, `ร้าน B ยังมีเครดิต ${b.quota_remaining}`);
    page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/ocr-gr/upload')) throw new Error('ห้ามอัปโหลดตอนเครดิตหมด'); });
    const ocr = new OcrGrPage(page);
    await ocr.login(USER2, STORE_B.name);
    await ocr.gotoList();
    if (await ocr.uploadBtn.isEnabled()) {
      await ocr.openUploadModal();
      await ocr.selectFiles(ocrPdf('DKSH'));
      await expect(ocr.submitBtn).toBeDisabled();
    }
    const r = await request.post(`${ocrApi(STORE_B.slug)}/upload`, {
      headers: H(tokB), multipart: { files: { name: 'a.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync(ocrPdf('DKSH')) } },
    });
    expect(r.status(), `API upload ตอนเครดิตหมด → ${r.status()} ${(await r.text()).slice(0, 150)}`).toBeGreaterThanOrEqual(400);
    expect((await get(request, tokB, STORE_B.slug, '/credits')).quota_remaining, 'เครดิตไม่ติดลบ').toBe(0);
  });
});
