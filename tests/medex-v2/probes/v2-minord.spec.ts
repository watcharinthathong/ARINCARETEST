import 'dotenv/config';
import { test } from '@playwright/test';
import { LINK, linkPage } from '../link-helpers.js';
test('probe min order', async ({ page }) => {
  test.setTimeout(120000);
  const lp = await linkPage(page);
  await lp.goto(`${LINK}/companies/FcHqAvszFm/settings/order`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2500);
  const inputs = await lp.locator('input:visible').evaluateAll((es) => es.map((e) => `${e.closest('.v-input')?.querySelector('label')?.textContent?.trim() ?? e.getAttribute('aria-label') ?? ''}=${(e as HTMLInputElement).type}:${(e as HTMLInputElement).value}:${(e as HTMLInputElement).checked}`));
  console.log('INPUTS', inputs.join(' | ').slice(0, 1500));
  console.log('BTNS', (await lp.locator('button:visible').allInnerTexts()).map((s) => s.trim()).filter(Boolean).join(' | '));
  await lp.screenshot({ path: 'results/medex-v2/probe-minord.png', fullPage: true });
});
