import 'dotenv/config';
import { test } from '@playwright/test';
import { LINK, linkPage } from '../link-helpers.js';
import { dbQuery } from '../db.js';
test('BUG-61 recheck', async ({ browser }) => {
  test.setTimeout(240_000);
  const lp = await linkPage(await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage());
  const msg = 'กรุณาอัพโหลดรูปภาพสินค้าอย่างน้อย 1 รูป';
  for (const cat of [2804, 3332, 3107, 2580]) {
    await lp.goto(`${LINK}/companies/FcHqAvszFm/product/${cat}`, { waitUntil: 'networkidle' });
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
    await lp.waitForTimeout(2000);
    const before = await lp.getByText(msg).count();
    const imgs = await lp.locator('img').evaluateAll((e) => e.filter((i) => /product|catalog|s3|amazonaws|cloudfront/i.test((i as HTMLImageElement).src)).length);
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await lp.waitForTimeout(3000);
    const after = await lp.getByText(msg).count();
    const vis = after ? await lp.getByText(msg).first().isVisible() : false;
    const inView = after ? await lp.getByText(msg).first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) : false;
    const dlg = await lp.locator('.v-dialog--active').count();
    const db = await dbQuery<{ n: number }>('select count(*) n from link_catalog_images where link_catalog_id=?', [cat]).catch(() => [{ n: -1 }]);
    console.log('R', cat, JSON.stringify({ before, after, vis, inView, dlg, imgs, dbImages: db[0].n }));
    if (cat === 2804 && after) {
      await lp.getByText(msg).first().scrollIntoViewIfNeeded();
      await lp.screenshot({ path: 'docs/test-cases/evidence/medex-v2/BUG-61_2.png' });
    }
    if (dlg) { await lp.locator('.v-dialog--active').getByRole('button', { name: /ยกเลิก|ปิด/ }).first().click().catch(() => {}); }
  }
});
