/**
 * OCR GR (นำเข้าเอกสารใบรับสินค้า) Selector Discovery
 * รันด้วย: npx tsx scripts/discovery/discover-ocr-gr-selectors.ts
 *
 * Login app-stg → เลือกบริษัท → /companies/goods-receipts/ocr → dump DOM หน้า list
 * แล้วเปิด modal "อัปโหลดใบรับสินค้า" (ไม่กดยืนยัน → ไม่เสียเครดิต) dump DOM ของ modal
 * ผลลัพธ์: screenshots/ocr-gr-discovery/*.png + dom-*.txt
 */
import { chromium, Page } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { LoginPage } from '../../pages/LoginPage.js';

dotenv.config();

const USERNAME = process.env.TEST_USERNAME ?? 'watcharin.arincare@gmail.com';
const PASSWORD = process.env.TEST_PASSWORD ?? '';
const STORE_NAME = process.env.STORE_NAME ?? 'Watcharin TestTest';
const SS_DIR = path.join(process.cwd(), 'screenshots', 'ocr-gr-discovery');
fs.mkdirSync(SS_DIR, { recursive: true });

async function dump(page: Page, name: string) {
  await page.screenshot({ path: path.join(SS_DIR, `${name}.png`), fullPage: true });
  const out = await page.evaluate(() => {
    const vis = (e: Element) => !!(e as HTMLElement).offsetParent || (e as HTMLElement).getClientRects().length > 0;
    const attrs = (e: Element) =>
      ['id', 'name', 'type', 'placeholder', 'class', 'role', 'data-testid', 'aria-label', 'href', 'accept', 'disabled']
        .map(a => (e.getAttribute(a) != null ? `${a}="${(e.getAttribute(a) || '').slice(0, 80)}"` : ''))
        .filter(Boolean).join(' ');
    const rows: string[] = [];
    document.querySelectorAll('input, select, textarea, button, a, [role=dialog], .modal, table th, [class*=badge], [class*=status], [class*=credit]')
      .forEach(e => {
        if (!vis(e) && e.tagName !== 'INPUT') return;
        rows.push(`[${e.tagName.toLowerCase()}${vis(e) ? '' : ' hidden'}] "${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70)}" ${attrs(e)}`);
      });
    return rows.join('\n') + '\n\n--- TEXT ---\n' + document.body.innerText.slice(0, 6000);
  });
  fs.writeFileSync(path.join(SS_DIR, `dom-${name}.txt`), `URL: ${page.url()}\n${out}`);
}

(async () => {
  const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
  const page = await browser.newPage({
    baseURL: process.env.BASE_URL ?? 'https://app-stg.arincare.com',
    locale: 'th-TH', timezoneId: 'Asia/Bangkok', viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  await page.addInitScript('window.__name = (f) => f'); // tsx ใส่ __name ใน fn ที่ส่งเข้า evaluate
  const apiLog: string[] = [];
  page.on('response', r => { if (/api|ocr|goods/i.test(r.url()) && r.request().resourceType() !== 'image') apiLog.push(`${r.request().method()} ${r.status()} ${r.url()}`); });

  const login = new LoginPage(page);
  await login.goto();
  await login.login(USERNAME, PASSWORD);
  await login.selectCompany(STORE_NAME);
  await page.goto('/companies/goods-receipts/ocr', { waitUntil: 'networkidle' }).catch(() => {});
  await dump(page, '01-list');

  const importBtn = page.getByRole('button', { name: /อัปโหลดใบรับสินค้า/ }).first();
  if (await importBtn.isVisible().catch(() => false)) {
    await importBtn.click();
    await page.waitForTimeout(1500);
    await dump(page, '02-upload-modal');
  } else {
    console.log('ไม่พบปุ่ม อัปโหลดใบรับสินค้า');
  }
  fs.writeFileSync(path.join(SS_DIR, 'api-log.txt'), apiLog.join('\n'));
  console.log('done →', SS_DIR);
  await browser.close();
})();
