import { Page, Locator } from '@playwright/test';
import { adminLogin } from './adminLogin.js';

/**
 * Page object สำหรับ Admin Order Management (admin-stg.arincare.com/arinlink/order-management/*)
 * Selectors ยืนยันจาก DOM จริงบน staging (2026-09-09) — ดู docs/e2e-cart-payment-discovery/
 *
 * ⚠️ Payment Status / Order Status ในตาราง list เป็น Bootstrap dropdown เปลี่ยนได้ทันที แต่
 * <ul class="dropdown-menu"> ถูก "teleport" ออกจาก <tr> ไปอยู่ที่อื่นใน DOM ตอนเปิด (แม้ parent
 * .dropdown จะได้ class "open" ก็ตาม) — ต้อง query แบบ global ทั้งหน้าด้วย ul.dropdown-menu:visible
 * ไม่ใช่ scope อยู่ในแถว (พบจริงจากการทดสอบ ใช้เวลาแก้หลายรอบกว่าจะเจอ root cause)
 */
export class AdminOrderManagementPage {
  constructor(readonly page: Page) {}

  async login(baseUrl: string, email: string, password: string) {
    await adminLogin(this.page, baseUrl, email, password);
    await this.page.waitForTimeout(1500);
  }

  async gotoCartList(baseUrl: string) {
    await this.page.goto(`${baseUrl}/arinlink/order-management/cart?page=1`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1200);
  }

  async gotoOrderList(baseUrl: string) {
    await this.page.goto(`${baseUrl}/arinlink/order-management/order?page=1`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1200);
  }

  /** แถวในตาราง Cart/Order list — ค้นด้วย Ref No. หรือ เลขที่ออเดอร์ */
  rowByRef(refNo: string): Locator {
    return this.page.locator('tr').filter({ hasText: refNo }).first();
  }

  async hasRow(refNo: string): Promise<boolean> {
    return this.rowByRef(refNo).isVisible({ timeout: 5000 }).catch(() => false);
  }

  /**
   * เปลี่ยนสถานะการชำระเงินของแถวใน Cart list ผ่าน dropdown เช่น "ชำระเงินเเล้ว" (partial-text match
   * เพราะ DB สะกดซ้ำ เ 2 ตัวจริง) → กรอกช่อง "หมายเหตุ" (required — ถ้าไม่กรอกปุ่มบันทึกจะไม่ทำงานแบบ
   * ไม่มี error message ชัดเจน) → กด "บันทึก"
   */
  async changeCartPaymentStatus(refNo: string, statusPartialText: string, remark: string) {
    const row = this.rowByRef(refNo);
    await row.locator('.dropdown-toggle').first().click();
    await this.page.waitForTimeout(500);

    const openMenu = this.page.locator('ul.dropdown-menu:visible').first();
    await openMenu.locator('li a').filter({ hasText: statusPartialText }).first().click({ timeout: 10000 });
    await this.page.waitForTimeout(1200);

    const remarkTextarea = this.page.locator('textarea').first();
    if (await remarkTextarea.isVisible({ timeout: 3000 }).catch(() => false)) {
      await remarkTextarea.fill(remark);
    }
    await this.page.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1500);
  }

  async getRowText(refNo: string): Promise<string> {
    return this.rowByRef(refNo).innerText().catch(() => '');
  }

  /**
   * แถวล่าสุดใน Cart/Order list ที่ตรงกับ ARC ID + ยอดรวม — ใช้หา entry ที่เพิ่งเกิดจากการกด "สร้าง Order"
   * ในหน้า PO (ดู pages/AdminQuotationPage.ts) ซึ่งไม่มีลิงก์ตรงจากหน้า PO ไปหา Ref No. ที่สร้างขึ้นเลย
   * ⚠️ Ref No. ของ entry ที่มาจาก PO ใช้ prefix **MLC-/MOR-** (คนละชุดกับ **LC-/OR-** ของฝั่ง MedEx
   * Marketplace ปกติ) — ยืนยันจริง 2026-09-11 ดู docs/po-order-e2e-discovery/
   */
  rowByArcAndTotal(arcId: string, totalText: string): Locator {
    return this.page.locator('table tbody tr').filter({ hasText: arcId }).filter({ hasText: totalText }).first();
  }

  /** Ref No. (คอลัมน์แรก) ของแถว */
  async rowRefNo(row: Locator): Promise<string> {
    const text = await row.innerText().catch(() => '');
    return text.split('\n')[0]?.split('\t')[0]?.trim() ?? '';
  }

  /**
   * กด "ดูรายละเอียด" ของแถวปัจจุบัน (ใช้ได้ทั้ง Cart list → /order-management/cart/{id} และ
   * Order list → /order-management/order/{id} เพราะ selector รูปแบบเดียวกัน: a.btn-info.btn-xs
   * ที่มีข้อความ "ดูรายละเอียด")
   */
  async openDetail(refNo: string) {
    const row = this.rowByRef(refNo);
    await row.locator('a').filter({ hasText: 'ดูรายละเอียด' }).first().click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1200);
  }

  // ---- Order Detail page (/arinlink/order-management/order/{id}) ----

  /** ลิงก์ Ref No. (LC-xxx) ใน breadcrumb ของหน้า Order Detail — ยืนยันความสัมพันธ์ Cart↔Order ตรงๆ */
  cartRefLinkOnOrderDetail(cartRefNo: string): Locator {
    return this.page.locator('a').filter({ hasText: cartRefNo });
  }

  // ⚠️ ต้องหาด้วย exact-text label แล้ว XPath following-sibling เท่านั้น — ถ้าใช้ hasText แบบกว้างๆ
  // จะไปจับ .dropdown-toggle ตัวอื่นในหน้า (เช่น dropdown filter ที่แถบด้านซ้าย) แทนตัวที่ต้องการ
  // (พบจริงจากการรัน automation — ได้ค่า "Select..." ของ filter แทนสถานะจริง)
  get orderDetailPaymentStatusDropdown(): Locator {
    return this.page
      .getByText('สถานะชำระเงิน :', { exact: true })
      .locator('xpath=following-sibling::div[1]//button[contains(@class,"dropdown-toggle")]');
  }

  get orderDetailOrderStatusDropdown(): Locator {
    return this.page
      .getByText('สถานะออเดอร์ :', { exact: true })
      .locator('xpath=following-sibling::div[1]//button[contains(@class,"dropdown-toggle")]');
  }

  // ---- Cart Detail (/arinlink/order-management/cart/{id}) — ช่องทางที่ 2 ในการ approve (2026-09-11) ----

  get acceptEvidenceButton(): Locator {
    return this.page.locator('button.btn-success').filter({ hasText: 'ยอมรับหลักฐาน' }).first();
  }

  /** สถานะชำระเงินบนหน้า Cart Detail — โครงสร้างเดียวกับ Order Detail (exact-text label + XPath sibling) */
  get cartDetailPaymentStatusDropdown(): Locator {
    return this.page
      .getByText('สถานะชำระเงิน :', { exact: true })
      .locator('xpath=following-sibling::div[1]//button[contains(@class,"dropdown-toggle")]');
  }

  /**
   * ช่องทางที่ 2 ในการ approve การชำระเงิน (นอกจาก dropdown ที่หน้า list — ดู changeCartPaymentStatus())
   * กด "ยอมรับหลักฐาน" บนหน้า Cart Detail → เปิด modal title เดียวกัน มีช่อง "หมายเหตุ" (`<textarea required>`)
   * → กด "บันทึก" — ยืนยันจริง 2026-09-11: เปลี่ยนสถานะเป็น "ชำระเงินแล้ว" ได้เหมือน dropdown flow
   * (toast "เปลี่ยนสถานะการชำระเงินเรียบร้อยแล้ว")
   */
  async acceptEvidence(remark: string) {
    await this.acceptEvidenceButton.click();
    await this.page.waitForTimeout(800);
    const modal = this.page.locator('.modal:visible');
    await modal.locator('textarea').first().fill(remark);
    await modal.getByText('บันทึก', { exact: true }).click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1500);
  }

  /** อ่านค่าใน Summary ท้ายตารางสินค้า (ราคารวม/ส่วนลดโปรโมชั่น/คูปองส่วนลด/ค่าขนส่ง/ราคาก่อนภาษี/ภาษี/ยอดสุทธิ) */
  summaryValue(label: string): Locator {
    return this.page.locator('tr').filter({ hasText: label }).locator('td').last();
  }

  /**
   * ค่า Summary แบบตัวเลขล้วน (parse comma + เครื่องหมายลบ) — ⚠️ **แก้ไข 2026-09-11**: หน้า Order Detail นี้
   * แสดงส่วนลดเป็น**ค่าลบ** (เช่น `-306.74`) คนละ sign convention กับหน้า PO Edit ที่แสดงเป็นค่าบวก (magnitude)
   * ดังนั้นสูตร reconciliation ที่นี่ใช้ "บวก" ตรงๆ ได้เลย: ราคารวม+ส่วนลดโปรโมชั่น+คูปองส่วนลด+ค่าขนส่ง ≈ ยอดสุทธิ
   */
  async summaryValueNumber(label: string): Promise<number> {
    const text = await this.summaryValue(label).innerText().catch(() => '');
    const cleaned = text.replace(/,/g, '').trim();
    return cleaned === '' ? 0 : parseFloat(cleaned);
  }
}
