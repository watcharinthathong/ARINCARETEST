import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { note } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 29 แบนเนอร์หน้าแรก (admin /arinlink/banners → MedEx หน้าแรก)
 * แบนเนอร์ทดสอบ Target URL มี "QA-MXV2-BN" — ระบบลบไม่ได้ จึงตั้ง INACTIVE ใน afterAll
 * แบนเนอร์เดิม id 1, 2 ไม่แตะ
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/banners.spec.ts --project=chromium
 */
const ADMIN = process.env.ADMIN_BASE_URL!;
const IMG = 'test-data/medex-v2/QA-MXV2-BN-1800x304.png';
const IMG_BAD = 'test-data/medex-v2/QA-MXV2-BN-1200x800.png';
const QA_URL = 'https://medex-stg.arincare.com/promotion?qa=QA-MXV2-BN';
const TODAY = '2026-12-24';
type Banner = { id: number; banner_url: string; from_date: Date; to_date: Date; is_active: number; banner_priority: number };
const banners = () => dbQuery<Banner>('SELECT id, banner_url, from_date, to_date, is_active, banner_priority FROM banners WHERE deleted_at IS NULL ORDER BY id');
const ymd = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
let qaId = 0; // แบนเนอร์ที่ TC-367 สร้าง

let ctx: BrowserContext;
let ap: Page;
async function adminPage(browser: import('@playwright/test').Browser) {
  if (ap && !ap.isClosed()) return ap;
  ctx = await browser.newContext();
  ap = await ctx.newPage();
  await adminLogin(ap, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  return ap;
}
type Form = { img?: string; target?: 'slug' | 'full'; url?: string; from?: string; to?: string; prio?: string; status?: 'ACTIVE' | 'INACTIVE' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** ช่องวันที่เป็น uiv datepicker (readonly) — เปิดปุ่มปฏิทิน เลื่อนเดือน แล้วกดวัน */
async function pickDate(p: Page, label: string, ymdStr: string) {
  const [y, m, d] = ymdStr.split('-').map(Number);
  const grp = p.locator('.form-group').filter({ hasText: label });
  await grp.locator('.input-group-btn button').click();
  const pk = grp.locator('.uiv-datepicker').first();
  await expect(pk).toBeVisible();
  for (let i = 0; i < 36; i++) {
    const [yr, mn] = (await pk.locator('.uiv-datepicker-title:visible').innerText()).trim().split(/\s+/);
    const diff = (y - Number(yr)) * 12 + (m - 1 - MONTHS.indexOf(mn));
    if (diff === 0) break;
    await pk.locator(diff > 0 ? '.uiv-datepicker-pager-next:visible' : '.uiv-datepicker-pager-prev:visible').click();
  }
  await pk.locator('tbody button[data-action=select]:visible').filter({ has: p.locator('span:not(.text-muted)') }).filter({ hasText: new RegExp(`^${d}$`) }).click();
  await expect(grp.locator('input[type=text]')).toHaveValue(ymdStr);
}
/** กรอกฟอร์มแบนเนอร์ (ใหม่หรือแก้ไข) แล้วกดบันทึก — คืน URL หลังบันทึกและข้อความบนหน้า */
async function saveBanner(p: Page, path: string, f: Form) {
  await p.goto(ADMIN + path, { waitUntil: 'networkidle' });
  if (f.img) await p.locator('input[type=file]').setInputFiles(f.img);
  if (f.target) await p.getByRole('radio', { name: f.target === 'slug' ? 'Arinlink Catalog item' : 'Full URL' }).check();
  if (f.url !== undefined) await p.getByRole('textbox', { name: /รหัสสินค้าใน Catalog/ }).fill(f.url);
  for (const [label, v] of [['เริ่มแสดงวันที่', f.from], ['สิ้นสุดวันที่', f.to]] as const) if (v !== undefined) await pickDate(p, label, v);
  if (f.prio !== undefined) await p.getByRole('spinbutton').fill(f.prio);
  if (f.status) await p.getByRole('radio', { name: f.status, exact: true }).check();
  const dialogs: string[] = [];
  const onErr = (e: Error) => dialogs.push(`JS error: ${e.message}`);
  p.on('pageerror', onErr);
  p.once('dialog', (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
  await p.getByRole('button', { name: 'บันทึก' }).click();
  await p.waitForTimeout(3500);
  p.off('pageerror', onErr);
  const body = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  const msg = [...dialogs, ...(body.match(/(กรุณา|ต้อง|ไม่ถูกต้อง|error|Error|invalid|สำเร็จ|เรียบร้อย)[^.]{0,80}/g) ?? [])].join(' | ');
  return { url: p.url(), msg };
}
/** href ของสไลด์บนหน้าแรก MedEx ตามลำดับ (รอ cache สูงสุด ms) */
async function homeSlides(page: Page) {
  await new MedExV2Page(page).goto('/');
  await page.waitForLoadState('networkidle').catch(() => {});
  return page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' }).getByRole('link')
    .evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
}
/** DOM มีแค่ลิงก์สไลด์ปัจจุบัน — กดจุดทีละอันเพื่อเก็บ href ตามลำดับ */
async function slideHrefs(page: Page) {
  await homeSlides(page);
  const r = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' });
  const dots = r.getByRole('button', { name: /^ไปยังแบนเนอร์ที่ \d+/ });
  const out: string[] = [];
  for (let i = 0; i < (await dots.count()); i++) {
    await dots.nth(i).click();
    await page.waitForTimeout(700);
    out.push(await r.getByRole('link').first().evaluate((a) => (a as HTMLAnchorElement).href));
  }
  return out;
}
async function waitHome(page: Page, ok: (h: string[]) => boolean, ms = 180_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (ok(await slideHrefs(page))) return Math.round((Date.now() - t0) / 1000);
    await page.waitForTimeout(10_000);
  }
  return -1;
}

test.describe('MedEx V2 · แบนเนอร์', () => {
  useLoggedIn();
  test.afterAll(async ({ browser }) => {
    const p = await adminPage(browser);
    for (const b of (await banners()).filter((x) => x.id > 2 && x.is_active)) {
      await saveBanner(p, `/arinlink/banners/${b.id}`, { status: 'INACTIVE' });
    }
    const left = (await banners()).filter((x) => x.id > 2 && x.is_active).map((x) => x.id);
    expect(left, 'แบนเนอร์ QA ต้อง INACTIVE หมด').toEqual([]);
    await ctx?.close();
  });

  // ---------- อ่านอย่างเดียว ----------
  test('TC-MXV2-366 จำนวน/ลำดับ/ลิงก์สไลด์ตรงกับแบนเนอร์ ACTIVE ในช่วงวันที่', async ({ page }) => {
    const now = Date.now();
    const live = (await banners()).filter((b) => b.is_active && +b.from_date <= now && now <= +b.to_date + 86_400_000)
      .sort((a, b) => a.banner_priority - b.banner_priority || a.id - b.id);
    const hrefs = await slideHrefs(page);
    const dots = await page.getByRole('button', { name: /^ไปยังแบนเนอร์ที่ \d+/ }).count();
    note(`DB ${live.length} อัน: ${live.map((b) => b.banner_url).join(', ')} | สไลด์ ${hrefs.join(', ')} | จุด ${dots}`);
    expect(dots).toBe(live.length);
    expect(hrefs).toEqual(live.map((b) => b.banner_url));
  });

  test('TC-MXV2-378 alt / ชื่อปุ่มจุดของแต่ละสไลด์ต่างกันตามเนื้อหา', async ({ page }) => {
    await homeSlides(page);
    const r = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' });
    const alts = await r.locator('img').evaluateAll((e) => e.map((i) => (i as HTMLImageElement).alt));
    const dots = await r.getByRole('button', { name: /^ไปยังแบนเนอร์ที่/ }).allInnerTexts().then(async (t) =>
      t.some(Boolean) ? t : r.getByRole('button', { name: /^ไปยังแบนเนอร์ที่/ }).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') ?? '')));
    note(`alt: ${alts.join(' | ')} — จุด: ${dots.join(' | ')}`);
    expect(new Set(alts).size, 'alt ซ้ำกัน').toBe(alts.length);
  });

  test('TC-MXV2-379 รูปแรกไม่ lazy และมี srcset/ขนาดตามจอ', async ({ page }) => {
    await homeSlides(page);
    const imgs = await page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' }).locator('img').evaluateAll((e) => e.map((i) => {
      const m = i as HTMLImageElement;
      return { loading: m.loading, srcset: !!m.srcset, src: m.currentSrc.split('/').pop(), w: m.naturalWidth, h: m.naturalHeight, fp: m.getAttribute('fetchpriority') };
    }));
    note(JSON.stringify(imgs));
    expect.soft(imgs[0].loading, 'รูปแรก (LCP) ไม่ควร lazy').not.toBe('lazy');
    expect.soft(imgs[0].srcset, 'ควรมี srcset ตามขนาดจอ').toBe(true);
  });

  test('TC-MXV2-376 รูปแบนเนอร์ไม่ถูกครอบ/บิด ที่ 1440/1024/768/390/360', async ({ page }) => {
    const out: string[] = [];
    let bad = 0;
    for (const w of [1440, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width: w, height: 900 });
      await homeSlides(page);
      const m = await page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' }).locator('img').first().evaluate((i) => {
        const im = i as HTMLImageElement; const r = im.getBoundingClientRect(); const cs = getComputedStyle(im);
        return { box: r.width / r.height, nat: im.naturalWidth / im.naturalHeight, fit: cs.objectFit, bw: Math.round(r.width) };
      });
      // object-fit: cover กับกรอบคนละสัดส่วน = รูปถูกครอบตัด
      const crop = m.fit === 'cover' && Math.abs(m.box - m.nat) / m.nat > 0.05;
      const stretch = m.fit === 'fill' && Math.abs(m.box - m.nat) / m.nat > 0.05;
      if (crop || stretch) bad++;
      out.push(`${w}: กรอบ ${m.bw}px สัดส่วน ${m.box.toFixed(2)} รูป ${m.nat.toFixed(2)} ${m.fit}${crop ? ' ครอบตัด' : ''}${stretch ? ' บิด' : ''}`);
    }
    note(out.join(' | '));
    expect(bad, 'จอที่รูปถูกครอบ/บิด').toBe(0);
  });

  test('TC-MXV2-377 เลื่อนอัตโนมัติ / ปุ่มก่อน-ถัดไป / จุด / วนกลับ', async ({ page }) => {
    await homeSlides(page);
    const r = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' });
    const links = await slideHrefs(page);
    const cur = async () => links.indexOf(await r.getByRole('link').first().evaluate((a) => (a as HTMLAnchorElement).href));
    await r.getByRole('button', { name: /^ไปยังแบนเนอร์ที่ 1/ }).click();
    await page.mouse.move(0, 0);
    const seen: number[] = [await cur()];
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(2000); seen.push(await cur()); }
    note(`จุดปัจจุบันทุก 2 วิ (ไม่ hover): ${seen.join(',')}`);
    const go = async (name: string | RegExp) => { await r.getByRole('button', { name }).click(); await page.waitForTimeout(800); return cur(); };
    const a = await go('สไลด์ถัดไป');
    const b = await go('สไลด์ถัดไป');
    const c = await go('สไลด์ก่อนหน้า');
    const d = await go(/^ไปยังแบนเนอร์ที่ 1/);
    note(`ถัดไป→${a} ถัดไป→${b} ก่อนหน้า→${c} จุด1→${d}`);
    expect(new Set(seen).size, 'เลื่อนอัตโนมัติภายใน 12 วิ').toBeGreaterThan(1);
    expect(b, 'วนกลับจากสุดท้าย').not.toBe(a);
    expect(d).toBe(0);
  });

  test('TC-MXV2-380 admin กรอง Active / Expire / Inactive + ลิงก์ดูรูป/ปลายทาง', async ({ browser }) => {
    const p = await adminPage(browser);
    await p.goto(ADMIN + '/arinlink/banners', { waitUntil: 'networkidle' });
    const rows = () => p.getByRole('link', { name: 'ดูรูปภาพ' }).count(); // tbody tr นับตาราง debugbar ด้วย
    const all = await rows();
    const res: Record<string, number> = {};
    for (const f of ['Active', 'Expire', 'Inactive']) {
      const api = (on: boolean) => p.waitForResponse((r) => /\/v3\/admin\/banners/.test(r.url()) && r.url().includes(f.toLowerCase()) === on);
      await Promise.all([api(true), p.getByRole('checkbox', { name: f, exact: true }).check()]);
      await p.waitForTimeout(800);
      res[f] = await rows();
      await Promise.all([api(false), p.getByRole('checkbox', { name: f, exact: true }).uncheck()]);
      await p.waitForTimeout(800);
    }
    const db = await banners();
    const now = Date.now();
    const exp = { Active: db.filter((b) => b.is_active && +b.to_date + 86_400_000 >= now).length, Expire: db.filter((b) => +b.to_date + 86_400_000 < now).length, Inactive: db.filter((b) => !b.is_active).length };
    note(`ทั้งหมด ${all} | กรอง ${JSON.stringify(res)} | DB ${JSON.stringify(exp)}`);
    expect(res).toEqual(exp);
    const img = await p.getByRole('link', { name: 'ดูรูปภาพ' }).first().getAttribute('href');
    expect((await p.request.get(img!)).status(), 'ดูรูปภาพ').toBe(200);
  });

  // ---------- สร้าง/แก้แบนเนอร์ QA ----------
  test('TC-MXV2-367 สร้างแบนเนอร์ QA ลำดับ 1 → ขึ้นสไลด์แรก MedEx', async ({ page, browser }) => {
    const p = await adminPage(browser);
    const before = (await banners()).map((b) => b.id);
    const r = await saveBanner(p, '/arinlink/banners/new', { img: IMG, target: 'full', url: QA_URL, from: TODAY, to: '2026-12-31', prio: '1', status: 'ACTIVE' });
    const row = (await banners()).find((b) => !before.includes(b.id));
    note(`บันทึก → ${r.url} ${r.msg}`);
    expect(row, 'มีแถวใหม่ใน banners').toBeTruthy();
    qaId = row!.id;
    expect([row!.banner_url, ymd(row!.from_date), ymd(row!.to_date), row!.is_active, row!.banner_priority]).toEqual([QA_URL, TODAY, '2026-12-31', 1, 1]);
    await p.goto(ADMIN + '/arinlink/banners', { waitUntil: 'networkidle' });
    const tr = p.locator('tbody tr').filter({ has: p.locator(`a[href$="/arinlink/banners/${qaId}"]`) });
    const cells = (await tr.innerText()).replace(/\s+/g, ' ');
    note(`แถว admin: ${cells}`);
    const sec = await waitHome(page, (h) => h[0] === QA_URL);
    note(`ขึ้นสไลด์แรกใน MedEx หลัง ${sec} วิ`);
    expect(sec, 'สไลด์แรกเป็นแบนเนอร์ใหม่').toBeGreaterThanOrEqual(0);
    expect.soft(cells, '"สร้างโดย" ควรเป็นชื่อ admin ไม่ใช่ "-"').not.toMatch(/ดูลิงค์ปลายทาง - /);
  });

  test('TC-MXV2-374 แก้ Target/ลำดับ แล้ว MedEx เปลี่ยนตาม', async ({ page, browser }) => {
    expect(qaId, 'ต้องรัน TC-367 ก่อน').toBeGreaterThan(0);
    const p = await adminPage(browser);
    const url2 = QA_URL + '2';
    await saveBanner(p, `/arinlink/banners/${qaId}`, { url: url2, prio: '3' });
    const sec = await waitHome(page, (h) => h.at(-1) === url2);
    note(`Target ใหม่ + ลำดับ 3 ขึ้นเป็นสไลด์สุดท้ายใน ${sec} วิ`);
    expect(sec).toBeGreaterThanOrEqual(0);
    await saveBanner(p, `/arinlink/banners/${qaId}`, { url: QA_URL, prio: '1' });
  });

  test('TC-MXV2-371 INACTIVE แล้วหายจาก MedEx / ACTIVE กลับมา', async ({ page, browser }) => {
    expect(qaId).toBeGreaterThan(0);
    const p = await adminPage(browser);
    await p.goto(ADMIN + '/arinlink/banners', { waitUntil: 'networkidle' });
    await p.locator('tbody tr').filter({ has: p.locator(`a[href$="/arinlink/banners/${qaId}"]`) }).getByRole('button', { name: 'INACTIVE' }).click();
    await p.waitForTimeout(3000);
    expect((await banners()).find((b) => b.id === qaId)!.is_active).toBe(0);
    const off = await waitHome(page, (h) => !h.includes(QA_URL));
    await saveBanner(p, `/arinlink/banners/${qaId}`, { status: 'ACTIVE' });
    const on = await waitHome(page, (h) => h[0] === QA_URL);
    note(`INACTIVE หายใน ${off} วิ, ACTIVE กลับมาเป็นสไลด์แรกใน ${on} วิ`);
    expect([off >= 0, on >= 0]).toEqual([true, true]);
  });

  test('TC-MXV2-370 ช่วงวันที่: ยังไม่เริ่ม / หมดแล้ว ไม่แสดง', async ({ page, browser }) => {
    expect(qaId).toBeGreaterThan(0);
    const p = await adminPage(browser);
    await saveBanner(p, `/arinlink/banners/${qaId}`, { from: '2026-12-25', to: '2026-12-31' });
    const fut = await waitHome(page, (h) => !h.includes(QA_URL));
    await saveBanner(p, `/arinlink/banners/${qaId}`, { from: '2026-12-20', to: '2026-12-23' });
    const past = await waitHome(page, (h) => !h.includes(QA_URL));
    await p.goto(ADMIN + '/arinlink/banners', { waitUntil: 'networkidle' });
    await p.getByRole('checkbox', { name: 'Expire', exact: true }).check();
    await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500);
    const inExpire = await p.locator(`a[href$="/arinlink/banners/${qaId}"]`).count();
    await saveBanner(p, `/arinlink/banners/${qaId}`, { from: TODAY, to: TODAY });
    const today = await waitHome(page, (h) => h.includes(QA_URL));
    note(`เริ่มพรุ่งนี้ → หาย ${fut} วิ; หมดเมื่อวาน → หาย ${past} วิ, อยู่ในกรอง Expire ${inExpire}; เริ่ม=สิ้นสุด=วันนี้ → แสดง ${today} วิ`);
    expect([fut >= 0, past >= 0, inExpire, today >= 0]).toEqual([true, true, 1, true]);
  });

  test('TC-MXV2-369 Target URL ไม่ปลอดภัย/ผิดรูปแบบ บันทึกไม่ได้', async ({ page, browser }) => {
    expect(qaId).toBeGreaterThan(0);
    const p = await adminPage(browser);
    const accepted: string[] = [];
    for (const u of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'http://www.arincare.com', '', 'ไม่ใช่ URL']) {
      const r = await saveBanner(p, `/arinlink/banners/${qaId}`, { target: 'full', url: u });
      const saved = (await banners()).find((b) => b.id === qaId)!.banner_url;
      note(`"${u}" → DB "${saved}" ${r.msg}`);
      if (saved !== QA_URL) { accepted.push(u); await saveBanner(p, `/arinlink/banners/${qaId}`, { target: 'full', url: QA_URL }); }
    }
    // ลิงก์ภายนอกเปิดแท็บใหม่ + noopener
    await saveBanner(p, `/arinlink/banners/${qaId}`, { url: 'https://www.arincare.com/?qa=QA-MXV2-BN' });
    await waitHome(page, (h) => h.some((x) => x.includes('www.arincare.com')));
    const a = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' }).locator('a[href*="www.arincare.com"]').first();
    note(`ลิงก์ภายนอก target=${await a.getAttribute('target')} rel=${await a.getAttribute('rel')}`);
    await saveBanner(p, `/arinlink/banners/${qaId}`, { url: QA_URL });
    expect.soft(await a.getAttribute('rel').catch(() => ''), 'rel noopener').toMatch(/noopener/);
    expect(accepted.filter((u) => /^(javascript|data):|^$|ไม่ใช่/.test(u)), 'ค่าที่ไม่ควรบันทึกได้').toEqual([]);
  });

  test('TC-MXV2-372 ลำดับการแสดง 1/100/0/101/-1/1.5/ว่าง', async ({ browser }) => {
    expect(qaId).toBeGreaterThan(0);
    const p = await adminPage(browser);
    const got: Record<string, number> = {};
    for (const v of ['100', '0', '101', '-1', '1.5', '', '1']) {
      await saveBanner(p, `/arinlink/banners/${qaId}`, { prio: v });
      got[v || 'ว่าง'] = (await banners()).find((b) => b.id === qaId)!.banner_priority;
      if (got[v || 'ว่าง'] !== 1 && v !== '100') await saveBanner(p, `/arinlink/banners/${qaId}`, { prio: '1' });
    }
    note(`ค่าที่ DB เก็บ: ${JSON.stringify(got)}`);
    expect(got['100']).toBe(100);
    for (const k of ['0', '101', '-1', '1.5', 'ว่าง']) expect.soft(got[k], `${k} ต้องบันทึกไม่ได้ (คงค่าเดิม)`).not.toBe(Number(k) || 0);
  });

  test('TC-MXV2-373 สร้างแบนเนอร์: ไม่มีรูป / รูปผิดขนาด / สิ้นสุดก่อนเริ่ม / ไม่เลือก Target', async ({ browser }) => {
    const p = await adminPage(browser);
    const made: string[] = [];
    const cases: [string, Form][] = [
      ['ไม่มีรูป', { target: 'full', url: QA_URL + '-noimg', from: TODAY, to: '2026-12-31', prio: '5', status: 'INACTIVE' }],
      ['รูป 1200×800', { img: IMG_BAD, target: 'full', url: QA_URL + '-size', from: TODAY, to: '2026-12-31', prio: '5', status: 'INACTIVE' }],
      ['สิ้นสุดก่อนเริ่ม', { img: IMG, target: 'full', url: QA_URL + '-date', from: '2026-12-31', to: TODAY, prio: '5', status: 'INACTIVE' }],
      ['ไม่เลือก Target', { img: IMG, url: QA_URL + '-tgt', from: TODAY, to: '2026-12-31', prio: '5', status: 'INACTIVE' }],
    ];
    for (const [name, f] of cases) {
      const before = (await banners()).length;
      const r = await saveBanner(p, '/arinlink/banners/new', f);
      const after = await banners();
      if (after.length > before) made.push(`${name} (id ${after.at(-1)!.id})`);
      note(`${name}: ${after.length > before ? 'บันทึกได้' : 'ไม่บันทึก'} — ${r.msg}`);
    }
    // ทุกเคสตั้ง INACTIVE ไว้แล้ว ไม่ขึ้นหน้าแรก
    expect.soft(made.filter((m) => !m.startsWith('รูป 1200')), 'ค่าผิดที่บันทึกได้').toEqual([]);
    note(`บันทึกได้: ${made.join(', ') || '-'}`);
  });
});
