import { test } from '@playwright/test';
const LINK = 'https://link-stg.arincare.com';
const NOTE = process.env.QA_NOTE ?? '';
test('set seller note', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await page.goto(`${LINK}/companies/FcHqAvszFm/settings/order`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const box = page.getByRole('textbox', { name: 'หมายเหตุกำกับการสั่งซื้อ' });
  console.log('BEFORE', JSON.stringify(await box.inputValue()));
  await box.fill(NOTE);
  page.on('response', (r) => { if (r.request().method() !== 'GET' && /\/v3\//.test(r.url())) console.log('RESP', r.status(), r.request().method(), r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await page.getByRole('button', { name: 'บันทึก' }).click();
  await page.waitForTimeout(2000);
  const ok = page.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) { await ok.first().click(); await page.waitForTimeout(2000); }
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  console.log('AFTER', JSON.stringify(await page.getByRole('textbox', { name: 'หมายเหตุกำกับการสั่งซื้อ' }).inputValue()));
});
