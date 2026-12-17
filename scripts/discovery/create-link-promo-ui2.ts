import { chromium, Page } from '@playwright/test';
import 'dotenv/config';
import fs from 'fs';
// สร้างโปร order discount (QA-XD-XO) ผ่าน UI + สำรวจฟอร์มแถมสินค้ารายตัว (ไม่ save) + ดัก request ทั้งหมด
const OUT = 'docs/po-crossday-setup';
const mode = process.argv[2]; // 'order' | 'free'
(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const reqs: any[] = [];
  page.on('request', (r) => { if (/arinlink|catalog|product/i.test(r.url()) && !/\.(js|css|png|svg)/.test(r.url())) reqs.push({ m: r.method(), url: r.url(), body: r.postData() }); });
  page.on('response', async (r) => { if (/catalog|search|promotions$/i.test(r.url()) && r.request().resourceType() !== 'document') reqs.push({ resp: r.status(), url: r.url(), body: (await r.text().catch(() => '')).slice(0, 3000) }); });
  await page.goto('https://link-stg.arincare.com/login', { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  await page.goto('https://link-stg.arincare.com/companies/FcHqAvszFm/product/promotion/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const typeLabel = mode === 'order' ? 'Discount ส่วนลดทั้งออเดอร์' : 'แถมสินค้าสำหรับการสั่งซื้อสินค้ารายตัว';
  await page.locator('tr').filter({ hasText: typeLabel }).first().click();
  await page.getByText('ถัดไป').first().click();
  await page.waitForTimeout(2500);
  const field = (label: string) => page.locator('.v-input').filter({ has: page.locator('label', { hasText: label }) }).locator('input').first();
  const code = mode === 'order' ? 'QA-XD-XO' : 'QA-XD-FOLD';
  await field('ชื่อโปรโมชั่น').fill(mode === 'order' ? 'QA-XD-XO ลดท้ายบิล 30 บาท (หมดอายุ 18/11)' : 'QA-XD-FOLD แถม ACCUPRIL 5MG (หมดอายุ 18/11)');
  await field('โค้ดโปรโมชั่น').fill(code);
  for (const label of ['วันที่เริ่มต้น', 'ถึงวันที่']) {
    await field(label).click({ force: true });
    await page.waitForTimeout(800);
    await page.locator('.v-menu__content:visible .v-date-picker-table button').filter({ hasText: /^\s*18\s*$/ }).first().click();
    await page.waitForTimeout(600);
  }
  await page.locator('.v-input--checkbox').filter({ hasText: 'เปิดใช้งานโปรโมชั่น' }).locator('input').first().click({ force: true });
  try {
  if (mode === 'order') {
    await field('ยอดสั่งซื้อขั้นต่ำที่ใช้โปรโมชั่น').fill('1');
    await page.locator('.v-select').filter({ has: page.locator('label', { hasText: 'ประเภทส่วนลด' }) }).locator('.v-select__slot').first().click();
    await page.waitForTimeout(800);
    await page.locator('.v-menu__content:visible .v-list__tile').filter({ hasText: 'บาท' }).first().click();
    await field('มูลค่าส่วนลด').fill('30');
    await field('ของแถมหรือส่วนลดสูงสุด').fill('30');
    await page.locator('button').filter({ hasText: 'บันทึก' }).last().click();
    await page.waitForTimeout(1200);
    await page.locator('.v-dialog--active button').filter({ hasText: 'ตกลง' }).first().click();
    await page.waitForTimeout(4000);
  } else {
    const search = page.locator('input[placeholder="ค้นหาสินค้าในแคตตาล็อก"]').first();
    await search.click(); await search.fill('ACCU-CHEK PERFORMA 25');
    await page.waitForTimeout(2500);
    await page.locator('.v-menu__content:visible .v-list__tile').filter({ hasText: 'PERFORMA 25' }).first().click();
    await page.waitForTimeout(1000);
    await page.locator('button.primary').filter({ hasText: 'เพิ่ม' }).last().click();
    await page.waitForTimeout(1500);
    const unitSel = async (nth: number, opt: string) => {
      // ⚠️ select หน่วยของสินค้าที่ซื้อ/ของแถมใช้ data-vv-name ต่างกัน — ของแถมหาจาก placeholder ตัวสุดท้ายที่ยังว่าง
      const sel = nth === 0 ? page.locator('.v-select').filter({ has: page.locator('input[data-vv-name="unit"]') }).first()
        : page.locator('.v-select:has(input[placeholder="หน่วย"]), .v-select:has(label:has-text("หน่วย"))').last();
      await sel.locator('.v-select__slot').click();
      await page.waitForTimeout(800);
      await page.locator('.v-menu__content:visible').last().locator('.v-list__tile').filter({ hasText: opt }).first().click();
      await page.waitForTimeout(500);
    };
    await page.locator('input[placeholder="จำนวนที่ซื้อ"]').fill('1');
    await unitSel(0, 'BX');
    const gift = page.locator('input[placeholder="ค้นหาสินค้าในแคตตาล็อก"]').nth(1);
    await gift.click(); await gift.fill('ACCUPRIL 5MG');
    await page.waitForTimeout(2500);
    await page.locator('.v-menu__content:visible').last().locator('.v-list__tile').filter({ hasText: 'ACCUPRIL 5MG' }).first().click();
    await page.waitForTimeout(1000);
    await page.locator('input[placeholder="จำนวนที่แถม"], .v-input:has(label:has-text("จำนวนที่แถม")) input').first().fill('1');
    await unitSel(1, 'แผง');
    await page.screenshot({ path: `${OUT}/ui-free-before-save.png`, fullPage: true });
    await page.locator('button').filter({ hasText: 'บันทึก' }).last().click();
    await page.waitForTimeout(1200);
    await page.locator('.v-dialog--active button').filter({ hasText: 'ตกลง' }).first().click();
    await page.waitForTimeout(4000);
  }
  } finally {
  await page.screenshot({ path: `${OUT}/ui-${mode}-final.png`, fullPage: true });
  fs.writeFileSync(`${OUT}/ui-${mode}-reqs.json`, JSON.stringify(reqs, null, 1));
  await browser.close();
  }
})();
