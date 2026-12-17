import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import { AdminCouponPage } from '../../pages/AdminCouponPage.js';
import { AdminQuotationPage } from '../../pages/AdminQuotationPage.js';

/**
 * เตรียมข้อมูล "วันแรก" สำหรับ checklist ใบเสนอราคาข้ามวัน ข้อ 3–6 (รันเฉพาะเมื่อ XD_SETUP=1)
 * โปร QA-XD-* ฝั่ง link-stg สร้างแยกไว้แล้ว (scripts/setup/create-crossday-promos.ts) — ดูแผนใน docs/po-crossday-setup/README.md
 * ผลลัพธ์ (uuid PO, coupon id) เขียนไว้ที่ docs/po-crossday-setup/day1.json ให้ spec วันถัดไปอ่าน
 */

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const DAY1 = process.env.XD_DAY1 ?? '2026-11-18';
const DAY2 = process.env.XD_DAY2 ?? '2026-11-19';
const OUT = 'docs/po-crossday-setup/day1.json';

const readState = () => (fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {});
const writeState = (patch: object) => fs.writeFileSync(OUT, JSON.stringify({ ...readState(), ...patch }, null, 2));

test.skip(!process.env.XD_SETUP, 'setup ข้อมูลข้ามวัน — รันด้วย XD_SETUP=1 เท่านั้น');
test.describe.configure({ mode: 'serial' });

async function createCoupon(page: Page, code: string, name: string, from: string, to: string, discountBaht: number) {
  const coupon = new AdminCouponPage(page);
  let id: number | null = null;
  page.on('response', (res) => {
    const m = res.request().url().match(/\/v3\/admin\/coupons\/(\d+)/);
    if (m && res.request().method() !== 'GET') id = Number(m[1]);
  });
  await coupon.gotoCreate(ADMIN_BASE_URL);
  await coupon.fillStep1({ name, code, validFrom: from, expireAt: to });
  await coupon.clickNext(); // step2 สินค้าที่ร่วมรายการ (default ทั้งหมด)
  await coupon.clickNext(); // step3 เงื่อนไข
  await coupon.setDefaultMinAmount(1);
  await coupon.clickNext(); // step4 ผลลัพธ์คูปอง
  await page.locator('input[type="radio"][name="couponType"]').first().check({ force: true });
  await coupon.setOrderDiscount(discountBaht, 'บาท');
  await coupon.clickNext(); // step5 รูป
  await coupon.clickNext(); // step6 สรุป
  await page.screenshot({ path: `docs/po-crossday-setup/coupon-${code}-summary.png`, fullPage: true });
  await coupon.clickComplete();
  await page.waitForTimeout(1500);
  expect(id, `สร้างคูปอง ${code} ไม่สำเร็จ`).not.toBeNull();
  return id;
}

test('SETUP-1 — คูปอง QA-XD-CPA (มีผลเฉพาะวันแรก) + QA-XD-CPB (เริ่มวันถัดไป)', async ({ page }) => {
  test.setTimeout(240_000);
  await new AdminCouponPage(page).login(ADMIN_BASE_URL, process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
  const which = (process.env.XD_COUPONS ?? 'CPA,CPB').split(','); // สร้างซ้ำบางตัวได้ เช่น XD_COUPONS=CPB
  if (which.includes('CPA'))
    writeState({ couponA: { code: 'QA-XD-CPA', id: await createCoupon(page, 'QA-XD-CPA', `QA-XD-CPA ลด 40 บาท (หมดอายุ ${DAY1})`, DAY1, DAY1, 40) } });
  if (which.includes('CPB'))
    writeState({ couponB: { code: 'QA-XD-CPB', id: await createCoupon(page, 'QA-XD-CPB', `QA-XD-CPB ลด 60 บาท (เริ่ม ${DAY2})`, DAY2, '2026-11-30', 60) } });
});

test('SETUP-2 — สร้างใบเสนอราคาวันแรก: สินค้า A (PERFORMA ×3) + ใส่คูปอง A', async ({ page }) => {
  test.setTimeout(240_000);
  const po = new AdminQuotationPage(page);
  await po.login(ADMIN_BASE_URL, process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
  await po.gotoCreatePO(ADMIN_BASE_URL);
  await po.selectSaleZone();
  await po.searchCustomer('ARC1258');
  await po.searchSupplier('บริษัททดสอบการซื้อสินค้า B');
  await po.addProduct('PCO00102', 'ACCU-CHEK PERFORMA', 3, 'BX');
  await po.save();
  await expect(po.saveSuccessMessage).toBeVisible();
  const uuid = page.url().split('/').pop()!;
  writeState({ poUuid: uuid, created: DAY1 });

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await po.searchAndApplyCoupon('QA-XD-CPA');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const body = await page.locator('body').innerText();
  const priceA = (await page.locator('table tbody tr').filter({ has: page.locator('#detail_product_name_0') }).locator('.price-cell').innerText()).replace(/\s+/g, ' ').trim();
  const state = {
    priceA_day1: priceA,
    summary_day1: {
      ราคารวม: await po.summaryValue('ราคารวม'),
      ส่วนลดโปรโมชั่น: await po.summaryValue('ส่วนลดโปรโมชั่น'),
      คูปอง: await po.summaryValue('โค้ดคูปองส่วนลด'),
      ยอดสุทธิ: await po.summaryValue('ยอดสุทธิ'),
    },
    promos_day1: ['QA-XD-XA', 'QA-XD-XO', 'QA-XD-FOLD', 'QA-XD-YA', 'QA-XD-YO', 'QA-XD-FNEW'].filter((c) => body.includes(c)),
    gifts_day1: ['ACCUPRIL 5MG', 'CO-APROVEL'].filter((g) => body.includes(g)),
  };
  writeState(state);
  await page.screenshot({ path: 'docs/po-crossday-setup/day1-po.png', fullPage: true });

  // วันแรกต้องได้โปรของวันแรกครบ และยังไม่ได้ของวันถัดไป
  expect(state.promos_day1).toEqual(expect.arrayContaining(['QA-XD-XA', 'QA-XD-XO', 'QA-XD-FOLD']));
  expect(state.promos_day1).not.toContain('QA-XD-YA');
  expect(state.promos_day1).not.toContain('QA-XD-YO');
  expect(state.gifts_day1).toContain('ACCUPRIL 5MG');
  expect(state.summary_day1.คูปอง).toBeGreaterThan(0);
});
