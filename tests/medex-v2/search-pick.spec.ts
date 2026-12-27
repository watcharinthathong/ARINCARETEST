import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { note, openCart, cartLines, add, main, N } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 03 กติกาเลือกร้านต่อ PCO (P1.A.04) อ่านอย่างเดียว ไม่หยิบลงตะกร้า
 * ข้อมูล 25/12 (เลือกจาก DB): ARINCARE SHOP = 1309, ร้าน B = 1354, ตะกร้า LC-261225-GVLWE มีร้าน ARC + B
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/search-pick.spec.ts --project=chromium
 */
const ARC = 'ARINCARE SHOP (For Test)';
const B = 'บริษัททดสอบการซื้อสินค้า B (MKPv2)';

async function searchRows(page: Page, q: string) {
  const v2 = new MedExV2Page(page);
  await v2.goto('/?q=' + encodeURIComponent(q));
  await page.waitForTimeout(3500);
  // ข้อความหลังแผงตัวกรอง (ท้ายรายการผู้ผลิต) = แถวผลลัพธ์
  return (await page.getByRole('main').innerText()).replace(/\s+/g, ' ').split(/ผู้ผลิต (?:ไม่มีตัวเลือก )?/).pop()!;
}
/** ราคาต่ำสุดต่อหน่วยของแต่ละร้านที่มีของ (active, quantity > 0) */
const offers = (pco: string) => dbQuery<{ co: number; name: string; unit: string; price: string; q: number }>(
  `SELECT c.company_id co, co.name, u.name unit, cp.price_per_unit price, c.quantity q FROM link_catalogs c
   JOIN products p ON p.id=c.product_id JOIN companies co ON co.id=c.company_id
   JOIN link_catalog_prices cp ON cp.link_catalog_id=c.id AND cp.deleted_at IS NULL JOIN units u ON u.id=cp.unit_id
   WHERE p.reference_code='${pco}' AND c.is_active=1 AND c.deleted_at IS NULL AND c.quantity>0 ORDER BY c.company_id`);

test.describe('MedEx V2 · เลือกร้านต่อ PCO', () => {
  useLoggedIn();

  test('TC-MXV2-031 ARINCARE มีของ ร้านอื่นถูกกว่า → เลือก ARINCARE', async ({ page }) => {
    const pco = 'PCO12251'; // PROPRANOLOL GPO 10MG — ARC ฿242/แผง, ร้านอื่นถูกกว่า
    const o = await offers(pco);
    const row = await searchRows(page, pco);
    await page.screenshot({ path: 'results/medex-v2/pick-031.png', fullPage: true });
    note(`DB ${JSON.stringify(o)} | แถว "${row.slice(0, 260)}"`);
    const arc = o.filter((x) => x.co === 1309);
    expect(arc.length).toBeGreaterThan(0);
    expect(o.some((x) => x.co !== 1309 && arc.some((a) => a.unit === x.unit && Number(x.price) < Number(a.price))), 'มีร้านอื่นถูกกว่า').toBe(true);
    expect(row).toContain(ARC);
    expect(row).toMatch(/ดูร้านอื่น \(\d+ ร้าน\)/);
  });

  test('TC-MXV2-032 ARINCARE ไม่มี + ตะกร้ามีร้าน B → เลือก B แม้ร้านอื่นถูกกว่า', async ({ page }) => {
    const cart = await dbQuery<{ supplier_id: number }>(`SELECT o.supplier_id FROM link_orders o JOIN link_carts c ON c.id=o.link_cart_id
      WHERE c.employee_id=2835 AND c.current_status_id=1 AND c.deleted_at IS NULL AND o.deleted_at IS NULL`);
    const out: string[] = [];
    for (const pco of ['PCO00077', 'PCO00098', 'PCO00750']) {
      const o = await offers(pco);
      const row = await searchRows(page, pco);
      out.push(`${pco} DB ${o.map((x) => `${x.co}:${x.unit}=${x.price}`).join(',')} → "${row.match(/Arincare[^฿]*/)?.[0] ?? row.slice(0, 120)}"`);
      if (pco === 'PCO00077') await page.screenshot({ path: 'results/medex-v2/pick-032.png', fullPage: true });
    }
    note(`ตะกร้ามีร้าน ${JSON.stringify(cart.map((c) => c.supplier_id))} | ${out.join(' ‖ ')}`);
    expect(cart.map((c) => c.supplier_id)).toContain(1354);
    for (const r of out) expect.soft(r, 'เลือกร้านที่อยู่ในตะกร้า (B)').toContain(`ลงตะกร้า ${B}`);
    expect.soft(out.join(' '), 'ข้อความเหตุผลบอกว่าเพราะมีตะกร้าร้านนี้แล้ว').toMatch(/ตะกร้า(ที่มีอยู่|เดิม|อยู่แล้ว)|มีในตะกร้า/);
  });

  test('TC-MXV2-034 PCO ไม่มีร้านไหนมีของ → แจ้งเตือนเมื่อมีสินค้า + จมท้าย', async ({ page }) => {
    const one = await searchRows(page, 'PCO01421'); // DIMOPHEN 10'S quantity 0 ทุกร้าน
    // ผลค้นหาที่ปนมีของ/หมด (เลือกจาก DB: ชื่อขึ้นต้นเดียวกัน มีของ 1 + หมดหลายตัว): แถวหมดต้องอยู่ท้าย
    let mix = '', word = '';
    for (word of ['PROBUFEN', 'CLENIL', 'VAMAZOLE', 'CLOVER']) {
      mix = await searchRows(page, word);
      if (/ใส่ตะกร้า/.test(mix) && /แจ้งเตือนเมื่อมีสินค้า/.test(mix)) break;
    }
    await page.screenshot({ path: 'results/medex-v2/pick-034.png', fullPage: true });
    const cart = [...mix.matchAll(/ใส่ตะกร้า/g)].map((m) => m.index!);
    const oos = [...mix.matchAll(/แจ้งเตือนเมื่อมีสินค้า/g)].map((m) => m.index!);
    note(`PCO01421 "${one.slice(0, 160)}" | ${word} "${mix.slice(0, 500)}": ปุ่มใส่ตะกร้า ${cart.length} แจ้งเตือน ${oos.length} | ใส่ตะกร้าตัวสุดท้าย @${Math.max(...cart)} แจ้งเตือนตัวแรก @${Math.min(...oos)}`);
    expect(one).toMatch(/สินค้าหมด.*แจ้งเตือนเมื่อมีสินค้า/);
    expect(one).not.toContain('ใส่ตะกร้า');
    expect(oos.length, 'มีแถวสินค้าหมดในผลค้นหาปน').toBeGreaterThan(0);
    expect(Math.min(...oos), 'แถวหมดอยู่หลังแถวที่มีของทั้งหมด').toBeGreaterThan(Math.max(...cart));
  });
  test('TC-MXV2-033 ARINCARE ไม่มี + ตะกร้าไม่มีร้านที่ขาย → เลือกร้านถูกสุด', async ({ page }) => {
    test.setTimeout(300000);
    const pco = 'PCO00077';
    try {
      // เอาบรรทัดร้าน B (BLOPRESS ×30 ข้อมูล QA) ออกชั่วคราว ให้ตะกร้าไม่มีร้านที่ขาย PCO นี้
      await openCart(page);
      const del = main(page).getByRole('button', { name: `ลบ ${N.BLO} ออกจากตะกร้า`, exact: true });
      if (await del.count()) { await del.first().click(); await page.waitForTimeout(2500); }
      await openCart(page);
      const lines = await cartLines(page);
      const o = await offers(pco);
      const row = await searchRows(page, pco);
      await page.screenshot({ path: 'results/medex-v2/pick-033.png', fullPage: true });
      // ร้านถูกสุดต่อหน่วยเดียวกัน (หน่วยที่มีหลายร้าน)
      const units = [...new Set(o.map((x) => x.unit))];
      const cheapest = units.map((u) => o.filter((x) => x.unit === u).sort((a, b) => Number(a.price) - Number(b.price))[0]);
      note(`ตะกร้าระหว่างเทส ${JSON.stringify(lines)} | DB ${o.map((x) => `${x.co} ${x.name}:${x.unit}=${x.price}`).join(', ')} | ถูกสุด ${cheapest.map((c) => `${c.unit}:${c.name}`).join(', ')} | แถว "${row.slice(0, 300)}"`);
      expect(N.BLO in lines, 'ตะกร้าไม่มีร้าน B').toBe(false);
      expect(o.some((x) => x.co === 1309), 'ARINCARE ไม่มี').toBe(false);
      expect(cheapest.some((c) => row.includes(`ลงตะกร้า ${c.name}`)), 'เลือกร้านที่ถูกที่สุด').toBe(true);
    } finally {
      await openCart(page);
      if (!(N.BLO in (await cartLines(page)))) await add(page, 3107, 30);
      await openCart(page);
      note(`คืนค่า: ${JSON.stringify(await cartLines(page))}`);
    }
  });
});
