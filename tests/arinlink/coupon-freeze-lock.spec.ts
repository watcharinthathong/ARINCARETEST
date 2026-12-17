import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AdminCouponPage } from '../../pages/AdminCouponPage.js';
import { AdminQuotationPage } from '../../pages/AdminQuotationPage.js';
import { AdminOrderManagementPage } from '../../pages/AdminOrderManagementPage.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { MedExMarketplacePage } from '../../pages/MedExMarketplacePage.js';
import { MedExPaymentPage } from '../../pages/MedExPaymentPage.js';

/**
 * คูปอง & การล็อกราคา/ส่วนลด (Freeze) — checklist จาก Dev (1.2 / 2.1 / 2.2 / 3.1 / 3.2)
 * แผน + ผล: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.9
 *
 * ⚠️ app-stg + api-stg บล็อก UA "HeadlessChrome" (ยืนยัน 2026-12-16) → ต้องรัน HEADLESS=false
 * ⚠️ หลังบ้านไม่มีปุ่มปิดใช้งานคูปอง → "ปิดใช้งาน/หมดอายุ" ใช้การแก้ Expire at ย้อนหลัง, "แก้เงื่อนไข" ใช้เพิ่มยอดขั้นต่ำ
 * ⚠️ Expire at เป็นวันที่อย่างเดียว (ไม่มีเวลา) → เคส 2.1/2.2 ต้องรอข้ามวัน
 *
 * วันที่ 1: FZ_DAY=1 HEADLESS=false npx playwright test coupon-freeze-lock --project=chromium
 * prorate (สร้าง MOR + OR ใหม่ แล้วตรวจ DB ด้วย docs/coupon-freeze-setup/db-check.sql): FZ_PRORATE=1 HEADLESS=false npx playwright test coupon-freeze-lock --project=chromium
 * วันที่ 2 (หลัง 00:00 ของวันถัดจาก state.day1): FZ_DAY=2 HEADLESS=false npx playwright test coupon-freeze-lock --project=chromium
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const APP = process.env.BASE_URL ?? 'https://app-stg.arincare.com';
const STATE = 'docs/coupon-freeze-setup/state.json';
const SHOTS = 'docs/coupon-freeze-setup';
const EVIDENCE_FILE = path.join(__dirname, '../../fixtures/test-image.jpg');
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
const PAST = '2026-12-15'; // วันหมดอายุย้อนหลัง (ก่อนวันสร้าง PO/ออเดอร์)

const readState = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const writeState = (patch: object) => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ ...readState(), ...patch }, null, 2));
};
const DAY1 = process.env.FZ_DAY1 ?? readState().day1 ?? today(); // วัน Freeze ของเคส 2.1 — ไม่เขียนทับตอนรีเทส
const ORD_KEY = `ORD${process.env.FZ_ORD ?? ''}`;

// ลูกค้า/ร้าน/สินค้าเดียวกับ po-order-promo-coupon-paid เคส "ต่ำกว่าเงื่อนไข" (ไม่มีโปรใดๆ ได้แค่คูปอง → ยอดอ่านง่าย)
const CUSTOMER = 'ARC1258';
const SUPPLIER = 'ARINCARE SHOP (For Test)';
const LINES = [
  { code: 'PCO12288', name: 'Postinor', qty: 9, unit: 'กล่อง' },
  { code: 'PCO00014', name: 'PEPPERMINT FIELD INHALER', qty: 4, unit: 'ซอง' },
];
const COUPONS = {
  PO: { code: 'QA-FZ-PO', baht: 40, from: DAY1, to: DAY1 }, // 2.1/2.2 — มีผลเฉพาะวันสร้าง PO
  // 3.1/3.2 — แก้ทีหลังให้หมดอายุ + ขั้นต่ำสูง; รีเทสด้วยคูปองใหม่: FZ_ORD=2 → QA-FZ-ORD2 (id เก็บใน couponIds.ORD2)
  ORD: { code: `QA-FZ-ORD${process.env.FZ_ORD ?? ''}`, baht: 60, from: today(), to: '2026-12-31' },
  CART: { code: 'QA-FZ-CART', baht: 30, from: DAY1, to: '2026-12-31' }, // 1.2 — แก้ทีหลังให้หมดอายุระหว่างอยู่ในตะกร้า
} as const;

async function adminLogin(page: Page) {
  await new AdminCouponPage(page).login(ADMIN, process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
}

async function createCoupon(page: Page, c: { code: string; baht: number; from: string; to: string }): Promise<number> {
  const coupon = new AdminCouponPage(page);
  let id: number | null = null;
  page.on('response', (res) => {
    const m = res.request().url().match(/\/v3\/admin\/coupons\/(\d+)/);
    if (m && !id) id = Number(m[1]);
  });
  await coupon.gotoCreate(ADMIN);
  await coupon.fillStep1({ name: `${c.code} ลด ${c.baht} บาท (QA freeze ${c.from}–${c.to})`, code: c.code, validFrom: c.from, expireAt: c.to });
  await coupon.clickNext();
  await coupon.clickNext();
  await coupon.setDefaultMinAmount(1);
  await coupon.clickNext();
  await page.locator('input[type="radio"][name="couponType"]').first().check({ force: true });
  await coupon.setOrderDiscount(c.baht, 'บาท');
  await coupon.clickNext();
  await coupon.clickNext();
  await coupon.clickComplete();
  await page.waitForTimeout(1500);
  expect(id, `สร้างคูปอง ${c.code} ไม่สำเร็จ`).not.toBeNull();
  return id!;
}

/** แก้คูปองในหลังบ้าน แล้วเปิดใหม่ยืนยันว่าบันทึกจริง */
async function editCoupon(page: Page, id: number, opts: { validFrom?: string; expireAt?: string; minAmount?: number }) {
  const coupon = new AdminCouponPage(page);
  await coupon.gotoEdit(ADMIN, id);
  const dates = page.locator('input[type="date"]');
  await expect(dates.nth(1)).not.toHaveValue('', { timeout: 15000 }); // รอโหลดค่าเดิม
  if (opts.validFrom) await dates.nth(0).fill(opts.validFrom);
  if (opts.expireAt) await dates.nth(1).fill(opts.expireAt);
  if (opts.minAmount !== undefined) {
    await coupon.jumpToStep(3);
    await coupon.setDefaultMinAmount(opts.minAmount);
  }
  await coupon.clickComplete();
  await coupon.gotoEdit(ADMIN, id);
  if (opts.expireAt) await expect(dates.nth(1)).toHaveValue(opts.expireAt, { timeout: 15000 });
  if (opts.minAmount !== undefined) {
    await coupon.jumpToStep(3);
    await expect(page.locator('input[placeholder="ยอดสั่งซื้อขั้นต่ำ"]').first()).toHaveValue(String(opts.minAmount));
  }
}

async function newPO(page: Page) {
  const po = new AdminQuotationPage(page);
  await po.gotoCreatePO(ADMIN);
  await po.selectSaleZone();
  await po.searchCustomer(CUSTOMER);
  await po.searchSupplier(SUPPLIER);
  for (const l of LINES) await po.addProduct(l.code, l.name, l.qty, l.unit);
  return po;
}

async function poSummary(po: AdminQuotationPage) {
  return {
    ราคารวม: await po.summaryValue('ราคารวม'),
    คูปอง: await po.summaryValue('โค้ดคูปองส่วนลด'),
    ยอดสุทธิ: await po.summaryValue('ยอดสุทธิ'),
  };
}

async function morSummary(admin: AdminOrderManagementPage) {
  return {
    ราคารวม: await admin.summaryValueNumber('ราคารวม'),
    คูปอง: Math.abs(await admin.summaryValueNumber('คูปองส่วนลด')),
    ยอดสุทธิ: await admin.summaryValueNumber('ยอดสุทธิ'),
  };
}

async function openMOR(page: Page, cartRef: string, shot: string) {
  const admin = new AdminOrderManagementPage(page);
  await admin.gotoCartList(ADMIN);
  await admin.openDetail(cartRef);
  const morNo = (await page.locator('table tbody tr').filter({ hasText: /MOR-/ }).first().innerText()).split('\t')[0].trim();
  await admin.openDetail(morNo);
  await page.screenshot({ path: `${SHOTS}/${shot}.png`, fullPage: true });
  fs.writeFileSync(`${SHOTS}/${shot}.txt`, await page.locator('body').innerText());
  return { morNo, sum: await morSummary(admin) };
}

const DAY = process.env.FZ_DAY;
const PR = { code: 'QA-FZ-PR', baht: 90, from: DAY1, to: '2026-12-31' }; // คูปองสำหรับเช็ค prorate (MOR + OR)
test.describe.configure({ mode: 'serial' });

test.describe('คูปอง & Freeze — วันที่ 1', () => {
  test.skip(DAY !== '1', 'รันด้วย FZ_DAY=1');

  test('SETUP — สร้างคูปอง QA-FZ-PO / QA-FZ-ORD / QA-FZ-CART', async ({ page }) => {
    test.setTimeout(300_000);
    await adminLogin(page);
    const s = readState();
    const ids: Record<string, number> = s.couponIds ?? {};
    for (const [k0, c] of Object.entries(COUPONS)) {
      const k = k0 === 'ORD' ? ORD_KEY : k0;
      if (!ids[k]) ids[k] = await createCoupon(page, c);
    }
    writeState({ day1: DAY1, couponIds: ids });
  });

  test('TC-FZ-1.2 — คูปองหมดอายุระหว่างอยู่ในตะกร้า → รีเฟรชแล้วถูกถอดออกพร้อมข้อความ', async ({ page, browser }) => {
    test.setTimeout(300_000);
    const medex = new MedExMarketplacePage(page);
    const login = new LoginPage(page);
    await login.goto();
    await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
    await login.selectCompany('Arincare Pharmacy');
    await page.waitForTimeout(1500);
    await medex.gotoCartPage();
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: 'สร้างตะกร้าใหม่' }).click({ timeout: 2000 }).catch(() => {});
    if (!(await medex.cartPageRow('PONSTAN').isVisible({ timeout: 3000 }).catch(() => false))) {
      await medex.goto();
      await medex.addToCartWithQty('PONSTAN', 600);
      await page.getByRole('button', { name: 'สร้างตะกร้าใหม่' }).click({ timeout: 2000 }).catch(() => {});
      await medex.gotoCartPage();
    }
    await medex.removeAllAppliedCoupons();
    await medex.openCouponModalForProduct('PONSTAN');
    expect(await medex.clickUseCodeAndGetError(COUPONS.CART.code), 'ใส่คูปองในตะกร้าไม่ได้').toBe('');
    await page.waitForTimeout(1500);
    expect((await medex.couponChipTexts()).some((c) => c.includes(COUPONS.CART.code))).toBe(true);
    await page.screenshot({ path: `${SHOTS}/1.2-cart-before.png`, fullPage: true });

    // หลังบ้าน (คนละ context): ทำให้หมดอายุ
    const ctx = await browser.newContext();
    const adminPage = await ctx.newPage();
    await adminLogin(adminPage);
    await editCoupon(adminPage, readState().couponIds.CART, { validFrom: '2026-12-01', expireAt: PAST });
    await ctx.close();

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${SHOTS}/1.2-cart-after-expire.png`, fullPage: true });
    const body = await page.locator('body').innerText();
    writeState({ tc12: { chipsAfter: await medex.couponChipTexts(), bodyHasCode: body.includes(COUPONS.CART.code) } });
    expect((await medex.couponChipTexts()).some((c) => c.includes(COUPONS.CART.code)), 'คูปองหมดอายุต้องถูกถอดออก').toBe(false);
    expect(body, 'ต้องมีข้อความแจ้งเหตุผล').toMatch(/หมดอายุ|ไม่สามารถใช้|ถูกนำออก|ไม่ตรงเงื่อนไข/);
  });

  test('PREP-2.1 — สร้าง PO (freeze วันนี้) + คูปอง QA-FZ-PO', async ({ page }) => {
    test.setTimeout(300_000);
    await adminLogin(page);
    const po = await newPO(page);
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();
    const uuid = page.url().split('/').pop()!;
    await page.reload({ waitUntil: 'networkidle' });
    await po.searchAndApplyCoupon(COUPONS.PO.code);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const sum = await poSummary(po);
    await page.screenshot({ path: `${SHOTS}/2.1-day1-po.png`, fullPage: true });
    writeState({ po21: { uuid, poNo: await po.headerValue('PO No'), day1: sum } });
    expect(sum.คูปอง).toBeCloseTo(COUPONS.PO.baht, 2);
  });

  test('TC-FZ-3.1 — สร้าง Order จาก PO ที่มีคูปอง → ยอดคูปอง/สุทธิใน MOR ตรงกับ PO ก่อนกดยืนยัน', async ({ page }) => {
    test.setTimeout(400_000);
    await adminLogin(page);
    const po = await newPO(page);
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await po.searchAndApplyCoupon(COUPONS.ORD.code);
    await page.waitForTimeout(1500);
    const before = await poSummary(po);
    expect(before.คูปอง).toBeCloseTo(COUPONS.ORD.baht, 2);
    await page.screenshot({ path: `${SHOTS}/3.1-po-before-order.png`, fullPage: true });
    await po.selectBankAccount('TRAN_SCB');
    await po.uploadTransferEvidence(EVIDENCE_FILE);
    await po.createOrder();
    await expect(po.createOrderSuccessMessage).toBeVisible();
    await expect.poll(() => po.headerValue('PO No'), { timeout: 15000 }).toMatch(/^PO\d+/);
    const poNo = await po.headerValue('PO No');

    // หา Cart (MLC-) ที่ PO ID ตรง
    const admin = new AdminOrderManagementPage(page);
    await admin.gotoCartList(ADMIN);
    const total = before.ยอดสุทธิ.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const rows = page.locator('table tbody tr').filter({ hasText: CUSTOMER }).filter({ hasText: total });
    const refs: string[] = [];
    for (let i = 0; i < (await rows.count()); i++) refs.push(await admin.rowRefNo(rows.nth(i)));
    let cartRef = '';
    for (const ref of refs) {
      await admin.gotoCartList(ADMIN);
      await admin.openDetail(ref);
      if (new RegExp(`PO ID :\\s*${poNo}\\b`).test(await page.locator('body').innerText())) { cartRef = ref; break; }
    }
    expect(cartRef, `หา Cart ของ ${poNo} ไม่เจอ`).toMatch(/^MLC-/);
    const { morNo, sum } = await openMOR(page, cartRef, '3.1-mor-after-order');
    writeState({ order: { poNo, cartRef, morNo, po: before, mor: sum } });
    expect(sum.คูปอง).toBeCloseTo(before.คูปอง, 2);
    expect(sum.ยอดสุทธิ).toBeCloseTo(before.ยอดสุทธิ, 2);
  });

  test('TC-FZ-3.2 — แก้คูปองหลังสั่งซื้อ (หมดอายุ + ขั้นต่ำสูง) → ออเดอร์เดิมไม่ถูกถอดคูปอง ทั้งเปิดดูและเปลี่ยนสถานะ', async ({ page }) => {
    test.setTimeout(400_000);
    const s = readState();
    test.skip(!s.order?.cartRef, 'ต้องผ่าน TC-FZ-3.1 ก่อน');
    await adminLogin(page);
    await editCoupon(page, s.couponIds[ORD_KEY], { validFrom: '2026-12-01', expireAt: PAST, minAmount: 999999 });

    const afterEdit = await openMOR(page, s.order.cartRef, '3.2-mor-after-coupon-edit');
    const admin = new AdminOrderManagementPage(page);
    await admin.gotoCartList(ADMIN);
    if (!(await admin.getRowText(s.order.cartRef)).includes('ชำระเงินเเล้ว'))
      await admin.changeCartPaymentStatus(s.order.cartRef, 'ชำระเงิน', 'QA TC-FZ-3.2 เปลี่ยนสถานะหลังแก้คูปอง');
    await admin.gotoCartList(ADMIN);
    const paid = (await admin.getRowText(s.order.cartRef)).includes('ชำระเงินเเล้ว');
    const afterStatus = await openMOR(page, s.order.cartRef, '3.2-mor-after-status-change');
    writeState({ tc32: { afterEdit: afterEdit.sum, afterStatus: afterStatus.sum, paid } });

    for (const [when, sum] of [['หลังแก้คูปอง', afterEdit.sum], ['หลังเปลี่ยนสถานะ', afterStatus.sum]] as const) {
      expect(sum.คูปอง, `${when}: ส่วนลดคูปองต้องคงเดิม`).toBeCloseTo(s.order.mor.คูปอง, 2);
      expect(sum.ยอดสุทธิ, `${when}: ยอดสุทธิต้องคงเดิม`).toBeCloseTo(s.order.mor.ยอดสุทธิ, 2);
    }
    expect(paid, 'เปลี่ยนสถานะเป็นชำระเงินแล้วไม่สำเร็จ').toBe(true);
  });
});

test.describe('คูปอง & Freeze — วันที่ 2 (คูปอง QA-FZ-PO หมดอายุแล้ว)', () => {
  const s = readState();
  test.skip(DAY !== '2', 'รันด้วย FZ_DAY=2');
  test.skip(!s.po21?.uuid || today() <= s.day1, 'ต้องรันวันถัดจาก state.day1 และมี PO จาก PREP-2.1');

  test('TC-FZ-2.1 — PO ที่ Freeze ไว้: คูปองที่หมดอายุแล้ววันนี้ยังใช้ได้ตามวันสร้าง', async ({ page }) => {
    test.setTimeout(300_000);
    await adminLogin(page);
    const po = new AdminQuotationPage(page);
    await page.goto(`${ADMIN}/arinlink/sales-manage-order/po/${s.po21.uuid}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await expect(page.locator('.po-promo-date-warning-badge')).toContainText(s.day1.split('-').reverse().join('/'));
    await expect(page.locator('label').filter({ hasText: 'โค้ดคูปองส่วนลด' })).toContainText(COUPONS.PO.code);
    const opened = await poSummary(po);
    await po.save(); // คำนวณใหม่
    await expect(po.saveSuccessMessage).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const resaved = await poSummary(po);
    await page.screenshot({ path: `${SHOTS}/2.1-day2-po.png`, fullPage: true });
    writeState({ tc21: { opened, resaved } });
    expect(opened.คูปอง).toBeCloseTo(COUPONS.PO.baht, 2);
    expect(resaved.คูปอง).toBeCloseTo(COUPONS.PO.baht, 2);
    expect(resaved.ยอดสุทธิ).toBeCloseTo(s.po21.day1.ยอดสุทธิ, 2);
  });

  test('TC-FZ-2.2 — PO ใหม่ (ไม่มีวัน Freeze): คูปองที่หมดอายุแล้วต้องใช้ไม่ได้', async ({ page }) => {
    test.setTimeout(300_000);
    await adminLogin(page);
    const po = await newPO(page);
    await po.enterCouponCodeLink.click();
    await page.waitForTimeout(800);
    await po.couponModal.locator('input[type="text"], input[placeholder]').first().fill(COUPONS.PO.code);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${SHOTS}/2.2-day2-new-po-modal.png`, fullPage: true });
    const card = po.couponModal.locator('div.card').filter({ hasText: COUPONS.PO.code });
    const shown = await card.count();
    writeState({ tc22: { cardShown: shown } });
    if (shown) {
      // ถ้ายังแสดง ลองกดใช้ → ต้องไม่ได้ส่วนลด
      await card.locator('button').filter({ hasText: 'ใช้โค้ด' }).first().click();
      await page.waitForTimeout(2000);
      expect(await po.summaryValue('โค้ดคูปองส่วนลด'), 'คูปองหมดอายุต้องไม่ได้ส่วนลดใน PO ที่ไม่ Freeze').toBe(0);
    }
  });
});

test.describe('คูปอง — prorate รายสินค้า: สร้าง MOR + OR ใหม่ (ตรวจค่าใน DB ต่อด้วย db-check.sql)', () => {
  test.skip(!process.env.FZ_PRORATE, 'รันด้วย FZ_PRORATE=1');

  test('PR-SETUP — คูปอง QA-FZ-PR (−90, ขั้นต่ำ 1)', async ({ page }) => {
    test.setTimeout(300_000);
    if (readState().prorate?.couponId) return;
    await adminLogin(page);
    writeState({ prorate: { ...readState().prorate, couponId: await createCoupon(page, PR) } });
  });

  test('PR-MOR — PO 2 รายการ (Postinor ×9 + PEPPERMINT ×3) + QA-FZ-PR → สร้าง Order', async ({ page }) => {
    test.setTimeout(400_000);
    await adminLogin(page);
    const po = new AdminQuotationPage(page);
    await po.gotoCreatePO(ADMIN);
    await po.selectSaleZone();
    await po.searchCustomer(CUSTOMER);
    await po.searchSupplier(SUPPLIER);
    await po.addProduct('PCO12288', 'Postinor', 9, 'กล่อง');
    await po.addProduct('PCO00014', 'PEPPERMINT FIELD INHALER', 3, 'ซอง');
    await po.save();
    await expect(po.saveSuccessMessage).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await po.searchAndApplyCoupon(PR.code);
    await page.waitForTimeout(1500);
    const before = await poSummary(po);
    expect(before.คูปอง).toBeCloseTo(PR.baht, 2);
    await po.selectBankAccount('TRAN_SCB');
    await po.uploadTransferEvidence(EVIDENCE_FILE);
    await po.createOrder();
    await expect(po.createOrderSuccessMessage).toBeVisible();
    await expect.poll(() => po.headerValue('PO No'), { timeout: 15000 }).toMatch(/^PO\d+/);
    const poNo = await po.headerValue('PO No');
    const admin = new AdminOrderManagementPage(page);
    await admin.gotoCartList(ADMIN);
    const total = before.ยอดสุทธิ.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const rows = page.locator('table tbody tr').filter({ hasText: CUSTOMER }).filter({ hasText: total });
    const refs: string[] = [];
    for (let i = 0; i < (await rows.count()); i++) refs.push(await admin.rowRefNo(rows.nth(i)));
    let cartRef = '';
    for (const ref of refs) {
      await admin.gotoCartList(ADMIN);
      await admin.openDetail(ref);
      if (new RegExp(`PO ID :\\s*${poNo}\\b`).test(await page.locator('body').innerText())) { cartRef = ref; break; }
    }
    expect(cartRef, `หา Cart ของ ${poNo} ไม่เจอ`).toMatch(/^MLC-/);
    const { morNo, sum } = await openMOR(page, cartRef, 'pr-mor');
    writeState({ prorate: { ...readState().prorate, mor: { poNo, cartRef, morNo, po: before, mor: sum } } });
    expect(sum.คูปอง).toBeCloseTo(PR.baht, 2);
  });

  test('PR-OR — ตะกร้า MedEx 2 รายการ (PONSTAN + PEPPERMINT ×3) + QA-FZ-PR → ชำระเงิน → admin อนุมัติ', async ({ page, browser }) => {
    test.setTimeout(500_000);
    const medex = new MedExMarketplacePage(page);
    const login = new LoginPage(page);
    await login.goto();
    await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
    await login.selectCompany('Arincare Pharmacy');
    await page.waitForTimeout(1500);
    const newCart = () => page.getByRole('button', { name: 'สร้างตะกร้าใหม่' }).click({ timeout: 2000 }).catch(() => {});
    await medex.gotoCartPage();
    await newCart();
    await medex.removeAllAppliedCoupons();
    for (const [name, qty] of [['PONSTAN', 600], ['PEPPERMINT FIELD INHALER', 3]] as const) {
      if (await medex.cartPageRow(name).isVisible({ timeout: 3000 }).catch(() => false)) {
        await medex.setCartPageQuantity(name, qty);
      } else {
        await medex.goto();
        await medex.addToCartWithQty(name, qty);
        await newCart();
      }
      await medex.gotoCartPage();
      await page.waitForTimeout(1000);
    }
    await medex.openCouponModalForProduct('PONSTAN');
    expect(await medex.clickUseCodeAndGetError(PR.code), 'ใส่คูปองในตะกร้าไม่ได้').toBe('');
    await page.waitForTimeout(1500);
    const cartCoupon = Math.abs(await medex.cartSummaryValueForProduct('PONSTAN', 'คูปองส่วนลด'));
    const cartNet = await medex.cartSummaryValueForProduct('PONSTAN', 'ยอดสุทธิ');
    await page.screenshot({ path: `${SHOTS}/pr-or-cart.png`, fullPage: true });
    expect(cartCoupon).toBeCloseTo(PR.baht, 2);

    await medex.goToPayment();
    await expect(page).toHaveURL(/\/companies\/marketplace\/payment/);
    const payment = new MedExPaymentPage(page);
    const orderRef = (await payment.getOrderRef()) ?? '';
    expect(orderRef).toBeTruthy();
    const d = new Date();
    await payment.selectBankTransferTab();
    await payment.fillBankTransferEvidence({
      dateDDMMYYYY: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`,
      hour: '12', minute: '0', amount: cartNet.toFixed(2), filePath: EVIDENCE_FILE,
    });
    await payment.submitBankTransferEvidence();
    await expect(payment.pendingReviewMessage).toBeVisible();
    await page.goto('/companies/marketplace/order-management/cart', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    const cartRef = ((await page.locator('table tbody tr').first().innerText()).match(/LC-[\w-]+/) ?? [''])[0];
    expect(cartRef).toBeTruthy();

    // admin อนุมัติ → เกิด OR-
    const ctx = await browser.newContext();
    const ap = await ctx.newPage();
    await adminLogin(ap);
    const admin = new AdminOrderManagementPage(ap);
    await admin.gotoCartList(ADMIN);
    await admin.changeCartPaymentStatus(cartRef, 'ชำระเงิน', 'QA prorate check');
    await admin.gotoOrderList(ADMIN);
    expect(await admin.hasRow(orderRef)).toBeTruthy();
    await admin.openDetail(orderRef);
    await ap.screenshot({ path: `${SHOTS}/pr-or-order.png`, fullPage: true });
    const sum = await morSummary(admin);
    await ctx.close();
    writeState({ prorate: { ...readState().prorate, or: { cartRef, orderRef, cart: { คูปอง: cartCoupon, ยอดสุทธิ: cartNet }, order: sum } } });
    expect(sum.คูปอง).toBeCloseTo(PR.baht, 2);
    expect(sum.ยอดสุทธิ).toBeCloseTo(cartNet, 2);
  });
});
