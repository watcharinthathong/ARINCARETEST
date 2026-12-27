import { test } from '@playwright/test';
import { adminLogin } from '../../../pages/adminLogin.js';
import fs from 'fs';
const A = process.env.ADMIN_BASE_URL!; const D = '/private/tmp/claude-501/s/726137056718/scratchpad/ex10';
test('reward edit/delete probe (no save)', async ({ page }) => {
  page.on('dialog', (d) => { console.log('DIALOG', d.message()); d.dismiss(); });
  await page.route('**/*reward*/**', (r) => ['DELETE', 'PUT', 'PATCH', 'POST'].includes(r.request().method()) ? r.abort() : r.continue());
  await adminLogin(page, A, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await page.goto(A + '/arinlink/reward-catalog', { waitUntil: 'networkidle' });
  const row = page.getByRole('row').filter({ hasText: 'reward_gift_card' }).first();
  console.log('BTNS', await row.getByRole('button').evaluateAll((bs) => bs.map((b) => b.className + '|' + (b as HTMLElement).title).join(' ;; ')));
  await row.getByRole('button').first().click(); await page.waitForTimeout(1200);
  fs.writeFileSync(D + '/reward-edit.yml', await page.locator('body').ariaSnapshot());
  console.log('INPUTS', await page.locator('input:visible, select:visible, textarea:visible').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).type + ':' + ((e as HTMLInputElement).placeholder || '') + ':' + (e as HTMLInputElement).value).join(' ;; ')));
  await page.getByRole('button', { name: 'ยกเลิก' }).last().click();
  await row.getByRole('button').last().click(); await page.waitForTimeout(1200);
  console.log('DEL', (await page.locator('body').innerText()).replace(/\s+/g, ' ').match(/.{0,40}(ยืนยันการลบ|ต้องการลบ).{0,150}/)?.[0]);
  await page.getByRole('button', { name: 'ยกเลิก' }).last().click();
});
