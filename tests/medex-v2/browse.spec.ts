import { test, expect } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';

/**
 * MedEx React V2 — โมดูล 00–03 (Login, Header, หน้าแรก, ค้นหา) เฉพาะเคสที่ไม่แก้ข้อมูล
 * เทสเคส: docs/test-cases/src/medex-v2.toml · ร้าน Watcharin TestTest 1469
 * ห้ามกด "ข้าม" บนแถบตะกร้าหมดอายุ (LC-261223-LIJLU) และไม่หยิบลงตะกร้าในไฟล์นี้
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/browse.spec.ts --project=chromium
 */
test.describe('MedEx V2 · ไม่ login', () => {
  test('TC-MXV2-002 login ผิด / ช่องว่าง / แสดงรหัสผ่าน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/login');
    await v2.loginButton().click();
    await expect(page).toHaveURL(/\/login/);
    await expect(v2.email()).toHaveJSProperty('validity.valid', false).catch(async () => {
      // ถ้าไม่ใช้ native validation ต้องมีข้อความแจ้งเตือนบนหน้า
      await expect(page.getByText(/กรุณา|จำเป็น|required/i).first()).toBeVisible();
    });

    await v2.email().fill(process.env.TEST_USERNAME ?? '');
    await v2.password().fill('wrong-password-QA');
    await v2.loginButton().click();
    await expect(page.getByText(/ไม่ถูกต้อง|ผิด|incorrect|invalid/i).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);

    await expect(v2.password()).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'แสดงรหัสผ่าน' }).click();
    await expect(v2.password()).toHaveAttribute('type', 'text');
  });

  test('TC-MXV2-006 ยังไม่ login เปิดหน้าภายในต้อง redirect ไป /login', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    for (const path of ['/cart', '/order-management/order', '/favorite-product-list']) {
      await v2.goto(path);
      await expect(page, path).toHaveURL(/\/login/);
    }
  });

  test('TC-MXV2-007 ลิงก์สมัครสมาชิก / ลืมรหัสผ่าน ไม่ 404', async ({ page, request }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/login');
    for (const name of ['สมัครเพื่อสั่งซื้อสินค้ากับ MedEx', 'ลืมรหัสผ่าน? ตั้งรหัสผ่านใหม่คลิกที่นี่']) {
      const href = await page.getByRole('link', { name }).getAttribute('href');
      expect(href, name).toBeTruthy();
      const res = await request.get(new URL(href!, v2.url()).toString());
      // ลิงก์สมัคร = bit.ly → Google Form ที่บังคับ login Google (ได้ 401 ไม่ใช่ 404) — จดเป็นข้อสังเกต
      test.info().annotations.push({ type: name, description: `${href} → ${res.url()} (${res.status()})` });
      expect(res.status(), `${name} → ${res.url()}`).not.toBe(404);
      expect(res.status(), `${name} → ${res.url()}`).toBeLessThan(500);
    }
  });

  test('TC-MXV2-001 login สำเร็จเข้าหน้าแรก V2', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const t0 = Date.now();
    await v2.login();
    await expect(v2.rewardsChip()).toBeVisible();
    expect(Date.now() - t0, 'เข้าหน้าแรกภายใน 10 วิ').toBeLessThan(10_000);
    await expect(v2.cartLink()).toBeVisible();
    await expect(v2.accountButton()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'th');
  });
});

test.describe('MedEx V2 · login แล้ว', () => {
  useLoggedIn();

  test('TC-MXV2-010 header ครบทุกหน้า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    for (const path of ['/', '/?q=para', '/cart', '/order-management/order']) {
      await v2.goto(path);
      await expect(v2.shipTo(), path).toContainText('จัดส่งที่:');
      await expect(v2.logo(), path).toHaveAttribute('href', '/');
      await expect(v2.searchBox(), path).toBeVisible();
      await expect(v2.searchButton(), path).toBeVisible();
      await expect(v2.rewardsChip(), path).toHaveAttribute('href', '/rewards');
      await expect(v2.buyAgain(), path).toHaveAttribute('href', '/buy-again');
      await expect(v2.accountButton(), path).toBeVisible();
      await expect(v2.cartLink(), path).toHaveAttribute('href', '/cart');
      await expect(v2.header().getByText(/^ERP$|สินค้าทั้งหมด/), path).toHaveCount(0);
    }
  });

  test('TC-MXV2-011 เมนูบัญชีเปิด/ปิดด้วย Esc', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await v2.accountButton().click();
    const logout = page.getByText('ออกจากระบบ').first();
    await expect(logout).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(logout).toBeHidden();
  });

  test('TC-MXV2-012 mega-menu 3 แท็บ คลิกแล้วกรองผล ปิดด้วย Esc', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await v2.megaMenuButton().click();
    const menu = v2.megaMenu();
    await expect(menu).toBeVisible();
    for (const tab of [/^หมวดหมู่สินค้า \d+$/, /^กลุ่มยา \d+$/, /^บริษัทผู้ผลิต \d+$/]) {
      await menu.getByRole('tab', { name: tab }).click();
      await expect(menu.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
      await expect(menu.getByRole('tabpanel').getByRole('link').first()).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await v2.megaMenuButton().click();
    await menu.getByRole('tab', { name: /^หมวดหมู่สินค้า/ }).click();
    const first = menu.getByRole('tabpanel').getByRole('link').first();
    const href = await first.getAttribute('href');
    await first.click();
    await expect(page).toHaveURL(new RegExp(href!.replace(/[?]/g, '\\?')));
    await expect(v2.resultHeading().or(page.getByRole('heading', { name: 'ตัวกรอง' }))).toBeVisible();
  });

  test('TC-MXV2-014 autocomplete ระดับ PCO + เลือกด้วยคีย์บอร์ด', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await v2.searchBox().pressSequentially('para', { delay: 80 });
    await expect(v2.suggestions()).toBeVisible();
    await expect(v2.suggestions().getByRole('option').first()).toHaveText(/^PCO\d+\s*\S/);
    await v2.searchBox().press('ArrowDown');
    await v2.searchBox().press('Enter');
    await expect(page).not.toHaveURL(v2.url('/'));

    await v2.goto('/');
    await v2.searchBox().pressSequentially('พารา', { delay: 80 });
    // บันทึกผลจริง: synonym ไทยอาจยังไม่ merge — เก็บ screenshot ไว้ดูประกอบ
    await page.waitForTimeout(1500);
    test.info().annotations.push({
      type: 'พารา (ไทย)',
      description: `${await v2.suggestions().getByRole('option').count().catch(() => 0)} คำแนะนำ`,
    });
  });

  test('TC-MXV2-015 คำค้นช่องว่าง / อักขระพิเศษ / ยาว 300 ตัว', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const dialogs: string[] = [];
    page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
    const errors: number[] = [];
    page.on('response', (r) => { if (r.status() >= 500) errors.push(r.status()); });

    await v2.goto('/');
    await v2.search('   ');
    await expect(page).not.toHaveURL(/q=%20%20%20|q=\+\+\+/);

    await v2.search(`'"<img src=x onerror=alert(1)>%;`);
    await expect(v2.resultHeading()).toBeVisible();
    await v2.search('ก'.repeat(300));
    await expect(v2.resultHeading()).toBeVisible();

    expect(dialogs, 'ไม่ควรมี alert จาก XSS').toEqual([]);
    expect(errors, 'ไม่ควรมี HTTP 5xx').toEqual([]);
  });

  test('TC-MXV2-018 footer ลิงก์ไม่ 404 + ข้อความ ©', async ({ page, request }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await expect(v2.footer()).toContainText('© 2026 Arincare Co., Ltd.');
    for (const name of ['วิธีสั่งซื้อ', 'การจัดส่ง', 'คืนสินค้า', 'ติดต่อเรา', 'เงื่อนไขการใช้งาน']) {
      const href = await v2.footer().getByRole('link', { name }).getAttribute('href');
      const url = new URL(href!, v2.url()).toString();
      const res = url.startsWith(v2.url()) ? await page.request.get(url) : await request.get(url);
      // 24/12/2026: "เงื่อนไขการใช้งาน" → arincare.com/terms-of-service ได้ 404 จริง (ข้อสังเกต รอแจ้ง Dev)
      expect.soft(res.status(), `${name} → ${url}`).toBeLessThan(400);
    }
  });

  test('TC-MXV2-021 กล่องแท็บสินค้าแนะนำ ตัวเลขแท็บตรงจำนวนการ์ด', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const tabs = page.getByRole('tablist', { name: 'รายการสินค้าแนะนำและโปรโมชั่น' }).getByRole('tab');
    const n = await tabs.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const tab = tabs.nth(i);
      await tab.click();
      const want = Number((await tab.innerText()).match(/(\d+)\s*$/)?.[1]);
      const panel = page.getByRole('tabpanel', { name: (await tab.innerText()).trim() });
      await expect(panel.getByRole('link', { name: /^ดูรายละเอียด / }), await tab.innerText()).toHaveCount(want);
    }
  });

  test('TC-MXV2-025 ส่วนซื้ออีกครั้ง → /buy-again', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await expect(page.getByRole('heading', { name: 'ซื้ออีกครั้ง', level: 2 })).toBeVisible();
    await page.getByRole('link', { name: 'ดูรายการสั่งซื้อประจำ →' }).click();
    await expect(page).toHaveURL(/\/buy-again/);
  });

  test('TC-MXV2-026 Exclusive Shops การ์ดร้าน → เข้าร้าน / ดูทั้งหมด', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await expect(page.getByRole('heading', { name: 'Exclusive Shops', level: 2 })).toBeVisible();
    const card = page.getByRole('link', { name: /^EXCLUSIVE .*(AUTO GR|NO AUTO GR).*เกณฑ์ส่งฟรี.*ตัดรอบ/ }).first();
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: 'เข้าร้าน →' })).toBeVisible();
    // ปุ่ม "เข้าร้าน →" เป็น tabindex=-1 อยู่ในลิงก์การ์ด — กดที่การ์ดเหมือนผู้ใช้
    await card.click();
    await expect(page).toHaveURL(/\/suppliers\/[A-Za-z0-9]+/);
    await v2.goto('/');
    await v2.categoryNav().getByRole('link', { name: 'Exclusive Shops' }).click();
    await expect(page).toHaveURL(/\/shops/);
  });

  test('TC-MXV2-030 ผลค้นหา para: หัวข้อ จำนวน และปุ่มใส่ตะกร้าต่อแถว', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    await expect(v2.resultHeading()).toHaveText('ผลการค้นหา “para”');
    expect(await v2.resultTotal()).toBeGreaterThan(0);
    await expect(v2.addToCartButtons().first()).toBeVisible();
    await expect(page.getByText(/ลงตะกร้า /).first()).toBeVisible();
  });

  test('TC-MXV2-035 ค้นไม่เจอ → empty state', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=xyz_no_drug_999');
    await expect(page.getByRole('heading', { name: 'ไม่พบสินค้าที่ตรงกับ "xyz_no_drug_999"' })).toBeVisible();
    // search_logs.result_count = 0 ตรวจใน DB แยก (manual)
  });

  test('TC-MXV2-036 ตัวกรอง/หน้า เก็บใน URL refresh แล้วผลเดิม', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    await page.getByRole('checkbox').first().check();
    await expect(page, 'ตัวกรองต้องอยู่ใน URL').toHaveURL(/q=para.*category_ids=\d+/);
    await page.waitForLoadState('networkidle').catch(() => {});
    const url = page.url();
    const total = await v2.resultTotal();
    await page.reload();
    await expect.poll(() => v2.resultTotal()).toBe(total);
    await page.goBack();
    await page.goForward();
    await expect(page).toHaveURL(url);
  });

  test('TC-MXV2-037 ติ๊กตัวกรองแล้วผลแคบลง รายการที่เลือกขึ้นบน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    const all = await v2.resultTotal();
    const box = page.getByRole('checkbox').first();
    const want = await v2.filterCount(box);
    await box.check();
    await expect.poll(() => v2.resultTotal()).toBe(want);
    expect(want).toBeLessThanOrEqual(all);
    await expect(page.getByRole('checkbox').first()).toBeChecked();
  });

  test('TC-MXV2-038 ในกลุ่มเดียวกัน = OR, ข้ามกลุ่ม = AND', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    const cats = page.getByRole('list').filter({ has: page.getByRole('checkbox') }).first().getByRole('checkbox');
    const [a, b] = [await v2.filterCount(cats.nth(0)), await v2.filterCount(cats.nth(1))];
    await cats.nth(0).check();
    await expect.poll(() => v2.resultTotal()).toBe(a);
    await cats.nth(1).check();
    await expect.poll(() => v2.resultTotal()).toBeGreaterThanOrEqual(Math.max(a, b));
    const or = await v2.resultTotal();
    expect(or).toBeLessThanOrEqual(a + b);

    const groupList = page.getByRole('list').filter({ has: page.getByRole('checkbox') }).nth(1);
    await groupList.getByRole('checkbox').first().check();
    await expect.poll(() => v2.resultTotal()).toBeLessThanOrEqual(or);
  });

  test('TC-MXV2-041 แบ่งหน้า ไม่มีรายการซ้ำข้ามหน้า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    const names = () => page.getByRole('link', { name: /^ดูรายละเอียด / }).evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    const p1 = await names();
    await v2.pager().getByRole('button', { name: 'หน้าถัดไป' }).click();
    await expect(v2.pager()).toContainText(/หน้า 2 จาก/);
    const p2 = await names();
    expect(p1.filter((x) => p2.includes(x)), 'รายการซ้ำข้ามหน้า').toEqual([]);
    await v2.pager().getByRole('button', { name: 'หน้าก่อนหน้า' }).click();
    await expect(v2.pager()).toContainText(/หน้า 1 จาก/);
  });

  test('TC-MXV2-042 เปิด / ไม่มี q แสดงหน้าแรกปกติ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    await expect(page.getByRole('heading', { name: 'Exclusive Shops', level: 2 })).toBeVisible();
    await expect(v2.resultHeading()).toHaveCount(0);
  });
});

test.describe('MedEx V2 · ออกจากระบบ', () => {
  test('TC-MXV2-008 ออกจากระบบแล้ว Back ไม่เห็นข้อมูลบัญชี', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.login();
    await v2.accountButton().click();
    await page.getByText('ออกจากระบบ').first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goBack();
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(v2.rewardsChip()).toHaveCount(0);
  });
});
