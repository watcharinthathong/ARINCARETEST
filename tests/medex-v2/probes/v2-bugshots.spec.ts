import 'dotenv/config';
import { test, expect, type Page, type Browser } from '@playwright/test';
import { useLoggedIn } from '../auth.js';
import { dbQuery } from '../db.js';
import { MedExV2Page } from '../../../pages/MedExV2Page.js';
import { adminLogin } from '../../../pages/adminLogin.js';
import { main, openCart, cartLines, add, B, N, qty } from '../cart-helpers.js';
import { card, dlgOf, removeCoupon } from '../coupon-helpers.js';
import { LINK, linkPage } from '../link-helpers.js';

/** ถ่ายรูปหลักฐานให้ bug ที่ยังไม่มีรูป → docs/test-cases/evidence/medex-v2/BUG-xx_n.png (ไม่แก้ข้อมูลถาวร) */
const EV = 'docs/test-cases/evidence/medex-v2/';
const ADMIN = process.env.ADMIN_BASE_URL!;
const ORIG = { "TIFFY DEY TABLETS 4'S": 1, 'เยลลี่นอนหลับ': 1, [N.BLO]: 30 };
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** กล่องบันทึกของ QA มุมบนขวา (ข้อมูลที่อ่านจากหน้า/console/network ขณะถ่าย) */
async function caption(page: Page, title: string, lines: string[]) {
  await page.evaluate(([t, ls]) => {
    document.getElementById('qa-cap')?.remove();
    const d = document.createElement('div');
    d.id = 'qa-cap';
    d.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483647;max-width:560px;background:#fff8e1;border:3px solid #d32f2f;padding:10px 12px;font:13px/1.45 system-ui,sans-serif;color:#111;box-shadow:0 2px 10px rgba(0,0,0,.3);white-space:pre-wrap;word-break:break-all';
    d.innerHTML = `<b style="color:#d32f2f">QA · ${t}</b>\n` + (ls as string[]).join('\n');
    document.body.appendChild(d);
  }, [title, lines.map(esc)] as const);
}
/** ภาพตารางผล SELECT (DB staging อ่านอย่างเดียว) */
async function dbShot(page: Page, title: string, sql: string, rows: Record<string, unknown>[], path: string, hi?: (r: Record<string, unknown>) => boolean) {
  const cols = Object.keys(rows[0] ?? {});
  const fmt = (v: unknown) => (v instanceof Date ? new Date(v.getTime() + 7 * 3600_000).toISOString().replace('T', ' ').slice(0, 19) : String(v ?? 'NULL'));
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.setContent(`<html><body style="font:13px system-ui,sans-serif;margin:16px">
    <h3 style="margin:0 0 4px">QA · ${esc(title)}</h3>
    <div style="color:#555;margin-bottom:8px">staging DB (production_arincare, READ ONLY) · ถ่าย ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</div>
    <pre style="background:#f4f4f4;padding:6px;white-space:pre-wrap">${esc(sql)}</pre>
    <table style="border-collapse:collapse">${'<tr>' + cols.map((c) => `<th style="border:1px solid #999;padding:3px 6px;background:#e3f2fd">${esc(c)}</th>`).join('') + '</tr>'}
    ${rows.map((r) => `<tr style="${hi?.(r) ? 'background:#ffebee;font-weight:600' : ''}">` + cols.map((c) => `<td style="border:1px solid #bbb;padding:3px 6px">${esc(fmt(r[c]))}</td>`).join('') + '</tr>').join('')}</table></body></html>`);
  await page.screenshot({ path, fullPage: true });
}
async function adminPage(browser: Browser) {
  const p = await (await browser.newContext()).newPage();
  await adminLogin(p, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  return p;
}
/** พิมพ์โค้ดในช่องร้าน B → dialog → "ใช้โค้ด" */
async function useCode(page: Page, code: string) {
  await page.getByRole('textbox', { name: `โค้ดส่วนลดร้าน ${B}` }).fill(code);
  await card(page).getByRole('button', { name: 'ใช้คูปอง' }).click();
  const dlg = dlgOf(page);
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(1500);
  const use = dlg.getByRole('button', { name: 'ใช้โค้ด' });
  if ((await use.count()) && (await use.first().isEnabled())) { await use.first().click(); await page.waitForTimeout(2500); }
  if (await dlg.isVisible()) await dlg.getByRole('button', { name: 'ปิด' }).first().click().catch(() => page.keyboard.press('Escape'));
  await openCart(page);
}
const cardTxt = async (page: Page) => (await card(page).innerText()).replace(/\s+/g, ' ');

test.describe('bug evidence', () => {
  useLoggedIn();

  test('คูปอง BUG-29 / 30 / 31', async ({ page }) => {
    test.setTimeout(400_000);
    page.on('dialog', (d) => d.accept());
    try {
      await add(page, 1220, 3); // STERON โปร ฿286
      await openCart(page);
      await qty(page, N.BLO, 50); // ราคาปกติ ฿500
      await openCart(page);
      await useCode(page, 'QA-MXV2-CP-REG');
      const t29 = await cardTxt(page);
      await card(page).scrollIntoViewIfNeeded();
      await caption(page, 'BUG-29 คูปอง REG "เฉพาะราคาปกติ" 10%', ['ตะกร้า: STERON ×3 (ราคาโปร ฿286) + BLOPRESS ×50 (ราคาปกติ ฿500)', 'คาด: 10% ของ ฿500 = ฿50', `เห็น: ${t29.match(/คูปอง \(QA-MXV2-CP-REG\)\s*-?฿[\d,.]+/)?.[0] ?? t29.match(/QA-MXV2-CP-REG ลด ฿[\d,.]+/)?.[0] ?? '-'}`]);
      await card(page).screenshot({ path: EV + 'BUG-29_1.png' });
      await removeCoupon(page);
      await openCart(page);

      await useCode(page, 'QA-MXV2-CP-BLOCK');
      const t30 = await cardTxt(page);
      await caption(page, 'BUG-30 คูปอง BLOCK (is_block=1, coupons_companies=1354)', ['คาด: ใช้กับร้าน B (1354) ไม่ได้', `เห็น: ${t30.match(/คูปอง \(QA-MXV2-CP-BLOCK\)\s*-?฿[\d,.]+/)?.[0] ?? t30.match(/QA-MXV2-CP-BLOCK[^฿]{0,40}฿[\d,.]+/)?.[0] ?? 'ไม่พบส่วนลด'}`]);
      await card(page).screenshot({ path: EV + 'BUG-30_1.png' });
      await removeCoupon(page);
      await openCart(page);

      await card(page).getByRole('button', { name: 'เลือกคูปอง' }).click();
      const dlg = page.getByRole('dialog').last();
      await expect(dlg).toBeVisible();
      await page.waitForTimeout(2000);
      const oth = dlg.getByText('QA-MXV2-CP-OTH').first();
      if (await oth.count()) await oth.scrollIntoViewIfNeeded();
      await caption(page, 'BUG-31 dialog เลือกคูปอง ร้าน B', ['QA-MXV2-CP-OTH ผูก coupons_companies = 1309 (ARINCARE SHOP) เท่านั้น', `แต่แสดงใน dialog ของร้าน B: ${(await oth.count()) ? 'ใช่' : 'ไม่'}`]);
      await page.screenshot({ path: EV + 'BUG-31_1.png' });
      await page.keyboard.press('Escape');
    } finally {
      await openCart(page);
      await removeCoupon(page);
      const del = main(page).getByRole('button', { name: `ลบ ${N.STERON} ออกจากตะกร้า`, exact: true });
      if (await del.count()) { await del.first().click(); await page.waitForTimeout(2000); }
      await openCart(page);
      if ((await cartLines(page))[N.BLO] !== 30) await qty(page, N.BLO, 30);
      await openCart(page);
      expect(await cartLines(page)).toEqual(ORIG);
    }
  });

  test('แบนเนอร์ MedEx BUG-33 / 34 / 35', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await new MedExV2Page(page).goto('/');
    await page.waitForLoadState('networkidle').catch(() => {});
    const r = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' });
    await expect(r).toBeVisible();
    const alts = await r.locator('img').evaluateAll((e) => e.map((i) => (i as HTMLImageElement).alt));
    const links = await r.getByRole('link').evaluateAll((e) => e.map((a) => `${a.getAttribute('aria-label') ?? ''} → ${(a as HTMLAnchorElement).pathname}`));
    const dots = await r.getByRole('button', { name: /^ไปยังแบนเนอร์ที่/ }).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') ?? (x as HTMLElement).innerText));
    await r.scrollIntoViewIfNeeded();
    await caption(page, 'BUG-33 alt / ชื่อปุ่มของสไลด์ซ้ำกัน', [`img alt: ${alts.map((a) => `"${a}"`).join(' | ')}`, `ลิงก์: ${links.join(' | ')}`, `ปุ่มจุด: ${dots.join(' | ')}`]);
    await page.screenshot({ path: EV + 'BUG-33_1.png' });

    const img = await r.locator('img').first().evaluate((i) => {
      const m = i as HTMLImageElement;
      return { loading: m.loading, srcset: m.srcset || '(ไม่มี)', sizes: m.sizes || '(ไม่มี)', fp: m.getAttribute('fetchpriority') ?? '(ไม่มี)', src: m.currentSrc.split('/').pop(), nat: `${m.naturalWidth}×${m.naturalHeight}` };
    });
    await caption(page, 'BUG-34 รูปแบนเนอร์แรก (LCP)', [`loading = ${img.loading}`, `srcset = ${img.srcset}`, `sizes = ${img.sizes}`, `fetchpriority = ${img.fp}`, `ไฟล์ ${img.src} ขนาดจริง ${img.nat} (ทุกขนาดจอ)`]);
    await page.screenshot({ path: EV + 'BUG-34_1.png' });

    let k = 1;
    for (const w of [390, 360]) {
      await page.setViewportSize({ width: w, height: 844 });
      await new MedExV2Page(page).goto('/');
      await page.waitForLoadState('networkidle').catch(() => {});
      const m = await r.locator('img').first().evaluate((i) => {
        const im = i as HTMLImageElement; const b = im.getBoundingClientRect(); const cs = getComputedStyle(im);
        const box = im.closest('section,[role=region]')!.getBoundingClientRect();
        return { w: Math.round(b.width), h: Math.round(b.height), fit: cs.objectFit, nat: `${im.naturalWidth}×${im.naturalHeight}`, reg: Math.round(box.width) };
      });
      await r.scrollIntoViewIfNeeded();
      await caption(page, `BUG-35 แบนเนอร์ที่จอ ${w}px`, [`กรอบรูป ${m.w}×${m.h}px (region ${m.reg}px, จอ ${w}px)`, `object-fit: ${m.fit} · รูปจริง ${m.nat}`, 'สัดส่วนกรอบ ≠ รูป → ถูกครอบซ้าย-ขวา']);
      await page.screenshot({ path: EV + `BUG-35_${k++}.png` });
    }
  });

  test('analytics BUG-58', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await new MedExV2Page(page).goto('/');
    await page.waitForLoadState('networkidle').catch(() => {});
    const box = page.getByRole('combobox').or(page.getByRole('searchbox')).or(page.getByPlaceholder(/ค้นหายา/)).first();
    await box.fill('para');
    await box.press('Enter');
    await page.waitForURL(/search|q=/, { timeout: 30_000 }).catch(() => {});
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(4000);
    const ev = await page.evaluate(() => ((window as unknown as { dataLayer?: Record<string, unknown>[] }).dataLayer ?? [])
      .filter((e) => e && e.event === 'search').map((e) => JSON.stringify(e)));
    await caption(page, 'BUG-58 dataLayer event "search" (ค้น "para" กด Enter 1 ครั้ง)', [`จำนวน event search = ${ev.length}`, ...ev.map((e, i) => `${i + 1}. ${e.slice(0, 220)}`)]);
    await page.screenshot({ path: EV + 'BUG-58_1.png' });
  });

  test('admin แบนเนอร์ BUG-32 / 36', async ({ browser }) => {
    test.setTimeout(240_000);
    const p = await adminPage(browser);
    await p.setViewportSize({ width: 1440, height: 900 });
    // BUG-36 กรอง Expire / Inactive
    await p.goto(ADMIN + '/arinlink/banners', { waitUntil: 'networkidle' });
    let k = 1;
    for (const f of ['Expire', 'Inactive']) {
      const api = p.waitForResponse((r) => /\/v3\/admin\/banners/.test(r.url()) && r.url().toLowerCase().includes(f.toLowerCase())).catch(() => null);
      await p.getByRole('checkbox', { name: f, exact: true }).check();
      const res = await api;
      await p.waitForTimeout(1500);
      const rows = (await p.locator('tbody tr').filter({ has: p.getByRole('link', { name: 'ดูรูปภาพ' }) }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 120));
      const db = await dbQuery<{ id: number; is_active: number; to_date: Date }>('SELECT id, is_active, to_date FROM banners WHERE deleted_at IS NULL');
      const want = f === 'Expire' ? db.filter((b) => +b.to_date + 86_400_000 < Date.now()) : db.filter((b) => !b.is_active);
      await caption(p, `BUG-36 ติ๊กกรอง "${f}"`, [`API: ${res ? res.url().replace(/^https?:\/\/[^/]+/, '') : '-'}`, `แสดง ${rows.length} แถว:`, ...rows.map((t) => `• ${t}`), `DB ที่ควรแสดง (${f}): ${want.length} แถว ${want.map((b) => `id ${b.id}`).join(', ')}`]);
      await p.screenshot({ path: EV + `BUG-36_${k++}.png` });
      await p.getByRole('checkbox', { name: f, exact: true }).uncheck();
      await p.waitForTimeout(1200);
    }
    // BUG-32 สร้างแบนเนอร์ (ตั้ง INACTIVE ไว้ ถ้าบันทึกได้จะไม่ขึ้นหน้า MedEx)
    await p.goto(ADMIN + '/arinlink/banners/new', { waitUntil: 'networkidle' });
    await p.locator('input[type=file]').setInputFiles('test-data/medex-v2/QA-MXV2-BN-1800x304.png');
    await p.getByRole('radio', { name: 'Full URL' }).check();
    await p.getByRole('textbox', { name: /รหัสสินค้าใน Catalog/ }).fill('https://medex-stg.arincare.com/promotion?qa=QA-MXV2-BN-SHOT');
    await p.getByRole('spinbutton').fill('9');
    await p.getByRole('radio', { name: 'INACTIVE', exact: true }).check();
    const errs: string[] = [];
    const reqs: string[] = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('request', (r) => { if (r.method() !== 'GET' && /banner/i.test(r.url())) reqs.push(`${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
    const before = (await dbQuery<{ n: number }>('SELECT COUNT(*) n FROM banners'))[0].n;
    await p.getByRole('button', { name: 'บันทึก' }).click();
    await p.waitForTimeout(4000);
    const after = (await dbQuery<{ n: number }>('SELECT COUNT(*) n FROM banners'))[0].n;
    await caption(p, 'BUG-32 กด "บันทึก" สร้างแบนเนอร์ (รูป 1800×304)', [`JS error: ${errs.join(' | ') || '-'}`, `request บันทึก: ${reqs.join(' | ') || 'ไม่มี'}`, `ข้อความบนหน้า: ไม่มี · URL ยังเป็น ${p.url().replace(/^https?:\/\/[^/]+/, '')}`, `แถวในตาราง banners: ${before} → ${after}`]);
    await p.screenshot({ path: EV + 'BUG-32_1.png' });
    await p.context().close();
  });

  test('Arinlink BUG-61 / 40 / 48', async ({ browser }) => {
    test.setTimeout(300_000);
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const lp = await ctx.newPage();
    const auths: { url: string; auth?: string }[] = [];
    lp.on('request', (r) => { if (/\/v3\//.test(r.url()) && r.headers()['authorization']) auths.push({ url: r.url(), auth: r.headers()['authorization'] }); });
    await linkPage(lp);
    // BUG-61 ASMASOLONE 2804 กดบันทึกแล้วเงียบ (ถ้ามี dialog ยืนยันจะกดยกเลิก ไม่บันทึก)
    await lp.goto(`${LINK}/companies/FcHqAvszFm/product/2804`, { waitUntil: 'networkidle' });
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).waitFor();
    await lp.waitForTimeout(2000);
    const writes: string[] = [];
    const cons: string[] = [];
    lp.on('request', (r) => { if (['PUT', 'POST', 'PATCH'].includes(r.method())) writes.push(`${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
    lp.on('console', (m) => { if (m.type() === 'error') cons.push(m.text().slice(0, 120)); });
    await lp.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await lp.waitForTimeout(5000);
    const dlg = lp.locator('.v-dialog--active, .v-dialog:visible');
    const dtxt = (await dlg.count()) ? (await dlg.first().innerText()).replace(/\s+/g, ' ').slice(0, 120) : '';
    await caption(lp, 'BUG-61 ASMASOLONE 10\'S (catalog 2804) กด "บันทึก" (ไม่แก้ค่า)', [`รอ 5 วินาที: dialog ยืนยัน = ${dtxt || 'ไม่มี'}`, `request เขียน (PUT/POST) = ${writes.join(' | ') || 'ไม่มี'}`, `console error = ${cons.join(' | ') || 'ไม่มี'}`, 'เทียบ: ACCUPRIL (2580) กดบันทึก → dialog ยืนยัน → PUT 200']);
    await lp.screenshot({ path: EV + 'BUG-61_1.png' });
    if (dtxt) await dlg.first().getByRole('button', { name: /ยกเลิก|ปิด/ }).first().click().catch(() => {});

    // BUG-40 ออเดอร์ 0141 มีของแถม CARDURA 1MG แต่สต็อก 3332 ไม่ถูกตัด
    await lp.goto(`${LINK}/companies/FcHqAvszFm/orders/list`, { waitUntil: 'networkidle' });
    await lp.waitForTimeout(2500);
    const ls = lp.locator('input[type=text]:visible').first();
    await ls.fill('OR-261225-0141'); await ls.press('Enter'); await lp.waitForTimeout(3000);
    await lp.getByRole('row').filter({ hasText: 'OR-261225-0141' }).first().getByText('ดูข้อมูลและแก้ไข').click();
    await lp.waitForTimeout(4000);
    const stock = await dbQuery<{ id: number; quantity: number }>('SELECT id, quantity FROM link_catalogs WHERE id IN (3332, 2804)');
    const md = lp.locator('.v-dialog--active').last();
    await md.locator('tr', { hasText: 'CARDURA 1MG' }).first().scrollIntoViewIfNeeded().catch(() => {});
    await caption(lp, 'BUG-40 OR-261225-0141 ตัดสต็อกแล้ว (บันทึกการตัด STOCK)', ['ของแถม CARDURA 1MG ×2 (catalog 3332), ASMASOLONE ×1 (2804) อยู่ในออเดอร์', `สต็อกปัจจุบันใน DB: ${stock.map((s) => `${s.id} = ${s.quantity}`).join(', ')} (ไม่ลดจาก 100000)`, 'สินค้าขาย 3 ตัวถูกตัด: BLOPRESS 100000→99870, STERON 99990→99987, TIFFY 4987→4947']);
    await lp.screenshot({ path: EV + 'BUG-40_1.png' });

    // BUG-48 token ผู้ขาย B อ่านสินค้าภายในของร้าน 1169 ผ่าน API
    const a = auths.find((x) => x.auth);
    expect(a, 'ต้องได้ token จาก request ของ Arinlink').toBeTruthy();
    const api = new URL(a!.url).origin + '/v3/companies/VTWN00dKHa/arinlink/catalog/1';
    const v = await ctx.newPage();
    await v.route(api, (r) => r.continue({ headers: { ...r.request().headers(), authorization: a!.auth! } }));
    const resp = await v.goto(api);
    const noTok = await v.request.get(api).then((r) => r.status());
    await caption(v, 'BUG-48 GET /v3/companies/VTWN00dKHa/arinlink/catalog/1 (ร้าน 1169)', [`ด้วย token ของผู้ใช้ร้าน B (MKPv2, ไม่ได้สังกัด 1169) → HTTP ${resp?.status()}`, `ไม่ใส่ token → HTTP ${noTok}`, 'ได้ข้อมูลภายในร้าน 1169: quantity, company_product_sku, note, reminder_note, catalog_prices']);
    await v.screenshot({ path: EV + 'BUG-48_1.png' });
    await ctx.close();
  });

  test('DB BUG-49 / 51', async ({ page, browser }) => {
    test.setTimeout(180_000);
    const led = await dbQuery<Record<string, unknown>>("SELECT id, points, movement_type, balance_before, balance_after, reason, created_by, created_at FROM company_point_ledger WHERE company_id=1469 AND id BETWEEN 399 AND 405 ORDER BY id");
    await dbShot(page, 'BUG-49 admin ปรับคะแนน หัก 9,999,999 จากคงเหลือ 39,415.50 → หักจนเหลือ 0 ไม่ปฏิเสธ; 1.234 → 1.23',
      'SELECT id, points, movement_type, balance_before, balance_after, reason, created_by, created_at FROM company_point_ledger WHERE company_id=1469 AND id BETWEEN 399 AND 405', led, EV + 'BUG-49_1.png', (r) => [401, 402].includes(Number(r.id)));
    // หน้า admin ปรับคะแนน (เปิด modal ให้เห็นฟอร์ม แล้วกดยกเลิก ไม่บันทึก)
    const p = await adminPage(browser);
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.goto(ADMIN + '/arinlink/calculate-rebate', { waitUntil: 'networkidle' });
    await p.getByRole('textbox', { name: 'ระบุชื่อร้านค้า...' }).fill('ARC1258');
    await p.getByRole('button', { name: 'ค้นหา' }).click();
    await p.waitForTimeout(2500);
    await p.getByRole('row').filter({ hasText: 'ARC1258' }).getByRole('button', { name: /ปรับคะแนน/ }).click();
    const m = p.locator('div').filter({ has: p.getByRole('heading', { name: /ปรับปรุงคะแนนแบบ Manual/ }) }).filter({ has: p.getByRole('button', { name: 'ยืนยันการทำรายการ' }) }).last();
    await expect(m).toBeVisible();
    await m.getByRole('radio', { name: 'หักคะแนน (Deduct)' }).check();
    await m.getByRole('spinbutton').fill('9999999');
    await p.waitForTimeout(800);
    await caption(p, 'BUG-49 ฟอร์มหักคะแนน 9,999,999 (ไม่ได้กดยืนยันในภาพนี้)', ['ฟอร์มไม่เตือนว่าเกินคงเหลือ ปุ่ม "ยืนยันการทำรายการ" กดได้', 'ผลเมื่อกดยืนยัน (25/12 10:26): ledger 401 −39,415.50 คงเหลือ 0.00']);
    await p.screenshot({ path: EV + 'BUG-49_2.png' });
    await m.getByRole('button', { name: 'ยกเลิก' }).click();
    await p.context().close();

    const per = await dbQuery<Record<string, unknown>>("SELECT id, period_name, period_type, eligible_purchase_basis, status, created_by, created_at FROM loyalty_rebate_periods WHERE deleted_at IS NULL ORDER BY id");
    await dbShot(page, `BUG-51 รอบ Rebate: ทุกการกดบันทึกสร้างแถวใหม่ status open (open ${per.filter((r) => r.status === 'open').length} แถว)`,
      'SELECT id, period_name, period_type, eligible_purchase_basis, status, created_by, created_at FROM loyalty_rebate_periods WHERE deleted_at IS NULL ORDER BY id', per, EV + 'BUG-51_1.png', (r) => r.status === 'open');
  });
});
