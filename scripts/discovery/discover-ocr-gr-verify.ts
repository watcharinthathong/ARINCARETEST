/**
 * OCR GR — อัปโหลดเอกสาร golden DKSH 1 ใบ (⚠️ เสีย 1 เครดิต) รอ OCR แล้ว dump DOM หน้าตรวจสอบ (ไม่กดสร้าง GR)
 * รันด้วย: npx tsx scripts/discovery/discover-ocr-gr-verify.ts
 * DOC_ID=<id> → ข้ามการอัปโหลด เปิดเอกสารเดิม
 */
import { chromium, Page } from '@playwright/test';
import { ocrImage } from '../../pages/ocrTestFiles.js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { LoginPage } from '../../pages/LoginPage.js';

dotenv.config();
const SS_DIR = path.join(process.cwd(), 'screenshots', 'ocr-gr-discovery');

async function dump(page: Page, name: string) {
  await page.screenshot({ path: path.join(SS_DIR, `${name}.png`), fullPage: true });
  const out = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid], table th, button, select, input, textarea')]
      .filter(e => (e as HTMLElement).offsetParent || e.tagName === 'INPUT')
      .map(e => `${e.tagName} tid=${e.getAttribute('data-testid')} name=${e.getAttribute('name')} cls=${(e.getAttribute('class') || '').slice(0, 50)} val=${(e as HTMLInputElement).value?.slice?.(0, 40) ?? ''} "${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70)}"`)
      .join('\n') + '\n\n--- TEXT ---\n' + document.body.innerText.slice(0, 8000));
  fs.writeFileSync(path.join(SS_DIR, `dom-${name}.txt`), `URL: ${page.url()}\n${out}`);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    baseURL: process.env.BASE_URL ?? 'https://app-stg.arincare.com', locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  await page.addInitScript('window.__name = (f) => f');
  const api: string[] = [];
  page.on('response', async r => {
    if (!/ocr-gr/.test(r.url())) return;
    let body = ''; try { body = (await r.text()).slice(0, 1500); } catch {}
    api.push(`${r.request().method()} ${r.status()} ${r.url()}\n  REQ: ${(r.request().postData() || '').slice(0, 300)}\n  RES: ${body}`);
  });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? 'watcharin.arincare@gmail.com', process.env.TEST_PASSWORD ?? '');
  await login.selectCompany(process.env.STORE_NAME ?? 'Watcharin TestTest');
  await page.goto('/companies/goods-receipts/ocr', { waitUntil: 'networkidle' }).catch(() => {});

  if (!process.env.DOC_ID) {
    await page.getByTestId('btn-open-upload-modal').click();
    await page.getByTestId('input-file-upload').setInputFiles(ocrImage('DKSH', 'IMG_5053.HEIC'));
    await page.getByTestId('btn-submit-upload').click();
    await page.waitForTimeout(4000);
    await dump(page, '03-after-upload');
  }
  // รอสถานะเปลี่ยนจาก กำลังประมวลผล บนหน้ารายละเอียด (สูงสุด 6 นาที, reload ทุก 15 วิ)
  if (process.env.DOC_ID) await page.goto(`/companies/goods-receipts/ocr/${process.env.DOC_ID}`, { waitUntil: 'networkidle' }).catch(() => {});
  const header = page.getByTestId('goods-receipt-ocr-page');
  for (let i = 0; i < 24 && /กำลังประมวลผล/.test(await header.innerText().catch(() => '')); i++) {
    await page.waitForTimeout(15_000);
    await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
  }
  await page.waitForTimeout(3000);
  await dump(page, '05-verify');
  fs.writeFileSync(path.join(SS_DIR, 'api-verify.txt'), api.join('\n'));
  console.log('done', page.url());
  await browser.close();
})();
