/**
 * OCR GR — ชุด UI / Validation ที่ "ไม่เสียเครดิต" (รันได้ทุกวัน)
 * อ้างอิง: TestCases_OCR_GR_v0.2.xlsx (SRS v1.0) — ชื่อเทสขึ้นต้นด้วย TC-ID
 * URL: https://app-stg.arincare.com/companies/goods-receipts/ocr
 *
 * หลักการ: ตรวจตาม SRS/TC — จุดที่รู้แล้วว่าระบบจริงต่างจาก SRS ใช้ test.fail() พร้อมอ้างประเด็น (Q-x / FR)
 *   → ถ้าวันหนึ่งระบบถูกแก้ให้ตรง SRS เทสจะ "unexpectedly passed" เตือนให้ถอด test.fail ออก
 * ทุกเคสในไฟล์นี้เลือกไฟล์ใน modal แต่ไม่กด "อัปโหลด" → ไม่มีการเขียนข้อมูล/หักเครดิต
 * (มี guard ดัก POST /ocr-gr/upload ทุกเทส — ถ้าเกิดขึ้นเทส fail ทันที)
 *
 * ชุดที่ต้องอัปโหลดจริงอยู่ใน ocr-gr-upload.spec.ts (เปิดด้วย OCR_UPLOAD=1)
 */
import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import {
  OcrGrPage, DESKTOP_UA, OCR_API, OCR_URL, apiToken, apiGet, apiDocs, padTo, Credits, UploadFile,
} from '../../pages/OcrGrPage.js';
import { ocrImage, ocrJpg, syntheticPdf } from '../../pages/ocrTestFiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JPG = fs.readFileSync(ocrJpg('DKSH', 'IMG_5053.HEIC')); // รูปจริงจาก 12-25 แปลงเป็น JPEG
const MB = 1024 * 1024;
const jpg = (name: string, buffer: Buffer = JPG): UploadFile => ({ name, mimeType: 'image/jpeg', buffer });

test.use({ userAgent: DESKTOP_UA });

let ocr: OcrGrPage;
test.beforeEach(async ({ page }) => {
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().includes('/ocr-gr/upload')) throw new Error('ชุด UI ห้ามอัปโหลดจริง (เสียเครดิต)');
  });
  ocr = new OcrGrPage(page);
  await ocr.login();
  await ocr.gotoList();
});

// ───────────────────────── 3.1 Document Upload ─────────────────────────
test.describe('3.1 Document Upload', () => {
  test('TC-UPL-001 เข้าหน้ารายการได้ แสดงตาราง/ตัวกรอง/แถบเครดิต/ปุ่มอัปโหลด', async () => {
    await expect(ocr.keyword).toBeVisible();
    await expect(ocr.supplierFilter).toBeVisible();
    await expect(ocr.creditBox).toBeVisible();
    await expect(ocr.uploadBtn).toBeEnabled();
    await expect(ocr.headers.first()).toBeVisible();
  });

  test('TC-UPL-004 dropdown ผู้จำหน่ายใน modal แสดง supplier ของร้านครบตาม API', async ({ request }) => {
    const token = await apiToken(request);
    const sup = await apiGet(request, token, '/suppliers?limit=100');
    const list: any[] = Array.isArray(sup) ? sup : sup.data ?? [];
    await ocr.openUploadModal(false);
    const options = await ocr.supplierSelect.locator('option:not([value=""])').allInnerTexts();
    expect(options.length, 'จำนวน supplier ใน dropdown = API').toBe(list.length);
    // หมายเหตุ: FR-002 ต้อง "ค้นหาบางส่วนได้" — ตอนนี้เป็น native <select> ไม่มีช่องค้นหา (บันทึกใน Actual)
  });

  test('TC-UPL-005 ไม่เลือกผู้จำหน่าย → ยืนยันไม่ได้', async () => {
    // 2026-11-09: ผู้จำหน่ายเป็นช่องบังคับแล้ว (เดิม "(ไม่บังคับ)")
    await ocr.openUploadModal(false);
    await ocr.selectFiles([jpg('valid.jpg')]);
    await expect(ocr.submitBtn).toBeDisabled();
    await ocr.supplierSelect.selectOption({ index: 1 });
    await expect(ocr.submitBtn).toBeEnabled();
  });

  test('TC-UPL-011 drag & drop ไฟล์ลง dropzone ได้', async ({ page }) => {
    await ocr.openUploadModal();
    const dt = await page.evaluateHandle(async () => {
      const c = document.createElement('canvas'); c.width = c.height = 400;
      const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 400, 400);
      ctx.fillStyle = '#000'; ctx.fillText('ใบส่งของ TEST', 20, 40);
      const blob: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png'));
      const d = new DataTransfer(); d.items.add(new File([blob], 'dragged.png', { type: 'image/png' }));
      return d;
    });
    await ocr.dropzone.dispatchEvent('dragenter', { dataTransfer: dt });
    await ocr.dropzone.dispatchEvent('dragover', { dataTransfer: dt });
    await ocr.dropzone.dispatchEvent('drop', { dataTransfer: dt });
    await expect(ocr.fileItem(0)).toContainText('dragged');
    await expect(ocr.submitBtn).toBeEnabled();
  });

  test('TC-UPL-012 [BVA] ไฟล์ 10MB พอดี (10,485,760 bytes) → รับได้', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('exact10.jpg', padTo(JPG, 10 * MB))]);
    await expect(ocr.fileErrors).toHaveCount(0);
    await expect(ocr.submitBtn).toBeEnabled();
  });

  test('TC-UPL-013 [BVA] ไฟล์ 10MB + 1 byte → ถูกปฏิเสธ ไม่คิดเครดิต', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('over10.jpg', padTo(JPG, 10 * MB + 1))]);
    await expect(ocr.fileItem(0)).toContainText(/ไม่เกิน 10 ?MB/);
    await expect(ocr.selectedFiles).toContainText('ใช้ 0 เครดิต');
    await expect(ocr.submitBtn).toBeDisabled();
  });

  test('TC-UPL-014 [BVA] ไฟล์ 9.9MB → รับได้', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('9_9.jpg', padTo(JPG, Math.floor(9.9 * MB)))]);
    await expect(ocr.fileErrors).toHaveCount(0);
    await expect(ocr.submitBtn).toBeEnabled();
  });

  const BAD_TYPES: UploadFile[] = [
    { name: 'a.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64') },
    { name: 'a.tiff', mimeType: 'image/tiff', buffer: Buffer.from('49492A00080000000000', 'hex') },
    { name: 'a.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('PK\x03\x04') },
    { name: 'a.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK\x03\x04') },
    { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') },
  ];

  // 2026-11-04: GIF จริง (1×1) ถูกแปลงเป็น webp และคิด 1 เครดิต → เคสนี้ fail จริง (FR-003 ไม่รองรับ GIF)
  test('TC-UPL-015a ไฟล์ชนิดที่ไม่รองรับ (gif/tiff/docx/xlsx/txt) → ถูกปฏิเสธ ไม่คิดเครดิต', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles(BAD_TYPES);
    // ไฟล์อาจถูกกรองทิ้งตั้งแต่ file picker หรือขึ้นเป็นแถว error — ยอมรับทั้งสองแบบ แต่ต้องไม่คิดเครดิตและกดอัปโหลดไม่ได้
    await expect(ocr.selectedFiles).toContainText('ใช้ 0 เครดิต');
    await expect(ocr.submitBtn).toBeDisabled();
  });

  test('TC-UPL-015b ข้อความ error ระบุว่ารองรับเฉพาะ JPG, PNG, PDF', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([BAD_TYPES[4]]);
    await expect(ocr.fileItem(0)).toHaveClass(/ocr-file-item-error/);
    await expect(ocr.fileItem(0)).toContainText(/JPG.*PNG.*PDF|รองรับ/);
  });

  // Q-6 สรุปแล้ว: ระบบรองรับ HEIC (dropzone ระบุ "WEBP, JPG, PNG, HEIC") — แปลงเป็น webp ฝั่ง client
  test('TC-UPL-015c ไฟล์ HEIC → รับได้ แปลงเป็น webp คิด 1 เครดิต (Q-6)', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles(ocrImage('DKSH', 'IMG_5053.HEIC'));
    await expect(ocr.fileErrors).toHaveCount(0);
    await expect(ocr.fileItem(0)).toContainText('.webp');
    await expect(ocr.selectedFiles).toContainText('ใช้ 1 เครดิต');
    await expect(ocr.submitBtn).toBeEnabled();
  });

  // PDF สังเคราะห์ (test-data/ocr-gr/pdf/synthetic_*.pdf) — เลือกไฟล์อย่างเดียว ไม่กดอัปโหลด
  test('TC-SEC-007 PDF ที่ฝัง JavaScript (/OpenAction /JS) → ถูกปฏิเสธ', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles(syntheticPdf('synthetic_embedded_javascript.pdf'));
    await expect(ocr.selectedFiles).not.toContainText('กำลังตรวจสอบไฟล์', { timeout: 30_000 });
    await expect(ocr.fileItem(0)).toContainText('สคริปต์');
    await expect(ocr.submitBtn).toBeDisabled();
  });

  test('TC-UPL-010b PDF ปกติที่มีไบต์ "/js" ในเนื้อหา (ไม่มี JavaScript) → ต้องรับได้', async () => {
    // BUG-OCR-25: ระบบค้น "/js" แบบ raw bytes → PDF ภาพสแกนจริง 4/5 ไฟล์ถูกปฏิเสธเพราะไบต์ใน JPEG บังเอิญเป็น "/Js"
    await ocr.openUploadModal();
    await ocr.selectFiles(syntheticPdf('synthetic_text_with_js_bytes.pdf'));
    await expect(ocr.selectedFiles).not.toContainText('กำลังตรวจสอบไฟล์', { timeout: 30_000 });
    await expect(ocr.fileErrors).toHaveCount(0);
    await expect(ocr.submitBtn).toBeEnabled();
  });

  test('TC-UPL-016 ไฟล์ 0 byte → ถูกปฏิเสธ พร้อมข้อความ ไม่คิดเครดิต', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('zero.jpg', Buffer.alloc(0))]);
    await expect(ocr.fileItem(0)).toHaveClass(/ocr-file-item-error/);
    await expect(ocr.fileItem(0).locator('.ocr-file-error-text')).not.toBeEmpty();
    await expect(ocr.selectedFiles).toContainText('ใช้ 0 เครดิต');
    await expect(ocr.submitBtn).toBeDisabled();
  });

  test('TC-UPL-017 นามสกุลตัวพิมพ์ใหญ่ .JPG / .Png → รับได้', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('UPPER.JPG'), { name: 'Mixed.Png', mimeType: 'image/png', buffer: JPG }]);
    await expect(ocr.fileErrors).toHaveCount(0);
    await expect(ocr.submitBtn).toContainText('2 เครดิต');
  });

  test('TC-UPL-018 ชื่อไฟล์ภาษาไทยยาว 200 ตัวอักษร มีช่องว่าง → แสดงชื่อถูกต้อง', async () => {
    const base = ('ใบส่งของ บริษัท ทดสอบ ').repeat(10).slice(0, 196);
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg(`${base}.jpg`)]);
    await expect(ocr.fileErrors).toHaveCount(0);
    // รูปถูกแปลงเป็น .webp — ตรวจเฉพาะส่วนต้นของชื่อ
    await expect(ocr.fileItem(0).getByTestId('ocr-file-name')).toContainText('ใบส่งของ บริษัท ทดสอบ');
  });

  test('TC-UPL-019 ไฟล์ .exe เปลี่ยนชื่อเป็น .jpg → ถูกปฏิเสธฝั่ง client', async () => {
    // ฝั่ง server (magic bytes) ต้องยิง API ตรง — อยู่ในชุด upload
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('virus.jpg', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(2048)]))]);
    await expect(ocr.fileItem(0)).toHaveClass(/ocr-file-item-error/);
    await expect(ocr.submitBtn).toBeDisabled();
  });

  test('TC-UPL-023 เครดิตคงเหลือหน้ารายการ = ใน modal = API', async ({ request }) => {
    const c = await apiGet<Credits>(request, await apiToken(request), '/credits');
    await expect(ocr.freeRemaining).toHaveText(`${c.free_credit_remaining}/${c.free_credit_limit}`);
    await expect(ocr.walletBalance).toHaveText(String(c.wallet_balance));
    await ocr.openUploadModal();
    await expect(ocr.modalQuotaRemaining).toHaveText(String(c.quota_remaining));
  });

  test('TC-UPL-030 [FR-006/FR-014] เลือกไฟล์มากกว่าเครดิตคงเหลือ → กดอัปโหลดไม่ได้', async ({ request }) => {
    const c = await apiGet<Credits>(request, await apiToken(request), '/credits');
    test.skip(c.quota_remaining > 8, 'เครดิตเหลือมาก — ไม่ทดสอบเพื่อเลี่ยงไฟล์จำนวนมาก');
    await ocr.openUploadModal();
    await ocr.selectFiles(Array.from({ length: c.quota_remaining + 1 }, (_, i) => jpg(`p${i}.jpg`)));
    await expect(ocr.submitBtn).toBeDisabled();
  });

  test('TC-UPL-036 [OI-3] เลือก 3 ไฟล์พร้อมกัน → รวมเป็น 3 หน้า ใช้ 3 เครดิต แจ้งชัดเจน', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([1, 2, 3].map(i => jpg(`m${i}.jpg`)));
    await expect(ocr.selectedFiles).toContainText('3 ไฟล์');
    await expect(ocr.selectedFiles).toContainText('ใช้ 3 เครดิต');
    await expect(ocr.submitBtn).toContainText(/3 เครดิต/); // ปุ่มไม่แสดงจำนวนหน้าแล้ว (release 11/11)
  });

  test('TC-UPL-036b ไฟล์ดีปนไฟล์เสีย → คิดเครดิตเฉพาะไฟล์ที่ใช้ได้', async () => {
    await ocr.openUploadModal();
    await ocr.selectFiles([jpg('ok.jpg'), jpg('bad.jpg', Buffer.alloc(0))]);
    await expect(ocr.fileErrors).toHaveCount(1);
    await expect(ocr.submitBtn).toContainText(/1 เครดิต/); // ปุ่มไม่แสดงจำนวนหน้าแล้ว (release 11/11)
  });
});

// ───────────────────────── 3.4 Document List & Tracking ─────────────────────────
test.describe('3.4 Document List', () => {
  test('TC-LST-001 คอลัมน์ครบ: วัน-เวลา, ช่องทาง, เลขที่เอกสาร, ผู้จำหน่าย, สถานะ, GR Code, การดำเนินการ', async () => {
    const h = (await ocr.headers.allInnerTexts()).join('|');
    for (const col of [/วันที่/, /ช่องทาง/, /เลขที่เอกสาร/, /ผู้จัดจำหน่าย|ผู้จำหน่าย/, /สถานะ/, /เลขที่ใบรับสินค้า|GR/, /การกระทำ|ดำเนินการ/]) {
      expect(h).toMatch(col);
    }
  });

  test('TC-LST-004 ไม่มีเอกสาร → empty state พร้อมคำแนะนำ', async ({ request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    test.skip(docs.length > 0, 'ร้านมีเอกสารแล้ว — ใช้ร้านที่ว่าง');
    await expect(ocr.tableBody).toContainText(/ไม่มีข้อมูล/);
    await expect(ocr.tableBody).toContainText(/อัปโหลดใบรับสินค้า/);
  });

  test('TC-LST-005 ตัวกรองสถานะครบ 4 สถานะ', async () => {
    for (const s of ['ready', 'processing', 'completed', 'failed'] as const) await expect(ocr.statusCheckbox(s)).toBeAttached();
    for (const label of ['รอตรวจสอบ', 'กำลังประมวลผล', 'เสร็จสมบูรณ์', 'ไม่สำเร็จ']) await expect(ocr.statusList).toContainText(label);
  });

  test('TC-LST-006 ค้นหาด้วยเลขที่เอกสาร → พบรายการที่ตรง', async ({ request, page }) => {
    const docs = await apiDocs(request, await apiToken(request));
    test.skip(docs.length === 0, 'ยังไม่มีเอกสาร');
    const docNo: string = docs[0].document_code;
    // 2026-11-04: ค้น DOC-1 ได้ 0 รายการ (BUG-OCR-03) — 2026-11-09 เลขเป็น DOC-YYYYMMDD-NNN
    await ocr.search({ keyword: docNo });
    await expect(ocr.rows.filter({ hasText: docNo })).not.toHaveCount(0);
    expect(page.url()).toContain(OCR_URL);
  });

  test('TC-LST-008 กรองสถานะ "กำลังประมวลผล" → แสดงเฉพาะสถานะนั้น', async ({ request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    test.skip(!docs.some(d => d.status === 'PROCESSING'), 'ไม่มีเอกสาร Processing');
    await ocr.search({ status: ['processing'] });
    const statuses = await ocr.rows.locator('td').filter({ hasText: /รอตรวจสอบ|กำลังประมวลผล|เสร็จสมบูรณ์|ไม่สำเร็จ/ }).allInnerTexts();
    expect(statuses.length).toBeGreaterThan(0);
    for (const s of statuses) expect(s).toContain('กำลังประมวลผล');
  });

  test('TC-LST-010 วันเริ่ม > วันสิ้นสุด → ไม่ error', async ({ page }) => {
    const errors: number[] = [];
    page.on('response', r => { if (r.url().includes('/ocr-gr/') && r.status() >= 500) errors.push(r.status()); });
    await ocr.search({ from: '2026-11-30', to: '2026-11-01' });
    expect(errors, 'ไม่มี 5xx').toEqual([]);
    await expect(ocr.uploadBtn).toBeVisible();
  });

  test('TC-LST-011 ล้างค่า (รีเซ็ต) → ตัวกรองกลับค่าเริ่มต้น', async () => {
    await ocr.search({ keyword: 'zzz-not-found', status: ['failed'] });
    await ocr.resetBtn.click();
    await expect(ocr.keyword).toHaveValue('');
    await expect(ocr.statusCheckbox('failed')).not.toBeChecked();
  });

  test("TC-LST-012 ค้นหาคำไม่มี / อักขระพิเศษ ' \" % _ <script> → ไม่พบข้อมูล ไม่ error ไม่ execute", async ({ page }) => {
    let dialog = false;
    page.on('dialog', d => { dialog = true; d.dismiss(); });
    const errors: number[] = [];
    page.on('response', r => { if (r.url().includes('/ocr-gr/') && r.status() >= 500) errors.push(r.status()); });
    for (const kw of [`' OR 1=1 --`, `"%_`, `<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`]) {
      await ocr.search({ keyword: kw });
      await expect(ocr.tableBody).toContainText('ไม่มีข้อมูล');
    }
    expect(dialog, 'ไม่มี alert จาก XSS').toBe(false);
    expect(errors).toEqual([]);
  });

  test('TC-LST-016a เอกสาร Processing → เปิดหน้าตรวจสอบตรง ๆ ไม่ได้', async ({ request, page }) => {
    const doc = (await apiDocs(request, await apiToken(request))).find(d => d.status === 'PROCESSING');
    test.skip(!doc, 'ไม่มีเอกสาร Processing');
    test.fail(true, 'FR-033: ระบบเปิดหน้าตรวจสอบได้แม้สถานะ กำลังประมวลผล');
    await ocr.gotoDoc(doc!.id);
    await expect(page.getByTestId('ocr-verification-view')).toBeHidden();
  });

  test('TC-LST-016b / TC-GRC-021 เอกสาร Processing → ปุ่มบันทึกร่าง/ยืนยันสร้าง GR ใช้ไม่ได้', async ({ request }) => {
    const doc = (await apiDocs(request, await apiToken(request))).find(d => d.status === 'PROCESSING');
    test.skip(!doc, 'ไม่มีเอกสาร Processing');
    await ocr.gotoDoc(doc!.id);
    await expect(ocr.statusBadge).toContainText('กำลังประมวลผล');
    await expect(ocr.confirmGrBtn).toBeDisabled();
    await expect(ocr.saveDraftBtn).toBeDisabled();
    await expect(ocr.actionReason).toContainText('ประมวลผล');
  });

  test('TC-LST-018 ช่องทาง = WEB สำหรับเอกสารที่อัปโหลดจากเว็บ', async ({ request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    test.skip(docs.length === 0, 'ยังไม่มีเอกสาร');
    expect(docs.filter(d => d.upload_source !== 'WEB')).toEqual([]);
    await expect(ocr.rows.first()).toContainText(/WEB|เว็บ/);
  });
});

// ───────────────────────── 3.3 OCR / 3.5 Viewer ─────────────────────────
test.describe('3.3 OCR / 3.5 Viewer', () => {
  test('TC-OCR-017 / NFR-001 ไม่มีเอกสารค้าง Processing เกิน timeout (10 นาที)', async ({ request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    const now = Date.now();
    const stuck = docs
      .filter(d => d.status === 'PROCESSING')
      .filter(d => now - new Date(d.created_at.replace(' ', 'T') + '+07:00').getTime() > 10 * 60_000)
      .map(d => `#${d.id} created ${d.created_at}`);
    expect(stuck, 'FR-025: เกิน timeout ต้องเปลี่ยนเป็น Failed + คืนเครดิตอัตโนมัติ').toEqual([]);
  });

  test('TC-SUP-001 หน้าตรวจสอบแสดงภาพเอกสารต้นฉบับได้ (ซูม/หมุน)', async ({ request, page }) => {
    // เอกสาร FAILED เปิดหน้าตรวจสอบไม่ได้ (redirect กลับหน้ารายการ) → ใช้เอกสารที่ OCR เสร็จแล้ว
    const doc = (await apiDocs(request, await apiToken(request))).find(d => ['READY', 'COMPLETED'].includes(d.status));
    test.skip(!doc, 'ไม่มีเอกสาร Ready to Verify / Completed');
    await ocr.gotoDoc(doc!.id);
    await expect(page.getByTestId('ocr-document-viewer')).toBeVisible();
    await expect(ocr.imageError, 'ภาพต้องโหลดได้ (API คืน image/webp 200)').toBeHidden();
    await expect(ocr.viewerImage).toBeVisible();
    await page.getByTestId('btn-zoom-in').click();
    await expect(page.getByTestId('ocr-zoom-label')).not.toHaveText('100%');
    await page.getByTestId('btn-rotate-doc').click();
    await page.getByTestId('btn-reset-zoom').click();
    await expect(page.getByTestId('ocr-zoom-label')).toHaveText('100%');
  });
});

// ───────────────────────── 4.3 Security ─────────────────────────
test.describe('4.3 Security', () => {
  test('TC-UPL-003 ไม่ login เปิด URL หน้า OCR ตรง ๆ → redirect ไปหน้า login', async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: DESKTOP_UA });
    const p = await ctx.newPage();
    await p.goto(`${process.env.BASE_URL ?? 'https://app-stg.arincare.com'}${OCR_URL}`, { waitUntil: 'domcontentloaded' });
    await expect(p).toHaveURL(/login/);
    await ctx.close();
  });

  test('TC-SEC-001 เรียก API ocr-gr โดยไม่มี token → 401 ทุก endpoint', async ({ request }) => {
    for (const ep of ['/credits', '/documents', '/documents/1', '/documents/1/images/1', '/suppliers?limit=1', '/units']) {
      const r = await request.get(`${OCR_API}${ep}`, { headers: { Accept: 'application/json' } });
      expect.soft(r.status(), `GET ${ep}`).toBe(401);
    }
    const up = await request.post(`${OCR_API}/upload`, { headers: { Accept: 'application/json' }, multipart: { files: jpg('x.jpg') } });
    expect.soft(up.status(), 'POST /upload').toBe(401);
  });

  test('TC-LST-021 / TC-SEC-005 เปิดเอกสารของร้านอื่นด้วย document ID → 403/404 ไม่รั่วข้อมูล', async ({ request }) => {
    // id เอกสารเป็นเลขรวมทั้งระบบ — id ที่ไม่อยู่ในรายการของร้านเรา (ต่ำกว่า max) คือของร้านอื่น
    const token = await apiToken(request);
    const own = new Set((await apiDocs(request, token)).map(d => d.id));
    const others = Array.from({ length: Math.max(0, ...own) }, (_, i) => i + 1).filter(id => !own.has(id)).slice(0, 5);
    test.skip(others.length === 0, 'ยังไม่มีเอกสารของร้านอื่นแทรกในช่วง id');
    for (const id of others) {
      for (const ep of [`/documents/${id}`, `/documents/${id}/images/1`]) {
        const r = await request.get(`${OCR_API}${ep}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
        // ต้องไม่ได้ข้อมูลของร้านอื่น: 403/404 หรือ (ถ้าเป็น JSON 200) ต้องเป็นเอกสารของร้านเราเท่านั้น
        if (r.status() === 200 && r.headers()['content-type']?.includes('json')) {
          expect.soft(own.has((await r.json()).data.id), `GET ${ep} คืนเอกสารที่ไม่ใช่ของร้านเรา`).toBe(true);
        } else {
          expect.soft([403, 404], `GET ${ep} → ${r.status()}`).toContain(r.status());
        }
      }
    }
  });

  test('TC-LST-021b GET /documents/{id} คืนเอกสาร id นั้นเท่านั้น (id ที่ไม่มีอยู่ → 404)', async ({ request }) => {
    const token = await apiToken(request);
    const own = (await apiDocs(request, token)).map(d => d.id);
    const wrong: string[] = [];
    for (let id = 1; id <= Math.max(...own) + 10; id++) {
      const r = await request.get(`${OCR_API}/documents/${id}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
      const got = r.status() === 200 ? (await r.json()).data.id : null;
      if (own.includes(id) ? got !== id : r.status() !== 404) wrong.push(`/documents/${id} → ${r.status()} id=${got}`);
    }
    expect(wrong, 'BUG-OCR-11: ค้นเอกสารด้วย id แบบ substring ของ document_code').toEqual([]);
  });

  test('TC-SEC-002 ภาพต้นฉบับไม่ใช่ public URL (ต้องมี token)', async ({ request }) => {
    const docs = await apiDocs(request, await apiToken(request));
    test.skip(docs.length === 0, 'ยังไม่มีเอกสาร');
    const url = `${OCR_API.replace(/\/ocr-gr$/, '')}/${docs[0].image_url}`;
    const r = await request.get(url);
    expect(r.status()).toBe(401);
  });
});
