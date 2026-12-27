import 'dotenv/config';
import { test, expect, type Page } from '@playwright/test';
import { AdminCouponPage } from '../../../pages/AdminCouponPage.js';
import { dbQuery } from '../db.js';
const BASE = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const rules = async () => (await dbQuery<{ l: string; p: number | null; m: string; g: number }>('SELECT r.rule_level l, r.province_id p, g.min_amount m, g.id g FROM coupon_location_rules r JOIN coupon_location_groups g ON g.id=r.location_group_id WHERE r.coupon_id=19506')).map((x) => `${x.l}:${x.p ?? ''}:${Number(x.m)}:g${x.g}`).join(' ');
async function open(page: Page) {
  const c = new AdminCouponPage(page);
  await c.gotoEdit(BASE, 19506);
  await c.jumpToStep(3);
  await page.waitForTimeout(3000);
  return c;
}
const cmCb = (page: Page, node: import('@playwright/test').Locator) => node.locator('.tree-node').filter({ has: page.locator('.node-title, strong.node-title', { hasText: 'เชียงใหม่' }) }).first().locator('.tree-checkbox-label input[type="checkbox"]').first();
test('split → reload → restore REGION', async ({ page }) => {
  test.setTimeout(300000);
  page.on('dialog', (d) => { console.log('DIALOG', d.message()); d.accept(); });
  await new AdminCouponPage(page).login(BASE, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  // 1) split
  let c = await open(page);
  await c.openAreaPicker(0);
  await cmCb(page, await c.expandNode('เหนือ', c.rateCardContainer(0))).uncheck();
  await c.addAnotherRateCard();
  await c.addRateGroup({ title: 'QA-MXV2 เชียงใหม่', minSpend: 1000 }, 1);
  await c.openAreaPicker(1);
  await c.checkNodeCheckbox('เชียงใหม่', await c.expandNode('เหนือ', c.rateCardContainer(1)));
  await c.clickComplete();
  await expect.poll(rules, { timeout: 60000 }).toContain(':38:1000');
  console.log('DB split', await rules());
  // 2) reload edit page: how many cards / min values?
  c = await open(page);
  const cards = page.locator('.location-rate-group-card');
  const n = await cards.count();
  const mins = await page.locator('.min-spend-input').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value));
  const titles = await page.locator('.group-title-input').evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value));
  console.log('RELOAD cards', n, 'titles', JSON.stringify(titles), 'mins', JSON.stringify(mins));
  for (let i = 0; i < n; i++) console.log(' card', i, JSON.stringify((await c.selectedAreaChips(i)).map((x) => x.name)));
  await page.screenshot({ path: 'docs/test-cases/evidence/medex-v2/TC-MXV2-385_2.png', fullPage: true });
  // 3) restore: one card, region เหนือ (toggle region checkbox off/on)
  while ((await cards.count()) > 1) { await cards.last().locator('button[title="ลบกลุ่มเรทนี้"]').click(); await page.waitForTimeout(1000); }
  await c.addRateGroup({ title: 'เรทภาคเหนือ', minSpend: 1500 }, 0);
  await c.openAreaPicker(0);
  const card0 = c.rateCardContainer(0);
  await card0.locator('button', { hasText: /ล้างทั้งหมด/ }).click().catch(() => {});
  await page.waitForTimeout(800);
  await c.checkNodeCheckbox('เหนือ', card0);
  console.log('chips before save', JSON.stringify(await c.selectedAreaChips(0)));
  await c.clickComplete();
  await expect.poll(rules, { timeout: 60000 }).toMatch(/^REGION::1500:g\d+$/);
  console.log('DB restored', await rules());
});
