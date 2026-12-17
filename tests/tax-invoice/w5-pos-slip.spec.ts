/**
 * W5 — สลิป ABB ใน POS (ClickUp 14ynekyfepp)
 * ⚠️ สร้างบิลขายจริง จึงรันเมื่อสั่ง W5_POS_STEP เท่านั้น บิลที่สร้างถูกจดใน w5/pos-ledger.json และจะไม่ขายซ้ำ
 * ต้องเปิด "ใช้ ABB" ของสาขาก่อนรัน และคืนค่าหลังรัน
 */
import { test, expect, Page, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';

const OUT = path.resolve('docs/tax-invoice-discovery/w5');
const LEDGER = path.join(OUT, 'pos-ledger.json');
const STEPS: Record<string, { branch: string; sale: boolean; reuse?: string }> = {
  'sale-hq': { branch: 'สำนักงานใหญ่', sale: true },
  'sale-vteg': { branch: 'Vteg company', sale: true },
  'reprint-hq': { branch: 'สำนักงานใหญ่', sale: false, reuse: 'sale-hq' },
  'reprint-vteg': { branch: 'Vteg company', sale: false, reuse: 'sale-vteg' },
  'reprint-vteg-code2': { branch: 'Vteg company', sale: false, reuse: 'sale-vteg' },
  'sale-vteg-cfg2': { branch: 'Vteg company', sale: true },
  'reprint-vteg-cfg2': { branch: 'Vteg company', sale: false, reuse: 'sale-vteg-cfg2' },
};
const step = process.env.W5_POS_STEP ?? '';
const readLedger = (): Record<string, any> => (fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : {});

async function sell(page: Page) {
  let ref = '';
  page.on('response', async (res) => {
    if (res.request().method() === 'POST' && /pos\/sales-receipts$/.test(new URL(res.url()).pathname)) ref = (await res.text().catch(() => '')).match(/"reference_code"\s*:\s*"([^"]+)"/)?.[1] ?? ref;
  });
  const search = page.locator('[placeholder="ค้นหาสินค้า (ctrl + Q)"]').first();
  await search.click();
  await search.type("BILAXTEN 20 MG TABLETS 10'S", { delay: 60 });
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2000);
  await page.locator('button:has-text("ลงตะกร้า")').first().click();
  await page.waitForTimeout(1200);
  const unit = page.locator('button:has-text("แผง")').first();
  if (await unit.isVisible().catch(() => false)) { await unit.click(); await page.waitForTimeout(500); }
  await page.locator('button:has-text("ลงตะกร้า")').last().click();
  await page.waitForTimeout(1200);
  const close = page.locator('.modal.show button.close, .modal.show [aria-label="Close"]').first();
  if (await close.isVisible().catch(() => false)) { await close.click(); await page.waitForTimeout(800); }
  await page.locator('button.checkout-button, button:has-text("ชำระเงิน")').first().click();
  await page.waitForTimeout(2000);
  const warn = page.locator('.modal:has-text("คำเตือน") input[type="text"]').first();
  if (await warn.isVisible().catch(() => false)) {
    await warn.fill('QA Tester ทดสอบระบบ');
    await page.locator('.modal:has-text("คำเตือน") button:has-text("บันทึก")').first().click();
    await page.waitForTimeout(1500);
  }
  const skip = page.locator('button:has-text("ข้าม")').first();
  if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1500); }
  const summary = page.locator('.modal.show:has-text("สรุปยอด")');
  await expect(summary).toBeVisible();
  await summary.locator('button:has-text("1000 ฿")').click();
  await summary.locator('button.btn-primary:has-text("ชำระเงิน")').click();
  await expect(page.locator('text=บันทึกรายการขายเสร็จสิ้น')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => ref).not.toBe('');
  const finish = (await page.locator('.modal.show').first().innerText()).replace(/\s+/g, ' ').slice(0, 320);
  await page.locator('button:has-text("ทำรายการต่อไป")').first().click();
  await page.waitForTimeout(1200);
  return { ref, finish };
}

async function slipText(page: Page, context: BrowserContext, ref: string, file: string) {
  await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
  const row = page.locator('tr', { hasText: ref }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  const [slip] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
  await slip.waitForLoadState();
  await expect(slip.locator('body')).toContainText(ref);
  const text = await slip.locator('body').innerText();
  await slip.screenshot({ path: path.join(OUT, file), fullPage: true });
  await slip.close();
  return text;
}

test('W5 POS step', async ({ page, context }) => {
  test.setTimeout(180_000);
  test.skip(!STEPS[step], 'ตั้ง W5_POS_STEP ก่อนรัน');
  const cfg = STEPS[step];
  const ledger = readLedger();
  if (ledger[step]?.text) return;
  const pos = new PosRegisterPage(page);
  await pos.goto();
  await pos.loginToPos({ company: 'Watcharin TestTest', branch: cfg.branch });
  let ref = cfg.reuse ? ledger[cfg.reuse]?.ref : ledger[step]?.ref;
  let finish = ledger[step]?.finish;
  if (cfg.sale && !ref) {
    const sold = await sell(page);
    ref = sold.ref;
    finish = sold.finish;
    ledger[step] = { ref, finish, branch: cfg.branch };
    fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2));
  }
  expect(ref, 'ต้องมีเลขบิล').toBeTruthy();
  const text = await slipText(page, context, ref, `slip-${step}.png`);
  ledger[step] = { ...ledger[step], ref, finish, branch: cfg.branch, text };
  fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2));
});
