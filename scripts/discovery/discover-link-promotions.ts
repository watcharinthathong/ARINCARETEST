import { chromium } from '@playwright/test';
import 'dotenv/config';
import fs from 'fs';

// ดึงโปรโมชั่นที่ active ทั้งหมดของ supplier (link-stg) + detail ของแต่ละโปร → docs/po-promo-discovery/
// COMPANY=VNgInLfgga (ARINCARE SHOP (For Test)) | ค่าเริ่มต้น FcHqAvszFm (บริษัททดสอบการซื้อสินค้า B)
const COMPANY = process.env.COMPANY ?? 'FcHqAvszFm';
const API = `https://api2-stg.arincare.com/api/arinlink/companies/${COMPANY}/promotions`;
const OUT = COMPANY === 'FcHqAvszFm' ? 'docs/po-promo-discovery/active-promotions.json' : `docs/po-promo-discovery/active-promotions-${COMPANY}.json`;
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
  await page.goto(`https://link-stg.arincare.com/companies/${COMPANY}/product/promotion/list`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const req = page.context().request;
  const list = await (await req.get(`${API}?status=&page=1&limit=200`, { headers })).json();
  const active = list.data.filter((p: any) => p.active && p.status.slug === 'IN_PROGRESS');
  console.log('total', list.data.length, 'active', active.length);
  for (const p of list.data) console.log(p.id, p.promotion_code, p.slug, p.status.slug, p.active, p.from_date, p.expire_date, p.name);
  const details = [];
  for (const p of active) {
    const r = await req.get(`${API}/${p.id}`, { headers });
    details.push({ list: p, status: r.status(), detail: r.ok() ? await r.json() : await r.text() });
  }
  fs.writeFileSync(OUT, JSON.stringify(details, null, 1));
  await browser.close();
})();
