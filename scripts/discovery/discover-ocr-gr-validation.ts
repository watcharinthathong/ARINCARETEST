/**
 * OCR GR — ตรวจ validation ฝั่ง client ของ modal อัปโหลด (เลือกไฟล์แต่ไม่กด "อัปโหลด" → ไม่เสียเครดิต)
 * รันด้วย: npx tsx scripts/discovery/discover-ocr-gr-validation.ts
 */
import { chromium } from '@playwright/test';
import { ocrImage, ocrJpg } from '../../pages/ocrTestFiles.js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { LoginPage } from '../../pages/LoginPage.js';

dotenv.config();
const SS_DIR = path.join(process.cwd(), 'screenshots', 'ocr-gr-discovery');
const jpg = fs.readFileSync(ocrJpg('DKSH', 'IMG_5053.HEIC'));
const pad = (n: number) => Buffer.concat([jpg, Buffer.alloc(Math.max(0, n - jpg.length))]);
const CASES: Record<string, { name: string; mimeType: string; buffer: Buffer }[]> = {
  'valid-jpg': [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: jpg }],
  'heic': [{ name: 'a.HEIC', mimeType: 'image/heic', buffer: fs.readFileSync(ocrImage('DKSH', 'IMG_5053.HEIC')) }],
  'exact-10MB': [{ name: 'b.jpg', mimeType: 'image/jpeg', buffer: pad(10 * 1024 * 1024) }],
  '10MB+1': [{ name: 'c.jpg', mimeType: 'image/jpeg', buffer: pad(10 * 1024 * 1024 + 1) }],
  'zero-byte': [{ name: 'z.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(0) }],
  'gif': [{ name: 'g.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') }],
  'docx': [{ name: 'd.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('PK') }],
  'three-files': [1, 2, 3].map(i => ({ name: `m${i}.jpg`, mimeType: 'image/jpeg', buffer: jpg })),
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    baseURL: process.env.BASE_URL ?? 'https://app-stg.arincare.com', locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    viewport: { width: 1440, height: 900 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  page.on('request', r => { if (r.method() !== 'GET' && /ocr-gr/.test(r.url())) console.log('⚠️ WRITE REQUEST', r.method(), r.url()); });
  await page.addInitScript('window.__name = (f) => f');
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? 'watcharin.arincare@gmail.com', process.env.TEST_PASSWORD ?? '');
  await login.selectCompany(process.env.STORE_NAME ?? 'Watcharin TestTest');
  await page.goto('/companies/goods-receipts/ocr', { waitUntil: 'networkidle' }).catch(() => {});
  const only = process.env.ONLY?.split(',');
  page.setDefaultTimeout(10_000);
  for (const [label, files] of Object.entries(CASES)) {
    if (only && !only.includes(label)) continue;
    await page.getByTestId('btn-open-upload-modal').click();
    await page.getByTestId('input-file-upload').setInputFiles(files);
    await page.waitForTimeout(1200);
    const modal = page.locator('.modal.in, .modal.show, [role=dialog]:visible').first();
    const text = (await modal.innerText().catch(() => '')).replace(/\s+/g, ' ');
    const enabled = await page.getByTestId('btn-submit-upload').isEnabled();
    const toast = (await page.locator('.toast, .swal2-popup, .alert:visible, .noty_body').allInnerTexts().catch(() => [])).join(' | ');
    console.log(`\n### ${label}: submitEnabled=${enabled}\n  modal: ${text.slice(0, 400)}\n  toast: ${toast.slice(0, 200)}`);
    await page.screenshot({ path: path.join(SS_DIR, `val-${label}.png`) });
    const html = await modal.innerHTML().catch(() => '');
    if (label === 'three-files') fs.writeFileSync(path.join(SS_DIR, 'modal-3files.html'), html);
    await page.getByTestId('btn-cancel-upload').click().catch(() => {});
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  await browser.close();
})();
