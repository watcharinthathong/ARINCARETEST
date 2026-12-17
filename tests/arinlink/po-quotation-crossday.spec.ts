import { test, expect, Page } from '@playwright/test';
import { AdminQuotationPage, pdfSummaryNumbers } from '../../pages/AdminQuotationPage.js';

/**
 * Admin: ใบเสนอราคาข้ามวัน / แก้ไขตอนเช้า (หลัง 02:00 น.) — checklist QA ข้อ 1, 2, 3 (ส่วนรูปกุญแจ), 6 (ส่วนคูปองเดิม), 7 (PDF)
 * ใช้ PO ที่มีอยู่แล้วบน staging (ค้นจาก PO list 2026-11-17 — docs/po-crossday-discovery/):
 *   - CROSSDAY: สร้าง 16/11/2026 สถานะ "สร้าง" ลูกค้า ARC1258 (มีคูปอง QA-AREA-... ใส่ไว้แล้วตั้งแต่วันสร้าง)
 *   - EXPIRED:  สร้าง 09/11/2026 สถานะ "หมดอายุ" ลูกค้า ARC1258
 * ⚠️ ไม่กด "ยกเลิกใบเสนอราคา" / "สร้าง Order" จริง — จะทำให้ PO ข้ามวันตัวเดียวของ ARC1258 ใช้ทดสอบต่อไม่ได้
 * ⚠️ ต้องรันหลัง 02:00 น. ของวันถัดจากวันสร้าง PO (ตามเงื่อนไขของ checklist)
 */

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const CROSSDAY_UUID = process.env.PO_CROSSDAY_UUID ?? '8b14e24a-c51c-4ba6-8821-9f62c0bbf807';
// สินค้าที่ยังไม่อยู่ใน PO (ร้านเดียวกับ PO) สำหรับทดสอบเพิ่มแถวใหม่ — default = ร้านของ PO 8b14e24a
const NEW_PRODUCT = { query: process.env.PO_NEW_PRODUCT_QUERY ?? 'TYLENOL', name: process.env.PO_NEW_PRODUCT_NAME ?? 'TYLENOL 500 MG' };
const EXPIRED_UUID = process.env.PO_EXPIRED_UUID ?? '66fec70d-8340-43b5-b8d6-cb632387f1dd';
const TOOLTIP =
  'เนื่องจากระบบรักษาราคาสินค้า ณ วันที่สร้างใบเสนอราคา จึงสามารถใช้ได้เฉพาะโปรโมชั่นและคูปองที่มีผลในวันที่สร้างใบเสนอราคาเท่านั้น';

const rows = (page: Page) => page.locator('table tbody tr').filter({ has: page.locator('input[id^="detail_product_name_"]') });
// ราคาต่อหน่วย: แถวปกติเป็น <input> / แถวที่มีโปรรายสินค้าเป็น text "ราคาเดิม ราคาหลังลด" (เช่น "10.00 9.50")
const priceOf = async (page: Page, i: number) => {
  const cell = rows(page).nth(i).locator('.price-cell');
  const input = cell.locator('input');
  return (await input.count()) ? input.inputValue() : (await cell.innerText()).replace(/\s+/g, ' ').trim();
};
const lockIcon = (page: Page, i: number) => rows(page).nth(i).locator('.price-cell i.fa-lock');
const qtyInput = (page: Page, i: number) => rows(page).nth(i).locator('input[type="number"]:not([readonly])').first();
const btn = (page: Page, text: string) => page.locator('button').filter({ hasText: text }).first();

async function openPO(page: Page, uuid: string) {
  const po = new AdminQuotationPage(page);
  await po.login(ADMIN_BASE_URL, process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
  await page.goto(`${ADMIN_BASE_URL}/arinlink/sales-manage-order/po/${uuid}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  return po;
}

test.describe.configure({ mode: 'serial' });

test.describe('Admin: ใบเสนอราคาข้ามวัน (แก้ไขตอนเช้า)', () => {
  test('TC-XD-001 — PO หมดอายุ: ป้ายแดง "หมดอายุแล้ว" + ห้ามแก้ไข/สร้าง Order', async ({ page }) => {
    await openPO(page, EXPIRED_UUID);
    await expect(page.locator('.label-danger').filter({ hasText: 'หมดอายุแล้ว' })).toBeVisible();
    for (const t of ['บันทึกใบเสนอราคา', 'สร้าง Order', 'เพิ่มสินค้า', 'ยกเลิกใบเสนอราคา', 'อัพโหลดหลักฐานการโอน', 'ใส่รหัส'])
      await expect.soft(page.locator('button').filter({ hasText: t }).first(), t).toBeDisabled();
    await expect(rows(page).nth(0).locator('input[type="number"]').nth(1)).toHaveAttribute('readonly', /.*/); // ช่องจำนวน
  });

  test('TC-XD-002 — PO ข้ามวัน: ไม่มีป้าย "หมดเวลาแก้ไข", ป้ายวันที่โปรตรึง 23:59:59 ของวันสร้าง + tooltip (i)', async ({ page }) => {
    await openPO(page, CROSSDAY_UUID);
    await expect(page.getByText('หมดเวลาแก้ไข')).toHaveCount(0);
    await expect(page.getByText('หมดอายุแล้ว')).toHaveCount(0);

    const created = (await page.getByText(/วันที่สร้าง\s*:/).first().innerText()).match(/\d\d\/\d\d\/\d{4}/)![0];
    const today = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Bangkok' });
    expect(created, 'PO ต้องสร้างก่อนวันนี้ (ข้ามวัน)').not.toBe(today);
    const badge = page.locator('.po-promo-date-warning-badge');
    await expect(badge).toBeVisible();
    // ก่อนบันทึกวันนี้: ป้ายแสดงเวลาที่บันทึกล่าสุด (ต้องเป็นวันสร้าง) → บันทึกข้ามวันแล้วต้องตรึงเป็น 23:59:59 ของวันสร้าง
    await expect(badge).toHaveText(new RegExp(`วันที่โปรโมชั่นและคูปองมีผล\\s*${created} \\d\\d:\\d\\d:\\d\\d`));
    const po = new AdminQuotationPage(page);
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await expect(badge).toHaveText(new RegExp(`วันที่โปรโมชั่นและคูปองมีผล\\s*${created} 23:59:59`));
    await expect(badge).toHaveClass(/label-warning/); // สีเหลือง

    await badge.locator('.fa-info-circle').hover();
    await expect(page.getByText(TOOLTIP)).toBeVisible();

    for (const t of ['บันทึกใบเสนอราคา', 'สร้าง Order', 'Export ใบเสนอราคา', 'เพิ่มสินค้า', 'ยกเลิกใบเสนอราคา', 'อัพโหลดหลักฐานการโอน'])
      await expect.soft(btn(page, t), t).toBeEnabled();
    await expect(page.locator('select#form_bank_account')).toBeEnabled();
    await expect(qtyInput(page, 0)).toBeEditable();
  });

  test('TC-XD-003 — รูปกุญแจ: แถวเดิมล็อคราคาแม้แก้จำนวน / แถวใหม่ไม่มีกุญแจจนกว่าจะบันทึก / ลบแถวได้', async ({ page }) => {
    test.setTimeout(300_000);
    page.on('dialog', (d) => d.accept()); // ลบสินค้าใช้ native confirm "ยืนยันการลบสินค้า ..."
    const po = await openPO(page, CROSSDAY_UUID);
    const rowCount = await rows(page).count();
    for (let i = 0; i < rowCount; i++) await expect.soft(lockIcon(page, i), `แถว ${i + 1} ต้องมีกุญแจ`).toBeVisible();
    await expect(lockIcon(page, 0)).toHaveAttribute('title', 'ราคานี้ถูกล็อคตามใบเสนอราคา');

    // ⚠️ หลัง save หน้า re-render ช้ากว่า toast — แถวที่เพิ่มต่อทันทีหายไป (พบจริง 2026-11-17) → reload หลัง save ทุกครั้ง
    const saveAndReload = async () => {
      await po.save();
      await expect(po.saveSuccessMessage).toBeVisible();
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
    };

    const price0 = await priceOf(page, 0);
    const qty0 = await qtyInput(page, 0).inputValue();
    try {
      // แก้จำนวนแถวเดิม → ราคาต่อหน่วยไม่เปลี่ยน กุญแจยังอยู่
      await qtyInput(page, 0).fill(String(Number(qty0) + 1));
      await saveAndReload();
      expect(await priceOf(page, 0)).toBe(price0);
      await expect(lockIcon(page, 0)).toBeVisible();

      // เพิ่มสินค้าใหม่ของร้านเดียวกัน → ก่อนบันทึก: ไม่มีกุญแจ ราคา = ราคาปัจจุบัน
      // ⚠️ เพิ่มสินค้าเดิม+หน่วยเดิมเป็นแถวใหม่ไม่ได้ (หน่วยที่มีอยู่แล้วถูก disabled) จึงใช้สินค้าอื่นที่ไม่อยู่ใน PO
      await po.addProduct(NEW_PRODUCT.query, NEW_PRODUCT.name, 1, 1);
      const newIdx = rowCount;
      await expect(lockIcon(page, newIdx)).toHaveCount(0);
      const newPriceBefore = await priceOf(page, newIdx);
      expect(parseFloat(newPriceBefore)).toBeGreaterThan(0); // text form → parseFloat ใช้ราคาแรก
      test.info().annotations.push({ type: 'price', description: `แถวเดิม ${price0} / แถวใหม่ (ราคาปัจจุบัน) ${newPriceBefore}` });

      // บันทึก → แถวใหม่ขึ้นกุญแจ ราคาคงเดิมแม้แก้จำนวนอีกครั้ง
      await saveAndReload();
      await expect(lockIcon(page, newIdx)).toBeVisible();
      await qtyInput(page, newIdx).fill('2');
      await saveAndReload();
      expect(await priceOf(page, newIdx)).toBe(newPriceBefore);
      await expect(lockIcon(page, newIdx)).toBeVisible();

      // ลบสินค้า (แถวใหม่)
      await rows(page).nth(newIdx).locator('i.fa-trash').click();
      await page.waitForTimeout(800);
      await saveAndReload();
      await expect(rows(page)).toHaveCount(rowCount);
    } finally {
      // คืนสภาพเดิมเสมอ แม้เทสล้ม — PO นี้ใช้ทดสอบซ้ำ (reload ก่อน ทิ้งแถวที่ยังกรอกไม่ครบ ไม่งั้น save ไม่ผ่าน validation)
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      let dirty = false;
      for (let n = 0; n < 3 && (await rows(page).count()) > rowCount; n++) {
        await rows(page).last().locator('i.fa-trash').click();
        await page.waitForTimeout(800);
        dirty = true;
      }
      if ((await qtyInput(page, 0).inputValue()) !== qty0) {
        await qtyInput(page, 0).fill(qty0);
        dirty = true;
      }
      if (dirty) await po.save();
    }
  });

  test('TC-XD-004 — คูปองที่ใส่ไว้ตั้งแต่วันสร้าง ยังลดราคาได้ต่อหลังบันทึกตอนเช้า', async ({ page }) => {
    const po = await openPO(page, CROSSDAY_UUID);
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();
    await expect(page.locator('label').filter({ hasText: 'โค้ดคูปองส่วนลด' })).toContainText('QA-');
    expect(await po.summaryValue('โค้ดคูปองส่วนลด')).toBeGreaterThan(0);
  });

  test('TC-XD-005 — เปลี่ยนบัญชีธนาคาร + Export PDF ตรงกับหน้าจอ', async ({ page }) => {
    const po = await openPO(page, CROSSDAY_UUID);
    await po.selectBankAccount('TRAN_KBANK');
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();
    await expect(po.bankAccountSelect).toHaveValue('TRAN_KBANK');

    const screen = {
      ราคารวม: await po.summaryValue('ราคารวม'),
      ส่วนลดโปรโมชั่น: await po.summaryValue('ส่วนลดโปรโมชั่น'),
      คูปอง: await po.summaryValue('โค้ดคูปองส่วนลด'),
      ยอดสุทธิ: await po.summaryValue('ยอดสุทธิ'),
    };
    const pdfText = await po.exportPdfText();
    expect(pdfText).toContain('ARC1258');
    expect(pdfText).toContain(await po.productCode(0));
    const [ราคารวม, ส่วนลดโปร, คูปอง, , , , ยอดสุทธิ] = pdfSummaryNumbers(pdfText);
    expect(ราคารวม).toBeCloseTo(screen.ราคารวม, 1);
    expect(Math.abs(ส่วนลดโปร)).toBeCloseTo(screen.ส่วนลดโปรโมชั่น, 1);
    expect(Math.abs(คูปอง)).toBeCloseTo(screen.คูปอง, 1);
    expect(ยอดสุทธิ).toBeCloseTo(screen.ยอดสุทธิ, 1);
  });
});
