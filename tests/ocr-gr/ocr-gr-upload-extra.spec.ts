/**
 * OCR GR — เคสอัปโหลดที่ยังไม่ได้รัน (TC-UPL-008/009/024/026/028/031/035)
 * ใช้เครดิตร้าน A ~7 เครดิต (เครดิตซื้อ) — ตั้ง OCR_UPLOAD=1 · ผล → results/ocr-gr/remaining/results.jsonl
 */
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { OcrGrPage, DESKTOP_UA, OCR_API, USER2, STORE_B, apiToken, apiGet, apiDocs, Credits } from '../../pages/OcrGrPage.js';
import { ocrImage, ocrJpg } from '../../pages/ocrTestFiles.js';

const OUT = 'results/ocr-gr/remaining';
const H = (t: string) => ({ Authorization: `Bearer ${t}`, Accept: 'application/json' });
const rec = (id: string, ok: boolean, actual: string) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id, status: ok ? 'Pass' : 'Fail', actual }) + '\n');
  expect.soft(ok, `${id}: ${actual}`).toBe(true);
};
const isUpload = (u: string) => u.endsWith('/ocr-gr/upload');
const mb = (n: number) => (n / 1024 / 1024).toFixed(1) + 'MB';

test.use({ userAgent: DESKTOP_UA, viewport: { width: 1366, height: 900 } });
test.describe.configure({ timeout: 180_000 });

test.describe('อัปโหลดเพิ่มเติม (ร้าน A)', () => {
  test.skip(process.env.OCR_UPLOAD !== '1', 'ใช้เครดิตจริง — ตั้ง OCR_UPLOAD=1');
  let t = '';
  const credits = (r: APIRequestContext) => apiGet<Credits>(r, t, '/credits');
  const ids = async (r: APIRequestContext) => new Set((await apiDocs(r, t)).map(d => d.id));
  test.beforeEach(async ({ request }) => { t ||= await apiToken(request); });

  /** อัปโหลดผ่านหน้าเว็บ คืน response + ข้อความเครดิตก่อน/หลัง (ไม่ reload) */
  async function uiUpload(page: Page, file: string) {
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
    const boxBefore = (await ocr.creditBox.innerText()).replace(/\s+/g, ' ');
    await ocr.openUploadModal();
    const modalBefore = (await ocr.modalQuotaRemaining.innerText().catch(() => '')).replace(/\s+/g, ' ');
    await ocr.selectFiles(file);
    const [res] = await Promise.all([page.waitForResponse(r => isUpload(r.url()) && r.request().method() === 'POST'), ocr.submitBtn.click()]);
    await page.waitForTimeout(2500);
    const boxAfter = (await ocr.creditBox.innerText()).replace(/\s+/g, ' ');
    return { ocr, res, body: await res.json().catch(() => ({})), boxBefore, boxAfter, modalBefore };
  }

  test('TC-UPL-008 + TC-UPL-024 PNG ~3MB ผ่านหน้าเว็บ → Processing; แถบเครดิตอัปเดตโดยไม่ refresh', async ({ page, request }) => {
    const png = path.join(os.tmpdir(), 'ocr-gr-png', 'dksh-3mb.png');
    fs.mkdirSync(path.dirname(png), { recursive: true });
    execFileSync('sips', ['-s', 'format', 'png', '-Z', '1700', ocrJpg('DKSH', 'IMG_5053.HEIC'), '--out', png], { stdio: 'ignore' });
    const c0 = await credits(request);
    const u = await uiUpload(page, png);
    const c1 = await credits(request);
    await page.screenshot({ path: `${OUT}/TC-UPL-024.png` });
    rec('TC-UPL-008', u.res.status() === 200 && u.body.data?.status === 'PROCESSING',
      `PNG ${mb(fs.statSync(png).size)} → ${u.res.status()} ${u.body.data?.document_code} ${u.body.data?.status}; หน้าเว็บแปลงเป็น ${u.res.request().headers()['content-type']?.split(';')[0]}`);
    const num = (s: string) => (s.match(/\d[\d,]*/g) ?? []).join(' ');
    rec('TC-UPL-024', c1.quota_remaining === c0.quota_remaining - 1 && u.boxAfter !== u.boxBefore && num(u.boxAfter).includes(String(c1.wallet_balance)),
      `API คงเหลือ ${c0.quota_remaining}→${c1.quota_remaining} (ฟรี ${c1.free_credit_remaining}/${c1.free_credit_limit}, ซื้อ ${c1.wallet_balance}); ` +
      `แถบเครดิตก่อน "${u.boxBefore}" → หลังอัปโหลด (ไม่ refresh) "${u.boxAfter}"; modal ก่อนอัปโหลด "${u.modalBefore}"`);
  });

  test('TC-UPL-009 PDF 1 หน้า (text-based) ผ่านหน้าเว็บ → Processing', async ({ page, browser, request }) => {
    // สร้าง PDF ที่มี text layer จริงด้วย Chromium (ใบส่งของสังเคราะห์)
    const p2 = await browser.newPage();
    await p2.setContent(`<div style="font:14px sans-serif;padding:40px"><h2>ใบส่งสินค้า / DELIVERY NOTE</h2>
      <p>บริษัท ดีเคเอสเอช (ประเทศไทย) จำกัด · เลขประจำตัวผู้เสียภาษี 0105536111111</p><p>เลขที่ DN-QA-0001 · วันที่ 24/11/2026</p>
      <table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><th>รายการ</th><th>จำนวน</th><th>หน่วย</th><th>ราคา/หน่วย</th><th>รวม</th></tr>
      <tr><td>PARACETAMOL 500 MG TAB</td><td>10</td><td>กล่อง</td><td>100.00</td><td>1,000.00</td></tr>
      <tr><td>AMOXICILLIN 500 MG CAP</td><td>5</td><td>กล่อง</td><td>200.00</td><td>1,000.00</td></tr></table>
      <p style="text-align:right">รวม 2,000.00 · VAT 7% 140.00 · สุทธิ 2,140.00</p></div>`);
    const pdf = path.join(os.tmpdir(), 'ocr-gr-png', 'text-dn.pdf');
    await p2.pdf({ path: pdf, format: 'A4' });
    await p2.close();
    const hasText = fs.readFileSync(pdf).includes('/Font');
    const u = await uiUpload(page, pdf);
    await page.screenshot({ path: `${OUT}/TC-UPL-009.png` });
    rec('TC-UPL-009', hasText && u.res.status() === 200 && u.body.data?.status === 'PROCESSING',
      `PDF text-based ${mb(fs.statSync(pdf).size)} (มี font=${hasText}) → ${u.res.status()} ${u.body.data?.document_code} ${u.body.data?.status}, ${u.body.data?.total_page ?? '?'} หน้า`);
  });

  test('TC-UPL-026 อัปโหลดต่อเนื่อง 3 ครั้งในวันเดียว → running number เรียงต่อกัน', async ({ request }) => {
    const sup = await apiGet<any>(request, t, '/suppliers?limit=1');
    const supplierId = String((Array.isArray(sup) ? sup : sup.data)[0].id);
    const buf = fs.readFileSync(ocrJpg('DKSH', 'IMG_5053.HEIC'));
    const codes: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await request.post(`${OCR_API}/upload`, { headers: H(t), multipart: { 'files[]': { name: `seq${i}.jpg`, mimeType: 'image/jpeg', buffer: buf }, supplier_id: supplierId, upload_source: 'WEB' } });
      codes.push((await r.json()).data?.document_code ?? `HTTP ${r.status()}`);
    }
    const n = codes.map(c => Number(c.split('-').pop()));
    const day = new Set(codes.map(c => c.split('-')[1]));
    rec('TC-UPL-026', day.size === 1 && n[1] === n[0] + 1 && n[2] === n[1] + 1, `${codes.join(', ')}`);
  });

  test('TC-UPL-031 ดับเบิลคลิก/คลิกรัวปุ่มอัปโหลด → สร้าง 1 เอกสาร หัก 1 เครดิต', async ({ page, request }) => {
    const c0 = await credits(request);
    const before = await ids(request);
    let posts = 0;
    page.on('request', r => { if (isUpload(r.url()) && r.method() === 'POST') posts++; });
    const ocr = new OcrGrPage(page);
    await ocr.login();
    await ocr.gotoList();
    await ocr.openUploadModal();
    await ocr.selectFiles(ocrJpg('DKSH', 'IMG_5053.HEIC'));
    await ocr.submitBtn.dblclick();
    for (let i = 0; i < 3; i++) await ocr.submitBtn.click({ timeout: 500, force: true }).catch(() => {});
    await page.waitForTimeout(4000);
    const fresh = [...await ids(request)].filter(i => !before.has(i));
    const c1 = await credits(request);
    rec('TC-UPL-031', posts === 1 && fresh.length === 1 && c1.quota_remaining === c0.quota_remaining - 1,
      `ดับเบิลคลิก + คลิกอีก 3 ครั้ง → POST /upload ${posts} ครั้ง, เอกสารใหม่ ${fresh.length}, เครดิต ${c0.quota_remaining}→${c1.quota_remaining}`);
  });

  test('TC-UPL-035 เน็ตหลุดระหว่างอัปโหลด → ไม่มีเอกสารครึ่ง ๆ ไม่หักเครดิตถ้าไม่สร้างเอกสาร', async ({ page, request }) => {
    const ocr = new OcrGrPage(page);
    await ocr.login();
    const msgs = async () => (await page.locator('.swal2-popup, .toast, [role="alert"], .alert-danger, .ocr-upload-error').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 160);
    const out: string[] = [];
    // (ก) หลุดก่อนถึง server · (ข) server รับแล้วแต่ response หาย
    for (const [k, mode] of [['ก. หลุดก่อนถึง server', 'before'], ['ข. หลุดตอนรอ response', 'after']] as const) {
      const c0 = await credits(request);
      const before = await ids(request);
      await page.route('**/ocr-gr/upload', async route => {
        if (mode === 'after') await route.fetch().catch(() => {});
        await route.abort('internetdisconnected');
      });
      await ocr.gotoList();
      await ocr.openUploadModal();
      await ocr.selectFiles(ocrJpg('DKSH', 'IMG_5053.HEIC'));
      await ocr.submitBtn.click();
      await page.waitForTimeout(3000);
      const shown = await msgs();
      const stillOpen = await ocr.submitBtn.isVisible();
      await page.screenshot({ path: `${OUT}/TC-UPL-035${mode === 'before' ? 'a' : 'b'}.png` });
      await page.unroute('**/ocr-gr/upload');
      await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
      const fresh = (await apiDocs(request, t)).filter(d => !before.has(d.id));
      const c1 = await credits(request);
      const used = c0.quota_remaining - c1.quota_remaining;
      out.push(`${k}: ข้อความ "${shown || '(ไม่มี)'}", modal ยังเปิด=${stillOpen}; หลัง refresh เอกสารใหม่ ${fresh.length} (${fresh.map(d => `${d.document_code} ${d.status}`).join(', ')}), หักเครดิต ${used}`);
      // ต้องสอดคล้อง: ไม่มีเอกสาร → ไม่หัก; มีเอกสาร → หัก 1 และเอกสารสมบูรณ์ (ไม่ใช่ครึ่ง ๆ)
      expect.soft(used, k).toBe(fresh.length);
      if (mode === 'before') expect.soft(fresh.length, k).toBe(0);
      expect.soft(shown || '', `${k} ต้องแจ้งให้ลองใหม่`).not.toBe('');
    }
    rec('TC-UPL-035', test.info().errors.length === 0, out.join(' · '));
  });
});

test('TC-UPL-028 ร้านเครดิตคงเหลือ 0 → ปุ่มนำเข้าเอกสาร disable พร้อมข้อความ', async ({ page, request }) => {
  test.skip(!USER2.email, 'ต้องมีบัญชีร้าน B');
  const tB = await apiToken(request, USER2);
  const c = (await (await request.get(OCR_API.replace(/companies\/[^/]+/, `companies/${STORE_B.slug}`) + '/credits', { headers: H(tB) })).json()).data as Credits;
  test.skip(c.quota_remaining > 0, `ร้าน B ยังมีเครดิต ${c.quota_remaining}`);
  const ocr = new OcrGrPage(page);
  await ocr.login(USER2, STORE_B.name);
  await ocr.gotoList();
  const disabled = await ocr.uploadBtn.isDisabled();
  await ocr.uploadBtn.hover().catch(() => {});
  const tip = [await ocr.uploadBtn.getAttribute('title'), await ocr.uploadBtn.getAttribute('data-original-title')].filter(Boolean).join(' ');
  const box = (await ocr.creditBox.innerText()).replace(/\s+/g, ' ');
  const buy = await page.getByText(/ซื้อเครดิต|สั่งซื้อแพ็กเกจ|ซื้อแพ็กเกจ/).count();
  const warn = (await page.getByText(/เครดิตหมด|เครดิตไม่พอ/).allInnerTexts()).join(' ').replace(/\s+/g, ' ');
  await page.screenshot({ path: `${OUT}/TC-UPL-028.png` });
  rec('TC-UPL-028', disabled && !!warn,
    `ร้าน B คงเหลือ ${c.quota_remaining} (ฟรี ${c.free_credit_remaining}/${c.free_credit_limit}, ซื้อ ${c.wallet_balance}); ปุ่มนำเข้า disabled=${disabled}, tooltip "${tip}"; ` +
    `แถบเครดิต "${box}"; ข้อความ "${warn}"; ลิงก์ซื้อเครดิตบนหน้า ${buy} จุด (SRS เดิมบอกไม่มี flow ซื้อ แต่ระบบจริงมีหน้าซื้อเครดิตแล้ว)`);
});

test('TC-ZUE-001 อัปโหลด Zuellig โดยเลือกผู้จำหน่ายถูก → ไม่มี MISMATCH ชื่อ OCR ตรง golden', async ({ page, request }) => {
  test.skip(process.env.OCR_UPLOAD !== '1', 'ใช้เครดิตจริง — ตั้ง OCR_UPLOAD=1');
  const g = JSON.parse(fs.readFileSync('test-data/ocr-gr/golden.json', 'utf8')).ZUE;
  const t = await apiToken(request);
  const ocr = new OcrGrPage(page);
  await ocr.login();
  await ocr.gotoList();
  await ocr.openUploadModal(false);
  await ocr.supplierSelect.selectOption({ label: g.header.supplierName });
  await ocr.selectFiles(ocrImage('ZUE', g.file));
  const [res] = await Promise.all([page.waitForResponse(r => isUpload(r.url()) && r.request().method() === 'POST'), ocr.submitBtn.click()]);
  const id = (await res.json()).data.id;
  let d: any;
  await expect.poll(async () => (d = await apiGet<any>(request, t, `/documents/${id}`)).status, { timeout: 180_000, intervals: [5_000] }).toMatch(/READY|FAILED/);
  await ocr.gotoDoc(id);
  const badge = await page.getByTestId('ocr-supplier-mismatch-badge').count();
  const name = (await page.getByTestId('ocr-supplier-name-ocr').innerText().catch(() => '')).trim();
  await page.screenshot({ path: `${OUT}/TC-ZUE-001.png` });
  rec('TC-ZUE-001', d.status === 'READY' && badge === 0 && name === g.header.supplierName,
    `${d.document_code} ${d.status}: badge MISMATCH ${badge}, ชื่อ OCR "${name}" (golden "${g.header.supplierName}"), Tax ID ${d.supplier_tax_id_ocr} (golden ${g.header.supplierTaxId}), เลขที่ ${d.doc_no_ocr}, ${d.items?.length} รายการ (golden ${g.items.length})`);
});
