import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';

/**
 * MedEx React V2 — รอบ 3: หน้าแรก / ค้นหา / PDP / responsive ที่ไม่แก้ข้อมูล
 * ไม่หยิบลงตะกร้า / ไม่กดแจ้งเตือน / ไม่กด "ข้าม" (LC-261223-LIJLU)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/home-pdp.spec.ts --project=chromium
 */
const PDP = '/suppliers/VNgInLfgga/catalogs/1384'; // เยลลี่นอนหลับ · ARINCARE SHOP (For Test)
const PDP_OOS = '/suppliers/VNgInLfgga/catalogs/1231'; // CITAZOL · PCO12253 สินค้าหมดชั่วคราว
const SHOP = '/suppliers/s51FtKq6Vr'; // ARINLINK

/** แสดงผลอยู่บรรทัดเดียว: top ของทุกลิงก์ที่มองเห็นห่างกันไม่เกิน 4px */
async function visibleLinkTops(page: Page) {
  return new MedExV2Page(page).categoryNav().locator('a, button').evaluateAll((els) =>
    els
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.right <= window.innerWidth + 1 && r.left >= -1)
      .map((r) => Math.round(r.top)),
  );
}

test.describe('MedEx V2 · หน้าแรก / ค้นหา / PDP', () => {
  useLoggedIn();

  test('TC-MXV2-013 เมนูหมวดค้นบ่อยเรียงตามหมวด อยู่บรรทัดเดียวทุกความกว้าง', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    // ลำดับใน header ต้องตรงกับลำดับ "ค้นตามหมวด" บนหน้าแรก (ที่มาเดียวกัน link_catalog_groups.ordering)
    const all = await page.getByRole('region', { name: 'ค้นตามหมวด' }).getByRole('link').allInnerTexts();
    const head = (await v2.categoryNav().getByRole('link').allInnerTexts())
      .map((t) => t.trim())
      .filter((t) => all.map((a) => a.trim()).includes(t));
    expect(head.length).toBeGreaterThan(0);
    expect(head).toEqual(all.map((a) => a.trim()).slice(0, head.length));

    let prev = Infinity;
    for (const w of [1440, 1000, 390]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(400);
      const tops = await visibleLinkTops(page);
      expect(Math.max(...tops) - Math.min(...tops), `${w}px อยู่บรรทัดเดียว`).toBeLessThanOrEqual(4);
      const n = (await v2.categoryNav().getByRole('link').evaluateAll((els) =>
        els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right <= window.innerWidth + 1; }).length));
      expect(n, `${w}px จำนวนหมวดลดลงเมื่อจอแคบ`).toBeLessThanOrEqual(prev);
      prev = n;
    }
  });

  test('TC-MXV2-017 ช่องค้นหาในหน้าร้านเปลี่ยน placeholder และค้นเฉพาะร้าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(SHOP);
    const box = v2.header().getByRole('combobox');
    await expect(box).toHaveAttribute('placeholder', /ค้นหาใน ARINLINK/);
    await box.fill('a');
    await box.press('Enter');
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(page).toHaveURL(/\/suppliers\/s51FtKq6Vr/);
  });

  test('TC-MXV2-020 Hero slider: หมุนเอง หยุดเมื่อ hover ปุ่ม/dot เปลี่ยนสไลด์ คลิกไปปลายทาง', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const hero = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' });
    const dots = hero.getByRole('button', { name: /^ไปยังแบนเนอร์ที่ \d+/ });
    const current = () => dots.evaluateAll((ds) => ds.findIndex((d) => d.getAttribute('aria-current') === 'true'));
    expect(await dots.count()).toBeGreaterThan(1);
    const broken = await hero.locator('img').evaluateAll((imgs) =>
      (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src));
    expect(broken, 'รูปแบนเนอร์เสีย').toEqual([]);

    // หมุนเอง (เมาส์อยู่นอก slider)
    await page.mouse.move(5, 5);
    const start = await current();
    await expect.poll(current, { message: 'หมุนอัตโนมัติ', timeout: 15_000 }).not.toBe(start);
    // หยุดเมื่อ hover
    await hero.hover();
    const held = await current();
    await page.waitForTimeout(9000);
    expect(await current(), 'hover แล้วต้องหยุดหมุน').toBe(held);

    await hero.getByRole('button', { name: 'สไลด์ถัดไป' }).click();
    await expect.poll(current).toBe((held + 1) % (await dots.count()));
    await dots.first().click();
    await expect.poll(current).toBe(0);

    const active = hero.locator('[aria-hidden="false"] a');
    const href = (await active.getAttribute('href'))!;
    await active.click();
    await expect.poll(() => new URL(page.url()).pathname, 'คลิกแบนเนอร์ไปปลายทาง').toBe(new URL(href, v2.url()).pathname);
  });

  test('TC-MXV2-024 ค้นตามหมวดไปผลค้นหาตามหมวด', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const sec = page.getByRole('region', { name: 'ค้นตามหมวด' });
    const link = sec.getByRole('link').first();
    const name = (await link.innerText()).trim();
    await link.click();
    await expect(page).toHaveURL(/[?&]category_ids=\d+/);
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(page.getByRole('checkbox', { name: new RegExp(`^${name}`) }).first()).toBeChecked();
    // "แนะนำสำหรับร้านคุณ" (B.02.2) ซ่อนอยู่ตาม OI-11
    await expect(page.getByRole('heading', { name: /แนะนำสำหรับร้านคุณ/ })).toHaveCount(0);
  });

  test('TC-MXV2-027 ลิงก์ LINE OA ไปบัญชี Arincare', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const line = page.getByRole('link', { name: /LINE OA/ });
    await expect(line).toBeVisible();
    await expect(line).toHaveAttribute('target', '_blank');
    // @arincare = ARINCARE | LINE Official Account (page.line.me/arincare ตอบ 200), @aricare ไม่มีบัญชี (404)
    expect(decodeURIComponent((await line.getAttribute('href'))!)).toMatch(/line\.me\/R\/ti\/p\/@arincare$/i);
  });

  test('TC-MXV2-028 การ์ดโฆษณา/แบนเนอร์หน้าแรก รูปโหลดครบ ลิงก์ไม่เสีย', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const banner = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่น' });
    const imgs = await banner.locator('img').evaluateAll((els) =>
      (els as HTMLImageElement[]).map((i) => ({ src: i.currentSrc || i.src, ok: i.naturalWidth > 0 || !i.complete })));
    expect(imgs.length).toBeGreaterThan(0);
    expect(imgs.filter((i) => !i.ok), 'รูปเสีย').toEqual([]);
    const hrefs = [...new Set(await banner.getByRole('link').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href)))];
    for (const h of hrefs) {
      const res = await page.context().request.get(h);
      expect(res.status(), h).toBeLessThan(400);
    }
  });

  test('TC-MXV2-039 แผงตัวกรอง 3 แท็บ ค้นใน panel เลือกข้ามแท็บ และล้างตัวกรอง', async ({ page }) => {
    // ระบบจริง: ติ๊กแล้วกรองทันที ไม่มีปุ่ม "แสดงผล N รายการ" ตามเอกสาร — ตัวเลขข้างตัวเลือก = จำนวนผล
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    const total = await v2.resultTotal();
    await page.getByRole('button', { name: 'เรียกดูตามหมวดหมู่ / กลุ่มยา / ผู้ผลิต' }).click();
    const panel = page.getByRole('region', { name: 'แผงเลือกตัวกรองหมวดหมู่ กลุ่มยา และผู้ผลิต' });
    await expect(panel.getByRole('tab')).toHaveCount(3);

    const boxes = panel.getByRole('tabpanel').getByRole('checkbox');
    const before = await boxes.count();
    const label = (await boxes.first().evaluate((e) => e.closest('label')?.textContent ?? '')).trim();
    const word = label.replace(/\s*\d+\s*$/, '').trim();
    const n = Number(label.match(/(\d+)\s*$/)![1]);
    await panel.getByRole('searchbox').fill(word.slice(0, 4));
    await expect.poll(() => boxes.count(), { message: 'ค้นใน panel กรองรายการ' }).toBeLessThanOrEqual(before);
    await panel.getByRole('tabpanel').getByRole('checkbox', { name: new RegExp(`^${word}`) }).first().check();
    await expect.poll(() => v2.resultTotal(), { message: `ตัวเลข ${n} ข้าง "${word}" = ผลหลังติ๊ก` }).toBe(n);

    await panel.getByRole('tab', { name: /^กลุ่มยา/ }).click();
    await panel.getByRole('tabpanel').getByRole('checkbox').first().check();
    await expect.poll(() => v2.resultTotal(), { message: 'เลือกข้ามแท็บ ผลไม่เพิ่ม' }).toBeLessThanOrEqual(n);
    await expect(panel.getByRole('tab', { name: /^หมวดหมู่สินค้า 1/ })).toBeVisible();

    await page.getByRole('button', { name: 'ปิดแผงหมวดหมู่' }).click();
    await page.getByText('ล้างทั้งหมด', { exact: true }).click();
    await expect.poll(() => v2.resultTotal(), { message: 'ล้างตัวกรองแล้วกลับผลเดิม' }).toBe(total);
  });

  test('TC-MXV2-043 การ์ดโฆษณาใต้ตัวกรองในผลค้นหา', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await v2.goto('/?q=para');
    const ads = page.getByRole('main').getByRole('region', { name: /โฆษณา|แนะนำ|สนับสนุน/ });
    await expect(ads.first(), 'ไม่พบการ์ดโฆษณาใต้ตัวกรอง').toBeVisible();
  });

  test('TC-MXV2-048 ช่องจำนวนบนการ์ด: ค่าไม่ถูกต้องถูกแก้เป็นค่าที่ใช้ได้', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    const card = page.getByRole('main').getByRole('textbox', { name: /^จำนวน / }).filter({ visible: true });
    const qty = card.first();
    await expect(qty).toBeEnabled();
    const minus = qty.locator('xpath=..').getByRole('button', { name: 'ลดจำนวน' });
    await expect(qty).toHaveValue('1');
    await expect(minus, 'ปุ่มลดจำนวน disabled ที่ 1').toBeDisabled();
    for (const bad of ['0', '', '-5', 'abc']) {
      await qty.fill(bad);
      await qty.blur();
      await expect(qty, `ค่า "${bad}"`).toHaveValue(/^[1-9]\d*$/);
    }
    await qty.fill('1.5');
    await qty.blur();
    await expect(qty, 'ทศนิยม').toHaveValue(/^[1-9]\d*$/);
  });

  test('TC-MXV2-053 PDP จำนวนไม่เกินสต็อก และ "รวม" คำนวณตามจำนวน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(PDP);
    const main = page.getByRole('main');
    const stock = Number((await main.getByText(/^คงเหลือ [\d,]+ /).first().innerText()).match(/[\d,]+/)![0].replace(/,/g, ''));
    const price = 39; // ฿39 / กระปุก
    const qty = main.getByRole('textbox', { name: 'จำนวน เยลลี่นอนหลับ' });
    const total = main.getByText(/^[\d,]+ กระปุก = ฿[\d,.]+$/);
    await qty.fill(String(stock));
    await qty.blur();
    await expect(qty).toHaveValue(String(stock));
    await expect(total).toHaveText(`${stock.toLocaleString('en-US')} กระปุก = ฿${(stock * price).toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
    for (const over of [stock + 1, 99999]) {
      await qty.fill(String(over));
      await qty.blur();
      await expect(qty, `ใส่ ${over} ถูกจำกัดที่สต็อก ${stock}`).toHaveValue(String(stock));
    }
    await main.getByRole('button', { name: 'เพิ่มจำนวน' }).first().click();
    await expect(qty, 'กด + ที่สต็อกเต็มแล้วไม่เกิน').toHaveValue(String(stock));
  });

  test('TC-MXV2-056 PDP แถวแนะนำ: ซื้อด้วยกันบ่อย ≤ 4 + สินค้าแนะนำ จากร้าน Exclusive เดียวกัน', async ({ page }) => {
    // ARINCARE SHOP (For Test) เป็นร้าน Exclusive → แนะนำเฉพาะร้านนั้น ไม่มีแถว "ร้านอื่นที่ขาย"
    const v2 = new MedExV2Page(page);
    await v2.goto(PDP);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: /^สินค้าที่ซื้อด้วยกันบ่อย/ })).toBeVisible();
    await expect(main.getByRole('heading', { name: /^สินค้าแนะนำ/ })).toBeVisible();
    const bundle = main.getByRole('region', { name: 'สินค้าที่ซื้อด้วยกันบ่อย' });
    const k = await bundle.getByRole('textbox').count();
    expect(k).toBeLessThanOrEqual(4);
    for (const name of ['สินค้าที่ซื้อด้วยกันบ่อย', 'สินค้าแนะนำ']) {
      const hrefs = await main.getByRole('region', { name, exact: true }).locator('a[href*="/catalogs/"]')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
      expect(hrefs.length, name).toBeGreaterThan(0);
      expect(hrefs.filter((h) => !h.includes('/suppliers/VNgInLfgga/')), `${name} ต้องมาจากร้านเดียวกัน`).toEqual([]);
    }
    await expect(main.getByRole('heading', { name: /ร้านอื่นที่ขาย/ }), 'ร้าน Exclusive ไม่แนะนำร้านอื่น').toHaveCount(0);
  });

  test('TC-MXV2-060 PDP การ์ดโฆษณาคอลัมน์ขวา', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await v2.goto(PDP);
    const ads = page.getByRole('main').getByRole('region', { name: /โฆษณา|สนับสนุน/ });
    await expect(ads.first(), 'ไม่พบการ์ดโฆษณาคอลัมน์ขวา').toBeVisible();
  });

  test('TC-MXV2-062 PDP ของหมด: สถานะ + ปุ่มแจ้งเตือนหลังกดแล้วกดซ้ำไม่ได้', async ({ page }) => {
    // กดแจ้งเตือนไปแล้วตั้งแต่ 23/12 — เคสนี้ตรวจสถานะหลังกด; ฝั่ง DB (ใส่ทุกร้าน active) ตรวจแยกแบบอ่านอย่างเดียว
    const v2 = new MedExV2Page(page);
    await v2.goto(PDP_OOS);
    const main = page.getByRole('main');
    await expect(main.getByText('สินค้าหมดชั่วคราว').first()).toBeVisible();
    const btn = main.getByRole('button', { name: 'จะแจ้งเตือนเมื่อมีสินค้า' });
    await expect(btn).toBeVisible();
    await expect(btn).toBeDisabled();
  });

  test('TC-MXV2-354 Banner มือถือไม่ถูกตัดที่ 390 / 360 / 768', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const bad: string[] = [];
    for (const w of [390, 360, 768]) {
      await page.setViewportSize({ width: w, height: 844 });
      await v2.goto('/');
      const hero = page.getByRole('region', { name: 'แบนเนอร์โปรโมชั่นหลัก' });
      const r = await hero.locator('img').first().evaluate((i: HTMLImageElement) => {
        const b = i.getBoundingClientRect();
        return { fit: getComputedStyle(i).objectFit, nat: i.naturalWidth / i.naturalHeight, box: b.width / b.height };
      });
      // object-fit: cover + สัดส่วนกรอบต่างจากรูป = รูป (ที่มีข้อความในตัว) ถูกตัด
      if (r.fit === 'cover' && Math.abs(r.nat - r.box) / r.nat > 0.05)
        bad.push(`${w}px รูป ${r.nat.toFixed(2)}:1 กรอบ ${r.box.toFixed(2)}:1 (cover)`);
    }
    expect(bad, 'Banner ถูกตัด').toEqual([]);
  });

  test('TC-MXV2-356 เมนูแถว 2 ที่ 390 เลื่อนได้และมีตัวบอกว่ายังมีต่อ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await v2.goto('/');
    const nav = v2.categoryNav();
    const s = await nav.evaluate((n) => {
      const scroller = [n, ...n.querySelectorAll('*')].find((e) => e.scrollWidth > e.clientWidth + 1) as HTMLElement | undefined;
      if (!scroller) return { overflow: false, scrollable: true, hint: true };
      const cs = getComputedStyle(scroller);
      const hint =
        [scroller, scroller.parentElement!].some((e) => /gradient/.test(getComputedStyle(e).maskImage || '') || /gradient/.test(getComputedStyle(e, '::after').backgroundImage)) ||
        !!n.querySelector('button[aria-label*="เลื่อน"]');
      return { overflow: true, scrollable: /auto|scroll/.test(cs.overflowX), hint };
    });
    expect(s.scrollable, 'เมนูเลื่อนแนวนอนได้').toBe(true);
    expect(s.hint, 'มีตัวบอกว่ายังมีเมนูต่อ (fade/ลูกศร)').toBe(true);
    // mega menu เต็มจอ ไม่ล้น
    await v2.megaMenuButton().click();
    await expect(v2.megaMenu()).toBeVisible();
    const box = (await v2.megaMenu().boundingBox())!;
    expect(box.x + box.width, 'mega menu ไม่ล้นจอ').toBeLessThanOrEqual(391);
    await v2.expectNoHorizontalScroll();
  });
});
