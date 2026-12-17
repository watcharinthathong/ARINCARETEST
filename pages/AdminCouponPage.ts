import { Page, Locator } from '@playwright/test';
import { adminLogin } from './adminLogin.js';

/**
 * Page object สำหรับ Create/Edit Coupon (Area-Based Minimum Amount) — admin-stg.arincare.com/arinlink/coupons
 * Selectors ยืนยันจาก DOM จริงบน staging (2026-09-17) — ดู docs/coupon-discovery/discover-coupon-create.ts,
 * verify-step3-fix-and-create.ts, discover-coupon-edit.ts
 *
 * ⚠️ Vue app แทบไม่มี `name`/`id` บน input เลย ต้อง select ด้วย label/class เฉพาะที่มีจริงเท่านั้น
 * ⚠️ ระดับ "ตำบล" (leaf) ใช้โครงสร้าง DOM คนละชุดกับ ภาค/จังหวัด/อำเภอ โดยสิ้นเชิง:
 *   - ภาค/จังหวัด/อำเภอ: `.tree-node` > `.tree-node-header` > `.tree-toggle-icon` (ขยาย) +
 *     `.tree-checkbox-label input[type=checkbox]` + `.node-title` (ชื่อ)
 *   - ตำบล (leaf, ไม่มีลูกให้ขยายต่อ): `.district-pill` (ไม่ใช่ `.tree-node`) > `.tree-checkbox-label
 *     input[type=checkbox]` + `.district-name` (ชื่อ)
 *   ห้ามใช้ `.tree-node` + `.filter({hasText})` แบบกว้างๆ หาชื่อตำบล เพราะ `hasText` เช็คข้อความของลูกหลาน
 *   ทำให้ไปแมตช์ node บรรพบุรุษ (ภาค/จังหวัด/อำเภอ) ที่มีชื่อตำบลนั้นซ่อนอยู่ข้างในด้วย — เจอบั๊กจริงตอนเขียนเทส
 *   ครั้งแรก (`.first()` ไปเลือกโดนทั้งภาคแทนที่จะเป็นแค่ 1 ตำบล)
 */
export class AdminCouponPage {
  constructor(readonly page: Page) {}

  async login(baseUrl: string, email: string, password: string) {
    await adminLogin(this.page, baseUrl, email, password);
    await this.page.waitForTimeout(1000);
  }

  async gotoCreate(baseUrl: string) {
    await this.page.goto(`${baseUrl}/arinlink/coupons/create`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  async gotoEdit(baseUrl: string, id: number | string) {
    await this.page.goto(`${baseUrl}/arinlink/coupons/${id}`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  private fieldByLabel(label: string): Locator {
    return this.page.locator('div.form-group').filter({ has: this.page.locator('label', { hasText: label }) }).locator('input, select');
  }

  // ---- STEP 1 ----
  async fillStep1(opts: { name: string; code: string; validFrom?: string; expireAt?: string }) {
    await this.fieldByLabel('Coupon Name').fill(opts.name);
    await this.fieldByLabel('Coupon Code').fill(opts.code);
    const [validFrom, expireAt] = await this.page.locator('input[type="date"]').all();
    await validFrom.fill(opts.validFrom ?? '2026-09-17');
    await expireAt.fill(opts.expireAt ?? '2026-12-31');
    await this.page.locator('label.label-cb-owner input[type="checkbox"]').check();
  }

  // ---- Navigation ----
  get nextButton(): Locator {
    return this.page.locator('button', { hasText: 'NEXT' }).first();
  }
  get completeButton(): Locator {
    return this.page.locator('button', { hasText: 'COMPLETE' }).first();
  }
  /** รอ heading เปลี่ยนจริง (ไม่ใช่ fixed timeout) — กัน race condition ที่พบจริง: ถ้า NEXT ตัวแรกยังสร้าง
   * draft ผ่าน POST ไม่เสร็จ (async) แล้วเรียก clickNext() ซ้ำเร็วเกินไป จะกดปุ่มเดิมซ้ำบน Step เดิม
   * กลายเป็นยิง POST สร้าง draft ซ้ำสองครั้งแทนที่จะเดินหน้า Step จริง */
  async clickNext() {
    const before = (await this.currentStepHeading()).join('|');
    await this.nextButton.click();
    await this.page.waitForFunction(
      (prev) => Array.from(document.querySelectorAll('h1,h2,h3,h4')).map((e) => e.textContent).join('|') !== prev,
      before,
      { timeout: 10000 },
    ).catch(() => {});
    await this.page.waitForTimeout(500);
  }
  /** Edit mode เท่านั้น — คลิก step indicator วงกลม เพื่อ jump ข้าม step ได้อิสระ ไม่ต้องกด NEXT เรียงลำดับ */
  async jumpToStep(n: 1 | 2 | 3 | 4 | 5 | 6) {
    await this.page.locator('text=STEP ' + n).first().click();
    await this.page.waitForTimeout(1000);
  }
  async currentStepHeading(): Promise<string[]> {
    return this.page.locator('h1,h2,h3,h4').allTextContents();
  }

  // ---- STEP 3: Coupon Condition ----
  async setDefaultMinAmount(amount: number | string) {
    await this.page.locator('input[placeholder="ยอดสั่งซื้อขั้นต่ำ"]').first().fill(String(amount));
  }

  /** ⚠️ ต้องใช้ dispatchEvent('click') ไม่ใช่ .click()/.check() ปกติ — Playwright มองว่า element อยู่นอก
   * viewport เพราะเป็น custom toggle switch ทับ checkbox ที่ซ่อนไว้ (#is_area_min_amount) */
  async toggleAreaBased() {
    await this.page.locator('#is_area_min_amount').dispatchEvent('click');
    await this.page.waitForTimeout(800);
  }

  async addRateGroup(opts: { title: string; minSpend: number | string }, cardIndex = 0) {
    await this.page.locator('.group-title-input').nth(cardIndex).fill(opts.title);
    await this.page.locator('.min-spend-input').nth(cardIndex).fill(String(opts.minSpend));
  }

  /** การ์ดเรทราคาแต่ละใบ (`+ เพิ่มกลุ่มเรทราคาใหม่`) คือ `.panel.location-rate-group-card` แยกกันคนละ container —
   * ยืนยันจาก DOM จริง 2026-09-17 (docs/coupon-discovery/find-card-container.ts): ancestor 2 ชั้นจาก
   * `.group-title-input` มี `.tree-node` = 8 พอดี (ตรงกับ 8 ภาคที่ยังไม่ขยาย) ต่างจากชั้นที่กว้างกว่าซึ่งจะปนกับการ์ดอื่น
   * ต้องใช้ scope นี้เสมอเวลามีมากกว่า 1 การ์ด ไม่งั้น `.tree-node`/checkbox จะไปโดนของการ์ดอื่นแทน (เจอบั๊กจริงตอนเขียนเทส
   * ครั้งแรก — `expandNode()` แบบไม่ scope ไปคลิกโดนโหนด "เหนือ" ของการ์ด 1 แทนการ์ด 2) */
  rateCardContainer(cardIndex = 0): Locator {
    return this.page.locator('.location-rate-group-card').nth(cardIndex);
  }

  /** คลิก "+ เพิ่มกลุ่มเรทราคาใหม่" เพื่อเพิ่มการ์ดเรทราคาใบถัดไป — ยืนยันแล้วว่าเพิ่มได้มากกว่า 1 ใบจริง (ไม่มี limit) */
  async addAnotherRateCard() {
    await this.page.locator('button', { hasText: 'เพิ่มกลุ่มเรทราคาใหม่' }).click();
    await this.page.waitForTimeout(800);
  }

  async openAreaPicker(cardIndex = 0) {
    await this.rateCardContainer(cardIndex).locator('button', { hasText: 'เลือกพื้นที่' }).click();
    await this.page.waitForTimeout(1000);
  }

  /** อ่าน chip พื้นที่ที่เลือกอยู่ปัจจุบันในการ์ดเรทราคา — คืน {level, name}[] เพื่อ assert ว่าเลือกตรงระดับที่ตั้งใจจริง */
  async selectedAreaChips(cardIndex = 0): Promise<Array<{ level: string; name: string }>> {
    const chips = this.rateCardContainer(cardIndex).locator('.chips-list .location-chip');
    const count = await chips.count();
    const result: Array<{ level: string; name: string }> = [];
    for (let i = 0; i < count; i++) {
      const level = await chips.nth(i).locator('.chip-level').innerText();
      const name = await chips.nth(i).locator('.chip-name').innerText();
      result.push({ level, name });
    }
    return result;
  }

  /**
   * เลือกพื้นที่ระดับ "ตำบล" เดี่ยวๆ ผ่านกล่องค้นหา — เจาะจงด้วย `.district-pill` (ไม่ใช่ `.tree-node`)
   * ป้องกันบั๊กที่เจอจริง (ดู class doc comment ด้านบน) รับ `exactAncestor` (ชื่ออำเภอ/จังหวัด) ถ้าชื่อตำบลซ้ำกันหลายที่
   */
  async selectSubdistrictBySearch(subdistrictQuery: string, opts?: { withinDistrict?: string }) {
    const searchBox = this.page.locator('input[placeholder*="พิมพ์เพื่อค้นหา"]').first();
    await searchBox.fill(subdistrictQuery);
    await this.page.waitForTimeout(1200);

    let pill = this.page.locator('.district-pill').filter({ has: this.page.locator('.district-name', { hasText: subdistrictQuery }) });
    if (opts?.withinDistrict) {
      // ขอบเขตด้วย ancestor .tree-node ที่มี node-title ตรงกับชื่ออำเภอที่ระบุ
      const districtNode = this.page.locator('.tree-node').filter({ has: this.page.locator('.node-title', { hasText: opts.withinDistrict }) });
      pill = districtNode.locator('.district-pill').filter({ has: this.page.locator('.district-name', { hasText: subdistrictQuery }) });
    }
    await pill.first().locator('input[type="checkbox"]').check();
    await this.page.waitForTimeout(800);
  }

  /**
   * ขยาย tree-node ระดับ ภาค/จังหวัด/อำเภอ ตามชื่อ (คลิกลูกศร `.tree-toggle-icon`) — ใช้ไล่ระดับก่อนเช็ค checkbox
   * `ancestor` ใช้จำกัดขอบเขตกันชื่อซ้ำข้ามกิ่ง (เช่น "เมือง" เป็นชื่ออำเภอที่ซ้ำกันได้หลายจังหวัด)
   */
  async expandNode(title: string, ancestor?: Locator) {
    const scope = ancestor ?? this.page;
    const node = scope.locator('.tree-node').filter({ has: this.page.locator('.node-title, strong.node-title', { hasText: title }) }).first();
    await node.locator('.tree-toggle-icon').first().click();
    await this.page.waitForTimeout(600);
    return node;
  }

  /** เช็ค checkbox ของ tree-node ระดับ ภาค/จังหวัด/อำเภอ โดยตรง (ไม่ผ่าน cascade จาก parent) — สโคปด้วย `within` node ที่ได้จาก expandNode() ก่อนเสมอถ้าชื่ออาจซ้ำ */
  async checkNodeCheckbox(title: string, within?: Locator) {
    const scope = within ?? this.page;
    const node = scope.locator('.tree-node').filter({ has: this.page.locator('.node-title, strong.node-title', { hasText: title }) }).first();
    await node.locator('.tree-checkbox-label input[type="checkbox"]').first().check();
    await this.page.waitForTimeout(800);
  }

  // ---- STEP 4: Coupon Result ----
  async setOrderDiscount(amount: number | string, unit: 'บาท' | 'เปอร์เซ็นต์' = 'บาท') {
    await this.page.locator('input[placeholder="ส่วนลด"]').first().fill(String(amount));
    const unitSelect = this.page.locator('select').filter({ has: this.page.locator('option', { hasText: unit }) }).first();
    await unitSelect.selectOption({ label: unit }).catch(() => {});
  }

  // ---- Finish ----
  async clickComplete() {
    await this.completeButton.click();
    await this.page.waitForTimeout(2000);
  }
}
