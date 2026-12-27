import 'dotenv/config';
import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { main, openCart, cartLines, B_, N, note, cardText, qty, SHOP_B } from './cart-helpers.js';
import { LINK, linkPage } from './link-helpers.js';
import { dbQuery } from './db.js';

/**
 * MedEx V2 — โมดูล 26 ผู้ขายตั้งยอดสั่งซื้อขั้นต่ำ (Arinlink ร้าน B 1354 /settings/order; อนุมัติแก้ข้อมูล 1354)
 * ค่าเดิม ขั้นต่ำ ฿300 — afterAll คืน ฿300 + BLOPRESS ×30 · ไม่กดชำระ (ตะกร้ามีร่างออเดอร์รอ TC-243)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/seller-settings.spec.ts --project=chromium --workers=1
 */
const ORIG_MIN = '300';
const minBox = (lp: Page) => lp.locator('.v-input').filter({ has: lp.locator('label', { hasText: 'ยอดสั่งซื้อขั้นต่ำต่อหนึ่งออเดอร์' }) }).locator('input').first();
async function setMin(lp: Page, v: string) {
  await lp.goto(`${LINK}/companies/FcHqAvszFm/settings/order`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2000);
  await minBox(lp).fill(v);
  await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await lp.waitForTimeout(1200);
  const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
  if (await ok.count()) await ok.first().click();
  await lp.waitForTimeout(2000);
  await lp.reload({ waitUntil: 'networkidle' });
  await lp.waitForTimeout(2000);
  return minBox(lp).inputValue();
}
/** ตั้ง BLOPRESS แล้วติ๊ก "ชำระร้านนี้" เฉพาะร้าน B (ไม่กดสั่งซื้อ) อ่านข้อความขั้นต่ำ/สรุป/ปุ่มดำเนินการ แล้วเอาติ๊กออก */
async function state(page: Page, blo: number) {
  await openCart(page);
  if ((await cartLines(page))[N.BLO] !== blo) await qty(page, N.BLO, blo);
  await openCart(page);
  await page.waitForTimeout(1500);
  const banner0 = /ไม่ถึงยอดขั้นต่ำ/.test(await main(page).innerText());
  const lab = main(page).getByText('ชำระร้านนี้', { exact: true }).nth(1); // ร้านที่ 2 = MKPv2 B
  const cb = main(page).locator('label').filter({ hasText: 'ชำระร้านนี้' }).nth(1).locator('input');
  await lab.click();
  await page.waitForTimeout(2000);
  const all = (await main(page).innerText()).replace(/\s+/g, ' ');
  const msgs = [...new Set(all.match(/[^.]{0,30}(ขั้นต่ำ|ขาดอีก)[^.]{0,60}/g) ?? [])].filter((x) => !/ส่งฟรี|คูปอง|ซื้อสินค้าครบ/.test(x));
  const sum = all.match(/สรุปการชำระ · \d+ ร้าน/)?.[0] ?? '-';
  const go = main(page).getByRole('button', { name: /ดำเนินการสั่งซื้อ/ }).first();
  const pay = (await go.count()) ? ((await go.isEnabled()) ? 'กดได้' : 'กดไม่ได้') : 'ไม่มีปุ่ม';
  const checked = await cb.isChecked().catch(() => false);
  if (checked) { await lab.click(); await page.waitForTimeout(1500); }
  return { s: await B_(page), msg: msgs.join(' / ').slice(0, 200) || '-', pay, cb: checked ? 'ติ๊กได้' : 'ติ๊กไม่ได้', sum, banner0 };
}
const fmt = (x: Awaited<ReturnType<typeof state>>) => `฿${x.s.items} (สุทธิ ${x.s.total}) ก่อนติ๊กมีแถบขั้นต่ำ ${x.banner0} | ติ๊กร้าน B: ${x.cb} ${x.sum} ปุ่มดำเนินการ ${x.pay} "${x.msg}"`;
const blocked = (x: Awaited<ReturnType<typeof state>>) => x.cb !== 'ติ๊กได้'; // ยอดไม่ถึงขั้นต่ำ → ติ๊ก "ชำระร้านนี้" ไม่ได้

test.describe('MedEx V2 · ขั้นต่ำต่อออเดอร์ของผู้ขาย', () => {
  useLoggedIn();
  test.describe.configure({ mode: 'default' });
  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext();
    const v = await setMin(await linkPage(await ctx.newPage()), ORIG_MIN);
    await ctx.close();
    const c2 = await browser.newContext({ storageState: (await import('./auth.js')).STATE });
    const p = await c2.newPage();
    await openCart(p);
    if ((await cartLines(p))[N.BLO] !== 30) await qty(p, N.BLO, 30);
    console.log(`คืนค่า: ขั้นต่ำ ${v}, ตะกร้า ${JSON.stringify(await cartLines(p))}`);
    await c2.close();
  });

  test('TC-MXV2-311 ขั้นต่ำ ฿900: ฿890 / ฿900 / ฿910 (ไม่มีโปรท้ายบิล)', async ({ page, browser }) => {
    test.setTimeout(400000);
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    const saved = await setMin(lp, '900');
    await page.waitForTimeout(8000);
    const r = [await state(page, 89), await state(page, 90), await state(page, 91)];
    await page.screenshot({ path: 'results/medex-v2/min-311.png', fullPage: true });
    await new MedExV2Page(page).goto('/suppliers/FcHqAvszFm');
    const shop = (await main(page).innerText()).replace(/\s+/g, ' ');
    const sm = shop.match(/[^฿]{0,30}ขั้นต่ำ[^]{0,40}/);
    note(`Arinlink บันทึกขั้นต่ำ = ${saved} | ${r.map(fmt).join(' || ')} | หน้าร้าน "${sm ? sm[0] : 'ไม่แสดงขั้นต่ำ'}"`);
    await ctx.close();
    expect(saved).toBe('900');
    expect.soft(blocked(r[0]), '฿890 ต้องแจ้งไม่ถึงขั้นต่ำ').toBe(true);
    expect.soft(blocked(r[1]), '฿900 ชำระได้').toBe(false);
    expect.soft(blocked(r[2]), '฿910 ชำระได้').toBe(false);
    expect.soft(r[0].msg, 'บอกขั้นต่ำ ฿900 / ขาดอีกเท่าไร').toMatch(/900|ขาดอีก/);
    expect.soft(sm?.[0] ?? '', 'หน้าร้านแสดงขั้นต่ำต่อออเดอร์').toMatch(/900/);
  });

  test('TC-MXV2-312 ขั้นต่ำ ฿1,500 นับก่อน/หลังโปรท้ายบิล + ขั้นต่ำ 0', async ({ page, browser }) => {
    test.setTimeout(400000);
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    await setMin(lp, '1500');
    await page.waitForTimeout(8000);
    const a = await state(page, 150); // ก่อนลด 1,500 → หลัง ORDB 1,400
    const b = await state(page, 160); // ก่อนลด 1,600 → หลัง ORDB 1,500
    const z = await setMin(lp, '0');
    await page.waitForTimeout(8000);
    const c = await state(page, 1);
    await page.screenshot({ path: 'results/medex-v2/min-312.png', fullPage: true });
    note(`ขั้นต่ำ 1,500: ${fmt(a)} || ${fmt(b)} | ขั้นต่ำ ${z}: ${fmt(c)}`);
    await ctx.close();
    expect.soft(blocked(c), 'ขั้นต่ำ 0 = ไม่มีขั้นต่ำ').toBe(false);
    expect.soft(blocked(b), 'หลังลดถึง 1,500 ต้องชำระได้').toBe(false);
  });
  test('TC-MXV2-317 ผู้ขายบังคับเอกสาร ภพ 20 (1469 ไม่มี) สำหรับ ACCUPRIL 2580', async ({ page, browser }) => {
    test.setTimeout(400000);
    const DOC = 'ภพ 20'; // document_types 4 VAT_REGISTRATION — 1469 ไม่มีใน company_document_types (ขย.5 มีแล้ว ใช้ทดสอบไม่ได้)
    const req = async () => (await dbQuery<{ n: number }>('SELECT COUNT(*) n FROM link_require_documents WHERE link_catalog_id=2580 AND document_type_id=4 AND deleted_at IS NULL'))[0].n;
    const ACCU = "ACCUPRIL 10MG.14'S.";
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    const setDoc = async (on: boolean) => {
      await lp.goto(`${LINK}/companies/FcHqAvszFm/product/2580`, { waitUntil: 'networkidle' });
      await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
      await lp.waitForTimeout(1500);
      const cb = lp.locator('.v-input--checkbox').filter({ hasText: DOC }).locator('input');
      if ((await cb.isChecked()) !== on) await lp.locator('.v-input--checkbox').filter({ hasText: DOC }).locator('.v-input--selection-controls__ripple, label').first().click();
      await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
      await lp.waitForTimeout(1200);
      const ok = lp.locator('.v-dialog:visible').getByRole('button', { name: /ตกลง|ยืนยัน/ });
      if (await ok.count()) await ok.first().click();
      await lp.waitForTimeout(2500);
      await lp.reload({ waitUntil: 'networkidle' });
      await lp.waitForTimeout(1500);
      const ui = await lp.locator('.v-input--checkbox').filter({ hasText: DOC }).locator('input').isChecked();
      return `UI ${ui} DB ${await req()}`;
    };
    try {
      const on = await setDoc(true);
      await page.waitForTimeout(8000);
      await new MedExV2Page(page).goto(SHOP_B + 2580);
      const pdp = (await main(page).innerText()).replace(/\s+/g, ' ');
      const pm = pdp.match(/[^.]{0,40}(เอกสาร|ขย)[^.]{0,80}/);
      await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).click();
      await page.waitForTimeout(3000);
      const dlg = (await page.getByRole('dialog').or(page.getByRole('alertdialog')).allInnerTexts()).join(' ').replace(/\s+/g, ' ').slice(0, 300);
      for (const b of ['ตกลง', 'รับทราบ', 'ปิด']) { const x = page.getByRole('dialog').getByRole('button', { name: b }); if (await x.count()) await x.first().click().catch(() => {}); }
      await openCart(page);
      const inCart = ACCU in (await cartLines(page));
      const lab = main(page).getByText('ชำระร้านนี้', { exact: true }).nth(1);
      const box = main(page).locator('label').filter({ hasText: 'ชำระร้านนี้' }).nth(1).locator('input');
      await lab.click();
      await page.waitForTimeout(2000);
      const all = (await main(page).innerText()).replace(/\s+/g, ' ');
      const ticked = await box.isChecked();
      const cm = all.match(/[^.]{0,40}(เอกสาร|ขย)[^.]{0,80}/);
      await page.screenshot({ path: 'results/medex-v2/doc-317.png', fullPage: true });
      // ไปต่อถึงหน้าชำระ (ไม่จ่าย) — ดูว่าระบบบล็อก/แจ้งเอกสารตอนยืนยันไหม
      let pay = '-', payUrl = '-';
      if (ticked) {
        const btn = page.getByRole('button', { name: /^ชำระเงิน 1 ร้าน/ });
        if (await btn.isEnabled().catch(() => false)) await btn.click();
        await page.waitForURL(/\/payment\?/, { timeout: 30_000 }).catch(() => {});
        await page.waitForTimeout(3000);
        payUrl = page.url();
        const pt = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
        const dl = (await page.getByRole('dialog').or(page.getByRole('alertdialog')).allInnerTexts()).join(' ').replace(/\s+/g, ' ');
        pay = `${pt.match(/[^.]{0,60}(เอกสาร|ภพ|ทะเบียนภาษี)[^.]{0,80}/)?.[0] ?? 'ไม่มีข้อความเอกสาร'} | dialog "${dl.slice(0, 200) || '-'}" | ${/ACCUPRIL/.test(pt) ? 'มี ACCUPRIL ในรายการชำระ' : 'ไม่มี ACCUPRIL'} | ปุ่มชำระ ${await page.getByRole('tab', { name: 'โอนผ่านธนาคาร' }).isEnabled().catch(() => false) ? 'ใช้ได้' : 'ใช้ไม่ได้'}`;
        await page.screenshot({ path: 'results/medex-v2/doc-317-pay.png', fullPage: true });
      }
      note(`Arinlink ติ๊ก ${DOC} = ${on} | PDP "${pm ? pm[0] : 'ไม่มีข้อความเอกสาร'}" | กดหยิบ: dialog "${dlg || '-'}" อยู่ในตะกร้า ${inCart} | ตะกร้า "${cm ? cm[0] : 'ไม่มีข้อความเอกสาร'}" ติ๊กชำระร้าน B ${ticked ? 'ได้' : 'ไม่ได้'} | หน้าชำระ ${payUrl} ${pay}`);
      expect(on, 'บันทึกเอกสารที่ต้องใช้ลง DB').toBe('UI true DB 1');
      expect.soft(!!(pm || cm || /เอกสาร/.test(dlg)), 'แจ้งให้ส่งเอกสาร').toBe(true);
      expect.soft(ticked && !(cm || /เอกสาร/.test(dlg)), 'ต้องสั่งไม่ได้จนส่งเอกสาร').toBe(false);
    } finally {
      const off = await setDoc(false);
      await openCart(page);
      const del = main(page).getByRole('button', { name: `ลบ ${ACCU} ออกจากตะกร้า`, exact: true });
      if (await del.count()) { await del.first().click(); await page.waitForTimeout(2000); }
      await openCart(page);
      note(`คืนค่า: เอกสาร ภพ 20 = ${off} | ตะกร้า ${JSON.stringify(await cartLines(page))}`);
      await ctx.close();
    }
  });
});
