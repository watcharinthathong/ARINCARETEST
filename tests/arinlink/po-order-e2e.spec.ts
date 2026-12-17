import * as path from 'path';
import { fileURLToPath } from 'url';
import { test, expect } from '@playwright/test';
import { AdminQuotationPage, pdfSummaryNumbers } from '../../pages/AdminQuotationPage.js';
import { AdminOrderManagementPage } from '../../pages/AdminOrderManagementPage.js';

/**
 * Admin: ใบเสนอราคา (PO) → "สร้าง Order" → PO List → Admin Cart (ปรับสถานะ) → Admin Order → Order Detail (E2E)
 * อ้างอิง: docs/test-cases/Arincare_MedEx_ProductCardInCartBadge_TestPlan.md หัวข้อ 12.7.6/12.7.7/13.7.5
 *
 * 🟢 **แก้ข้อสันนิษฐานเดิม**: "รายละเอียดคำสั่งซื้อ" ระดับ arinlink (เดิมเข้าใจว่าเป็นคนละหน้าที่หาไม่เจอ
 * ที่ `/company/:companySlug/orders/:orderRef/detail`) แท้จริงคือ **Admin Order Detail**
 * (`/arinlink/order-management/order/{id}`) ที่เข้าถึงผ่านปุ่ม "ดูรายละเอียด" ในหน้ารายการออเดอร์ หลังจาก
 * กด "สร้าง Order" จากใบเสนอราคาสำเร็จ — ไม่ใช่หน้าคนละส่วนอย่างที่เคยสันนิษฐาน (ยืนยันจากผู้ใช้ 2026-09-11)
 *
 * Selectors ยืนยันจริงบน staging (2026-09-11) — ดู docs/po-order-e2e-discovery/
 * ⚠️ ก่อนกด "สร้าง Order" สำเร็จ ต้องเลือกบัญชีธนาคารที่รับโอน + อัพโหลดหลักฐานการโอนก่อนเสมอ ไม่งั้นเจอ
 * alert "กรุณาอัพโหลดหลักฐานการโอน กรุณาเลือกบัญชีธนาคารที่รับโอนเงิน" แทน modal ยืนยัน
 * ⚠️ Ref No. ที่เกิดจาก "สร้าง Order" ใช้ prefix **MLC-/MOR-** (คนละชุดกับ LC-/OR- ฝั่ง MedEx Marketplace)
 * ⚠️ Order Detail แสดงส่วนลดเป็น**ค่าลบ** (เช่น -306.74) คนละ sign convention กับหน้า PO Edit ที่แสดงเป็นค่าบวก
 * ⚠️ รวมทุกขั้นตอนไว้ใน test() เดียว (ไม่แยก) เพราะแต่ละ test() ได้ page/context ใหม่ — ถ้าแยกจะได้ PO/Order
 * คนละใบต่อเทส ทำให้ขั้นตอนถัดไปหาแถวผิด (บทเรียนเดียวกับ cart-payment-bank-transfer-e2e.spec.ts)
 * ⚠️ ต้องรัน headless:false (nginx บล็อก headless Chromium)
 *
 * รันเฉพาะไฟล์นี้: npx playwright test po-order-e2e --project=chromium
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';

const SUPPLIER = 'บริษัททดสอบการซื้อสินค้า B';
const CUSTOMER_ARC_ID = 'ARC1258';
const PRODUCT_QUERY = 'ACCU-CHEK ACTIVE';
const PRODUCT_EXACT_NAME = 'ACCU-CHEK ACTIVE';
const EVIDENCE_FILE = path.join(__dirname, '../../fixtures/test-image.jpg');

test.describe('Admin: ใบเสนอราคา → สร้าง Order → Cart/Order/Order Detail (E2E)', () => {
  test('TC-PO-ADMIN-010..013, TC-ORDERDETAIL-ARINLINK-001/003 — full flow + reconciliation', async ({ page }) => {
    const po = new AdminQuotationPage(page);
    const admin = new AdminOrderManagementPage(page);

    await po.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
    await po.gotoCreatePO(ADMIN_BASE_URL);
    await po.selectSaleZone();
    await po.searchCustomer(CUSTOMER_ARC_ID);
    await po.searchSupplier(SUPPLIER);
    await po.addProduct(PRODUCT_QUERY, PRODUCT_EXACT_NAME, 5);
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();

    const poUuid = page.url().split('/').pop() ?? '';
    const netTotalBeforeOrder = await po.summaryValue('ยอดสุทธิ');
    expect(netTotalBeforeOrder).toBeGreaterThan(0);

    // ---- TC-PO-ADMIN-010: Export PDF ก่อนสร้าง Order ต้องทำงานได้ + เนื้อหาตรงกับหน้าจอ ----
    const arcId = await po.customerArcIdField.inputValue();
    const productCode = await po.productCode(0);
    const ราคารวมOnScreen = await po.summaryValue('ราคารวม');
    const pdfTextBefore = await po.exportPdfText();
    expect(pdfTextBefore).toContain(arcId);
    expect(pdfTextBefore).toContain(productCode);
    const [ราคารวมPdfBefore, , , , , , ยอดสุทธิPdfBefore] = pdfSummaryNumbers(pdfTextBefore);
    expect(ราคารวมPdfBefore).toBeCloseTo(ราคารวมOnScreen, 1);
    expect(ยอดสุทธิPdfBefore).toBeCloseTo(netTotalBeforeOrder, 1);

    // ---- TC-PO-ADMIN-011 (Negative): กด "สร้าง Order" โดยยังไม่เลือกบัญชี/อัพโหลดหลักฐาน ต้องขึ้น alert ----
    await po.createOrderButton.click();
    await page.waitForTimeout(1200);
    await expect(po.missingBankEvidenceAlert).toBeVisible();

    // ---- TC-PO-ADMIN-012: เลือกบัญชีธนาคาร + อัพโหลดหลักฐาน → กด "สร้าง Order" สำเร็จ ----
    await po.selectBankAccount('TRAN_SCB');
    await po.uploadTransferEvidence(EVIDENCE_FILE);
    await po.createOrder();
    await expect(po.createOrderSuccessMessage).toBeVisible();

    const poNo = await po.headerValue('PO No');
    expect(poNo).not.toBe('-');
    expect(poNo.length).toBeGreaterThan(0);
    const status = await po.headerValue('สถานะ');
    expect(status).toBe('ทำออเดอร์แล้ว');

    // ราคาต้องไม่เปลี่ยนหลังสร้าง Order (แค่เปลี่ยนสถานะ ไม่ recalculate ใหม่)
    const netTotalAfterOrder = await po.summaryValue('ยอดสุทธิ');
    expect(netTotalAfterOrder).toBeCloseTo(netTotalBeforeOrder, 1);

    // ---- Export PDF หลังสร้าง Order ต้องยังทำงานได้เหมือนเดิม + เนื้อหาอัพเดท PO No. ใหม่ ----
    const pdfTextAfter = await po.exportPdfText();
    expect(pdfTextAfter).toContain(arcId);
    expect(pdfTextAfter).toContain(productCode);
    expect(pdfTextAfter).toContain(poNo); // PO No. ต้องอัพเดทในไฟล์ PDF ด้วย (ก่อนสร้าง Order ช่องนี้ว่าง)
    const [, , , , , , ยอดสุทธิPdfAfter] = pdfSummaryNumbers(pdfTextAfter);
    expect(ยอดสุทธิPdfAfter).toBeCloseTo(netTotalAfterOrder, 1);

    // ---- TC-PO-ADMIN-013: หน้า PO List ต้องสะท้อนผล (PO No + สถานะ "ทำออเดอร์แล้ว") ----
    await po.gotoPOList(ADMIN_BASE_URL);
    const poRow = po.poListRowByUuid(poUuid);
    await expect(poRow).toBeVisible();
    const poRowText = await poRow.innerText();
    expect(poRowText).toContain('ทำออเดอร์แล้ว');
    expect(poRowText).toContain(poNo);
    const totalInPoList = parseFloat(poRowText.match(/[\d,]+\.\d{2}/)?.[0]?.replace(/,/g, '') ?? 'NaN');
    expect(Math.abs(totalInPoList - netTotalAfterOrder)).toBeLessThanOrEqual(0.01);

    // ---- Admin Cart list: entry ใหม่จาก "สร้าง Order" (prefix MLC-) ต้องปรากฏ + ปรับสถานะ ----
    const totalDisplay = totalInPoList.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    await admin.gotoCartList(ADMIN_BASE_URL);
    const cartRow = admin.rowByArcAndTotal(CUSTOMER_ARC_ID, totalDisplay);
    await expect(cartRow).toBeVisible();
    const cartRefNo = await admin.rowRefNo(cartRow);
    expect(cartRefNo).toMatch(/^MLC-/);
    expect(await cartRow.innerText()).toContain('รอตรวจสอบ');

    await admin.changeCartPaymentStatus(cartRefNo, 'ชำระเงิน', 'automated E2E test - PO to Order flow');
    await expect(admin.rowByRef(cartRefNo)).toContainText('ชำระเงิน');

    // ---- Admin Order list: order ใหม่ (prefix MOR-) ต้องปรากฏหลัง approve ----
    await admin.gotoOrderList(ADMIN_BASE_URL);
    const orderRow = admin.rowByArcAndTotal(CUSTOMER_ARC_ID, totalDisplay);
    await expect(orderRow).toBeVisible();
    const orderRefNo = await admin.rowRefNo(orderRow);
    expect(orderRefNo).toMatch(/^MOR-/);
    const orderRowText = await orderRow.innerText();
    expect(orderRowText).toContain('รับออเดอร์แล้ว');
    expect(orderRowText).toContain('ชำระเงิน');

    // ---- TC-ORDERDETAIL-ARINLINK-001/003: Order Detail — Summary 7 field ต้องครบ + reconciliation ----
    await admin.openDetail(orderRefNo);
    await expect(admin.cartRefLinkOnOrderDetail(cartRefNo)).toBeVisible(); // ยืนยัน Cart↔Order relationship

    const ราคารวม = await admin.summaryValueNumber('ราคารวม');
    const ส่วนลดโปรโมชั่น = await admin.summaryValueNumber('ส่วนลดโปรโมชั่น');
    const คูปองส่วนลด = await admin.summaryValueNumber('คูปองส่วนลด');
    const ค่าขนส่ง = await admin.summaryValueNumber('ค่าขนส่ง');
    const ราคาก่อนภาษี = await admin.summaryValueNumber('ราคาก่อนภาษี');
    const ภาษี = await admin.summaryValueNumber('ภาษี');
    const ยอดสุทธิ = await admin.summaryValueNumber('ยอดสุทธิ');

    // Order Detail แสดงส่วนลดเป็นค่าลบอยู่แล้ว (ต่างจาก PO Edit ที่เป็นค่าบวก) — บวกตรงๆ ได้เลย ไม่ต้องลบ
    expect(ส่วนลดโปรโมชั่น).toBeLessThan(0);
    expect(Math.abs(ราคารวม + ส่วนลดโปรโมชั่น + คูปองส่วนลด + ค่าขนส่ง - ยอดสุทธิ)).toBeLessThanOrEqual(2);
    expect(Math.abs(ราคาก่อนภาษี + ภาษี - ยอดสุทธิ)).toBeLessThanOrEqual(2);

    // Cross-check ข้ามระบบ: ยอดสุทธิของ Order Detail ต้องตรงกับ PO เดิมเป๊ะ (ข้อมูลไม่เพี้ยนระหว่างสร้าง Order)
    expect(Math.abs(ยอดสุทธิ - netTotalAfterOrder)).toBeLessThanOrEqual(0.01);

    await expect(admin.orderDetailPaymentStatusDropdown).toContainText('ชำระเงิน');
    await expect(admin.orderDetailOrderStatusDropdown).toContainText('รับออเดอร์แล้ว');
  });

  test('TC-CARTDETAIL-ADMIN-001 — ปุ่ม "ยอมรับหลักฐาน" บนหน้า Cart Detail อนุมัติได้ (ช่องทางที่ 2 นอกจาก dropdown ที่ list)', async ({ page }) => {
    const po = new AdminQuotationPage(page);
    const admin = new AdminOrderManagementPage(page);

    await po.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
    await po.gotoCreatePO(ADMIN_BASE_URL);
    await po.selectSaleZone();
    await po.searchCustomer(CUSTOMER_ARC_ID);
    await po.searchSupplier(SUPPLIER);
    await po.addProduct(PRODUCT_QUERY, PRODUCT_EXACT_NAME, 5);
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();

    await po.selectBankAccount('TRAN_SCB');
    await po.uploadTransferEvidence(EVIDENCE_FILE);
    await po.createOrder();
    await expect(po.createOrderSuccessMessage).toBeVisible();
    const netTotal = await po.summaryValue('ยอดสุทธิ');

    const totalDisplay = netTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    await admin.gotoCartList(ADMIN_BASE_URL);
    const cartRow = admin.rowByArcAndTotal(CUSTOMER_ARC_ID, totalDisplay);
    await expect(cartRow).toBeVisible();
    const cartRefNo = await admin.rowRefNo(cartRow);
    expect(cartRefNo).toMatch(/^MLC-/);

    await admin.openDetail(cartRefNo);
    await expect(admin.cartDetailPaymentStatusDropdown).toContainText('รอตรวจสอบ');

    await admin.acceptEvidence('automated test - ช่องทางที่ 2 (ยอมรับหลักฐาน)');
    await expect(admin.cartDetailPaymentStatusDropdown).toContainText('ชำระเงิน');

    // cross-check: ต้องสะท้อนไปที่หน้า Admin Order list ด้วย ไม่ใช่แค่เปลี่ยนค่าบนหน้า Cart Detail เฉยๆ
    await admin.gotoOrderList(ADMIN_BASE_URL);
    const orderRow = admin.rowByArcAndTotal(CUSTOMER_ARC_ID, totalDisplay);
    await expect(orderRow).toBeVisible();
    await expect(orderRow).toContainText('ชำระเงิน');
  });
});
