import { test } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
test.describe('p', () => {
  useLoggedIn();
  test('rewards apis', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const seen = new Set<string>();
    page.on('request', (r) => { const u = r.url(); if (/\/api\/|_rsc|\/rewards/.test(u) && !/collect|google/.test(u)) seen.add(`${r.method()} ${u.replace(/^https?:\/\/[^/]+/, '').slice(0, 160)}`); });
    await v2.goto('/rewards'); await page.waitForTimeout(3500);
    await v2.goto('/order-management'); await page.waitForTimeout(2500);
    console.log('APIS', [...seen].join('\n'));
  });
});
