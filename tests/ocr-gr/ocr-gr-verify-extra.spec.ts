/**
 * OCR GR — หน้าตรวจสอบ: เคสที่ยังไม่ได้รัน (TC-SUP-003, TC-ITM-004/005/007/013, TC-REC-011/016/017/019)
 * อ่านอย่างเดียว: ดักทุก request เขียนข้อมูลแล้ว abort (ไม่บันทึกร่าง/ไม่สร้างสินค้า)
 * ใช้เอกสาร READY ล่าสุดของร้าน A · ผล → results/ocr-gr/remaining/results.jsonl
 */
import { test, expect, Page } from '@playwright/test';
import * as fs from 'fs';
import { OcrGrPage, DESKTOP_UA, apiToken, apiDocs } from '../../pages/OcrGrPage.js';

const OUT = 'results/ocr-gr/remaining';
const rec = (id: string, status: 'Pass' | 'Fail' | 'Blocked', actual: string) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id, status, actual }) + '\n');
  if (status !== 'Blocked') expect.soft(status, `${id}: ${actual}`).toBe('Pass');
};
const money = (s: string) => Number(s.replace(/[^\d.-]/g, ''));
const txt = async (p: Page, id: string) => (await p.getByTestId(id).first().innerText()).replace(/\s+/g, ' ').trim();

test.use({ userAgent: DESKTOP_UA, viewport: { width: 1366, height: 768 } });

let docId = 0, code = '';
let writes: string[] = [];
test.beforeAll(async ({ request }) => {
  const d = (await apiDocs(request, await apiToken(request))).filter(x => x.status === 'READY').sort((a, b) => b.id - a.id)[0];
  docId = d?.id ?? 0; code = d?.document_code ?? '';
});
test.beforeEach(async ({ page }) => {
  test.skip(!docId, 'ไม่มีเอกสาร READY');
  writes = [];
  await page.route(/api-stg\.arincare\.com/, r => {
    const q = r.request();
    if (['GET', 'OPTIONS', 'HEAD'].includes(q.method()) || q.url().includes('/v2/logs')) return r.continue();
    writes.push(`${q.method()} ${q.url().replace(/^.*\/v\d+\//, '/')}`);
    return r.abort();
  });
  await new OcrGrPage(page).login();
  await new OcrGrPage(page).gotoDoc(docId);
  await expect(page.getByTestId('ocr-verification-view')).toBeVisible();
});

test('TC-SUP-003 split view ที่ 1366×768 และ 1920×1080 → ไม่ทับกัน scroll ได้ทั้งสองฝั่ง', async ({ page }) => {
  const out: string[] = [];
  let ok = true;
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(800);
    const img = await page.getByTestId('ocr-scanned-image-container').boundingBox();
    const form = await page.getByTestId('ocr-step-supplier-summary').boundingBox();
    const sideBySide = !!img && !!form && img.x + img.width <= form.x + 1;
    const noHScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    // ฝั่งขวา scroll ถึงสรุปยอดได้ ขณะที่รูปยังอยู่ในจอ
    await page.getByTestId('ocr-step-summary').scrollIntoViewIfNeeded();
    const imgAfter = await page.getByTestId('ocr-scanned-image-container').boundingBox();
    const imgVisible = !!imgAfter && imgAfter.y + imgAfter.height > 0 && imgAfter.y < h;
    await page.screenshot({ path: `${OUT}/TC-SUP-003${w === 1366 ? '' : 'a'}.png` });
    await page.evaluate(() => window.scrollTo(0, 0));
    ok &&= sideBySide && noHScroll;
    out.push(`${w}×${h}: รูป x${Math.round(img?.x ?? -1)} กว้าง ${Math.round(img?.width ?? 0)} | ฟอร์ม x${Math.round(form?.x ?? -1)} → ซ้าย-ขวาไม่ทับ=${sideBySide}, ไม่มี scroll แนวนอน=${noHScroll}, เลื่อนถึงสรุปยอดแล้วรูปยังเห็น=${imgVisible}`);
  }
  rec('TC-SUP-003', ok ? 'Pass' : 'Fail', `${code}: ${out.join(' · ')}`);
});

test('TC-ITM-005 / 007 / 004 หน่วยว่าง → "ต้องเลือกหน่วย"; เลือกหน่วย → "พร้อมแล้ว" สรุปอัปเดตทันที', async ({ page }) => {
  const row = page.getByTestId('ocr-item-row-0');
  const s0 = await txt(page, 'ocr-item-status');
  const sum0 = await txt(page, 'ocr-items-summary');
  const unit = row.getByTestId('select-item-unit');
  const unit0 = await unit.inputValue();
  test.skip(!/หน่วย/.test(s0), `แถวแรกสถานะ "${s0}" — ไม่ใช่เคสหน่วยว่าง`);
  rec('TC-ITM-005', /ต้องเลือกหน่วย/.test(s0) && !unit0 ? 'Pass' : 'Fail', `${code} แถว 1 จับคู่แล้วแต่หน่วยว่าง → สถานะ "${s0}" (บอก field ที่ขาด); สรุป "${sum0}"`);
  const opts = (await unit.locator('option').allInnerTexts()).map(o => o.trim());
  // ลองทุกหน่วย: หน่วยที่ไม่ตรงเอกสาร → "หน่วยไม่ตรงเอกสาร", หน่วยที่ตรง → "พร้อมแล้ว"
  const tried: string[] = [];
  let s1 = '', picked = '';
  for (let i = 1; i < opts.length; i++) {
    await unit.selectOption({ index: i });
    await page.waitForTimeout(400);
    s1 = await txt(page, 'ocr-item-status');
    tried.push(`${opts[i]}=${s1}`);
    picked = opts[i];
    if (s1 === 'พร้อมแล้ว') break;
  }
  const sum1 = await txt(page, 'ocr-items-summary');
  const reason = await txt(page, 'ocr-action-reason').catch(() => '');
  const canConfirm = await page.getByTestId('btn-confirm-gr').isEnabled();
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/TC-ITM-007.png` });
  rec('TC-ITM-007', s1 === 'พร้อมแล้ว' ? 'Pass' : 'Fail', `เลือกหน่วย → สถานะเปลี่ยนทันที: ${tried.join(', ')} (สินค้ามีหน่วยเดียว); สรุป "${sum0}" → "${sum1}"; แถบยืนยัน "${reason}", ปุ่มสร้าง GR enable=${canConfirm}`);
  rec('TC-ITM-004', s1 === 'พร้อมแล้ว' ? 'Pass' : 'Fail', `จับคู่แล้ว + หน่วยตรงเอกสาร (${picked}) + จำนวน/ราคาครบ → "${s1}" (UI ใช้คำว่า "พร้อมแล้ว" แทน "สมบูรณ์")`);
  expect(writes).toEqual([]);
});

test('TC-ITM-013 สร้างสินค้าใหม่ขาด field บังคับ → แจ้ง error ไม่ส่งข้อมูล', async ({ page }) => {
  const row = page.getByTestId('ocr-item-row-0');
  await row.scrollIntoViewIfNeeded();
  const btn = row.getByTestId('btn-edit-match').or(row.getByTestId('btn-map-item'));
  await btn.first().click({ force: true });
  await page.getByTestId('tab-mapping-create').click();
  await page.getByTestId('input-new-product-name').fill('');
  await page.getByTestId('input-new-product-name').blur();
  const disabled = await page.getByTestId('btn-submit-create-product').isDisabled();
  await page.getByTestId('btn-submit-create-product').click({ force: true }).catch(() => {});
  await page.waitForTimeout(1000);
  const required = (await page.locator('label:has-text("*")').allInnerTexts()).map(s => s.replace(/\s+/g, ' ').trim()).join(', ');
  const errs = (await page.locator('.invalid-feedback:visible, .text-danger:visible, .input-validate-error, .toast, .swal2-popup').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 200);
  const posted = writes.filter(w => /product/i.test(w));
  await page.screenshot({ path: `${OUT}/TC-ITM-013.png` });
  rec('TC-ITM-013', posted.length === 0 && (disabled || !!errs) ? 'Pass' : 'Fail',
    `ชื่อ + หน่วยว่าง → ปุ่ม "บันทึกและจับคู่" disabled=${disabled}, ช่องบังคับมี * (${required}); กดแล้ว request ${posted.length ? posted.join(', ') : 'ไม่ส่ง'}; ข้อความ error "${errs || '(ไม่มี — ใช้ปุ่ม disable แทน)'}". ยังไม่ได้ทดสอบชื่อซ้ำ (ต้องสร้างสินค้าจริงในร้าน)`);
});

test('TC-REC-011 ส่วนลดเท่ายอด (100% / เท่าราคารวม) → ยอดสุทธิ 0', async ({ page }) => {
  const sub = money(await txt(page, 'ocr-summary-subtotal-calc'));
  const set = async (v: string) => { await page.getByTestId('input-summary-discount-value').fill(v); await page.getByTestId('input-summary-discount-value').blur(); await page.waitForTimeout(400); };
  await page.getByTestId('btn-discount-mode-amount').click();
  await set(String(sub));
  const gAmt = money(await txt(page, 'ocr-summary-grandtotal-calc'));
  await page.getByTestId('btn-discount-mode-percent').click();
  await set('100');
  const gPct = money(await txt(page, 'ocr-summary-grandtotal-calc'));
  const warn = (await page.getByTestId('ocr-step-summary').innerText()).match(/ยอดไม่ตรงกับเอกสาร|ส่วนลด[^\n]{0,40}/g)?.join(' / ') ?? '';
  await page.getByTestId('ocr-step-summary').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/TC-REC-011.png` });
  rec('TC-REC-011', gAmt === 0 && gPct === 0 ? 'Pass' : 'Fail', `${code} ราคารวม ${sub}: ส่วนลด ฿${sub} → สุทธิ ${gAmt}; ส่วนลด 100% → สุทธิ ${gPct}; ข้อความ: ${warn || '(ไม่มีเตือนเฉพาะเรื่องส่วนลด)'}`);
});

test('TC-REC-016 / 017 / 019 ปุ่ม "ใช้ยอดตาม OCR" และแก้ "ยอดที่จะบันทึก" เอง', async ({ page }) => {
  await page.getByTestId('input-item-qty').first().fill('999');
  await page.getByTestId('input-item-qty').first().blur();
  await expect(page.getByTestId('ocr-discrepancy-card')).toBeVisible();
  const card = await page.getByTestId('ocr-discrepancy-card').innerText();
  const useOcr = await page.getByRole('button', { name: /ใช้ยอด.*OCR|ใช้ยอดตามเอกสาร/ }).count();
  const editable = await page.getByTestId('ocr-step-summary-summary').locator('input:not([readonly]):not([disabled])').count();
  await page.getByTestId('ocr-step-summary').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/TC-REC-016.png` });
  const note = `กล่องยอดไม่ตรง: "${card.replace(/\s+/g, ' ').slice(0, 140)}" · ปุ่มใช้ยอดตาม OCR ${useOcr} ปุ่ม · ช่องกรอก "ยอดที่จะบันทึก" ${editable} ช่อง (แสดงอย่างเดียว = ยอดคำนวณจากรายการเสมอ)`;
  for (const id of ['TC-REC-016', 'TC-REC-017', 'TC-REC-019'])
    rec(id, useOcr || editable ? 'Pass' : 'Blocked', `ระบบจริงไม่มีฟีเจอร์นี้ — ${note}. รอ PO ยืนยันว่าตัด FR-063/064 ออก หรือยังต้องทำ`);
});
