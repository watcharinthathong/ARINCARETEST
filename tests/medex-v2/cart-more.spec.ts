import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { main, openCart, cartLines, add, B_, N, note, cardText, freeQty, SHOP_B, waitAdded, ARC, shopTotals, qty } from './cart-helpers.js';

/**
 * MedEx V2 — ตะกร้า (TC-111) + Security ราคาในคำขอเพิ่มลงตะกร้า (TC-213)
 * แตะเฉพาะร้าน B: เพิ่มบรรทัด QA แล้วลบออก — ตะกร้าเดิม (ARC: TIFFY TABLETS ×1 + เยลลี่ ×1, B: BLOPRESS ×30) ห้ามลบ/ห้ามใช้ restoreCart()
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/cart-more.spec.ts --project=chromium --workers=1
 */
const ACCU = "ACCUPRIL 10MG.14'S."; // catalog 2580 ฿321
const ORIG = { "TIFFY DEY TABLETS 4'S": 1, 'เยลลี่นอนหลับ': 1, [N.BLO]: 30 };
async function removeLine(page: Page, name: string) {
  const del = main(page).getByRole('button', { name: `ลบ ${name} ออกจากตะกร้า`, exact: true });
  for (let i = 0; i < 3 && (await del.count()); i++) { await del.first().click(); await page.waitForTimeout(2000); await openCart(page); }
}
async function cleanup(page: Page, names: string[]) {
  await openCart(page);
  for (const n of names) await removeLine(page, n);
  const lines = await cartLines(page);
  note(`คืนค่า: ${JSON.stringify(lines)}`);
  expect(lines).toEqual(ORIG);
}

test.describe('MedEx V2 · ตะกร้า/ราคา', () => {
  useLoggedIn();
  test.describe.configure({ mode: 'default' });

  test('TC-MXV2-111 ส่วนลดรายชิ้น + ของแถมรายชิ้นในตะกร้า', async ({ page }) => {
    try {
      await openCart(page);
      const base = await B_(page);
      await add(page, 1220, 3); // STERON ฿102 ×3 ครบ 3 ลด ฿20 → 286
      await add(page, 1219, 2, 'BX'); // TIFFY SYRUP ฿150 ×2 ทุก 2 แถม CARDURA 1MG 1 → 300
      await openCart(page);
      const t = await cardText(page);
      const s = await B_(page);
      await page.screenshot({ path: 'results/medex-v2/cart-111.png', fullPage: true });
      const i = t.indexOf('STERON');
      note(`ก่อน ${JSON.stringify(base)} | หลัง ${JSON.stringify(s)} | แถม CARDURA 1MG ${freeQty(t, "CARDURA 1MG.10'S.")} | STERON "${t.slice(i, i + 160)}"`);
      expect(s.items, 'ยอดสินค้า = 300 + 286 + 300').toBe(base.items + 286 + 300);
      expect(t).toMatch(/STERON[^]*?286/);
      expect(freeQty(t, "CARDURA 1MG.10'S."), 'แถม CARDURA 1MG ×1').toBe(1);
    } finally {
      await cleanup(page, [N.STERON, N.TIFFY]);
    }
  });

  test('TC-MXV2-213 แก้ราคาในคำขอเพิ่มลงตะกร้าเป็น 0.01', async ({ page }) => {
    const seen: string[] = [];
    await page.route('**/*', async (route) => {
      const r = route.request();
      const body = r.postData() ?? '';
      if (r.method() === 'POST' && r.headers()['next-action'] && /unitPrice|price/.test(body)) {
        const keys = [...new Set(body.match(/"(unitPrice|multiplier|price[a-z_]*|quantity_of_smallest_unit)"/g) ?? [])];
        const tampered = body.replace(/("(?:unitPrice|price|price_per_unit)"\s*:\s*)("?)[\d.]+\2/g, '$10.01');
        seen.push(`${keys.join(',')} → ${tampered.slice(0, 200)}`);
        return route.continue({ postData: tampered });
      }
      if (r.method() === 'POST' && r.headers()['next-action']) seen.push(`action body: ${body.slice(0, 300)}`);
      return route.continue();
    });
    try {
      await new MedExV2Page(page).goto(SHOP_B + 2580);
      await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).click();
      await waitAdded(page).catch(() => {});
      await page.waitForTimeout(1500);
      await page.unroute('**/*');
      await openCart(page);
      const t = await cardText(page);
      const i = t.indexOf('ACCUPRIL');
      const s = await B_(page);
      await page.screenshot({ path: 'results/medex-v2/sec-213.png', fullPage: true });
      note(`คำขอที่ถูกแก้: ${seen.join(' | ') || 'ไม่พบคำขอที่มีราคา'} | ตะกร้า ACCUPRIL "${i < 0 ? 'ไม่อยู่ในตะกร้า' : t.slice(i, i + 140)}" | ยอด B ${JSON.stringify(s)}`);
      expect(seen.length, 'ต้องดักคำขอเพิ่มลงตะกร้าได้').toBeGreaterThan(0);
      if (i >= 0) expect(s.items, 'ใช้ราคาจริง ฿321').toBe(300 + 321);
    } finally {
      await page.unroute('**/*').catch(() => {});
      await cleanup(page, [ACCU]);
    }
  });
  test('TC-MXV2-110 โปรท้ายบิลร้าน ARINCARE SHOP (424 −฿100 ≥3,000 / 426 แถม PROPOLIZ ≥5,000)', async ({ page }) => {
    test.setTimeout(400000);
    const PEP = 'PEPPERMINT FIELD INHALER 2 ML'; // ARC catalog 1376 — ข้อมูล QA
    const arcCard = () => main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: ARC, exact: true }) }).filter({ hasText: 'รวมร้านนี้' }).last();
    const arcText = async () => (await arcCard().innerText()).replace(/\s+/g, ' ');
    try {
      await openCart(page);
      const base = await shopTotals(page, ARC);
      await new MedExV2Page(page).goto('/suppliers/VNgInLfgga/catalogs/1376');
      await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).click();
      await waitAdded(page).catch(() => {});
      await openCart(page);
      const one = (await shopTotals(page, ARC)).items - base.items;
      const n1 = Math.ceil((3000 - base.items) / one), n2 = Math.ceil((5000 - base.items) / one);
      await qty(page, PEP, n1);
      const s1 = await shopTotals(page, ARC), t1 = await arcText();
      await qty(page, PEP, n2);
      const s2 = await shopTotals(page, ARC), t2 = await arcText();
      await page.screenshot({ path: 'results/medex-v2/cart-110.png', fullPage: true });
      const box = (t: string) => { const i = t.search(/โปรโมชั่นท้ายบิล|ท้ายบิล/); return i < 0 ? 'ไม่มีกล่องโปรท้ายบิล' : t.slice(i, i + 200); };
      note(`ARC เดิม ${JSON.stringify(base)} PEPPERMINT ฿${one}/หน่วย | ×${n1}: ${JSON.stringify(s1)} "${box(t1)}" | ×${n2}: ${JSON.stringify(s2)} "${box(t2)}"`);
      expect(s1.items).toBeGreaterThanOrEqual(3000);
      expect.soft(s1.promo, '≥3,000 ลดท้ายบิล ฿100').toBe(-100);
      expect.soft(t2, '≥5,000 แถม PROPOLIZ').toMatch(/แถมฟรี[^]*PROPOLIZ/);
      expect.soft(s2.total, 'ยอดร้านหักส่วนลด').toBe(s2.items - 100 + s2.ship);
    } finally {
      await cleanup(page, ['PEPPERMINT FIELD INHALER 2 ML']);
    }
  });
});
