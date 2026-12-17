import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AdminQuotationPage, pdfSummaryNumbers } from '../../pages/AdminQuotationPage.js';
import { AdminOrderManagementPage } from '../../pages/AdminOrderManagementPage.js';

/**
 * ใบเสนอราคาข้ามวัน — checklist ข้อ 3–7 บน PO ที่เตรียมไว้วันแรก (tests/arinlink/po-crossday-setup.spec.ts)
 * ต้องรันหลัง 02:00 น. ของวันถัดจาก day1.json.created และ "หลัง" ปรับราคาสินค้า A ใน link-stg แล้ว (XD_PRICE_A_NEW)
 *
 * ข้อมูลวันแรก (docs/po-crossday-setup/day1.json):
 *   PO: สินค้า A = ACCU-CHEK PERFORMA 25'S (PCO00102) BX×3 + คูปอง QA-XD-CPA
 *   โปรวันแรก (หมดอายุสิ้นวันแรก): XA (A −3%), XC (C −4%), XO (ท้ายบิล −30), FOLD (ซื้อ A แถม ACCUPRIL 5MG), คูปอง CPA (−40)
 *   โปรวันถัดไป (เริ่มวันที่ 2):  YA (A −7%), YC (C −8%), YO (ท้ายบิล −70), FNEW (ซื้อ A แถม CO-APROVEL), คูปอง CPB (−60)
 * ผลที่คาดหวัง: ส่วนลด/คูปอง = ของวันสร้าง (X*, CPA) / ของแถม = ของปัจจุบัน (FNEW ไม่ใช่ FOLD)
 */

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const STATE = 'docs/po-crossday-setup/day1.json';
const day1 = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
const EVIDENCE_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/test-image.jpg');
const PRODUCT_C = { query: 'PCO00100', name: 'ACCU-CHEK MULTICLIX' };

const rows = (page: Page) => page.locator('table tbody tr').filter({ has: page.locator('input[id^="detail_product_name_"]') });
const lockIcon = (page: Page, i: number) => rows(page).nth(i).locator('.price-cell i.fa-lock');
const qtyInput = (page: Page, i: number) => rows(page).nth(i).locator('input[type="number"]:not([readonly])').first();
const priceText = async (page: Page, i: number) => {
  const cell = rows(page).nth(i).locator('.price-cell');
  const input = cell.locator('input');
  return (await input.count()) ? input.inputValue() : (await cell.innerText()).replace(/\s+/g, ' ').trim();
};
const basePrice = async (page: Page, i: number) => parseFloat(await priceText(page, i)); // ราคาก่อนลด (ตัวแรก)

async function openPO(page: Page) {
  const po = new AdminQuotationPage(page);
  await po.login(ADMIN_BASE_URL, process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
  await page.goto(`${ADMIN_BASE_URL}/arinlink/sales-manage-order/po/${day1.poUuid}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  return po;
}
async function saveAndReload(page: Page, po: AdminQuotationPage) {
  await po.save();
  await expect(po.saveSuccessMessage).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
}

test.skip(!day1.poUuid, 'ยังไม่มี day1.json — รัน po-crossday-setup.spec.ts (XD_SETUP=1) ก่อน');
test.skip(!process.env.XD_FORCE && new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }) <= (day1.created ?? '9999'), 'ต้องรันวันถัดจากวันสร้าง PO (XD_FORCE=1 = dry-run วันเดียวกัน)');
test.describe.configure({ mode: 'serial' });

test.describe('Admin: ใบเสนอราคาข้ามวัน — วันที่ 2 (ข้อ 3–7)', () => {
  test('D2-3 — ราคา + กุญแจ: A คงราคาวันแรกแม้ราคาในระบบเปลี่ยน / C ที่เพิ่มใหม่ใช้ราคาปัจจุบัน แล้วล็อคหลังบันทึก', async ({ page }) => {
    test.setTimeout(300_000);
    const po = await openPO(page);
    const day1Base = parseFloat(day1.priceA_day1);
    expect(await basePrice(page, 0)).toBeCloseTo(day1Base, 2);
    if (process.env.XD_PRICE_A_NEW) expect(Number(process.env.XD_PRICE_A_NEW)).not.toBeCloseTo(day1Base, 2); // กันลืมปรับราคา
    await expect(lockIcon(page, 0)).toBeVisible();

    await qtyInput(page, 0).fill('4'); // แก้จำนวนสินค้าเดิม → ราคายังเป็นของวันแรก
    await saveAndReload(page, po);
    expect(await basePrice(page, 0)).toBeCloseTo(day1Base, 2);
    await expect(lockIcon(page, 0)).toBeVisible();

    await po.addProduct(PRODUCT_C.query, PRODUCT_C.name, 2, 'BX'); // สินค้าใหม่ → ก่อนบันทึก: ไม่มีกุญแจ
    await expect(lockIcon(page, 1)).toHaveCount(0);
    const cPrice = await basePrice(page, 1);
    expect(cPrice).toBeGreaterThan(0);
    await saveAndReload(page, po);
    await expect(lockIcon(page, 1)).toBeVisible();
    expect(await basePrice(page, 1)).toBeCloseTo(cPrice, 2);
    await qtyInput(page, 1).fill('3');
    await saveAndReload(page, po);
    expect(await basePrice(page, 1)).toBeCloseTo(cPrice, 2);
    test.info().annotations.push({ type: 'prices', description: `A วันแรก ${day1Base} (ระบบตอนนี้ ${process.env.XD_PRICE_A_NEW ?? '?'}) / C ${cPrice}` });
  });

  test('D2-4/5 — ส่วนลดได้ของวันสร้าง (X*) ไม่ได้ของวันใหม่ (Y*) / ของแถมได้ของปัจจุบัน (FNEW ไม่ใช่ FOLD)', async ({ page }) => {
    const po = await openPO(page);
    await saveAndReload(page, po);
    const body = await page.locator('body').innerText();
    await page.screenshot({ path: test.info().outputPath('day2-po.png'), fullPage: true });
    for (const c of ['QA-XD-XA', 'QA-XD-XC', 'QA-XD-XO']) expect.soft(body, `ต้องได้ ${c}`).toContain(c);
    for (const c of ['QA-XD-YA', 'QA-XD-YC', 'QA-XD-YO']) expect.soft(body, `ต้องไม่ได้ ${c}`).not.toContain(c);
    expect.soft(body, 'ต้องได้ของแถมปัจจุบัน FNEW').toContain('QA-XD-FNEW');
    expect.soft(body, 'ต้องได้ CO-APROVEL').toContain('CO-APROVEL');
    expect.soft(body, 'ต้องไม่ได้ของแถมเก่า FOLD').not.toContain('QA-XD-FOLD');
    expect.soft(body, 'ต้องไม่ได้ ACCUPRIL 5MG').not.toContain('ACCUPRIL 5MG');
  });

  test('D2-6 — คูปอง: CPA (วันสร้าง) ยังใช้ได้ต่อ / ค้นหา CPB (วันใหม่) ต้องไม่แสดงใน modal', async ({ page }) => {
    const po = await openPO(page);
    await expect(page.locator('label').filter({ hasText: 'โค้ดคูปองส่วนลด' })).toContainText('QA-XD-CPA');
    expect(await po.summaryValue('โค้ดคูปองส่วนลด')).toBeCloseTo(40, 1);

    // ลบคูปองที่ใส่ไว้ (ไอคอนถังขยะข้างโค้ด) → modal "ใส่รหัส" ต้องมี CPA แต่ไม่มี CPB → ใส่ CPA กลับคืน
    page.on('dialog', (d) => d.accept());
    await page.locator('label').filter({ hasText: 'โค้ดคูปองส่วนลด' }).locator('xpath=../following-sibling::div[1]//i[contains(@class,"fa-trash")] | .//i[contains(@class,"fa-trash")]').first().click();
    await page.waitForTimeout(1500);
    await expect(po.enterCouponCodeLink).toBeVisible();
    for (const [code, shown] of [['QA-XD-CPB', false], ['QA-XD-CPA', true]] as const) {
      await po.enterCouponCodeLink.click();
      await page.waitForTimeout(800);
      await po.couponModal.locator('input[type="text"], input[placeholder]').first().fill(code);
      await page.waitForTimeout(1500);
      const card = po.couponModal.locator('div.card').filter({ hasText: code });
      if (shown) {
        await expect(card).toBeVisible();
        await card.locator('button').filter({ hasText: 'ใช้โค้ด' }).first().click();
        await page.waitForTimeout(2000);
      } else {
        await expect(card, 'คูปองวันใหม่ต้องไม่แสดง').toHaveCount(0);
        await po.couponModal.locator('button').filter({ hasText: 'ปิด' }).first().click();
        await page.waitForTimeout(500);
      }
    }
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    expect(await po.summaryValue('โค้ดคูปองส่วนลด')).toBeCloseTo(40, 1);
  });

  test('D2-7 — Export PDF + สร้าง Order: ราคา/ส่วนลด/คูปอง/ของแถม ตรงกับหน้าจอ', async ({ page }) => {
    test.setTimeout(300_000);
    const po = await openPO(page);
    const screen = {
      ราคารวม: await po.summaryValue('ราคารวม'),
      ส่วนลดโปรโมชั่น: await po.summaryValue('ส่วนลดโปรโมชั่น'),
      คูปอง: await po.summaryValue('โค้ดคูปองส่วนลด'),
      ยอดสุทธิ: await po.summaryValue('ยอดสุทธิ'),
    };
    const pdf = await po.exportPdfText();
    for (const code of ['PCO00102', 'PCO00100', 'PCO01058']) expect.soft(pdf, `PDF ต้องมี ${code}`).toContain(code);
    const [ราคารวม, ส่วนลด, คูปอง, , , , ยอดสุทธิ] = pdfSummaryNumbers(pdf);
    expect(ราคารวม).toBeCloseTo(screen.ราคารวม, 1);
    expect(Math.abs(ส่วนลด)).toBeCloseTo(screen.ส่วนลดโปรโมชั่น, 1);
    expect(Math.abs(คูปอง)).toBeCloseTo(screen.คูปอง, 1);
    expect(ยอดสุทธิ).toBeCloseTo(screen.ยอดสุทธิ, 1);

    await po.selectBankAccount('TRAN_SCB');
    await po.uploadTransferEvidence(EVIDENCE_FILE);
    await po.createOrder();
    await expect(po.createOrderSuccessMessage).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    expect(await po.headerValue('สถานะ')).toBe('ทำออเดอร์แล้ว');
    const poNo = await po.headerValue('PO No');
    expect(poNo).not.toBe('-');
    expect(await po.summaryValue('ยอดสุทธิ')).toBeCloseTo(screen.ยอดสุทธิ, 1);

    const pdfAfter = await po.exportPdfText();
    expect(pdfAfter).toContain(poNo);
    expect(pdfSummaryNumbers(pdfAfter)[6]).toBeCloseTo(screen.ยอดสุทธิ, 1);

    // Cart ที่เกิดจาก "สร้าง Order" (MLC-) ต้องมียอดเท่ากับยอดสุทธิของ PO
    const admin = new AdminOrderManagementPage(page);
    await admin.gotoCartList(ADMIN_BASE_URL);
    const total = screen.ยอดสุทธิ.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const cartRow = admin.rowByArcAndTotal('ARC1258', total);
    await expect(cartRow).toBeVisible();
    expect(await admin.rowRefNo(cartRow)).toMatch(/^MLC-/);
    test.info().annotations.push({ type: 'order', description: `PO ${poNo} ยอดสุทธิ ${total}` });
  });
});
