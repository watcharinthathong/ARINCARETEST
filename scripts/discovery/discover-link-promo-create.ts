import { chromium } from '@playwright/test';
import 'dotenv/config';
import fs from 'fs';
// สำรวจฟอร์ม "สร้างโปรโมชั่น" ของ link-stg (supplier B FcHqAvszFm) → docs/po-crossday-setup/
const OUT = 'docs/po-crossday-setup';
(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.goto('https://link-stg.arincare.com/login', { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  await page.goto('https://link-stg.arincare.com/companies/FcHqAvszFm/product/promotion/list', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const types: Record<string, string> = {
    'product-discount': 'Discount ส่วนลดสินค้ารายตัว',
    'product-free': 'แถมสินค้าสำหรับการสั่งซื้อสินค้ารายตัว',
    'order-discount': 'Discount ส่วนลดทั้งออเดอร์',
  };
  for (const [tag, label] of Object.entries(types)) {
    await page.goto('https://link-stg.arincare.com/companies/FcHqAvszFm/product/promotion/create', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await page.locator('tr').filter({ hasText: label }).first().click();
    await page.waitForTimeout(500);
    await page.getByText('ถัดไป').first().click();
    await page.waitForTimeout(3000);
    fs.writeFileSync(`${OUT}/step2-${tag}.txt`, await page.locator('body').innerText());
    fs.writeFileSync(`${OUT}/step2-${tag}.html`, await page.content());
    const fields = await page.locator('input, select, textarea, button').evaluateAll((els) => els.filter((e: any) => e.offsetParent).map((e: any) => {
      const lab = e.closest('.form-group, .md-field, .row, div')?.querySelector('label')?.innerText ?? '';
      return `${e.tagName} type=${e.type} name=${e.name} id=${e.id} ph=${e.placeholder ?? ''} cls=${e.className.slice(0, 60)} label=${lab.slice(0, 40)} text=${(e.innerText ?? '').slice(0, 30)}`;
    }));
    fs.writeFileSync(`${OUT}/step2-${tag}-fields.txt`, fields.join('\n'));
    await page.screenshot({ path: `${OUT}/step2-${tag}.png`, fullPage: true });
  }
  await browser.close();
})();
