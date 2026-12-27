import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { note } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 22 (Responsive / NFR) + 28 (UI / Visual) อ่านอย่างเดียว วัดจาก computed style ในหน้าจริง
 * ค่าอ้างอิง: docs/medex-v2-discovery/ui-visual/measure.json (วัด 24/12/2026)
 * baseline ภาพ (TC-365): รันครั้งแรกด้วย --update-snapshots=missing
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/ui.spec.ts --project=chromium
 */
const PAGES = [
  '/', '/?q=para', '/promotion', '/shops', '/suppliers/s51FtKq6Vr', '/suppliers/VNgInLfgga/catalogs/1384',
  '/cart', '/buy-again', '/order-management/order', '/favorite-product-list', '/rewards',
];
const CARD_PAGES = ['/', '/?q=para', '/suppliers/VNgInLfgga', '/promotion', '/buy-again'];
const RED = 'rgb(227, 30, 36)';
const FONT = '"IBM Plex Sans Thai"';

async function open(page: Page, path: string, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  await new MedExV2Page(page).goto(path);
  await page.waitForTimeout(500);
}

const hScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** element ที่มีข้อความและมองเห็นได้ แต่ font-family ไม่ขึ้นต้นด้วยฟอนต์หลัก */
const fontOffenders = (page: Page, font: string) =>
  page.evaluate((font) => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      const ff = getComputedStyle(el).fontFamily;
      // โค้ด (คูปอง/PCO/รหัสสมาชิก) ใช้ monospace โดยตั้งใจ — ไม่นับ
      if (!ff.startsWith(font) && !ff.startsWith('ui-monospace')) out.push(`${el.tagName} "${el.textContent!.trim().slice(0, 20)}" → ${ff}`);
    }
    return out.slice(0, 10);
  }, font);

/** สไตล์ของ element แรกที่ตรงเงื่อนไข: ราคา / ชื่อสินค้า / ปุ่มหยิบลงตะกร้า */
const cardStyle = (page: Page) =>
  page.evaluate(() => {
    const vis = (e: Element) => (e as HTMLElement).offsetParent !== null;
    const pick = (e: Element | undefined) => {
      if (!e) return null;
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return { fs: s.fontSize, fw: s.fontWeight, color: s.color, bg: s.backgroundColor, h: Math.round(r.height), clamp: s.webkitLineClamp };
    };
    const main = document.querySelector('main')!;
    const price = [...main.querySelectorAll('*')].find((e) => vis(e) && e.children.length === 0 && /^฿[\d,.]+$/.test(e.textContent!.trim()));
    const card = main.querySelector('a[aria-label^="ดูรายละเอียด "]');
    const nameText = card?.getAttribute('aria-label')!.replace('ดูรายละเอียด ', '');
    const name = [...main.querySelectorAll('a')].find((a) => vis(a) && a.textContent!.trim() === nameText && !a.getAttribute('aria-label'));
    const btn = [...main.querySelectorAll('button')].find((b) => vis(b) && /^(เพิ่มลงตะกร้า|ใส่ตะกร้า)$/.test(b.textContent!.trim()));
    return { price: pick(price), name: pick(name), btn: pick(btn) };
  });

test.describe('MedEx V2 · Responsive / UI', () => {
  useLoggedIn();
  test.setTimeout(300_000);

  test('TC-MXV2-220 มือถือ 390×844 ไม่มี scroll แนวนอนทุกหน้า', async ({ page }) => {
    for (const path of PAGES) {
      await open(page, path, 390, 844);
      expect.soft(await hScroll(page), path).toBeLessThanOrEqual(1);
    }
  });

  test('TC-MXV2-221 จอ 900px layout ไม่แตก', async ({ page }) => {
    for (const path of PAGES) {
      await open(page, path, 900);
      expect.soft(await hScroll(page), path).toBeLessThanOrEqual(1);
    }
  });

  test('TC-MXV2-222 ไม่มี console error / response ≥ 400 ในหน้าหลัก', async ({ page }) => {
    const bad: string[] = [];
    page.on('pageerror', (e) => bad.push(`pageerror ${e.message.slice(0, 120)}`));
    page.on('console', (m) => { if (m.type() === 'error') bad.push(`console ${m.text().slice(0, 120)} @ ${page.url()}`); });
    page.on('response', (r) => {
      const u = r.url();
      if (r.status() >= 400 && /arincare\.com/.test(u)) bad.push(`${r.status()} ${u.slice(0, 120)}`);
    });
    for (const path of PAGES) await open(page, path, 1440);
    test.info().annotations.push({ type: 'พบ', description: bad.join('\n') || '-' });
    expect(bad).toEqual([]);
  });

  test('TC-MXV2-349 ฟอนต์ IBM Plex Sans Thai ทุกหน้า × 390/768/1440', async ({ page }) => {
    for (const w of [390, 768, 1440]) {
      for (const path of PAGES) {
        await open(page, path, w);
        expect.soft(await fontOffenders(page, FONT), `${w} ${path}`).toEqual([]);
      }
    }
  });

  test('TC-MXV2-350 ราคา/ชื่อสินค้า ขนาดเดียวกันทุกหน้า', async ({ page }) => {
    for (const w of [390, 1440]) {
      for (const path of CARD_PAGES) {
        await open(page, path, w);
        const s = await cardStyle(page);
        const at = `${w} ${path}`;
        expect.soft(s.price, `${at} ราคา`).toMatchObject({ fs: '19px', fw: '700', color: RED });
        expect.soft(s.name, `${at} ชื่อสินค้า`).toMatchObject({ fs: '15px' });
      }
    }
  });

  test('TC-MXV2-359 ปุ่มหลักสีแดง ขนาด/ความสูงเดียวกันทุกหน้า', async ({ page }) => {
    for (const w of [390, 1440]) {
      for (const path of CARD_PAGES) {
        await open(page, path, w);
        expect.soft((await cardStyle(page)).btn, `${w} ${path} ปุ่ม`).toMatchObject({ fs: '16px', bg: RED, h: 36 });
      }
    }
  });

  test('TC-MXV2-355 ไม่มี scroll แนวนอน 7 ขนาดจอ + header sticky + 1920 เนื้อหาอยู่กลาง', async ({ page }) => {
    for (const w of [360, 390, 768, 1024, 1280, 1440, 1920]) {
      for (const path of PAGES) {
        await open(page, path, w);
        expect.soft(await hScroll(page), `${w} ${path}`).toBeLessThanOrEqual(1);
      }
      const pos = await page.evaluate(() => getComputedStyle(document.querySelector('header')!).position);
      expect.soft(pos, `${w} header`).toBe('sticky');
    }
    await open(page, '/', 1920);
    const box = await page.evaluate(() => {
      const h = document.querySelector('main h2')!.getBoundingClientRect();
      return { left: Math.round(h.left), right: Math.round(window.innerWidth - h.right) };
    });
    expect(box.left, 'เนื้อหาไม่ยืดชิดขอบที่ 1920').toBeGreaterThan(100);
  });

  test('TC-MXV2-357 เป้ากดที่ 390 ≥ 24×24 และปุ่มหลักสูง ≥ 44', async ({ page }) => {
    for (const path of ['/', '/cart', '/favorite-product-list', '/promotion', '/?q=para']) {
      await open(page, path, 390, 844);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main button, main a, header button, header a')]
          .filter((e) => e.offsetParent && !e.closest('p'))
          .map((e) => ({ e, r: e.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && (r.width < 24 || r.height < 24))
          .map(({ e, r }) => `${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)}`)
          .slice(0, 10),
      );
      expect.soft(small, `${path} เป้ากด < 24px`).toEqual([]);
      const s = await cardStyle(page);
      if (s.btn) expect.soft(s.btn.h, `${path} ปุ่มหยิบลงตะกร้า (แนวทาง ≥ 44px)`).toBeGreaterThanOrEqual(44);
    }
  });

  test('TC-MXV2-361 ชื่อสินค้ายาวตัด 2 บรรทัด', async ({ page }) => {
    for (const w of [390, 1440]) {
      await open(page, '/?q=PROPRANOLOL', w);
      const s = await cardStyle(page);
      expect.soft(s.name?.clamp, `${w} line-clamp`).toBe('2');
      expect.soft(await hScroll(page), `${w}`).toBeLessThanOrEqual(1);
    }
  });

  test('TC-MXV2-365 visual regression 10 หน้า × 390/768/1440', async ({ page }) => {
    for (const w of [390, 768, 1440]) {
      for (const path of PAGES) {
        await open(page, path, w);
        const name = `${w}${path.replace(/[^a-z0-9]+/gi, '_')}.png`;
        await expect.soft(page).toHaveScreenshot(name, {
          maxDiffPixelRatio: 0.02,
          animations: 'disabled',
          mask: [
            page.locator('img'),
            page.getByRole('main').getByText(/LC-\d{6}-|หมดอายุ|\d+:\d{2}/),
            new MedExV2Page(page).rewardsChip(),
            new MedExV2Page(page).cartLink(),
            new MedExV2Page(page).shipTo(),
          ],
        });
      }
    }
  });

  test('TC-MXV2-363 contrast ข้อความ ≥ 4.5:1 (ตัวใหญ่ ≥ 3:1) ทุกหน้าหลัก', async ({ page }) => {
    test.setTimeout(240_000);
    const out: string[] = [];
    let fails = 0;
    for (const path of PAGES) {
      await open(page, path, 1440);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
        const lum = ([r, g, b]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const bgOf = (el: Element | null): number[] | null => {
          for (; el; el = el.parentElement) {
            const s = getComputedStyle(el);
            if (s.backgroundImage !== 'none') return null; // พื้นเป็นรูป/gradient — ข้าม
            const c = rgb(s.backgroundColor);
            if (c.length >= 3 && (c[3] ?? 1) > 0.9) return c;
          }
          return [255, 255, 255];
        };
        const bad: string[] = [];
        let n = 0;
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
          if (![...el.childNodes].some((x) => x.nodeType === 3 && x.textContent!.trim())) continue;
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height || getComputedStyle(el).visibility === 'hidden' || el.closest('[aria-hidden=true]')) continue;
          const s = getComputedStyle(el);
          if (Number(s.opacity) < 0.5) continue;
          const bg = bgOf(el); if (!bg) continue;
          const fg = rgb(s.color);
          const a = fg[3] ?? 1;
          const mix = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
          const L1 = lum(mix), L2 = lum(bg);
          const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
          const fs = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700;
          const need = fs >= 24 || (fs >= 18.66 && bold) ? 3 : 4.5;
          const disabled = (el.closest('button,input') as HTMLButtonElement | null)?.disabled;
          n++;
          if (ratio < need && !disabled) bad.push(`"${el.textContent!.trim().slice(0, 18)}" ${ratio.toFixed(2)} ${s.color}/${`rgb(${bg.slice(0, 3).join(', ')})`} ${fs}px`);
        }
        return { n, bad: [...new Set(bad)] };
      });
      fails += r.bad.length;
      out.push(`${path}: ${r.n} ข้อความ ไม่ผ่าน ${r.bad.length}${r.bad.length ? ' ' + r.bad.slice(0, 4).join(' ; ') : ''}`);
    }
    note(out.join(' ‖ '));
    expect.soft(fails, 'ข้อความที่ contrast ไม่ถึงเกณฑ์').toBe(0);
  });

  test('TC-MXV2-224 / 364 ใช้คีย์บอร์ดล้วน: focus มองเห็น + dialog Esc คืน focus', async ({ page }) => {
    test.setTimeout(180_000);
    await open(page, '/', 1440);
    const stops: string[] = [];
    let invisible = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== 'none' && s.boxShadow !== '');
        const r = e.getBoundingClientRect();
        return { t: `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent || (e as HTMLInputElement).placeholder || '').trim().slice(0, 16)}"`, ring, y: Math.round(r.top), vis: r.width > 0 && r.height > 0 };
      });
      if (!f) continue;
      if (!f.ring || !f.vis) invisible++;
      stops.push(`${f.t}${f.ring ? '' : ' [ไม่มี focus ring]'}`);
    }
    // dialog: แลกของผ่านเจ้าหน้าที่ — เปิดด้วย Enter ปิดด้วย Esc
    await open(page, '/rewards', 1440);
    const btn = page.getByRole('button', { name: 'แลกของผ่านเจ้าหน้าที่' });
    await btn.focus();
    await page.keyboard.press('Enter');
    const opened = await page.getByRole('dialog').isVisible().catch(() => false);
    const inDialog = await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const closed = !(await page.getByRole('dialog').isVisible().catch(() => false));
    const back = await btn.evaluate((b) => b === document.activeElement);
    // ใส่ตะกร้าด้วยคีย์บอร์ด: focus ปุ่มแรกในผลค้นหา (ไม่กดจริง เพื่อไม่แก้ตะกร้า)
    await open(page, '/?q=para', 1440);
    let reachAdd = false;
    for (let i = 0; i < 80 && !reachAdd; i++) {
      await page.keyboard.press('Tab');
      reachAdd = await page.evaluate(() => /ใส่ตะกร้า/.test(document.activeElement?.textContent ?? ''));
    }
    note(`Tab หน้าแรก ${stops.length} จุด ไม่มี ring ${invisible}: ${stops.join(' → ').slice(0, 900)} | dialog เปิดด้วย Enter ${opened} focus ใน dialog ${inDialog} Esc ปิด ${closed} คืน focus ${back} | Tab ถึงปุ่มใส่ตะกร้า ${reachAdd}`);
    expect.soft(invisible, 'ทุกจุด focus มี ring มองเห็น').toBe(0);
    expect.soft(opened && inDialog && closed && back, 'dialog ใช้คีย์บอร์ดได้และคืน focus').toBe(true);
    expect.soft(reachAdd, 'Tab ไปถึงปุ่มใส่ตะกร้า').toBe(true);
  });

  test('TC-MXV2-344 layout หน้าแรก 1440', async ({ page }) => {
    await open(page, '/', 1440);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'results/medex-v2/layout-home-1440.png' });
    const x = async (l: import('@playwright/test').Locator) => (await l.first().boundingBox().catch(() => null)) ?? null;
    const v2 = new MedExV2Page(page);
    const header = {
      logo: await x(page.getByRole('link', { name: /MedEx/ })),
      search: await x(page.getByRole('combobox').or(page.getByRole('searchbox'))),
      btn: await x(page.getByRole('button', { name: 'ค้นหา', exact: true })),
      chip: await x(v2.rewardsChip()),
      again: await x(page.getByRole('link', { name: /ซื้ออีกครั้ง/ })),
      acc: await x(page.getByRole('link', { name: /บัญชี/ }).or(page.getByRole('button', { name: /บัญชี/ }))),
      cart: await x(v2.cartLink()),
    };
    const order = Object.entries(header).map(([k, b]) => `${k}:${b ? Math.round(b.x) : '-'}`);
    const menuL = ['หน้าแรก', 'หมวดหมู่', 'Exclusive Shops', 'หมวดยา'];
    const menuR = ['การซื้อของฉัน', 'โปรโมชั่น', 'คูปอง & Rewards'];
    const menu: Record<string, number | null> = {};
    for (const m of [...menuL, ...menuR]) menu[m] = (await x(page.getByRole('navigation').getByText(m, { exact: true })))?.x ?? null;
    const tabs: Record<string, boolean> = {};
    for (const t of ['ปักตะกร้า', 'โปรโมชั่น', 'แนะนำโดย Nicha AI']) tabs[t] = await page.getByRole('tab', { name: new RegExp(t) }).first().isVisible().catch(() => false);
    const arrows = await page.getByRole('button', { name: /ก่อนหน้า|ถัดไป|previous|next/i }).count();
    const shipTop = (await x(v2.shipTo()))?.y;
    note(`header ${order.join(' ')} | เมนู ${JSON.stringify(menu)} | แท็บ ${JSON.stringify(tabs)} | ลูกศร banner ${arrows} | แถบที่อยู่ y=${shipTop}`);
    const xs = Object.values(header).map((b) => b?.x ?? NaN);
    expect.soft(xs.every((v, i) => i === 0 || v > xs[i - 1]), 'header เรียงซ้าย→ขวา โลโก้ ค้นหา ปุ่ม ชิป ซื้ออีกครั้ง บัญชี ตะกร้า').toBe(true);
    expect.soft(menuL.every((m, i) => i === 0 || (menu[m] ?? 0) > (menu[menuL[i - 1]] ?? 0)) && (menu[menuR[0]] ?? 0) > 720, 'เมนูซ้าย/ขวา').toBe(true);
    expect.soft(Object.values(tabs).every(Boolean), 'แท็บกล่องสินค้า').toBe(true);
    expect.soft(arrows, 'ลูกศร banner 2 ข้าง').toBeGreaterThanOrEqual(2);
    expect.soft(shipTop ?? 99, 'แถบที่อยู่อยู่บนสุด').toBeLessThan(60);
  });
});
