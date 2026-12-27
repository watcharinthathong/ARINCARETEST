import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { ARC, NP, ALGOGEN, PDP, JELLY, COUPON, main, cartLines, openCart, setQty, addFromSearch, waitAdded, cartCount, money, baht, shopTotals, ORIGINAL, restoreCart } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 08–12 (โปรโมชั่น/คูปอง, ตะกร้า, countdown, หน้าชำระเงิน, ซื้ออีกครั้ง)
 * ตะกร้าร้าน Watcharin TestTest (1469) — จดรายการเดิมก่อนเทส แล้วคืนจำนวน/ลบของที่เพิ่ม/ถอดคูปองหลังทุกเทส
 * ไม่ชำระเงินจริง / ไม่กู้ตะกร้า / ไม่กด "ข้าม" (LC-261223-LIJLU)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/cart.spec.ts --project=chromium
 */
test.describe('MedEx V2 · ตะกร้า / โปรโมชั่น / ซื้ออีกครั้ง', () => {
  useLoggedIn();
  // ก่อนเทสแรก restoreCart ก็เคลียร์ของค้างจากรอบก่อนให้แล้ว
  test.beforeEach(async ({ page }) => restoreCart(page));
  test.afterEach(async ({ page }) => restoreCart(page));

  // ---------- 08 โปรโมชั่น & คูปอง ----------
  test('TC-MXV2-096 หน้าโปรโมชั่น 4 แท็บ URL เปลี่ยนตามแท็บ ทุกการ์ดบอกร้าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/promotion');
    const nav = page.getByRole('navigation', { name: 'ประเภทโปรโมชั่น' });
    for (const [name, tab] of [['📌 สินค้าปักตะกร้า', 'pin'], ['สินค้าโปรโมชั่น', 'promo'], ['✦ แนะนำโดย Nicha AI', 'nicha'], ['คูปองส่วนลด', 'coupon']]) {
      await nav.getByRole('link', { name }).click();
      await expect(page).toHaveURL(new RegExp(`[?&]tab=${tab}\\b`));
      await page.waitForLoadState('networkidle').catch(() => {});
      if (tab === 'coupon') {
        await expect(main(page).getByRole('button', { name: 'คัดลอกโค้ด' }).first()).toBeVisible();
        continue;
      }
      const cards = main(page).getByRole('link', { name: /^ดูรายละเอียด / });
      await expect(cards.first(), tab).toBeVisible();
      // ทุกการ์ดบอกร้านเจ้าของ (มีชื่อร้าน/ป้ายร้านในการ์ด)
      const noShop = await cards.evaluateAll((as) => as.filter((a) => {
        let e: Element | null = a;
        while (e && !e.querySelector('button[aria-label="เพิ่มลงตะกร้า"], button[aria-label="สินค้าหมด"], button')) e = e.parentElement;
        const t = e?.parentElement?.textContent ?? '';
        return !/ร้าน|SHOP|บริษัท|PHARM|ARIN/i.test(t);
      }).length);
      expect(noShop, `${tab}: การ์ดที่ไม่บอกร้าน`).toBe(0);
    }
    await v2.goto('/promotion?tab=pin');
    await expect(main(page).getByText('ปักตะกร้า').first(), 'แท็บปักตะกร้ามีป้าย').toBeVisible();
  });

  test('TC-MXV2-097 เปิดแท็บผ่าน URL ตรง / tab ไม่รู้จักกลับแท็บแรก', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/promotion?tab=coupon');
    await expect(main(page).getByRole('button', { name: 'คัดลอกโค้ด' }).first()).toBeVisible();
    const res = await page.goto(v2.url('/promotion?tab=xxx'));
    expect(res!.status()).toBeLessThan(500);
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(main(page).getByText('ปักตะกร้า').first(), 'tab ไม่รู้จัก → แท็บแรก').toBeVisible();
  });

  test('TC-MXV2-098 แท็บปักตะกร้าเลื่อนลงสุด ไม่มีการ์ดซ้ำ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/promotion?tab=pin');
    const cards = main(page).getByRole('link', { name: /^ดูรายละเอียด / });
    let prev = -1;
    for (let k = 0; k < 8 && (await cards.count()) !== prev; k++) {
      prev = await cards.count();
      await page.mouse.wheel(0, 6000);
      await page.waitForTimeout(1200);
    }
    const hrefs = await cards.evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')));
    const dup = hrefs.filter((h, i) => hrefs.indexOf(h) !== i);
    expect(dup, 'การ์ดซ้ำ').toEqual([]);
  });

  test('TC-MXV2-100 หน้าคูปอง: ค้นหา / คัดลอกโค้ด / รายละเอียดคูปอง', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const v2 = new MedExV2Page(page);
    await v2.goto('/coupons');
    const search = page.getByRole('searchbox', { name: 'ค้นหาคูปอง...' });
    await search.fill(COUPON);
    await page.waitForTimeout(1000);
    const titles = main(page).getByRole('heading', { level: 3 });
    await expect(titles.first()).toContainText(COUPON);
    expect(await titles.allInnerTexts(), 'ผลค้นหาเหลือเฉพาะโค้ดที่ค้น').toEqual(expect.arrayContaining([expect.stringContaining(COUPON)]));
    await expect(main(page).getByText(/ลดทันที [\d,.]+ บาท/).first()).toBeVisible();
    await main(page).getByRole('button', { name: 'คัดลอกโค้ด' }).first().click();
    await expect(page.getByText(/คัดลอก/).last()).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(COUPON);
    await titles.first().click();
    await expect(page).toHaveURL(/\/coupons\/\d+/);
    await expect(main(page).getByText('สินค้าที่ร่วมรายการ').first()).toBeVisible();
  });

  // ---------- 09 ตะกร้า ----------
  test('TC-MXV2-104 ตะกร้า 2 ร้าน: stepper / ที่อยู่ / การ์ดต่อร้าน', async ({ page }) => {
    await addFromSearch(page, 'para', ALGOGEN);
    await openCart(page);
    const steps = page.getByRole('list', { name: 'ขั้นตอนการสั่งซื้อ' }).getByRole('listitem');
    await expect(steps).toHaveText([/1\s*ตะกร้า/, /2\s*ชำระเงิน/, /3\s*เสร็จสิ้น/]);
    await expect(page.getByRole('heading', { name: 'ที่อยู่สำหรับจัดส่งและวางบิล' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'แก้ไขที่อยู่ >' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'เปลี่ยนที่อยู่' })).toBeVisible();
    await expect(main(page)).toContainText(/2\s*ร้าน\s*=\s*2\s*ตะกร้า/);
    for (const shop of [ARC, NP]) {
      await expect(page.getByRole('heading', { level: 2, name: shop, exact: true }), shop).toBeVisible();
      await expect(page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${shop}` })).toBeVisible();
      await expect(page.getByRole('textbox', { name: `โค้ดส่วนลดร้าน ${shop}` })).toBeVisible();
    }
    await expect(main(page).getByRole('link', { name: 'ช็อปต่อที่ร้านนี้ →' })).toHaveCount(2);
    for (const shop of [ARC, NP]) expect((await shopTotals(page, shop)).total, `สรุปยอดการ์ด ${shop}`).toBeGreaterThan(0);
  });

  test('TC-MXV2-105 ติ๊กชำระร้านนี้: สรุปการชำระ / ยอดโอน / VAT 7/107', async ({ page }) => {
    await openCart(page);
    const t = await shopTotals(page, ARC);
    const n = Object.keys(await cartLines(page)).length;
    await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${ARC}` }).click();
    const sum = page.getByRole('region', { name: 'สรุปยอดและชำระเงิน' });
    await expect(sum.getByRole('heading', { name: 'สรุปการชำระ · 1 ร้าน' })).toBeVisible();
    await expect(sum.getByRole('button', { name: `ชำระเงิน 1 ร้าน · ${n} รายการ` })).toBeVisible();
    const vat = Math.round((t.total * 7) / 107 * 100) / 100;
    const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await expect(sum).toContainText(new RegExp(`ยอดโอนรวม \\(VAT ${esc(baht(vat))}\\)\\s*${esc(baht(t.total))}`));
  });

  test('TC-MXV2-106 ร้านไม่ถึงขั้นต่ำ: แจ้งชื่อร้าน ไม่นับเข้าสรุป', async ({ page }) => {
    await addFromSearch(page, 'para', ALGOGEN);
    await openCart(page);
    await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${NP}` }).click();
    const npCard = main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: NP, exact: true }) })
      .filter({ has: page.getByRole('alert') }).last();
    await expect(npCard.getByRole('alert'), 'แจ้งในการ์ดร้านที่ไม่ถึงขั้นต่ำ').toContainText('ไม่ถึงยอดขั้นต่ำ');
    const sum = page.getByRole('region', { name: 'สรุปยอดและชำระเงิน' });
    await expect(sum.getByRole('heading', { name: 'สรุปการชำระ · 0 ร้าน' }), 'ร้านไม่ถึงขั้นต่ำไม่นับ').toBeVisible();
    await expect(sum.getByRole('button', { name: /ดำเนินการสั่งซื้อ|ชำระเงิน/ })).toBeDisabled();
  });

  test('TC-MXV2-107 เพิ่ม/ลด/พิมพ์จำนวน ยอดอัปเดต ลบแล้วร้านว่างหาย', async ({ page }) => {
    await addFromSearch(page, 'para', ALGOGEN);
    await openCart(page);
    const name = Object.keys(ORIGINAL).find((n) => /PEPPERMINT/.test(n)) ?? Object.keys(ORIGINAL)[0];
    const before = await shopTotals(page, ARC);
    const qty = main(page).getByRole('textbox', { name: `จำนวน ${name}`, exact: true });
    const q0 = Number(await qty.inputValue());
    const line = qty.locator('xpath=ancestor::*[.//button[starts-with(@aria-label,"ลบ ")]][1]');
    const mt = (await main(page).innerText()).replace(/\s+/g, ' ');
    const unit = money(mt.slice(mt.indexOf(name)).match(/฿[\d,.]+ \//)![0]);
    await line.getByRole('button', { name: 'เพิ่มจำนวน' }).click();
    await expect(qty).toHaveValue(String(q0 + 1));
    await expect.poll(async () => (await shopTotals(page, ARC)).items).toBeCloseTo(before.items + unit, 2);
    await line.getByRole('button', { name: 'ลดจำนวน' }).click();
    await expect.poll(async () => (await shopTotals(page, ARC)).items).toBeCloseTo(before.items, 2);
    await setQty(page, name, q0 + 1); // PEPPERMINT สต็อกเหลือไม่ถึง q0+2 (ระบบคืนค่าเดิม)
    await expect(qty).toHaveValue(String(q0 + 1));
    const live = await expect.poll(async () => (await shopTotals(page, ARC)).items, { timeout: 15_000 }).toBeCloseTo(before.items + unit, 2).then(() => true, () => false);
    await openCart(page);
    const afterReload = (await shopTotals(page, ARC)).items;
    expect({ live, afterReload }, 'พิมพ์จำนวนแล้วยอดการ์ดอัปเดตทันที').toEqual({ live: true, afterReload: before.items + unit });
    await main(page).getByRole('button', { name: `ลบ ${ALGOGEN} ออกจากตะกร้า` }).click();
    await expect(page.getByRole('heading', { level: 2, name: NP, exact: true }), 'ร้านที่ว่างหาย').toHaveCount(0);
  });

  test('TC-MXV2-108 จำนวนในตะกร้าเกินสต็อกถูกจำกัด', async ({ page }) => {
    await new MedExV2Page(page).goto(PDP);
    const stock = Number((await main(page).getByText(/^คงเหลือ [\d,]+ /).first().innerText()).match(/[\d,]+/)![0].replace(/,/g, ''));
    await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).click();
    await waitAdded(page);
    await openCart(page);
    await setQty(page, JELLY, 99999);
    const box = main(page).getByRole('textbox', { name: `จำนวน ${JELLY}`, exact: true });
    await expect(box, `จำกัดที่สต็อก ${stock}`).toHaveValue(new RegExp(`^${stock.toLocaleString('en-US')}$|^${stock}$`));
    const line = box.locator('xpath=ancestor::*[.//button[starts-with(@aria-label,"ลบ ")]][1]');
    await expect(line).toContainText(baht(stock * 39));
  });

  test('TC-MXV2-113 ใช้โค้ดคูปองร้าน ยอดลด แล้วยกเลิกได้', async ({ page }) => {
    await openCart(page);
    const before = await shopTotals(page, ARC);
    await page.getByRole('textbox', { name: `โค้ดส่วนลดร้าน ${ARC}` }).fill(COUPON);
    await page.getByRole('button', { name: 'ใช้คูปอง' }).first().click();
    const dlg = page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });
    await expect(dlg).toContainText(COUPON);
    await dlg.getByRole('button', { name: 'ใช้โค้ด' }).click();
    await expect(main(page)).toContainText(new RegExp(`คูปอง \\(${COUPON}\\)\\s*-฿90\\.00`));
    await expect.poll(async () => (await shopTotals(page, ARC)).total).toBeCloseTo(before.total - 90, 2);
    await main(page).getByRole('button', { name: 'ลบคูปอง' }).click();
    await expect.poll(async () => (await shopTotals(page, ARC)).total).toBeCloseTo(before.total, 2);
  });

  test('TC-MXV2-114 โค้ดไม่ถูกต้อง / ของร้านอื่น ไม่ลดยอด', async ({ page }) => {
    await openCart(page);
    const before = await shopTotals(page, ARC);
    for (const code of ['QA-MXV2-INVALID', 'QA-MXV2-CP-MIN']) {
      await page.getByRole('textbox', { name: `โค้ดส่วนลดร้าน ${ARC}` }).fill(code);
      await page.getByRole('button', { name: 'ใช้คูปอง' }).first().click();
      const dlg = page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });
      await expect(dlg).toContainText(/ไม่มีรายการ|code :/);
      const use = dlg.getByRole('button', { name: 'ใช้โค้ด' });
      if ((await use.count()) && !(await use.first().isEnabled())) {
        // ปุ่ม "ใช้โค้ด" ถูกปิด = ระบบไม่ยอมให้ใช้โค้ดนี้กับร้านนี้
      } else if (await use.count()) {
        await use.first().click();
        await page.waitForTimeout(1500);
      } else await expect(dlg, code).toContainText('ไม่มีรายการ');
      if (await dlg.isVisible()) await dlg.getByRole('button', { name: 'ปิด' }).click();
      expect((await shopTotals(page, ARC)).total, `${code} ต้องไม่ลดยอด`).toBeCloseTo(before.total, 2);
    }
  });

  test('TC-MXV2-115 เลือกคูปองจาก dialog แล้วยอดลด', async ({ page }) => {
    await openCart(page);
    const before = await shopTotals(page, ARC);
    await page.getByRole('button', { name: 'เลือกคูปอง' }).first().click();
    const dlg = page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });
    await dlg.getByRole('searchbox', { name: 'พิมพ์หาโค้ดส่วนลด' }).fill('QA-RST');
    await dlg.getByRole('button', { name: 'ค้นหา' }).click();
    await expect(dlg).toContainText(COUPON);
    await expect(dlg.getByText(/Server Action/)).toHaveCount(0);
    await dlg.getByRole('button', { name: 'ใช้โค้ด' }).first().click();
    await expect.poll(async () => (await shopTotals(page, ARC)).total).toBeCloseTo(before.total - 90, 2);
  });

  test('TC-MXV2-116 เปลี่ยนที่อยู่จัดส่งในตะกร้า header เปลี่ยนตาม + แสดงที่อยู่ใบกำกับ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await openCart(page);
    const pickAddr = async (text: string) => {
      await page.getByRole('button', { name: 'เปลี่ยนที่อยู่' }).click();
      const dlg = page.getByRole('dialog', { name: 'เลือกที่อยู่จัดส่ง' });
      await dlg.getByRole('button', { name: new RegExp(`^${text}`) }).click();
      await expect(dlg).toBeHidden();
      await page.waitForLoadState('networkidle').catch(() => {});
    };
    try {
      await pickAddr('fff แขวงคลองเตย');
      await expect(main(page)).toContainText('ที่อยู่: fff แขวงคลองเตย');
      await page.reload();
      await expect(v2.shipTo(), 'แถบจัดส่งบน header').toContainText('fff แขวงคลองเตย');
      await page.getByRole('checkbox', { name: 'ที่อยู่ในการออกใบกำกับภาษี' }).check();
      await page.getByRole('button', { name: 'แสดงที่อยู่ใบกำกับภาษี', exact: true }).click();
      await expect(main(page)).toContainText('66 tower');
    } finally {
      await openCart(page);
      const tax = page.getByRole('checkbox', { name: 'ที่อยู่ในการออกใบกำกับภาษี' });
      if (await tax.isChecked()) await tax.uncheck();
      await pickAddr('12 เลียบทางด่วนดาวคะนอง');
    }
    await page.reload();
    await expect(v2.shipTo()).toContainText('12 เลียบทางด่วนดาวคะนอง');
  });

  test('TC-MXV2-117 เลือกทั้งหมด สอดคล้องกับ checkbox ระดับร้าน', async ({ page }) => {
    await openCart(page);
    const all = page.getByRole('checkbox', { name: 'เลือกซื้อรายการสินค้า (เลือกทั้งหมด)' });
    const shop = page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${ARC}` });
    await all.click();
    await expect(shop, 'เลือกทั้งหมด → ร้านติ๊ก').toBeChecked();
    await shop.click();
    await expect(all, 'เอาติ๊กร้านออก → เลือกทั้งหมดไม่ติ๊ก').not.toBeChecked();
    await shop.click();
    await expect(all, 'ติ๊กครบทุกร้าน → เลือกทั้งหมดติ๊ก').toBeChecked();
    await all.click();
    await expect(shop).not.toBeChecked();
  });

  test('TC-MXV2-118 Nicha sidebar เพิ่มลงตะกร้าร้านที่ถูกต้อง', async ({ page }) => {
    await openCart(page);
    const side = page.getByRole('complementary', { name: 'สินค้าแนะนำโดย AI' });
    const btn = side.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).first();
    const name = (await btn.evaluate((b) => {
      let e: Element | null = b;
      while (e && !e.querySelector('a[aria-label^="ดูรายละเอียด "]')) e = e.parentElement;
      return e!.querySelector('a[aria-label^="ดูรายละเอียด "]')!.getAttribute('aria-label')!;
    })).replace(/^ดูรายละเอียด /, '');
    await btn.click();
    await waitAdded(page);
    await openCart(page);
    expect(Object.keys(await cartLines(page)), `${name} อยู่ในตะกร้า`).toContain(name);
  });

  test('TC-MXV2-120 สรุปการชำระแสดงคะแนนที่จะได้ + ความคืบหน้าระดับ', async ({ page }) => {
    await openCart(page);
    await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${ARC}` }).click();
    const sum = page.getByRole('region', { name: 'สรุปยอดและชำระเงิน' });
    await expect(sum, 'คะแนนที่จะได้').toContainText(/[\d,.]+\s*(pt|คะแนน)/);
    await expect(sum, 'ความคืบหน้า MedEx Pro').toContainText(/MedEx (Pro|Plus|Super)/);
  });

  test('TC-MXV2-121 ♥ ในบรรทัดตะกร้าเพิ่ม/เอาออกจากรายการโปรด', async ({ page }) => {
    await openCart(page);
    const name = Object.keys(ORIGINAL)[0];
    const line = main(page).getByRole('textbox', { name: `จำนวน ${name}`, exact: true })
      .locator('xpath=ancestor::*[.//button[starts-with(@aria-label,"ลบ ")]][1]');
    const add = line.getByRole('button', { name: 'เพิ่มในรายการโปรด' });
    const on = line.getByRole('button', { name: 'จัดการรายการโปรด' });
    const wasOn = (await on.count()) > 0;
    try {
      await (wasOn ? on : add).click();
      await expect(page.getByRole('status').filter({ hasText: wasOn ? 'ลบออกจากรายการโปรดแล้ว' : 'เพิ่มในรายการโปรดแล้ว' })).toBeVisible();
      await (wasOn ? add : on).click();
      await expect(page.getByRole('status').filter({ hasText: wasOn ? 'เพิ่มในรายการโปรดแล้ว' : 'ลบออกจากรายการโปรดแล้ว' })).toBeVisible();
    } finally {
      await openCart(page);
      if (wasOn && (await add.count())) await add.click();
      if (!wasOn && (await on.count())) await on.click();
      await openCart(page);
      await expect(wasOn ? on : add, 'คืนสถานะหัวใจเดิม').toBeVisible();
    }
  });

  // ---------- 10 countdown ----------
  test('TC-MXV2-122 countdown ถึง 02:00 Asia/Bangkok ตรงและไม่ drift', async ({ page }) => {
    await openCart(page);
    const status = main(page).getByRole('status').filter({ hasText: 'ทุกตะกร้าหมดอายุ 02:00 คืนนี้' });
    const left = async () => {
      const [h, m, s] = (await status.innerText()).match(/อีก (\d+):(\d+):(\d+)/)!.slice(1).map(Number);
      const now = Date.now();
      const bkk = new Date(now + 7 * 3600_000);
      const target = Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate() + (bkk.getUTCHours() >= 2 ? 1 : 0), 2) - 7 * 3600_000;
      return Math.abs((h * 3600 + m * 60 + s) - Math.round((target - now) / 1000));
    };
    expect(await left(), 'ต่างจากเวลาจริง (วิ)').toBeLessThanOrEqual(5);
    // จำลอง tab ถูกพัก: ซ่อนหน้า 70 วิ แล้วกลับมา
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(70_000);
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(1500);
    expect(await left(), 'หลังพัก tab ไม่ drift (วิ)').toBeLessThanOrEqual(5);
  });

  test('TC-MXV2-125 มีตะกร้า active ไม่แสดง modal กู้ตะกร้า', async ({ page }) => {
    await new MedExV2Page(page).goto('/');
    await page.waitForTimeout(3000);
    await expect(page.getByRole('dialog').filter({ hasText: /กู้ตะกร้า|กู้คืน/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^กู้/ })).toHaveCount(0);
  });

  // ---------- 11 หน้าชำระเงิน (ไม่ชำระจริง) ----------
  test('TC-MXV2-130 กดชำระเงิน 1 ร้าน → หน้า /payment ข้อมูลตรงตะกร้า', async ({ page }) => {
    await openCart(page);
    const t = await shopTotals(page, ARC);
    const lines = await cartLines(page);
    await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${ARC}` }).click();
    await page.getByRole('button', { name: /^ชำระเงิน 1 ร้าน/ }).click();
    await expect(page).toHaveURL(/\/payment\?c=\d+.*[&]o=\d+/, { timeout: 30_000 });
    const m = main(page);
    await expect(m).toContainText('รอการชำระ');
    await expect(m).toContainText('ตรวจสอบสถานะ');
    await expect(m).toContainText('ชำระเรียบร้อย');
    await expect(m).toContainText('รายการที่ต้องชำระ');
    await expect(m).toContainText(/MOR-\d{6}-\d+|OR-\d{6}-\d+/);
    await expect(m).toContainText(ARC);
    for (const name of Object.keys(lines)) await expect(m, name).toContainText(name);
    await expect(m, 'ยอดตรงตะกร้า').toContainText(baht(t.total));
    await expect(m.getByText(/สแกน QR/).first()).toBeVisible();
  });

  test('TC-MXV2-133 กลับจาก /payment ตะกร้าไม่หาย แก้ไขได้ ไม่เกิดออเดอร์ซ้ำ', async ({ page }) => {
    await openCart(page);
    const lines = await cartLines(page);
    await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${ARC}` }).click();
    await page.getByRole('button', { name: /^ชำระเงิน 1 ร้าน/ }).click();
    await expect(page).toHaveURL(/\/payment\?c=\d+.*[&]o=\d+/, { timeout: 30_000 });
    const first = new URL(page.url()).searchParams.get('o');
    await page.getByRole('link', { name: /กลับหน้าสรุปรายการสั่งซื้อ/ }).or(page.getByRole('button', { name: /กลับหน้าสรุปรายการสั่งซื้อ/ })).first().click();
    await expect(page).toHaveURL(/\/cart/);
    await openCart(page);
    expect(await cartLines(page), 'ข้อมูลไม่หาย').toEqual(lines);
    const name = Object.keys(lines)[0];
    await setQty(page, name, lines[name] + 1);
    await expect(main(page).getByRole('textbox', { name: `จำนวน ${name}`, exact: true }), 'ยังแก้ไขได้').toHaveValue(String(lines[name] + 1));
    await setQty(page, name, lines[name]);
    await page.getByRole('checkbox', { name: `เลือกสินค้าทั้งหมดจาก ${ARC}` }).click();
    await page.getByRole('button', { name: /^ชำระเงิน 1 ร้าน/ }).click();
    await expect(page).toHaveURL(/\/payment\?c=\d+.*[&]o=\d+/, { timeout: 30_000 });
    expect(new URL(page.url()).searchParams.get('o'), 'ใช้ออเดอร์เดิม ไม่สร้างซ้ำ').toBe(first);
  });

  test('TC-MXV2-136 /payment ของบริษัทอื่น / ไม่มี parameter ไม่รั่วข้อมูล ไม่ 500', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    // cart 4529 = LC-261224-NPYKG ของ company 1468 (ตรวจ DB อ่านอย่างเดียว)
    for (const path of ['/payment?c=4529&o=1', '/payment']) {
      const res = await page.goto(v2.url(path));
      expect(res!.status(), path).toBeLessThan(500);
      await page.waitForLoadState('networkidle').catch(() => {});
      await expect(main(page), path).not.toContainText('LC-261224-NPYKG');
      await expect(main(page).getByText(/สแกน QR/), `${path} ต้องไม่แสดงหน้าชำระ`).toHaveCount(0);
    }
  });

  // ---------- 12 ซื้ออีกครั้ง ----------
  test('TC-MXV2-140 ซื้ออีกครั้ง: สินค้าประจำ + ออเดอร์ล่าสุดพร้อมปุ่มสั่งซ้ำ', async ({ page }) => {
    await new MedExV2Page(page).goto('/buy-again');
    await expect(page.getByRole('heading', { level: 2, name: /^สินค้าที่ร้านคุณซื้อประจำ \(\d+\)$/ })).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'เพิ่มลงตะกร้า' }).first()).toBeVisible();
    await expect(main(page).getByRole('button', { name: /สั่งซื้อซ้ำ|สั่งซ้ำ/ }).first(), 'ส่วนออเดอร์ล่าสุด + ปุ่มสั่งซ้ำ').toBeVisible();
  });

  test('TC-MXV2-141 การ์ดสินค้าประจำ เพิ่มลงตะกร้าตามจำนวนประจำ', async ({ page }) => {
    await new MedExV2Page(page).goto('/buy-again');
    // เลือกการ์ดที่ไม่มีในตะกร้า
    const cards = main(page).getByRole('link', { name: /^ดูรายละเอียด / });
    let name = '';
    for (const c of await cards.all()) {
      const n = (await c.getAttribute('aria-label'))!.replace(/^ดูรายละเอียด /, '');
      if (!(n in ORIGINAL)) { name = n; break; }
    }
    const card = main(page).locator('div').filter({ has: page.getByRole('link', { name: `ดูรายละเอียด ${name}`, exact: true }) })
      .filter({ has: page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }) }).last();
    const usual = (await card.innerText()).match(/^\s*(\d+)\s*$/m)?.[1];
    const qty = await card.getByRole('textbox', { name: `จำนวน ${name}`, exact: true }).inputValue();
    expect(qty, `ช่องจำนวนตั้งตามจำนวนประจำ (${usual ?? '-'})`).toBe(usual ?? qty);
    await card.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click();
    await waitAdded(page);
    await openCart(page);
    expect((await cartLines(page))[name], name).toBe(Number(qty));
  });

  test('TC-MXV2-142 สั่งซื้อซ้ำทั้งออเดอร์ใช้ราคาปัจจุบัน แจ้งรายการที่หมด', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/order');
    await page.getByRole('button', { name: 'สั่งซื้อซ้ำ' }).first().click();
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);
    const toast = (await page.getByRole('status').allInnerTexts()).join(' / ');
    await openCart(page);
    const after = await cartLines(page);
    const added = Object.keys(after).filter((n) => !(n in ORIGINAL) || after[n] !== ORIGINAL[n]);
    expect(added.length + (/หมด|ไม่สามารถ/.test(toast) ? 1 : 0), `สั่งซ้ำต้องเพิ่มของหรือแจ้งเหตุผล (toast: ${toast})`).toBeGreaterThan(0);
  });
  // ---------- หยิบลงตะกร้าจากจุดต่าง ๆ (01–06, 14) ----------
  test('TC-MXV2-016 หยิบจาก PDP: toast + ลิงก์ไปตะกร้า + ตัวเลขตะกร้าเพิ่มทันที', async ({ page }) => {
    await new MedExV2Page(page).goto(PDP);
    const n0 = await cartCount(page);
    await main(page).getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' }).click();
    const toast = page.getByRole('status').filter({ hasText: /เพิ่มลงตะกร้า/ }).first();
    await expect(toast).toBeVisible({ timeout: 15_000 });
    await expect(toast).toContainText(JELLY);
    await expect(toast.getByText('ไปที่ตะกร้า')).toBeVisible();
    await expect.poll(() => cartCount(page), { message: 'ตัวเลขตะกร้าเพิ่มโดยไม่ต้อง refresh', timeout: 5_000 }).toBe(n0 + 1);
    await toast.getByText('ไปที่ตะกร้า').click();
    await expect(page).toHaveURL(/\/cart/);
  });

  test('TC-MXV2-023 การ์ดแท็บปักตะกร้า เลือกหน่วย + จำนวน 2 → ลงตะกร้าร้านเจ้าของ', async ({ page }) => {
    await new MedExV2Page(page).goto('/');
    const region = main(page).getByRole('region', { name: '📌 สินค้าปักตะกร้า' });
    await expect(region).toBeVisible({ timeout: 20_000 });
    let card, name = '';
    for (const l of await region.getByRole('link', { name: /^ดูรายละเอียด / }).all()) {
      name = (await l.getAttribute('aria-label'))!.replace(/^ดูรายละเอียด /, '');
      card = region.locator('div').filter({ has: page.getByRole('link', { name: `ดูรายละเอียด ${name}`, exact: true }) })
        .filter({ has: page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }) }).last();
      if (!(name in ORIGINAL) && (await card.count()) && (await card.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).isEnabled())) break;
      card = undefined;
    }
    expect(card, 'มีการ์ดปักตะกร้าที่หยิบได้').toBeTruthy();
    const unit = card!.getByRole('combobox', { name: `เลือกหน่วย ${name}` });
    let unitName = '';
    if (await unit.count()) {
      const opts = await unit.locator('option').allInnerTexts();
      unitName = opts[opts.length - 1].replace(/\s*\(.*$/, '');
      await unit.selectOption({ label: opts[opts.length - 1] });
    }
    await card!.getByRole('button', { name: 'เพิ่มจำนวน' }).click();
    await expect(card!.getByRole('textbox', { name: `จำนวน ${name}` })).toHaveValue('2');
    const n0 = await cartCount(page);
    await card!.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click();
    await waitAdded(page);
    await expect.poll(() => cartCount(page)).toBe(n0 + 1);
    await openCart(page);
    expect((await cartLines(page))[name], `${name} จำนวน 2`).toBe(2);
    if (unitName) await expect(main(page), `หน่วย ${unitName}`).toContainText(new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*/ ${unitName}`));
  });

  test('TC-MXV2-040 ดูร้านอื่น: popover แสดงร้าน+ราคา เลือกแล้วลงตะกร้าร้านนั้น', async ({ page }) => {
    await new MedExV2Page(page).goto('/?q=TIFFY');
    await main(page).getByRole('button', { name: /^ดูร้านอื่น \(\d+ ร้าน\)$/ }).first().click();
    const any = main(page).getByRole('textbox', { name: /^จำนวน .+ ร้าน .+$/ }).first();
    await expect(any).toBeVisible();
    const label = (await any.getAttribute('aria-label'))!; // "จำนวน <สินค้า> ร้าน <ร้าน>"
    const cut = label.lastIndexOf(' ร้าน ');
    const NAME = label.slice('จำนวน '.length, cut), SHOP = label.slice(cut + ' ร้าน '.length);
    const box = page.getByRole('textbox', { name: label, exact: true });
    const row = main(page).locator('div').filter({ has: box }).filter({ has: page.getByRole('button', { name: 'ใส่ตะกร้า' }) }).filter({ hasText: '฿' }).last();
    await expect(row, 'มีราคา').toContainText(/฿[\d,.]+ ?\//);
    await row.getByRole('button', { name: 'ใส่ตะกร้า' }).click();
    await waitAdded(page);
    await openCart(page);
    const card = main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: SHOP, exact: true }) })
      .filter({ hasText: 'รวมร้านนี้' }).last();
    await expect(card.getByRole('button', { name: `ลบ ${NAME} ออกจากตะกร้า` }), `ลงตะกร้าร้าน ${SHOP}`).toBeVisible();
  });

  test('TC-MXV2-046 เลือกหน่วยต่างกัน ราคาเปลี่ยนตามหน่วย ตะกร้าแยกบรรทัด', async ({ page }) => {
    const NAME = "DIANE 21'S.";
    await new MedExV2Page(page).goto(`/?q=DIANE`);
    const unit = main(page).getByRole('combobox', { name: `เลือกหน่วย ${NAME}` }).first();
    const row = main(page).locator('div').filter({ has: page.getByRole('combobox', { name: `เลือกหน่วย ${NAME}` }) })
      .filter({ has: page.getByRole('link', { name: `ดูรายละเอียด ${NAME}`, exact: true }) }).filter({ has: page.getByRole('button', { name: 'ใส่ตะกร้า' }) }).last();
    const opts = await unit.locator('option').allInnerTexts(); // เช่น "BX (฿354)", "กล่อง (฿356)"
    expect(opts.length, 'มีมากกว่า 1 หน่วย').toBeGreaterThan(1);
    const seen: string[] = [];
    for (const o of opts.slice(0, 2)) {
      await unit.selectOption({ label: o });
      const [u, price] = [o.replace(/\s*\(.*$/, ''), o.match(/฿[\d,.]+/)![0]];
      await expect(row, `ราคา ${u}`).toContainText(new RegExp(`${price.replace(/[.,]/g, '\\$&')}\\s*/\\s*${u}`));
      await row.getByRole('button', { name: 'ใส่ตะกร้า' }).click();
      await waitAdded(page);
      seen.push(`${price.replace(/(\d)$/, '$1')} / ${u}`);
    }
    await openCart(page);
    await expect(main(page).getByRole('button', { name: `ลบ ${NAME} ออกจากตะกร้า`, exact: true }), 'แยกบรรทัดตามหน่วย').toHaveCount(2);
    const t = (await main(page).innerText()).replace(/\s+/g, ' ');
    for (const o of opts.slice(0, 2)) {
      const u = o.replace(/\s*\(.*$/, ''), p = money(o.match(/฿[\d,.]+/)![0]);
      expect(t, `บรรทัด ${u}`).toContain(`${baht(p)} / ${u}`);
    }
  });

  test('TC-MXV2-047 จำกัดต่อบิล: stepper หยุดที่ min(stock, limit)', async ({ page }) => {
    const NAME = "TIFFY DEY TABLETS 4'S";
    await new MedExV2Page(page).goto(`/?q=${encodeURIComponent(NAME)}`);
    const box = main(page).getByRole('textbox', { name: `จำนวน ${NAME}`, exact: true }).first();
    const row = main(page).locator('div').filter({ has: page.getByRole('textbox', { name: `จำนวน ${NAME}`, exact: true }) }).filter({ hasText: /จำกัด \d+/ }).last();
    const limit = Number((await row.innerText()).match(/จำกัด ([\d,]+)/)![1].replace(/,/g, ''));
    await box.fill(String(limit + 50));
    await box.press('Tab');
    await expect.poll(async () => Number((await box.inputValue()).replace(/,/g, '')), `พิมพ์เกิน → ไม่เกิน ${limit}`).toBeLessThanOrEqual(limit);
    const capped = Number((await box.inputValue()).replace(/,/g, ''));
    const plus = row.getByRole('button', { name: 'เพิ่มจำนวน' });
    if (await plus.isEnabled()) await plus.click();
    await expect(box, 'กด + ที่เพดานไม่เพิ่ม').toHaveValue(new RegExp(`^${capped.toLocaleString('en-US')}$|^${capped}$`));
    await expect(plus, 'ปุ่ม + disabled ที่เพดาน').toBeDisabled();
  });

  test('TC-MXV2-054 PDP "สั่งเลย" เพิ่มลงตะกร้าแล้วไปหน้าตะกร้า', async ({ page }) => {
    await new MedExV2Page(page).goto(PDP);
    await main(page).getByRole('button', { name: 'สั่งเลย' }).click();
    await expect(page).toHaveURL(/\/(cart|payment)/, { timeout: 20_000 });
    await expect(page, 'ไปหน้าตะกร้า (ไม่สร้างออเดอร์)').toHaveURL(/\/cart/);
    await expect(page.getByRole('heading', { level: 1, name: 'ตะกร้าสินค้า' })).toBeVisible();
    await page.waitForTimeout(800);
    expect(Object.keys(await cartLines(page))).toContain(JELLY);
  });

  test('TC-MXV2-055 ซื้อด้วยกันบ่อย: ≤4 รายการ ร้านเดียวกัน ยอดบนปุ่ม = ผลรวม ลงตะกร้าครบ', async ({ page }) => {
    await new MedExV2Page(page).goto(PDP);
    const btn = page.getByRole('button', { name: /^หยิบทั้ง \d+ รายการ · ฿[\d,.]+$/ });
    await expect(btn).toBeVisible({ timeout: 15_000 });
    const label = (await btn.innerText()).replace(/\s+/g, ' ');
    const n = Number(label.match(/หยิบทั้ง (\d+)/)![1]), sum = money(label.match(/฿[\d,.]+/)![0]);
    expect(n, '≤ 4 รายการ').toBeLessThanOrEqual(4);
    const sec = main(page).getByRole('region', { name: 'สินค้าที่ซื้อด้วยกันบ่อย' });
    const names = (await sec.getByRole('link', { name: /^ดูรายละเอียด / }).evaluateAll((ls) => ls.map((l) => l.getAttribute('aria-label')!)))
      .map((x) => x.replace(/^ดูรายละเอียด /, ''));
    expect(names.length, 'จำนวนการ์ด = เลขบนปุ่ม').toBe(n);
    const prices = [...(await sec.innerText()).replace(/\s+/g, ' ').matchAll(/฿([\d,.]+) \//g)].map((m) => money(m[1]));
    expect(prices.reduce((a, b) => a + b, 0), 'ยอดบนปุ่ม = ผลรวมราคา').toBeCloseTo(sum, 2);
    await btn.click();
    await waitAdded(page);
    await openCart(page);
    const card = main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: ARC, exact: true }) })
      .filter({ hasText: 'รวมร้านนี้' }).last();
    for (const x of names) await expect(card.getByRole('button', { name: `ลบ ${x} ออกจากตะกร้า`, exact: true }), `${x} ลงตะกร้าร้านเดียวกัน`).toBeVisible();
  });

  test('TC-MXV2-063 แจ้งเตือนเมื่อมีสินค้า: รายการที่มีอยู่แล้วนับเป็นสำเร็จ ไม่ error', async ({ page }) => {
    await new MedExV2Page(page).goto('/suppliers/VNgInLfgga/catalogs/1231');
    await expect(main(page).getByRole('button', { name: 'จะแจ้งเตือนเมื่อมีสินค้า' }), 'สถานะสำเร็จ (กดไว้แล้วจาก TC-062)').toBeVisible();
    await expect(page.getByText(/มีสินค้านี้อยู่แล้ว|422|เกิดข้อผิดพลาด/)).toHaveCount(0);
  });

  test('TC-MXV2-064 สินค้าหมด: "ใช้แทนได้ N รายการ" หยิบสินค้าทดแทนได้', async ({ page }) => {
    await new MedExV2Page(page).goto('/suppliers/VNgInLfgga/catalogs/1231');
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(main(page).getByText(/ใช้แทนได้ \d+ รายการ/), 'ส่วนสินค้าทดแทนใต้ปุ่มแจ้งเตือน').toBeVisible();
  });

  test('TC-MXV2-157 รายการโปรด: ติ๊กหลายรายการ → เพิ่มลงตะกร้า (N)', async ({ page }) => {
    await new MedExV2Page(page).goto('/favorite-product-list');
    const picks = ["DIANE 21'S.", JELLY];
    for (const x of picks) await main(page).getByRole('checkbox', { name: `เลือกสินค้า ${x}`, exact: true }).check();
    await expect(main(page).getByRole('checkbox', { name: 'เลือกสินค้า CITAZOL TABLETS 50 mg.', exact: true }), 'ของหมดติ๊กไม่ได้').toBeDisabled();
    const add = main(page).getByRole('button', { name: `เพิ่มลงตะกร้า (${picks.length})` });
    await expect(add, 'ตัวเลขตรงกับที่ติ๊ก').toBeEnabled();
    await add.click();
    await waitAdded(page).catch(() => page.waitForTimeout(3000));
    await openCart(page);
    const lines = Object.keys(await cartLines(page));
    for (const x of picks) expect(lines, `${x} ลงตะกร้า`).toContain(x);
  });
});
