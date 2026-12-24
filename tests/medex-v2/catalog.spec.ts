import { test, expect } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';

/**
 * MedEx React V2 — โมดูล 04–07 (การ์ดสินค้า, PDP, ของหมด, Exclusive Shops) เฉพาะเคสที่ไม่แก้ข้อมูล
 * ไม่หยิบลงตะกร้า / ไม่กดแจ้งเตือน / ไม่กด "ข้าม" (LC-261223-LIJLU)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/catalog.spec.ts --project=chromium
 */
const PDP = '/suppliers/VNgInLfgga/catalogs/1384'; // เยลลี่นอนหลับ · ARINCARE SHOP (For Test)
const SHOP = '/suppliers/s51FtKq6Vr'; // ARINLINK
const SHOP_ARC = '/suppliers/VNgInLfgga'; // ARINCARE SHOP (For Test)

test.describe('MedEx V2 · สินค้าและร้าน', () => {
  useLoggedIn();

  test('TC-MXV2-044 การ์ดสินค้าองค์ประกอบเหมือนกันทุกหน้า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    for (const path of ['/', '/?q=para', SHOP_ARC, '/promotion?tab=promo', '/buy-again']) {
      await v2.goto(path);
      const main = page.getByRole('main');
      await expect(main.getByRole('link', { name: /^ดูรายละเอียด / }).first(), path).toBeVisible();
      await expect(main.getByRole('textbox', { name: /^จำนวน / }).first(), path).toBeVisible();
      await expect(main.getByText(/฿[\d,.]+\s*\/\s*\S+/).first(), path).toBeVisible();
      await expect(main.getByRole('button', { name: /รายการโปรด/ }).first(), path).toBeVisible();
      await expect(main.getByRole('button', { name: /^(เพิ่มลงตะกร้า|ใส่ตะกร้า|สินค้าหมด)$/ }).first(), path).toBeVisible();
    }
  });

  test('TC-MXV2-049 ป้าย EXCLUSIVE + AUTO GR ของร้านในผลค้นหา', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    const text = (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
    expect(text).toMatch(/NP NAKORNPATANA PHARM เภสัชกรรมนครพัฒนา EXCLUSIVE (NO )?AUTO GR/);
  });

  test('TC-MXV2-050 คลิกชื่อบนการ์ดไป PDP', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    // รูปการ์ดมีปุ่ม ♥ ทับมุม — คลิกที่ชื่อสินค้า
    const name = (await page.getByRole('main').getByRole('link', { name: /^ดูรายละเอียด / }).first().getAttribute('aria-label'))!.replace(/^ดูรายละเอียด /, '');
    await page.getByRole('main').getByRole('link', { name, exact: true }).first().click();
    await expect(page).toHaveURL(/\/suppliers\/[A-Za-z0-9]+\/catalogs\/\d+/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('TC-MXV2-052 PDP องค์ประกอบครบ ไม่มีตัวสลับร้าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(PDP);
    await expect(page.getByRole('navigation', { name: 'breadcrumb' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'เยลลี่นอนหลับ' })).toBeVisible();
    for (const n of [1, 2, 3]) await page.getByRole('button', { name: `รูปที่ ${n}` }).click();
    await expect(page.getByText(/EXP \d{2}\/\d{2}\/\d{4}|EXP ไม่ระบุ/).first()).toBeVisible();
    await expect(page.getByText(/คงเหลือ [\d,]+ กระปุก/).first()).toBeVisible();
    expect((await page.getByRole('main').innerText()).replace(/\s+/g, ' ')).toMatch(/฿[\d,.]+ \/ กระปุก/);
    await expect(page.getByRole('radio', { name: /^กระปุก ฿/ })).toBeChecked();
    await expect(page.getByRole('textbox', { name: 'จำนวน เยลลี่นอนหลับ' })).toHaveValue('1');
    await expect(page.getByRole('button', { name: 'หยิบลงตะกร้าร้านนี้' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'สั่งเลย' })).toBeVisible();
    await expect(page.getByRole('button', { name: /เปลี่ยนร้าน|เลือกร้าน/ })).toHaveCount(0);
  });

  test('TC-MXV2-057 PDP แท็บรายละเอียด/การจัดส่ง ไม่มีเลขทะเบียนยา', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(PDP);
    const detail = page.getByRole('tab', { name: 'รายละเอียด' });
    await detail.click();
    await expect(page.getByRole('tabpanel', { name: 'รายละเอียด' })).toBeVisible();
    await expect(page.getByRole('tabpanel', { name: 'รายละเอียด' })).not.toContainText(/เลขทะเบียน|Reg\. ?No/i);
    await page.getByRole('tab', { name: 'การจัดส่ง' }).click();
    await expect(page.getByRole('tabpanel', { name: 'การจัดส่ง' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'คืนสินค้า' }).first()).toBeVisible();
  });

  test('TC-MXV2-058 คัดลอกโค้ดคูปองบน PDP', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const v2 = new MedExV2Page(page);
    await v2.goto(PDP);
    const box = page.getByRole('region', { name: 'คูปองที่ใช้กับร้านนี้ได้' });
    await expect(box).toBeVisible();
    const code = (await box.innerText()).match(/\b(QA-[A-Z0-9-]+)/)?.[1];
    expect(code, 'มีโค้ดคูปองในกล่อง').toBeTruthy();
    await box.getByRole('button', { name: 'คัดลอกโค้ด' }).first().click();
    await expect(page.getByText('คัดลอกแล้ว').first()).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
    await expect(box.getByText(/เมื่อซื้อสินค้าครบ ฿[\d,]+/).first()).toBeVisible();
  });

  test('TC-MXV2-059 PDP ร้าน Exclusive มีแถบบอกผู้ขาย', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=ALGOGEN');
    await page.getByRole('main').getByRole('link', { name: /^ALGOGEN/ }).first().click();
    await expect(page).toHaveURL(/\/catalogs\/\d+/);
    await expect(page.getByText(/สินค้านี้ขายและจัดส่งโดย/).first()).toBeVisible();
  });

  // 24/12/2026: slug ร้านที่ไม่มีจริงยังแสดงสินค้า 1384 ใต้ร้านชื่อกลาง "ผู้แทนจำหน่ายยาและเวชภัณฑ์" (BUG-12)
  test('TC-MXV2-061 PDP id/slug ไม่มีจริง → ไม่พบ ไม่ 500', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    for (const path of ['/suppliers/VNgInLfgga/catalogs/99999999', '/suppliers/xxxx/catalogs/1384']) {
      const res = await page.goto(v2.url(path));
      expect(res?.status(), path).toBeLessThan(500);
      await expect(page.getByText(/ไม่พบ|404/).first(), path).toBeVisible({ timeout: 15_000 });
    }
  });

  test('TC-MXV2-066 ปุ่ม "สินค้าหมด" disabled ทุกหน้า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    let seen = 0; // ของหมดเปลี่ยนตามสต็อก staging — ขอให้เจออย่างน้อย 1 ปุ่มรวมทุกหน้า
    for (const path of ['/', '/promotion?tab=promo', '/?q=para', '/suppliers/VNgInLfgga']) {
      await v2.goto(path);
      const oos = page.getByRole('main').getByRole('button', { name: 'สินค้าหมด' });
      seen += await oos.count();
      for (const b of await oos.all()) await expect(b, path).toBeDisabled();
    }
    expect(seen, 'ต้องมีการ์ดของหมดอย่างน้อย 1 ใบ').toBeGreaterThan(0);
  });

  test('TC-MXV2-086 หน้า Exclusive Shops', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/shops');
    await expect(page.getByRole('heading', { level: 1, name: 'Exclusive Shops' })).toBeVisible();
    const rec = page.getByRole('region', { name: 'ร้านค้าแนะนำ' });
    await expect(rec.getByRole('heading', { level: 3 }).first()).toBeVisible();
    await expect(rec.getByRole('button', { name: 'เข้าร้าน →' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /^รายชื่อร้านค้าทั้งหมด — \d+ ร้าน$/ })).toBeVisible();
  });

  test('TC-MXV2-087 กรองประเภทร้าน + ค้นชื่อร้าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/shops');
    const all = page.getByRole('region', { name: /^รายชื่อร้านค้าทั้งหมด/ });
    const count = async () => Number((await all.getByRole('heading', { level: 2 }).innerText()).match(/— (\d+) ร้าน/)?.[1]);
    const total = await count();
    const sum: number[] = [];
    for (const f of ['AUTO GR', 'NO AUTO GR']) {
      await all.getByRole('button', { name: f, exact: true }).click();
      await expect(all.getByRole('button', { name: f, exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(count, f).toBeLessThan(total);
      sum.push(await count());
    }
    expect(sum[0] + sum[1], 'AUTO GR + NO AUTO GR = ทั้งหมด').toBe(total);
    await all.getByRole('button', { name: 'ทั้งหมด', exact: true }).click();
    const search = page.getByRole('searchbox', { name: 'ค้นหาร้านค้า' });
    await search.fill('MKPv2');
    await expect.poll(count).toBe(2);
    await expect(all).toContainText('บริษัททดสอบการซื้อสินค้า B (MKPv2)');
    await search.fill('ร้านที่ไม่มีจริง zzz');
    await expect.poll(count).toBe(0);
  });

  test('TC-MXV2-088 หน้าร้าน: หัวร้าน แถบสถานะร้าน หมวดในร้าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(SHOP);
    await expect(page.getByRole('heading', { level: 1, name: 'ARINLINK' })).toBeVisible();
    for (const t of ['ส่งฟรีขั้นต่ำ', 'ค่าจัดส่ง', 'ตัดรอบส่ง', 'ขนส่งที่รองรับ']) {
      await expect(page.getByRole('term').filter({ hasText: t }), t).toBeVisible();
    }
    const bar = page.getByRole('region', { name: 'แถบสถานะร้าน ARINLINK' });
    await expect(bar).toContainText('กำลังช็อปใน');
    await expect(bar.getByRole('button', { name: /ออกจากร้าน/ })).toBeVisible();
    await expect(page.getByRole('group', { name: 'หมวดหมู่สินค้าในร้าน' }).getByRole('button', { name: 'ทั้งหมด' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('TC-MXV2-089 ค้นในร้านได้ผลเฉพาะร้าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(SHOP);
    const box = page.getByRole('searchbox', { name: 'ค้นหาใน ARINLINK' });
    await box.fill('para');
    await box.press('Enter');
    await expect(page).toHaveURL(new RegExp(SHOP));
    await expect(page.getByRole('main')).toContainText(/ผลค้นหา 'para' เฉพาะในร้าน ARINLINK · \d+ รายการ/);
    const links = page.getByRole('main').getByRole('link', { name: /^ดูรายละเอียด / });
    await expect(links.first()).toBeVisible();
    for (const href of await links.evaluateAll((els) => els.map((e) => e.getAttribute('href')))) {
      expect(href, 'สินค้าต้องเป็นของร้านนี้').toContain(SHOP);
    }
  });

  test('TC-MXV2-090 ค้นในร้านไม่เจอ → ค้นทั้ง MedEx', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(SHOP);
    const box = page.getByRole('searchbox', { name: 'ค้นหาใน ARINLINK' });
    await box.fill('xyz_no_drug_999');
    await box.press('Enter');
    const all = page.getByRole('main').getByRole('link', { name: /ค้นทั้ง MedEx/ })
      .or(page.getByRole('main').getByRole('button', { name: /ค้นทั้ง MedEx/ }));
    await expect(all.first()).toBeVisible();
    await all.first().click();
    await expect(page).toHaveURL(/\/\?q=xyz_no_drug_999/);
  });

  test('TC-MXV2-091 ปุ่มหมวดในร้าน กรองได้ ชื่อยาวไม่ล้นจอ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(SHOP_ARC);
    const group = page.getByRole('group', { name: 'หมวดหมู่สินค้าในร้าน' });
    const buttons = group.getByRole('button');
    const n = await buttons.count();
    for (let i = 1; i < Math.min(n, 6); i++) {
      await buttons.nth(i).click();
      await expect(buttons.nth(i)).toHaveAttribute('aria-pressed', 'true');
    }
    await group.getByRole('button', { name: /ยาวที่สุดในโลก/ }).click();
    await v2.expectNoHorizontalScroll();
  });

  test('TC-MXV2-092 ออกจากร้านแล้วช่องค้นหากลับเป็นค้นทั้ง MedEx', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(SHOP);
    await page.getByRole('region', { name: 'แถบสถานะร้าน ARINLINK' }).getByRole('button', { name: /ออกจากร้าน/ }).click();
    await expect(page.getByRole('region', { name: 'แถบสถานะร้าน ARINLINK' })).toHaveCount(0);
    await expect(v2.searchBox()).toHaveAttribute('placeholder', /^ค้นหายา/);
  });

  test('TC-MXV2-093 หน้าร้าน slug ไม่มีจริง / พารามิเตอร์แปลก ไม่ 500', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const errors: string[] = [];
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
    const res = await page.goto(v2.url('/suppliers/NoSuchShop999'));
    expect(res?.status()).toBeLessThan(500);
    // 24/12/2026: ได้หน้าร้านชื่อกลาง "ผู้แทนจำหน่ายยาและเวชภัณฑ์" แทน 404 (BUG-12) — soft เพื่อเช็คข้อที่เหลือต่อ
    await expect.soft(page.getByText(/ไม่พบ|404/).first()).toBeVisible({ timeout: 15_000 });
    await v2.goto(`${SHOP}?q=a&q=b`);
    await expect(page.getByRole('heading', { level: 1, name: 'ARINLINK' })).toBeVisible();
    await v2.goto(`${SHOP}?limit=1000&page=-1`);
    await expect(page.getByRole('heading', { level: 1, name: 'ARINLINK' })).toBeVisible();
    expect(errors, 'ไม่ควรมี HTTP 5xx').toEqual([]);
  });
});
