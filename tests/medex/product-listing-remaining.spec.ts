import { test, expect } from './fixtures.js';
import type { Page, Request } from '@playwright/test';

/**
 * หน้ารายการสินค้า MedEx — เคสที่เหลือจาก Test Plan ที่ automate ได้โดยไม่ต้องรอ Dev/DB/บัญชีร้านที่สอง
 * อ้างอิง: docs/test-cases/Arincare_MedEx_ProductListing_PerfFunctionalUI_TestPlan.md
 * โครงสร้าง UI จาก docs/medex-productlist-perf-discovery/discover-listing-ui.ts (2026-10-22):
 *  - Tab หลักเป็น "หน้าแยก" ไม่ใช่ client-side tab: /companies/marketplace/recommend (สินค้าปักตะกร้า),
 *    /promotion, /recommend-by-nicha — ลิงก์อยู่ใน sidebar `.menu-container`
 *  - Add-to-cart = POST {api-stg}/v3/companies/{id}/arinlink/cart (ค่า quantity แบบ absolute)
 *
 * ⚠️ PF-* ในไฟล์นี้เป็นการวัด single-user จากเครื่อง QA ผ่าน Playwright (ไม่ใช่ Lighthouse lab) — ใช้เทียบกับ
 * KPI หัวข้อ 3 แบบคร่าวๆ; "cold" = context ใหม่ แต่ JS/CSS ร่วมบางส่วนถูกโหลดไปแล้วตอน login
 *
 * รัน: npx playwright test product-listing-remaining --project=chromium
 */

const CART_HOST = 'https://api-stg.arincare.com';
const COMPANY_ID = process.env.COMPANY_ID ?? 'lbeIdC5mld';
const cartUrl = `${CART_HOST}/v3/companies/${COMPANY_ID}/arinlink/cart`;
const ACCIN = { name: 'ACCIN-BP 5G.', catalogId: 2564, unitId: 46, unitName: 'หลอด', price: 210 };

function cartPayload(p: { catalogId: number; unitId: number; unitName: string; price: number }) {
  return {
    catalog_id: p.catalogId, quantity: 1, unit_id: p.unitId, unit_name: p.unitName, price: p.price,
    quantity_of_smallest_unit: 1, normalPrice: p.price, quantity_limited: null,
    is_quantity_limited_of_units: false, promotions: [],
  };
}

/** goto หน้า marketplace พร้อมดัก Bearer token จาก request จริงของหน้าเว็บ (ใช้ยิง API ตรงในเคส security) */
async function gotoAndGetToken(page: Page, goto: () => Promise<void>): Promise<string> {
  const reqP = page.waitForRequest((r) => !!r.headers()['authorization'] && /arincare\.com/.test(r.url()), { timeout: 30_000 });
  await goto();
  return (await reqP).headers()['authorization'];
}

const isCartPost = (r: Request) => r.method() === 'POST' && /\/arinlink\/cart$/.test(r.url());
const countUrl = `https://api2-stg.arincare.com/api/companies/${COMPANY_ID}/arinlink/cart/count`;

type CartDetail = { id: number };
type CartJson = { cart: { reference_code?: string; orders?: { details?: CartDetail[] }[] } | null };

/**
 * ล้างตะกร้าผ่าน API เดียวกับปุ่ม "ลบสินค้า" (PUT REMOVE_ITEM) ซ้ำจนว่างจริง — จำเป็นสำหรับเคสที่ยิง
 * Add-to-cart พร้อมกัน เพราะบนตะกร้าว่างจะเกิด order ซ้ำหลายใบ (BUG-008) ซึ่ง `removeFromCartPage()` ลบได้ทีละใบ
 */
async function drainCart(page: Page, token: string) {
  for (let i = 0; i < 100; i++) {
    const body = (await (await page.request.get(cartUrl, { headers: { Authorization: token } })).json()) as CartJson;
    const ids = (body.cart?.orders ?? []).flatMap((o) => (o.details ?? []).map((d) => d.id));
    if (ids.length === 0) return;
    for (const id of ids) {
      await page.request.put(cartUrl, { headers: { Authorization: token }, data: { action_type: 'REMOVE_ITEM', detail_id: id } });
    }
  }
}

/** กด "ตกลง" ใน modal "ยืนยันการเพิ่มสินค้าในรายการสั่งซื้อ" ถ้ามี — POST cart จะยิงหลังกดปุ่มนี้เท่านั้น */
async function confirmAddIfShown(page: Page) {
  const ok = page.getByRole('button', { name: 'ตกลง', exact: true });
  if (await ok.isVisible({ timeout: 3000 }).catch(() => false)) await ok.click();
}

const VITALS_SCRIPT = () => {
  const w = window as unknown as { __cls: number; __lcp: number };
  w.__cls = 0;
  w.__lcp = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as unknown as { hadRecentInput: boolean; value: number }[]) {
      if (!e.hadRecentInput) w.__cls += e.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    const es = list.getEntries();
    w.__lcp = es[es.length - 1].startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
};

async function readVitals(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { __cls: number; __lcp: number };
    return { cls: w.__cls, lcp: w.__lcp };
  });
}

test.beforeEach(async ({}, testInfo) => {
  test.skip(testInfo.project.use.isMobile === true, 'ชุดนี้ออกแบบสำหรับ Desktop — DI-20 จำลอง viewport เองในเคส');
});

// ══════════════════════════ B — Data Integrity & UI ══════════════════════════

test.describe('B — Data Integrity & UI (เคสที่เหลือ)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  test('DI-02 รูปสินค้า 404 ต้องแสดง Placeholder และ layout การ์ดไม่พัง', async ({ medexPage, page }) => {
    await page.route('**/arinlink-catalog/awP8tSOqdPZvuQN_n.jpg', (r) => r.fulfill({ status: 404, body: '' }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    const card = medexPage.productCard(ACCIN.name);
    const neighbour = medexPage.productCard("BILAXTEN KIDS 10 MG TABLETS 10'S");
    const img = card.locator('.img-container img').first();
    await img.scrollIntoViewIfNeeded();
    const natural = await img.evaluate((el) => (el as HTMLImageElement).naturalWidth);
    expect.soft(natural, 'รูปที่โหลดไม่ได้ต้องถูกแทนด้วย placeholder (naturalWidth > 0) ไม่ใช่ broken image').toBeGreaterThan(0);
    const [a, b] = [await card.boundingBox(), await neighbour.boundingBox()];
    expect(Math.abs((a?.height ?? 0) - (b?.height ?? 0)), 'ความสูงการ์ดต้องเท่าการ์ดข้างเคียง').toBeLessThanOrEqual(2);
  });

  test('DI-03 ชื่อการค้า/ชื่อสามัญต้องไม่มีข้อมูลทดสอบ และชื่อยาวต้องตัดบรรทัด + มี tooltip', async ({ page }) => {
    const rows = await page.locator('.link-product').evaluateAll((cards) =>
      cards.map((c) => ({
        name: (c.querySelector('.product-name') as HTMLElement | null)?.innerText.trim() ?? '',
        short: (c.querySelector('.product-short-name span') as HTMLElement | null)?.innerText.trim() ?? '',
        tooltip: c.querySelector('.product-name a')?.getAttribute('title') ?? '',
        clamped: !!c.querySelector('.product-name .tw-line-clamp-2'),
      })),
    );
    const leaked = rows.filter((r) => /ทดสอบ|\btest\b/i.test(`${r.name} ${r.short}`)).map((r) => `${r.name} / ${r.short}`);
    expect.soft(leaked, 'พบข้อมูลทดสอบหลุดบนหน้าจริง').toEqual([]);
    expect(rows.every((r) => r.clamped && r.tooltip.length > 0), 'ทุกการ์ดต้องมี line-clamp + tooltip').toBe(true);
  });

  test('DI-05 เปลี่ยนหน่วยใน Dropdown ราคาต้องเปลี่ยนตามหน่วย', async ({ medexPage }) => {
    const card = medexPage.productCard('เยลลี่นอนหลับ');
    const units = (await medexPage.unitSelect(card).locator('option').allInnerTexts()).map((u) => u.trim());
    expect(units.length).toBeGreaterThan(1);
    const prices: Record<string, number> = {};
    for (const u of units) {
      await medexPage.selectUnit(card, u);
      await medexPage.page.waitForTimeout(500);
      prices[u] = await medexPage.cardPrice(card);
    }
    test.info().annotations.push({ type: 'prices', description: JSON.stringify(prices) });
    expect(new Set(Object.values(prices)).size, `ราคาต่อหน่วยต้องต่างกัน: ${JSON.stringify(prices)}`).toBe(units.length);
  });

  test('DI-07 ป้าย "ขายแล้ว" ต้องอยู่ในรูปแบบที่ถูกต้องและหน่วยตรงกับหน่วยขาย', async ({ medexPage, page }) => {
    // ตัวเลขเติมทีหลังจาก POST /api/marketplace/social-proof — ก่อนหน้านั้นการ์ดแสดง "ขายแล้ว - <หน่วย>" ชั่วคราว
    // (ยืนยันจาก probe-remaining-failures.ts) ต้อง reload แล้วรอ response นี้ก่อนอ่าน ไม่งั้นจะได้ค่า placeholder
    const sp = page.waitForResponse((r) => r.url().includes('social-proof') && r.ok());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await sp;
    await page.waitForTimeout(1000);
    const cards = page.locator('.link-product');
    const n = await cards.count();
    const problems: string[] = [];
    for (let i = 0; i < n; i++) {
      const card = cards.nth(i);
      const sold = await medexPage.soldCountText(card);
      if (!sold) continue;
      const m = sold.match(/^ขายแล้ว\s+(\d+(?:\.\d)?K|\d+)\s+(.+)$/);
      const units = (await medexPage.unitSelect(card).locator('option').allInnerTexts()).map((u) => u.trim());
      if (!m) problems.push(`รูปแบบผิด: "${sold}"`);
      else if (!units.some((u) => u.startsWith(m[2].trim()))) problems.push(`หน่วยไม่ตรง: "${sold}" vs [${units}]`);
    }
    expect(problems).toEqual([]);
  });

  test('DI-12 ตั้งจำนวน 5 แล้วเปลี่ยนหน่วย ราคาต้องอ้างอิงหน่วยใหม่', async ({ medexPage }) => {
    const card = medexPage.productCard('เยลลี่นอนหลับ');
    const units = (await medexPage.unitSelect(card).locator('option').allInnerTexts()).map((u) => u.trim());
    await medexPage.selectUnit(card, units[0]);
    await medexPage.setQuantity(card, 5);
    const before = await medexPage.cardPrice(card);
    await medexPage.selectUnit(card, units[1]);
    await medexPage.page.waitForTimeout(500);
    const after = await medexPage.cardPrice(card);
    const qtyAfter = await medexPage.quantityInput(card).inputValue();
    test.info().annotations.push({ type: 'behaviour', description: `qty หลังเปลี่ยนหน่วย = "${qtyAfter}", ราคา ${before} → ${after}` });
    expect(after).not.toBe(before);
  });

  test('DI-14 กดยืนยันเพิ่มลงตะกร้ารัว 10 ครั้ง ต้องยิง API ไม่เกิน 1 ครั้ง', async ({ medexPage, page }) => {
    // ปุ่ม "เพิ่มสินค้าลงตะกร้า" เปิด modal ยืนยันก่อนทุกครั้ง (POST ยิงตอนกด "ตกลง") — จุดที่ต้องกันดับเบิลคลิก
    // จริงคือปุ่ม "ตกลง" ใน modal ไม่ใช่ปุ่มบนการ์ด (รอบแรกคลิกปุ่มการ์ดรัว แต่คลิกที่ 2–10 ไปโดน modal = ผ่านแบบไม่มีความหมาย)
    const token = await gotoAndGetToken(page, () => medexPage.goto());
    const card = medexPage.productCard("BILAXTEN KIDS 10 MG TABLETS 10'S");
    await medexPage.setQuantity(card, 1);
    const posts: string[] = [];
    page.on('request', (r) => { if (isCartPost(r)) posts.push(r.url()); });
    try {
      await card.locator('.btn-add-to-cart').click();
      const ok = page.getByRole('button', { name: 'ตกลง', exact: true });
      await ok.waitFor({ state: 'visible', timeout: 5000 });
      for (let i = 0; i < 10; i++) await ok.click({ force: true, timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(2500);
      expect(posts.length, `ยิง POST cart ไป ${posts.length} ครั้ง`).toBeLessThanOrEqual(1);
    } finally {
      await drainCart(page, token);
    }
  });

  test('DI-15 สินค้าหมดสต็อก: ต้องมีป้าย, ปุ่ม disabled และ API ตรงต้องปฏิเสธ', async ({ medexPage, page }) => {
    const oosCards = page.locator('.link-product').filter({ has: page.locator('.out-of-stock-label:visible') });
    const n = await oosCards.count();
    expect(n, 'หน้าแรกต้องมีสินค้าหมดสต็อกให้ทดสอบ').toBeGreaterThan(0);
    for (let i = 0; i < n; i++) await expect(oosCards.nth(i).locator('.btn-add-to-cart')).toBeDisabled();

    // ยิง API ตรงด้วยสินค้าหมดสต็อกตัวแรก
    const token = await gotoAndGetToken(page, () => medexPage.goto());
    const card = page.locator('.link-product').filter({ has: page.locator('.out-of-stock-label:visible') }).first();
    const name = (await card.locator('.product-name').innerText()).trim();
    const href = (await card.locator('.product-name a').getAttribute('href')) ?? '';
    const catalogId = Number(href.split('/').pop());
    const opt = card.locator('select.select-unit option').first();
    const unitId = Number(await opt.getAttribute('value'));
    const unitName = (await opt.innerText()).trim();
    const price = await medexPage.cardPrice(card);
    try {
      const res = await page.request.post(cartUrl, {
        headers: { Authorization: token },
        data: cartPayload({ catalogId, unitId, unitName, price }),
      });
      const text = await res.text();
      test.info().annotations.push({ type: 'api', description: `${name} (catalog ${catalogId}) → HTTP ${res.status()} ${text.slice(0, 160)}` });
      // ⚠️ API ปฏิเสธด้วย HTTP 200 + body {"code":"01","message":"Catalog not enough"} (ไม่ใช่ 4xx) — ยืนยันการปฏิเสธ
      // จาก body และจากการที่สินค้าไม่เข้าตะกร้าจริง แทนการเช็ค status code
      expect.soft(text, 'API ต้องตอบว่าสต็อกไม่พอ').toMatch(/not enough|ไม่พอ|out of stock/i);
      const cart = (await (await page.request.get(cartUrl, { headers: { Authorization: token } })).json()) as {
        cart: { orders?: { details?: { catalog_id: number }[] }[] } | null };
      const inCart = (cart.cart?.orders ?? []).some((o) => (o.details ?? []).some((d) => d.catalog_id === catalogId));
      expect(inCart, 'สินค้าหมดสต็อกต้องไม่เข้าตะกร้า').toBe(false);
    } finally {
      await drainCart(page, token);
    }
  });

  test('DI-17 Add-to-cart ล้มเหลว (500) ต้องแจ้งให้ลองใหม่ และไม่ขึ้นว่าอยู่ในตะกร้า', async ({ medexPage, page }) => {
    await page.route('**/arinlink/cart', (r) =>
      r.request().method() === 'POST' ? r.fulfill({ status: 500, body: '{"message":"mocked"}' }) : r.continue(),
    );
    const card = medexPage.productCard("BILAXTEN KIDS 10 MG TABLETS 10'S");
    await medexPage.setQuantity(card, 1);
    const mocked = page.waitForResponse((r) => isCartPost(r.request()), { timeout: 10_000 });
    await card.locator('.btn-add-to-cart').click();
    await confirmAddIfShown(page);
    await mocked; // ยืนยันว่า POST ถูกยิงจริงและได้ 500 ที่ mock ไว้
    await page.waitForTimeout(2000);
    await expect.soft(medexPage.inCartBadge(card)).toBeHidden();
    await expect.soft(medexPage.quantityInput(card), 'ช่องจำนวนต้องไม่ค้าง/ไม่ถูกล้าง').toHaveValue('1');
    // filter :visible — มี <code> ซ่อนของ debugbar ที่มีคำว่า error อยู่ใน DOM
    await expect(page.locator(':is(div,span,p,li):visible').filter({ hasText: /ผิดพลาด|ลองใหม่|ไม่สำเร็จ|error/i }).last(),
      'ต้องมีข้อความแจ้งผู้ใช้').toBeVisible();
  });

  test('DI-19 เข้าหน้า Tab โปรโมชั่น เมนู sidebar ต้องไฮไลต์ตรงกับหน้าปัจจุบัน', async ({ page }) => {
    await page.goto('/companies/marketplace/promotion', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    const style = (href: string) =>
      page.locator(`.menu-container a[href="${href}"]`).first().evaluate((a) => {
        const li = a.closest('li') ?? a;
        const cs = getComputedStyle(li);
        const ca = getComputedStyle(a);
        return `${li.className}|${cs.backgroundColor}|${ca.color}|${ca.fontWeight}`;
      });
    const active = await style('/companies/marketplace/promotion');
    const other = await style('/companies/marketplace/recommend');
    test.info().annotations.push({ type: 'style', description: `active=${active} | other=${other}` });
    expect(active, 'เมนูของหน้าปัจจุบันต้องมีสไตล์ต่างจากเมนูอื่น').not.toBe(other);
  });

  test('DI-20 Responsive: 1366/768/375 px ต้องไม่ล้นแนวนอน', async ({ page, browser }) => {
    // ใช้ device emulation จริง (UA + DPR + touch) ไม่ใช่แค่ย่อ viewport ของ UA เดสก์ท็อป — รอบแรกย่อ viewport เฉยๆ
    // แล้วล้นที่ 768/375 แต่บน Pixel 7/iPhone 13 จริงไม่ล้น (probe-remaining-failures.ts) เพราะ layout มือถือเลือกจาก UA ด้วย
    const { devices } = await import('@playwright/test');
    const state = await page.context().storageState();
    const targets = [
      { label: '1366 Desktop', opts: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
      { label: '768 iPad Mini', opts: devices['iPad Mini'] },
      { label: '375 iPhone SE', opts: devices['iPhone SE'] },
    ];
    const overflow: string[] = [];
    for (const t of targets) {
      const ctx = await browser.newContext({ ...t.opts, storageState: state, locale: 'th-TH' });
      const p = await ctx.newPage();
      await p.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded' });
      await p.waitForLoadState('networkidle').catch(() => {});
      await p.waitForTimeout(1000);
      const { sw, iw } = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      if (sw > iw + 1) overflow.push(`${t.label}: scrollWidth ${sw} > ${iw}`);
      await p.screenshot({ path: test.info().outputPath(`di20-${t.label.replace(/\s+/g, '-')}.png`) });
      await ctx.close();
    }
    expect(overflow).toEqual([]);
  });
});

// ══════════════════════════ C — Lazy Loading & Image ══════════════════════════

test.describe('C — Lazy Loading & Image (เคสที่เหลือ)', () => {
  test('LZ-03/LZ-05 รูปสินค้า: WebP/AVIF, ≤100KB, ขนาดใกล้ที่แสดงจริง, Cache-Control ≥ 7 วัน', async ({ loggedIn, medexPage, page }) => {
    const imgs: { url: string; type: string; bytes: number; cache: string; via: string }[] = [];
    page.on('response', (res) => {
      if (!res.url().includes('/arinlink-catalog/')) return;
      const h = res.headers();
      imgs.push({ url: res.url(), type: h['content-type'] ?? '', bytes: Number(h['content-length'] ?? 0),
        cache: h['cache-control'] ?? '', via: h['via'] ?? '' });
    });
    await medexPage.goto();
    await page.waitForTimeout(1500);
    expect(imgs.length).toBeGreaterThan(0);

    const ratios = await page.locator('.link-product .img-container img').evaluateAll((els) =>
      els.map((e) => {
        const i = e as HTMLImageElement;
        return { r: i.clientWidth ? i.naturalWidth / i.clientWidth : 0, srcset: !!i.getAttribute('srcset') };
      }),
    );
    const maxAge = (c: string) => Number(c.match(/max-age=(\d+)/)?.[1] ?? 0);

    expect.soft(imgs.filter((i) => !/webp|avif/.test(i.type)).length, 'LZ-03 รูปที่ไม่ใช่ WebP/AVIF').toBe(0);
    expect.soft(imgs.filter((i) => i.bytes > 100 * 1024).length, 'LZ-03 รูปที่ใหญ่เกิน 100KB').toBe(0);
    expect.soft(ratios.filter((x) => x.r > 2 && !x.srcset).length, 'LZ-03 รูปใหญ่กว่าที่แสดงจริง > 2 เท่าโดยไม่มี srcset').toBe(0);
    expect.soft(imgs.filter((i) => !/cloudfront/i.test(i.via)).length, 'LZ-05 รูปที่ไม่ได้มาจาก CDN').toBe(0);
    expect.soft(imgs.filter((i) => maxAge(i.cache) < 604800).length, 'LZ-05 รูปที่ Cache-Control max-age < 7 วัน').toBe(0);
  });

  test('LZ-04 / PF-01 Cold load หน้าแรก: CLS ≤ 0.1, LCP ≤ 2.5s, การ์ด 6 ใบแรกพร้อมกด ≤ 3.5s', async ({ loggedIn, page }) => {
    await page.addInitScript(VITALS_SCRIPT);
    const t0 = Date.now();
    await page.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded' });
    await page.locator('.link-product .btn-add-to-cart').nth(5).waitFor({ state: 'visible', timeout: 30_000 });
    const ready = Date.now() - t0;
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
    const { cls, lcp } = await readVitals(page);
    test.info().annotations.push({ type: 'metrics', description: `CLS=${cls.toFixed(3)} LCP=${Math.round(lcp)}ms 6-cards-ready=${ready}ms` });
    expect.soft(cls, 'LZ-04 CLS').toBeLessThanOrEqual(0.1);
    expect.soft(lcp, 'PF-01 LCP (ms)').toBeLessThanOrEqual(2500);
    expect(ready, 'PF-01 การ์ด 6 ใบแรกพร้อมกด (ms)').toBeLessThanOrEqual(3500);
  });
});

// ══════════════════════════ D — Debounce / Throttle / Idempotency ══════════════════════════

test.describe('D — Debounce / Throttle (เคสที่เหลือ)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  test('DB-03 คลิกสลับ Tab รัว 10 ครั้ง หน้าสุดท้ายต้องเป็น Tab ที่คลิกล่าสุด', async ({ page }) => {
    const tabs = ['/companies/marketplace/recommend', '/companies/marketplace/promotion', '/companies/marketplace/recommend-by-nicha'];
    let last = '';
    for (let i = 0; i < 10; i++) {
      last = tabs[i % tabs.length];
      await page.locator(`.menu-container a[href="${last}"]`).first().click({ timeout: 3000 }).catch(() => {});
    }
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1000);
    expect(new URL(page.url()).pathname).toBe(last);
  });

  test('DB-05 พิมพ์ค้นหา "paracetamol" ต่อเนื่อง ต้องยิง auto-suggest หลังหยุดพิมพ์ ไม่ใช่ทุกตัวอักษร', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (r) => { if (/auto-suggest\?q=.+/.test(r.url())) calls.push(decodeURIComponent(r.url().split('q=')[1].split('&')[0])); });
    await page.locator('#product-search').click();
    await page.locator('#product-search').pressSequentially('paracetamol', { delay: 80 });
    await page.waitForTimeout(1500);
    test.info().annotations.push({ type: 'calls', description: calls.join(', ') });
    expect(calls.length, `auto-suggest ถูกเรียก ${calls.length} ครั้ง: ${calls.join(', ')}`).toBeLessThanOrEqual(2);
  });

  test('DB-06 ยิง Add-to-cart ตรง 50 req พร้อมกันด้วย token เดียว ต้องได้ 429 และไม่มี 5xx', async ({ medexPage, page }) => {
    const token = await gotoAndGetToken(page, () => medexPage.goto());
    // สร้างตะกร้าก่อน 1 ครั้ง — ถ้ายิงพร้อมกันบนตะกร้าว่างจะไปชน BUG-008 (order ซ้ำ) ซึ่งเป็นคนละประเด็นกับ rate limit
    await page.request.post(cartUrl, { headers: { Authorization: token }, data: cartPayload(ACCIN) });
    try {
      const results = await Promise.all(
        Array.from({ length: 50 }, () =>
          page.request.post(cartUrl, { headers: { Authorization: token }, data: cartPayload(ACCIN) })
            .then((r) => r.status()).catch(() => 0)),
      );
      const counts = results.reduce<Record<number, number>>((m, s) => ({ ...m, [s]: (m[s] ?? 0) + 1 }), {});
      test.info().annotations.push({ type: 'status', description: JSON.stringify(counts) });
      expect.soft(results.filter((s) => s >= 500).length, `5xx: ${JSON.stringify(counts)}`).toBe(0);
      expect(results.filter((s) => s === 429).length, `ต้องมี 429 rate limit: ${JSON.stringify(counts)}`).toBeGreaterThan(0);
    } finally {
      await drainCart(page, token);
    }
  });

  test('DB-07 ส่ง Add-to-cart request เดิมซ้ำ 2 ครั้ง ตะกร้าต้องไม่เพิ่มซ้ำ', async ({ medexPage, page }) => {
    const token = await gotoAndGetToken(page, () => medexPage.goto());
    try {
      for (let i = 0; i < 2; i++) {
        const r = await page.request.post(cartUrl, { headers: { Authorization: token }, data: cartPayload(ACCIN) });
        expect(r.status()).toBeLessThan(300);
      }
      await medexPage.gotoCartPage();
      await expect(medexPage.cartPageRow(ACCIN.name).locator('input[type="number"]').last()).toHaveValue('1');
    } finally {
      await drainCart(page, token);
    }
  });

  test('PF-12 (small-scale) Add-to-cart พร้อมกัน 10 req บนตะกร้าว่าง ต้องได้ตะกร้า/order เดียว', async ({ medexPage, page }) => {
    // พบ 2026-10-22: บนตะกร้าว่าง POST พร้อมกัน 10 ครั้งสร้าง order แยก 10 ใบ (OR-...0039–0048), หน้าตะกร้า
    // กับ badge ชี้คนละตะกร้า และปุ่มลบในหน้าตะกร้าลบได้ทีละใบ — ไม่เกิดถ้ามีตะกร้าอยู่ก่อนแล้ว (BUG-008)
    const token = await gotoAndGetToken(page, () => medexPage.goto());
    await drainCart(page, token);
    try {
      const statuses = await Promise.all(Array.from({ length: 10 }, () =>
        page.request.post(cartUrl, { headers: { Authorization: token }, data: cartPayload(ACCIN) }).then((r) => r.status())));
      expect(statuses.every((s) => s < 300)).toBe(true);
      await page.waitForTimeout(1500);
      const cart = (await (await page.request.get(cartUrl, { headers: { Authorization: token } })).json()) as CartJson;
      const count = (await (await page.request.get(countUrl, { headers: { Authorization: token } })).json()) as {
        correlation_id: string; in_cart: { orders: unknown[] } };
      let details = 0;
      for (let i = 0; i < 100; i++) { // นับทุก detail ที่ต้องลบ = จำนวนที่ถูกสร้างจริง
        const b = (await (await page.request.get(cartUrl, { headers: { Authorization: token } })).json()) as CartJson;
        const ids = (b.cart?.orders ?? []).flatMap((o) => (o.details ?? []).map((d) => d.id));
        if (ids.length === 0) break;
        for (const id of ids) {
          await page.request.put(cartUrl, { headers: { Authorization: token }, data: { action_type: 'REMOVE_ITEM', detail_id: id } });
          details++;
        }
      }
      test.info().annotations.push({ type: 'state', description:
        `cart page ref=${cart.cart?.reference_code}, badge ref=${count.correlation_id}, ต้องลบทั้งหมด ${details} รายการ` });
      expect.soft(cart.cart?.reference_code, 'หน้าตะกร้ากับ badge ต้องเป็นตะกร้าเดียวกัน').toBe(count.correlation_id);
      expect(details, 'ยิงสินค้าเดียวกัน 10 ครั้งพร้อมกันต้องได้รายการเดียวในตะกร้า').toBe(1);
    } finally {
      await drainCart(page, token);
    }
  });
});

// ══════════════════════════ A — Front-end performance (single-user) ══════════════════════════

test.describe('A — Front-end performance แบบ single-user (เคสที่เหลือ)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  async function timeToCards(page: Page, path: string): Promise<number> {
    const t0 = Date.now();
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.locator('.link-product').first().waitFor({ state: 'visible', timeout: 30_000 });
    return Date.now() - t0;
  }

  test('PF-02 Tab สินค้าโปรโมชั่น: ครั้งแรก ≤ 3.5s, ครั้งถัดไป ≤ 1.0s', async ({ page }) => {
    const first = await timeToCards(page, '/companies/marketplace/promotion');
    await page.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded' });
    const second = await timeToCards(page, '/companies/marketplace/promotion');
    test.info().annotations.push({ type: 'metrics', description: `first=${first}ms second=${second}ms` });
    expect.soft(first, 'ครั้งแรก (ms)').toBeLessThanOrEqual(3500);
    expect(second, 'ครั้งที่ 2 (ms)').toBeLessThanOrEqual(1000);
  });

  test('PF-03 Tab สินค้าแนะนำโดย Nicha AI ≤ 3.5s', async ({ page }) => {
    const t = await timeToCards(page, '/companies/marketplace/recommend-by-nicha');
    test.info().annotations.push({ type: 'metrics', description: `${t}ms` });
    expect(t).toBeLessThanOrEqual(3500);
  });

  test('PF-04 ดูรายการสินค้าทั้งหมด ≤ 3.5s และแบ่งหน้า ไม่โหลดทั้งหมดทีเดียว', async ({ page }) => {
    const t0 = Date.now();
    await page.getByText('ดูรายการสินค้าทั้งหมด').first().click();
    await page.waitForURL((u) => !u.pathname.endsWith('/marketplace') || u.search !== '?page=1', { timeout: 15_000 }).catch(() => {});
    await page.locator('.link-product').first().waitFor({ state: 'visible', timeout: 30_000 });
    const t = Date.now() - t0;
    await page.waitForLoadState('networkidle').catch(() => {});
    const cards = await page.locator('.link-product').count();
    const paged = await page.locator('ul.pagination, a[href*="page=2"], [class*="pagination"]').count();
    // หน้านี้ใช้ infinite scroll (ยืนยันจาก probe: 24 → 26 การ์ดหลังเลื่อน) — เลื่อนแล้วต้องโหลดเพิ่ม
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 20000); await page.waitForTimeout(1500); }
    const afterScroll = await page.locator('.link-product').count();
    test.info().annotations.push({ type: 'metrics', description:
      `${t}ms, url=${page.url()}, cards=${cards} → ${afterScroll} หลังเลื่อน, pagination elements=${paged}` });
    expect.soft(paged > 0 || afterScroll > cards, 'ต้องมี pagination หรือ infinite scroll').toBe(true);
    expect(t).toBeLessThanOrEqual(3500);
  });

  test('PF-06 สลับ 3 Tab วน 3 รอบ: ตั้งแต่รอบ 2 แต่ละ Tab ≤ 1.0s', async ({ page }) => {
    const tabs = ['/companies/marketplace/recommend', '/companies/marketplace/promotion', '/companies/marketplace/recommend-by-nicha'];
    const rounds: number[][] = [];
    for (let r = 0; r < 3; r++) {
      const row: number[] = [];
      for (const t of tabs) row.push(await timeToCards(page, t));
      rounds.push(row);
    }
    test.info().annotations.push({ type: 'metrics', description: JSON.stringify(rounds) });
    expect(Math.max(...rounds.slice(1).flat()), `รอบ 2–3 (ms): ${JSON.stringify(rounds.slice(1))}`).toBeLessThanOrEqual(1000);
  });

  test('PF-07 เปิด Dropdown หมวดหมู่สินค้า / กลุ่มยา ≤ 300ms (median 3 รอบ)', async ({ page }) => {
    // วัดครั้งเดียวแกว่งมาก (รอบแรกได้ 439ms, probe วัดซ้ำ 5 รอบได้ 45–71ms) — ใช้ median 3 รอบ
    const out: Record<string, number[]> = {};
    for (const [label, target] of [['หมวดหมู่สินค้า', '#collapseCatalogGroup'], ['กลุ่มยา', '#collapseProductClasses']]) {
      out[label] = [];
      for (let i = 0; i < 3; i++) {
        await page.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        const t0 = Date.now();
        await page.locator(`.menu-container a[href="${target}"]`).first().click();
        await page.locator(target).waitFor({ state: 'visible', timeout: 5000 });
        out[label].push(Date.now() - t0);
      }
    }
    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[1];
    test.info().annotations.push({ type: 'metrics', description: JSON.stringify(out) });
    expect(Math.max(...Object.values(out).map(median)), JSON.stringify(out)).toBeLessThanOrEqual(300);
  });

  test('PF-15 Slow 4G: หน้าแรกต้องไม่มี layout shift (CLS ≤ 0.1)', async ({ page }) => {
    await page.addInitScript(VITALS_SCRIPT);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
    });
    await page.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.locator('.link-product').first().waitFor({ state: 'visible', timeout: 90_000 });
    await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {});
    const { cls, lcp } = await readVitals(page);
    test.info().annotations.push({ type: 'metrics', description: `CLS=${cls.toFixed(3)} LCP=${Math.round(lcp)}ms` });
    expect(cls).toBeLessThanOrEqual(0.1);
  });
});

// ══════════════════════════ เคสสุดท้าย 5 เคส (2026-10-22) ══════════════════════════
// โครงสร้างจาก docs/medex-productlist-perf-discovery/discover-last-five.ts + probe-db04-di18.ts:
//  - รายชื่อร้านค้า = ลิงก์ /companies/marketplace/{shopId}
//  - หมวดหมู่สินค้า/กลุ่มยา = checkbox ใน #collapseCatalogGroup / #collapseProductClasses → ยิง
//    GET {api2}/api/medex/companies/{id}/product-lists/shops?...&category_ids[]=N ใหม่ทุกครั้งที่ติ๊ก
//  - หัวใจบนการ์ด: ถ้าสินค้ายังไม่อยู่ในรายการโปรดใด → เพิ่มเข้า "รายการโปรด" (default) ทันที + toast
//    "เพิ่มในรายการโปรดแล้ว" (ไม่เปิด modal); ถ้าอยู่แล้ว → เปิด modal ที่แต่ละรายการมีปุ่ม
//    "เพิ่มในรายการโปรดนี้" / "ลบออก" ; อยู่แค่ใน default → กดหัวใจ = เอาออกทันที; ไอคอน heart-red = อยู่ในรายการ

test.describe('เคสสุดท้าย — PF-05 / DI-13 / DI-18 / LZ-06 / DB-04', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  test('PF-05 เลือกร้านจาก "รายชื่อร้านค้า" หน้าร้านต้องโหลด ≤ 3.5s', async ({ page }) => {
    await page.locator('.menu-container a').filter({ hasText: 'รายชื่อร้านค้า' }).first().click();
    // รายชื่อร้านเปิดเป็น mega-menu กว้างที่ render นอก .menu-container
    const shop = page.getByRole('link', { name: 'Arincare', exact: true }).first();
    await shop.waitFor({ state: 'visible', timeout: 5000 });
    const href = await shop.getAttribute('href');
    const t0 = Date.now();
    await shop.click();
    await page.waitForURL((u) => u.pathname === href, { timeout: 15_000 });
    await page.locator('.link-product').first().waitFor({ state: 'visible', timeout: 30_000 });
    const t = Date.now() - t0;
    test.info().annotations.push({ type: 'metrics', description: `${href} ${t}ms, cards=${await page.locator('.link-product').count()}` });
    expect(t).toBeLessThanOrEqual(3500);
  });

  test('DI-13 เพิ่มลงตะกร้าปกติ: SKU/หน่วย/จำนวน/ราคาถูกต้อง, badge การ์ด + ไอคอนตะกร้าอัปเดต', async ({ medexPage, page }) => {
    const token = await gotoAndGetToken(page, () => medexPage.goto());
    await drainCart(page, token);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    const name = "BILAXTEN KIDS 10 MG TABLETS 10'S";
    const card = medexPage.productCard(name);
    const unit = (await medexPage.unitSelect(card).locator('option').first().innerText()).trim();
    const price = await medexPage.cardPrice(card);
    try {
      await medexPage.setQuantity(card, 2);
      const post = page.waitForResponse((r) => isCartPost(r.request()), { timeout: 10_000 });
      await card.locator('.btn-add-to-cart').click();
      await confirmAddIfShown(page);
      expect((await post).status()).toBeLessThan(300);
      await page.waitForTimeout(1500);

      const cart = (await (await page.request.get(cartUrl, { headers: { Authorization: token } })).json()) as {
        cart: { reference_code?: string; orders?: { details?: { catalog_id: number; quantity: number; unit_name?: string; price_per_unit?: number }[] }[] } | null };
      const count = (await (await page.request.get(countUrl, { headers: { Authorization: token } })).json()) as { count: number; correlation_id: string };
      const details = (cart.cart?.orders ?? []).flatMap((o) => o.details ?? []);
      test.info().annotations.push({ type: 'cart', description:
        `cart ref=${cart.cart?.reference_code} badge ref=${count.correlation_id} count=${count.count} details=${JSON.stringify(details.map((d) => ({ c: d.catalog_id, q: d.quantity, u: d.unit_name, p: d.price_per_unit })))}` });
      expect(details.length, 'ตะกร้าต้องมี 1 รายการ').toBe(1);
      expect(details[0].quantity).toBe(2);
      expect.soft(Number(details[0].price_per_unit), `ราคาต่อหน่วยต้องเท่าบนการ์ด (${price})`).toBe(price);
      await expect.soft(medexPage.cartCountBadge, 'ตัวเลขบนไอคอนตะกร้า').toHaveText(/^\s*1\s*$/);
      await expect.soft(medexPage.inCartBadge(card), 'badge "อยู่ในตะกร้าแล้ว" บนการ์ด').toContainText(`2 ${unit}`);
      expect.soft(details[0].unit_name?.trim(), 'หน่วยต้องตรงกับ Dropdown').toBe(unit);
    } finally {
      await drainCart(page, token);
    }
  });

  test('DI-18 ปุ่มหัวใจ: เพิ่ม/ลบรายการโปรด สถานะคงอยู่หลัง reload และกดรัวไม่เพี้ยน', async ({ medexPage, page }) => {
    // พฤติกรรมจริง (probe-badge-heart.ts / restore-favorite.ts): สินค้าที่ไม่อยู่ในรายการใด → กดหัวใจ = เพิ่มเข้า
    // default + toast; สินค้าที่อยู่แค่ใน default → กดหัวใจ = เอาออกทันที (toggle); อยู่ในรายการที่สร้างเอง → เปิด modal
    const cards = page.locator('.link-product').filter({ hasNot: page.locator('.out-of-stock-label:visible') });
    let name = '';
    const n = await cards.count();
    for (let i = 0; i < n && !name; i++) {
      const src = (await medexPage.favoriteButton(cards.nth(i)).locator('img').getAttribute('src')) ?? '';
      if (!src.includes('heart-red')) name = (await cards.nth(i).locator('.product-name').innerText()).trim();
    }
    expect(name, 'ต้องมีการ์ดที่ยังไม่อยู่ในรายการโปรด').not.toBe('');
    const heart = () => medexPage.favoriteButton(medexPage.productCard(name));
    const isRed = async () => ((await heart().locator('img').getAttribute('src')) ?? '').includes('heart-red');
    const reload = async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {}); };

    try {
      // 1) เพิ่ม
      await heart().click();
      await expect(page.getByText('เพิ่มในรายการโปรดแล้ว').first(), 'ต้องมี toast ยืนยัน').toBeVisible({ timeout: 5000 });
      await expect.poll(isRed, { message: 'หัวใจต้องแดงทันที' }).toBe(true);
      await reload();
      expect(await isRed(), 'หลัง reload ต้องยังอยู่ในรายการโปรด').toBe(true);

      // 2) ยกเลิก (กดหัวใจซ้ำ)
      await heart().click();
      await expect.poll(isRed, { message: 'กดซ้ำแล้วหัวใจต้องไม่แดง' }).toBe(false);
      await reload();
      expect(await isRed(), 'หลัง reload ต้องไม่อยู่ในรายการโปรด').toBe(false);

      // 3) กดรัว 5 ครั้ง (คี่) → UI ก่อน reload ต้องตรงกับหลัง reload และควรจบที่ "อยู่ในรายการ"
      for (let i = 0; i < 5; i++) await heart().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(3000);
      const uiRed = await isRed();
      await reload();
      const serverRed = await isRed();
      test.info().annotations.push({ type: 'rapid', description: `${name}: กดรัว 5 ครั้ง → UI=${uiRed ? 'แดง' : 'ไม่แดง'}, หลัง reload=${serverRed ? 'แดง' : 'ไม่แดง'}` });
      expect(serverRed, 'สถานะหลัง reload ต้องตรงกับที่ UI แสดง (ไม่สลับเพี้ยน)').toBe(uiRed);
      expect.soft(serverRed, 'กดคี่ครั้งจากสถานะไม่แดง ควรจบที่แดง').toBe(true);
    } finally {
      // คืนสถานะเดิม: ไม่อยู่ในรายการโปรด
      await reload();
      for (let i = 0; i < 3 && (await isRed()); i++) {
        await heart().click();
        const modal = page.locator('.modal-body:visible');
        if (await modal.isVisible({ timeout: 2000 }).catch(() => false)) {
          const rm = modal.getByRole('button', { name: 'ลบออก' });
          while (await rm.count()) { await rm.first().click(); await page.waitForTimeout(1200); }
          await page.keyboard.press('Escape');
        }
        await page.waitForTimeout(1500);
        await reload();
      }
    }
  });

  test('LZ-06 รูปใน sidebar (Nicha AI) ต้อง lazy-load และบีบอัดเหมือนรูปสินค้า', async ({ page }) => {
    const imgs = await page.locator('img').evaluateAll((els) =>
      els.map((e) => {
        const i = e as HTMLImageElement;
        const r = i.getBoundingClientRect();
        return { src: i.src.split('/').pop(), x: r.left, top: r.top + window.scrollY, w: i.clientWidth,
          nat: i.naturalWidth, loading: i.getAttribute('loading'), inMain: !!i.closest('.link-product') };
      }).filter((x) => !x.inMain && x.x < 260 && x.w > 100 && x.w < 300 && x.top > 600));
    test.info().annotations.push({ type: 'images', description: JSON.stringify(imgs) });
    expect(imgs.length, 'ต้องเจอรูปใน sidebar Nicha AI').toBeGreaterThan(0);
    expect.soft(imgs.filter((i) => i.loading !== 'lazy').map((i) => i.src), 'รูป sidebar ที่ไม่ lazy').toEqual([]);
    expect.soft(imgs.filter((i) => i.w && i.nat / i.w > 2).map((i) => `${i.src} ${i.nat}px→${i.w}px`), 'รูป sidebar ใหญ่เกินที่แสดง > 2 เท่า').toEqual([]);
  });

  test('DB-04 ติ๊กหมวดหมู่สลับรัว 5 ครั้งใน 2s ผลสุดท้ายต้องตรงกับหมวดที่เลือกล่าสุด', async ({ page }) => {
    await page.locator('.menu-container a[href="#collapseCatalogGroup"]').click();
    const boxes = page.locator('#collapseCatalogGroup input.checkbox');
    await boxes.nth(4).waitFor({ state: 'visible', timeout: 5000 });
    const started: string[] = [];
    const aborted: string[] = [];
    let lastResponse = '';
    page.on('request', (r) => { if (r.url().includes('/product-lists/shops')) started.push(r.url()); });
    page.on('requestfailed', (r) => { if (r.url().includes('/product-lists/shops')) aborted.push(r.url()); });
    page.on('response', (r) => { if (r.url().includes('/product-lists/shops')) lastResponse = r.url(); });

    for (let i = 0; i < 5; i++) {
      if (i > 0) await boxes.nth(i - 1).uncheck();
      await boxes.nth(i).check();
      await page.waitForTimeout(300);
    }
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(2000);
    const ids = (u: string) => [...new URL(u).searchParams.getAll('category_ids[]')].sort().join(',');
    const lastStarted = started[started.length - 1] ?? '';
    test.info().annotations.push({ type: 'requests', description:
      `started=${started.length} aborted=${aborted.length} last started ids=[${ids(lastStarted)}] last response ids=[${ids(lastResponse || lastStarted)}]` });
    expect(lastStarted, 'ต้องมีการยิง API เมื่อเลือกหมวด').not.toBe('');
    expect(ids(lastStarted).split(',').filter(Boolean).length, 'request สุดท้ายต้องมีหมวดเดียว (ที่ติ๊กล่าสุด)').toBe(1);
    expect(ids(lastResponse), 'response ที่มาถึงทีหลังสุดต้องเป็นของหมวดล่าสุด (ไม่สลับกลับ)').toBe(ids(lastStarted));
  });
});
