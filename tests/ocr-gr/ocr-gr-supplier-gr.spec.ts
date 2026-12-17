/**
 * OCR GR — สร้าง GR จริงรายบริษัท (TC-xxx-006 resolve MISMATCH ด้วย "ใช้ค่าจาก OCR", TC-xxx-005 GR ตรง golden, ITM-011/GRC-019 สร้างสินค้าใหม่)
 * ⚠️ เขียนข้อมูลจริงบน staging ร้าน A: สร้างผู้จัดจำหน่าย/สินค้าใหม่ใน master, สร้าง GR, สต๊อกเพิ่ม — เอกสารแต่ละใบใช้ได้ครั้งเดียว
 *
 * ใช้เอกสาร READY ที่อัปโหลดด้วย supplier ผิด (TR company) จาก ocr-gr-upload.spec.ts
 * รัน: OCR_GR_SUPPLIERS=1 npx playwright test tests/ocr-gr/ocr-gr-supplier-gr.spec.ts --project=chromium
 *   เลือกบริษัท: OCR_GR_SUPS=PTN,ZUE (ค่าเริ่มต้นทั้ง 5) / E2E-001 (อัปโหลด DKSH ใหม่ 1 เครดิต): OCR_E2E=1
 */
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { OcrGrPage, DESKTOP_UA, API_BASE, COMPANY_SLUG, apiToken, apiGet, apiDocs, OcrDoc, openGrFromList, readGrPage, diffGrPage } from '../../pages/OcrGrPage.js';
import { ocrImage } from '../../pages/ocrTestFiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/golden.json'), 'utf8'));
const WTH2 = JSON.parse(fs.readFileSync(path.join(__dirname, '../../test-data/ocr-gr/wth-page2.json'), 'utf8'));
const SUPS = (process.env.OCR_GR_SUPS ?? 'DKSH,PTN,ZUE,WTH,SMS').split(',').map(s => s.trim().toUpperCase());
const BRANCH_ID = 1769;

test.use({ userAgent: DESKTOP_UA });
test.skip(process.env.OCR_GR_SUPPLIERS !== '1', 'สร้าง GR/สินค้า/ผู้จัดจำหน่ายจริง — ตั้ง OCR_GR_SUPPLIERS=1');

const auth = (t: string) => ({ Authorization: `Bearer ${t}`, Accept: 'application/json' });
async function grDetail(request: APIRequestContext, token: string, id: number) {
  const r = await request.get(`${API_BASE}/v2/goods-receipts/${id}?include%5Bgoods_receipts%5D=details%2Csupplier&include%5Bgoods_receipt_details%5D=product%2Cunit%2Cdiscounts`, { headers: auth(token) });
  expect(r.status()).toBe(200);
  const d = (await r.json()).data;
  return { ...d.attributes, details: d.relationships.details as any[], supplier: d.relationships.supplier };
}
async function stockOf(request: APIRequestContext, token: string, ref: string): Promise<number> {
  const r = await request.get(`${API_BASE}/v3/companies/${COMPANY_SLUG}/inventory?branches=${BRANCH_ID}&keyword=${encodeURIComponent(ref)}&page=1&limit=10`, { headers: auth(token) });
  const row = (await r.json()).branch_inventories.data.find((x: any) => x.product_reference_code === ref);
  return row ? Number(row.remaining_quantity) : 0;
}

/** เลือกเอกสาร READY ของบริษัทนั้น (ยังไม่สร้าง GR) — วุฒิใช้ใบ 2 หน้าที่อ่าน Include ถูก */
function pickDoc(docs: OcrDoc[], sup: string) {
  const g = GOLDEN[sup];
  const cands = docs.filter(d => d.status === 'READY' && d.doc_no_ocr === g.header.docNo).sort((a, b) => b.id - a.id);
  if (sup === 'WTH') return cands.find(d => d.total_page === 2 && String(d.vat_type_ocr).toUpperCase() === 'INCLUDE') ?? null;
  if (sup === 'DKSH') return cands.filter(d => d.id !== Math.min(...cands.map(c => c.id))).find(d => !d.draft_saved_at) ?? null; // ใบแรกสงวนไว้ให้ ocr-gr-verify.spec.ts
  return cands[0] ?? null;
}

/** resolve ผู้จัดจำหน่ายด้วย "ใช้ค่าจาก OCR" — ไม่มีใน master → สร้างจากข้อมูล OCR */
async function resolveSupplier(page: Page, ocrName: string) {
  const t = (id: string) => page.getByTestId(id);
  await expect(t('ocr-supplier-mismatch-badge'), 'อัปโหลดด้วย supplier ผิด → ต้องเห็น MISMATCH').toBeVisible();
  await expect(t('ocr-supplier-name-ocr')).toHaveText(ocrName);
  await t('btn-use-ocr-supplier').click();
  const created = await t('ocr-supplier-modal-title').waitFor({ timeout: 8000 }).then(() => true, () => false);
  if (created) {
    await t('tab-supplier-create').click();
    await expect(t('input-new-supplier-name')).toHaveValue(ocrName);
    await t('btn-submit-create-supplier').click();
  }
  await expect(t('ocr-supplier-mismatch-badge')).toHaveCount(0);
  await expect(t('ocr-supplier-match-label')).toContainText(/เลือกผู้จัดจำหน่ายแล้ว|ตรงกัน/);
  return created ? 'สร้างใหม่จาก OCR' : 'พบใน master';
}

/**
 * รายการที่ยังไม่จับคู่: สร้างสินค้าใหม่ (PCU) จาก OCR (ITM-011) — ถ้าพบสินค้าซ้ำ/คล้าย จับคู่กับสินค้าที่มีอยู่แทน
 * ค่าขนส่ง/บริการ → ไม่นำเข้า
 * ⚠️ ระบบจำการจับคู่ (mapping memory) ต่อผู้จัดจำหน่าย — การจับคู่แทนจะถูกจำไว้ใน staging
 */
async function matchAllItems(page: Page) {
  const created: string[] = [];
  const substituted: string[] = [];
  const skipped: string[] = [];
  let createWorks: boolean | undefined;
  await page.getByTestId('select-items-page-size').selectOption('0').catch(() => {}); // แสดงทุกรายการในหน้าเดียว
  for (let guard = 0; guard < 60; guard++) {
    const btn = page.getByTestId('btn-map-item').first();
    if (!(await btn.count())) break;
    const row = page.locator('[data-testid^="ocr-item-row-"]').filter({ has: btn }).first();
    const name = (await row.getByTestId('ocr-item-ocr-name').innerText()).trim();
    await btn.click();
    if (/ค่าขนส่ง|ค่าส่ง|ค่าบริการ/.test(name)) {
      await page.getByTestId('btn-unmatch-product').click();
      skipped.push(name);
      continue;
    }
    if (createWorks !== false) {
      await page.getByTestId('tab-mapping-create').click();
      await expect(page.getByTestId('input-new-product-name')).toHaveValue(name);
      const unit = page.getByTestId('input-new-product-unit');
      if (!(await unit.inputValue())) await unit.selectOption({ index: 1 });
      await page.getByTestId('btn-submit-create-product').click();
      // ขั้นยืนยัน PCU: ระบบตรวจชื่อซ้ำ → ติ๊กยืนยันว่าไม่มีสินค้านี้จริง → "ยืนยันสร้างสินค้า PCU"
      const confirm = page.getByTestId('ocr-confirm-create-pcu-modal');
      await expect(confirm).toBeVisible();
      const passed = await page.getByTestId('ocr-dup-check-passed').waitFor({ timeout: 20_000 }).then(() => true, () => false);
      if (passed) {
        await page.getByTestId('checkbox-confirm-create-pcu').check();
        const [res] = await Promise.all([
          page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('api-stg') && !r.url().includes('/v2/logs'), { timeout: 30_000 }),
          page.getByTestId('btn-confirm-create-pcu').click(),
        ]);
        createWorks = res.status() < 300;
        expect.soft(res.status(), `สร้างสินค้า "${name}" ${res.url()} → ${(await res.text()).slice(0, 200)}`).toBeLessThan(300);
        if (createWorks) {
          await expect(page.getByTestId('ocr-mapping-title')).toBeHidden();
          created.push(name);
          continue;
        }
      } else {
        console.log(`  "${name}": ตรวจพบสินค้าซ้ำ/คล้าย → ${(await confirm.innerText()).replace(/\s+/g, ' ').slice(0, 200)}`);
      }
      await page.getByTestId('btn-cancel-confirm-pcu').click();
      await page.getByTestId('tab-mapping-search').click();
    }
    // แทนด้วยสินค้าที่มีอยู่: ค้นด้วยคำแรกของชื่อ → ถ้าไม่พบใช้คำค้นทั่วไป
    let picked = false;
    for (const q of [name.split(/[\s(]/)[0], 'ยา', 'a']) {
      await page.getByTestId('input-mapping-search').fill(q);
      const card = page.locator('[data-testid^="ocr-mapping-product-card-"]').first();
      if (await card.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
        await card.getByTestId('btn-select-product-match').click();
        picked = true;
        break;
      }
    }
    expect(picked, `หาสินค้ามาจับคู่ "${name}" ไม่ได้`).toBe(true);
    substituted.push(name);
  }
  for (const sel of await page.getByTestId('select-item-unit').all()) {
    if (!(await sel.inputValue())) await sel.selectOption({ index: 1 });
  }
  return { created, substituted, skipped, createWorks };
}

async function confirmGr(page: Page, docId: number) {
  const [res] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith(`/documents/${docId}/confirm-gr`) && r.request().method() === 'POST', { timeout: 60_000 }),
    (async () => {
      await page.getByTestId('btn-confirm-gr').click();
      // release 11/11: หน้าต่างยืนยันก่อนสร้าง GR (BUG-OCR-24/31)
      const proceed = page.getByTestId('btn-proceed-confirm-gr');
      if (await proceed.waitFor({ timeout: 5000 }).then(() => true, () => false)) await proceed.click();
    })(),
  ]).catch(async e => {
    const toast = await page.locator('.toast, .alert').filter({ hasText: 'กรุณาตรวจสอบ' }).allInnerTexts();
    throw new Error(`ยืนยันไม่ได้: ${toast.join(' | ').replace(/\s+/g, ' ')} (${e.message.split('\n')[0]})`);
  });
  const body = await res.json();
  expect(res.status(), JSON.stringify(body).slice(0, 300)).toBe(200);
  return body.data as { goods_receipt_id: number; reference_code: string };
}

for (const sup of SUPS) {
  const g = GOLDEN[sup];
  const goldItems: any[] = sup === 'WTH' ? [...g.items, ...WTH2.page2] : g.items;
  const goldSummary = sup === 'WTH' ? WTH2.summary : g.summary;

  test.describe(`${sup} → GR`, () => {
    test.describe.configure({ mode: 'serial' });
    let token = '';
    let doc: OcrDoc | null = null;
    let gr: { goods_receipt_id: number; reference_code: string } | undefined;

    test.beforeAll(async ({ request }) => {
      token = await apiToken(request);
      doc = pickDoc(await apiDocs(request, token), sup);
    });

    test(`TC-${sup}-006 MISMATCH → "ใช้ค่าจาก OCR" ได้ผู้จัดจำหน่ายที่ถูกต้อง / ITM-011 สร้างสินค้าใหม่จาก OCR → ยืนยันสร้าง GR`, async ({ page }) => {
      test.setTimeout(300_000);
      test.skip(!doc, `ไม่มีเอกสาร ${sup} READY ที่ใช้ได้ — อัปโหลดด้วย ocr-gr-upload.spec.ts`);
      const ocr = new OcrGrPage(page);
      await ocr.login();
      await ocr.gotoDoc(doc!.id);
      await expect(page.getByTestId('ocr-verification-view')).toBeVisible();
      const how = await resolveSupplier(page, doc!.supplier_name_ocr);
      const { created, substituted, skipped, createWorks } = await matchAllItems(page);
      console.log(`[${sup}] DOC ${doc!.document_code}: supplier ${how}; สร้างสินค้าใหม่ ${created.length}; จับคู่แทน ${substituted.length}; ไม่นำเข้า ${skipped.join(', ')}; ปุ่มสร้างสินค้าทำงาน=${createWorks}`);
      test.info().annotations.push({ type: 'data', description: `supplier ${how}; สินค้าใหม่ ${created.length}; จับคู่แทน ${substituted.length}; ไม่นำเข้า ${skipped.length}; createWorks=${createWorks}` });
      await expect(page.getByTestId('ocr-action-reason')).toContainText('พร้อมสร้างใบรับสินค้า');
      gr = await confirmGr(page, doc!.id);
      console.log(`[${sup}] → ${gr.reference_code} (${gr.goods_receipt_id})`);
    });

    test(`TC-${sup}-005 GR ตรง golden: supplier, รายการ, จำนวน, ของแถม, ราคา, Lot, EXP, VAT, ยอดสุทธิ; สต๊อกเพิ่มตามจำนวน + ของแถม`, async ({ request }) => {
      test.skip(!gr, 'ยังไม่ได้สร้าง GR');
      const h = await grDetail(request, token, gr!.goods_receipt_id);
      const d = await apiGet<any>(request, token, `/documents/${doc!.id}`);
      expect(d.status).toBe('COMPLETED');
      expect.soft(h.supplier_id, 'supplier ใน GR = ที่ resolve').toBe(d.supplier_id);
      expect.soft(h.tax_invoice_number, 'เลขที่ใบกำกับ').toBe(g.header.docNo);
      expect.soft(h.tax_date, 'วันที่ใบกำกับ').toBe(g.header.docDate);
      expect.soft(Number(h.tax_amount), `VAT GR ${h.tax_amount}`).toBeCloseTo(goldSummary.vat, 2);
      expect.soft(Number(h.total_amount), `ยอดสุทธิ GR ${h.total_amount}`).toBeCloseTo(goldSummary.net, 2);
      expect.soft(h.tax_types, 'โหมด VAT').toBe(String(g.vatType).toUpperCase() === 'INCLUDE' ? 'vat_included' : 'vat_excluded');
      const det = h.details;
      const imported = goldItems.filter(i => !/ค่าขนส่ง/.test(i.name ?? ''));
      expect.soft(det.length, 'จำนวนรายการใน GR').toBe(imported.length);
      const lines: string[] = [];
      for (const gi of imported) {
        const line = det.find((x: any) => (gi.lot && String(x.production_code) === String(gi.lot)) || (x.product?.reference_code && String(x.product.reference_code) === String(gi.code)))
          ?? det[imported.indexOf(gi)];
        if (!line) { lines.push(`${gi.code}: ไม่พบใน GR`); continue; }
        const bad: string[] = [];
        if (Number(line.stock_in_quantity) !== Number(gi.qty)) bad.push(`qty ${line.stock_in_quantity}≠${gi.qty}`);
        if (Number(line.free_quantity) !== Number(gi.free ?? 0)) bad.push(`free ${line.free_quantity}≠${gi.free ?? 0}`);
        if (Math.abs(Number(line.price_per_unit) - Number(gi.price)) > 0.01) bad.push(`price ${line.price_per_unit}≠${gi.price}`);
        if (gi.lot && String(line.production_code) !== String(gi.lot)) bad.push(`lot ${line.production_code}≠${gi.lot}`);
        if (gi.exp && line.expire_date !== gi.exp) bad.push(`exp ${line.expire_date}≠${gi.exp}`);
        if (gi.unit && line.unit?.name !== gi.unit) bad.push(`unit ${line.unit?.name}≠${gi.unit}`);
        if (Number(gi.lineDiscount ?? 0) > 0 && !(line.discounts ?? []).length) bad.push(`ส่วนลดบรรทัด ${gi.lineDiscount} หาย`);
        if (bad.length) lines.push(`${gi.code}: ${bad.join(', ')}`);
      }
      expect.soft(lines, 'รายการใน GR ที่ไม่ตรง golden').toEqual([]);
      // สต๊อก: สินค้าใหม่ (สร้างในเทสนี้) เริ่มที่ 0 → คงเหลือ = (จำนวน + แถม) × ขนาดหน่วยเล็กสุด ของทุกบรรทัดสินค้านั้น
      const byRef = new Map<string, number>();
      for (const x of det) byRef.set(x.product.reference_code, (byRef.get(x.product.reference_code) ?? 0) + Number(x.total_quantity) * Number(x.quantity_of_smallest_unit || 1));
      const stockBad: string[] = [];
      for (const [ref, qty] of [...byRef].slice(0, 5)) {
        const s = await stockOf(request, token, ref);
        if (s < qty) stockBad.push(`${ref}: คงเหลือ ${s} < รับเข้า ${qty}`);
      }
      expect.soft(stockBad, 'สต๊อกเพิ่มตาม GR').toEqual([]);
    });
  });
}

// ───────── E2E-001: อัปโหลดโดยเลือกผู้จัดจำหน่ายถูก → ไม่มี MISMATCH → GR (1 เครดิต) ─────────
test.describe('E2E DKSH เลือกผู้จัดจำหน่ายถูก', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(process.env.OCR_E2E !== '1', 'ตั้ง OCR_E2E=1 (อัปโหลด 1 เครดิต + สร้าง GR)');

  test('TC-DKSH-001 / TC-E2E-001 อัปโหลด → Ready → ไม่มี MISMATCH ชื่อตรง golden → ยืนยัน → GR สำเร็จ เครดิตหัก 1', async ({ page, request }) => {
    test.setTimeout(300_000);
    const token = await apiToken(request);
    const before = (await apiGet<any>(request, token, '/credits')).quota_remaining;
    const g = GOLDEN.DKSH;
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
    await ocr.openUploadModal(false);
    await ocr.supplierSelect.selectOption({ label: g.header.supplierName });
    await ocr.selectFiles(ocrImage('DKSH', g.file));
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/ocr-gr/upload') && r.request().method() === 'POST'),
      ocr.submitBtn.click(),
    ]);
    const id = (await res.json()).data.id;
    await expect.poll(async () => (await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: 180_000, intervals: [5_000] }).toBe('READY');
    await ocr.gotoDoc(id);
    await expect(page.getByTestId('ocr-supplier-mismatch-badge'), 'DKSH-001: ไม่มี MISMATCH').toHaveCount(0);
    await expect(page.getByTestId('ocr-supplier-name-ocr')).toHaveText(g.header.supplierName);
    await matchAllItems(page);
    const gr = await confirmGr(page, id);
    expect(gr.reference_code).toMatch(/^GR\d+/);
    expect((await apiGet<any>(request, token, '/credits')).quota_remaining, 'หัก 1 เครดิตครั้งเดียว').toBe(before - 1);
    console.log(`E2E-001 → DOC ${id} → ${gr.reference_code}`);
    // TC-GRC-022: กดเลข GR จากรายการ → หน้า GR เดิมตรงกับเอกสาร OCR
    await openGrFromList(page, await apiGet<any>(request, token, `/documents/${id}`));
    expect.soft(diffGrPage(await apiGet<any>(request, token, `/documents/${id}`), await readGrPage(page)), 'TC-GRC-022').toEqual([]);
  });
});

// ───────── ITM-018 / ITM-024: แก้ไขรายการสินค้าแล้วสร้าง GR (ใช้เอกสาร DKSH READY ใบที่ 3 ตามลำดับ id) ─────────
// รัน: OCR_GR_SUPPLIERS=1 OCR_ITM_GR=1 npx playwright test tests/ocr-gr/ocr-gr-supplier-gr.spec.ts -g "ITM-018" --project=chromium
test.describe('แก้ไขรายการ → GR', () => {
  test.skip(process.env.OCR_ITM_GR !== '1', 'ตั้ง OCR_ITM_GR=1 (สร้าง GR 1 ใบ)');
  const REF = 'PCO11076'; // สินค้าที่ mapping memory จับคู่กับ "คาลาไมน์ ตราเสือดาว"

  test('TC-ITM-024 สินค้าเดียวกัน 2 แถวคนละ Lot → GR แยก Lot / TC-ITM-018 จำนวน 0 ของแถม 5 ราคา 0', async ({ page, request }) => {
    test.setTimeout(300_000);
    const token = await apiToken(request);
    const ids = (await apiDocs(request, token)).filter(d => d.status === 'READY' && d.doc_no_ocr === GOLDEN.DKSH.header.docNo).map(d => d.id).sort((a, b) => a - b);
    test.skip(!ids[2], 'ต้องมีเอกสาร DKSH READY ใบที่ 3');
    const docId = ids[2];
    const t = (id: string) => page.getByTestId(id);
    const set = async (id: string, v: string, nth: number) => { const l = t(id).nth(nth); await l.fill(v); await l.blur(); };
    const stockBefore = await stockOf(request, token, REF);

    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(docId);
    await expect(t('ocr-verification-view')).toBeVisible();
    if (await t('ocr-supplier-mismatch-badge').isVisible()) await resolveSupplier(page, GOLDEN.DKSH.header.supplierName);
    await matchAllItems(page);
    await set('input-item-lot', 'QA-LOT-A', 0);
    const price0 = await t('input-item-price').nth(0).inputValue();
    const unit0 = await t('select-item-unit').nth(0).inputValue();
    const exp0 = await t('input-item-exp').nth(0).inputValue();

    /** เพิ่มแถวใหม่ → จับคู่สินค้าเดียวกับแถวแรก */
    const addSameProduct = async (n: number) => {
      await t('btn-add-item').click();
      await expect(page.locator('[data-testid^="ocr-item-row-"]')).toHaveCount(n + 1);
      await page.locator('[data-testid^="ocr-item-row-"]').nth(n).getByTestId('btn-map-item').click();
      await t('input-mapping-search').fill('คาลาไมน์');
      const card = page.locator('[data-testid^="ocr-mapping-product-card-"]').filter({ hasText: REF }).first();
      await card.or(page.locator('[data-testid^="ocr-mapping-product-card-"]').first()).first().getByTestId('btn-select-product-match').click();
      await expect(t('ocr-mapping-title')).toBeHidden();
      if (!(await t('select-item-unit').nth(n).inputValue())) await t('select-item-unit').nth(n).selectOption(unit0);
      if (exp0) await set('input-item-exp', exp0, n);
    };

    // ITM-024: แถวที่ 2 สินค้าเดียวกัน Lot B
    await addSameProduct(1);
    await set('input-item-qty', '2', 1);
    await set('input-item-price', price0, 1);
    await set('input-item-lot', 'QA-LOT-B', 1);

    // ITM-018: แถวที่ 3 จำนวน 0 ของแถม 5 ราคา 0
    await addSameProduct(2);
    await set('input-item-qty', '0', 2);
    await set('input-item-free-qty', '5', 2);
    await set('input-item-price', '0', 2);
    await set('input-item-lot', 'QA-LOT-C', 2);
    const row2 = page.locator('[data-testid^="ocr-item-row-"]').nth(2);
    const reason = (await t('ocr-action-reason').innerText()).replace(/\s+/g, ' ');
    const qtyErr = (await row2.innerText()).replace(/\s+/g, ' ');
    const blocked018 = !(await t('btn-confirm-gr').isEnabled()) || !/พร้อมสร้างใบรับสินค้าแล้ว/.test(reason);
    console.log(`ITM-018: ปุ่มยืนยัน ${blocked018 ? 'ถูกบล็อก' : 'กดได้'} | reason="${reason}" | row="${qtyErr.slice(0, 200)}"`);
    test.info().annotations.push({ type: 'ITM-018', description: `${blocked018 ? 'บล็อก' : 'รับได้'}: ${reason}` });
    if (blocked018) {
      await t('btn-remove-item').nth(2).click();
      await page.getByRole('button', { name: 'ยืนยันลบรายการ' }).click();
      await expect(page.locator('[data-testid^="ocr-item-row-"]')).toHaveCount(2);
    }
    await expect(t('ocr-action-reason')).toContainText('พร้อมสร้างใบรับสินค้า');
    const gr = await confirmGr(page, docId);
    console.log(`DOC ${docId} → ${gr.reference_code}`);

    const h = await grDetail(request, token, gr.goods_receipt_id);
    const lines = h.details.map((x: any) => ({ ref: x.product?.reference_code, lot: x.production_code, qty: Number(x.stock_in_quantity), free: Number(x.free_quantity), price: Number(x.price_per_unit), unit: x.unit?.name, total: Number(x.total_quantity) * Number(x.quantity_of_smallest_unit || 1) }));
    console.log('GR lines', JSON.stringify(lines));
    const lots = lines.map((l: any) => l.lot);
    expect.soft(lots, 'ITM-024: แยก Lot A/B ไม่ถูก merge').toEqual(expect.arrayContaining(['QA-LOT-A', 'QA-LOT-B']));
    expect.soft(new Set(lines.map((l: any) => l.ref)).size, 'ทุกแถวเป็นสินค้าเดียวกัน').toBe(1);
    if (!blocked018) {
      const c = lines.find((l: any) => l.lot === 'QA-LOT-C');
      expect.soft(c, 'ITM-018: แถวของแถมอย่างเดียวอยู่ใน GR').toBeTruthy();
      expect.soft(c && [c.qty, c.free, c.price], 'ITM-018: qty 0 / free 5 / price 0').toEqual([0, 5, 0]);
    }
    const ref = lines[0].ref;
    const added = lines.reduce((s: number, l: any) => s + l.total, 0);
    const after = await stockOf(request, token, ref);
    console.log(`stock ${ref}: ${stockBefore} → ${after} (รับเข้า ${added})`);
    expect.soft(after - (ref === REF ? stockBefore : 0), 'สต๊อกเพิ่มเท่ารวมทุกแถว').toBe(added);
  });
});
