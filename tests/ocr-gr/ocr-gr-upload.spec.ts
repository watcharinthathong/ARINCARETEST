/**
 * OCR GR — ชุดอัปโหลดจริง + ตรวจผล OCR เทียบ golden data (⚠️ เสียเครดิตจริง 1 เครดิต/บริษัท)
 * เครดิตฟรีมีแค่ 5/เดือน → ปิดไว้โดย default
 *
 * รัน:   OCR_UPLOAD=1 npx playwright test tests/ocr-gr/ocr-gr-upload.spec.ts --project=chromium
 * เลือกบริษัท: OCR_SUPPLIERS=DKSH,PTN  (ค่าเริ่มต้น DKSH = 1 เครดิต) — ตัวเลือก: DKSH, PTN, ZUE, WTH, SMS
 * เวลารอ OCR: OCR_TIMEOUT_SEC (ค่าเริ่มต้น 120 = NFR-001 p95 ≤ 2 นาที)
 *
 * golden data: test-data/ocr-gr/golden.json (สร้างด้วย scripts/excel/extract-ocr-gr-golden.py จากชีต SUP-*)
 * ⚠️ WTH เป็นเอกสาร 2 หน้าแต่มีรูปแค่หน้า 1 (Q-11) → ยอดสรุปจะไม่ตรง golden จนกว่าจะได้หน้า 2
 */
import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { OcrGrPage, DESKTOP_UA, OCR_API as OCR_API_URL, apiToken, apiGet, Credits, OcrDoc } from '../../pages/OcrGrPage.js';
import { ocrImage } from '../../pages/ocrTestFiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(__dirname, '../../test-data/ocr-gr');
const GOLDEN = JSON.parse(fs.readFileSync(path.join(DATA, 'golden.json'), 'utf8'));
const G = GOLDEN.WTH; // หน้า 1 ของวุฒิ (สำหรับชุด 2 หน้า)
const SUPPLIERS = (process.env.OCR_SUPPLIERS ?? 'DKSH').split(',').map(s => s.trim().toUpperCase());
const OCR_TIMEOUT = Number(process.env.OCR_TIMEOUT_SEC ?? 120) * 1000;

/** golden field → field ใน API document */
const HEADER_MAP: Record<string, string> = {
  supplierName: 'supplier_name_ocr', supplierTaxId: 'supplier_tax_id_ocr', docNo: 'doc_no_ocr', poNo: 'po_no_ocr', docDate: 'doc_date_ocr',
};
const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, '').toLowerCase();

test.use({ userAgent: DESKTOP_UA });
test.skip(process.env.OCR_UPLOAD !== '1', 'ชุดนี้เสียเครดิตจริง — ตั้ง OCR_UPLOAD=1 เพื่อรัน');

for (const sup of SUPPLIERS) {
  const g = GOLDEN[sup];
  const file = ocrImage(sup, g.file); // ~/Downloads/12-25/<บริษัท>/IMG_xxxx.HEIC

  test.describe.serial(`5.x Supplier ${sup} (${g.file})`, () => {
    let docId = 0;
    let token = '';
    let doc: OcrDoc | undefined;

    test(`TC-UPL-007 / TC-${sup}-007 อัปโหลด ${g.file} สำเร็จ → สถานะ Processing หัก 1 เครดิต`, async ({ page, request }) => {
      token = await apiToken(request);
      const before = await apiGet<Credits>(request, token, '/credits');
      test.skip(before.quota_remaining < 1, 'เครดิตหมด');

      const ocr = new OcrGrPage(page);
      await ocr.login();
      await ocr.gotoList();
      await ocr.openUploadModal();
      await ocr.selectFiles(file);
      await expect(ocr.submitBtn).toContainText(/1 เครดิต/); // ปุ่มไม่แสดงจำนวนหน้าแล้ว (release 11/11)
      const [res] = await Promise.all([
        page.waitForResponse(r => r.url().endsWith('/ocr-gr/upload') && r.request().method() === 'POST'),
        ocr.submitBtn.click(),
      ]);
      expect(res.status(), await res.text()).toBe(200);
      const body = await res.json();
      docId = body.data.id;
      expect(body.data.status).toBe('PROCESSING');
      expect(body.data.upload_source).toBe('WEB');

      const after = await apiGet<Credits>(request, token, '/credits');
      expect(after.quota_remaining, 'FR-011: หัก 1 เครดิตตอนยืนยันอัปโหลด').toBe(before.quota_remaining - 1);
    });

    test(`TC-UPL-025 เลขที่เอกสารรูปแบบ DOC-YYYYMMDD-NNN (วันที่อัปโหลด)`, async ({ page, request }) => {
      test.skip(!docId, 'อัปโหลดไม่สำเร็จ');
      const d = await apiGet<OcrDoc>(request, token, `/documents/${docId}`);
      const ymd = d.created_at.slice(0, 10).replace(/-/g, '');
      expect(d.document_code).toMatch(new RegExp(`^DOC-${ymd}-\\d{3}$`));
      const ocr = new OcrGrPage(page);
      await ocr.login();
      await ocr.gotoList();
      await expect(page.getByTestId(`ocr-document-row-${docId}`)).toContainText(d.document_code);
    });

    test(`TC-LST-016a เอกสาร Processing → เปิดหน้าตรวจสอบตรง ๆ ไม่ได้ (FR-033)`, async ({ page, request }) => {
      test.skip(!docId, 'อัปโหลดไม่สำเร็จ');
      const d = await apiGet<OcrDoc>(request, token, `/documents/${docId}`);
      test.skip(d.status !== 'PROCESSING', `OCR เสร็จก่อน (${d.status}) — ทดสอบสถานะ Processing ไม่ทัน`);
      const ocr = new OcrGrPage(page);
      await ocr.login();
      await ocr.gotoDoc(docId);
      // login ใช้เวลาหลายวินาที — OCR อาจเสร็จก่อนเปิดหน้า (release 11/11 OCR เร็วมาก)
      const now = (await apiGet<OcrDoc>(request, token, `/documents/${docId}`)).status;
      test.skip(now !== 'PROCESSING', `OCR เสร็จระหว่าง login (${now}) — ทดสอบสถานะ Processing ไม่ทัน`);
      await expect(page.getByTestId('ocr-verification-view')).toBeHidden();
    });

    test(`TC-OCR-002 / NFR-001 OCR + จับคู่สินค้าเสร็จภายใน ${OCR_TIMEOUT / 1000} วินาที → Ready to Verify`, async ({ request }) => {
      test.skip(!docId, 'อัปโหลดไม่สำเร็จ');
      test.setTimeout(OCR_TIMEOUT + 60_000);
      const start = Date.now();
      await expect
        .poll(async () => (doc = await apiGet<OcrDoc>(request, token, `/documents/${docId}`)).status, {
          timeout: OCR_TIMEOUT, intervals: [5_000],
        })
        .toMatch(/READY|FAILED|COMPLETED/); // PROCESSING → MATCHING (จับคู่สินค้า) → READY
      const secs = (Date.now() - start) / 1000;
      console.log(`[${sup}] OCR ${secs.toFixed(0)}s → ${doc!.status} ${doc!.error_message ?? ''}`);
      // เก็บผล OCR ให้ scripts/excel/update-ocr-gr-results.py กรอกชีต OCR Accuracy Log (ไม่อยู่ใน git — ข้อมูลใบส่งของจริง)
      const out = path.join(__dirname, '../../results/ocr-gr');
      fs.mkdirSync(out, { recursive: true });
      const { ocr_result, ...rest } = doc as any;
      fs.writeFileSync(path.join(out, `${sup}.json`), JSON.stringify({ ...rest, ocr_seconds: secs, has_prompt_in_api: !!ocr_result?.prompt_used }, null, 1));
      expect(doc!.status, `error: ${doc!.error_message}`).not.toBe('FAILED');
    });

    test(`TC-${sup}-002 ข้อมูลหัวเอกสารตรง golden (Tax ID ต้องไม่ใช่ของ Arincare)`, async () => {
      test.skip(!doc || doc.status === 'PROCESSING', 'OCR ยังไม่เสร็จ');
      for (const [k, apiKey] of Object.entries(HEADER_MAP)) {
        if (g.header[k] == null) continue;
        // golden "(ไม่มีในเอกสาร)" = เอกสารไม่มีช่องนี้ → OCR ต้องคืนค่าว่าง
        const want = /^\(ไม่มี/.test(String(g.header[k])) ? '' : norm(g.header[k]);
        if (!want) expect.soft(norm(doc![apiKey] ?? ''), `${k} (${apiKey}) ต้องว่าง`).toBe('');
        else expect.soft(norm(doc![apiKey]), `${k} (${apiKey})`).toContain(want);
      }
      expect.soft(doc!.supplier_tax_id_ocr, 'Q-12: ห้ามอ่าน Tax ID ลูกค้า (Arincare)').not.toBe('0225559000602');
    });

    test(`TC-${sup}-003 จำนวนรายการสินค้า = ${g.items.length} แถว`, async () => {
      test.skip(!doc || doc.status === 'PROCESSING', 'OCR ยังไม่เสร็จ');
      expect(doc!.items.length).toBe(g.items.length);
    });

    test(`TC-${sup}-004 ยอดจากเอกสาร (OCR) ตรง golden: VAT ${g.summary.vat}, สุทธิ ${g.summary.net}`, async () => {
      test.skip(!doc || doc.status === 'PROCESSING', 'OCR ยังไม่เสร็จ');
      const close = (a: unknown, b: number) => Math.abs(Number(a) - b) <= 0.01; // golden: ยอมรับต่าง ≤ 0.01
      expect.soft(close(doc!.tax_amount_ocr, g.summary.vat), `VAT OCR=${doc!.tax_amount_ocr}`).toBe(true);
      expect.soft(close(doc!.discount_amount_ocr, g.summary.discount ?? 0), `ส่วนลด OCR=${doc!.discount_amount_ocr}`).toBe(true);
      expect.soft(
        close(doc!.total_amount_ocr, g.summary.net) || close(doc!.net_amount_ocr, g.summary.net),
        `ยอดสุทธิ OCR total=${doc!.total_amount_ocr} net=${doc!.net_amount_ocr}`,
      ).toBe(true);
      expect.soft(String(doc!.vat_type_ocr ?? '').toUpperCase(), 'โหมด VAT').toContain(String(g.vatType).toUpperCase());
    });
  });
}

// ───────── เอกสาร 2 หน้า (วุฒิ IMG_5171 + IMG_5172) — 2 เครดิต — OCR_MULTIPAGE=1 ─────────
test.describe('Multi-page วุฒิ IMG_5171+5172', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(process.env.OCR_MULTIPAGE !== '1', 'ตั้ง OCR_MULTIPAGE=1 (ใช้ 2 เครดิต)');
  const W = JSON.parse(fs.readFileSync(path.join(DATA, 'wth-page2.json'), 'utf8'));
  let token = '';
  let docId = 0;
  let doc: any;

  test('อัปโหลด 2 ไฟล์ในครั้งเดียว → เอกสารเดียว 2 หน้า 2 เครดิต', async ({ page, request }) => {
    token = await apiToken(request);
    const before = await apiGet<Credits>(request, token, '/credits');
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
    await ocr.openUploadModal();
    await ocr.selectFiles(W.pages.map((f: string) => ocrImage('WTH', f)));
    await expect(ocr.submitBtn).toContainText(/2 เครดิต/); // ปุ่มไม่แสดงจำนวนหน้าแล้ว (release 11/11)
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/ocr-gr/upload') && r.request().method() === 'POST'),
      ocr.submitBtn.click(),
    ]);
    expect(res.status()).toBe(200);
    const body = await res.json();
    console.log('upload →', JSON.stringify(body.data).slice(0, 200));
    docId = Array.isArray(body.data) ? body.data[0].id : body.data.id;
    expect(Array.isArray(body.data) ? body.data.length : 1, 'ต้องเป็นเอกสารเดียว').toBe(1);
    expect((await apiGet<Credits>(request, token, '/credits')).quota_remaining).toBe(before.quota_remaining - 2);
    await expect.poll(async () => (doc = await apiGet<OcrDoc>(request, token, `/documents/${docId}`)).status, { timeout: OCR_TIMEOUT, intervals: [5_000] })
      .toMatch(/READY|FAILED/);
    expect(doc.status, doc.error_message).toBe('READY');
    expect(doc.total_page).toBe(2);
  });

  test('TC-WTH-009 / OCR-019 ได้ครบ 24 รายการ ไม่ซ้ำ ไม่หาย; "ยอดรวมหน้านี้" ไม่ถูกนับเป็นรายการ', async () => {
    test.skip(!doc, 'อัปโหลดไม่สำเร็จ');
    const items = doc.items as any[];
    const codes = items.map(i => String(i.sku_ocr));
    expect.soft(items.length, `จำนวนรายการ (${codes.join(',')})`).toBe(W.totalItems);
    expect.soft(new Set(codes).size, 'ไม่มีรหัสซ้ำ').toBe(codes.length);
    expect.soft(items.filter(i => /ยอดรวม|หน้านี้/.test(i.name_ocr ?? '')), 'ไม่มีแถวยอดรวมหน้า').toEqual([]);
    for (const g of [...G.items.map((i: any) => ({ ...i, code: String(i.code) })), ...W.page2]) {
      const it = items.find(i => String(i.sku_ocr) === String(g.code));
      expect.soft(it, `รายการ ${g.no} (${g.code})`).toBeTruthy();
      if (!it) continue;
      expect.soft(Number(it.quantity_ocr), `${g.code} qty`).toBe(g.qty);
      expect.soft(Number(it.price_ocr), `${g.code} price`).toBeCloseTo(g.price, 2);
      if (g.lot) expect.soft(String(it.lot_no_ocr), `${g.code} lot`).toBe(g.lot);
      if (g.exp) expect.soft(it.exp_date_ocr, `${g.code} exp`).toBe(g.exp);
    }
  });

  test('TC-WTH-012 ยอดรวม VAT (Include): ก่อน VAT 68,216.64, VAT 4,775.16, สุทธิ 72,991.80 — หน้าตรวจสอบไม่มีเตือนยอดไม่ตรง', async ({ page }) => {
    test.skip(!doc, 'อัปโหลดไม่สำเร็จ');
    expect.soft(String(doc.vat_type_ocr).toUpperCase()).toBe(W.summary.vatType);
    expect.soft(Number(doc.tax_amount_ocr)).toBeCloseTo(W.summary.vat, 2);
    expect.soft(Number(doc.total_amount_ocr)).toBeCloseTo(W.summary.net, 2);
    const sum = (doc.items as any[]).reduce((s, i) => s + Number(i.quantity_ocr) * Number(i.price_ocr), 0);
    expect.soft(Math.round(sum * 100) / 100, 'Σ รายการ = รวมมูลค่าสินค้า').toBeCloseTo(W.summary.total, 2);
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(docId);
    await expect(page.getByTestId('ocr-verification-view')).toBeVisible();
    await expect.soft(page.getByTestId('ocr-step-summary')).toContainText('ยอดคำนวณตรงกับเอกสาร');
    await expect.soft(page.getByTestId('ocr-step-summary')).toContainText('72,991.80');
  });

  test('TC-SUP-002 viewer เอกสาร 2 หน้า → ดูได้ครบทุกหน้า มีตัวบอกหน้า', async ({ page, request }) => {
    // ใช้เอกสาร 2 หน้าล่าสุด (ไม่ต้องอัปโหลดใหม่)
    token ||= await apiToken(request);
    const id = docId || ((await apiGet<any>(request, token, '/documents')).data ?? []).find((d: any) => d.total_page === 2 && d.status !== 'FAILED')?.id;
    test.skip(!id, 'ไม่มีเอกสาร 2 หน้า');
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoDoc(id);
    const counter = page.getByTestId('ocr-page-counter');
    await expect(page.getByTestId('btn-file-tab-0')).toBeVisible();
    await expect(page.getByTestId('btn-file-tab-1')).toBeVisible();
    await expect(counter).toHaveText(/1\s*\/\s*2/);
    const src1 = await page.getByTestId('ocr-scanned-img').getAttribute('src');
    await page.getByTestId('btn-next-file').click();
    await expect(counter).toHaveText(/2\s*\/\s*2/);
    await expect.poll(() => page.getByTestId('ocr-scanned-img').getAttribute('src'), 'รูปเปลี่ยนเป็นหน้า 2').not.toBe(src1);
    await expect(page.getByTestId('ocr-image-error-state')).toHaveCount(0);
    await page.getByTestId('btn-prev-file').click();
    await expect(counter).toHaveText(/1\s*\/\s*2/);
    await page.getByTestId('btn-file-tab-1').click();
    await expect(counter).toHaveText(/2\s*\/\s*2/);
  });
});

// ───────── รูปที่ไม่ใช่เอกสาร / รูปหมุน — 3 เครดิต (คืนเครดิตถ้า Failed) — OCR_ODD=1 ─────────
test.describe('Odd images (OCR-014 / OCR-022)', () => {
  test.skip(process.env.OCR_ODD !== '1', 'ตั้ง OCR_ODD=1 (ใช้ ≤ 3 เครดิต)');
  test.setTimeout(OCR_TIMEOUT * 3 + 60_000);

  /** PNG ขาวล้วน (ไม่ใช่เอกสาร) สร้างด้วย zlib */
  function whitePng(w = 1200, h = 1600): Buffer {
    const zlib = createRequire(import.meta.url)('zlib') as typeof import('zlib');
    const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
    const chunk = (t: string, d: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
    const raw = Buffer.alloc((w + 1) * h, 0xff); for (let y = 0; y < h; y++) raw[y * (w + 1)] = 0;
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  }
  function rotated(deg: number): Buffer {
    const req = createRequire(import.meta.url);
    const out = path.join(req('os').tmpdir(), `ocr-gr-rot${deg}.jpg`);
    req('child_process').execFileSync('sips', ['-s', 'format', 'jpeg', '-r', String(deg), ocrImage('DKSH', 'IMG_5053.HEIC'), '--out', out], { stdio: 'ignore' });
    return fs.readFileSync(out);
  }

  test('TC-OCR-014 รูปขาวล้วน (ไม่ใช่เอกสาร) → Failed พร้อมเหตุผล คืนเครดิต / TC-OCR-022 รูปหมุน 90° และ 180° → อ่านได้หรือ Failed พร้อมเหตุผล', async ({ request }) => {
    const token = await apiToken(request);
    const sup = await apiGet<any>(request, token, '/suppliers?limit=1');
    const supplierId = String((Array.isArray(sup) ? sup : sup.data)[0].id);
    const cases: [string, { name: string; mimeType: string; buffer: Buffer }][] = [
      ['OCR-014 ภาพขาวล้วน', { name: 'blank.png', mimeType: 'image/png', buffer: whitePng() }],
      ['OCR-022 หมุน 90°', { name: 'rot90.jpg', mimeType: 'image/jpeg', buffer: rotated(90) }],
      ['OCR-022 หมุน 180°', { name: 'rot180.jpg', mimeType: 'image/jpeg', buffer: rotated(180) }],
    ];
    const g = GOLDEN.DKSH;
    for (const [name, file] of cases) {
      const before = await apiGet<Credits>(request, token, '/credits');
      const r = await request.post(`${OCR_API_URL}/upload`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        multipart: { 'files[]': file, supplier_id: supplierId, upload_source: 'WEB' },
      });
      const body = await r.json();
      if (r.status() >= 400) { console.log(`${name} → ปฏิเสธตอนอัปโหลด ${r.status()} ${body.message}`); continue; }
      const id = (Array.isArray(body.data) ? body.data[0] : body.data).id;
      let d: any;
      await expect.poll(async () => (d = await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: OCR_TIMEOUT, intervals: [5_000] }).toMatch(/READY|FAILED/);
      const after = await apiGet<Credits>(request, token, '/credits');
      console.log(`${name} → DOC ${d.document_code} ${d.status} ${d.error_message ?? ''} | doc_no=${d.doc_no_ocr} items=${d.items.length} net=${d.total_amount_ocr} | เครดิต ${before.quota_remaining} → ${after.quota_remaining}`);
      if (name.startsWith('OCR-014')) {
        expect.soft(d.status, 'ภาพไม่ใช่เอกสาร → Failed').toBe('FAILED');
        expect.soft(d.error_message, 'มีเหตุผล').toMatch(/[ก-๙]/);
        expect.soft(after.quota_remaining, 'คืนเครดิต').toBe(before.quota_remaining);
      } else if (d.status === 'READY') {
        expect.soft(d.doc_no_ocr, `${name} เลขบิล`).toBe(g.header.docNo);
        expect.soft(Number(d.total_amount_ocr), `${name} ยอดสุทธิ`).toBeCloseTo(g.summary.net, 2);
        expect.soft(d.items.length, `${name} จำนวนรายการ`).toBe(g.items.length);
      } else {
        expect.soft(d.error_message, `${name} Failed ต้องมีเหตุผล`).toBeTruthy();
        expect.soft(after.quota_remaining, `${name} คืนเครดิต`).toBe(before.quota_remaining);
      }
    }
  });
});

// ───────── ไฟล์ต้นฉบับเดียวกัน (DKSH IMG_5053) หลายนามสกุล — ≤ 6 เครดิต — OCR_FORMATS=1 ─────────
// อัปโหลดผ่าน API ตรง (ไม่ผ่านการแปลง webp ฝั่ง client) → ทดสอบว่า server รับ/อ่านแต่ละรูปแบบได้จริง
test.describe('Formats (WEBP / JPG / PNG / HEIC / PDF)', () => {
  test.skip(process.env.OCR_FORMATS !== '1', 'ตั้ง OCR_FORMATS=1 (ใช้ ≤ 6 เครดิต)');
  test.setTimeout(OCR_TIMEOUT * 6 + 120_000);

  test('TC-UPL-037…043 รูปแบบไฟล์ที่รองรับ (อัปโหลดตรง API) → อ่านได้ตรง golden; ไฟล์ > 10 MB ถูกปฏิเสธไม่หักเครดิต', async ({ request, page }) => {
    const req = createRequire(import.meta.url);
    const dir = path.join(req('os').tmpdir(), 'ocr-gr-formats');
    fs.mkdirSync(dir, { recursive: true });
    const src = ocrImage('DKSH', 'IMG_5053.HEIC');
    const sips = (args: string[], out: string) => { req('child_process').execFileSync('sips', [...args, src, '--out', out], { stdio: 'ignore' }); return fs.readFileSync(out); };
    const jpg = sips(['-s', 'format', 'jpeg'], path.join(dir, 'dksh.jpg'));
    // canvas ของเบราว์เซอร์: หมุนตาม EXIF ให้ตั้งตรง + ตัด metadata (GPS) ทิ้ง — sips เขียน webp ไม่ได้และไม่หมุนพิกเซลตาม EXIF
    const canvas = async (mime: string, maxPx = 0) => Buffer.from(await page.evaluate(async ([b64, mime, maxPx]) => {
      const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode();
      const k = maxPx ? Math.min(1, maxPx / Math.max(img.width, img.height)) : 1;
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const blob: Blob = await new Promise(r => c.toBlob(b => r(b!), mime as string, 0.9));
      return btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), x => String.fromCharCode(x)).join(''));
    }, [jpg.toString('base64'), mime, maxPx] as const), 'base64');
    const webp = await canvas('image/webp');
    expect(webp.subarray(8, 12).toString(), 'ได้ไฟล์ WEBP จริง').toBe('WEBP');
    const cases: [string, { name: string; mimeType: string; buffer: Buffer }][] = [
      ['WEBP', { name: 'dksh.webp', mimeType: 'image/webp', buffer: webp }],
      ['JPG', { name: 'dksh.jpg', mimeType: 'image/jpeg', buffer: await canvas('image/jpeg') }],
      ['PNG (ย่อ 2000px)', { name: 'dksh.png', mimeType: 'image/png', buffer: await canvas('image/png', 2000) }],
      ['PNG (ขนาดเต็ม)', { name: 'dksh-full.png', mimeType: 'image/png', buffer: await canvas('image/png') }],
      ['HEIC', { name: 'dksh.heic', mimeType: 'image/heic', buffer: fs.readFileSync(src) }],
      ['PDF (แปลงจากรูป)', { name: 'dksh.pdf', mimeType: 'application/pdf', buffer: sips(['-s', 'format', 'pdf'], path.join(dir, 'dksh.pdf')) }],
      // JPG จากมือถือตรง ๆ: พิกเซลตะแคง + EXIF orientation=90° (server ต้องหมุนตาม EXIF)
      ['JPG (EXIF หมุน 90°)', { name: 'dksh-exif.jpg', mimeType: 'image/jpeg', buffer: jpg }],
    ];
    const token = await apiToken(request);
    const sup = await apiGet<any>(request, token, '/suppliers?limit=1');
    const supplierId = String((Array.isArray(sup) ? sup : sup.data)[0].id);
    const g = GOLDEN.DKSH;
    for (const [name, file] of cases) {
      const mb = file.buffer.length / 1024 / 1024;
      const before = await apiGet<Credits>(request, token, '/credits');
      const r = await request.post(`${OCR_API_URL}/upload`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        multipart: { 'files[]': file, supplier_id: supplierId, upload_source: 'WEB' },
      });
      const body = await r.json().catch(() => ({}));
      if (mb > 10) {
        const after = await apiGet<Credits>(request, token, '/credits');
        console.log(`${name} ${mb.toFixed(1)}MB → ${r.status()} ${body.message ?? ''} | เครดิต ${before.quota_remaining} → ${after.quota_remaining}`);
        expect.soft(r.status(), `${name} > 10 MB ต้องถูกปฏิเสธ`).toBeGreaterThanOrEqual(400);
        expect.soft(body.message, `${name} ข้อความบอกสาเหตุ`).toMatch(/10\s*MB|ขนาด/);
        expect.soft(after.quota_remaining, `${name} ไม่หักเครดิต`).toBe(before.quota_remaining);
        continue;
      }
      if (name === 'HEIC') { // server รับเฉพาะ WEBP/JPG/PNG/PDF — HEIC ถูกแปลงเป็น webp ฝั่ง client (UPL-015c)
        console.log(`${name} ${mb.toFixed(1)}MB ผ่าน API ตรง → ${r.status()} ${body.message ?? ''}`);
        expect.soft(r.status(), `${name} ผ่าน API ตรงต้องถูกปฏิเสธพร้อมเหตุผล`).toBe(422);
        continue;
      }
      expect.soft(r.status(), `${name} ${mb.toFixed(1)}MB อัปโหลด → ${JSON.stringify(body).slice(0, 200)}`).toBeLessThan(300);
      if (r.status() >= 300) continue;
      const id = (Array.isArray(body.data) ? body.data[0] : body.data).id;
      let d: any;
      const t0 = Date.now();
      await expect.poll(async () => (d = await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: OCR_TIMEOUT, intervals: [3_000] }).toMatch(/READY|FAILED/);
      const after = await apiGet<Credits>(request, token, '/credits');
      console.log(`${name} ${mb.toFixed(1)}MB → DOC ${d.document_code} ${d.status} ${((Date.now() - t0) / 1000).toFixed(0)}s ${d.error_message ?? ''} | doc_no=${d.doc_no_ocr} items=${d.items.length} net=${d.total_amount_ocr} vat=${d.vat_type_ocr} | เครดิต ${before.quota_remaining} → ${after.quota_remaining}`);
      expect.soft(d.status, `${name} ${d.error_message ?? ''}`).toBe('READY');
      expect.soft(d.doc_no_ocr, `${name} เลขบิล`).toBe(g.header.docNo);
      expect.soft(Number(d.total_amount_ocr), `${name} ยอดสุทธิ`).toBeCloseTo(g.summary.net, 2);
      expect.soft(d.items.length, `${name} จำนวนรายการ`).toBe(g.items.length);
      expect.soft(before.quota_remaining - after.quota_remaining, `${name} หัก 1 เครดิต`).toBe(1);
    }
  });
  test('TC-UPL-044 JPG ไฟล์เดียวกันอัปโหลดผ่านหน้าเว็บ → READY (หน้าเว็บแปลงเป็น webp ก่อนส่ง)', async ({ page, request }) => {
    const req = createRequire(import.meta.url);
    const out = path.join(req('os').tmpdir(), 'ocr-gr-formats', 'dksh-2000.jpg');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    req('child_process').execFileSync('sips', ['-s', 'format', 'jpeg', '-r', '90', '-Z', '2000', ocrImage('DKSH', 'IMG_5053.HEIC'), '--out', out], { stdio: 'ignore' });
    const token = await apiToken(request);
    const ocr = new OcrGrPage(page);
    await ocr.login(); await ocr.gotoList(); await ocr.openUploadModal();
    await ocr.selectFiles(out);
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/ocr-gr/upload') && r.request().method() === 'POST'),
      ocr.submitBtn.click(),
    ]);
    const id = (await res.json()).data.id;
    let d: any;
    await expect.poll(async () => (d = await apiGet<any>(request, token, `/documents/${id}`)).status, { timeout: OCR_TIMEOUT, intervals: [3_000] }).toMatch(/READY|FAILED/);
    console.log(`หน้าเว็บ JPG 2000px → DOC ${d.document_code} ${d.status} doc_no=${d.doc_no_ocr} net=${d.total_amount_ocr}`);
    expect.soft(d.status, d.error_message ?? '').toBe('READY');
    expect.soft(d.doc_no_ocr).toBe(GOLDEN.DKSH.header.docNo);
  });
});
