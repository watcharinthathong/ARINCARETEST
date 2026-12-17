import { chromium } from '@playwright/test';
import 'dotenv/config';

// ปรับราคาสินค้าในแคตตาล็อก link-stg (supplier B) — ใช้ปรับราคาสินค้า A วันที่ 2 ของ checklist ข้ามวัน และคืนราคาหลังเทส
// ใช้: npx tsx scripts/setup/set-link-price.ts <catalogId> <ราคาเดิม> <ราคาใหม่>   เช่น 2574 445 495 / คืนค่า 2574 495 445
// หน้าแก้ไข /companies/FcHqAvszFm/product/{catalogId} — ช่องราคาคือ input[type=number] ตัวแรก (สำรวจ 2026-11-18)
const [catalogId, from, to] = process.argv.slice(2);
if (!catalogId || !from || !to) throw new Error('usage: set-link-price.ts <catalogId> <from> <to>');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.goto('https://link-stg.arincare.com/login', { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  await page.goto(`https://link-stg.arincare.com/companies/FcHqAvszFm/product/${catalogId}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const price = page.locator('input[type="number"]').first();
  const current = await price.inputValue();
  if (Number(current) !== Number(from)) throw new Error(`ราคาปัจจุบัน ${current} ไม่ใช่ ${from} — ไม่แก้`);
  await price.fill(to);
  await page.locator('button').filter({ hasText: 'บันทึก' }).last().click();
  await page.waitForTimeout(1200);
  const ok = page.locator('.v-dialog--active button').filter({ hasText: 'ตกลง' });
  if (await ok.count()) await ok.first().click();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `docs/po-crossday-setup/price-${catalogId}-${to}.png`, fullPage: true });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const after = await page.locator('input[type="number"]').first().inputValue();
  console.log(`catalog ${catalogId}: ${current} → ${after}`);
  if (Number(after) !== Number(to)) process.exitCode = 1;
  await browser.close();
})();
