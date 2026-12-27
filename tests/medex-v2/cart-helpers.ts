import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';

/** helper ตะกร้า MedEx V2 ร่วมกันระหว่าง cart.spec / backoffice.spec — ร้าน Watcharin TestTest (1469) */
export const ARC = 'ARINCARE SHOP (For Test)';
export const NP = 'NAKORNPATANA PHARM เภสัชกรรมนครพัฒนา';
export const ALGOGEN = "ALGOGEN PARACETAMOL 1000's"; // ร้าน NAKORNPATANA ฿250 (ต่ำกว่าขั้นต่ำร้าน)
export const PDP = '/suppliers/VNgInLfgga/catalogs/1384'; // เยลลี่นอนหลับ ฿39 / กระปุก
export const JELLY = 'เยลลี่นอนหลับ';
export const COUPON = 'QA-RST-943973'; // ลด 90 บาท ร้าน ARINCARE SHOP

// ไม่ใช้ serial: ทุกเทสคืนตะกร้าเองใน afterEach (workers = 1)

export const main = (page: Page) => page.getByRole('main');
/** บรรทัดสินค้าในตะกร้า (ไม่นับ sidebar Nicha) → { ชื่อ: จำนวน } */
export async function cartLines(page: Page): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const b of await main(page).getByRole('button', { name: / ออกจากตะกร้า$/ }).all()) {
    const name = (await b.getAttribute('aria-label'))!.replace(/^ลบ /, '').replace(/ ออกจากตะกร้า$/, '');
    out[name] = Number((await main(page).getByRole('textbox', { name: `จำนวน ${name}`, exact: true }).first().inputValue()).replace(/,/g, ''));
  }
  return out;
}
export async function openCart(page: Page) {
  await new MedExV2Page(page).goto('/cart');
  await expect(page.getByRole('heading', { level: 1, name: 'ตะกร้าสินค้า' })).toBeVisible();
  await page.waitForTimeout(800);
}
export async function setQty(page: Page, name: string, qty: number) {
  const box = main(page).getByRole('textbox', { name: `จำนวน ${name}`, exact: true }).first();
  await box.fill(String(qty));
  await box.press('Tab');
  // บันทึกแบบ debounce — ช่องจะ disabled ระหว่างส่ง ต้องรอให้เสร็จก่อนออกจากหน้า
  await page.waitForTimeout(1500);
  await expect(box).toBeEnabled({ timeout: 15_000 });
}
/** ใส่ตะกร้าจากแถวผลค้นหา */
export async function addFromSearch(page: Page, q: string, name: string, qty = 1) {
  await new MedExV2Page(page).goto(`/?q=${encodeURIComponent(q)}`);
  const row = main(page).locator('div')
    .filter({ has: page.getByRole('link', { name: `ดูรายละเอียด ${name}`, exact: true }) })
    .filter({ has: page.getByRole('textbox', { name: `จำนวน ${name}`, exact: true }) }).last();
  if (qty !== 1) await row.getByRole('textbox', { name: `จำนวน ${name}`, exact: true }).fill(String(qty));
  await row.getByRole('button', { name: /^(ใส่ตะกร้า|เพิ่มลงตะกร้า)$/ }).click();
  await waitAdded(page);
}
/** รอ toast "เพิ่มลงตะกร้า…" — ถ้าเปลี่ยนหน้าก่อน server action จะถูกยกเลิก */
export async function waitAdded(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: /เพิ่มลงตะกร้า/ }).first()).toBeVisible({ timeout: 15_000 });
}
/** จำนวนรายการบนไอคอนตะกร้า header */
export async function cartCount(page: Page) {
  const link = new MedExV2Page(page).cartLink();
  const t = `${(await link.getAttribute('aria-label')) ?? ''} ${await link.innerText()}`;
  return Number(t.match(/(\d+) รายการ/)?.[1] ?? t.match(/\d+/)?.[0] ?? 0);
}
export const money = (s: string) => Number(s.replace(/[^\d.]/g, ''));
export const baht = (n: number) => `฿${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** ข้อความสรุปของการ์ดร้าน "ยอดสินค้า ฿x คูปอง ฿y ค่าส่ง ฿z รวมร้านนี้ ฿t" */
export async function shopTotals(page: Page, shop: string) {
  const card = main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: shop, exact: true }) })
    .filter({ hasText: 'รวมร้านนี้' }).last();
  const t = (await card.innerText()).replace(/\s+/g, ' ');
  // ยอดต้องตามหลังชื่อบรรทัดทันที — กันจับ "ใช้คูปอง เลือกคูปอง ยอดสินค้า ฿…" ผิดบรรทัด
  const re = (k: string) => new RegExp(`${k}(?:\\s*\\([^)]*\\))?\\s*(-?)฿([\\d,.]+)`); // "คูปอง (CODE) -฿90.00"
  const pick = (k: string) => { const m = t.match(re(k))!; return money(m[2]) * (m[1] ? -1 : 1); };
  const promo = t.includes('ส่วนลดโปรโมชั่น') ? pick('ส่วนลดโปรโมชั่น') : 0; // แสดงเฉพาะเมื่อเข้าโปรท้ายบิล
  return { items: pick('ยอดสินค้า'), promo, coupon: pick('คูปอง'), ship: pick('ค่าส่ง'), total: pick('รวมร้านนี้') };
}

/** ตะกร้าเดิมของร้าน 1469 (LC-261224-EJNLY) — ค่าคงที่ ไม่อ่านตอนเริ่มรัน กันของค้างจากรอบก่อนกลายเป็น "ของเดิม" */
export const ORIGINAL: Record<string, number> = { "TIFFY DEY TABLETS 4'S": 1 }; // ตะกร้า LC-261225-FIGKM (25/12, ย้ายมาจาก NXIJY→BWNGA) — ไม่ใช่ของ QA ห้ามลบ
export async function restoreCart(page: Page) {
  await openCart(page);
  const rmCoupon = main(page).getByRole('button', { name: 'ลบคูปอง' });
  // ปุ่มลบคูปอง disabled ระหว่าง server action ค้าง — รอจนกดได้หรือหายไปเอง
  for (let i = 0; i < 10 && (await rmCoupon.count()); i++) {
    if (await rmCoupon.first().isEnabled()) await rmCoupon.first().click();
    await page.waitForTimeout(1500);
    if (i === 4) await openCart(page);
  }
  await expect(rmCoupon, 'ถอดคูปองครบ').toHaveCount(0);
  const now = await cartLines(page);
  for (const name of Object.keys(now)) {
    if (!(name in ORIGINAL)) {
      const del = main(page).getByRole('button', { name: `ลบ ${name} ออกจากตะกร้า`, exact: true });
      while (await del.count()) { // ชื่อเดียวกันหลายหน่วย = หลายบรรทัด
        const n = await del.count();
        await del.first().click();
        await expect(del).toHaveCount(n - 1);
      }
    } else if (now[name] !== ORIGINAL[name]) await setQty(page, name, ORIGINAL[name]);
  }
  for (const box of await main(page).getByRole('checkbox', { checked: true }).all()) await box.click().catch(() => {});
  await openCart(page);
  expect(await cartLines(page), 'คืนตะกร้าเดิม').toEqual(ORIGINAL);
}


// ---------- ร้าน B (MKPv2) 1354 — ใช้ร่วม promo.spec / coupon.spec ----------
export const B = 'บริษัททดสอบการซื้อสินค้า B (MKPv2)';
export const SHOP_B = '/suppliers/FcHqAvszFm/catalogs/';
export const N = {
  STERON: "STERON 5 MG TABLETS 10'S", // 1220 แผง ฿102 — AMTB ครบ 3 ลด ฿20
  PROP: "PROPRANOLOL GPO 10 MG TABLETS 10'S", // 1222 แผง ฿150 — AMTP ครบ 3 ลด 5%
  CEE: "CEE-500 SWEETLETS 10'S", // 1223 กล่อง ฿180 — VALB ครบ ฿1,000 ลด ฿50
  TIFFY: 'TIFFY DEY SYRUP 60 ML', // 1219 BX ฿150 — GSTEP ทุก 2 แถม CARDURA 1MG (ทวีคูณ)
  BLO: "BLOPRESS 16MG.7'S.", // 3107 แผง ฿10 — ไม่มีโปร
  C2: "CARDURA 2MG.10'S.", C4: "CARDURA 4MG.10'S.", XL: "CARDURA-XL 4MG.10'S.", // 3333/3334/3335 ฿10 — MIX (2MG บังคับ) ครบ ฿300
};

export async function add(page: Page, cat: number, qty: number, unit?: string) {
  await new MedExV2Page(page).goto(SHOP_B + cat);
  if (unit) await main(page).getByRole('radio', { name: new RegExp(`^${unit} `) }).check();
  const q = main(page).getByRole('textbox', { name: /^จำนวน / }).first();
  await q.fill(String(qty));
  await q.press('Tab');
  await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).click();
  await waitAdded(page);
  await page.waitForTimeout(1000);
}
/** ข้อความการ์ดร้าน B ทั้งก้อน (ช่องว่างยุบแล้ว) */
export async function cardText(page: Page) {
  const card = main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: B, exact: true }) })
    .filter({ hasText: 'รวมร้านนี้' }).last();
  return (await card.innerText()).replace(/\s+/g, ' ');
}
export const freeQty = (t: string, item: string) => Number(t.match(new RegExp(`แถมฟรี(?:ท้ายบิล)? \\S+ ${item.replace(/[.()']/g, '\\$&')} x(\\d+)`))?.[1] ?? 0);
export const B_ = (page: Page) => shopTotals(page, B);
export const note = (s: string) => test.info().annotations.push({ type: 'note', description: s });
/** แก้จำนวนในตะกร้า — ถ้าโปรเริ่ม/เลิกคิด ระบบเด้ง dialog "ราคาสินค้าเปลี่ยนแปลง" ต้องกดรับทราบก่อนช่องจะกลับมาใช้ได้ */
export async function qty(page: Page, name: string, n: number) {
  const box = main(page).getByRole('textbox', { name: `จำนวน ${name}`, exact: true }).first();
  await box.fill(String(n));
  await box.press('Tab');
  const dlg = page.getByRole('dialog', { name: 'ราคาสินค้าเปลี่ยนแปลง' });
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(750);
    if (await dlg.isVisible()) {
      note(`qty ${n}: dialog ราคาสินค้าเปลี่ยนแปลง — ${(await dlg.innerText()).replace(/\s+/g, ' ').slice(0, 160)}`);
      await dlg.getByRole('button', { name: 'รับทราบ' }).click();
    }
    if (await box.isEnabled().catch(() => true)) break;
  }
  await page.waitForTimeout(1000);
}

