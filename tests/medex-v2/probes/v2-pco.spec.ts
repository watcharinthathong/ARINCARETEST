import { test } from '@playwright/test';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { useLoggedIn } from '../auth.js';
const L = [[1227, "PCO04987"], [1230, "PCO12251"], [1233, "PCO12248"], [1248, "PCO00010"], [1249, "PCO00012"], [1260, "PCO00001"], [1338, "PCO12268"], [1349, "PCO00013"], [1355, "PCO00262"], [1360, "PCO00532"], [1369, "PCO00322"], [1370, "PCO00490"], [1374, "PCO00005"]] as const;
test.describe('p', () => {
  useLoggedIn();
  test('arc stock', async ({ page }) => {
    test.setTimeout(500_000);
    const v2 = new MedExV2Page(page);
    for (const [cat, pco] of L) {
      await v2.goto(`/suppliers/VNgInLfgga/catalogs/${cat}`); await page.waitForTimeout(2500);
      const t = (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
      const oos = /สินค้าหมด/.test(t.slice(0, 500));
      if (oos) { console.log('R', cat, pco, 'OOS'); continue; }
      await v2.goto('/?q=' + pco); await page.waitForTimeout(3000);
      console.log('R', cat, pco, 'INSTOCK ::', (await page.getByRole('main').innerText()).replace(/\s+/g, ' ').split('ผู้ผลิต').pop()!.slice(0, 300));
    }
  });
});
