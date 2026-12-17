/**
 * จำลอง ClickUp 14ynekyg0hj — "ตรวจสอบหน่วยสินค้าในใบโอนสินค้า" (ร้านจารุวีร์เภสัช)
 * อาการจริง: สาขาปลายทางกดรับแล้วได้น้อยกว่าที่ต้นทางโอน 1 หน่วยย่อยเสมอ (25→24, 20→19, 12→11)
 *
 * จำลองบนร้าน Watcharin TestTest (staging): สำนักงานใหญ่ (1769) → Vteg company (1770)
 * สินค้า PCO00012 ยาแก้ไอ L.P. 60 มล. — ขวด=1, แพ็ค=12, ลัง=96 (หน่วยย่อย = ขวด)
 * ตรวจผลจาก API: lot ที่ปลายทางได้ (inventory_transfer_id = ใบนี้) ต้อง stock_in = จำนวน × quantity_of_smallest_unit
 *
 * ⚠️ เขียนข้อมูลจริงบน staging: ตัด stock HQ lot INV2400007 ไปเข้า Vteg ครั้งละ ≤ 96 ขวด
 */
import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';

const STORE      = process.env.STORE_NAME ?? 'Watcharin TestTest';
const COMPANY_ID = 1469;
const FROM       = { id: 1769, index: 0 };   // สำนักงานใหญ่ = ปุ่ม "เข้าทำงาน" อันแรก
const TO         = { id: 1770, index: 1 };   // Vteg company
const PRODUCT    = process.env.IT_PRODUCT ?? 'PCO00012';
const LOT        = process.env.IT_LOT ?? 'INV2400007';
const API        = 'https://api-stg.arincare.com';
const BASE_URL   = process.env.BASE_URL ?? 'https://app-stg.arincare.com';
const UA         = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// จับคู่กับ 3 ใบในเคสจริง (หน่วยใหญ่→ย่อย / หลายหน่วยใหญ่ / หน่วยย่อยตรง)
const SCENARIOS = [
  { id: 'TC-IT-UNIT-001', unit: 'ลัง',  qty: 1,  mirrors: 'IT261100029 — 1 กล่อง (25 แผง) → ได้ 24' },
  { id: 'TC-IT-UNIT-002', unit: 'แพ็ค', qty: 2,  mirrors: 'IT261100041 — 2 กล่อง (×10) → ได้ 19' },
  { id: 'TC-IT-UNIT-003', unit: 'ขวด',  qty: 12, mirrors: 'IT261100052 — 12 แผง → ได้ 11' },
];

test.use({
  // staging ตอบ 403 ถ้า UA มี "HeadlessChrome"
  userAgent: UA,
  viewport: { width: 1440, height: 900 },
});
test.describe.configure({ timeout: 300_000 });   // workers=1 อยู่แล้ว — ไม่ใช้ serial เพราะ fail แล้วจะข้ามเคสที่เหลือ

let token = '';

async function enterBranch(page: Page, index: number) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const login = new LoginPage(page);
  if (page.url().includes('/login')) await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await login.selectCompany(STORE);
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape').catch(() => {});
  await page.locator('a:has-text("เข้าทำงาน"), button:has-text("เข้าทำงาน")').nth(index).click();
  await page.waitForLoadState('networkidle').catch(() => {});
}

async function api(page: Page, url: string) {
  expect(token, 'ยังไม่ได้ Bearer token จากหน้าเว็บ').not.toBe('');
  const r = await page.request.get(`${API}${url}`, { headers: { authorization: token, accept: 'application/json' } });
  expect(r.status(), url).toBe(200);
  return r.json();
}

/** units + lots ของสินค้า ณ สาขาที่ระบุ (endpoint เดียวกับ typeahead ในฟอร์มใบโอน) */
async function productAt(page: Page, branchId: number) {
  const j = await api(page, `/v2/companies/${COMPANY_ID}/products?q=${PRODUCT}&page_type=inventory_transfers_typeahead&include=units%2Cinventories&branch_id=${branchId}`);
  const p = j.data.find((d: any) => d.attributes.reference_code === PRODUCT);
  expect(p, `ไม่พบ ${PRODUCT}`).toBeTruthy();
  return {
    units: p.relationships.units.map((u: any) => u.attributes) as { id: number; name: string; quantity_of_smallest_unit: number }[],
    lots:  (p.relationships.inventories ?? []).map((i: any) => i.attributes) as any[],
  };
}

/** เปิด dropdown สถานะของแถว แล้วคืนฟังก์ชันที่กดเปลี่ยนสถานะ (แยกไว้ให้เคสกดพร้อมกันสองแท็บ) */
async function openStatus(page: Page, ref: string, label: string) {
  await page.goto('/branches/inventory-transfers', { waitUntil: 'networkidle' });
  const row = page.locator('#inventory-transfer tbody tr', { hasText: ref });
  await row.locator('.dropdown-toggle').click();
  const btn = row.locator('.change-status-btn', { hasText: label });
  await expect(btn, `ไม่มีตัวเลือก "${label}" ในแถว ${ref}`).toBeVisible();
  return async () => {
    await btn.click();
    // ถ้ามี dialog ยืนยันให้กดยืนยัน
    const confirm = page.locator('.swal2-confirm, .sweet-alert button.confirm, .modal.in .btn-success, .modal.in .btn-primary').first();
    if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) await confirm.click();
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
  };
}
const changeStatus = async (page: Page, ref: string, label: string) => (await openStatus(page, ref, label))();

type Line = { unit: string; qty: number | string; lot?: string };
const detail   = async (page: Page, tid: number) => (await api(page, `/v3/branches/${FROM.id}/inventory-transfers/${tid}/detail`)).inventory_transfers;
// stock ต้นทางรวมทุก lot ของสินค้า (ODD-04/05 ใช้สองล็อต)
const hqLot    = async (page: Page) => (await productAt(page, FROM.id)).lots.reduce((s, l) => s + Number(l.remaining_quantity), 0) as number;
const received = async (page: Page, tid: number) => (await productAt(page, TO.id)).lots.filter(l => l.inventory_transfer_id === tid).reduce((s, l) => s + Number(l.stock_in_quantity), 0);
const rateOf   = async (page: Page, unit: string) => (await productAt(page, FROM.id)).units.find(u => u.name === unit)!.quantity_of_smallest_unit;
const smallestOf = async (page: Page, tid: number) => {
  const { units } = await productAt(page, FROM.id);
  return (await detail(page, tid)).transfer_details.reduce((s: number, d: any) => s + Number(d.quantity) * units.find(u => u.id === d.unit_id)!.quantity_of_smallest_unit, 0);
};

/** กรอกบรรทัดที่ i — ถ้าบรรทัดมีสินค้าอยู่แล้ว (หน้าแก้ไข) เปลี่ยนแค่หน่วย/จำนวน */
async function fillLine(page: Page, i: number, line: Line) {
  const item = page.locator('.gr-editor-item').nth(i);
  const lotSel = item.locator('select').nth(0);
  if (!(await page.locator(`#searchProducts${i}`).inputValue())) {
    await page.locator(`#searchProducts${i}`).pressSequentially(PRODUCT, { delay: 80 });
    await item.locator('.dropdown-menu li').first().click();
    await expect(lotSel).toBeEnabled();
    await lotSel.selectOption({ label: (await lotSel.locator('option').allInnerTexts()).find(t => t.includes(line.lot ?? LOT))! });
  }
  await item.locator('select').nth(1).selectOption({ label: line.unit });
  await item.locator('input[type=number]').fill(String(line.qty));
}

async function saveForm(page: Page) {
  await page.locator('button[type=submit]:has-text("บันทึก")').click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
}

/** อยู่สาขาต้นทางแล้ว: สร้างใบ → ไปหน้า edit (ยังไม่กรอก) */
async function newTransfer(page: Page) {
  await page.goto('/branches/inventory-transfers', { waitUntil: 'networkidle' });
  await page.locator('#inventory-transfer button:has-text("สร้างใบโอนย้ายสินค้า")').click();
  await page.locator('.modal button.btn-success:has-text("สร้าง")').filter({ visible: true }).click();
  await page.waitForURL(/inventory-transfers\/\d+\/edit/, { timeout: 30_000 });
  const tid = Number(page.url().match(/inventory-transfers\/(\d+)\/edit/)![1]);
  return { tid, ref: (await detail(page, tid)).reference_code as string };
}

async function createTransfer(page: Page, lines: Line[]) {
  const t = await newTransfer(page);
  for (const [i, l] of lines.entries()) {
    if (i > 0) await page.locator('ul.gr-editor-list > li:not(.gr-editor-item) .btn-success').click();
    await fillLine(page, i, l);
  }
  await saveForm(page);
  return t;
}

function report(info: any, id: string, r: object) {
  console.log(id, JSON.stringify(r));
  info.annotations.push({ type: 'result', description: JSON.stringify(r) });
}

test.beforeEach(async ({ page }) => {
  // "ยกเลิก" ใช้ native confirm() — ถ้าไม่ accept, Playwright จะ dismiss ให้เงียบๆ แล้วไม่ยกเลิกจริง
  page.context().on('dialog', d => d.accept().catch(() => {}));
  page.on('request', r => { const a = r.headers()['authorization']; if (a?.startsWith('Bearer') && r.url().startsWith(API)) token = a; });
  await new LoginPage(page).goto();
  await new LoginPage(page).login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
});


for (const sc of SCENARIOS) {
  test(`${sc.id} โอน ${sc.qty} ${sc.unit} HQ → Vteg แล้วปลายทางต้องได้ครบ (เทียบ ${sc.mirrors})`, async ({ page }, info) => {
    await enterBranch(page, FROM.index);
    await page.goto('/branches/inventory-transfers', { waitUntil: 'networkidle' });
    const expected = sc.qty * await rateOf(page, sc.unit);
    const lot0 = await hqLot(page);
    expect(lot0, 'stock lot ต้นทางไม่พอ').toBeGreaterThanOrEqual(expected);

    const { tid, ref } = await createTransfer(page, [sc]);
    expect((await detail(page, tid)).transfer_details).toHaveLength(1);
    expect(await smallestOf(page, tid)).toBe(expected);

    await changeStatus(page, ref, 'ยืนยันการโอน');
    const heldAtConfirm = lot0 - await hqLot(page);

    await enterBranch(page, TO.index);
    expect(await smallestOf(page, tid), 'unit/qty ในใบเปลี่ยนระหว่างรอรับ').toBe(expected);
    await changeStatus(page, ref, 'ยืนยันการรับสินค้า');

    const got = await received(page, tid);
    const deducted = lot0 - await hqLot(page);
    report(info, sc.id, { ref, tid, expected, heldAtConfirm, deducted, got, status: (await detail(page, tid)).current_status_id });
    expect((await detail(page, tid)).current_status_id).toBe(3);
    expect(deducted, 'ต้นทางถูกตัด stock ไม่ตรงกับที่โอน').toBe(expected);
    expect(got, `ปลายทางได้ ${got} ขวด แทน ${expected}`).toBe(expected);
  });
}

// ── เคสแปลกที่ผู้ใช้จริงทำได้ ──────────────────────────────────────────────
// invariant ทุกเคส: ปลายทางได้ = ต้นทางถูกตัดสุทธิ = จำนวนในใบสุดท้าย × rate
test.describe('ODD — พฤติกรรมผู้ใช้จริง', () => {
  test.beforeEach(async ({ page }) => {
    await enterBranch(page, FROM.index);
    await page.goto('/branches/inventory-transfers', { waitUntil: 'networkidle' });
  });

  test('ODD-01 ใส่จำนวนทศนิยม 1.5 แพ็ค', async ({ page }, info) => {
    const lot0 = await hqLot(page);
    const { tid, ref } = await newTransfer(page);
    await fillLine(page, 0, { unit: 'แพ็ค', qty: '1.5' });
    const qtyInput = page.locator('.gr-editor-item input[type=number]').first();
    const validation = await qtyInput.evaluate(e => (e as HTMLInputElement).validationMessage);
    await saveForm(page);
    await page.screenshot({ path: info.outputPath('after-save.png'), fullPage: true });
    const d = await detail(page, tid);
    const r: any = { ref, tid, validation, saved: d.transfer_details.map((x: any) => ({ unit_id: x.unit_id, quantity: x.quantity })) };

    if (d.transfer_details.length === 0) {
      await changeStatus(page, ref, 'ยกเลิก');   // ถูกบล็อก → ทิ้งใบเปล่า
      report(info, 'ODD-01', { ...r, outcome: 'blocked' });
      return;
    }
    const expected = await smallestOf(page, tid);
    await changeStatus(page, ref, 'ยืนยันการโอน');
    await enterBranch(page, TO.index);
    await changeStatus(page, ref, 'ยืนยันการรับสินค้า');
    const got = await received(page, tid), deducted = lot0 - await hqLot(page);
    report(info, 'ODD-01', { ...r, outcome: 'saved', expected, deducted, got });
    expect(Number.isInteger(expected), `ระบบรับจำนวนทศนิยมได้ → ${expected} ขวด`).toBe(true);
    expect(got).toBe(deducted);
  });

  test('ODD-02 ยืนยันโอนแล้วดึงกลับมาแก้จำนวน แล้วยืนยันใหม่', async ({ page }, info) => {
    const lot0 = await hqLot(page);
    const { tid, ref } = await createTransfer(page, [{ unit: 'แพ็ค', qty: 1 }]);
    await changeStatus(page, ref, 'ยืนยันการโอน');
    const lotConfirmed1 = await hqLot(page);
    await changeStatus(page, ref, 'เตรียมใบโอนย้าย');
    const lotReverted = await hqLot(page);

    await page.goto(`/branches/inventory-transfers/${tid}/edit`, { waitUntil: 'networkidle' });
    await fillLine(page, 0, { unit: 'แพ็ค', qty: 2 });
    await saveForm(page);
    const expected = await smallestOf(page, tid);
    await changeStatus(page, ref, 'ยืนยันการโอน');
    const lotConfirmed2 = await hqLot(page);

    await enterBranch(page, TO.index);
    await changeStatus(page, ref, 'ยืนยันการรับสินค้า');
    const got = await received(page, tid), deducted = lot0 - await hqLot(page);
    report(info, 'ODD-02', { ref, tid, lot0, lotConfirmed1, lotReverted, lotConfirmed2, expected, deducted, got });
    expect(lotReverted, 'ดึงกลับเป็นเตรียมใบโอนแล้ว stock ไม่คืนต้นทาง').toBe(lot0);
    expect(expected).toBe(24);
    expect(deducted).toBe(expected);
    expect(got).toBe(expected);
  });

  test('ODD-03 พิมพ์จำนวนแล้วค่อยเปลี่ยนหน่วย (ลัง → ขวด)', async ({ page }, info) => {
    const lot0 = await hqLot(page);
    const { tid, ref } = await newTransfer(page);
    await fillLine(page, 0, { unit: 'ลัง', qty: 1 });
    await page.locator('.gr-editor-item select').nth(1).selectOption({ label: 'ขวด' });   // เปลี่ยนหน่วยทีหลัง ไม่แก้จำนวน
    const shownQty = await page.locator('.gr-editor-item input[type=number]').first().inputValue();
    const shownMax = await page.locator('.gr-editor-item label', { hasText: 'จำนวน' }).first().innerText();
    await saveForm(page);
    const d = (await detail(page, tid)).transfer_details[0];
    const expected = await smallestOf(page, tid);
    await changeStatus(page, ref, 'ยืนยันการโอน');
    await enterBranch(page, TO.index);
    await changeStatus(page, ref, 'ยืนยันการรับสินค้า');
    const got = await received(page, tid), deducted = lot0 - await hqLot(page);
    report(info, 'ODD-03', { ref, tid, shownQty, shownMax, saved: { unit_id: d.unit_id, quantity: d.quantity }, expected, deducted, got });
    expect(d.unit_id, 'บันทึกหน่วยไม่ตรงกับที่เห็นบนจอ').toBe(19);   // 19 = ขวด
    expect(String(d.quantity)).toBe(shownQty);
    expect(got).toBe(deducted);
    expect(got).toBe(expected);
  });

  test('ODD-04/05 สินค้าเดียวกันสองบรรทัด (คนละ lot — UI ล็อกไม่ให้เลือก lot ซ้ำ) แล้วเปิดแก้ไขกดบันทึกซ้ำโดยไม่แก้', async ({ page }, info) => {
    const lot0 = await hqLot(page);
    const { tid, ref } = await createTransfer(page, [{ unit: 'แพ็ค', qty: 1 }, { unit: 'ขวด', qty: 3, lot: 'INV2500191' }]);
    const first = (await detail(page, tid)).transfer_details.map((x: any) => `${x.unit_id}x${x.quantity}`);

    await page.goto(`/branches/inventory-transfers/${tid}/edit`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const prefilled = await page.locator('.gr-editor-item').evaluateAll(items => items.map(it => {
      const s = it.querySelectorAll('select');
      return `${s[1]?.selectedOptions[0]?.text ?? '?'} x ${(it.querySelector('input[type=number]') as HTMLInputElement)?.value}`;
    }));
    await saveForm(page);
    const second = (await detail(page, tid)).transfer_details.map((x: any) => `${x.unit_id}x${x.quantity}`);
    const expected = await smallestOf(page, tid);

    await changeStatus(page, ref, 'ยืนยันการโอน');
    await enterBranch(page, TO.index);
    await changeStatus(page, ref, 'ยืนยันการรับสินค้า');
    const got = await received(page, tid), deducted = lot0 - await hqLot(page);
    report(info, 'ODD-04/05', { ref, tid, first, prefilled, second, expected, deducted, got });
    expect(second, 'กดบันทึกซ้ำแล้วรายการในใบเปลี่ยน').toEqual(first);
    expect(expected).toBe(15);
    expect(deducted).toBe(15);
    expect(got).toBe(15);
  });

  test(`ODD-06 ปลายทางเปิดสองแท็บ กดรับพร้อมกัน (${PRODUCT})`, async ({ page, context }, info) => {
    const unit = process.env.ODD06_UNIT ?? 'ขวด', qty = Number(process.env.ODD06_QTY ?? 5);
    const expected = qty * await rateOf(page, unit);
    const lot0 = await hqLot(page);
    const { tid, ref } = await createTransfer(page, [{ unit, qty }]);
    expect(await smallestOf(page, tid)).toBe(expected);
    await changeStatus(page, ref, 'ยืนยันการโอน');

    await enterBranch(page, TO.index);
    const page2 = await context.newPage();
    const [go1, go2] = [await openStatus(page, ref, 'ยืนยันการรับสินค้า'), await openStatus(page2, ref, 'ยืนยันการรับสินค้า')];
    await Promise.all([go1(), go2()]);
    await page2.screenshot({ path: info.outputPath('tab2.png'), fullPage: true });

    const lots = (await productAt(page, TO.id)).lots.filter(l => l.inventory_transfer_id === tid).map(l => `${l.id}/${l.reference_code}:${l.stock_in_quantity}`);
    const d = await detail(page, tid);
    const got = await received(page, tid), deducted = lot0 - await hqLot(page);
    report(info, 'ODD-06', { product: PRODUCT, lot: LOT, unit, qty, ref, tid, expected, deducted, got, lots, history: d.transfer_status.map((x: any) => x.slug) });
    expect(got, 'กดรับซ้ำแล้วได้ของเบิ้ล').toBe(expected);
    expect(deducted).toBe(expected);
  });

  test('ODD-07 ยกเลิกใบหลังยืนยันการโอนแล้ว', async ({ page }, info) => {
    const lot0 = await hqLot(page);
    const { tid, ref } = await createTransfer(page, [{ unit: 'แพ็ค', qty: 1 }]);
    await changeStatus(page, ref, 'ยืนยันการโอน');
    const lotConfirmed = await hqLot(page);
    await changeStatus(page, ref, 'ยกเลิก');
    const lotCancelled = await hqLot(page);
    const status = (await detail(page, tid)).current_status_id;

    await enterBranch(page, TO.index);
    await page.goto('/branches/inventory-transfers', { waitUntil: 'networkidle' });
    const row = page.locator('#inventory-transfer tbody tr', { hasText: ref });
    const canReceive = await row.locator('.change-status-btn', { hasText: 'ยืนยันการรับสินค้า' }).count();
    report(info, 'ODD-07', { ref, tid, lot0, lotConfirmed, lotCancelled, status, rowVisibleAtDest: await row.count(), canReceive, got: await received(page, tid) });
    expect(lotCancelled, 'ยกเลิกแล้ว stock ไม่คืนต้นทาง').toBe(lot0);
    expect(canReceive, 'ยกเลิกแล้วปลายทางยังกดรับได้').toBe(0);
  });

  // ต้นทางเปิดหน้ารายการค้างไว้ (dropdown ยังเป็นสถานะเก่า) — ปลายทางรับไปแล้ว — ต้นทางค่อยกดจากหน้าเก่า
  for (const [id, label] of [['ODD-08', 'เตรียมใบโอนย้าย'], ['ODD-09', 'ยกเลิก']] as const) {
    test(`${id} ปลายทางรับแล้ว แต่ต้นทางกด "${label}" จากหน้าที่เปิดค้างไว้`, async ({ page, browser }, info) => {
      const lot0 = await hqLot(page);
      const { tid, ref } = await createTransfer(page, [{ unit: 'แพ็ค', qty: 1 }]);
      await changeStatus(page, ref, 'ยืนยันการโอน');
      const staleClick = await openStatus(page, ref, label);   // HQ: dropdown เปิดค้าง

      // อีกเครื่องที่สาขาปลายทาง
      const ctx2 = await browser.newContext({ baseURL: BASE_URL, userAgent: UA, viewport: { width: 1440, height: 900 } });
      ctx2.on('dialog', d => d.accept().catch(() => {}));
      const dest = await ctx2.newPage();
      await new LoginPage(dest).goto();
      await new LoginPage(dest).login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
      await enterBranch(dest, TO.index);
      await changeStatus(dest, ref, 'ยืนยันการรับสินค้า');
      const afterReceive = { status: (await detail(page, tid)).current_status_id, hq: lot0 - await hqLot(page), dest: await received(page, tid) };

      await staleClick();
      await page.screenshot({ path: info.outputPath('after-stale-click.png'), fullPage: true });
      const d = await detail(page, tid);
      const final = { status: d.current_status_id, history: d.transfer_status.map((x: any) => x.slug), hq: lot0 - await hqLot(page), dest: await received(page, tid) };
      report(info, id, { ref, tid, afterReceive, final });
      await ctx2.close();

      expect(final.status, `ใบที่รับแล้วถูกเปลี่ยนสถานะเป็น ${final.status} ได้จากหน้าเก่า`).toBe(3);
      expect(final.hq, 'stock ต้นทางถูกคืน ทั้งที่ปลายทางรับไปแล้ว').toBe(12);
      expect(final.dest).toBe(12);
    });
  }

  // lot ที่ stock คงเหลือเป็นทศนิยม — ตรวจ "ย้ายได้สูงสุด" ปัดเศษอย่างไร และปลายทางได้ครบไหม
  test(`ODD-10 โอนจาก lot ที่คงเหลือเป็นทศนิยม (${PRODUCT} ${LOT})`, async ({ page }, info) => {
    const unit = process.env.ODD10_UNIT ?? 'ขวด', qty = Number(process.env.ODD10_QTY ?? 12);
    const { units, lots } = await productAt(page, FROM.id);
    const lotRem0 = Number(lots.find(l => l.reference_code === LOT).remaining_quantity);
    const expected = qty * units.find(u => u.name === unit)!.quantity_of_smallest_unit;

    const { tid, ref } = await newTransfer(page);
    await fillLine(page, 0, { unit: units[0].name, qty: 1 });
    const maxLabel: Record<string, string> = {};
    for (const u of units) {
      await page.locator('.gr-editor-item select').nth(1).selectOption({ label: u.name });
      maxLabel[`${u.name}(=${u.quantity_of_smallest_unit})`] = (await page.locator('.gr-editor-item label', { hasText: 'จำนวน' }).first().innerText()).replace(/\s+/g, ' ');
    }
    await fillLine(page, 0, { unit, qty });
    await saveForm(page);
    expect(await smallestOf(page, tid)).toBe(expected);
    await changeStatus(page, ref, 'ยืนยันการโอน');
    const lotRemConfirmed = Number((await productAt(page, FROM.id)).lots.find(l => l.reference_code === LOT).remaining_quantity);

    await enterBranch(page, TO.index);
    await changeStatus(page, ref, 'ยืนยันการรับสินค้า');
    const destLots = (await productAt(page, TO.id)).lots.filter(l => l.inventory_transfer_id === tid);
    const got = destLots.reduce((s, l) => s + Number(l.stock_in_quantity), 0);
    const lotRem1 = Number((await productAt(page, FROM.id)).lots.find(l => l.reference_code === LOT).remaining_quantity);
    report(info, 'ODD-10', { product: PRODUCT, lot: LOT, ref, tid, lotRem0, maxLabel, unit, qty, expected, lotRemConfirmed, lotRem1, deducted: +(lotRem0 - lotRem1).toFixed(4), got, destLots: destLots.map(l => `${l.reference_code} in=${l.stock_in_quantity} rem=${l.remaining_quantity}`) });
    expect(+(lotRem0 - lotRem1).toFixed(4), 'ต้นทางถูกตัดไม่ตรง').toBe(expected);
    expect(got, 'ปลายทางได้ไม่ครบ').toBe(expected);
  });
});
