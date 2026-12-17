import { Page, Locator } from '@playwright/test';

/**
 * Page object สำหรับ MedEx Marketplace (https://app-stg.arincare.com/companies/marketplace)
 * Selectors ทั้งหมดยืนยันจาก DOM จริงบน staging (2026-09-07) — ดู
 * docs/medex-cart-badge-discovery/ สำหรับหลักฐาน raw HTML ที่ใช้อ้างอิง
 *
 * ⚠️ Cart popover บน Desktop เปิดด้วย HOVER ไม่ใช่ click — ปุ่ม "ตะกร้าสินค้าของฉัน"
 * (#nav-cart-button) เมื่อคลิกจะ navigate ตรงไปหน้าตะกร้าเต็มทันที (ไม่เปิด popup)
 */
export class MedExMarketplacePage {
  constructor(readonly page: Page) {}

  /**
   * กด "ตกลง" ใน modal ยืนยัน ถ้ามี — ใช้ตรงนี้ทุกจุดแทนการเขียนซ้ำ
   * ⚠️ พบจริงว่าคลิกแบบ force เฉยๆ ไม่พอ — คลิกไม่ error แต่ modal ไม่ปิดจริง (อาจเพราะคลิกกลาง
   * animation ตำแหน่งปุ่มยังไม่นิ่ง) เหลือ modal ค้าง intercept ปุ่มอื่นทั้งหน้าต่อเนื่อง (พบ 2026-09-07)
   * ต้อง "verify ผลลัพธ์" คือรอให้ปุ่มหายไปจริง (modal ปิดแล้ว) ไม่ใช่แค่คลิกแล้วเดาว่าสำเร็จ
   */
  private async clickConfirmIfPresent() {
    const confirmBtn = this.page.getByRole('button', { name: 'ตกลง', exact: true });
    if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await confirmBtn.click();
      const closed = await confirmBtn
        .waitFor({ state: 'hidden', timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      if (!closed) {
        // ลองอีกครั้งด้วย force เผื่อคลิกแรกพลาดจังหวะ animation แล้ว verify ซ้ำ
        await confirmBtn.click({ force: true }).catch(() => {});
        await confirmBtn.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
      }
    }
  }

  async goto() {
    await this.page.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  async gotoCartPage() {
    await this.page.goto('/companies/marketplace/cart', { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(800);
  }

  /**
   * ค้นหาสินค้าด้วยชื่อ หรือ รหัสสินค้า (PCOxxxxx) ผ่านช่องค้นหาบน header ของ Marketplace
   * ⚠️ กด Enter ที่ช่อง input ไม่ trigger การค้นหาจริง (ยืนยันจาก debug จริง 2026-09-07)
   * ⚠️ ห้ามใช้ปุ่ม "ค้นหา" (icon แว่นขยาย) — บน mobile viewport (ยืนยันทั้ง Chrome/Safari) ปุ่มนี้ไม่มี
   * ข้อความ "ค้นหา" ที่ actionable ให้คลิก ทำให้ `button:has-text("ค้นหา")` ค้าง/timeout เสมอ ให้คลิก
   * suggestion ตัวแรกใน autocomplete dropdown แทน — ใช้งานได้เหมือนกันทั้ง Desktop และ Mobile
   * ⚠️ ระวัง: ชื่อสินค้าบางตัวมีซ้ำในแคตตาล็อก (พบ "PROSCAR 5 MG TABLETS 30'S" 2 รายการต่างกัน
   * — ตัวในสต็อกกับตัว OUT OF STOCK ที่มีราคา/หน่วยต่างกัน) ผลค้นหาลำดับแรกไม่การันตีว่าตรงกับที่ต้องการ
   * เท่าที่เป็นไปได้ควรค้นด้วยรหัสสินค้า (unique) แทนชื่อ หรือใช้ productCard() ตรงจากหน้า grid แทน
   */
  async searchProduct(query: string) {
    const searchInput = this.page.locator('#product-search');
    await searchInput.fill(query);
    // ⚠️ สำคัญ: ต้องรอ debounce ของ autocomplete ก่อนเช็ค dropdown — พบจริงว่าถ้าคลิกเร็วเกินไป dropdown
    // ยังโชว์ suggestion "ล่าสุดที่เคยค้น/เพิ่ม" ค้างอยู่ (เช่น ค้น PCO12281 แต่ dropdown ยังโชว์
    // PCO00092 ตัวก่อนหน้า) ทำให้กดผิดสินค้าไปเงียบๆ โดยไม่มี error ใดๆ (พบจริง 2026-09-07)
    await this.page.waitForTimeout(1000);
    const suggestion = this.page.locator('.dropdown-menu li a').first();
    await suggestion.waitFor({ state: 'visible', timeout: 8000 });
    await suggestion.click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1200);
  }

  /** การ์ดสินค้าตัวแรกที่ตรงกับชื่อ (ต้องอยู่ในหน้าปัจจุบันแล้ว — เรียก searchProduct() ก่อนถ้าจำเป็น) */
  productCard(productName: string): Locator {
    return this.page.locator('.link-product').filter({ hasText: productName }).first();
  }

  /**
   * ค้นหาแล้วคืนการ์ดสินค้า "ตัวแรกที่ยังมีของขาย" ของผลลัพธ์ (ใช้เมื่อรู้แค่รหัสสินค้า ไม่รู้ชื่อเป๊ะ)
   * ⚠️ ข้ามการ์ด Out of Stock อัตโนมัติ — พบจริงว่าค้นด้วยรหัสบางตัวอาจได้ผลลัพธ์แรกเป็นสินค้าซ้ำที่หมดสต็อก
   * จากคนละร้านค้า/ผู้ขาย (พบจริงกับ PROSCAR และ TANSY — แคตตาล็อก staging มีข้อมูลซ้ำข้ามร้าน) ถ้าเลือกตัว
   * OOS มาโดยไม่ตั้งใจ ปุ่มเพิ่มลงตะกร้าจะ disabled แล้ว addToCart() ค้าง — ถ้ารู้ชื่อสินค้าที่คาดหวังแน่นอน
   * ส่ง expectedName เพิ่มเพื่อกรองให้แม่นขึ้น (ป้องกันได้สินค้าคนละตัวที่ชื่อ/รหัสคล้ายกันข้ามร้าน)
   */
  async findProductBySearch(query: string, expectedName?: string): Promise<Locator> {
    await this.searchProduct(query);
    const candidates = this.page.locator('.link-product');
    const count = await candidates.count();
    let firstNonOos: Locator | null = null;
    for (let i = 0; i < count; i++) {
      const c = candidates.nth(i);
      const oos = await c.locator('.out-of-stock-label').isVisible({ timeout: 1000 }).catch(() => false);
      if (oos) continue;
      if (!firstNonOos) firstNonOos = c;
      if (expectedName) {
        const text = await c.innerText().catch(() => '');
        if (text.includes(expectedName)) return c;
      } else {
        return c;
      }
    }
    return firstNonOos ?? candidates.first();
  }

  /** ทำ add-to-cart บนหน้ารายละเอียดสินค้าที่เปิดอยู่ปัจจุบัน (เลือกหน่วยแรกที่มีจริง + จำนวน 1 + กดเพิ่ม) — ใช้ภายใน addToCart() เมื่อการ์ด list ไม่มี control (มือถือ) */
  async addToCartOnCurrentDetailPage(qty: number | string = 1) {
    const unitSelect = this.page.locator('select:has(option:text-is("เลือกหน่วยสินค้า"))').first();
    if (await unitSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await unitSelect.selectOption({ index: 1 }); // เลือกหน่วยแรกที่มีจริง (ไม่ใช่ placeholder "เลือกหน่วยสินค้า")
    }
    const qtyInput = this.page.locator('input[placeholder="จำนวน"]').first();
    if (await qtyInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      // ค่าเริ่มต้นของช่องนี้คือ "0" (ไม่ใช่ empty string) — ต้อง fill ทับเสมอ ไม่ใช่แค่ตอน current ว่าง
      // มิฉะนั้นจำนวนจะค้างที่ 0 แล้วกดเพิ่มลงตะกร้าไม่ผ่าน (บั๊กที่เจอจริง 2026-09-07)
      await qtyInput.fill(String(qty));
    }
    const detailAddBtn = this.page.locator('button.btn-success').filter({ hasText: 'เพิ่มลงในตะกร้า' }).first();
    await detailAddBtn.click();
    await this.clickConfirmIfPresent();
    await this.page.waitForTimeout(1200);
  }

  /**
   * ค้นหาสินค้าด้วยรหัส/ชื่อ → ใส่จำนวนที่ระบุในช่อง inline บนการ์ด (Desktop) → เพิ่มลงตะกร้า
   * ⚠️ ใช้ flow inline-card (setQuantity + addToCart) ไม่ใช่ flow หน้ารายละเอียด — เพราะ
   * addToCartOnCurrentDetailPage() ถูกออกแบบ/ทดสอบไว้เฉพาะ mobile fallback เท่านั้น ลองใช้บน Desktop
   * แล้วเงียบๆ ไม่เพิ่มอะไรเข้าตะกร้าเลย (พบจริง 2026-09-09)
   */
  async addToCartWithQty(query: string, qty: number) {
    const card = await this.findProductBySearch(query);
    await this.setQuantity(card, qty);
    await this.addToCart(card);
  }

  /**
   * เพิ่มสินค้าลงตะกร้า — รองรับ 2 flow ที่ต่างกันจริงระหว่าง Desktop กับ Mobile (ยืนยัน 2026-09-07):
   *  - Desktop: การ์ดบน grid/list มีปุ่ม `.btn-add-to-cart` + unit/qty inline อยู่แล้ว กดตรงนั้นได้เลย
   *  - Mobile: การ์ดบน grid/list **ไม่มี** ปุ่ม/ตัวเลือกใดๆ ต้องแตะเข้าไปหน้ารายละเอียดสินค้าก่อน
   *    (URL รูปแบบ /companies/marketplace/{companySlug}/{id}) ซึ่งมี select หน่วย + ช่องจำนวน + ปุ่ม
   *    "เพิ่มลงในตะกร้า" (class ต่างจาก Desktop) แยกเป็นคนละ component กันโดยสิ้นเชิง เพิ่มเสร็จแล้วต้อง
   *    goBack() กลับมาหน้าเดิมเพื่อให้ locator ของการ์ดที่ผู้เรียกถืออยู่ยังใช้เช็ค badge ต่อได้
   */
  async addToCart(productCardLocator: Locator) {
    const inlineAddBtn = productCardLocator.locator('.btn-add-to-cart');
    const inlineVisible = await inlineAddBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (inlineVisible) {
      await inlineAddBtn.click();
      // โปรโมชั่นบางตัวมี modal "ยืนยันการเพิ่มสินค้าในรายการสั่งซื้อ" คั่นก่อนเพิ่มจริง — กด "ตกลง" ถ้ามี
      await this.clickConfirmIfPresent();
      await this.page.waitForTimeout(1200);
      return;
    }

    // Mobile fallback: ไม่มีปุ่มบนการ์ด list -> แตะเข้าไปหน้ารายละเอียดสินค้า
    const link = productCardLocator.locator('a').first();
    await link.click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1200);

    await this.addToCartOnCurrentDetailPage();

    await this.page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(800);
  }

  inCartBadge(productCardLocator: Locator): Locator {
    return productCardLocator.locator('.in-cart-badge');
  }

  async getInCartTitle(productCardLocator: Locator): Promise<string | null> {
    const badge = this.inCartBadge(productCardLocator);
    if (!(await badge.isVisible().catch(() => false))) return null;
    return (await badge.getAttribute('title'))?.trim() ?? null;
  }

  unitSelect(productCardLocator: Locator): Locator {
    return productCardLocator.locator('select.select-unit');
  }

  async unitOptionCount(productCardLocator: Locator): Promise<number> {
    return this.unitSelect(productCardLocator).locator('option').count();
  }

  async selectUnit(productCardLocator: Locator, unitLabel: string) {
    await this.unitSelect(productCardLocator).selectOption({ label: unitLabel.trim() });
  }

  async setQuantity(productCardLocator: Locator, qty: number) {
    await productCardLocator.locator('.productQuantity').fill(String(qty));
  }

  quantityInput(productCardLocator: Locator): Locator {
    return productCardLocator.locator('.productQuantity');
  }

  /** ปุ่ม −/+ ข้างช่องจำนวนบนการ์ด (Desktop inline control) — ยืนยันจาก DOM จริง
   * (docs/medex-cart-badge-discovery/dom-card-before-add.html): ทั้งคู่เป็น `<button>` เปล่าไม่มี class
   * เฉพาะ อยู่ใน container เดียวกับ `.productQuantity` คือ `.tw-flex.tw-justify-center.tw-mb-2` —
   * ตัวแรกคือ "−" ตัวสุดท้ายคือ "+" (ใช้ pattern เดียวกับ TC-BADGE-S05 ที่ยืนยันแล้วว่าใช้งานได้จริง) */
  quantityMinusButton(productCardLocator: Locator): Locator {
    return productCardLocator.locator('.tw-flex.tw-justify-center.tw-mb-2 >> button').first();
  }

  quantityPlusButton(productCardLocator: Locator): Locator {
    return productCardLocator.locator('.tw-flex.tw-justify-center.tw-mb-2 >> button').last();
  }

  /** ปุ่มหัวใจ (Favorite) มุมขวาบนการ์ด — ไม่มี class เฉพาะ หาผ่าน `<img>` ไอคอนหัวใจภายในปุ่มแทน
   * ⚠️ กดแล้วเปิด modal "สร้างรายการโปรด" (ต้องสร้างลิสต์ก่อนถึงจะเพิ่มสินค้าได้ ไม่ใช่ toggle เดียว) —
   * ยืนยันจาก DOM จริงว่า ณ ขณะสำรวจบัญชีทดสอบยังไม่มีลิสต์ใดเลย (ปุ่ม "สร้าง" disabled, "0/0") */
  favoriteButton(productCardLocator: Locator): Locator {
    return productCardLocator.locator('button').filter({ has: this.page.locator('img[src*="heart"]') }).first();
  }

  /** ป้าย "ขายแล้ว X [หน่วย]" — คืนเฉพาะตัวเลข/ข้อความย่อตามที่แสดงจริง (ยังไม่ parse เป็น number เพราะอาจเป็น "2K"/"1.3K") */
  async soldCountText(productCardLocator: Locator): Promise<string | null> {
    const el = productCardLocator.locator('text=ขายแล้ว').locator('xpath=ancestor::div[1]');
    if (!(await el.isVisible({ timeout: 2000 }).catch(() => false))) return null;
    return (await el.innerText()).replace(/\s+/g, ' ').trim();
  }

  /** ตัวนับ "X ร้านหยิบสินค้าลงตะกร้า" — คืน null ถ้าไม่มีแถบนี้แสดงบนการ์ด (เช่นสินค้าหมดสต็อก) */
  async pickedByShopsCount(productCardLocator: Locator): Promise<number | null> {
    const el = productCardLocator.locator('text=ร้านหยิบสินค้าลงตะกร้า').locator('xpath=ancestor::div[1]');
    if (!(await el.isVisible({ timeout: 2000 }).catch(() => false))) return null;
    const text = await el.innerText();
    const match = text.match(/(\d+)/);
    return match ? Number(match[1]) : null;
  }

  /** ราคา/หน่วยที่แสดงบนการ์ด (ตัวเลขก้อนใหญ่สีส้ม-แดง ก่อนคำว่า "บาท") — parse เป็น number แล้ว */
  async cardPrice(productCardLocator: Locator): Promise<number> {
    const text = await productCardLocator.locator('p').filter({ hasText: 'บาท' }).first().innerText();
    return parseFloat(text.replace(/[^\d.]/g, ''));
  }

  /** true ถ้าการ์ดมี Tag โปรโมชั่นแสดงอยู่ */
  async hasPromotionTag(productCardLocator: Locator): Promise<boolean> {
    return productCardLocator.locator('.promotion-tag .label').isVisible({ timeout: 2000 }).catch(() => false);
  }

  // ---- Header cart button + hover popover ----

  get cartButton(): Locator {
    return this.page.locator('#nav-cart-button');
  }

  /** ตัวเลข badge บนไอคอนตะกร้า (มุมขวาบนปุ่ม) — ไม่มี class เฉพาะ ใช้ span ตัวสุดท้ายในปุ่ม */
  get cartCountBadge(): Locator {
    return this.cartButton.locator('span').last();
  }

  async hoverCart() {
    await this.cartButton.hover();
    await this.page.waitForTimeout(800); // รอ transition ของ popover
  }

  get cartPopover(): Locator {
    return this.page.locator('.cart-popover-content');
  }

  get cartPopoverItemCountLabel(): Locator {
    // "N รายการ" badge ใน header ของ popover
    return this.cartPopover.locator('.cart-popover-header span').nth(1);
  }

  cartPopoverRow(productName: string): Locator {
    return this.cartPopover.locator('.cart-items-table tbody tr').filter({ hasText: productName });
  }

  get cartPopoverGrandTotal(): Locator {
    return this.cartPopover.locator('.cart-popover-footer span').last();
  }

  get viewCartButton(): Locator {
    return this.cartPopover.locator('.cart-view-btn');
  }

  async openCartViaPopover() {
    await this.hoverCart();
    await this.viewCartButton.click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  // ---- หน้าตะกร้าเต็ม (/companies/marketplace/cart) ----

  /** ⚠️ หน้าตะกร้าเปลี่ยนจาก `<table>`/`<tr>` เป็น div-based layout แล้ว (พบจริง 2026-09-21 — เดิมทั้งหมด
   * ใช้ `tr` แล้วหาแถวไม่เจอเลย ทำให้เข้าใจผิดว่าสินค้าไม่เข้าตะกร้า/สต๊อกหมด/บัญชีเสีย ทั้งที่จริงๆ สินค้า
   * อยู่ในตะกร้าปกติตลอด) แถวสินค้าต่อ 1 รายการตอนนี้คือ `.item-main-row` (มีทั้ง qty input และปุ่ม +/- ลบ) */
  cartPageRow(productName: string): Locator {
    return this.page.locator('.item-main-row').filter({ hasText: productName });
  }

  /**
   * ⚠️ **สำคัญ**: ตะกร้าไม่มี checkbox เลือกสินค้ารายตัว — granularity ของการเลือกคือ "รายร้านค้า
   * (seller group)" เท่านั้น (ยืนยันจริง 2026-09-09) สินค้าแต่ละรายการถูกจัดกลุ่มเป็นตาราง mini-table
   * แยกตามร้านค้าที่ขาย แต่ละตารางมี checkbox ของตัวเองอยู่ใน `<thead><tr><th>` (ไม่ใช่ต่อแถวสินค้า)
   * ติ๊กแล้วเลือก/ยกเลิกสินค้า "ทั้งหมดของร้านนั้น" พร้อมกัน — ถ้าร้านมีสินค้าชิ้นเดียวก็จะดูเหมือนเลือก
   * รายชิ้นได้ แต่จริงๆ แล้วคือเลือกทั้งร้าน (ค้นพบตอนเขียน automation TC-E2E-CART-002 ที่ตั้งใจทดสอบ
   * "เลือกสินค้าบางส่วน" — ใช้สินค้า 2 ชิ้นจาก 2 ร้านต่างกันแทน จึงเป็นการทดสอบที่ตรงกับ UI จริงพอดี)
   */
  sellerGroupCheckbox(sellerName: string): Locator {
    // ⚠️ container ต่อร้านค้าตอนนี้คือ `.supplier-order-card` (เปลี่ยนจาก `tr` เดิม — ดู cartPageRow())
    return this.page.locator('.supplier-order-card').filter({ hasText: sellerName }).locator('input[type="checkbox"]').first();
  }

  /** ไอคอนถังขยะ "ลบสินค้า" เป็น svg ตัวเดียวในแถว ไม่มี class เฉพาะ */
  async removeFromCartPage(productName: string) {
    const row = this.cartPageRow(productName);
    await row.locator('svg').last().click();
    await this.clickConfirmIfPresent();
    await this.page.waitForTimeout(1200);
  }

  async setCartPageQuantity(productName: string, qty: number) {
    const row = this.cartPageRow(productName);
    const qtyInput = row.locator('input[type="number"]').last();
    await qtyInput.fill(String(qty));
    await qtyInput.press('Tab');
    await this.page.waitForTimeout(1200);
  }

  // ---- Promotion/Coupon บนหน้าตะกร้า (หัวข้อ 12.4, TC-CARTPRICE-013–021) ----

  /**
   * อ่านค่าตัวเลขจากแถว Summary ท้ายบิล (ราคารวม/ส่วนลดโปรโมชั่น/คูปองส่วนลด/ค่าส่ง/
   * ราคาก่อนภาษี/ภาษี/ยอดสุทธิ) — คืนค่าเป็น number (ตัด comma/เครื่องหมายลบแปลงเป็นค่าลบจริง)
   * ⚠️ **แก้ 2026-09-22**: เดิมอิง `<tr>` ซึ่งไม่มีอยู่แล้วหลังหน้าตะกร้าเปลี่ยนเป็น div-based layout
   * (migration เดียวกับที่กระทบ `cartPageRow()` — ดู qa-context.md Phase 2) ยืนยันจริงว่า `<tr>` ที่มี
   * "ยอดสุทธิ" ตอนนี้เหลือ 0 ตัว — โครงสร้างใหม่คือ container `div.tw-flex.tw-flex-col` ที่มี child แถวละ
   * `<div class="tw-flex tw-justify-between">` ประกอบด้วย `<span>label</span> <span>value</span>` เรียงกัน —
   * ใช้ regex หาตัวเลขที่ตามหลัง label ใน innerText ของ container ที่ครอบทั้ง "ราคารวม" และ "ยอดสุทธิ" แทน
   * (สโคปด้วย 2 label นี้กันไปแมตช์ block อื่นที่ไม่ใช่ summary จริง)
   */
  async cartSummaryValue(label: string): Promise<number> {
    // ⚠️ ตะกร้าที่มีหลายร้านค้าพร้อมกัน (บัญชีทดสอบสะสมสินค้าจากหลาย suite) จะมี container นี้หลายอัน —
    // `.last()` เดาไม่ได้ว่าเป็นร้านไหน ใช้ `cartSummaryValueForProduct()` แทนถ้าต้องเจาะจงร้าน/สินค้า
    const container = this.page.locator('div').filter({ hasText: 'ราคารวม' }).filter({ hasText: 'ยอดสุทธิ' }).last();
    const text = await container.innerText();
    return this.parseSummaryLabel(text, label);
  }

  /** เหมือน `cartSummaryValue()` แต่สโคปด้วยร้านค้าเดียวกับ `productName` เจาะจง — จำเป็นเมื่อตะกร้ามีมากกว่า
   * 1 ร้านค้าพร้อมกัน (เจอจริงบนบัญชีทดสอบที่ใช้ร่วมกันหลาย suite ตลอดเซสชัน — ยืนยันเจอ 12 summary block
   * พร้อมกันครั้งหนึ่ง) ไต่จาก `.item-main-row` ของสินค้าขึ้นไปหา `.supplier-order-card` ที่ครอบอยู่ */
  async cartSummaryValueForProduct(productName: string, label: string): Promise<number> {
    const card = this.cartPageRow(productName).locator('xpath=ancestor::*[contains(@class,"supplier-order-card")][1]');
    const container = card.locator('div').filter({ hasText: 'ราคารวม' }).filter({ hasText: 'ยอดสุทธิ' }).last();
    const text = await container.innerText();
    return this.parseSummaryLabel(text, label);
  }

  private parseSummaryLabel(containerText: string, label: string): number {
    // ⚠️ ก่อน apply คูปอง แถว "คูปองส่วนลด" โชว์ลิงก์ "เลือกคูปองส่วนลด" (ไม่มีตัวเลขเลย) — ถ้าใช้ regex
    // แบบ "ข้ามอักขระที่ไม่ใช่ตัวเลขไปเรื่อยๆ" จะเผลอข้ามไปเจอตัวเลขของแถวถัดไปแทน (เจอจริง: ได้ค่า "ค่าส่ง"
    // มาแทนที่จะเป็น NaN) จำกัดเขตค้นหาไม่ให้ข้ามคำว่า label อื่นที่รู้จักไปได้
    const labels = ['ราคารวม', 'ส่วนลดโปรโมชั่น', 'คูปองส่วนลด', 'ค่าส่ง', 'ราคาก่อนภาษี', 'ภาษี', 'ยอดสุทธิ'];
    const idx = containerText.indexOf(label);
    if (idx === -1) return NaN;
    let endIdx = containerText.length;
    for (const other of labels) {
      if (other === label) continue;
      const otherIdx = containerText.indexOf(other, idx + label.length);
      if (otherIdx !== -1 && otherIdx < endIdx) endIdx = otherIdx;
    }
    const segment = containerText.slice(idx, endIdx);
    const match = segment.match(/(-?[\d,]+\.\d{2})/);
    return match ? parseFloat(match[1].replace(/,/g, '')) : NaN;
  }

  /** แถวส่วนลดโปรโมชั่นท้ายบิล (ใต้รายการสินค้า เหนือ Summary) — แต่ละแถวคือ 1 โปรโมชั่นที่ apply อยู่ */
  get cartPromoRows(): Locator {
    return this.page.locator('tr').filter({ has: this.page.locator('td svg') }).filter({ hasNot: this.page.locator('th') });
  }

  get selectCouponLink(): Locator {
    return this.page.getByText('เลือกคูปองส่วนลด', { exact: false }).first();
  }

  /** true ถ้ามีคูปองถูก apply อยู่แล้ว (ลิงก์ "เลือกคูปองส่วนลด" หายไป แสดงชื่อคูปองที่ใช้แทน) */
  async hasCouponApplied(): Promise<boolean> {
    return !(await this.selectCouponLink.isVisible({ timeout: 3000 }).catch(() => false));
  }

  get couponModal(): Locator {
    return this.page.getByText('โค้ดคูปองส่วนลด', { exact: false }).first();
  }

  /**
   * เปิด modal คูปอง → กด "ใช้โค้ด" ของคูปองที่ระบบแนะนำให้อัตโนมัติ (แสดงเป็นการ์ดในโมดัล)
   * ⚠️ ไม่ scope ด้วย couponCode text เพราะโครงสร้าง DOM ซ้อนหลายชั้น การหา ancestor div ที่ "พอดี"
   * (มีทั้ง code text และปุ่มอยู่ในกรอบเดียวกัน) เปราะบาง — ใช้ปุ่ม "ใช้โค้ด" ตัวแรกที่เจอแทน เพราะโมดัล
   * ปกติแสดงคูปองแนะนำที่เข้าเงื่อนไขแค่ใบเดียว (พบจริง 2026-09-09)
   */
  async applyCoupon(couponCode: string) {
    // ⚠️ idempotent — ถ้ามีคูปองถูก apply ค้างอยู่แล้วจากรันก่อนหน้า (ตะกร้าเป็น server-side shared
    // state) ก็ถือว่า precondition ผ่านแล้ว ไม่ต้องกดซ้ำ (กดซ้ำจะหาลิงก์ "เลือกคูปองส่วนลด" ไม่เจอ timeout)
    if (await this.hasCouponApplied()) return;
    await this.selectCouponLink.click();
    await this.page.waitForTimeout(1200);
    await this.page.getByText(couponCode).first().waitFor({ state: 'visible', timeout: 5000 });
    await this.page.getByRole('button', { name: 'ใช้โค้ด' }).first().click();
    await this.page.waitForTimeout(1500);
  }

  /**
   * อ่านคอลัมน์ "รวม" กับ "ราคาหลังลด" ของแถวสินค้า — หา td ที่เป็นตัวเลข (มีจุดทศนิยม 2 ตำแหน่ง) แล้ว
   * เอา 2 ตัวสุดท้าย เพราะ "ราคาหลังลด" อยู่ท้ายสุดก่อนปุ่มลบเสมอ ("รวม" อยู่ก่อนหน้า) — ทนทานกว่าการนับ
   * ตำแหน่ง td ตรงๆ เพราะ layout มี select/input ปนอยู่ในแถวเดียวกัน
   */
  async cartPageRowTotals(productName: string): Promise<{ total: number; discountedTotal: number }> {
    // ⚠️ ไม่มี `td` แยกแล้ว (div-based layout) — ดึงตัวเลขทั้งหมดจาก innerText ของแถวแทน (2 ตัวสุดท้ายคือ
    // "ราคา/หน่วย" กับ "ราคารวม" เสมอ ตามลำดับคอลัมน์จริง)
    const text = await this.cartPageRow(productName).innerText();
    const numeric = (text.match(/-?[\d,]+\.\d{2}/g) ?? [])
      .map((c) => c.replace(/,/g, ''))
      .map(Number);
    const n = numeric.length;
    return { total: numeric[n - 2], discountedTotal: numeric[n - 1] };
  }

  // ---- หน้าตะกร้าเต็ม — เลือกสินค้า + ไปหน้าชำระเงิน (หัวข้อ 13, TC-E2E-CART-*) ----

  /**
   * checkbox "เลือกซื้อรายการสินค้า (เลือกทั้งหมด)" — ⚠️ ห้ามใช้ input[type=checkbox].first() เฉยๆ
   * เพราะ checkbox ตัวแรกบนหน้าคือ "ที่อยู่ในการออกใบกำกับภาษี" (คนละตัว) ต้องหาด้วย exact-text label
   * แล้วใช้ XPath preceding-sibling เท่านั้น (ยืนยันจริง 2026-09-09)
   */
  get selectAllCheckbox(): Locator {
    return this.page
      .getByText('เลือกซื้อรายการสินค้า (เลือกทั้งหมด)', { exact: true })
      .locator('xpath=preceding-sibling::input[@type="checkbox"][1]');
  }

  async selectAllInCart() {
    await this.selectAllCheckbox.click();
    await this.page.waitForTimeout(500);
  }

  get payButton(): Locator {
    return this.page.locator('button').filter({ hasText: 'ชำระเงิน' }).first();
  }

  /** เลือกทั้งหมด + กดชำระเงิน → รอ navigate ไป /companies/marketplace/payment */
  async goToPayment() {
    await this.selectAllInCart();
    await this.payButton.click();
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1500);
  }

  // ---- ที่อยู่จัดส่ง (Area-Based Coupon testing) — /companies/marketplace/address ----

  /**
   * ตั้งที่อยู่จัดส่ง default โดย "เลือกจากที่อยู่ที่มีอยู่แล้วในลิสต์" (เจาะจงด้วยข้อความบางส่วนที่ไม่ซ้ำ
   * เช่น ชื่อถนน/ตำบล) — เร็วและเชื่อถือได้กว่าการแก้ไข/สร้างที่อยู่ใหม่ผ่าน modal (เจอปัญหาจริงว่า cascading
   * select บาง index อาจไม่ valid แล้ว save เงียบๆ ไม่ persist ให้ยาก debug)
   * ⚠️ checkbox ที่อยู่จัดส่งถูกซ่อนด้วย CSS (custom-styled) ต้องใช้ `dispatchEvent('click')` ไม่ใช่
   * `.check()`/`.click()` ปกติ (เจอ error "Element is not visible" ตรงๆ แม้ใส่ `force:true` แล้ว)
   */
  async setDefaultShippingAddressByText(uniqueText: string) {
    await this.page.goto('/companies/marketplace/address', { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await this.page.waitForTimeout(1000);
    const row = this.page.locator('tr').filter({ hasText: uniqueText }).first();
    const shippingCheckbox = row.locator('td').nth(0).locator('input[type="checkbox"]');
    await shippingCheckbox.dispatchEvent('click');
    await this.page.waitForTimeout(1500);
  }

  /** ยืนยันว่าที่อยู่ที่มีข้อความนี้เป็น default shipping address อยู่จริงตอนนี้ (เช็คหลัง reload กันค่าค้าง) */
  async isDefaultShippingAddress(uniqueText: string): Promise<boolean> {
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(800);
    const row = this.page.locator('tr').filter({ hasText: uniqueText }).first();
    return row.locator('td').nth(0).locator('input[type="checkbox"]').isChecked();
  }

  /**
   * อ่านข้อความ coupon-chip ทั้งหมดที่ apply อยู่จริงในตะกร้าตอนนี้ (คืนโค้ดคูปองตรงๆ)
   * ⚠️ ใช้เช็คแทน `hasCouponApplied()` เวลาต้องยืนยันว่า "คูปองของเราเอง" (ไม่ใช่คูปองอื่นที่ค้างอยู่
   * จากเทสชุดอื่นบนบัญชีทดสอบที่ใช้ร่วมกัน) ยัง apply อยู่จริงหรือไม่ — เจอเคสจริงที่ `hasCouponApplied()`
   * คืน true เพราะมีคูปองอื่น (เช่น `REGULAR_PRICE_10_PC` จาก suite อื่น) ค้างอยู่ ทำให้เข้าใจผิดว่าคูปอง
   * ของเรายังไม่ถูกปลด ทั้งที่จริงถูกปลดไปแล้วถูกต้อง (พบระหว่างเขียน TC-MUT-01, 2026-09-22)
   */
  async couponChipTexts(): Promise<string[]> {
    return this.page.locator('.coupon-chip').allInnerTexts();
  }

  /**
   * ลบคูปองที่ apply อยู่แล้วทั้งหมดในตะกร้า (ทุกกลุ่มผู้ขาย) — ปุ่มลบคือ
   * `button.coupon-remove-btn[title="ลบคูปอง"]` อยู่ติดกับ coupon-chip badge ในบรรทัด "คูปองส่วนลด: ..."
   * (พบจริง 2026-09-21 — พลาดไปตอนแรกเพราะเดิมคิดว่า chip เป็น element เดียวไม่มีปุ่มลบแยก)
   * ⚠️ ตั้งใจลบ "ทั้งหมด" ไม่ใช่แค่กลุ่มของ product ที่ระบุ — ลองแบบ scope เฉพาะกลุ่มด้วย xpath `following::`
   * มาก่อนแล้วไม่เสถียร (ตะกร้ามีตารางของ phpdebugbar ปนอยู่เพียบ ทำให้กะระยะ "following" ผิดกลุ่มได้ง่าย)
   * เนื่องจากบัญชีนี้เป็นบัญชีทดสอบใช้ร่วมกัน ลบคูปองที่ apply ค้างอยู่ทุกกลุ่มทิ้งไปเลยปลอดภัยกว่าและเสถียรกว่ามาก
   */
  async removeAllAppliedCoupons() {
    for (let i = 0; i < 5; i++) {
      const removeBtn = this.page.locator('button.coupon-remove-btn').first();
      if (!(await removeBtn.isVisible({ timeout: 2000 }).catch(() => false))) break;
      // ⚠️ ปุ่มนี้บางครั้ง detach จาก DOM กลางคลิก (Vue re-render บริเวณสรุปคูปองพร้อมกันหลายจุด) —
      // ลอง click ซ้ำในลูปเดิม (ไม่ throw ทันที) แล้ววนใหม่เพื่อ re-query locator สดๆ แทน
      await removeBtn.click().catch(() => {});
      await this.clickConfirmIfPresent();
      await this.page.waitForTimeout(1200);
    }
  }

  /**
   * ปิด popup onboarding "ไม่พบเมนูที่ใช้บ่อย" ถ้ามี — ไม่เกี่ยวกับคูปองเลยแต่โผล่มาแทรกแบบสุ่มได้ และถ้า
   * ปล่อยไว้จะไปบัง `.modal-body` selector (มี `.modal-body` เหมือนกัน) ทำให้อ่าน/คลิก modal คูปองผิดตัว
   * (เจอจริงหลายครั้งระหว่างพัฒนา TC-APP-03/TC-REG-01, 2026-09-21~22)
   */
  private async dismissIrrelevantMenuPopupIfPresent() {
    const popup = this.page.getByText('ไม่พบเมนูที่ใช้บ่อย', { exact: false });
    if (await popup.isVisible({ timeout: 1500 }).catch(() => false)) {
      await this.page.getByText('ปิดหน้าต่าง', { exact: false }).first().click().catch(() => {});
      await this.page.waitForTimeout(800);
    }
  }

  /**
   * คลิก "เลือกคูปองส่วนลด" ของกลุ่มร้านค้าที่มีสินค้าตรงกับ `productName` โดยเฉพาะ (สำคัญเมื่อตะกร้ามีหลาย
   * seller group พร้อมกัน — แต่ละกลุ่มมี summary + ปุ่มเลือกคูปองแยกกัน กด link ผิดกลุ่มจะเห็นเงื่อนไข/error
   * ของคูปองไม่ตรงกับที่ตั้งใจทดสอบ) — ลบคูปองที่ apply ค้างอยู่ทุกกลุ่มก่อนเสมอ (ถ้ามี) ก่อนเปิด modal
   */
  async openCouponModalForProduct(productName: string) {
    await this.dismissIrrelevantMenuPopupIfPresent();
    await this.removeAllAppliedCoupons();
    const link = this.page.locator(`xpath=//table[.//text()[contains(.,"${productName}")]]/following::*[contains(text(),"เลือกคูปองส่วนลด")][1]`);
    if (await link.count() > 0) {
      await link.first().click();
    } else {
      await this.selectCouponLink.click();
    }
    await this.page.waitForTimeout(1200);
  }

  /**
   * อ่านข้อความ "เงื่อนไข" (บรรทัด `<li>` ใต้หัวข้อ "เงื่อนไข :") ของคูปองที่ระบุโค้ด ใน modal ที่เปิดอยู่
   * ⚠️ ต้อง scope การค้นหาไว้แค่ "ภายใน modal" เท่านั้น (ไม่ใช่ `document.body` ทั้งหน้า) — ถ้าคูปองถูก apply
   * ไปแล้วก่อนหน้า จะมี "coupon-chip" badge เล็กๆ โชว์โค้ดเดียวกันซ้ำอยู่ในสรุปตะกร้า (นอก modal) การค้นหาทั้ง
   * body อาจไปเจอ badge นั้นก่อน (มาก่อนใน DOM order) แทนที่จะเป็นการ์ดจริงใน modal ทำให้หา `ul.tw-list-disc`
   * ไม่เจอ (เจอบั๊กจริงตอนเขียนเทสชุดนี้ 2026-09-21)
   */
  async couponConditionText(couponCode: string): Promise<string> {
    return this.page.evaluate((code) => {
      // อาจมีหลาย .modal-body ค้างอยู่ใน DOM (Bootstrap-style modal เก่าที่ไม่ได้ถูกลบทิ้ง) — เจาะจงด้วย
      // ".modal.in" (class ที่ Bootstrap ใส่เฉพาะ modal ที่กำลังเปิด/แสดงผลอยู่จริงเท่านั้น)
      const modalRoot = document.querySelector('.modal.in .modal-body') ?? document.querySelector('.modal-body') ?? document.body;
      const walker = document.createTreeWalker(modalRoot, NodeFilter.SHOW_TEXT);
      let node: Text | null;
      let targetEl: Element | null = null;
      while ((node = walker.nextNode() as Text | null)) {
        if (node.textContent?.includes(code)) { targetEl = node.parentElement; break; }
      }
      if (!targetEl) return '';
      let el: Element | null = targetEl;
      for (let i = 0; i < 10 && el; i++) {
        const li = el.querySelector('ul.tw-list-disc li');
        if (li) return li.textContent?.trim() ?? '';
        el = el.parentElement;
      }
      return '';
    }, couponCode);
  }

  /** กด "ใช้โค้ด" ของคูปองที่ระบุโค้ด ใน modal ที่เปิดอยู่ (ไม่ผ่าน applyCoupon() เพราะเจาะจงโค้ดได้แม่นกว่า
   * เวลามีคูปองหลายใบในลิสต์ที่ไม่ได้ถูกแนะนำเป็นอันดับแรก) — คืนข้อความ error ถ้ามี (เช่นยอดไม่ถึงเกณฑ์) */
  async clickUseCodeAndGetError(couponCode: string): Promise<string> {
    const found = await this.page.evaluate((code) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Text | null;
      while ((node = walker.nextNode() as Text | null)) {
        if (node.textContent?.includes(code)) return true;
      }
      return false;
    }, couponCode);
    if (!found) return 'COUPON NOT FOUND IN MODAL';

    // ⚠️ **แก้ 2026-09-22 (รอบ 3 — เวอร์ชันสุดท้าย)**: เดิมไต่ DOM ผ่าน `el.children.length` เพื่อหาขอบเขต
    // การ์ด แต่โครงสร้างจริงไม่สม่ำเสมอ (บางการ์ดมีไอคอน/ปุ่มก๊อปปี้โค้ดแทรกทำให้ leaf-detection พังไม่เจอ
    // "code : X" เลย, บาง walk-up กว้างเกินไปจับคู่โค้ดผิดใบ) — เปลี่ยนมาใช้ **`innerText` ตัดบรรทัด** แทนการ
    // ไต่ element เลย เพราะ `innerText` render ออกมาเป็นบรรทัดสะอาดเหมือนที่เห็นตอน debug ด้วยตาจริงเสมอ
    // (แต่ละการ์ดมีบรรทัด "code : X" และท้ายการ์ดมีปุ่ม "ใช้โค้ด" เรียงลำดับเดียวกันเป๊ะ) จับคู่ index ของ
    // บรรทัด "code : X" ที่ตรงกับ couponCode แบบ exact กับปุ่ม "ใช้โค้ด" ตัวที่เท่ากัน (นับจาก DOM จริงแยกกัน)
    const modalInnerText = await (async () => {
      const activeModalBody = this.page.locator('.modal.in .modal-body');
      const scope = (await activeModalBody.count()) > 0 ? activeModalBody.first() : this.page.locator('.modal-body').first();
      return scope.innerText();
    })();
    const codeLines = modalInnerText.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('code : ')).map((l) => l.slice('code : '.length));
    const cardIndex = codeLines.findIndex((c) => c === couponCode);
    if (cardIndex === -1) return `COUPON CARD NOT FOUND BY EXACT CODE MATCH (พบทั้งหมด ${codeLines.length} ใบในลิสต์)`;

    // ⚠️ ห้ามใช้ CSS union `'.modal.in .modal-body, .modal-body'` — บัญชีทดสอบสะสม `.modal-body` เก่าค้าง
    // ใน DOM นับสิบตัว (เจอจริง 17 ตัว) การ union แบบนี้ทำให้ `.first()` อาจได้ modal-body ที่ไม่ใช่ active
    // (ตัวที่ไม่มีปุ่ม "ใช้โค้ด" เลย) ต้องใช้ `.modal.in .modal-body` ที่เจาะจงกว่าก่อนเสมอ
    const activeModalBody = this.page.locator('.modal.in .modal-body');
    const modalBodyScope = (await activeModalBody.count()) > 0 ? activeModalBody.first() : this.page.locator('.modal-body').first();
    const useBtn = modalBodyScope.locator('button:has-text("ใช้โค้ด")').nth(cardIndex);

    /** อ่าน error ของการ์ดที่ index นี้จาก innerText สด — error (ถ้ามี) จะอยู่ระหว่างบรรทัด "code : X" ของ
     * การ์ดนี้กับบรรทัด "code : X" ของการ์ดถัดไป (หรือจบไฟล์ถ้าเป็นการ์ดสุดท้าย) */
    const readScopedError = async (): Promise<string> => {
      const activeModalBody2 = this.page.locator('.modal.in .modal-body');
      const scope2 = (await activeModalBody2.count()) > 0 ? activeModalBody2.first() : this.page.locator('.modal-body').first();
      const text = await scope2.innerText();
      const lines = text.split('\n').map((l) => l.trim());
      let codeSeen = -1;
      let inRange = false;
      const errPrefix = 'ไม่สามารถใช้งานคูปองได้เนื่องจาก';
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('code : ')) {
          codeSeen++;
          inRange = codeSeen === cardIndex;
          continue;
        }
        if (codeSeen > cardIndex) break;
        if (inRange && line.includes(errPrefix)) {
          const idx = line.indexOf(errPrefix);
          // ⚠️ ข้อความ error แสดง 2 บรรทัดเสมอ ("...เนื่องจาก :" แล้วรายละเอียดขึ้นบรรทัดใหม่) — รวมบรรทัด
          // ถัดไปด้วยเสมอถ้ามี (ไม่ใช่ "ใช้โค้ด"/"code :" ซึ่งเป็นขอบเขตการ์ดถัดไป)
          const next = lines[i + 1];
          const detail = next && !next.startsWith('code : ') && next !== 'ใช้โค้ด' ? ` ${next}` : '';
          return (line.slice(idx) + detail).trim();
        }
      }
      return '';
    };

    if (await useBtn.isDisabled().catch(() => false)) {
      const existingError = await readScopedError();
      if (existingError) return existingError;
      return 'BUTTON DISABLED — คูปองอาจถูก apply ไปแล้วก่อนหน้า ให้ล้างตะกร้า/เอาสินค้าออกก่อนแล้วเพิ่มใหม่';
    }
    // ⚠️ ใช้ force:true — บางครั้งมี overlay โปร่งใส/องค์ประกอบซ้อนทับที่ Playwright มองว่า intercept
    // pointer events ทั้งที่ปุ่มมองเห็น/กดได้จริงตามภาพหน้าจอ (เจอจริงกับ modal คูปองของบริษัทไม่มีที่อยู่)
    await useBtn.click({ force: true });
    await this.page.waitForTimeout(1500);
    return await readScopedError();
  }
}
