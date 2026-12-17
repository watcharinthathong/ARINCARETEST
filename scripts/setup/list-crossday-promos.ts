import { chromium } from '@playwright/test';
import 'dotenv/config';
// แสดงโปร QA-XD-* ของ supplier B (วันที่/สถานะ) — ใช้ header จาก session browser จริง (เรียก api2 ด้วย token อย่างเดียวแล้วค้าง)
const API = 'https://api2-stg.arincare.com/api/arinlink/companies/FcHqAvszFm/promotions';
(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  let headers: Record<string, string> = {};
  page.on('request', (r) => { if (r.url().startsWith(API)) headers = r.headers(); });
  await page.goto('https://link-stg.arincare.com/login', { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  await page.goto('https://link-stg.arincare.com/companies/FcHqAvszFm/product/promotion/list', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const list = await (await page.context().request.get(`${API}?status=&page=1&limit=200`, { headers })).json();
  for (const p of list.data.filter((p: any) => p.promotion_code.startsWith('QA-XD-')))
    console.log(p.id, p.promotion_code.padEnd(11), p.from_date, '→', p.expire_date, p.status.slug.padEnd(12), p.active ? 'active' : 'INACTIVE', '|', p.name);
  await browser.close();
})();
