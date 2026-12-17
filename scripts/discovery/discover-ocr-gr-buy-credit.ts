/**
 * OCR GR — สำรวจ flow "ซื้อเครดิต" (หยุดก่อนยืนยันชำระเงิน)
 * รันด้วย: npx tsx scripts/discovery/discover-ocr-gr-buy-credit.ts
 */
import { chromium, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { OcrGrPage, DESKTOP_UA } from '../../pages/OcrGrPage.js';

const SS_DIR = path.join(process.cwd(), 'screenshots', 'ocr-gr-discovery');

async function dump(page: Page, name: string) {
  await page.screenshot({ path: path.join(SS_DIR, `${name}.png`), fullPage: true });
  const out = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid], button, a, input, select, [role=dialog]')]
      .filter(e => (e as HTMLElement).offsetParent && !e.closest('.phpdebugbar'))
      .map(e => `${e.tagName} tid=${e.getAttribute('data-testid')} name=${e.getAttribute('name')} type=${e.getAttribute('type')} href=${e.getAttribute('href')} dis=${(e as HTMLButtonElement).disabled} val=${(e as HTMLInputElement).value ?? ''} "${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80)}"`)
      .join('\n'));
  fs.writeFileSync(path.join(SS_DIR, `dom-${name}.txt`), `URL: ${page.url()}\n${out}`);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ baseURL: 'https://app-stg.arincare.com', userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
  const page = await ctx.newPage();
  const api: string[] = [];
  ctx.on('response', async r => {
    if (!/api.*arincare|payment|omise|stripe|2c2p|credit/i.test(r.url()) || /debugbar|logs|analytics|ads|popup|consent|widgets/.test(r.url())) return;
    let b = ''; try { b = (await r.text()).slice(0, 1200); } catch {}
    api.push(`${r.request().method()} ${r.status()} ${r.url()}\n  REQ: ${(r.request().postData() || '').slice(0, 400)}\n  RES: ${b}`);
  });
  const o = new OcrGrPage(page);
  await o.login(); await o.gotoList();
  const [popup] = await Promise.all([
    ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null),
    page.getByRole('button', { name: /ซื้อเครดิต/ }).or(page.getByRole('link', { name: /ซื้อเครดิต/ })).first().click(),
  ]);
  const p = popup ?? page;
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.waitForTimeout(2000);
  await dump(p, '10-buy-credit');
  console.log('url', p.url(), popup ? '(new tab)' : '');

  // dialog ต่าง ๆ — เปิดดูแล้วปิด ไม่กดยืนยันชำระเงิน
  const steps: [string, string][] = [
    ['11-credit-history', 'btn-open-credit-history'],
    ['12-order-detail', 'btn-view-order-OCR-ORD-20261104-CABADD'],
    ['13-buy-pkg-1', 'btn-buy-pkg-1'],
  ];
  for (const [name, tid] of steps) {
    await p.getByTestId(tid).click();
    await p.waitForTimeout(2000);
    await dump(p, name);
    await p.locator('[data-testid^="btn-close"]:visible, [data-testid^="btn-cancel"]:visible').first().click({ timeout: 3000 }).catch(() => p.keyboard.press('Escape'));
    await p.waitForTimeout(1000);
  }
  fs.writeFileSync(path.join(SS_DIR, 'api-buy-credit.txt'), api.join('\n'));
  await browser.close();
})();
