/**
 * Nightly smoke: login ทุกระบบแบบอ่านอย่างเดียว (ไม่สร้าง/แก้ข้อมูล) — รันโดย scripts/nightly/run.sh
 * ระบบที่ยังไม่มี credential ใน .env (MEDAD_*, TELE_ADMIN_*) เช็คแค่ว่าฟอร์ม login ขึ้น
 * ⚠️ api-stg บล็อก UA HeadlessChrome → app-stg login ไม่ผ่านแบบ headless (preloader ค้าง) จึงรันแบบ HEADLESS=false
 */
import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';
import { TelepharmacyLoginPage } from '../../pages/TelepharmacyLoginPage.js';
import { PHARMA } from '../telepharmacy/helpers.js';

const env = process.env;

/** login สำเร็จ = อยู่บนเว็บ (https) และไม่ใช่หน้า login — กัน false pass ตอน server 500 แล้วหน้าเป็น chrome-error:// */
const expectLoggedIn = (page: Page, timeout = 10_000) =>
  expect(page).toHaveURL((u) => u.protocol === 'https:' && !u.pathname.includes('login'), { timeout });

/** login ด้วยฟอร์มทั่วไป แล้วต้องหลุดจากหน้า /login; ไม่มี credential = เช็คแค่ฟอร์ม */
async function formLogin(page: Page, url: string, user: string | undefined, pass: string | undefined, sel: { user: string; pass: string }) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await expect(page.locator(sel.pass)).toBeVisible();
  if (!user || !pass) return;
  await page.locator(sel.user).fill(user);
  await page.locator(sel.pass).fill(pass);
  await page.locator('button[type="submit"]').click();
  await expectLoggedIn(page, 20_000);
}

test('NIGHTLY-APP app-stg login', async ({ page }) => {
  const login = new LoginPage(page);
  await login.goto();
  await login.login(env.TEST_USERNAME!, env.TEST_PASSWORD!);
  await expectLoggedIn(page);
});

test('NIGHTLY-ADMIN admin-stg login', async ({ page }) => {
  await adminLogin(page, env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com', env.ADMIN_EMAIL!, env.ADMIN_PASSWORD!);
  await expectLoggedIn(page);
});

test('NIGHTLY-LINK link-stg login', async ({ page }) => {
  await formLogin(page, 'https://link-stg.arincare.com/login', env.ARINLINK_EMAIL, env.ARINLINK_PASSWORD,
    { user: 'input[data-vv-name="email"]', pass: 'input[data-vv-name="password"]' });
});

test('NIGHTLY-POS pos-stg login ถึงหน้าขาย', async ({ page }) => {
  const pos = new PosRegisterPage(page);
  await pos.goto();
  await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
  await pos.stopAutoDismissPopups(); // popup โปรโมชันวน handler ไม่จบ — แค่เช็คว่าหน้าขายโหลดแล้ว (อยู่ใต้ modal ก็ได้)
  await expect(page.locator('[placeholder^="ค้นหาสินค้า"]').first()).toBeAttached({ timeout: 20_000 });
});

test('NIGHTLY-TELE-CMS telepharmacy-cms login', async ({ page }) => {
  const tele = new TelepharmacyLoginPage(page);
  await tele.goto();
  await tele.fillCredentials(env.TELE_CMS_EMAIL ?? PHARMA.email, env.TELE_CMS_PASSWORD ?? PHARMA.pass);
  await tele.submit();
  // รหัสถูก → ระบบส่ง OTP ทาง SMS (กรอกอัตโนมัติไม่ได้) จึงถือว่าผ่านเมื่อถึงหน้า OTP — ผู้ใช้ยอมรับ SMS ทุกเช้า (17/12/2026)
  await expect(page.getByText('รหัส OTP', { exact: true })).toBeVisible({ timeout: 20_000 });
});

test('NIGHTLY-MC-CMS mc-cms-demo login', async ({ page }) => {
  await formLogin(page, `${env.MC_CMS_URL ?? 'https://mc-cms-demo.arincare.com'}/login`, env.MC_CMS_USER, env.MC_CMS_PASS,
    { user: 'input[type="text"]', pass: 'input[type="password"]' });
});

test('NIGHTLY-MEDAD medad-cdp-stg login', async ({ page }) => {
  await formLogin(page, 'https://medad-cdp-stg.arincare.com/login', env.MEDAD_EMAIL, env.MEDAD_PASSWORD,
    { user: '#email', pass: '#password' });
});

test('NIGHTLY-TELE-ADMIN telepharmacy-admin login', async ({ page }) => {
  await formLogin(page, 'https://telepharmacy-admin.vercel.app/login', env.TELE_ADMIN_EMAIL, env.TELE_ADMIN_PASSWORD,
    { user: 'input[type="email"]', pass: 'input[type="password"]' });
});
