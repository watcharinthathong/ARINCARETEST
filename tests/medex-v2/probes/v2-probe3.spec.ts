import { test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { LoginPage } from '../../../pages/LoginPage.js';
const OUT = '/private/tmp/claude-501/s/726137056718/scratchpad/ex9/';
test('probe app arinlink order', async ({ page }) => {
  test.setTimeout(150_000);
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  const fb = page.locator('.modal.in').filter({ hasText: 'ส่ง Feedback' });
  if (await fb.isVisible({ timeout: 3000 }).catch(() => false)) await fb.getByRole('button', { name: 'ปิด', exact: true }).click();
  await login.selectCompany('Watcharin TestTest');
  for (const q of ['?status=4', '?status=5', '?q=202612-IGRPEJ', '?q=LC-261225-NXIJY']) {
    await page.goto('/companies/arinlink/order' + q, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    const rows = await page.locator('table tbody tr').allInnerTexts();
    console.log('Q', q, rows.length, rows.slice(0, 3).map((t) => t.replace(/\s+/g, ' ').slice(0, 160)).join(' || '));
  }
  await page.goto('/companies/arinlink/order?status=4', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  writeFileSync(OUT + 'app-orders4.yml', await page.locator('body').ariaSnapshot());
});
