import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';

/**
 * MedEx React V2 — search_logs (19), security อ่านอย่างเดียว (21), non-functional (22), UI วัดค่า (28)
 * ร้าน Watcharin TestTest (1469) · DB staging อ่านอย่างเดียว
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/nfr.spec.ts --project=chromium
 */
const COMPANY = 1469;
type Log = { id: number; query: string; link_catalog_group_id: number | null; result_count: number };
const maxId = async () => (await dbQuery<{ m: number }>('SELECT COALESCE(MAX(id),0) m FROM search_logs WHERE company_id=?', [COMPANY]))[0].m;
const logsAfter = (id: number) => dbQuery<Log>('SELECT id, query, link_catalog_group_id, result_count FROM search_logs WHERE company_id=? AND id>? ORDER BY id', [COMPANY, id]);
async function search(page: Page, q: string) {
  await new MedExV2Page(page).goto(`/?q=${encodeURIComponent(q)}`);
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`ผลการค้นหา|ไม่พบสินค้า`) })).toBeVisible();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500); // log เขียนแบบ async
}

test.describe('MedEx V2 · search_logs / security / NFR / UI', () => {
  useLoggedIn();

  // ---------- 19 search_logs ----------
  test('TC-MXV2-190 ค้นหา → บันทึก search_logs query/result_count/หมวด NULL', async ({ page }) => {
    const id0 = await maxId();
    await search(page, 'para');
    const rows = await logsAfter(id0);
    expect(rows, 'มีแถวใหม่ 1 แถว').toHaveLength(1);
    expect(rows[0]).toMatchObject({ query: 'para', link_catalog_group_id: null });
    expect(rows[0].result_count).toBeGreaterThan(0);
  });

  test('TC-MXV2-191 เปลี่ยนหน้า / refresh ใน 60 วิ / ติ๊กกลุ่มยา-ผู้ผลิต ไม่บันทึกซ้ำ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await search(page, 'para');
    const id0 = await maxId();
    await v2.pager().getByRole('button', { name: 'หน้าถัดไป' }).click();
    await expect(v2.pager()).toContainText(/หน้า 2 จาก/);
    await page.waitForTimeout(1500);
    expect(await logsAfter(id0), 'เปลี่ยนหน้า').toHaveLength(0);
    await page.reload();
    await page.waitForTimeout(2000);
    expect(await logsAfter(id0), 'refresh ใน 60 วิ').toHaveLength(0);
    for (const box of [/^ยาฆ่าเชื้อรา/, /^CEE-500/]) { // กลุ่มยา / ผู้ผลิต (ค้นใหม่ทุกครั้ง เพราะติ๊กแล้วตัวกรองอื่นหดลง)
      await search(page, 'para');
      await page.getByRole('checkbox', { name: box }).check();
      await page.waitForTimeout(2000);
    }
    expect(await logsAfter(id0), 'ติ๊กกลุ่มยา/ผู้ผลิต').toHaveLength(0);
  });

  test('TC-MXV2-192 ติ๊กหมวด 1 หมวด = id หมวด / 2 หมวด = NULL', async ({ page }) => {
    // หา id หมวด 2 ตัวจากผลค้น para ก่อน แล้วเปิด URL ตรงด้วยคำใหม่ — กันถูกตัดซ้ำ 60 วิ กับแถว NULL ของคำค้นเปล่า
    await search(page, 'para');
    const cats = page.getByRole('checkbox');
    await cats.nth(0).check();
    await expect(page).toHaveURL(/category_ids=\d+/);
    await cats.nth(1).check();
    await expect(page).toHaveURL(/category_ids=\d+(,|%2C)\d+/);
    const [a, b] = new URL(page.url()).searchParams.get('category_ids')!.split(',').map(Number);
    const id0 = await maxId();
    await search(page, `QA-MXV2-CAT1-${Date.now()}`.slice(0, 20));
    const q1 = (await logsAfter(id0)).at(-1)!.query;
    const id1 = await maxId();
    await new MedExV2Page(page).goto(`/?q=paracetamol&category_ids=${a}`);
    await page.waitForTimeout(2500);
    await new MedExV2Page(page).goto(`/?q=parac&category_ids=${a},${b}`);
    await page.waitForTimeout(2500);
    const rows = await logsAfter(id1);
    expect(q1, 'คำค้นทดสอบถูกบันทึก').toMatch(/^QA-MXV2-CAT1/);
    expect(rows.map((r) => [r.query, r.link_catalog_group_id]), '1 หมวด → id, 2 หมวด → NULL').toEqual([['paracetamol', a], ['parac', null]]);
  });

  test('TC-MXV2-193 ค้นคำเดิมหลัง 60 วิ บันทึกแถวใหม่', async ({ page }) => {
    test.setTimeout(150_000);
    await search(page, 'amox');
    const id0 = await maxId();
    await page.waitForTimeout(61_000);
    await search(page, 'amox');
    const rows = await logsAfter(id0);
    expect(rows.map((r) => r.query)).toEqual(['amox']);
  });

  // ---------- 21 security (อ่านอย่างเดียว) ----------
  test('TC-MXV2-218 XSS ในช่องค้นหา / ค้นในร้าน แสดงเป็นข้อความ ไม่รัน script', async ({ page }) => {
    const payload = '<img src=x onerror=alert(1)>';
    let fired = false;
    page.on('dialog', async (d) => { fired = true; await d.dismiss(); });
    const v2 = new MedExV2Page(page);
    await v2.goto(`/?q=${encodeURIComponent(payload)}`);
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(page.getByRole('main')).toContainText(payload);
    await v2.goto(`/suppliers/VNgInLfgga?q=${encodeURIComponent(payload)}`);
    await page.waitForLoadState('networkidle').catch(() => {});
    expect(await page.locator('img[src="x"]').count(), 'ไม่มี <img> จาก payload').toBe(0);
    expect(fired, 'ไม่มี alert').toBe(false);
  });

  // ---------- 22 NFR ----------
  test('TC-MXV2-223 ฟอนต์ IBM Plex Sans Thai ทั้งเว็บ + CTA หลักสีแดงเดียวกัน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const reds = new Set<string>();
    for (const p of ['/', '/?q=para', '/suppliers/VNgInLfgga/catalogs/1384', '/cart']) {
      await v2.goto(p);
      await page.waitForLoadState('networkidle').catch(() => {});
      const fonts = await page.evaluate(() => [...new Set([...document.querySelectorAll('body, h1, h2, p, button, a, input')].map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()))]);
      for (const f of fonts) expect(f, `${p} font`).toMatch(/IBM Plex Sans Thai/i);
      const cta = page.getByRole('button', { name: /^(ค้นหา|ใส่ตะกร้า|หยิบลงตะกร้าร้านนี้|เพิ่มลงตะกร้า)$/ }).first();
      reds.add(await cta.evaluate((e) => getComputedStyle(e).backgroundColor));
    }
    expect([...reds], 'CTA หลักสีเดียว').toHaveLength(1);
  });

  test('TC-MXV2-226 วัดเวลาโหลด LCP หน้าแรก / ค้นหา / PDP / ตะกร้า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const out: Record<string, number> = {};
    for (const [n, p] of [['หน้าแรก', '/'], ['ค้นหา', '/?q=para'], ['PDP', '/suppliers/VNgInLfgga/catalogs/1384'], ['ตะกร้า', '/cart']]) {
      await v2.goto(p);
      await page.waitForLoadState('networkidle').catch(() => {});
      out[n] = Math.round(await page.evaluate(() => new Promise<number>((res) => {
        new PerformanceObserver((l) => { const e = l.getEntries(); res(e[e.length - 1].startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
        setTimeout(() => res(-1), 3000);
      })));
    }
    test.info().annotations.push({ type: 'LCP (ms)', description: JSON.stringify(out) });
    console.log('LCP', JSON.stringify(out));
    for (const [n, v] of Object.entries(out)) expect(v, `${n} LCP ≤ 4000ms (ไม่มี baseline P0.C)`).toBeLessThanOrEqual(4000);
  });

  // ---------- 28 UI (วัดค่า) ----------
  test('TC-MXV2-347 การ์ดในแถวเดียวกัน ราคา/ปุ่มอยู่แนวเดียวกัน', async ({ page }) => {
    await new MedExV2Page(page).goto('/');
    const region = page.getByRole('region', { name: '📌 สินค้าปักตะกร้า' });
    await expect(region).toBeVisible({ timeout: 20_000 });
    const ys = await region.getByRole('button', { name: /^(เพิ่มลงตะกร้า|สินค้าหมด)$/ }).evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
    const rows = new Map<number, number[]>();
    // ปุ่มในแถวเดียวกันห่างกันไม่เกิน 40px ถือเป็นแถวเดียว
    for (const y of ys) { const k = [...rows.keys()].find((r) => Math.abs(r - y) < 40) ?? y; rows.set(k, [...(rows.get(k) ?? []), y]); }
    for (const [k, v] of rows) expect(Math.max(...v) - Math.min(...v), `ปุ่มแถว y≈${k}`).toBeLessThanOrEqual(1);
  });

  test('TC-MXV2-353 จอ 390: ปุ่มใกล้กันห่าง ≥ 8px badge ไม่ทับไอคอนอื่น', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await new MedExV2Page(page).goto('/cart');
    await page.waitForLoadState('networkidle').catch(() => {});
    const gap = (sel: string) => page.evaluate((s) => {
      const r = [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0);
      let min = Infinity;
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        if (Math.abs(r[i].top - r[j].top) > 10) continue;
        const d = r[i].left < r[j].left ? r[j].left - r[i].right : r[i].left - r[j].right;
        min = Math.min(min, d);
      }
      return min;
    }, sel);
    const header = await gap('header a[href="/buy-again"], header button[aria-haspopup], header a[href="/cart"]');
    expect(header, 'ไอคอน header').toBeGreaterThanOrEqual(8);
    const line = await page.evaluate(() => {
      const del = [...document.querySelectorAll('main button[aria-label^="ลบ "]')].map((e) => e.getBoundingClientRect());
      const plus = [...document.querySelectorAll('main button[aria-label="เพิ่มจำนวน"]')].map((e) => e.getBoundingClientRect());
      return Math.min(...del.flatMap((d) => plus.filter((p) => Math.abs(p.top - d.top) < 20).map((p) => Math.abs(d.left - p.right))));
    });
    test.info().annotations.push({ type: 'gap', description: `header ${header}px · ปุ่ม + กับลบ ${line}px` });
    if (Number.isFinite(line)) expect(line, 'ปุ่ม + กับปุ่มลบ').toBeGreaterThanOrEqual(8);
  });

  test('TC-MXV2-358 ซูม 200% (เทียบจอกว้าง 640) / แนวนอน 844×390 ไม่ล้นแนวนอน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    for (const vp of [{ width: 640, height: 450 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(vp);
      for (const p of ['/', '/?q=para', '/cart']) {
        await v2.goto(p);
        await page.waitForLoadState('networkidle').catch(() => {});
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `${vp.width}×${vp.height} ${p} ล้นแนวนอน`).toBeLessThanOrEqual(0);
      }
    }
  });
  test('TC-MXV2-362 จอ 390/360: ปุ่มสั้นไม่ตัดกลางคำ ไม่ขึ้น 2 บรรทัด', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const bad: string[] = [];
    for (const w of [390, 360]) {
      await page.setViewportSize({ width: w, height: 844 });
      for (const p of ['/', '/cart', '/suppliers/VNgInLfgga/catalogs/1384', '/favorite-product-list']) {
        await v2.goto(p);
        await page.waitForLoadState('networkidle').catch(() => {});
        // ปุ่ม/ลิงก์ข้อความสั้น (≤ 15 ตัวอักษร) ที่สูงเกิน 1.5 เท่าของ line-height = ขึ้น 2 บรรทัด
        const wrapped = await page.evaluate(() => [...document.querySelectorAll('main button, main a')]
          .filter((e) => { const t = (e as HTMLElement).innerText.trim(); return t && t.length <= 15 && !t.includes('฿') && !e.querySelector('img'); }) // ปุ่มหน่วย+ราคา ออกแบบเป็น 2 บรรทัด
          .filter((e) => { const cs = getComputedStyle(e); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
            const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().height > lh * 1.5; })
          .map((e) => (e as HTMLElement).innerText.replace(/\s+/g, '/')));
        bad.push(...[...new Set(wrapped)].map((t) => `${w}px ${p}: ${t}`));
      }
    }
    test.info().annotations.push({ type: 'wrapped', description: bad.join(' | ') });
    expect(bad, 'ข้อความปุ่มที่ขึ้น 2 บรรทัด').toEqual([]);
  });
});
