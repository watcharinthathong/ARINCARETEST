import 'dotenv/config';
import { test, expect, type Page, type Browser } from '@playwright/test';
import { useLoggedIn } from './auth.js';
import { main, openCart, cartLines, add, B, B_, N, note, cardText, qty } from './cart-helpers.js';
import { LINK, linkPage, setStock, catQty, setPrice, catPrice, orderSettings, editPromo, promoRow } from './link-helpers.js';
import { ensureAddress, pickAddress, couponCard, addrItem, shipText } from './coupon-helpers.js';
import { writeFileSync, readFileSync } from 'node:fs';
import { adminLogin } from '../../pages/adminLogin.js';
import { dbQuery } from './db.js';
import { MedExV2Page } from '../../pages/MedExV2Page.js';

/**
 * MedEx V2 — เคสหน้าชำระ/ออเดอร์จริงร้าน B (อนุมัติสร้างออเดอร์ + แก้ข้อมูลผู้ขาย 1354)
 * ตะกร้าเดิม ARC: TIFFY TABLETS ×1 + เยลลี่ ×1 (ของผู้ใช้ ห้ามซื้อ/ลบ), B: BLOPRESS ×30
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/e2e-order.spec.ts --project=chromium --workers=1 -g "<TC>"
 */
const ACCU = "ACCUPRIL 10MG.14'S."; // catalog 2580 ฿321 stock 99990
const ORIG = { "TIFFY DEY TABLETS 4'S": 1, 'เยลลี่นอนหลับ': 1, [N.BLO]: 30 };
const flat = (s: string) => s.replace(/\s+/g, ' ');
async function removeLine(page: Page, name: string) {
  await openCart(page);
  const del = main(page).getByRole('button', { name: `ลบ ${name} ออกจากตะกร้า`, exact: true });
  for (let i = 0; i < 3 && (await del.count()); i++) { await del.first().click(); await page.waitForTimeout(2000); await openCart(page); }
}
const dialogs = async (page: Page) => flat((await page.getByRole('dialog').or(page.getByRole('alertdialog')).allInnerTexts()).join(' | '));
/** ติ๊กร้าน B แล้วกด "ชำระเงิน 1 ร้าน" — คืนข้อความ dialog / url (ไม่ชำระ) */
async function toPayment(page: Page) {
  await openCart(page);
  await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${B}` }).check();
  await page.waitForTimeout(2500);
  const btn = page.getByRole('button', { name: /^ชำระเงิน 1 ร้าน/ });
  const enabled = await btn.isEnabled().catch(() => false);
  if (enabled) await btn.click();
  await page.waitForURL(/\/payment\?/, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  return { enabled, dlg: await dialogs(page), url: page.url() };
}

/** แนบสลิปที่หน้า /payment (โอนผ่านธนาคาร) แล้วส่ง — คืน url + ข้อความที่เด้ง */
async function sendSlip(page: Page) {
  await page.getByRole('tab', { name: 'โอนผ่านธนาคาร' }).click();
  await page.getByRole('button', { name: 'แนบหลักฐานการโอน' }).click();
  const d = page.getByRole('dialog', { name: 'แนบหลักฐานการโอนเงิน' });
  await d.getByRole('textbox', { name: 'ชั่วโมง' }).fill('14');
  await d.getByRole('textbox', { name: 'นาที' }).fill('10');
  await d.locator('input[type=file]').setInputFiles('test-data/medex-v2/QA-MXV2-SLIP.png');
  await d.getByRole('button', { name: 'บันทึกข้อมูลสลิป' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('checkbox', { name: 'ข้าพเจ้ายอมรับว่าหลักฐานที่แนบมาถูกต้องทุกประการ' }).check();
  await page.getByRole('button', { name: 'ส่งหลักฐานการโอน' }).click();
  const toasts: string[] = [];
  for (let k = 0; k < 8; k++) { await page.waitForTimeout(800); const x = flat(await page.locator('[role=alert],[role=status],[role=dialog],[role=alertdialog],.toast,[data-sonner-toast]').allInnerTexts().then((a) => a.join(' | '))); if (x && !toasts.includes(x)) toasts.push(x); }
  return { url: page.url(), msg: toasts.join(' || ').slice(0, 600) };
}
/** admin Order Management → Cart: เปลี่ยน LC จาก รอตรวจสอบ → ชำระเงินเเล้ว */
async function approve(browser: Browser, lc: string, memo: string) {
  const ap = await (await browser.newContext()).newPage();
  await adminLogin(ap, process.env.ADMIN_BASE_URL!, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await ap.goto(process.env.ADMIN_BASE_URL + '/arinlink/order-management/cart', { waitUntil: 'networkidle' });
  await ap.getByRole('textbox', { name: /ค้นหา Cart No/ }).fill(lc);
  await ap.keyboard.press('Enter'); await ap.waitForTimeout(3000);
  const row = ap.getByRole('row').filter({ hasText: lc }).first();
  const before = flat(await row.innerText());
  await row.getByRole('button', { name: /รอตรวจสอบ/ }).click();
  await ap.locator('.dropdown-menu:visible').getByText('ชำระเงินเเล้ว').click();
  const m = ap.locator('.modal:visible').filter({ hasText: 'เปลี่ยนสถานะการชำระเงิน' });
  await expect(m).toBeVisible();
  await m.locator('textarea, input[type=text]').first().fill(`QA-MXV2 อนุมัติสลิปทดสอบ (${memo})`).catch(() => {});
  await m.getByRole('button', { name: 'บันทึก' }).click();
  await ap.waitForTimeout(3000);
  const after = flat(await ap.getByRole('row').filter({ hasText: lc }).first().innerText());
  await ap.context().close();
  return { before, after };
}
/** ชำระร้าน B ทั้งการ์ด: หน้าชำระ → สลิป → admin อนุมัติ — คืน cart/order id, ข้อความหน้าชำระ */
async function buyB(page: Page, browser: Browser, memo: string) {
  const p = await toPayment(page);
  expect(p.url, 'ไปหน้าชำระได้').toMatch(/\/payment\?/);
  const u = new URL(p.url);
  const c = Number(u.searchParams.get('c')), o = Number(u.searchParams.get('o'));
  const pay = flat(await main(page).innerText());
  await page.screenshot({ path: `results/medex-v2/buy-${o}.png`, fullPage: true });
  const s = await sendSlip(page);
  const [{ reference_code: lc }] = await dbQuery<{ reference_code: string }>('select reference_code from link_carts where id=?', [c]);
  const ad = await approve(browser, lc, memo);
  return { c, o, lc, pay: pay.slice(pay.indexOf('รายการที่ต้องชำระ'), pay.indexOf('100% Secure')), slip: s, admin: ad.after };
}
/** Arinlink ร้าน B → เปิด modal ออเดอร์ → ข้อความ */
async function linkOrder(browser: Browser, ref: string) {
  const ctx = await browser.newContext();
  const lp = await linkPage(await ctx.newPage());
  await lp.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
  await lp.waitForTimeout(2500);
  const ls = lp.locator('input[type=text]:visible').first();
  await ls.fill(ref); await ls.press('Enter'); await lp.waitForTimeout(3000);
  await lp.getByRole('row').filter({ hasText: ref }).first().getByText('ดูข้อมูลและแก้ไข').click();
  await lp.waitForTimeout(4000);
  const md = lp.locator('.v-dialog--active, [role=dialog]').filter({ hasText: ref }).last();
  const t = flat(await md.innerText());
  await ctx.close();
  return t.slice(t.indexOf('# Reference code'));
}
const ledgerOf = async (cart: number) => dbQuery<{ points: string; balance_after: string }>("SELECT points, balance_after FROM company_point_ledger WHERE company_id=1469 AND reference_type='order' AND reference_id=?", [cart]);

test.describe('MedEx V2 · หน้าชำระ/ออเดอร์', () => {
  useLoggedIn();
  test.describe.configure({ mode: 'default' });

  test('TC-MXV2-306 ผู้ขายลดสต็อกเหลือสั่งได้ 5 ขณะตะกร้ามี 10', async ({ page, browser }) => {
    test.setTimeout(400000);
    const orig = await catQty(2580);
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    try {
      await add(page, 2580, 10);
      await openCart(page);
      const st = await setStock(lp, 2580, { avail: 5 });
      await page.waitForTimeout(8000);
      await openCart(page);
      await page.waitForTimeout(1500);
      const d0 = await dialogs(page);
      for (const b of ['รับทราบ', 'ตกลง', 'ปิด']) { const x = page.getByRole('dialog').getByRole('button', { name: b }); if (await x.count()) await x.first().click().catch(() => {}); }
      const t = await cardText(page);
      const i = t.indexOf('ACCUPRIL');
      const lines = await cartLines(page);
      const p = await toPayment(page);
      const body = flat(await page.locator('body').innerText());
      const j = body.indexOf('ACCUPRIL');
      await page.screenshot({ path: 'results/medex-v2/stk-306.png', fullPage: true });
      note(`ตั้งสต็อก ${st.set} (จอง ${st.reserved}, สั่งได้ 5) | เปิดตะกร้า dialog "${d0.slice(0, 200)}" | การ์ด "${t.slice(i, i + 160)}" จำนวนในตะกร้า ${lines[ACCU]} | กดชำระ: ปุ่ม ${p.enabled ? 'กดได้' : 'กดไม่ได้'} dialog "${p.dlg.slice(0, 200)}" → ${p.url} "${j < 0 ? '-' : body.slice(j, j + 120)}"`);
      // สต็อกถูกจองตอนหยิบลงตะกร้า (จำนวนจองรวม 10 ของเรา) และ Arinlink ห้ามตั้งคงเหลือต่ำกว่าจำนวนจอง
      // → ลดสต็อกจนตะกร้าเกินไม่ได้ ของ 10 ชิ้นในตะกร้ายังเป็นของเรา ชำระได้โดยไม่ขายเกิน
      expect(st.reserved, 'จำนวนจองรวมของในตะกร้าเรา').toBeGreaterThanOrEqual(10);
      expect(p.url, 'ของที่จองไว้แล้วยังชำระได้').toMatch(/\/payment\?/);
      expect(body).toMatch(/ACCUPRIL 10MG\.14'S\. x10/);
    } finally {
      if ((await catQty(2580)) !== orig) await setStock(lp, 2580, orig);
      await removeLine(page, ACCU);
      const lines = await cartLines(page);
      note(`คืนค่า: 2580 สต็อก ${await catQty(2580)} | ตะกร้า ${JSON.stringify(lines)}`);
      await ctx.close();
      expect(lines).toEqual(ORIG);
    }
  });
  /** เฟส 1: เตรียมตะกร้า B ส่งเชียงใหม่ + ราคา 2580 เปลี่ยน (296) + ถอด KERRY (316) + คูปอง AREA → ไปหน้าชำระ (ยังไม่จ่าย) — รันซ้ำได้ */
  test('เตรียมออเดอร์ E2E ถึงหน้าชำระ', async ({ page, browser }) => {
    test.setTimeout(600000);
    const CM = 'QA-MXV2-ADDR-CM';
    let pops = 0;
    const popTxt: string[] = [];
    await page.addLocatorHandler(page.getByRole('dialog', { name: 'ราคาสินค้าเปลี่ยนแปลง' }), async (d) => {
      pops++;
      if (pops === 1) { popTxt.push(flat(await d.innerText())); await page.screenshot({ path: 'results/medex-v2/e2e-price.png' }); }
      await d.getByRole('button', { name: 'รับทราบ' }).click();
    });
    const open = async () => { await openCart(page); return popTxt.join(''); };
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    const s0 = await orderSettings(lp, { carriers: { KERRY: false } });
    let pc = await open();
    let lines = await cartLines(page);
    if (!lines[ACCU]) {
      await add(page, 2580, 2);
      await setPrice(lp, 2580, '8852655136021', 330);
      await page.waitForTimeout(8000);
      pc = await open();
    }
    if (!lines[N.STERON]) await add(page, 1220, 3);
    if (!lines[N.TIFFY]) await add(page, 1219, 2, 'BX');
    await ctx.close();
    await ensureAddress(page, CM, 'เชียงใหม่');
    await open();
    await pickAddress(page, CM);
    await open();
    if ((await cartLines(page))[N.BLO] !== 40) await qty(page, N.BLO, 40);
    lines = await cartLines(page);
    const before = await B_(page);
    const cp = await couponCard(page, 'QA-MXV2-CP-AREA', true);
    const withCp = await B_(page);
    const cartTxt = await cardText(page);
    await page.screenshot({ path: 'results/medex-v2/e2e-cart.png', fullPage: true });
    const p = await toPayment(page);
    const body = flat(await page.locator('body').innerText());
    await page.screenshot({ path: 'results/medex-v2/e2e-payment.png', fullPage: true });
    const u = new URL(p.url);
    writeFileSync('results/medex-v2/e2e-state.json', JSON.stringify({ c: u.searchParams.get('c'), o: u.searchParams.get('o'), s0, lines, before, withCp }, null, 1));
    note(`dialog ราคาเด้ง ${pops} ครั้ง | ตั้งค่าเดิม ${JSON.stringify(s0)} | dialog ราคา "${pc.slice(0, 300)}" | ตะกร้า ${JSON.stringify(lines)} | B ${JSON.stringify(before)} | คูปอง ${JSON.stringify(cp).slice(0, 200)} → ${JSON.stringify(withCp)}`);
    note(`การ์ด B "${cartTxt.slice(0, 900)}"`);
    note(`หน้าชำระ ${p.url} ปุ่ม ${p.enabled} dialog "${p.dlg.slice(0, 150)}" | "${body.slice(0, 2500)}"`);
  });
  /** เฟส 2: อยู่หน้าชำระ → ผู้ขายเพิ่มขั้นต่ำ ฿2,000 (313) → ส่งสลิป → คืนขั้นต่ำ → (ถ้าถูกบล็อกส่งใหม่) → admin อนุมัติ */
  test('ชำระออเดอร์ E2E ด้วยสลิป + admin อนุมัติ', async ({ page, browser }) => {
    test.setTimeout(600000);
    const st = JSON.parse(readFileSync('results/medex-v2/e2e-state.json', 'utf8'));
    const payUrl = `/payment?c=${st.c}&t=false&o=${st.o}`;
    const slip = () => sendSlip(page);
    const ordRow = async () => (await dbQuery('select id,reference_code,payment_status,current_status_id,net_amount,is_active from link_orders where id=?', [st.o]))[0];
    const [paid0] = await dbQuery<{ n: number }>('select count(*) n from link_payment_offlines where link_cart_id=?', [st.c]);
    if (!paid0.n) {
      await new MedExV2Page(page).goto(payUrl);
      await page.waitForTimeout(2500);
      const ctx = await browser.newContext();
      const lp = await linkPage(await ctx.newPage());
      let r1: { url: string; msg: string } = { url: '', msg: '' }, r2, o1;
      try {
        await orderSettings(lp, { min: '2000' });
        r1 = await slip();
        await page.screenshot({ path: 'results/medex-v2/e2e-313.png', fullPage: true });
        o1 = await ordRow();
      } finally {
        const back = await orderSettings(lp, { min: '300' });
        note(`คืนขั้นต่ำ → ${JSON.stringify(back)}`);
        await ctx.close();
      }
      note(`313: ขั้นต่ำ 2,000 ตอนอยู่หน้าชำระ → ส่งสลิป url ${r1.url} ข้อความ "${r1.msg}" | DB order ${JSON.stringify(o1)}`);
      const [pay] = await dbQuery<{ n: number }>('select count(*) n from link_payment_offlines where link_cart_id=?', [st.c]).catch(() => [{ n: -1 }]);
      note(`payment rows ${JSON.stringify(pay)}`);
      if (!pay.n) {
        await new MedExV2Page(page).goto(payUrl);
        await page.waitForTimeout(2500);
        r2 = await slip();
        note(`ส่งสลิปรอบ 2 (ขั้นต่ำ 300) url ${r2.url} "${r2.msg}"`);
      }
    }
    await new MedExV2Page(page).goto(payUrl);
    await page.waitForTimeout(3000);
    note(`หน้าชำระหลังส่งสลิป "${flat(await main(page).innerText()).slice(0, 700)}"`);
    await page.screenshot({ path: 'results/medex-v2/e2e-paid.png', fullPage: true });
    const [cart] = await dbQuery<{ reference_code: string }>('select reference_code from link_carts where id=?', [st.c]);
    const ad = await approve(browser, cart.reference_code, 'TC-227/286/389');
    note(`admin ก่อนอนุมัติ "${ad.before}"`);
    note(`admin หลังอนุมัติ "${ad.after}"`);
    note(`DB หลังอนุมัติ ${JSON.stringify(await ordRow())} cart ${cart.reference_code}`);
  });
  /** เฟส 3: เทียบ OR-261225-0146 ใน MedEx / admin / Arinlink (227, 228, 286, 389, 296, 316) */
  test('เทียบออเดอร์ E2E 3 ระบบ', async ({ page, browser }) => {
    test.setTimeout(400000);
    const OR = 'OR-261225-0146', LC = 'LC-261225-GVLWE', OID = 4895;
    await new MedExV2Page(page).goto('/order-management/order');
    await page.waitForTimeout(3000);
    const list = flat(await main(page).innerText());
    const k = list.indexOf(OR);
    note(`MedEx รายการ "${k < 0 ? 'ไม่พบ' : list.slice(Math.max(0, k - 150), k + 250)}"`);
    await new MedExV2Page(page).goto(`/order-management/order/${OID}`);
    await page.waitForTimeout(3000);
    note(`MedEx รายละเอียด "${flat(await main(page).innerText()).slice(0, 1800)}"`);
    await page.screenshot({ path: 'results/medex-v2/e2e-medex.png', fullPage: true });
    await openCart(page);
    note(`ตะกร้าหลังชำระ ${JSON.stringify(await cartLines(page))}`);

    const ap = await (await browser.newContext()).newPage();
    await adminLogin(ap, process.env.ADMIN_BASE_URL!, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
    await ap.goto(process.env.ADMIN_BASE_URL + '/arinlink/order-management/cart', { waitUntil: 'networkidle' });
    await ap.getByRole('textbox', { name: /ค้นหา Cart No/ }).fill(LC);
    await ap.keyboard.press('Enter'); await ap.waitForTimeout(3000);
    const row = ap.getByRole('row').filter({ hasText: LC }).first();
    const [pop] = await Promise.all([ap.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), row.getByText('ดูรายละเอียด').click()]);
    const dp = pop ?? ap;
    await dp.waitForLoadState('networkidle').catch(() => {});
    await dp.waitForTimeout(3000);
    note(`admin รายละเอียด ${dp.url()} "${flat(await dp.locator('body').innerText()).slice(0, 2500)}"`);
    await dp.screenshot({ path: 'results/medex-v2/e2e-admin.png', fullPage: true });
    await ap.context().close();

    const lctx = await browser.newContext();
    const lp = await linkPage(await lctx.newPage());
    await lp.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
    await lp.waitForTimeout(2500);
    const ls = lp.locator('input[type=text]:visible').first();
    await ls.fill(OR); await ls.press('Enter'); await lp.waitForTimeout(3000);
    const lt = flat(await lp.locator('body').innerText());
    note(`Arinlink รายการ "${lt.includes(OR) ? lt.slice(lt.indexOf(OR) - 60, lt.indexOf(OR) + 250) : 'ไม่พบ'}"`);
    await lp.getByRole('row').filter({ hasText: OR }).first().getByText('ดูข้อมูลและแก้ไข').click();
    await lp.waitForTimeout(4000);
    { const md = lp.locator('.v-dialog--active, [role=dialog]').filter({ hasText: OR }).last(); const dt = flat(await md.innerText()); await md.evaluate((e) => { const sc = e.querySelector('.v-card__text') ?? e; sc.scrollTop = 99999; }).catch(() => {}); await lp.waitForTimeout(800); await lp.screenshot({ path: 'results/medex-v2/e2e-link2.png' }); note(`Arinlink รายละเอียด ${lp.url()} "${dt.slice(0, 3000)}"`); }
    await lp.screenshot({ path: 'results/medex-v2/e2e-link.png', fullPage: true });
    await lctx.close();
  });
  /** คืนค่าหลังออเดอร์ E2E: ราคา 2580 = 321, KERRY เปิด, ขั้นต่ำ 300, ที่อยู่ HOME + ลบ CM, ตะกร้า B BLOPRESS ×30 */
  test('คืนค่าหลังออเดอร์ E2E', async ({ page, browser }) => {
    test.setTimeout(400000);
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    await setPrice(lp, 2580, '8852655136021', 321);
    const s1 = await orderSettings(lp, { min: '300', carriers: { KERRY: true } });
    await ctx.close();
    await openCart(page);
    const HOME = '12 เลียบทางด่วนดาวคะนอง c';
    if (!(await shipText(page)).includes(HOME)) await pickAddress(page, HOME);
    await new MedExV2Page(page).goto('/address');
    await page.waitForTimeout(1500);
    page.on('dialog', (d) => d.accept());
    const del = addrItem(page, 'QA-MXV2-ADDR-CM').getByRole('button', { name: /^ลบที่อยู่/ });
    for (let k = await del.count(); k > 0; k = await del.count()) { await del.first().click(); await page.waitForTimeout(2000); }
    await openCart(page);
    if (!(await cartLines(page))[N.BLO]) await add(page, 3107, 30);
    await openCart(page);
    const lines = await cartLines(page);
    const pt = flat(await page.locator('header, body').first().innerText()).match(/MedEx Super · ([\d,.]+) pt/)?.[1];
    note(`คืนค่า: ราคา 2580 ${await catPrice(2580)} | ตั้งค่า ${JSON.stringify(s1)} | ที่อยู่ "${(await shipText(page)).slice(0, 80)}" | ตะกร้า ${JSON.stringify(lines)} | แต้ม ${pt}`);
    expect(lines).toEqual(ORIG);
  });
  /** ORDP −10% (สูงสุด ฿200) แทน ORDB: เฉลี่ยส่วนลดลงบรรทัด + ฐาน VAT หลังส่วนลด เทียบ 4 ที่ (V2 ไม่มีสินค้าไม่มี VAT — VAT 7% ทั้งออเดอร์) */
  test('TC-MXV2-265 โปรท้ายบิล % + VAT เฉลี่ยลงบรรทัด', async ({ page, browser }) => {
    test.setTimeout(900000);
    page.on('dialog', (d) => d.accept());
    await page.addLocatorHandler(page.getByRole('dialog', { name: 'ราคาสินค้าเปลี่ยนแปลง' }), async (d) => { await d.getByRole('button', { name: 'รับทราบ' }).click(); });
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    try {
      await editPromo(lp, 443, { active: false });
      await editPromo(lp, 444, { active: true });
      await page.waitForTimeout(5000);
      await add(page, 2580, 3);
      await add(page, 1220, 3);
      await openCart(page);
      const lines = await cartLines(page);
      const b = await B_(page);
      const card = await cardText(page);
      await page.screenshot({ path: 'results/medex-v2/vat-265-cart.png', fullPage: true });
      note(`ตะกร้า ${JSON.stringify(lines)} | B ${JSON.stringify(b)} | การ์ด "${card.slice(0, 700)}"`);
      const r = await buyB(page, browser, 'TC-265');
      note(`หน้าชำระ "${r.pay}" | สลิป ${r.slip.url} | admin "${r.admin}"`);
      const [o] = await dbQuery<Record<string, number>>('select reference_code,total_amount,promotion_discount_amount,coupon_discount_amount,net_amount,tax_amount,total_shipping_fee,payment_status from link_orders where id=?', [r.o]);
      const det = await dbQuery<Record<string, number>>('select product_name,quantity,price_per_unit,total_amount,discount_amount,net_amount,promotion_prorated_discount_amount p from link_order_details where link_order_id=? and deleted_at is null', [r.o]);
      const sumP = Math.round(det.reduce((x, d) => x + Number(d.p), 0) * 100) / 100;
      note(`DB order ${JSON.stringify(o)} | details ${JSON.stringify(det)} | ผลรวม prorate ${sumP}`);
      await new MedExV2Page(page).goto(`/order-management/order/${r.o}`);
      await page.waitForTimeout(3000);
      const mt = flat(await main(page).innerText());
      note(`MedEx "${mt.slice(mt.indexOf('รายการสินค้า'), mt.indexOf('พบปัญหา'))}"`);
      await page.screenshot({ path: 'results/medex-v2/vat-265-medex.png', fullPage: true });
      const lt = await linkOrder(browser, String(o.reference_code));
      note(`Arinlink "${lt.slice(0, 1500)}"`);
      const net = Number(o.net_amount);
      const exVat = Math.round((net / 1.07) * 100) / 100;
      expect(Number(o.promotion_discount_amount), 'ORDP 10% ของยอดหลังส่วนลดรายตัว').toBeCloseTo(Math.min(200, (Number(o.total_amount)) * 0.1), 1);
      expect(sumP, 'เฉลี่ยส่วนลดลงบรรทัดรวม = ส่วนลดโปร').toBeCloseTo(Number(o.promotion_discount_amount), 2);
      expect(Number(o.tax_amount), 'VAT = สุทธิ − สุทธิ/1.07').toBeCloseTo(Math.round((net - exVat) * 100) / 100, 2);
      expect.soft(mt).toContain(net.toLocaleString('en-US', { minimumFractionDigits: 2 }));
      expect.soft(lt, 'Arinlink ยอดสุทธิตรง').toContain(`ยอดสุทธิ ${net.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
      expect.soft(lt, 'Arinlink ภาษีตรง').toContain(`ภาษี ${Number(o.tax_amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
    } finally {
      await editPromo(lp, 444, { active: false });
      await editPromo(lp, 443, { active: true });
      await ctx.close();
      await openCart(page);
      if (!(await cartLines(page))[N.BLO]) await add(page, 3107, 30);
      await openCart(page);
      const lines = await cartLines(page);
      note(`คืนค่า: 443 ${(await promoRow(443)).active} 444 ${(await promoRow(444)).active} | ตะกร้า ${JSON.stringify(lines)}`);
      expect(lines).toEqual(ORIG);
    }
  });

  /** แต้มตามยอด ฿99.99 / 100 / 199.99 / 1,000.50 (ไม่มีส่วนลด): ปิด ORDB, ขั้นต่ำ 0, ใช้ ACCUPRIL ×1 ตั้งราคาตามยอด */
  test('TC-MXV2-336 แต้มตามขอบยอด', async ({ page, browser }) => {
    test.setTimeout(1800000);
    page.on('dialog', (d) => d.accept());
    await page.addLocatorHandler(page.getByRole('dialog', { name: 'ราคาสินค้าเปลี่ยนแปลง' }), async (d) => { await d.getByRole('button', { name: 'รับทราบ' }).click(); });
    const ctx = await browser.newContext();
    const lp = await linkPage(await ctx.newPage());
    const res: string[] = [];
    const got: number[] = [];
    try {
      await editPromo(lp, 443, { active: false });
      await orderSettings(lp, { min: '0' });
      await removeLine(page, N.BLO);
      for (const v of [99.99, 100, 199.99, 1000.5]) {
        await setPrice(lp, 2580, '8852655136021', v);
        await page.waitForTimeout(3000);
        await add(page, 2580, 1);
        await openCart(page);
        const b = await B_(page);
        const ct = flat(await main(page).innerText());
        const hint = ct.match(/[^ ]*\s?[\d,.]+\s?(แต้ม|คะแนน|pt)[^ ]*/g)?.join(' ; ') ?? '-';
        const r = await buyB(page, browser, `TC-336 ฿${v}`);
        const ph = r.pay.match(/[\d,.]+\s?(แต้ม|คะแนน)/g)?.join(' ; ') ?? '-';
        await page.waitForTimeout(3000);
        const [o] = await dbQuery<{ reference_code: string; net_amount: number; total_shipping_fee: number }>('select reference_code,net_amount,total_shipping_fee from link_orders where id=?', [r.o]);
        const led = await ledgerOf(r.c);
        const pts = led.reduce((x, l) => x + Number(l.points), 0);
        got.push(pts);
        res.push(`฿${v}: ${o.reference_code} B ${JSON.stringify(b)} สุทธิ ${o.net_amount} ค่าส่ง ${o.total_shipping_fee} | ตะกร้าบอกแต้ม "${hint}" หน้าชำระ "${ph}" | ledger ${JSON.stringify(led)}`);
        note(res[res.length - 1]);
      }
    } finally {
      await setPrice(lp, 2580, '8852655136021', 321);
      await orderSettings(lp, { min: '300' });
      await editPromo(lp, 443, { active: true });
      await ctx.close();
      await openCart(page);
      if (!(await cartLines(page))[N.BLO]) await add(page, 3107, 30);
      await openCart(page);
      const lines = await cartLines(page);
      note(`คืนค่า: 2580 ฿${await catPrice(2580)} 443 ${(await promoRow(443)).active} | ตะกร้า ${JSON.stringify(lines)} | ยอดแต้ม ${(await dbQuery<{ balance: string }>('SELECT balance FROM company_point_balances WHERE company_id=1469'))[0].balance}`);
      expect(lines).toEqual(ORIG);
    }
    expect(got, 'floor(ยอด/100)×3').toEqual([0, 3, 3, 30]);
  });
});
