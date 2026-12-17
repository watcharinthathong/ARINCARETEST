import { Page, Locator } from '@playwright/test';
import { PDFParse } from 'pdf-parse';
import { adminLogin } from './adminLogin.js';

/**
 * ดึงตัวเลข 7 ค่า Summary ท้ายบิลจากข้อความ PDF (ราคารวม/ส่วนลดโปรโมชั่น/คูปองส่วนลด/ค่าส่ง/ก่อนภาษี/ภาษี/ยอดสุทธิ
 * ตามลำดับ) — ⚠️ ใช้ position-based extraction (`numbers.slice(-7)`) แทน label text เพราะ Thai PDF text
 * extraction สูญเสีย diacritics บางตัว (เช่น "ส่วนลด" กลายเป็น "สวนลด") ทำให้ match ด้วย label ไม่เสถียร แต่
 * block ตัวเลขสรุปท้ายบิลอยู่ท้ายสุดของเอกสารเสมอ (ก่อนหน้าบรรทัดจำนวนเงินเป็นตัวหนังสือไทยที่ไม่มีเลขแล้ว)
 * ⚠️ ส่วนลดในหน้า PDF เป็น**ค่าลบ** (เช่น -306.74) — ต้อง Math.abs() ก่อนเทียบกับ summaryValue() ของหน้า PO Edit
 */
export function pdfSummaryNumbers(pdfText: string): number[] {
  const matches = pdfText.match(/-?[\d,]+\.\d{2}/g) ?? [];
  return matches.slice(-7).map((s) => parseFloat(s.replace(/,/g, '')));
}

/**
 * Page object สำหรับหน้าสร้าง/แก้ไขใบเสนอราคา (PO) — admin-stg.arincare.com/arinlink/sales-manage-order/po/{uuid}
 * Selectors ยืนยันจาก DOM จริงบน staging (2026-09-09) — ดู docs/admin-po-discovery/
 * และ docs/test-cases/Arincare_MedEx_ProductCardInCartBadge_TestPlan.md หัวข้อ 12.7.6
 *
 * ⚠️ ก่อนกด "บันทึกใบเสนอราคา" ได้สำเร็จ ต้องกรอกครบ: Sale Zone, ลูกค้า (customer), ที่อยู่ 3 แบบ —
 * ✅ เลือกลูกค้าแล้ว **ที่อยู่ทั้ง 3 auto-fill ให้อัตโนมัติ** ไม่ต้องกรอกเองเลย (ยืนยันจริง 2026-09-09)
 * ⚠️ "ร้านค้าบน MKP" ต้องใช้ supplier "บริษัททดสอบการซื้อสินค้า B (MKPv2)" (มีสินค้าขายจริง) ไม่ใช่ "Arincare"
 * (Arincare ไม่มีสินค้าในแคตตาล็อกให้ค้นหา — ทดสอบแล้วได้ผลลัพธ์ว่างเปล่า)
 */
export class AdminQuotationPage {
  constructor(readonly page: Page) {}

  async login(baseUrl: string, email: string, password: string) {
    await adminLogin(this.page, baseUrl, email, password);
    await this.page.waitForTimeout(1500);
  }

  /** เข้าหน้า PO list → กด "สร้างใบเสนอราคา" → ไปหน้าฟอร์ม /sales-manage-order/po/{uuid} */
  async gotoCreatePO(baseUrl: string) {
    await this.page.goto(`${baseUrl}/arinlink/sales-manage-order/po`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1500);
    await this.page.locator('button, a').filter({ hasText: 'สร้างใบเสนอราคา' }).first().click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(2000);
  }

  /** ต้องเลือกก่อนบันทึกได้ (required field) — เป็น <select> จริง ไม่ใช่ custom dropdown */
  async selectSaleZone(optionIndex = 1) {
    await this.page.locator('select#form_sales_zone').selectOption({ index: optionIndex });
    await this.page.waitForTimeout(500);
  }

  /** ค้นหาลูกค้าด้วย ARC ID/ชื่อร้าน แล้วเลือกผลลัพธ์แรก — ที่อยู่ทั้ง 3 แบบ auto-fill ตามมาด้วย */
  async searchCustomer(query: string) {
    await this.page.locator('#company_search').fill(query);
    await this.page.waitForTimeout(1500);
    const dropdown = this.page.locator('ul.dropdown-menu li a:visible').first();
    await dropdown.waitFor({ state: 'visible', timeout: 8000 });
    await dropdown.click();
    await this.page.waitForTimeout(800);
    // ปุ่ม "เลือก" ตัวแรกในหน้า = ของฝั่งลูกค้า (customer)
    await this.page.locator('button').filter({ hasText: 'เลือก' }).first().click();
    await this.page.waitForTimeout(1500);
  }

  get customerArcIdField(): Locator {
    return this.page.locator('#company_info_arc_reference_code');
  }
  get customerNameField(): Locator {
    return this.page.locator('#company_info_name');
  }

  get storeTypeMkpButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'ร้านค้าบน MKP' }).first();
  }
  get storeTypeOfflineButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'ร้านค้า Offline' }).first();
  }

  /**
   * ค้นหาร้านค้า (supplier — คนละช่องกับลูกค้า) แล้วเลือกผลลัพธ์แรก — ต้องทำก่อน "เพิ่มสินค้า" เสมอ
   * ⚠️ ใช้ label text "ค้นหาชื่อร้านค้า" หา input (เสถียรกว่า placeholder ที่เปลี่ยนได้ตามค่าที่เคยพิมพ์)
   * และต้อง filter `:visible` ที่ตัว `a` เองด้วย ไม่ใช่แค่ container เพราะมี dropdown จากขั้นตอนก่อนหน้า
   * (เช่นค้นหาลูกค้า) ค้างอยู่ใน DOM แบบซ่อนไว้หลายอัน
   */
  async searchSupplier(query: string) {
    const supplierLabel = this.page.getByText('ค้นหาชื่อร้านค้า', { exact: true });
    await supplierLabel.waitFor({ state: 'visible', timeout: 10000 });
    const input = supplierLabel.locator('xpath=following::input[1]');
    await input.click();
    await input.fill(query);
    await this.page.waitForTimeout(2000);
    const dropdown = this.page.locator('ul.dropdown-menu li a:visible').first();
    await dropdown.waitFor({ state: 'visible', timeout: 8000 });
    await dropdown.click();
    await this.page.waitForTimeout(800);
    // ปุ่ม "เลือก" ตัวที่สองในหน้า = ของฝั่งร้านค้า (supplier)
    await this.page.locator('button').filter({ hasText: 'เลือก' }).nth(1).click();
    await this.page.waitForTimeout(1000);
  }

  get supplierIdField(): Locator {
    return this.page.locator('input[placeholder="Supplier ID"]');
  }

  get addProductButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'เพิ่มสินค้า' }).first();
  }

  /** modal/alert แจ้งเตือน "กรุณาเลือกร้านค้าก่อน" ที่ขึ้นถ้ากด "เพิ่มสินค้า" โดยยังไม่ได้เลือก supplier */
  get selectSupplierFirstAlert(): Locator {
    return this.page.getByText('กรุณาเลือกร้านค้าก่อน', { exact: false });
  }

  /**
   * เพิ่มแถวสินค้าใหม่ + ค้นหา + เลือกสินค้าที่ตรงชื่อเป๊ะ + เลือกหน่วย + ใส่จำนวน
   * ⚠️ "เพิ่มสินค้า" เพิ่มแถวว่างเข้าตารางตรงๆ ไม่ใช่เปิด modal — ช่องค้นหาชื่อสินค้าในแถวที่ index `n`
   * คือ `#detail_product_name_{n}` (n=0 สำหรับแถวแรก) ต้องกด "เพิ่มสินค้า" ก่อนเสมอเพื่อสร้างแถวใหม่ก่อน
   */
  async addProduct(query: string, exactName: string, qty: number, unit: number | string = 1) {
    const rowsBefore = await this.page.locator('table tbody tr').filter({ has: this.page.locator('input[id*="detail_product_name_"]') }).count();
    await this.addProductButton.click();
    await this.page.waitForTimeout(1200);

    const rowIndex = rowsBefore; // แถวใหม่ที่เพิ่งเพิ่มคือ index ถัดจากที่มีอยู่
    const productNameInput = this.page.locator(`#detail_product_name_${rowIndex}`);
    await productNameInput.fill(query);
    await this.page.waitForTimeout(1800);
    const option = this.page.locator('ul.dropdown-menu li a:visible').filter({ hasText: exactName }).first();
    await option.waitFor({ state: 'visible', timeout: 8000 });
    await option.click();
    await this.page.waitForTimeout(1200);

    const row = this.page.locator('table tbody tr').filter({ has: productNameInput });
    // unit = index หรือชื่อหน่วย (เช่น 'กล่อง') — index 1 ไม่ใช่หน่วยใหญ่เสมอ (APROVEL: ระบุ/แผง/กล่อง)
    await row.locator('select').first().selectOption(typeof unit === 'number' ? { index: unit } : { label: unit });
    await this.page.waitForTimeout(500);
    await row.locator('input[type="number"]:not([readonly])').first().fill(String(qty));
    await this.page.waitForTimeout(1000);
  }

  get saveQuotationButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'บันทึกใบเสนอราคา' }).first();
  }
  get exportQuotationButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'Export ใบเสนอราคา' }).first();
  }

  /**
   * กด "Export ใบเสนอราคา" แล้วดึงเนื้อหา PDF จริงมาเป็น text — ใช้ `page.context().request` ซึ่ง share
   * cookie เดียวกับ browser context อยู่แล้ว (ไม่ต้อง login ซ้ำ) ดึง PDF ผ่าน URL ที่ popup เปิด แล้ว parse
   * ด้วย pdf-parse — ยืนยันจริงบน staging (2026-09-11) ว่าดึงเนื้อหาได้ครบ (ลูกค้า/สินค้า/Summary ตรงกับหน้าจอ)
   */
  async exportPdfText(): Promise<string> {
    const [popup] = await Promise.all([
      this.page.waitForEvent('popup', { timeout: 10000 }),
      this.exportQuotationButton.click(),
    ]);
    // popup เปิดเป็น about:blank ก่อนแล้วค่อย navigate ไป URL PDF — รอให้เป็น http(s) ก่อนอ่าน (race พบจริง 2026-11-17)
    await popup.waitForURL(/^https?:/, { timeout: 15000 }).catch(() => {});
    const pdfUrl = popup.url();
    await popup.close().catch(() => {});

    const resp = await this.page.context().request.get(pdfUrl);
    const buffer = await resp.body();
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text;
  }

  /** รหัสสินค้า (readonly, auto-fill หลังเลือกสินค้าในแถว) เช่น "PCO00094" */
  async productCode(index = 0): Promise<string> {
    return this.page.locator(`#detail_product_reference_${index}`).inputValue().catch(() => '');
  }

  get saveSuccessMessage(): Locator {
    return this.page.getByText('บันทึกข้อมูล PO สำเร็จ', { exact: false });
  }

  async save() {
    await this.saveQuotationButton.click();
    await this.page.waitForTimeout(2000);
  }

  // ---- "สร้าง Order" flow (2026-09-11) — ยืนยันจริงบน staging: ดู docs/po-order-e2e-discovery/ ----

  get bankAccountSelect(): Locator {
    return this.page.locator('select#form_bank_account');
  }

  async selectBankAccount(value = 'TRAN_SCB') {
    await this.bankAccountSelect.selectOption(value);
    await this.page.waitForTimeout(500);
  }

  get uploadEvidenceLink(): Locator {
    return this.page.locator('button.btn-link').filter({ hasText: 'อัพโหลดหลักฐานการโอน' }).first();
  }

  /**
   * อัพโหลดไฟล์หลักฐานการโอน — **required** ก่อนกด "สร้าง Order" ได้จริง (ถ้าไม่เลือกบัญชีธนาคาร+อัพโหลด
   * จะเจอ alert "กรุณาอัพโหลดหลักฐานการโอน กรุณาเลือกบัญชีธนาคารที่รับโอนเงิน" แทน modal ยืนยัน — ยืนยันจริง
   * จากการทดสอบ 2026-09-11) คลิกลิงก์แล้วเซ็ตไฟล์ตรงที่ `input[type=file]` เลย (ไม่ trigger filechooser event
   * จริงบนหน้านี้) ตามด้วยกดปุ่ม "Upload" (`button.btn-info`) ที่โผล่มาหลังเลือกไฟล์
   */
  async uploadTransferEvidence(filePath: string) {
    await this.uploadEvidenceLink.click();
    await this.page.waitForTimeout(500);
    await this.page.locator('input[type="file"]').first().setInputFiles(filePath);
    await this.page.waitForTimeout(1000);
    const uploadBtn = this.page.locator('button.btn-info').filter({ hasText: 'Upload' }).first();
    if (await uploadBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await uploadBtn.click();
      await this.page.waitForTimeout(1200);
    }
  }

  get createOrderButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'สร้าง Order' }).first();
  }

  get createOrderSuccessMessage(): Locator {
    return this.page.getByText('สร้าง Order สำเร็จ', { exact: false });
  }

  /** alert ที่ขึ้นถ้ากด "สร้าง Order" โดยยังไม่เลือกบัญชีธนาคาร/ยังไม่อัพโหลดหลักฐานการโอน */
  get missingBankEvidenceAlert(): Locator {
    return this.page.getByText('กรุณาอัพโหลดหลักฐานการโอน', { exact: false });
  }

  /** กด "สร้าง Order" → เปิด modal ยืนยัน (ปุ่ม "ปิด"/"ยืนยัน") → กด "ยืนยัน" */
  async createOrder() {
    await this.createOrderButton.click();
    await this.page.waitForTimeout(1000);
    const confirmBtn = this.page.locator('.modal:visible').getByText('ยืนยัน', { exact: true }).first();
    await confirmBtn.waitFor({ state: 'visible', timeout: 8000 });
    await confirmBtn.click();
    await this.page.waitForTimeout(2500);
  }

  /**
   * อ่านค่า header ของฟอร์ม (เช่น "PO No :" → "PO2600018", "สถานะ :" → "ทำออเดอร์แล้ว") — เป็น plain text
   * ไม่มี id ให้ใช้ ต้อง regex จาก body text (pattern เดียวกับที่ใช้กับ cartSummaryValue ที่อื่นในโปรเจกต์)
   */
  async headerValue(label: string): Promise<string> {
    const bodyText = await this.page.locator('body').innerText().catch(() => '');
    const match = bodyText.match(new RegExp(`${label}\\s*:\\s*(\\S+)`));
    return match?.[1] ?? '';
  }

  /**
   * อ่านค่า Summary ท้ายฟอร์ม (ราคารวม/ส่วนลดโปรโมชั่น/โค้ดคูปองส่วนลด/ค่าส่ง/ราคาก่อนภาษี/ภาษี/ยอดสุทธิ)
   * ⚠️ **แก้ไข 2026-09-09**: field ไม่มี `id` ตรงๆ (ยกเว้น ค่าส่ง = `#form_shipping_amount`) ต้องหาด้วย
   * label text แล้วไต่ไปที่ input ใน div ถัดไปของ parent เดียวกัน (label → parent → nextSibling div → input)
   * ⚠️ **แก้ไข 2026-09-11**: หลังใส่คูปองสำเร็จ `<label>` ของ "โค้ดคูปองส่วนลด" จะมี element ลูกเพิ่ม (โค้ด/ไอคอน
   * ลบ/เงื่อนไข) ทำให้ text รวมทั้ง label ยาวขึ้น จับด้วย `getByText(exact:true)` ไม่เจออีกต่อไป — เปลี่ยนมาใช้
   * XPath `text()` ที่เช็คเฉพาะ direct text node แรกของ `<label>` เท่านั้น (ไม่รวม text ของ element ลูก) แก้ปัญหา
   * ได้ทั้งสองแบบ พร้อมกันแก้ collision เดิมที่ "ภาษี" เป็น substring ของ "ราคาก่อนภาษี" ไปในตัว (exact text node)
   */
  async summaryValue(label: string): Promise<number> {
    const labelEl = this.page.locator(`xpath=//label[normalize-space(text())="${label}"]`).first();
    const input = labelEl.locator('xpath=../following-sibling::div[1]//input');
    const val = await input.inputValue().catch(() => '');
    return val === '' ? 0 : parseFloat(val);
  }

  get shippingAddressTextarea(): Locator {
    return this.page.locator('#form_shipping_address');
  }

  /**
   * แก้ไขที่อยู่จัดส่ง (textarea free text ล้วน ไม่มี autocomplete) — กดปุ่ม "แก้ไข" (`.edit-address-btn`)
   * ก่อนเสมอเพื่อปลด readonly (ปุ่มจะซ่อนตัวเองทันทีหลังกด) แล้วพิมพ์ข้อความใหม่ทับ ยืนยันจริงว่าข้อความนี้
   * ถูกแปลงเป็น object โครงสร้าง (province/district/subdistrict) ฝั่ง backend ก่อนเทียบเงื่อนไขคูปอง
   * ⚠️ มีปุ่ม `.edit-address-btn` มากกว่า 1 อัน (ที่อยู่จัดส่ง/วางบิล/ใบกำกับภาษี) — `.first()` คือที่อยู่จัดส่ง
   */
  async editShippingAddress(newAddressText: string) {
    await this.page.locator('.edit-address-btn').first().click();
    await this.page.waitForTimeout(500);
    await this.shippingAddressTextarea.fill(newAddressText);
    await this.page.waitForTimeout(500);
  }

  get enterCouponCodeLink(): Locator {
    return this.page.locator('a, button').filter({ hasText: 'ใส่รหัส' }).first();
  }

  get couponModal(): Locator {
    return this.page.locator('.modal:visible');
  }

  /**
   * กด "ใส่รหัส" → เปิด modal "คูปองส่วนลด" แสดงลิสต์คูปองที่มีสิทธิ์ใช้เป็นการ์ด (`div.card`) — ไม่ต้องพิมพ์โค้ด
   * เอง → กด "ใช้โค้ด" บนการ์ดที่มีโค้ดตรงกับที่ต้องการ — ยืนยันจริงบน staging 2026-09-11: กดแล้ว Summary
   * recalculate ทันที (toast "บันทึกข้อมูล PO สำเร็จ")
   * 🔴 **พบจริง**: คูปองที่ระบุเงื่อนไข "เฉพาะออเดอร์ที่สั่งผ่าน Marketplace เท่านั้น" ก็ยัง apply สำเร็จบนหน้า PO
   * (Admin) ได้จริง — ขัดกับเงื่อนไขที่ตัวคูปองระบุไว้เอง ควรแจ้ง Dev ตรวจสอบว่าเป็น business rule จริงหรือบั๊ก
   */
  /**
   * เหมือน `applyCoupon()` แต่พิมพ์ค้นหาโค้ดในกล่องค้นหาของ modal ก่อนเสมอ — จำเป็นสำหรับคูปองที่สร้างใหม่ๆ
   * (เช่นคูปองทดสอบ Area-Based ที่สร้างเองสดๆ) ที่พบว่า **ไม่ปรากฏใน default list ของ modal เลยจนกว่าจะค้นหา**
   * (modal เปล่าๆ มีแค่ "ค้นหา"/"ปิด" ถ้าไม่พิมพ์อะไรก่อน) — ยืนยันจริงระหว่างพัฒนา TC-MUT-02 (2026-09-22)
   */
  async searchAndApplyCoupon(couponCode: string) {
    await this.enterCouponCodeLink.click();
    await this.page.waitForTimeout(800);
    const searchBox = this.couponModal.locator('input[type="text"], input[placeholder]').first();
    await searchBox.fill(couponCode);
    await this.page.waitForTimeout(1500);
    await this.couponModal
      .locator('div.card')
      .filter({ hasText: couponCode })
      .locator('button')
      .filter({ hasText: 'ใช้โค้ด' })
      .first()
      .click();
    await this.page.waitForTimeout(2000);
  }

  async applyCoupon(couponCode: string) {
    await this.enterCouponCodeLink.click();
    await this.page.waitForTimeout(800);
    await this.couponModal
      .locator('div.card')
      .filter({ hasText: couponCode })
      .locator('button')
      .filter({ hasText: 'ใช้โค้ด' })
      .first()
      .click();
    await this.page.waitForTimeout(2000);
  }

  /** แถวส่วนลด/แถมสินค้าที่ apply อยู่ในตาราง "โปรโมชั่นท้ายบิล" — แต่ละแถวคือ 1 โปรโมชั่น */
  get promoSectionRows(): Locator {
    return this.page.locator('div').filter({ hasText: 'ส่วนลด' }).locator('a');
  }

  /** คอลัมน์ "ราคาหลังลด" ของแถวสินค้า (คอลัมน์สุดท้ายก่อนปุ่มลบ) */
  productRowDiscountedPrice(productNameInputLocator: Locator): Locator {
    const row = this.page.locator('table tbody tr').filter({ has: productNameInputLocator });
    return row.locator('input[type="number"][readonly]').last();
  }

  /** เข้าหน้า PO List (`/arinlink/sales-manage-order/po`) — คอลัมน์: #/Sale Zone/ARC ID/PO No./Buyer Name/Status/Date Created/Total Amount/Detail */
  async gotoPOList(baseUrl: string) {
    await this.page.goto(`${baseUrl}/arinlink/sales-manage-order/po`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1500);
  }

  /** แถวใน PO List ที่ลิงก์ Detail ชี้ไปที่ uuid นี้ (ดึง uuid จาก page.url() ตอนอยู่หน้า edit) */
  poListRowByUuid(uuid: string): Locator {
    return this.page.locator('tr').filter({ has: this.page.locator(`a[href*="${uuid}"]`) });
  }
}
