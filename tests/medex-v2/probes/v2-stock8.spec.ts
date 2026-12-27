import 'dotenv/config';
import { test } from '@playwright/test';
import { LINK, linkPage } from '../link-helpers.js';
test('vee errors', async ({ page }) => {
  test.setTimeout(180000);
  const lp = await linkPage(page);
  for (const id of [2804, 2580]) {
    await lp.goto(`${LINK}/companies/FcHqAvszFm/product/${id}`, { waitUntil: 'networkidle' });
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
    await lp.waitForTimeout(1200);
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await lp.waitForTimeout(1500);
    const errs = await lp.evaluate(() => {
      const out = new Set<string>();
      document.querySelectorAll('*').forEach((el) => {
        const vm = (el as any).__vue__;
        const items = vm?.$validator?.errors?.items ?? vm?.errors?.items;
        if (items?.length) items.forEach((i: any) => out.add(`${i.field}: ${i.msg}`));
      });
      return [...out];
    });
    console.log('VEE', id, JSON.stringify(errs).slice(0, 800));
    const c = lp.locator('.v-dialog:visible').getByRole('button', { name: 'ยกเลิก' });
    if (await c.count()) await c.first().click();
  }
});
