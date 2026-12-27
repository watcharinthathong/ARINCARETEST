import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { note, openCart, cartLines, shopTotals, ARC, B } from './cart-helpers.js';
import { LINK, linkPage } from './link-helpers.js';

/**
 * MedEx V2 — TC-243 ตะกร้ามีร่างออเดอร์ไม่ชำระ → หมดอายุ (02:00 หรือ UPDATE expired_at + artisan clear-unpaid-expired-carts ที่อนุมัติแล้ว)
 * ตะกร้า LC-261225-GVLWE (4535): ARC OR-261225-0140 + B OR-261225-0145 (4894, ไม่ชำระ)
 */
const LC = 'LC-261225-GVLWE';
const OR = 'OR-261225-0145';
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const flat = (s: string) => s.replace(/\s+/g, ' ');

test.describe('MedEx V2 · ตะกร้าหมดอายุ', () => {
  useLoggedIn();

  test('TC-MXV2-243 ร่างออเดอร์ไม่ชำระหลังหมดอายุ', async ({ page, browser }) => {
    test.setTimeout(300000);
    const db = await dbQuery<{ s: number; p: string }>('SELECT current_status_id s, payment_status p FROM link_carts WHERE reference_code=?', [LC]);
    const ords = await dbQuery<{ r: string; s: number; p: string; a: number }>('SELECT reference_code r, current_status_id s, payment_status p, is_active a FROM link_orders WHERE link_cart_id=(SELECT id FROM link_carts WHERE reference_code=?)', [LC]);

    // admin → Arinlink → Order Management → Cart
    const actx = await browser.newContext();
    const ap = await actx.newPage();
    await adminLogin(ap, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
    await ap.goto(`${ADMIN}/arinlink/order-management/cart`, { waitUntil: 'networkidle' });
    await ap.waitForTimeout(2000);
    const asearch = ap.locator('input[type=text]:visible, input[type=search]:visible').first();
    if (await asearch.count()) { await asearch.fill(LC); await asearch.press('Enter'); await ap.waitForTimeout(2500); }
    const arow = flat(await ap.locator('tr').filter({ hasText: LC }).first().innerText().catch(() => 'ไม่พบแถว'));
    await ap.screenshot({ path: 'results/medex-v2/exp-243-admin.png', fullPage: true });
    await actx.close();

    // Arinlink ร้าน B → ออเดอร์
    const lctx = await browser.newContext();
    const lp = await linkPage(await lctx.newPage());
    await lp.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
    await lp.waitForTimeout(2500);
    const lsearch = lp.locator('input[type=text]:visible').first();
    if (await lsearch.count()) { await lsearch.fill(OR); await lsearch.press('Enter'); await lp.waitForTimeout(2500); }
    const ltxt = flat(await lp.locator('body').innerText());
    const lrow = ltxt.includes(OR) ? ltxt.slice(ltxt.indexOf(OR) - 40, ltxt.indexOf(OR) + 160) : 'ไม่พบออเดอร์';
    await lp.screenshot({ path: 'results/medex-v2/exp-243-link.png', fullPage: true });
    await lctx.close();

    // MedEx → รายการตะกร้า
    await new MedExV2Page(page).goto('/order-management/cart');
    const tabs = page.getByRole('tablist', { name: 'กรองตามสถานะการชำระเงิน' });
    await tabs.getByRole('tab', { name: /^ทั้งหมด/ }).click();
    await page.waitForTimeout(1500);
    const box = page.getByRole('searchbox', { name: 'ค้นหาประวัติตะกร้าสินค้า' });
    await box.fill(LC);
    await box.press('Enter');
    await page.waitForTimeout(2500);
    const mtxt = flat(await page.getByRole('main').innerText());
    const mrow = mtxt.includes(LC) ? mtxt.slice(mtxt.indexOf(LC) - 20, mtxt.indexOf(LC) + 220) : 'ไม่พบตะกร้า';
    const restore = await page.getByRole('button', { name: /กู้คืนตะกร้า/ }).count();
    await page.screenshot({ path: 'results/medex-v2/exp-243-medex.png', fullPage: true });

    note(`DB ตะกร้า ${JSON.stringify(db)} ออเดอร์ ${JSON.stringify(ords)} | admin "${arow.slice(0, 250)}" | Arinlink "${lrow}" | MedEx "${mrow}" ปุ่มกู้คืน ${restore}`);
    expect(db[0].s, 'DB ตะกร้า EXPIRED').toBe(8);
    expect.soft(arow, 'admin ตะกร้าเป็น EXPIRED/หมดอายุ').toMatch(/EXPIRED|หมดอายุ/i);
    expect.soft(lrow, 'Arinlink ไม่มีออเดอร์ (หรือไม่ใช่ออเดอร์ที่ต้องดำเนินการ)').toBe('ไม่พบออเดอร์');
    expect.soft(mrow, 'MedEx ขึ้นในรายการตะกร้า').not.toBe('ไม่พบตะกร้า');
    expect.soft(mrow, 'MedEx บอกว่าหมดอายุ').toMatch(/หมดอายุ|ยกเลิก|EXPIRED/i);
  });
  test('กู้ตะกร้า LC-261225-GVLWE คืนของผู้ใช้', async ({ page }) => {
    test.setTimeout(200000);
    await new MedExV2Page(page).goto('/order-management/cart');
    await page.getByRole('tablist', { name: 'กรองตามสถานะการชำระเงิน' }).getByRole('tab', { name: /^ทั้งหมด/ }).click();
    const box = page.getByRole('searchbox', { name: 'ค้นหาประวัติตะกร้าสินค้า' });
    await box.fill(LC);
    await box.press('Enter');
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: /กู้คืนตะกร้า/ }).first().click();
    await page.waitForTimeout(2000);
    const dlg = flat((await page.getByRole('dialog').or(page.getByRole('alertdialog')).allInnerTexts()).join(' | '));
    const ok = page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: /กู้ตะกร้าทั้งหมดกลับมา|ยืนยัน|ตกลง/ });
    if (await ok.count()) await ok.last().click();
    await page.waitForTimeout(4000);
    const url = page.url();
    for (const b of ['รับทราบ', 'ตกลง', 'ปิด']) { const x = page.getByRole('dialog').getByRole('button', { name: b }); if (await x.count()) await x.first().click().catch(() => {}); }
    await openCart(page);
    const lines = await cartLines(page);
    const a = await shopTotals(page, ARC), b = await shopTotals(page, B);
    await page.screenshot({ path: 'results/medex-v2/exp-restore.png', fullPage: true });
    const cart = await dbQuery<{ id: number; r: string; s: number; e: Date }>('SELECT id, reference_code r, current_status_id s, expired_at e FROM link_carts WHERE employee_id=2835 ORDER BY id DESC LIMIT 2');
    note(`dialog "${dlg.slice(0, 200)}" → ${url} | ตะกร้า ${JSON.stringify(lines)} ARC ${JSON.stringify(a)} B ${JSON.stringify(b)} | DB ${JSON.stringify(cart)}`);
    expect(lines).toEqual({ "TIFFY DEY TABLETS 4'S": 1, 'เยลลี่นอนหลับ': 1, "BLOPRESS 16MG.7'S.": 30 });
  });
});
