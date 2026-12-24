import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';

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
});
