/**
 * สำรวจหน้า Admin › OCR GR Dashboard (read-only): testid, ข้อความ, API ที่เรียก, screenshot
 * รัน: npx tsx scripts/discovery/discover-ocr-gr-dashboard.ts
 */
import 'dotenv/config';
import { chromium } from '@playwright/test';
import * as fs from 'fs';
import { adminLogin } from '../../pages/adminLogin.js';
import { DESKTOP_UA } from '../../pages/OcrGrPage.js';

const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const OUT = 'screenshots/ocr-gr-discovery';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
await page.addInitScript('window.__name = (f) => f');
const apis: string[] = [];
page.on('response', async r => {
  if (!['xhr', 'fetch'].includes(r.request().resourceType())) return;
  let body = '';
  try { body = (await r.text()).slice(0, r.url().includes("ocr-gr") ? 20000 : 1500); } catch {}
  apis.push(`${r.request().method()} ${r.status()} ${r.url()}\n${body}\n`);
});

await adminLogin(page, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
for (const tab of (process.env.TABS ?? 'ocr-gr-dashboard').split(',')) {
  await page.goto(`${ADMIN}/ocr-gr?tab=${tab}`, { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/admin-${tab}.png`, fullPage: true });
  const info = await page.evaluate(() => ({
    url: location.href,
    testids: [...document.querySelectorAll('[data-testid]')].map(e => `${e.getAttribute('data-testid')} <${e.tagName.toLowerCase()}> ${(e as HTMLElement).innerText?.replace(/\s+/g, ' ').slice(0, 80)}`),
    tabs: [...document.querySelectorAll('a[href*="tab="], [role=tab], .nav-link')].map(e => `${(e as HTMLElement).innerText.trim()} → ${e.getAttribute('href')}`),
    inputs: [...document.querySelectorAll('input,select,button')].map(e => `${e.tagName} ${e.getAttribute('type') ?? ''} name=${e.getAttribute('name')} id=${e.id} tid=${e.getAttribute('data-testid')} "${(e as HTMLElement).innerText?.trim().slice(0, 40) || (e as HTMLInputElement).value?.slice(0, 40)}"`),
    text: (document.querySelector('main, .content-wrapper, #app') as HTMLElement ?? document.body).innerText.slice(0, 6000),
  }));
  fs.writeFileSync(`${OUT}/admin-${tab}.json`, JSON.stringify(info, null, 2));
  console.log(`== ${tab}: ${info.url} testids=${info.testids.length}`);
}
fs.writeFileSync(`${OUT}/admin-dashboard-api.txt`, apis.join('\n'));
await browser.close();
