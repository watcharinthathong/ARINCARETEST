import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { useLoggedIn } from '../medex-v2/auth.js';
import { suggest } from './api.js';

/**
 * MedEx Multilingual Search — UI อ่านอย่างเดียว: dropdown + หน้าผลค้นหา MedEx V2, ช่องค้นหา app-stg marketplace
 * ไม่หยิบลงตะกร้า / ไม่กดสั่งซื้อ
 * รัน: HEADLESS=false npx playwright test tests/medex-search/ui.spec.ts --project=chromium  (api-stg บล็อก HeadlessChrome)
 */
async function openSuggest(v2: MedExV2Page, q: string) {
  await v2.searchBox().fill(q);
  await expect(v2.suggestions()).toBeVisible();
  return v2.suggestions().getByRole('option');
}

test.describe('MedEx V2 · ค้นหาคำไทย', () => {
  useLoggedIn();
  test.beforeEach(async ({ page }) => new MedExV2Page(page).goto('/'));

  test('TC-MXS-001 dropdown ไบแล็ก → BILAXTEN', async ({ page }) => {
    const opts = await openSuggest(new MedExV2Page(page), 'ไบแล็ก');
    await expect(opts.filter({ hasText: 'BILAXTEN' })).toHaveCount(5);
    await expect(opts.first()).toContainText(/PCO\d{5}/);
  });

  test('TC-MXS-013 เลือกจาก dropdown ด้วยเมาส์ / คีย์บอร์ด ได้สินค้าตัวที่เลือก', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    // ระบบจริง: เลือก option แล้ว "ค้นด้วยข้อความของ option" (PCO… BILAXTEN …) ไม่เปิด PDP (OI-11) — ยอมรับทั้งสองแบบ
    const expectPicked = async (code = 'PCO01877') => {
      await page.waitForLoadState('networkidle').catch(() => {});
      if (/\/catalogs\/\d+/.test(page.url())) return expect(page.getByRole('heading', { level: 1 })).toContainText('BILAXTEN');
      await expect(v2.resultHeading()).toContainText(code);
      expect(await v2.resultTotal()).toBe(1);
    };
    await test.step('เมาส์', async () => {
      await (await openSuggest(v2, 'ไบแล็ก')).first().click();
      await expectPicked();
    });
    await test.step('คีย์บอร์ด ArrowDown + Enter', async () => {
      await v2.goto('/');
      const opts = await openSuggest(v2, 'ไบแล็ก');
      await expect(opts).toHaveCount(5);
      await v2.searchBox().press('ArrowDown');
      const active = await v2.searchBox().getAttribute('aria-activedescendant'); // ตัวแรก active อยู่แล้ว ↓ ไปตัวถัดไป
      const code = (await page.locator(`[id="${active}"]`).innerText()).match(/PCO\d{5}/)![0];
      await v2.searchBox().press('Enter');
      await expectPicked(code);
    });
  });

  test('TC-MXS-014 พิมพ์ทีละตัว dropdown ตรงคำล่าสุด', async ({ page, request }) => {
    const v2 = new MedExV2Page(page);
    await v2.searchBox().pressSequentially('พารา', { delay: 120 });
    await page.waitForTimeout(1500);
    const want = (await suggest(request, 'พารา')).names[0];
    await expect(v2.suggestions().getByRole('option').first()).toContainText(want);
  });

  test('TC-MXS-015 dropdown บน mobile 390 ไม่ล้นจอ', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const box = v2.searchBox();
    if (!(await box.isVisible())) await page.getByRole('button', { name: /ค้นหา/ }).first().click();
    await openSuggest(v2, 'ไบแล็ก');
    const b = (await v2.suggestions().boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(391);
    await v2.expectNoHorizontalScroll();
  });

  for (const [id, words] of [['016', ['ไบแล็ก', 'ทิฟฟี่']], ['018', ['ลาเวนเดอร์', 'ไอบูโพรเฟน', 'ยาลดไข้']]] as const) {
    test(`TC-MXS-${id} หน้าผลค้นหาคำไทย ${words.join(' / ')} มีสินค้า`, async ({ page }) => {
      const v2 = new MedExV2Page(page);
      for (const q of words) {
        await v2.goto(`/?q=${encodeURIComponent(q)}`);
        await expect(v2.resultHeading()).toBeVisible();
        expect.soft(await v2.resultTotal(), `${q} (BUG-1)`).toBeGreaterThan(0);
      }
    });
  }

  test('TC-MXS-017 พาราเซตามอล ≈ paracetamol ในหน้าผลค้นหา', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const count = async (q: string) => {
      await v2.goto(`/?q=${encodeURIComponent(q)}`);
      await expect(v2.resultHeading()).toBeVisible();
      return v2.resultTotal();
    };
    const [th, en] = [await count('พาราเซตามอล'), await count('paracetamol')];
    test.info().annotations.push({ type: 'count', description: `พาราเซตามอล ${th} / paracetamol ${en}` });
    expect(th, 'BUG-1').toBeGreaterThanOrEqual(Math.floor(en * 0.8));
  });

  test('TC-MXS-019 ตัวกรอง + refresh กับคำไทย', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(`/?q=${encodeURIComponent('พาราเซตามอล')}`);
    const all = await v2.resultTotal();
    const box = page.getByRole('checkbox').first();
    const label = await box.evaluate((e) => (e.closest('label') ?? e.parentElement)?.textContent?.trim());
    await box.check();
    // ระบบจริง 24/12: หมวดหมู่แสดงทุกหมวดของระบบไม่มีจำนวน → เลือกหมวดแรกได้ 0 (BUG-1)
    await expect.poll(() => v2.resultTotal(), `เลือก "${label}" จากผล ${all} รายการ — ตัวกรองต้องมาจากผลค้นหา`).toBeGreaterThan(0);
    expect(await v2.resultTotal()).toBeLessThanOrEqual(all);
    const n = await v2.resultTotal();
    expect(decodeURIComponent(page.url())).toContain('q=พาราเซตามอล');
    await page.reload();
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect.poll(() => v2.resultTotal()).toBe(n);
  });

  test('TC-MXS-020 คำไทยไม่มีสินค้า → ไม่พบสินค้า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.search('ขนมจีนน้ำยา');
    await expect(page.getByText('ไม่พบสินค้าที่ตรงกับ "ขนมจีนน้ำยา"')).toBeVisible();
  });

  test('TC-MXS-021 ค้นในร้านด้วยคำไทย ทิฟฟี่', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/suppliers/VNgInLfgga');
    const box = page.getByRole('searchbox', { name: 'ค้นหาใน ARINCARE SHOP (For Test)' });
    await box.fill('ทิฟฟี่');
    await box.press('Enter');
    await expect(page.getByRole('main')).toContainText(/ผลค้นหา 'ทิฟฟี่' เฉพาะในร้าน/);
    await expect(page.getByRole('main').getByRole('link', { name: /TIFFY DEY TABLETS/ }).first(), 'OI-1').toBeVisible();
  });
});

// ---------------- app-stg marketplace (web-app NavigationBar) ----------------
async function loginApp(page: Page) {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  const feedback = page.locator('.modal.in').filter({ hasText: 'ส่ง Feedback' });
  if (await feedback.isVisible({ timeout: 3000 }).catch(() => false)) {
    await feedback.getByRole('button', { name: 'ปิด', exact: true }).click();
  }
  await login.selectCompany('Watcharin TestTest');
  await page.goto('/companies/marketplace?page=1', { waitUntil: 'domcontentloaded' });
}
const appSuggest = (page: Page, re: RegExp) => page.getByRole('button', { name: re });

test.describe('app-stg Marketplace · ค้นหาคำไทย', () => {
  test.describe.configure({ mode: 'serial' });
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    await loginApp(page);
  });
  test.afterAll(() => page.close());

  test('TC-MXS-022 dropdown ไบแล็ก → BILAXTEN', async () => {
    await page.locator('#product-search').fill('ไบแล็ก');
    await expect(appSuggest(page, /^PCO\d{5} BILAXTEN/)).toHaveCount(5, { timeout: 10_000 });
  });

  test('TC-MXS-023 เลือก BILAXTEN จาก dropdown → การ์ดสินค้า', async () => {
    await page.locator('#product-search').fill('ไบแล็ก');
    await appSuggest(page, /^PCO01877 BILAXTEN/).click();
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(page.getByText(/BILAXTEN 20 MG/).first()).toBeVisible();
  });

  test('TC-MXS-024 รหัส/ชื่ออังกฤษยังค้นได้ (regression)', async () => {
    for (const [q, re] of [['PCO04204', /^PCO04204 RAMOL/], ['RAMOL', /RAMOL PARACETAMOL/]] as const) {
      await page.locator('#product-search').fill(q);
      await expect(appSuggest(page, re).first(), q).toBeVisible({ timeout: 10_000 });
    }
  });

  test('TC-MXS-025 dropdown บน mobile ไม่ล้นจอ', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const box = page.locator('#product-search');
    await box.fill('พารา');
    const first = page.getByText('paradoraemon', { exact: true }).first(); // mobile แสดงชื่อ+ชื่อย่อ ไม่มีรหัส PCO
    await expect(first).toBeVisible({ timeout: 10_000 });
    const b = (await first.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(391);
  });
});
