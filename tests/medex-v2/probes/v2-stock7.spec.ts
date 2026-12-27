import 'dotenv/config';
import { test } from '@playwright/test';
import { LINK, linkPage } from '../link-helpers.js';
test('reserved per catalog', async ({ page }) => {
  test.setTimeout(180000);
  const lp = await linkPage(page);
  for (const id of [2580, 1224, 2804, 3332, 3107]) {
    await lp.goto(`${LINK}/companies/FcHqAvszFm/product/${id}`, { waitUntil: 'networkidle' });
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
    await lp.waitForTimeout(1200);
    console.log('CAT', id, (await lp.getByText(/จำนวนจอง :/).first().innerText().catch(() => '-')).replace(/\s+/g, ' '), '|', (await lp.getByText(/จำนวนที่สั่งซื้อได้/).first().innerText().catch(() => '-')).replace(/\s+/g, ' '));
  }
});
