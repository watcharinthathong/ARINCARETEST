import * as path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { test, expect, Page } from '@playwright/test';
import { AdminQuotationPage } from '../../pages/AdminQuotationPage.js';
import { AdminOrderManagementPage } from '../../pages/AdminOrderManagementPage.js';

/**
 * Admin: สร้าง PO ที่มี ของแถม + โปรโมชั่นหลายตัว + คูปอง → สร้าง Order → ตรวจที่ Order Detail (MOR) ว่าได้ครบตาม PO
 * และตรงกับที่คาด (ของแถมรหัส+จำนวน, ชื่อโปร, ราคาหลังลด) + เคสต่ำกว่าเงื่อนไขต้องไม่ได้โปร
 * → ครบเท่านั้นจึงปรับ Payment Status (Cart list) เป็น "ชำระเงินแล้ว"
 * ⚠️ Cart Detail (MLC-) ไม่มีรายการสินค้า — สินค้า/ของแถม/โปรท้ายบิล/คูปอง อยู่ที่ Order Detail (MOR-) ซึ่งเปิดจาก
 *    ตาราง "รายการ" ใน Cart Detail (MOR- ถูกสร้างตั้งแต่กด "สร้าง Order" สถานะ "ส่งใบสั่งซื้อแล้ว") — ยืนยัน 2026-11-17
 * ⚠️ PO ที่ลดเท่ากันจะได้ยอดเท่ากัน → หาแถว Cart ด้วย "PO ID" ใน Cart Detail ไม่ใช่แค่ ARC+ยอด
 * รัน (สร้างใหม่): HEADLESS=false npx playwright test po-order-promo-coupon-paid --project=chromium
 * รัน (ตรวจ+จ่าย PO ที่สร้างไว้แล้ว): PO_NOS=PO2600078,PO2600085@3 (@n = ใช้ expect ของเคสที่ n) HEADLESS=false npx playwright test po-order-promo-coupon-paid ...
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';
const CUSTOMER_ARC_ID = 'ARC1258';
const EVIDENCE_FILE = path.join(__dirname, '../../fixtures/test-image.jpg');
const RESULT_FILE = path.join(__dirname, '../../test-results/po-order-promo-coupon-paid.jsonl');

// ร้านผู้ขาย: ARINCARE SHOP (For Test) — link-stg.arincare.com/companies/VNgInLfgga
// โปรเดิมของร้านส่วนใหญ่ผูกกับสินค้าที่ปิดในแคตตาล็อก ใช้ได้แค่ ATTT → สร้างเพิ่ม 2 โปร (2026-11-17, ถึง 2026-12-30)
// ด้วย docs/po-promo-shop-discovery/create-shop-promotions.ts — สินค้าทุกตัวเลือกจากที่เปิดใช้งาน + สต๊อคเหลือ
const SUPPLIER = 'ARINCARE SHOP (For Test)';
type Line = { code: string; name: string; qty: number; unit: string };
// expect: freebies = {รหัส: จำนวน} ที่ MOR ต้องมี "ตรงทุกตัว" (ไม่ขาดไม่เกิน) | mustHave/mustNotHave = ข้อความที่ต้องมี/ห้ามมี ทั้งใน PO และ MOR
type Expect = { freebies: Record<string, number>; mustHave: string[]; mustNotHave: string[] };
const ORDER_3000_100 = 'QA ลดท้ายบิล 100 บาท เมื่อซื้อครบ 3,000';
const ORDERS: { id: string; lines: Line[]; expect: Expect }[] = [
  {
    // ATTT: combination (เยลลี่ mandatory + TYLENOL) ≥3,000 แถม Vistra 1 | QA-SHOP-PEPPERMINT-5PCT: ครบ 5 ซอง ลด 5% (512→486.40)
    // QA-SHOP-POSTINOR-FREE: ครบ 10 กล่อง แถม LOZENGE 2 | QA-SHOP-ORDER-3000-100 ลด 100 | QA-SHOP-ORDER-5000-FREE แถม CHEWY 1
    // ราคารวม 2,420 + 780 + 2,432 + 550 = 6,182 → หลังลด/คูปองยังเกิน 5,000
    id: 'ครบทุกโปร — 5 โปร (แถม 3 ตัว + ลดสินค้า + ลดท้ายบิล) + คูปอง',
    lines: [
      { code: 'PCO12251', name: 'TYLENOL', qty: 10, unit: 'แผง' },
      { code: 'PCO12293', name: 'เยลลี่นอนหลับ', qty: 20, unit: 'กระปุก' },
      { code: 'PCO00014', name: 'PEPPERMINT FIELD INHALER', qty: 5, unit: 'ซอง' },
      { code: 'PCO12288', name: 'Postinor', qty: 10, unit: 'กล่อง' },
    ],
    expect: { freebies: { PCO12292: 1, PCO12311: 2, PCO12312: 1 }, mustHave: [ORDER_3000_100, '486.40'], mustNotHave: [] },
  },
  {
    // ต่ำกว่าเงื่อนไขทุกตัว 1 หน่วย: Postinor 9 (<10), PEPPERMINT 4 (<5), ราคารวม 495 + 2,048 = 2,543 (<3,000), ไม่มีเยลลี่ (ATTT mandatory)
    // คูปองขั้นต่ำ 500 ยังผ่าน → ต้องได้คูปองอย่างเดียว ไม่มีโปรใดๆ
    id: 'ต่ำกว่าเงื่อนไข — ห้ามได้โปรใดๆ แต่ยังได้คูปอง',
    lines: [
      { code: 'PCO12288', name: 'Postinor', qty: 9, unit: 'กล่อง' },
      { code: 'PCO00014', name: 'PEPPERMINT FIELD INHALER', qty: 4, unit: 'ซอง' },
    ],
    expect: { freebies: {}, mustHave: [], mustNotHave: [ORDER_3000_100, '486.40', 'PCO12292', 'PCO12311', 'PCO12312'] },
  },  {
    // ชุดแถมรายตัว 5 โปร (QA-SHOP-FAVIR/MUCLEAR/GOFEN/FISHOIL/NATC-FREE) — ซื้อพอดีเงื่อนไขทุกตัว
    // ราคารวม 735 + 1,000 + 835.10 + 900 + 1,165 = 4,635.10 → ได้ลดท้ายบิล 100 (≥3,000) แต่ไม่ถึงแถม CHEWY (5,000)
    id: 'แถม 5 โปรพร้อมกัน — ซื้อพอดีเงื่อนไข + ลดท้ายบิล + คูปอง',
    lines: [
      { code: 'PCO12289', name: 'ยาฟาเวียร์', qty: 3, unit: 'BX' },
      { code: 'PCO09862', name: 'MUCLEAR', qty: 4, unit: 'BX' },
      { code: 'PCO02192', name: 'GOFEN', qty: 10, unit: 'แผง' },
      { code: 'PCO01871', name: 'FISH OIL', qty: 6, unit: 'ขวด' },
      { code: 'PCO08412', name: 'NAT-C', qty: 5, unit: 'กระปุก' },
    ],
    expect: {
      freebies: { PCO12310: 1, PCO12313: 1, PCO11672: 1, PCO09893: 1, PCO12315: 2 },
      mustHave: [ORDER_3000_100],
      mustNotHave: ['PCO12312'],
    },
  },  {
    // combination 3 แบบ (QA-SHOP-COMBO-ANY/MAND/STEP) ครบเงื่อนไขพร้อมกัน — ของแถม combo:
    //   ANY  DIANE 3 + Fish Oil 30 ×3 = 2,418 ≥2,000 → CEE-500 1 (ไม่ใช่ขั้นบันได แม้เกิน 2 เท่าก็ยังได้ 1)
    //   MAND NAT-B (บังคับ) 2 + REGENEZ 4 = 3,534 ≥3,000 → PONSTAN 2 + ยาแก้ไอ L.P. 60 มล. 1
    //   STEP สินค้ามีโปรโมชั่นของแถม 1 ×10 + TIFFY DEY 7 = 2,673 → ขั้นบันไดทุก 1,000 → ยาแก้ไอ L.P. 120 มล. 2
    // ราคารวม 8,625 → ลดท้ายบิล 100 + แถม CHEWY (≥5,000)
    id: 'combo 3 แบบครบเงื่อนไข — ไม่บังคับ / บังคับซื้อ+แถมหลายตัว / ขั้นบันได',
    lines: [
      { code: 'PCO01387', name: 'DIANE', qty: 3, unit: 'กล่อง' },
      { code: 'PCO08415', name: 'Fish Oil', qty: 3, unit: 'กระปุก' },
      { code: 'PCO03292', name: 'NAT-B', qty: 2, unit: 'CAP' },
      { code: 'PCO09883', name: 'REGENEZ', qty: 4, unit: 'BX' },
      { code: 'PCO12338', name: 'สินค้ามีโปรโมชั่นของแถม 1', qty: 10, unit: 'BT' },
      { code: 'PCO04987', name: 'TIFFY DEY', qty: 7, unit: 'แผง' },
    ],
    expect: {
      freebies: { PCO12252: 1, PCO00182: 2, PCO00012: 1, PCO00013: 2, PCO12312: 1 },
      mustHave: [ORDER_3000_100],
      mustNotHave: [],
    },
  },
  {
    // combination 3 แบบไม่ผ่านเงื่อนไข: ANY 1,612 (<2,000) | MAND ไม่มี NAT-B (บังคับ) แม้ REGENEZ 3,600 เกินยอด | STEP 978 (<1,000)
    // ราคารวม 6,190 → ยังได้ลดท้ายบิล 100 + แถม CHEWY ตามปกติ แต่ห้ามมีของแถม combo
    id: 'combo 3 แบบไม่ผ่านเงื่อนไข — ยอดไม่ถึง / ขาดสินค้าบังคับซื้อ',
    lines: [
      { code: 'PCO01387', name: 'DIANE', qty: 2, unit: 'กล่อง' },
      { code: 'PCO08415', name: 'Fish Oil', qty: 2, unit: 'กระปุก' },
      { code: 'PCO09883', name: 'REGENEZ', qty: 6, unit: 'BX' },
      { code: 'PCO12338', name: 'สินค้ามีโปรโมชั่นของแถม 1', qty: 5, unit: 'BT' },
      { code: 'PCO04987', name: 'TIFFY DEY', qty: 2, unit: 'แผง' },
    ],
    expect: { freebies: { PCO12312: 1 }, mustHave: [ORDER_3000_100], mustNotHave: ['PCO12252', 'PCO00182', 'PCO00012', 'PCO00013'] },
  },
];

async function createPO(page: Page, lines: Line[]): Promise<string> {
  const po = new AdminQuotationPage(page);
  await po.gotoCreatePO(ADMIN_BASE_URL);
  await po.selectSaleZone();
  await po.searchCustomer(CUSTOMER_ARC_ID);
  await po.searchSupplier(SUPPLIER);
  for (const l of lines) await po.addProduct(l.code, l.name, l.qty, l.unit);
  await po.save();
  await expect(po.saveSuccessMessage).toBeVisible();

  // คูปอง: ใช้การ์ดใบแรกที่มีสิทธิ์ใน modal
  await po.enterCouponCodeLink.click();
  await page.waitForTimeout(800);
  await po.couponModal.locator('div.card button').filter({ hasText: 'ใช้โค้ด' }).first().click();
  await page.waitForTimeout(2500);

  await po.selectBankAccount('TRAN_SCB');
  await po.uploadTransferEvidence(EVIDENCE_FILE);
  await po.createOrder();
  await expect(po.createOrderSuccessMessage).toBeVisible();
  // ⚠️ header "PO No :" ยังเป็น "-" อยู่ช่วงสั้นๆ หลัง toast — อ่านทันทีจะได้ "-" แล้วไปเปิด PO ร่างใบอื่นใน list (เจอจริง 2026-11-17)
  await expect.poll(() => po.headerValue('PO No'), { timeout: 15000 }).toMatch(/^PO\d+/);
  return po.headerValue('PO No');
}

async function verifyAndPay(page: Page, poNo: string, label: string, outDir: string, exp?: Expect) {
  const po = new AdminQuotationPage(page);
  const admin = new AdminOrderManagementPage(page);

  fs.mkdirSync(outDir, { recursive: true });
  // ---- PO: อ่านค่าที่ควรได้ ----
  await po.gotoPOList(ADMIN_BASE_URL);
  await page.locator('tr').filter({ hasText: poNo }).locator('a').last().click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  const poBody = await page.locator('body').innerText();
  const poCodes = [...new Set(poBody.match(/PCO\d{5}/g) ?? [])];
  // ⚠️ ส่วนลดโปรระดับสินค้า (เช่น ลด 5%) หักในราคาต่อหน่วยของแถวเลย → สะท้อนใน "ราคารวม" ไม่ใช่ "ส่วนลดโปรโมชั่น"
  const poSummary = {
    ราคารวม: await po.summaryValue('ราคารวม'),
    ส่วนลดโปรโมชั่น: await po.summaryValue('ส่วนลดโปรโมชั่น'),
    คูปอง: await po.summaryValue('โค้ดคูปองส่วนลด'),
    ยอดสุทธิ: await po.summaryValue('ยอดสุทธิ'),
  };
  expect(poSummary.คูปอง, 'PO ต้องได้คูปอง').toBeGreaterThan(0);
  const totalDisplay = poSummary.ยอดสุทธิ.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // ---- Cart: หาแถวที่ PO ID ตรง ----
  await admin.gotoCartList(ADMIN_BASE_URL);
  const rows = page.locator('table tbody tr').filter({ hasText: CUSTOMER_ARC_ID }).filter({ hasText: totalDisplay });
  const candidates: string[] = [];
  for (let i = 0; i < (await rows.count()); i++) candidates.push(await admin.rowRefNo(rows.nth(i)));
  let cartRefNo = '';
  for (const ref of candidates) {
    await admin.gotoCartList(ADMIN_BASE_URL);
    await admin.openDetail(ref);
    if (new RegExp(`PO ID :\\s*${poNo}\\b`).test(await page.locator('body').innerText())) { cartRefNo = ref; break; }
  }
  expect(cartRefNo, `หา Cart ของ ${poNo} ไม่เจอ`).toMatch(/^MLC-/);

  // ---- MOR Order Detail: ตรวจของแถม/โปร/คูปอง ----
  const morNo = (await page.locator('table tbody tr').filter({ hasText: /MOR-/ }).first().innerText()).split('\t')[0].trim();
  expect(morNo).toMatch(/^MOR-/);
  await admin.openDetail(morNo);
  const morBody = await page.locator('body').innerText();
  await page.screenshot({ path: path.join(outDir, `${morNo}.png`), fullPage: true });
  fs.writeFileSync(path.join(outDir, `${morNo}.txt`), morBody);
  const mor = {
    ราคารวม: await admin.summaryValueNumber('ราคารวม'),
    ส่วนลดโปรโมชั่น: await admin.summaryValueNumber('ส่วนลดโปรโมชั่น'),
    คูปอง: await admin.summaryValueNumber('คูปองส่วนลด'),
    ยอดสุทธิ: await admin.summaryValueNumber('ยอดสุทธิ'),
  };
  // แถวของแถม: "PCO12311 \t PROPOLIZ LOZENGE 8'S \t 2 \t กล่อง \t สินค้าแถม" → { PCO12311: 2 }
  const freebies: Record<string, number> = {};
  for (const l of morBody.split('\n').filter((x) => x.includes('สินค้าแถม'))) {
    const [code, , qty] = l.split('\t').map((x) => x.trim()).filter(Boolean);
    freebies[code] = (freebies[code] ?? 0) + Number(qty);
  }
  const textCheck = (texts: string[], present: boolean) =>
    Object.fromEntries(texts.map((t) => [t, poBody.includes(t) === present && morBody.includes(t) === present]));
  const checks = {
    poCodesOnMor: Object.fromEntries(poCodes.map((c) => [c, morBody.includes(c)])),
    freebies: !exp || JSON.stringify(Object.entries(freebies).sort()) === JSON.stringify(Object.entries(exp.freebies).sort()),
    mustHave: textCheck(exp?.mustHave ?? [], true),
    mustNotHave: textCheck(exp?.mustNotHave ?? [], false),
    subtotal: Math.abs(mor.ราคารวม - poSummary.ราคารวม) <= 0.01,
    promo: Math.abs(Math.abs(mor.ส่วนลดโปรโมชั่น) - poSummary.ส่วนลดโปรโมชั่น) <= 0.01,
    coupon: Math.abs(Math.abs(mor.คูปอง) - poSummary.คูปอง) <= 0.01,
    net: Math.abs(mor.ยอดสุทธิ - poSummary.ยอดสุทธิ) <= 0.01,
  };
  const allOk = [...Object.values(checks.poCodesOnMor), ...Object.values(checks.mustHave), ...Object.values(checks.mustNotHave), checks.freebies, checks.subtotal, checks.promo, checks.coupon, checks.net].every(Boolean);
  const result: Record<string, unknown> = { label, poNo, cartRefNo, morNo, freebies, expectedFreebies: exp?.freebies, poSummary, mor, checks, allOk, paid: false };

  if (allOk) {
    // ---- ครบ → ปรับ Payment Status เป็น ชำระเงินแล้ว ----
    await admin.gotoCartList(ADMIN_BASE_URL);
    if (!(await admin.getRowText(cartRefNo)).includes('ชำระเงินเเล้ว')) await admin.changeCartPaymentStatus(cartRefNo, 'ชำระเงิน', 'automated E2E - ตรวจของแถม/โปร/คูปองครบแล้ว');
    await admin.gotoOrderList(ADMIN_BASE_URL);
    result.paid = (await admin.getRowText(morNo)).includes('ชำระเงิน');
  }
  fs.appendFileSync(RESULT_FILE, JSON.stringify(result) + '\n');
  expect(allOk, `ของแถม/โปร/คูปองไม่ครบ: ${JSON.stringify(checks)}`).toBe(true);
  expect(result.paid, 'Payment Status ต้องเป็น ชำระเงินแล้ว').toBe(true);
}

const reusePoNos = process.env.PO_NOS?.split(',').filter(Boolean);
const cases: { id: string; poNo: string; lines: Line[]; expect?: Expect }[] =
  reusePoNos?.map((x) => {
    const [poNo, idx] = x.split('@'); // "PO2600085@3" = ตรวจ PO เดิมด้วย expect ของ ORDERS[2]
    const o = idx ? ORDERS[Number(idx) - 1] : undefined;
    return { id: o ? `${poNo} — ${o.id}` : poNo, poNo, lines: [], expect: o?.expect };
  }) ?? ORDERS.map((o) => ({ ...o, poNo: '' }));

test.describe('Admin: PO (แถม+โปร+คูปอง) → MOR Detail ตรวจครบ → ชำระเงินแล้ว', () => {
  for (const c of cases) {
    test(c.id, async ({ page }, testInfo) => {
      test.setTimeout(300_000);
      await new AdminQuotationPage(page).login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
      const poNo = c.poNo || (await createPO(page, c.lines));
      await verifyAndPay(page, poNo, c.id, testInfo.outputDir, c.expect);
    });
  }
});
